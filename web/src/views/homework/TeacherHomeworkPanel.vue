<template>
  <div v-if="data" class="panel">
    <el-divider content-position="left">学生作品（{{ submitted }}/{{ data.students.length }} 已交）</el-divider>
    <div class="ops">
      <el-button size="small" @click="load">刷新</el-button>
      <el-button size="small" :disabled="!submitted" @click="zip">打包下载全部作品</el-button>
      <el-button size="small" :disabled="!submitted" @click="carousel = true">循环展播</el-button>
      <el-button size="small" :disabled="!submitted" @click="regrade">按当前规则重新自动评分</el-button>
      <el-button size="small" :disabled="!submitted" @click="openStats">评分点通过率</el-button>
      <el-radio-group v-model="filter" size="small">
        <el-radio-button value="all">全部</el-radio-button>
        <el-radio-button value="done">已交</el-radio-button>
        <el-radio-button value="todo">未交</el-radio-button>
        <el-radio-button value="ungraded">待批阅</el-radio-button>
      </el-radio-group>
    </div>
    <div v-if="selected.length" class="batch">
      <span>偷懒模式 · 已选 {{ selected.length }} 份：</span>
      <el-input-number v-model="batchScore" :min="0" :max="1000" size="small" placeholder="分数" controls-position="right" class="w110" />
      <el-select v-model="batchRating" clearable size="small" placeholder="评价" class="w90">
        <el-option label="好评" value="GOOD" /><el-option label="中评" value="OK" /><el-option label="差评" value="BAD" />
      </el-select>
      <el-input v-model="batchComment" size="small" placeholder="统一评语（可选）" class="w200" />
      <el-checkbox v-model="skipGraded" size="small">跳过已批阅的</el-checkbox>
      <el-button size="small" type="primary" @click="batchGrade">批量批阅</el-button>
      <el-button size="small" :disabled="!selected.some(supportsAi)" @click="openAi(selected)">AI 批阅所选 Mind+ 作品</el-button>
    </div>
    <div v-if="isMobile" class="hb-m-list">
      <el-empty v-if="!rows.length" description="暂无匹配学生" :image-size="40" />
      <div v-for="row in rows" :key="row.studentId" class="hb-m-card">
        <div class="hb-m-card-head">
          <div class="hb-m-card-title">
            <el-checkbox v-if="row.id" :model-value="selected.some(s => s.id === row.id)" @change="(v: any) => toggleMobileSelect(row, !!v)" />
            {{ row.studentName }} <span class="muted">#{{ row.studentNo }}</span>
          </div>
          <el-tag v-if="!row.id" size="small" type="info">未交</el-tag>
          <el-tag v-else-if="row.returned" size="small" type="danger">已发回重做</el-tag>
          <el-tag v-else-if="row.teacherScore != null" size="small" type="success">{{ row.teacherScore }}分{{ row.rating ? ' · ' + ratingLabel[row.rating] : '' }}</el-tag>
          <el-tag v-else size="small" type="warning">待批阅</el-tag>
        </div>
        <template v-if="row.id">
          <div v-if="row.title" class="w-title">《{{ row.title }}》<span v-if="row.selfScore != null" class="muted">自评 {{ row.selfScore }}</span></div>
          <div class="m-file-row">
            <el-link type="primary" @click="download(row)">{{ row.fileName }}</el-link>
            <el-button v-if="/\.(mpcode|mp)$/i.test(row.fileName || '')" link type="success" size="small" @click="viewBlocks(row)">看积木</el-button>
          </div>
          <div class="muted">{{ fmtTime(row.submittedAt) }} · {{ row.pcName || '' }}{{ row.late ? ' · 补交' : '' }}{{ row.submitCount > 1 ? ` · 交${row.submitCount}次` : '' }}</div>
          <div v-if="row.autoDetail" class="auto-cell mt4">
            <b :class="autoClass(row)">自动分 {{ row.autoScore }}/{{ row.autoMax }}</b>
            <span v-if="failedItems(row).length" class="failed">缺：{{ failedItems(row).join('、') }}</span>
            <span v-else class="allok">全部通过</span>
          </div>
          <div v-if="data.config.peerReview && row.peerAvg != null" class="muted">互评：{{ row.peerAvg }}</div>
          <div v-if="row.teacherComment" class="muted">评语：{{ row.teacherComment }}</div>
          <div class="hb-m-actions">
            <el-button size="small" type="primary" @click="openGrade(row)">批阅</el-button>
            <el-button v-if="supportsAi(row)" size="small" @click="openAi([row])">AI 批阅</el-button>
            <el-button v-if="!row.returned" size="small" type="danger" plain @click="returnRedo(row)">发回</el-button>
            <el-button size="small" :type="row.essence ? 'warning' : 'default'" plain @click="essence(row)">{{ row.essence ? '★精华' : '☆设精华' }}</el-button>
          </div>
        </template>
        <div v-else-if="blockPage" class="hb-m-actions">
          <el-button size="small" type="success" plain @click="viewDraft(row)">看拼到哪了</el-button>
        </div>
      </div>
    </div>
    <el-table v-else :data="rows" row-key="studentId" size="small" stripe @selection-change="(v: any[]) => (selected = v)">
      <el-table-column type="selection" width="40" :selectable="(r: any) => !!r.id" reserve-selection />
      <el-table-column prop="studentNo" label="班内学号" width="100" />
      <el-table-column prop="studentName" label="姓名" width="100" />
      <el-table-column label="作品" min-width="180">
        <template #default="{ row }: { row: any }">
          <template v-if="row.id">
            <div v-if="row.title" class="w-title">《{{ row.title }}》<span v-if="row.selfScore != null" class="muted">自评 {{ row.selfScore }}</span></div>
            <el-link type="primary" @click="download(row)">{{ row.fileName }}</el-link>
            <el-button v-if="/\.(mpcode|mp)$/i.test(row.fileName || '')" link type="success" size="small" class="ml" @click="viewBlocks(row)">看积木</el-button>
            <el-tag v-if="row.returned" size="small" type="danger" class="ml">已发回重做</el-tag>
            <div class="muted">{{ fmtTime(row.submittedAt) }} · {{ row.pcName || '' }}{{ row.late ? ' · 补交' : '' }}{{ row.submitCount > 1 ? ` · 交${row.submitCount}次` : '' }}</div>
          </template>
          <template v-else>
            <el-tag size="small" type="info">未交</el-tag>
            <el-button v-if="blockPage" link type="success" size="small" class="ml" @click="viewDraft(row)">看拼到哪了</el-button>
          </template>
        </template>
      </el-table-column>
      <el-table-column label="自动分" min-width="180">
        <template #default="{ row }: { row: any }">
          <el-popover v-if="row.autoDetail" trigger="hover" :width="520">
            <template #reference>
              <span class="auto-cell">
                <b :class="autoClass(row)">{{ row.autoScore }}/{{ row.autoMax }}</b>
                <span v-if="failedItems(row).length" class="failed">缺：{{ failedItems(row).join('、') }}</span>
                <span v-else class="allok">全部通过</span>
              </span>
            </template>
            <AutoDetail :detail="row.autoDetail" />
          </el-popover>
          <span v-else>—</span>
        </template>
      </el-table-column>
      <el-table-column v-if="data.config.peerReview" prop="peerAvg" label="互评" width="76" />
      <el-table-column label="教师评分" width="108">
        <template #default="{ row }: { row: any }">{{ row.teacherScore ?? '' }}<span v-if="row.rating" class="rating">{{ ratingLabel[row.rating] }}</span></template>
      </el-table-column>
      <el-table-column prop="teacherComment" label="评语" min-width="130" show-overflow-tooltip />
      <el-table-column label="操作" width="268" fixed="right">
        <template #default="{ row }: { row: any }">
          <template v-if="row.id">
            <el-button link type="primary" @click="openGrade(row)">批阅</el-button>
            <el-button v-if="supportsAi(row)" link type="primary" @click="openAi([row])">AI 批阅</el-button>
            <el-button v-if="!row.returned" link type="danger" @click="returnRedo(row)">发回</el-button>
            <el-button link :type="row.essence ? 'warning' : 'info'" @click="essence(row)">{{ row.essence ? '★精华' : '☆设精华' }}</el-button>
          </template>
        </template>
      </el-table-column>
    </el-table>

    <WorksCarousel v-model="carousel" :students="data.students" />
    <TeacherAiReviews :key="`${lessonId}:${page.id}`" v-model="aiVisible" kind="mindplus" :entries="aiEntries" />
    <el-dialog v-model="gradeVisible" :title="`批阅：${grading?.studentName}`" width="min(94vw, 520px)" append-to-body>
      <el-form label-width="5.5rem">
        <template v-if="data.rubric?.length">
          <el-form-item v-for="it in data.rubric" :key="it.id" :label="it.name">
            <el-input-number v-model="rubricScores[it.id]" :min="0" :max="it.maxScore" />
            <span class="muted">满分 {{ it.maxScore }}</span>
          </el-form-item>
          <el-form-item label="合计"><b>{{ rubricTotal }}</b></el-form-item>
        </template>
        <el-form-item v-else label="分数">
          <el-input-number v-model="score" :min="0" :max="1000" :precision="1" />
          <el-button v-if="grading?.autoScore != null" link type="primary" @click="score = grading.autoScore">采用自动分 {{ grading.autoScore }}</el-button>
        </el-form-item>
        <el-form-item label="评价">
          <el-radio-group v-model="rating">
            <el-radio-button value="GOOD">好评</el-radio-button><el-radio-button value="OK">中评</el-radio-button>
            <el-radio-button value="BAD">差评</el-radio-button><el-radio-button value="">不评</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="评语"><el-input v-model="comment" type="textarea" :rows="3" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="gradeVisible = false">取消</el-button>
        <el-button type="primary" @click="saveGrade">保存</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="statsDlg" title="评分点通过率" width="min(94vw, 620px)" append-to-body>
      <el-table :data="stats" size="small" border empty-text="没有自动评分记录">
        <el-table-column prop="seq" label="#" width="40" />
        <el-table-column label="评分点" min-width="200">
          <template #default="{ row }: { row: any }">{{ row.name }}<span v-if="row.note" class="muted">（{{ row.note }}）</span></template>
        </el-table-column>
        <el-table-column label="通过" width="90"><template #default="{ row }: { row: any }">{{ row.passed }}/{{ row.total }}</template></el-table-column>
        <el-table-column label="通过率" width="180">
          <template #default="{ row }: { row: any }">
            <el-progress :percentage="row.rate ?? 0" :status="(row.rate ?? 0) < 60 ? 'exception' : 'success'" />
          </template>
        </el-table-column>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { api, errMsg } from '../../api/client'
