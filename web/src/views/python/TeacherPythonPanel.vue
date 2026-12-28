<template>
  <el-alert v-if="error" :title="error" type="warning" :closable="false" show-icon />
  <el-empty v-else-if="data && !data.problem" description="还没有选择 Python 题目" />
  <div v-else-if="data">
    <div class="head">
      <div>
        <b>{{ data.problem.title }}</b>
        <span class="muted ml8">v{{ data.problem.version }} · {{ data.problem.cases.length }} 个测试点 · 满分 {{ data.problem.totalScore }}</span>
      </div>
      <div class="ops">
        <span class="muted">开放参考代码</span>
        <el-switch v-model="showRef" @change="toggleRef" />
        <el-popconfirm title="按每位学生最近一次提交的代码重新评测？" @confirm="regrade">
          <template #reference><el-button size="small" :loading="regrading">重新评测</el-button></template>
        </el-popconfirm>
        <el-button size="small" @click="load">刷新</el-button>
        <el-button size="small" :disabled="!selected.length" @click="openAi(selected)">AI 批阅所选代码</el-button>
      </div>
    </div>
    <div class="stats">
      <el-tag>已提交 {{ submitted }} / {{ data.rows.length }}</el-tag>
      <el-tag type="success">满分 {{ fullCount }} 人</el-tag>
      <el-tag type="info">平均分 {{ avg }}</el-tag>
      <el-tag v-if="staleCount" type="warning">{{ staleCount }} 人成绩基于旧版题目，需重新评测</el-tag>
    </div>
    <div v-if="isMobile" class="hb-m-list">
      <div v-for="row in data.rows" :key="row.studentId" class="hb-m-card">
        <div class="hb-m-card-head">
          <div class="hb-m-card-title">
            <el-checkbox v-if="supportsAi(row)" :model-value="selected.some(s => s.studentId === row.studentId)" @change="(v: any) => toggleMobileSelect(row, !!v)" />
            {{ row.name }} <span class="muted">#{{ row.studentNo }}</span>
          </div>
          <span v-if="row.score != null" :class="{ full: Number(row.score) === Number(row.maxScore) }">{{ Number(row.score) }} / {{ Number(row.maxScore) }}</span>
          <span v-else-if="row.submissionId" class="muted">已保存未提交</span>
          <span v-else class="muted">未作答</span>
        </div>
        <div class="hb-m-meta">
          <span v-if="row.passes?.length">
            <span v-for="(p, i) in row.passes" :key="i" :class="['dot', p ? 'ok' : 'bad']" :title="`#${i + 1} ${p ? '通过' : '未通过'}`" />
          </span>
          <el-tag v-if="row.stale" type="warning" size="small">旧版</el-tag>
          <span>提交 {{ row.submitCount || 0 }} 次</span>
          <span v-if="row.gradedAt">{{ fmtTime(row.gradedAt) }}</span>
        </div>
        <div v-if="row.submissionId" class="hb-m-actions">
          <el-button size="small" type="primary" plain @click="viewCode(row)">查看代码</el-button>
          <el-button v-if="supportsAi(row)" size="small" @click="openAi([row])">AI 批阅</el-button>
        </div>
      </div>
    </div>
    <el-table v-else :data="data.rows" row-key="studentId" size="small" stripe max-height="520" @selection-change="(v: any[]) => (selected = v)">
      <el-table-column type="selection" width="40" :selectable="supportsAi" reserve-selection />
      <el-table-column prop="studentNo" label="班内学号" width="100" />
      <el-table-column prop="name" label="姓名" width="108" />
      <el-table-column label="得分" width="112" sortable :sort-method="(a: any, b: any) => Number(a.score ?? -1) - Number(b.score ?? -1)">
        <template #default="{ row }">
          <span v-if="row.score != null" :class="{ full: Number(row.score) === Number(row.maxScore) }">{{ Number(row.score) }} / {{ Number(row.maxScore) }}</span>
          <span v-else-if="row.submissionId" class="muted">已保存未提交</span>
          <span v-else class="muted">未作答</span>
        </template>
      </el-table-column>
      <el-table-column label="测试点" min-width="160">
        <template #default="{ row }">
          <span v-for="(p, i) in row.passes" :key="i" :class="['dot', p ? 'ok' : 'bad']" :title="`#${i + 1} ${p ? '通过' : '未通过'}`" />
          <el-tag v-if="row.stale" type="warning" size="small" class="ml8">旧版</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="submitCount" label="提交次数" width="96" />
      <el-table-column label="最近评测" width="154">
        <template #default="{ row }">{{ fmtTime(row.gradedAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="166">
        <template #default="{ row }">
          <el-button v-if="row.submissionId" link type="primary" @click="viewCode(row)">查看代码</el-button>
          <el-button v-if="supportsAi(row)" link type="primary" @click="openAi([row])">AI 批阅</el-button>
        </template>
      </el-table-column>
    </el-table>
    <TeacherAiReviews :key="`${lessonId}:${page.id}`" v-model="aiVisible" kind="python" :entries="aiEntries" />

    <el-dialog v-model="codeVisible" :title="`${current?.studentName} 的代码`" width="min(95vw, 760px)" append-to-body>
      <el-tabs v-if="current" v-model="codeTab">
        <el-tab-pane :label="`评分代码（${Number(current.score ?? 0)} / ${Number(current.maxScore ?? 0)}）`" name="graded">
          <PyEditor v-if="current.submittedCode != null" :model-value="current.submittedCode" readonly height="300px" />
          <el-empty v-else description="还没有提交评分" :image-size="50" />
        </el-tab-pane>
        <el-tab-pane v-if="current.draftCode !== current.submittedCode" label="最新草稿（未提交）" name="draft">
          <PyEditor :model-value="current.draftCode" readonly height="300px" />
        </el-tab-pane>
      </el-tabs>
      <div v-if="current?.detail?.length" class="detail">
        <el-tag v-for="d in current.detail" :key="d.seq" :type="d.passed ? 'success' : 'danger'" class="mr4">
          #{{ d.seq }} {{ d.passed ? '通过' : d.status }}
        </el-tag>
        <pre v-if="firstError" class="err">{{ firstError }}</pre>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import PyEditor from '../../components/PyEditor.vue'
