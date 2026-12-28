<template>
  <div v-if="data">
    <div class="bar">
      <el-radio-group v-model="scope" size="small" @change="load">
        <el-radio-button value="CLASS">本班结果</el-radio-button>
        <el-radio-button value="GRADE">年级段结果</el-radio-button>
      </el-radio-group>
      <el-radio-group v-if="scope === 'CLASS'" v-model="viewMode" size="small">
        <el-radio-button value="DETAIL">学生作答明细</el-radio-button>
        <el-radio-button value="SUMMARY">汇总统计</el-radio-button>
      </el-radio-group>
      <el-radio-group v-if="scope === 'CLASS' && viewMode === 'DETAIL'" v-model="filterMode" size="small">
        <el-radio-button value="ALL">全部（{{ students.length }}）</el-radio-button>
        <el-radio-button value="UNSUBMITTED">未交（{{ unsubmittedCount }}）</el-radio-button>
        <el-radio-button v-if="hasGraded" value="WRONG">有错题（{{ wrongCount }}）</el-radio-button>
      </el-radio-group>
      <span v-if="scope === 'GRADE'" class="muted">同年级 {{ data.lessons }} 个课堂的汇总，不显示学生名字</span>
      <el-button size="small" @click="load">刷新</el-button>
      <el-button v-if="wallItems.length && scope === 'CLASS'" size="small" type="primary" @click="openWall">{{ ranked ? '论证墙投屏' : '弹幕投屏' }}</el-button>
    </div>
    <el-empty v-if="!items.length" description="还没有设置题目" />
    <template v-else>
      <div v-if="scope === 'CLASS' && viewMode === 'DETAIL'">
        <div class="muted mb8">
          已提交 {{ submittedCount }} / {{ students.length }} 人
          <template v-if="hasGraded"> · 全部答对 {{ allRightCount }} 人 · 共 {{ gradedTotal }} 道自动判分题</template>
        </div>
        <div v-if="isMobile" class="hb-m-list">
          <div v-for="row in filteredStudents" :key="row.studentId || row.studentNo" class="hb-m-card">
            <div class="hb-m-card-head">
              <div class="hb-m-card-title">{{ row.name }} <span class="muted">#{{ row.studentNo }}</span> <span v-if="row.groupLabel" class="muted">· {{ row.groupLabel }}</span></div>
              <el-tag v-if="!row.submitted" size="small" type="info">未提交</el-tag>
              <el-tag v-else-if="row.gradedCount > 0" size="small" :type="row.correctCount === row.gradedCount ? 'success' : 'warning'" effect="dark">
                对 {{ row.correctCount }}/{{ row.gradedCount }}
              </el-tag>
              <el-tag v-else size="small" type="success">已提交</el-tag>
            </div>
            <div v-if="row.submitted" class="hb-m-kv">
              <div v-for="(it, idx) in items" :key="it.id" class="hb-m-kv-item">
                <span class="k">第{{ idx + 1 }}题</span>
                <span class="v cell-ans" :class="cellJudgeClass(row, it.id)">
                  <span v-if="row.judgements?.[it.id] === true" class="mark ok">✓</span>
                  <span v-else-if="row.judgements?.[it.id] === false" class="mark bad">✗</span>
                  {{ fmtCell(it, row.answers?.[it.id]) }}
                </span>
              </div>
            </div>
          </div>
        </div>
        <el-table v-else :data="filteredStudents" size="small" border max-height="520">
          <el-table-column prop="studentNo" label="号" width="64" align="center" />
          <el-table-column prop="name" label="姓名" width="104" fixed />
          <el-table-column label="组别" width="96">
            <template #default="{ row }">{{ row.groupLabel || '—' }}</template>
          </el-table-column>
          <el-table-column label="状态" width="120" align="center">
            <template #default="{ row }">
              <el-tag v-if="!row.submitted" size="small" type="info">未提交</el-tag>
              <el-tag v-else-if="row.gradedCount > 0" size="small" :type="row.correctCount === row.gradedCount ? 'success' : 'warning'" effect="dark">
                对 {{ row.correctCount }}/{{ row.gradedCount }}
              </el-tag>
              <el-tag v-else size="small" type="success">已提交</el-tag>
            </template>
          </el-table-column>
          <el-table-column v-for="(it, idx) in items" :key="it.id" :label="`第${idx + 1}题`" min-width="116">
            <template #header>
              <el-tooltip :content="it.stem + (it.answer ? `（答案：${it.answer}）` : '')" placement="top">
                <span>第{{ idx + 1 }}题{{ it.answer ? '✓' : '' }}</span>
              </el-tooltip>
            </template>
            <template #default="{ row }">
              <span v-if="!row.submitted" class="muted">—</span>
              <span v-else class="cell-ans" :class="cellJudgeClass(row, it.id)">
                <span v-if="row.judgements?.[it.id] === true" class="mark ok">✓</span>
                <span v-else-if="row.judgements?.[it.id] === false" class="mark bad">✗</span>
                {{ fmtCell(it, row.answers?.[it.id]) }}
              </span>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <SurveyResults v-else :items="items" :results="data.results" :total="scope === 'CLASS' ? data.classSize : undefined" />
    </template>
    <el-dialog v-model="wallOpen" :title="ranked ? '本班论证墙 · 点赞排行榜' : '本班匿名弹幕'" fullscreen append-to-body destroy-on-close>
      <div class="wall-controls">
        <el-select v-if="wallItems.length > 1" v-model="wallItemId" aria-label="选择投屏题目">
          <el-option v-for="item in wallItems" :key="item.id" :label="item.stem" :value="item.id" />
        </el-select>
        <span>{{ wallComments.length }} 条展示中</span>
        <span v-if="ranked">共 {{ wallComments.reduce((sum, comment) => sum + comment.likes, 0) }} 个赞</span>
        <el-button v-if="!ranked && !managing" @click="paused = !paused">{{ paused ? '恢复滚动' : '暂停滚动' }}</el-button>
        <el-button @click="managing = !managing">{{ managing ? '返回投屏' : '管理弹幕' }}</el-button>
        <el-button @click="load">刷新</el-button>
        <el-button @click="wallOpen = false">退出投屏</el-button>
      </div>
      <h2>{{ wallItems.find(item => item.id === wallItemId)?.stem }}</h2>
      <template v-if="managing">
        <p class="muted">移除后，这条理由会退出投屏，原始作答仍可在调查结果查看。</p>
        <el-empty v-if="!allComments.length" description="暂时没有弹幕" />
        <ul v-else class="wall-manage-list">
          <li v-for="comment in allComments" :key="comment.id">
            <span>{{ comment.text }}</span>
            <el-tag v-if="wallStates[comment.state]" size="small" :type="comment.hidden ? 'warning' : 'success'">
              {{ wallStates[comment.state] }}
            </el-tag>
            <el-button size="small" :type="comment.hidden ? 'default' : 'danger'" plain
              :disabled="saving" @click="moderate(comment)">{{ comment.hidden ? '恢复展示' : '移除弹幕' }}</el-button>
          </li>
        </ul>
      </template>
      <el-empty v-else-if="!wallComments.length" :description="allComments.length ? '当前没有展示中的弹幕' : '等学生提交理由后，这里会出现弹幕'" />
      <ol v-else-if="ranked" class="wall-manage-list">
        <li v-for="(comment, index) in wallComments" :key="comment.id">
          <span>{{ index + 1 }}. {{ comment.text }}</span>
          <el-tag type="primary">{{ comment.likes }} 赞</el-tag>
        </li>
      </ol>
      <div v-else class="comment-wall" :class="{ paused }">
        <div v-for="(lane, index) in wallLanes" :key="index" class="wall-lane" :style="{ '--duration': (16 + lane.length * 7 + index * 3) + 's' }">
          <div class="wall-track">
            <span v-for="comment in lane" :key="comment.id" class="wall-comment">{{ comment.text }}</span>
          </div>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { api, errMsg } from '../../api/client'