import { useIsMobile } from '../../composables/useIsMobile'
import { useLessonSync } from '../../composables/useLessonSync'
import { fmtTime } from '../../utils/format'
import AutoDetail from './AutoDetail.vue'
import WorksCarousel from './WorksCarousel.vue'
import TeacherAiReviews from '../../components/TeacherAiReviews.vue'

const props = defineProps<{ lessonId: number; page: any; inModal?: boolean }>()
const isMobile = useIsMobile()
const data = ref<any>(null)
const filter = ref('all')
const gradeVisible = ref(false)
const grading = ref<any>(null)
const score = ref<number | undefined>()
const comment = ref('')
const rating = ref('')
const carousel = ref(false)
const ratingLabel: Record<string, string> = { GOOD: '好评', OK: '中评', BAD: '差评' }
const selected = ref<any[]>([])
const aiVisible = ref(false)
const aiEntries = ref<{ id: number; name: string; version: string }[]>([])
const batchScore = ref<number | undefined>()
const batchRating = ref('')
const batchComment = ref('')
const skipGraded = ref(true)
const rubricScores = reactive<Record<string, number>>({})

const submitted = computed(() => data.value?.students.filter((s: any) => s.id).length || 0)
const rows = computed(() => {
  const all = data.value?.students || []
  if (filter.value === 'done') return all.filter((s: any) => s.id)
  if (filter.value === 'todo') return all.filter((s: any) => !s.id)
  if (filter.value === 'ungraded') return all.filter((s: any) => s.id && s.teacherScore == null)
  return all
})
// 自动分一眼看懂：满分绿色、不到六成红色，下面直接列出没通过的评分点
function failedItems(row: any): string[] {
  try {
    return (JSON.parse(row.autoDetail) as any[]).filter(d => !d.passed).map(d => d.name)
  } catch {
    return []
  }
}
function autoClass(row: any) {
  const r = row.autoMax ? row.autoScore / row.autoMax : 0
  return r >= 0.999 ? 'sc-full' : r < 0.6 ? 'sc-low' : 'sc-mid'
}
const rubricTotal = computed(() => Object.values(rubricScores).reduce((a, b) => a + (Number(b) || 0), 0))
const base = () => `/teacher/homework/lessons/${props.lessonId}/pages/${props.page.id}`
function supportsAi(row: any) { return !!row.id && /\.(mpcode|mp)$/i.test(row.fileName || '') }
function openAi(works: any[]) {
  aiEntries.value = works.filter(supportsAi).map(row => ({
    id: row.id, name: row.studentName, version: `${row.submittedAt}:${row.autoDetail || ''}`
  }))
  aiVisible.value = true
}
// Mind+ / 平台图形化编程交的 .mpcode：在图形化编程里只读打开
function viewBlocks(row: any) {
  const q = new URLSearchParams({ file: `/api/homework/submissions/${row.id}/file`, readonly: '1', title: `${row.studentName} 的作品` })
  window.open(`/mpblocks/index.html?${q}`, '_blank')
}
const blockPage = ref(false)
function loadConfig() {
  api.get(`/teacher/homework/pages/${props.page.id}/config`).then((c: any) => { blockPage.value = !!c?.blockEditor }).catch(() => { blockPage.value = false })
}
// 还没交：看学生自动保存的积木
function viewDraft(row: any) {
  window.open(`/mpblocks/index.html?lesson=${props.lessonId}&page=${props.page.id}&student=${row.studentId}`, '_blank')
}

