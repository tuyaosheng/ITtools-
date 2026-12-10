<template>
  <div v-if="data" :style="questionStyle">
    <StudentSurveyWall v-if="data.studentWall && !data.wallRank" :url="url() + '/wall'" :lesson-id="lessonId" :page-id="page.id" />
    <p v-if="data.wallRank && !data.submitted" class="muted">提交发言后，可以在这里给同学的理由点赞。</p>
    <el-empty v-if="!data.items.length" description="教师还没有设置题目" />
    <template v-else>
      <div class="survey-workspace" :class="{ 'has-ai': hasLeftHelper }">
        <div v-if="hasLeftHelper" class="workspace-ai">
          <el-segmented v-if="data.aiChat?.enabled && data.embedUrl" v-model="helperTab" :options="helperTabs" size="small" class="helper-switch" />
          <SurveyAiChat v-if="data.aiChat?.enabled && (!data.embedUrl || helperTab === 'ai')"
            :lesson-id="lessonId" :page-id="page.id" :active="active" :demo="demo"
            :can-apply="hasTextAnswerField" :preset="data.aiChat" @apply-reply="applyAiReply" />
          <section v-if="data.embedUrl && (!data.aiChat?.enabled || helperTab === 'embed')" class="embed-card" aria-label="嵌入外部网页">
            <header class="embed-head">
              <h3>{{ data.embedTitle || '外部学习网页' }}</h3>
              <div class="embed-actions">
                <el-link type="primary" :href="data.embedUrl" target="_blank" rel="noopener noreferrer">在新窗口打开</el-link>
                <el-button size="small" text @click="embedCollapsed = !embedCollapsed">{{ embedCollapsed ? '展开' : '收起' }}</el-button>
              </div>
            </header>
            <div v-show="!embedCollapsed" class="embed-body">
              <p class="embed-tip">若下方网页因安全限制无法显示或需要登录，请点右上角「在新窗口打开」。</p>
              <div v-if="embedPrompts.length" class="embed-prompts" aria-label="快捷复制问题">
                <span class="embed-prompts-label">点击复制问题：</span>
                <button v-for="(prompt, i) in embedPrompts" :key="i" type="button" class="embed-prompt-chip"
                  @click="copyEmbedPrompt(prompt, i)">
                  {{ copiedPromptIdx === i ? '✓ 已复制' : prompt }}
                </button>
              </div>
              <iframe :src="data.embedUrl" class="embed-frame" referrerpolicy="no-referrer" allow="clipboard-write" />
            </div>
          </section>
        </div>

        <div class="workspace-main">
          <el-alert v-if="data.submitted && !editing" :type="summaryType" :closable="false" show-icon :title="summaryTitle" class="mb">
            <el-button v-if="active" size="small" link type="primary" @click="editing = true">
              {{ hasWrong ? '修改错题并重新提交' : '修改我的回答' }}
            </el-button>
          </el-alert>

          <div v-if="data.submitted && !editing && data.feedback" class="review-list">
            <div v-for="(it, i) in data.items" :key="it.id" class="review-item" :class="itemClass(it.id)">
              <div class="review-head">
                <span class="review-stem">{{ i + 1 }}. {{ it.stem }}</span>
                <el-tag v-if="fbOf(it.id)" size="small" :type="fbOf(it.id).correct ? 'success' : 'danger'" effect="dark">
                  {{ fbOf(it.id).correct ? '✓ 正确' : '✗ 有误' }}
                </el-tag>
                <el-tag v-else size="small" type="info">已记录</el-tag>
              </div>
              <div class="review-line">
                <span class="label">我的作答：</span><span>{{ formatMine(it) }}</span>
              </div>
              <div v-if="fbOf(it.id)?.answer && !fbOf(it.id).correct" class="review-line ok-ans">
                <span class="label">参考答案：</span><span>{{ formatExpected(it, fbOf(it.id).answer) }}</span>
              </div>
              <div v-if="fbOf(it.id)?.analysis" class="review-line analysis">
                <span class="label">解析：</span><span>{{ fbOf(it.id).analysis }}</span>
              </div>
            </div>
          </div>

          <el-form v-if="!data.submitted || editing" label-position="top" class="form">
            <el-form-item v-for="(it, i) in data.items" :key="it.id" :label="`${i + 1}. ${it.stem}`" required>
              <p v-if="promptFor(it)" class="survey-prompt" aria-live="polite">{{ promptFor(it) }}</p>
              <el-radio-group v-if="it.qtype === 'JUDGE'" v-model="answers[it.id]">
                <el-radio value="T">对 / 是</el-radio><el-radio value="F">错 / 否</el-radio>
              </el-radio-group>
              <el-radio-group v-else-if="it.qtype === 'SINGLE'" v-model="answers[it.id]" class="col">
                <el-radio v-for="(o, j) in it.options" :key="j" :value="letter(j)">{{ letter(j) }}. {{ o }}</el-radio>
              </el-radio-group>
              <el-checkbox-group v-else-if="it.qtype === 'MULTI'" v-model="answers[it.id]" class="col">
                <el-checkbox v-for="(o, j) in it.options" :key="j" :value="letter(j)">{{ letter(j) }}. {{ o }}</el-checkbox>
              </el-checkbox-group>
              <SurveyMatch v-else-if="it.qtype === 'MATCH'" v-model="answers[it.id]" :options="it.options" :slots="it.slots" />
              <el-input v-else-if="it.numeric" v-model="answers[it.id]" class="num" maxlength="12" placeholder="只能填数字"
                @input="(v: string) => (answers[it.id] = onlyNumber(v))" />
              <el-input v-else v-model="answers[it.id]" type="textarea" :rows="2" maxlength="500" show-word-limit />
            </el-form-item>
            <el-button type="primary" :loading="sending" :disabled="!active" @click="submit">{{ demo ? '检验演示答案' : data.wallRank ? (data.submitted ? '保存发言' : '提交发言') : data.submitted ? '保存并重新检验' : '提交并检验' }}</el-button>
            <el-button v-if="editing" @click="editing = false">取消</el-button>
            <span v-if="!active" class="muted ml">课堂已结束，不能再提交</span>
          </el-form>
        </div>
      </div>
      <StudentSurveyWall v-if="data.studentWall && data.wallRank && data.submitted"
        :url="url() + '/wall'" :lesson-id="lessonId" :page-id="page.id" ranked :active="active" :max-votes="data.wallMaxVotes || 0" />
      <template v-if="data.results && !editing">
        <el-divider content-position="left">全班结果</el-divider>
        <SurveyResults :items="data.items" :results="data.results" />
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { api, errMsg } from '../../api/client'
import { useAuthStore } from '../../stores/auth'
import { readAnswerDraft, writeAnswerDraft } from '../../utils/answerDraft'
import SurveyResults from './SurveyResults.vue'
import SurveyMatch from './SurveyMatch.vue'
import StudentSurveyWall from './StudentSurveyWall.vue'
import SurveyAiChat from '../../components/SurveyAiChat.vue'

