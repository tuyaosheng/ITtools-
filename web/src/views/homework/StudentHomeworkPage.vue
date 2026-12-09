<template>
  <div v-if="data" class="hw">
    <!-- 编辑器提交后同步更新下方的作品结果。 -->
    <template v-if="data.config.blockEditor">
      <div class="mpb-bar">
        <span class="muted">修改积木后，停下几秒会自动保存并提交。评分结果显示在编辑器顶部。</span>
        <span class="grow" />
        <template v-if="!cover">
          <el-button size="small" @click="setCover(true)">铺满窗口</el-button>
          <el-button size="small" @click="mpbFull">全屏</el-button>
        </template>
        <el-link :href="mpbSrc" target="_blank" type="primary">在新窗口打开</el-link>
      </div>
      <div ref="mpbWrap" class="mpb-wrap" :class="{ cover }">
        <!-- 铺满窗口：课堂页面窄（左边导航、右边举手栏占了位置）时自动铺满，按 Esc 或点“退出铺满”回到课堂页面 -->
        <div v-if="cover" class="mpb-cbar">
          <b>{{ page.title }}</b><span class="grow" />
          <el-button size="small" @click="mpbFull">全屏</el-button>
          <el-button size="small" type="primary" plain @click="setCover(false)">退出铺满（Esc）</el-button>
        </div>
        <div class="mpb-row">
        <!-- 同源 iframe：串口权限要显式放行，否则连不上掌控板 -->
        <iframe ref="mpbFrame" :src="mpbSrc" class="mpb-frame" @load="requestRfidUid" :class="{ dragging }" allow="serial; fullscreen; clipboard-write" />
        <!-- 自由悬浮置顶任务单：可拖动位置、拉边角缩放，始终固定在前台显示 -->
        <aside v-if="task?.title" ref="taskWinRef" class="task task-float" :class="{ folded: taskFolded, interacting: dragging }" :style="taskWinStyle" aria-label="置顶任务单窗口">
          <div class="task-head" title="按住此处拖动任务单位置" @pointerdown="startMove">
            <span class="drag-grip" aria-hidden="true">⋮⋮</span>
            <b>任务单</b>
            <span v-if="!taskFolded" class="task-title">{{ task.title }}</span>
            <span class="grow" />
            <el-button v-if="!taskFolded" size="small" text title="回到默认右侧位置与大小" @pointerdown.stop @click="resetTaskWin">复位</el-button>
            <el-button size="small" text @pointerdown.stop @click="toggleTaskFold">{{ taskFolded ? '展开' : '收起' }}</el-button>
          </div>
          <div v-show="!taskFolded" class="task-body">
            <el-alert v-if="task.missing" type="warning" :closable="false" title="找不到这个任务单页面，请告诉老师" />
            <el-alert v-else-if="!task.open" type="info" :closable="false" :title="`老师还没打开《${task.title}》，打开后这里就能填写`" >
              <el-button size="small" @click="loadTask">刷新</el-button>
            </el-alert>
            <template v-else-if="taskPage">
              <section v-if="rfidUid !== null" class="rfid-uid" aria-live="polite">
                <strong>实验一读到的卡号</strong>
                <code v-if="rfidUid">{{ rfidUid }}</code>
                <span v-else>请在同一浏览器完成实验一并刷卡，读到的编号会显示在这里。</span>
              </section>
              <PageContent :page="taskPage" />
              <StudentSurveyPage v-if="taskPage.pageType === 'SURVEY'" :lesson-id="lessonId" :page="taskPage" :lesson="lesson" />
              <StudentQuizPage v-else-if="taskPage.pageType === 'QUIZ'" :lesson-id="lessonId" :page="taskPage" />
            </template>
          </div>
          <template v-if="!taskFolded">
            <div class="rz rz-n" @pointerdown.stop.prevent="startResize($event, 'n')" />
            <div class="rz rz-s" @pointerdown.stop.prevent="startResize($event, 's')" />
            <div class="rz rz-w" @pointerdown.stop.prevent="startResize($event, 'w')" />
            <div class="rz rz-e" @pointerdown.stop.prevent="startResize($event, 'e')" />
            <div class="rz rz-nw" @pointerdown.stop.prevent="startResize($event, 'nw')" />
            <div class="rz rz-ne" @pointerdown.stop.prevent="startResize($event, 'ne')" />
            <div class="rz rz-sw" @pointerdown.stop.prevent="startResize($event, 'sw')" />
            <div class="rz rz-se" title="拖动调整任务单大小" @pointerdown.stop.prevent="startResize($event, 'se')" />
          </template>
        </aside>
        </div>
      </div>
    </template>
    <el-divider content-position="left">{{ data.config.blockEditor ? '也可以上传 Mind+ 文件' : '提交作品' }}</el-divider>
    <div class="submit-box">
      <el-alert v-if="data.config.allowedExts" type="info" :closable="false" :title="`允许的文件类型：${data.config.allowedExts}`" />
      <el-alert v-if="sub?.returned" type="error" :closable="false" show-icon
        :title="`老师发回了你的作品，请修改后重新提交${sub.returnNote ? '：' + sub.returnNote : ''}`" />
      <el-alert v-if="!data.canSubmit" type="warning" :closable="false" title="课堂已结束" />
      <template v-else>
        <div class="meta-row">
          <el-input v-model="title" placeholder="作品名（可选）" maxlength="100" class="w240" />
          <span class="muted">自我评分（0~100 分，可不填）</span>
          <el-input-number v-model="selfScore" :min="0" :max="100" controls-position="right" class="w120" placeholder="0~100" />
        </div>
        <el-input v-model="description" placeholder="作品简介（可选）" maxlength="500" type="textarea" :rows="2" />
        <div class="upload-row">
          <input ref="fileInput" type="file" @change="onFile" />
          <el-button type="primary" :loading="uploading" :disabled="!file" @click="submit">
            {{ data.submission ? '重新提交' : '提交作品' }}
          </el-button>
        </div>
      </template>
    </div>

    <el-card v-if="sub" shadow="never" class="result">
      <div class="res-head">
        <div>
          <b>已提交：</b><span v-if="sub.title" class="title">《{{ sub.title }}》</span>
          <el-link type="primary" @click="download(sub.id, sub.fileName)">{{ sub.fileName }}</el-link>
          <span class="muted">（{{ fmtSize(sub.fileSize) }} · {{ fmtTime(sub.submittedAt) }} · 第 {{ sub.submitCount }} 次提交{{ sub.late ? ' · 补交' : '' }}）</span>
        </div>
        <el-tag v-if="sub.essence" type="warning" effect="dark">精华作品</el-tag>
      </div>
      <div class="scores">
        <div v-if="sub.autoMax != null" class="score-box"><span>自动评分</span><b>{{ sub.autoScore }}/{{ sub.autoMax }}</b></div>
        <div class="score-box"><span>老师评分</span><b>{{ sub.teacherScore ?? '待批阅' }}</b><small v-if="sub.rating">{{ ratingLabel[sub.rating] }}</small></div>
        <div v-if="sub.selfScore != null" class="score-box"><span>自我评分</span><b>{{ sub.selfScore }}</b></div>
        <div v-if="data.config.peerReview" class="score-box"><span>同学互评</span><b>{{ sub.peerAvg ?? '—' }}</b><small>{{ sub.peerCount }} 人评</small></div>
      </div>
      <div v-if="sub.teacherComment" class="comment"><b>老师评语：</b>{{ sub.teacherComment }}</div>
      <StudentAiFeedback v-if="/\.(mpcode|mp)$/i.test(sub.fileName || '')" kind="mindplus" :submission-id="sub.id" :revision="sub.submittedAt" />
      <div v-if="rubricRows.length" class="rubric">
        <div v-for="r in rubricRows" :key="r.id" class="rubric-row"><span>{{ r.name }}</span><b>{{ r.score ?? '-' }}/{{ r.maxScore }}</b></div>
      </div>
      <AutoDetail v-if="sub.autoDetail" :detail="sub.autoDetail" class="mt" />
      <div v-if="sub.reviews?.length" class="reviews">
        <div class="sub-title">同学评价</div>
        <div v-for="(r, i) in sub.reviews" :key="i" class="review">{{ r.score }} 分 · {{ r.comment || '（无评语）' }}</div>
      </div>
    </el-card>

    <template v-if="data.config.showClassmates || data.config.peerReview">
      <el-divider content-position="left">同学作品{{ data.config.peerReview ? '（可互评）' : '' }}</el-divider>
      <el-button size="small" @click="loadClassmates">刷新</el-button>
      <el-table :data="classmates" size="small" class="mt">
        <el-table-column prop="studentName" label="同学" width="90" />
        <el-table-column label="组别" min-width="88">
          <template #default="{ row }: { row: any }">{{ groupText(row) }}</template>
        </el-table-column>
        <el-table-column label="作品">
          <template #default="{ row }: { row: any }">
            <el-link type="primary" @click="isBlockFile(row.fileName) ? openPeer(row) : download(row.id, row.fileName)">{{ row.fileName }}</el-link>
          </template>
        </el-table-column>
        <el-table-column prop="description" label="说明" show-overflow-tooltip />
        <el-table-column prop="peerAvg" label="平均分" width="70" />
        <el-table-column v-if="data.config.peerReview" label="我的评分" width="260">
          <template #default="{ row }: { row: any }">
            <div class="peer">
              <el-input-number v-model="row.myScore" :min="0" :max="100" size="small" controls-position="right" class="w90" />
              <el-input v-model="row.myComment" size="small" placeholder="评语" />
              <el-button size="small" type="primary" @click="review(row)">评</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>
      <el-dialog v-model="peerVisible" title="同学作品预览" width="min(1200px, 94vw)" append-to-body destroy-on-close>
        <template v-if="peer">
          <p>{{ peer.studentName }} · {{ groupText(peer) }}</p>
          <iframe class="peer-preview" :src="peerSrc" title="同学的积木程序" />
          <div v-if="data.config.peerReview" class="peer-review-form">
            <label for="peer-preview-score">评分</label>
            <el-input-number id="peer-preview-score" v-model="peer.myScore" :min="0" :max="100" :precision="0" />
            <el-input v-model="peer.myComment" placeholder="写下你对这份程序的点评" aria-label="点评" />
            <el-button type="primary" :loading="peerSaving" :disabled="peer.myScore == null" @click="savePeer">提交评价</el-button>
          </div>
        </template>
      </el-dialog>
    </template>
  </div>