import { useIsMobile } from '../../composables/useIsMobile'
import { useLessonSync } from '../../composables/useLessonSync'
import SurveyResults from './SurveyResults.vue'

const props = defineProps<{ lessonId: number; page: any; lesson?: any }>()
const isMobile = useIsMobile()
const data = ref<any>(null)
const scope = ref('CLASS')
const viewMode = ref<'DETAIL' | 'SUMMARY'>('DETAIL')
const filterMode = ref<'ALL' | 'UNSUBMITTED' | 'WRONG'>('ALL')
const items = computed(() => data.value?.config?.items || [])
const students = computed<any[]>(() => data.value?.students || [])
const gradedTotal = computed(() => items.value.filter((x: any) => x.answer && String(x.answer).trim()).length)
const hasGraded = computed(() => gradedTotal.value > 0)
const submittedCount = computed(() => students.value.filter(s => s.submitted).length)
const unsubmittedCount = computed(() => students.value.filter(s => !s.submitted).length)
const allRightCount = computed(() => students.value.filter(s => s.submitted && s.gradedCount > 0 && s.correctCount === s.gradedCount).length)
const wrongCount = computed(() => students.value.filter(s => s.submitted && s.gradedCount > 0 && s.correctCount < s.gradedCount).length)
const filteredStudents = computed(() => {
  if (filterMode.value === 'UNSUBMITTED') return students.value.filter(s => !s.submitted)
  if (filterMode.value === 'WRONG') return students.value.filter(s => s.submitted && s.gradedCount > 0 && s.correctCount < s.gradedCount)
  return students.value
})
function cellJudgeClass(row: any, id: string) {
  if (row.judgements?.[id] === true) return 'is-ok'
  if (row.judgements?.[id] === false) return 'is-bad'
  return ''
}
function fmtCell(it: any, v: any) {
  if (v == null || v === '') return '—'
  if (it.qtype === 'JUDGE') return v === 'T' ? '对' : '错'
  if (Array.isArray(v)) return v.join('')
  return String(v)
}

