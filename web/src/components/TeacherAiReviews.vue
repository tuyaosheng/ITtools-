<template>
  <el-dialog :model-value="modelValue" title="AI 批阅" width="min(760px, 94vw)" append-to-body
    :close-on-click-modal="!busy" :close-on-press-escape="!busy" :show-close="!busy"
    @update:model-value="$emit('update:modelValue', $event)">
    <el-alert v-if="available === false" title="AI 当前不可用。可在「我的 AI 设置」检查个人配置，或请管理员检查总开关。" type="info" :closable="false" />
    <el-alert v-if="error" :title="error" type="warning" :closable="false" />
    <p v-if="items.length">已选 {{ items.length }} 份作品，每轮最多生成 30 份。发布后学生可见评语，建议分仅供参考。</p>
    <el-progress v-if="operation" :percentage="Math.round(completed * 100 / total)" />
    <el-empty v-if="!items.length" description="请先选择已提交、可批阅的作品" />
    <el-collapse v-else v-model="expanded">
      <el-collapse-item v-for="item in items" :key="item.id" :name="item.id">
        <template #title>
          <b>{{ item.name }}</b>
          <el-tag class="status" size="small" :type="item.published ? 'success' : item.error ? 'danger' : 'info'">
            {{ item.published ? '已发布' : item.error ? '待重试' : item.draft ? '待确认' : '待生成' }}
          </el-tag>
        </template>
        <el-alert v-if="item.error" :title="item.error" type="warning" :closable="false" />
        <template v-if="item.draft">
          <p v-if="kind === 'python'">建议分 {{ item.draft.suggestedScore == null ? '待教师判断' : `${item.draft.suggestedScore} / ${item.draft.maxScore}` }}</p>
          <ul v-if="item.draft.issues.length">
            <li v-for="(issue, i) in item.draft.issues" :key="i">
              <b v-if="issue.location">{{ issue.location }}：</b>{{ issue.evidence }}
              <div v-if="issue.suggestion">{{ issue.suggestion }}</div>
            </li>
          </ul>
          <p v-if="item.draft.comparison" class="history">历史对照　{{ item.draft.comparison }}</p>
          <details v-if="item.draft.workHistory?.length">
            <summary>查看历史作品依据</summary>
            <ul>
              <li v-for="(work, index) in item.draft.workHistory" :key="index">
                {{ work.date }} · {{ work.mode }} · {{ work.title }}
                <div v-for="point in work.checks" :key="point.id">{{ point.check }} · {{ point.passed ? '已完成' : '未通过' }}</div>
              </li>
            </ul>
          </details>
          <el-input v-model="item.draft.comment" type="textarea" :rows="3" maxlength="512" show-word-limit :disabled="busy || item.published" />
          <el-checkbox v-model="item.checked" :disabled="busy || item.published">确认发布这份评语</el-checkbox>
        </template>
      </el-collapse-item>
    </el-collapse>
    <template #footer>
      <el-button :disabled="busy" @click="$emit('update:modelValue', false)">关闭</el-button>
      <el-button :loading="operation === 'generate'" :disabled="busy || available !== true || !pending.length" @click="generate">生成待批阅草稿</el-button>
      <el-button type="primary" :loading="operation === 'publish'" :disabled="busy || !confirmed.length" @click="publish">发布已确认评语</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { api, errMsg } from '../api/client'

type ReviewDraft = {
  revision: string; comment: string; suggestedScore: number | null; maxScore: number
  issues: { location: string; evidence: string; suggestion: string }[]
  comparison?: string
  workHistory?: { date: string; mode: string; title: string; checks: { id: number; check: string; passed: boolean }[] }[]
}
type Entry = { id: number; name: string; version: string }
type Item = Entry & { draft?: ReviewDraft; checked: boolean; published: boolean; error: string }
const props = defineProps<{ modelValue: boolean; kind: 'python' | 'mindplus'; entries: Entry[] }>()
defineEmits<{ 'update:modelValue': [boolean] }>()
const available = ref<boolean>()
const items = ref<Item[]>([])
const expanded = ref<number[]>([])
const error = ref('')
const operation = ref<'generate' | 'publish' | ''>('')
const total = ref(0)
const completed = ref(0)
const busy = computed(() => !!operation.value)
const pending = computed(() => items.value.filter(item => !item.draft))
const confirmed = computed(() => items.value.filter(item => item.checked && !item.published && item.draft?.comment.trim()))

watch(() => props.modelValue, async open => {
  if (!open) return
  const previous = new Map(items.value.map(item => [item.id, item]))
  items.value = props.entries.map(entry => {
    const item = previous.get(entry.id)
    return item?.version === entry.version ? item : { ...entry, checked: false, published: false, error: '' }
  })
  expanded.value = items.value.length === 1 ? [items.value[0].id] : []
  error.value = ''
  try {
    available.value = await api.get('/teacher/ai/available')
  } catch (err) {
    error.value = errMsg(err, '无法读取 AI 配置状态')
  }
}, { immediate: true })

function url(item: Item) { return `/teacher/ai/reviews/${props.kind}/${item.id}` }

async function run(itemsToProcess: Item[], mode: 'generate' | 'publish', action: (item: Item) => Promise<void>) {
  operation.value = mode
  total.value = itemsToProcess.length
  completed.value = 0
  for (const item of itemsToProcess) {
    item.error = ''
    try {
      await action(item)
    } catch (err) {
      item.error = errMsg(err, '请求失败')
      if (mode === 'publish' && item.error.includes('请重新批阅')) {
        item.draft = undefined
        item.checked = false
      }
      if (!expanded.value.includes(item.id)) expanded.value.push(item.id)
      if (/限流|额度|鉴权|尚未启用|AI 正在处理|HTTP \d|AI 服务地址|无法读取 AI/.test(item.error)) break
    }
    completed.value++
  }
  operation.value = ''
}

async function generate() {
  await run(pending.value.slice(0, 30), 'generate', async item => { item.draft = await api.post(url(item)) })
}

async function publish() {
  const selection = confirmed.value
  await run(selection, 'publish', async item => {
    await api.put(url(item), { revision: item.draft?.revision, comment: item.draft?.comment.trim() })
    item.published = true
  })
  const count = selection.filter(item => item.published).length
  if (count) ElMessage.success(`已发布 ${count} 份 AI 评语`)
}
</script>

<style scoped>
.status { margin-left: 10px; }
li { margin: 6px 0; }
</style>