</template>

<script setup lang="ts">
import StudentAiFeedback from '../../components/StudentAiFeedback.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { api, errMsg } from '../../api/client'
import { fmtSize, fmtTime } from '../../utils/format'
import AutoDetail from './AutoDetail.vue'
import PageContent from '../../components/PageContent.vue'
import StudentSurveyPage from '../activity/StudentSurveyPage.vue'
import StudentQuizPage from '../quiz/StudentQuizPage.vue'

const props = defineProps<{ lessonId: number; page: any; lesson?: any }>()
const data = ref<any>(null)
const file = ref<File | null>(null)
const description = ref('')
const title = ref('')
const selfScore = ref<number | undefined>()
const ratingLabel: Record<string, string> = { GOOD: '👍 好评', OK: '中评', BAD: '差评' }
const uploading = ref(false)
const classmates = ref<any[]>([])
const peer = ref<any>(null)
const peerVisible = ref(false)
const peerSaving = ref(false)
const peerSrc = computed(() => `/mpblocks/index.html?mode=peer&file=${encodeURIComponent(`/api/homework/submissions/${peer.value.id}/file`)}`)
function isBlockFile(name: string) { return /\.mp(code)?$/i.test(name) }
function groupText(row: any) {
  if (!row.groupNo) return '未分组'
  const numbered = `第${row.groupNo}组`
  return row.groupLabel && row.groupLabel !== numbered ? `${numbered} · ${row.groupLabel}` : numbered
}
function openPeer(row: any) {
  peer.value = { ...row }
  peerVisible.value = true
}
async function savePeer() {
  peerSaving.value = true
  try { if (await review(peer.value)) peerVisible.value = false }
  finally { peerSaving.value = false }
}
const fileInput = ref<HTMLInputElement>()