function toggleMobileSelect(row: any, checked: boolean) {
  if (checked) {
    if (!selected.value.some(s => s.id === row.id)) selected.value = [...selected.value, row]
  } else {
    selected.value = selected.value.filter(s => s.id !== row.id)
  }
}

async function load() {
  data.value = await api.get(base())
  if (selected.value.length) {
    const map = new Map<number, any>((data.value?.students || []).filter((s: any) => s.id).map((s: any) => [s.id, s]))
    selected.value = selected.value.map(s => map.get(s.id)).filter(Boolean)
  }
}

const statsDlg = ref(false)
const stats = ref<any[]>([])
async function openStats() {
  try {
    stats.value = await api.get(`/teacher/homework/lessons/${props.lessonId}/pages/${props.page.id}/rule-stats`)
    statsDlg.value = true
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

function download(row: any) {
  api.download(`/homework/submissions/${row.id}/file`, row.fileName)
}

function zip() {
  api.download(base() + '/zip')
}

async function regrade() {
  const n = await api.post(base() + '/regrade')
  ElMessage.success(`已重新评分 ${n} 份作品`)
  await load()
}

function openGrade(row: any) {
  grading.value = row
  score.value = row.teacherScore ?? undefined
  comment.value = row.teacherComment || ''
  rating.value = row.rating || ''
  Object.keys(rubricScores).forEach(k => delete rubricScores[k])
  const prev = row.rubricScores ? JSON.parse(row.rubricScores) : {}
  data.value.rubric?.forEach((it: any) => { rubricScores[it.id] = prev[it.id] ?? 0 })
  gradeVisible.value = true
}

async function saveGrade() {
  try {
    await api.put(`/teacher/homework/submissions/${grading.value.id}/grade`, data.value.rubric?.length
      ? { rubricScores, comment: comment.value, rating: rating.value }
      : { score: score.value, comment: comment.value, rating: rating.value })
    gradeVisible.value = false
    ElMessage.success('已保存')
    await load()
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

async function returnRedo(row: any) {
  try {
    const { value } = await ElMessageBox.prompt(`发回 ${row.studentName} 的作品重做，可写一句说明（可选）`, '发回重做', { inputPlaceholder: '如：画面再丰富一些' })
    await api.post(`/teacher/homework/submissions/${row.id}/return`, { note: value || null })
    ElMessage.success('已发回')
    await load()
  } catch (err) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error(errMsg(err))
  }
}

async function batchGrade() {
  if (batchScore.value == null && !batchRating.value && !batchComment.value) { ElMessage.warning('请填写分数或评语'); return }
  try {
    const n = await api.post('/teacher/homework/submissions/batch-grade', {
      ids: selected.value.map(r => r.id), score: batchScore.value ?? null, rating: batchRating.value, comment: batchComment.value, skipGraded: skipGraded.value
    })
    ElMessage.success(`已批阅 ${n} 份`)
    await load()
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

async function essence(row: any) {
  await api.put(`/teacher/homework/submissions/${row.id}/essence`, { essence: !row.essence })
  row.essence = !row.essence
}

useLessonSync(props.lessonId, {
  tabName: props.inModal ? undefined : 'pages',
  events: ['HOMEWORK_CHANGED', 'ATTENDANCE_CHANGED'],
  load
})

watch(() => props.page.id, () => { loadConfig(); load() })
onMounted(() => { loadConfig(); load() })
</script>

<style scoped>
.ops { display: flex; gap: 8px; align-items: center; margin-bottom: 10px; flex-wrap: wrap; }
.muted { color: var(--el-text-color-secondary); font-size: 0.78rem; margin-left: 6px; }
.batch { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding: 8px 10px; margin-bottom: 8px; background: var(--el-color-primary-light-9); border-radius: 6px; font-size: 0.85rem; }
.w90 { width: 100px; max-width: 100%; } .w110 { width: 120px; max-width: 100%; } .w200 { width: 200px; max-width: 100%; }
.ml { margin-left: 6px; }
.mt4 { margin-top: 4px; }
.m-file-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.auto-cell { display: inline-flex; flex-direction: column; cursor: default; line-height: 1.4; }
.auto-cell b { font-size: 0.92rem; }
.sc-full { color: var(--el-color-success); } .sc-mid { color: var(--el-color-warning); } .sc-low { color: var(--el-color-danger); }
.failed { font-size: 0.78rem; color: var(--el-color-danger); }
.allok { font-size: 0.78rem; color: var(--el-color-success); }
.w-title { font-weight: 600; font-size: 0.88rem; }
.rating { margin-left: 6px; font-size: 0.78rem; color: var(--el-color-warning); }
</style>