import TeacherAiReviews from '../../components/TeacherAiReviews.vue'
import { api, errMsg } from '../../api/client'
import { useIsMobile } from '../../composables/useIsMobile'
import { useLessonSync } from '../../composables/useLessonSync'
import { fmtTime } from '../../utils/format'

const props = defineProps<{ lessonId: number; page: any }>()
const isMobile = useIsMobile()
const data = ref<any>(null)
const error = ref('')
const showRef = ref(false)
const regrading = ref(false)
const codeVisible = ref(false)
const current = ref<any>(null)
const codeTab = ref('graded')
const selected = ref<any[]>([])
const aiVisible = ref(false)
const aiEntries = ref<{ id: number; name: string; version: string }[]>([])

const base = computed(() => `/teacher/python/lessons/${props.lessonId}/pages/${props.page.id}`)
const graded = computed(() => (data.value?.rows || []).filter((r: any) => r.score != null))
const submitted = computed(() => graded.value.length)
const fullCount = computed(() => graded.value.filter((r: any) => Number(r.score) === Number(r.maxScore)).length)
const avg = computed(() => (graded.value.length ? (graded.value.reduce((s: number, r: any) => s + Number(r.score), 0) / graded.value.length).toFixed(1) : '-'))
const staleCount = computed(() => (data.value?.rows || []).filter((r: any) => r.stale).length)
const firstError = computed(() => current.value?.detail?.find((d: any) => d.stderr)?.stderr || '')

function supportsAi(row: any) { return !!row.submissionId && row.score != null && !row.stale }
function toggleMobileSelect(row: any, checked: boolean) {
  if (checked) {
    if (!selected.value.some(s => s.studentId === row.studentId)) selected.value = [...selected.value, row]
  } else {
    selected.value = selected.value.filter(s => s.studentId !== row.studentId)
  }
}
function openAi(works: any[]) {
  const ids = new Set(works.map(row => row.submissionId))
  aiEntries.value = (data.value?.rows || []).filter((row: any) => ids.has(row.submissionId) && supportsAi(row))
    .map((row: any) => ({ id: row.submissionId, name: row.name, version: String(row.gradedAt) }))
  aiVisible.value = true
}

async function load() {
  try {
    data.value = await api.get(base.value)
    showRef.value = !!data.value.showReference
    if (selected.value.length) {
      const map = new Map<number, any>((data.value?.rows || []).map((r: any) => [r.studentId, r]))
      selected.value = selected.value.map(s => map.get(s.studentId)).filter(Boolean)
    }
    error.value = ''
  } catch (err) {
    error.value = errMsg(err, '加载失败')
  }
}

async function toggleRef(v: string | number | boolean) {
  try {
    await api.put(`${base.value}/reference`, { show: !!v })
    ElMessage.success(v ? '已向学生开放参考代码' : '已关闭参考代码')
  } catch (err) {
    showRef.value = !v
    ElMessage.error(errMsg(err))
  }
}

async function regrade() {
  regrading.value = true
  try {
    const n = await api.post(`${base.value}/regrade`)
    ElMessage.success(`已重新评测 ${n} 份代码`)
    await load()
  } catch (err) {
    ElMessage.error(errMsg(err))
  } finally {
    regrading.value = false
  }
}

async function viewCode(row: any) {
  current.value = await api.get(`/teacher/python/submissions/${row.submissionId}`)
  codeTab.value = 'graded'
  codeVisible.value = true
}

useLessonSync(props.lessonId, {
  tabName: 'pages',
  events: ['PYTHON_CHANGED', 'ATTENDANCE_CHANGED'],
  load
})

watch(() => props.page.id, load)
onMounted(load)
</script>

<style scoped>
.head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
.ops { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.stats { display: flex; gap: 6px; margin-bottom: 8px; flex-wrap: wrap; }
.muted { color: var(--el-text-color-secondary); font-size: 0.78rem; }
.ml8 { margin-left: 8px; }
.mr4 { margin-right: 4px; }
.full { color: var(--el-color-success); font-weight: 600; }
.dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 3px; }
.dot.ok { background: var(--el-color-success); }
.dot.bad { background: var(--el-color-danger); }
.detail { margin-top: 8px; }
.err { color: var(--el-color-danger); background: var(--el-color-danger-light-9); padding: 8px; border-radius: 4px; white-space: pre-wrap; font-size: 12px; }
</style>