const props = defineProps<{ lessonId: number; page: any; lesson?: any; demo?: boolean }>()
const data = ref<any>(null)
const questionStyle = computed(() => {
  const size = data.value?.questionFontSize
  return Number.isInteger(size) && size >= 12 && size <= 36 ? { '--survey-question-size': `${size}px` } : undefined
})
const auth = useAuthStore()
const draftKey = computed(() => !props.demo && auth.user?.userId
  ? `ittools:survey-draft:${auth.user.userId}:${props.lessonId}:${props.page.id}` : '')
let writingKey = ''
let applying = false
const answers = reactive<Record<string, any>>({})
const editing = ref(false)
const sending = ref(false)
const helperTab = ref<'ai' | 'embed'>('ai')
const embedCollapsed = ref(false)
const copiedPromptIdx = ref<number | null>(null)
let copiedPromptTimer: number | undefined
const helperTabs = computed(() => {
  const aiTab = { label: data.value?.aiChat?.title || '平台 AI 助手', value: 'ai' }
  const embedTab = { label: data.value?.embedTitle || '外部网页', value: 'embed' }
  return data.value?.defaultHelper === 'embed' ? [embedTab, aiTab] : [aiTab, embedTab]
})
const embedPrompts = computed<string[]>(() => Array.isArray(data.value?.aiChat?.quickPrompts) ? data.value.aiChat.quickPrompts : [])
const hasLeftHelper = computed(() => !!(data.value?.aiChat?.enabled || data.value?.embedUrl))

async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch { /* 局域网 HTTP 环境回退到 execCommand */ }
  }
  const ta = document.createElement('textarea')
  ta.value = text
  ta.setAttribute('readonly', '')
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  let ok = false
  try { ok = document.execCommand('copy') } catch { ok = false }
  ta.remove()
  return ok
}

async function copyEmbedPrompt(prompt: string, index: number) {
  if (await copyText(prompt)) {
    copiedPromptIdx.value = index
    window.clearTimeout(copiedPromptTimer)
    copiedPromptTimer = window.setTimeout(() => { copiedPromptIdx.value = null }, 1800)
    ElMessage.success('已复制问题，可在下方网页输入框 Ctrl+V 粘贴提问')
  } else {
    ElMessage.warning('复制失败，请手动复制问题')
  }
}
const active = computed(() => props.demo || props.lesson?.status !== 'ENDED')
const textFillItem = computed(() => (data.value?.items || []).find((it: any) => it.qtype === 'FILL' && !it.numeric))
const hasTextAnswerField = computed(() => active.value && !!textFillItem.value)