const wallOpen = ref(false)
const paused = ref(false)
const managing = ref(false)
const saving = ref(false)
const wallItemId = ref('')
const wallItems = computed<{ id: string; stem: string }[]>(() => data.value?.config?.nameMode === 'NONE'
  ? items.value.filter((item: any) => item.qtype === 'FILL' && !item.numeric) : [])
const ranked = computed(() => data.value?.config?.wallRank === true && data.value?.config?.studentWall === true)
type Comment = { id: string; text: string; hidden: boolean; state: string; likes: number }
const wallStates: Record<string, string> = {
  PENDING: '等待 AI 审核', RUNNING: 'AI 审核中', APPROVED: 'AI 已通过',
  REJECTED: 'AI 未通过', FAILED: 'AI 暂不可用', MANUAL: '教师已处理',
}
const allComments = computed<Comment[]>(() => {
  const stats = data.value?.results?.items?.find((item: any) => item.id === wallItemId.value)
  return (stats?.texts || []).map((row: any) => ({
    id: row.wallId, text: String(row.text ?? '').trim(), hidden: row.wallHidden === true, state: row.wallAiState ?? '', likes: Number(row.likes || 0),
  })).filter((comment: Comment) => comment.id && comment.text)
})
const wallComments = computed(() => {
  const visible = allComments.value.filter(comment => !comment.hidden)
  return ranked.value ? visible.sort((a, b) => b.likes - a.likes || Number(a.id) - Number(b.id)) : visible
})
const wallLanes = computed(() => {
  const count = Math.min(4, wallComments.value.length)
  return Array.from({ length: count }, (_, index) => wallComments.value.filter((_, i) => i % count === index))
})
function openWall() {
  wallItemId.value = wallItems.value[0]?.id || ''
  paused.value = false
  managing.value = false
  wallOpen.value = true
}
let request = 0
const surveyUrl = computed(() => `/teacher/activity/lessons/${props.lessonId}/pages/${props.page.id}/survey`)

async function load() {
  if (saving.value) return
  const version = ++request
  const result = await api.get(surveyUrl.value, { scope: scope.value })
  if (version === request) data.value = result
}

async function moderate(comment: Comment) {
  const version = ++request
  saving.value = true
  try {
    const result = await api.put(`${surveyUrl.value}/wall/${comment.id}`, { hidden: !comment.hidden })
    if (version === request) data.value = result
  } catch (error) {
    ElMessage.error(errMsg(error, '弹幕状态更新失败'))
  } finally {
    saving.value = false
    if (version !== request) load()
  }
}

useLessonSync(props.lessonId, {
  tabName: 'pages',
  events: ['SURVEY_CHANGED', 'survey-wall-changed', 'ATTENDANCE_CHANGED'],
  filter: (e) => e.type !== 'survey-wall-changed' || e.data === Number(props.page.id),
  load: () => { if (scope.value === 'CLASS') return load() }
})

onMounted(load)
watch(surveyUrl, () => { ++request; wallOpen.value = false; data.value = null; filterMode.value = 'ALL'; load() })
watch(wallItems, allowed => {
  if (wallOpen.value && !allowed.some(item => item.id === wallItemId.value)) wallOpen.value = false
})
onBeforeUnmount(() => { ++request })
</script>

<style scoped>
.bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.mb8 { margin-bottom: 8px; }
.muted { color: var(--el-text-color-secondary); font-size: 12px; }
.cell-ans { display: inline-flex; align-items: center; gap: 4px; word-break: break-all; }
.cell-ans.is-ok { color: var(--el-color-success-dark-2); }
.cell-ans.is-bad { color: var(--el-color-danger); font-weight: 600; }
.mark { font-weight: 700; }
.wall-controls { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
.wall-manage-list { list-style: none; padding: 0; margin: 12px 0; display: flex; flex-direction: column; gap: 8px; }
.wall-manage-list li { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 8px 12px; border: 1px solid var(--el-border-color-lighter); border-radius: 6px; }
.comment-wall { position: relative; overflow: hidden; min-height: 60vh; display: flex; flex-direction: column; justify-content: space-evenly; gap: 16px; background: #0f172a; border-radius: 12px; padding: 24px 0; }
.wall-lane { overflow: hidden; white-space: nowrap; }
.wall-track { display: inline-flex; gap: 28px; padding-left: 100%; animation: wall-scroll var(--duration, 24s) linear infinite; }
.comment-wall.paused .wall-track { animation-play-state: paused; }
.wall-comment { display: inline-block; padding: 10px 20px; border-radius: 999px; background: rgba(255, 255, 255, 0.14); color: #f8fafc; font-size: 20px; line-height: 1.4; }
@keyframes wall-scroll { from { transform: translateX(0); } to { transform: translateX(-100%); } }
</style>