const sub = computed(() => data.value?.submission)
const rubricRows = computed(() => {
  if (!data.value?.rubric || !sub.value?.rubricScores) return []
  const scores = JSON.parse(sub.value.rubricScores)
  return data.value.rubric.map((i: any) => ({ ...i, score: scores[i.id] }))
})

const base = () => `/student/homework/lessons/${props.lessonId}/pages/${props.page.id}`
// 平台图形化编程（掌控板）
const mpbSrc = computed(() => `/mpblocks/index.html?lesson=${props.lessonId}&page=${props.page.id}`)
const mpbWrap = ref<HTMLElement>()
const mpbFrame = ref<HTMLIFrameElement>()
const rfidUid = ref<string | null>(null)
function requestRfidUid() {
  mpbFrame.value?.contentWindow?.postMessage({ type: 'mpblocks-rfid-uid-request' }, location.origin)
}
watch(mpbSrc, () => { rfidUid.value = null }, { flush: 'sync' })
function mpbFull() { mpbWrap.value?.requestFullscreen?.() }
// 铺满窗口：编辑器（加上任务单）在课堂页面里太窄时自动打开；学生关掉后本页不再自动打开
const cover = ref(false)
let checkedCoverFor: any = null
const COVER_KEY = 'mpb.coverOff'
function setCover(v: boolean) {
  cover.value = v
  if (!v) { try { sessionStorage.setItem(COVER_KEY, '1') } catch { /* 无痕 */ } }
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing && cover.value && !document.fullscreenElement) setCover(false)
}
window.addEventListener('keydown', onKey)
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
function autoCover() {
  if (props.lesson?.mpLayout === 'NORMAL') return
  if (props.lesson?.mpLayout === 'FULL') { setCover(true); return }
  let off = false
  try { off = sessionStorage.getItem(COVER_KEY) === '1' } catch { /* 无痕 */ }
  const w = mpbWrap.value?.clientWidth || 0
  if (!off && w && w < 760) cover.value = true
}
// 置顶自由悬浮任务单：可拖动位置与拉边角缩放，并记住窗口位置
const TASK_WIN_KEY = 'mpb.taskWin'
const MIN_WIN_W = 300
const MIN_WIN_H = 200
const taskWinRef = ref<HTMLElement>()
const dragging = ref(false)
function defaultTaskWin() {
  const vw = window.innerWidth || 1280
  const vh = window.innerHeight || 720
  const w = Math.min(390, Math.max(MIN_WIN_W, Math.round(vw * 0.34)))
  const h = Math.min(620, Math.max(280, vh - 120))
  return { x: Math.max(12, vw - w - 18), y: 82, w, h }
}
const taskWin = ref(defaultTaskWin())
function clampTaskWin() {
  const vw = window.innerWidth || 1280
  const vh = window.innerHeight || 720
  const maxW = Math.max(MIN_WIN_W, vw - 24)
  const maxH = Math.max(MIN_WIN_H, vh - 24)
  const w = Math.min(maxW, Math.max(MIN_WIN_W, Math.round(taskWin.value.w)))
  const h = Math.min(maxH, Math.max(MIN_WIN_H, Math.round(taskWin.value.h)))
  const visibleW = taskFolded.value ? 150 : w
  const x = Math.min(Math.max(8, vw - Math.min(visibleW, 180)), Math.max(8, Math.round(taskWin.value.x)))
  const y = Math.min(Math.max(8, vh - 46), Math.max(8, Math.round(taskWin.value.y)))
  taskWin.value = { x, y, w, h }
}
try {
  const raw = localStorage.getItem(TASK_WIN_KEY)
  if (raw) {
    const saved = JSON.parse(raw)
    if (saved && [saved.x, saved.y, saved.w, saved.h].every((n: any) => typeof n === 'number' && isFinite(n))) {
      taskWin.value = { x: saved.x, y: saved.y, w: saved.w, h: saved.h }
    }
  }
} catch { /* 无痕 */ }
function saveTaskWin() {
  try { localStorage.setItem(TASK_WIN_KEY, JSON.stringify(taskWin.value)) } catch { /* 无痕 */ }
}
function resetTaskWin() {
  taskFolded.value = false
  taskWin.value = defaultTaskWin()
  clampTaskWin()
  saveTaskWin()
}
function toggleTaskFold() {
  taskFolded.value = !taskFolded.value
  clampTaskWin()
}
const taskWinStyle = computed(() => {
  const base: Record<string, string> = {
    left: `${taskWin.value.x}px`,
    top: `${taskWin.value.y}px`
  }
  if (!taskFolded.value) {
    base.width = `${taskWin.value.w}px`
    base.height = `${taskWin.value.h}px`
  }
  return base
})
function startMove(e: PointerEvent) {
  if (e.button !== 0) return
  e.preventDefault()
  const x0 = e.clientX, y0 = e.clientY
  const startX = taskWin.value.x, startY = taskWin.value.y
  dragging.value = true
  const onMove = (ev: PointerEvent) => {
    const vw = window.innerWidth || 1280
    const vh = window.innerHeight || 720
    const curW = taskFolded.value ? (taskWinRef.value?.offsetWidth || 150) : taskWin.value.w
    const nextX = Math.min(Math.max(8, vw - Math.min(curW, 120)), Math.max(8 - curW + 120, startX + (ev.clientX - x0)))
    const nextY = Math.min(Math.max(8, vh - 44), Math.max(8, startY + (ev.clientY - y0)))
    taskWin.value = { ...taskWin.value, x: Math.round(nextX), y: Math.round(nextY) }
  }
  const onUp = () => {
    dragging.value = false
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
    saveTaskWin()
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
}
function startResize(e: PointerEvent, dir: 'n' | 's' | 'w' | 'e' | 'nw' | 'ne' | 'sw' | 'se') {
  if (e.button !== 0) return
  const x0 = e.clientX, y0 = e.clientY
  const { x: sx, y: sy, w: sw, h: sh } = taskWin.value
  dragging.value = true
  const onMove = (ev: PointerEvent) => {
    const vw = window.innerWidth || 1280
    const vh = window.innerHeight || 720
    const dx = ev.clientX - x0
    const dy = ev.clientY - y0
    let nx = sx, ny = sy, nw = sw, nh = sh
    if (dir.includes('e')) nw = Math.min(vw - sx - 8, Math.max(MIN_WIN_W, sw + dx))
    if (dir.includes('s')) nh = Math.min(vh - sy - 8, Math.max(MIN_WIN_H, sh + dy))
    if (dir.includes('w')) {
      const clampedDx = Math.min(sw - MIN_WIN_W, Math.max(8 - sx, dx))
      nx = sx + clampedDx
      nw = sw - clampedDx
    }
    if (dir.includes('n')) {
      const clampedDy = Math.min(sh - MIN_WIN_H, Math.max(8 - sy, dy))
      ny = sy + clampedDy
      nh = sh - clampedDy
    }
    taskWin.value = { x: Math.round(nx), y: Math.round(ny), w: Math.round(nw), h: Math.round(nh) }
  }
  const onUp = () => {
    dragging.value = false
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
    saveTaskWin()
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
}
const onViewportResize = () => clampTaskWin()
window.addEventListener('resize', onViewportResize)
onBeforeUnmount(() => window.removeEventListener('resize', onViewportResize))
// 编辑器里交了作品：刷新下面的提交结果
function onMpbMessage(e: MessageEvent) {
  if (e.origin !== location.origin) return
  if (!mpbFrame.value || e.source !== mpbFrame.value.contentWindow) return
  if (e.data?.type === 'mpblocks-submitted') {
    if (String(e.data.lesson) !== String(props.lessonId) || String(e.data.page) !== String(props.page.id) || !data.value) return
    data.value.submission = e.data.submission
    data.value.canSubmit = e.data.canSubmit
    return
  }
  if (e.data?.type === 'mpblocks-exit-expanded' && cover.value && !document.fullscreenElement) {
    setCover(false)
    return
  }
  if (e.data?.type !== 'mpblocks-rfid-uid') return
  if (String(e.data.lesson) !== String(props.lessonId) || String(e.data.page) !== String(props.page.id)) return
  const uid = e.data.uid
  if (typeof uid === 'string' && (!uid || /^[0-9a-f]{4,20}$/i.test(uid))) rfidUid.value = uid
}
window.addEventListener('message', onMpbMessage)
onBeforeUnmount(() => window.removeEventListener('message', onMpbMessage))

// 任务单
const task = ref<any>(null)
const taskPage = ref<any>(null)
const taskFolded = ref(false)
clampTaskWin()
async function loadTask() {
  task.value = null
  taskPage.value = null
  try {
    task.value = await api.get(`/student/mpblocks/lessons/${props.lessonId}/pages/${props.page.id}/task`)
    if (task.value?.open && task.value.pageId) taskPage.value = await api.get(`/student/lessons/${props.lessonId}/pages/${task.value.pageId}`)
  } catch {
    /* 没有任务单 */
  }
}

async function load() {
  data.value = await api.get(base())
  const tp = data.value.config.blockEditor && data.value.config.taskPageTitle ? loadTask() : (task.value = null, Promise.resolve())
  // 第一次打开这一页时看宽度够不够，不够就铺满窗口（交作品后刷新不再判断）
  if (data.value.config.blockEditor && checkedCoverFor !== props.page.id) {
    checkedCoverFor = props.page.id
    cover.value = false
    tp.then(() => nextTick()).then(autoCover)
  }
  description.value = data.value.submission?.description || ''
  title.value = data.value.submission?.title || ''
  selfScore.value = data.value.submission?.selfScore ?? undefined
  if (data.value.config.showClassmates || data.value.config.peerReview) await loadClassmates()
}

async function loadClassmates() {
  classmates.value = await api.get(base() + '/classmates')
}

function onFile(e: Event) {
  file.value = (e.target as HTMLInputElement).files?.[0] ?? null
}

async function submit() {
  if (!file.value) return
  uploading.value = true
  try {
    const extra: Record<string, string | number> = { description: description.value, title: title.value }
    if (selfScore.value != null) extra.selfScore = selfScore.value
    data.value = await api.upload(base(), file.value, extra)
    ElMessage.success('提交成功')
    file.value = null
    if (fileInput.value) fileInput.value.value = ''
  } catch (err) {
    ElMessage.error(errMsg(err))
  } finally {
    uploading.value = false
  }
}

async function review(row: any) {
  try {
    await api.post(`/student/homework/submissions/${row.id}/review`, { score: row.myScore, comment: row.myComment })
    ElMessage.success('已评价')
    await loadClassmates()
    return true
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

function download(id: number, name: string) {
  api.download(`/homework/submissions/${id}/file`, name)
}

watch(() => props.page.id, load)
watch(() => props.page.id, () => { peerVisible.value = false; peer.value = null })
onMounted(load)
</script>

<style scoped>
.rfid-uid { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 12px; margin-bottom: 12px; padding: 10px 12px; background: var(--el-color-primary-light-9); border: 1px solid var(--el-color-primary-light-7); border-radius: 8px; }
.rfid-uid code { font-size: 1.05em; font-weight: 700; overflow-wrap: anywhere; }

.peer-preview { width: 100%; height: min(54vh, 640px); border: 1px solid var(--el-border-color); }
.peer-review-form { display: flex; gap: 10px; align-items: center; margin-top: 12px; }
.peer-review-form label { white-space: nowrap; }
.mpb-bar { display: flex; gap: 10px; align-items: center; margin-bottom: 8px; }
.mpb-bar .grow { flex: 1; }
.mpb-wrap { display: flex; flex-direction: column; width: 100%; height: 80vh; min-height: 560px; border: var(--hb-border-w, 1.5px) solid var(--hb-shadow-color, #ccc); border-radius: 8px; overflow: hidden; background: #fff; }
.mpb-wrap:fullscreen { height: 100%; border: none; border-radius: 0; }
.mpb-wrap.cover { position: fixed; inset: 0; z-index: 2000; width: auto; height: auto; min-height: 0; border: none; border-radius: 0; }
.mpb-cbar { display: flex; align-items: center; gap: 8px; padding: 4px 10px; border-bottom: 1px solid var(--el-border-color-lighter); background: var(--el-bg-color); flex-shrink: 0; }
.mpb-cbar .grow { flex: 1; }
.mpb-row { flex: 1; min-height: 0; display: flex; }
.mpb-frame { flex: 1; min-width: 0; height: 100%; border: 0; }
.mpb-frame.dragging { pointer-events: none; }
.task-float {
  position: fixed;
  z-index: 2100;
  display: flex;
  flex-direction: column;
  background: var(--el-bg-color);
  border: 1.5px solid var(--el-color-primary-light-5);
  border-radius: 10px;
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.22);
  overflow: hidden;
}
.task-float.interacting { user-select: none; box-shadow: 0 14px 36px rgba(15, 23, 42, 0.3); }
.task-float.folded { width: auto; height: auto; border-radius: 999px; }
.task-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 10px;
  background: var(--el-color-primary-light-9);
  border-bottom: 1px solid var(--el-color-primary-light-8);
  cursor: move;
  user-select: none;
  touch-action: none;
}
.task-float.folded .task-head { border-bottom: 0; padding: 6px 12px; }
.task-head b, .drag-grip, .task-head .el-button { white-space: nowrap; flex-shrink: 0; }
.drag-grip { color: var(--el-color-primary); font-weight: 700; letter-spacing: -1px; font-size: 13px; }
.task-head .grow { flex: 1; }
.task-title { font-size: 14px; color: var(--el-text-color-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.task-body { flex: 1; min-height: 0; overflow: auto; padding: 10px 12px; }
.rz { position: absolute; z-index: 5; touch-action: none; }
.rz-n { top: 0; left: 10px; right: 10px; height: 6px; cursor: ns-resize; }
.rz-s { bottom: 0; left: 10px; right: 10px; height: 6px; cursor: ns-resize; }
.rz-w { left: 0; top: 10px; bottom: 10px; width: 6px; cursor: ew-resize; }
.rz-e { right: 0; top: 10px; bottom: 10px; width: 6px; cursor: ew-resize; }
.rz-nw { top: 0; left: 0; width: 12px; height: 12px; cursor: nwse-resize; }
.rz-ne { top: 0; right: 0; width: 12px; height: 12px; cursor: nesw-resize; }
.rz-sw { bottom: 0; left: 0; width: 12px; height: 12px; cursor: nesw-resize; }
.rz-se {
  bottom: 0; right: 0; width: 16px; height: 16px; cursor: nwse-resize;
  background: linear-gradient(135deg, transparent 50%, var(--el-color-primary-light-5) 50%, var(--el-color-primary-light-5) 62%, transparent 62%, transparent 74%, var(--el-color-primary) 74%, var(--el-color-primary) 86%, transparent 86%);
}
.submit-box { display: flex; flex-direction: column; gap: 10px; }
.meta-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.w240 { width: 240px; }
.w120 { width: 120px; }
.title { font-weight: 600; margin-right: 4px; }
.upload-row { display: flex; align-items: center; gap: 12px; }
.result { margin-top: 14px; }
.res-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
.muted { color: var(--el-text-color-secondary); font-size: 12px; }
.scores { display: flex; gap: 12px; margin: 12px 0; flex-wrap: wrap; }
.score-box { display: flex; flex-direction: column; align-items: center; padding: 8px 16px; background: var(--el-fill-color-light); border-radius: 8px; min-width: 90px; }
.score-box span { font-size: 12px; color: var(--el-text-color-secondary); }
.score-box b { font-size: 20px; color: var(--el-color-primary); }
.score-box small { font-size: 11px; color: var(--el-text-color-placeholder); }
.comment { background: var(--el-color-warning-light-9); padding: 8px 12px; border-radius: 6px; margin-bottom: 10px; }
.rubric { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 6px; margin-bottom: 10px; }
.rubric-row { display: flex; justify-content: space-between; background: var(--el-fill-color-light); padding: 6px 10px; border-radius: 6px; font-size: 13px; }
.mt { margin-top: 10px; }
.reviews { margin-top: 10px; }
.sub-title { font-weight: 600; margin-bottom: 6px; }
.review { font-size: 13px; padding: 4px 0; border-bottom: 1px dashed var(--el-border-color-lighter); }
.peer { display: flex; gap: 4px; }
.w90 { width: 90px; flex-shrink: 0; }
</style>