function applyAiReply(text: string) {
  const item = textFillItem.value
  if (!item) return
  if (data.value?.submitted && !editing.value) editing.value = true
  const prev = String(answers[item.id] || '').trim()
  const next = prev ? `${prev}\n${text}` : text
  answers[item.id] = next.slice(0, 500)
  ElMessage.success('已填入理由框，请结合自己的想法修改后提交')
}
const letter = (j: number) => String.fromCharCode(65 + j)
const url = () => props.demo
  ? `/teacher/activity/lessons/${props.lessonId}/pages/${props.page.id}/survey-demo`
  : `/student/activity/lessons/${props.lessonId}/pages/${props.page.id}/survey`

const fbOf = (id: string) => data.value?.feedback?.items?.[id]
const hasWrong = computed(() => {
  const fb = data.value?.feedback
  return !!fb && fb.correctCount < fb.gradedCount
})
const summaryType = computed(() => {
  const fb = data.value?.feedback
  if (!fb) return 'success'
  return fb.correctCount === fb.gradedCount ? 'success' : 'warning'
})
const summaryTitle = computed(() => {
  const fb = data.value?.feedback
  if (!fb) return props.demo ? '演示完成' : '你已提交，谢谢参与！'
  if (props.demo) return `演示检验：答对 ${fb.correctCount} / ${fb.gradedCount} 题`
  if (fb.correctCount === fb.gradedCount) return `太棒了！已提交，全部 ${fb.gradedCount} 道检验题均答对！`
  return `已提交：答对 ${fb.correctCount} / ${fb.gradedCount} 题，还有 ${fb.gradedCount - fb.correctCount} 题可订正。`
})
const itemClass = (id: string) => {
  const fb = fbOf(id)
  if (!fb) return ''
  return fb.correct ? 'is-ok' : 'is-bad'
}

function formatAnswerValue(it: any, v: any): string {
  if (v == null || v === '') return '—'
  if (it.qtype === 'JUDGE') return v === 'T' ? '对 / 是' : '错 / 否'
  if (it.qtype === 'MATCH') {
    return it.slots.map((slot: string, i: number) => slot + ' → ' + (it.options[String(v).charCodeAt(i) - 65] || '—')).join(' / ')
  }
  if (it.qtype === 'SINGLE') {
    const idx = String(v).charCodeAt(0) - 65
    return it.options?.[idx] ? `${v}. ${it.options[idx]}` : String(v)
  }
  if (it.qtype === 'MULTI') {
    const arr = Array.isArray(v) ? v : String(v).split('')
    return arr.map((c: string) => {
      const idx = c.charCodeAt(0) - 65
      return it.options?.[idx] ? `${c}. ${it.options[idx]}` : c
    }).join('；')
  }
  return String(v)
}

const formatMine = (it: any) => formatAnswerValue(it, data.value?.answers?.[it.id])
const formatExpected = (it: any, ans: string) => it.qtype === 'FILL' ? ans.split('|').join(' 或 ') : formatAnswerValue(it, ans)

function promptFor(item: { prompts?: { when: Record<string, string>; text: string }[] }) {
  if (!Array.isArray(item.prompts)) return ''
  return item.prompts.find(prompt => prompt?.when && Object.entries(prompt.when)
    .every(([question, expected]) => answers[question] === expected))?.text || ''
}
// 只留数字和一个小数点
const onlyNumber = (v: string) => v.replace(/[^\d.]/g, '').replace(/\./, '#').replace(/\./g, '').replace('#', '.')

function fill(d: any) {
  applying = true
  data.value = d
  for (const id of Object.keys(answers)) delete answers[id]
  for (const it of d.items) answers[it.id] = d.answers[it.id] ?? (it.qtype === 'MULTI' ? [] : '')
  applying = false
}

async function submit() {
  sending.value = true
  try {
    const target = url()
    const key = writingKey
    const saved = await api.put(target, props.demo ? answers : { answers })
    writeAnswerDraft(key, null)
    if (url() !== target) return
    fill(saved)
    editing.value = false
    if (props.demo) {
      ElMessage.success('演示完成')
      return
    }
    const fb = data.value?.feedback
    if (fb) {
      ElMessage[fb.correctCount === fb.gradedCount ? 'success' : 'warning'](`已提交：答对 ${fb.correctCount} / ${fb.gradedCount} 题`)
    } else {
      ElMessage.success('已提交')
    }
  } catch (err) {
    ElMessage.error(errMsg(err))
  } finally {
    sending.value = false
  }
}

async function load() {
  const target = url()
  const key = draftKey.value
  const saved = await api.get(target)
  if (target !== url() || key !== draftKey.value) return
  writingKey = ''
  const draft = active.value ? readAnswerDraft(key) : null
  editing.value = !!saved.submitted && !!draft
  helperTab.value = saved.defaultHelper === 'embed' ? 'embed' : 'ai'
  fill(saved)
  if (draft) {
    for (const it of saved.items) {
      if (Object.prototype.hasOwnProperty.call(draft, it.id)) answers[it.id] = draft[it.id]
    }
  }
  writingKey = key
}

watch(answers, () => {
  if (!applying && active.value && (!data.value?.submitted || editing.value)) writeAnswerDraft(writingKey, answers)
}, { flush: 'sync' })
watch(() => [props.lessonId, props.page.id], () => {
  writingKey = ''
  data.value = null
  load()
})
onMounted(load)
</script>

<style scoped>
.survey-workspace.has-ai {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr));
  gap: 16px;
  align-items: start;
}
.workspace-ai { min-width: 0; display: flex; flex-direction: column; gap: 10px; }
.helper-switch { align-self: flex-start; }
.embed-card {
  border: 1px solid var(--el-border-color);
  border-radius: 10px;
  background: var(--el-bg-color);
  overflow: hidden;
}
.embed-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  background: var(--el-fill-color-light);
  border-bottom: 1px solid var(--el-border-color-lighter);
}
.embed-head h3 { margin: 0; font-size: 15px; }
.embed-actions { display: flex; align-items: center; gap: 8px; }
.embed-body { display: flex; flex-direction: column; }
.embed-tip { margin: 0; padding: 6px 12px; font-size: 12px; color: var(--el-text-color-secondary); border-bottom: 1px solid var(--el-border-color-lighter); }
.embed-prompts { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 8px 12px; background: var(--el-fill-color-lighter); border-bottom: 1px solid var(--el-border-color-lighter); }
.embed-prompts-label { font-size: 12px; color: var(--el-text-color-secondary); }
.embed-prompt-chip { border: 1px solid var(--el-border-color); background: var(--el-bg-color); color: var(--el-text-color-regular); border-radius: 999px; padding: 3px 10px; font-size: 12px; cursor: pointer; text-align: left; }
.embed-prompt-chip:hover { border-color: var(--el-color-primary); color: var(--el-color-primary); }
.embed-frame { width: 100%; height: 520px; border: 0; background: #fff; }
.workspace-main { min-width: 0; }
.form { max-width: 720px; }
.form :deep(.el-form-item__label), .form :deep(.el-radio__label), .form :deep(.el-checkbox__label) {
  font-size: var(--survey-question-size, var(--el-font-size-base)); line-height: 1.5; overflow-wrap: anywhere; white-space: normal;
}
.form :deep(.el-radio), .form :deep(.el-checkbox) { height: auto; min-height: 32px; max-width: 100%; }
.form :deep(.match), .form :deep(.match button) { font-size: var(--survey-question-size, var(--el-font-size-base)); overflow-wrap: anywhere; }
.survey-prompt { flex-basis: 100%; margin: 0 0 8px; padding: 8px 12px; font-size: var(--survey-question-size, inherit); line-height: 1.6; background: var(--el-fill-color-light); border-left: 3px solid var(--el-color-primary); }
.num { width: 180px; }
.col { display: flex; flex-direction: column; align-items: flex-start; }
.mb { margin-bottom: 12px; }
.muted { color: var(--el-text-color-secondary); font-size: 12px; }
.ml { margin-left: 8px; }
.review-list { display: flex; flex-direction: column; gap: 10px; margin-bottom: 14px; }
.review-item { border: 1px solid var(--el-border-color-lighter); border-radius: 8px; padding: 10px 12px; background: var(--el-bg-color); }
.review-item.is-ok { border-left: 4px solid var(--el-color-success); }
.review-item.is-bad { border-left: 4px solid var(--el-color-danger); background: var(--el-color-danger-light-9); }
.review-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 6px; }
.review-stem { font-weight: 600; font-size: var(--survey-question-size, 14px); line-height: 1.5; overflow-wrap: anywhere; }
.review-line { font-size: var(--survey-question-size, 13px); line-height: 1.6; margin-top: 2px; overflow-wrap: anywhere; }
.review-line .label { color: var(--el-text-color-secondary); }
.review-line.ok-ans { color: var(--el-color-success-dark-2); font-weight: 500; }
.review-line.analysis { color: var(--el-text-color-regular); background: var(--el-fill-color-lighter); padding: 4px 8px; border-radius: 4px; margin-top: 4px; }
</style>
