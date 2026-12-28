<template>
  <el-alert v-if="sessionExpired" type="warning" :closable="false" show-icon>
    登录已失效，课堂已停止刷新。请先保留未提交的内容，再<a href="/login?expired=1">重新登录</a>。
  </el-alert>
  <el-result v-if="entryFailed" icon="warning" title="课堂加载失败" sub-title="请重试，或返回首页重新查询课堂">
    <template #extra><el-button @click="reload">重试</el-button><el-button @click="$router.replace('/student')">返回首页</el-button></template>
  </el-result>
  <div v-else-if="!lesson" class="lesson"><span v-if="!sessionExpired">正在查询课堂并确认签到…</span></div>
  <div v-else class="lesson">
    <el-card shadow="never" class="bar">
      <div class="bar-row">
        <div>
          <span class="course">《{{ lesson.courseName }}》</span>
          <span class="meta">{{ lesson.teacherName }} · {{ lesson.className }}</span>
          <el-tag v-if="lesson.status !== 'ACTIVE'" type="info" size="small">已下课</el-tag>
        </div>
        <div class="meta">
          机位 {{ lesson.myAttendance?.pcName || '未登记' }}
          <template v-if="lesson.myAttendance?.groupNo"> · {{ lesson.myAttendance.groupLabel || `第 ${lesson.myAttendance.groupNo} 组` }}</template>
        </div>
      </div>
      <ClassroomAiQuestion :lesson-id="lesson.id" :active="lesson.status === 'ACTIVE'" />
    </el-card>

    <!-- 掌控板编程要放下积木区和场景，右侧工具栏挪到下面 -->
    <div class="body" :class="{ wide: page?.pageType === 'MPYTHON' }">
      <div v-if="isMobile" class="mobile-nav-bar">
        <button type="button" class="mobile-nav-toggle" @click="mobileNavOpen = !mobileNavOpen">
          <span class="mobile-nav-label">
            学习环节（{{ pageIndex >= 0 ? pageIndex + 1 : 0 }}/{{ pages.length }}）：{{ page?.title || '请选择环节' }}
          </span>
          <span class="mobile-nav-arrow">{{ mobileNavOpen ? '收起 ▲' : '切换 ▼' }}</span>
        </button>
      </div>
      <el-card v-show="!isMobile || mobileNavOpen" shadow="never" class="nav">
        <template #header>学习环节</template>
        <el-empty v-if="!pages.length" description="老师还没有开放页面" :image-size="50" />
        <div v-for="(p, i) in pages" :key="p.id" class="nav-item" :class="{ active: p.id === page?.id }" @click="openPage(p.id)">
          <span class="seq">{{ i + 1 }}</span>
          <div>
            <div>{{ p.title }}</div>
            <div class="type">{{ pageTypes[p.pageType]?.label }}</div>
          </div>
        </div>
        <el-button class="refresh" size="small" @click="loadPages">刷新</el-button>
      </el-card>

      <el-card ref="contentCard" shadow="never" class="content">
        <el-empty v-if="!page" description="请从左侧选择学习环节" />
        <template v-else>
          <h2 class="ptitle">{{ page.title }}</h2>
          <PageContent :page="page" />
          <component :is="pageTypes[page.pageType]?.student" v-if="pageTypes[page.pageType]?.student"
            :lesson-id="lesson.id" :page="page" :lesson="lesson" />
          <!-- 页面很长时（如任务单），做完不用滚回顶部找左边的环节列表 -->
          <div v-if="prevPage || nextPage" class="pager">
            <el-button v-if="prevPage" class="pager-prev" @click="openPage(prevPage.id)">
              ← 上一个：{{ prevPage.title }}
            </el-button>
            <span class="grow" />
            <el-button v-if="nextPage" type="primary" class="pager-next" @click="openPage(nextPage.id)">
              下一个：{{ nextPage.title }}<span class="pager-type">（{{ pageTypes[nextPage.pageType]?.label }}）</span> →
            </el-button>
          </div>
        </template>
      </el-card>

      <el-card shadow="never" class="tools">
        <el-tabs v-model="toolTab">
          <el-tab-pane v-for="t in tools" :key="t.name" :label="t.label" :name="t.name" lazy>
            <component :is="t.component" :lesson="lesson" />
          </el-tab-pane>
        </el-tabs>
      </el-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { http } from '../../api/http'
import { api, errMsg } from '../../api/client'
import { useLessonChannel } from '../../api/realtime'
import { useIsMobile } from '../../composables/useIsMobile'
import { pageTypes } from '../../modules/pageTypes'
import { closedFeatures, studentTools } from '../../modules/consoleTabs'
import PageContent from '../../components/PageContent.vue'
import ClassroomAiQuestion from '../../components/ClassroomAiQuestion.vue'

const route = useRoute()
const id = Number(route.params.id)
const isMobile = useIsMobile()
const mobileNavOpen = ref(false)
const lesson = ref<any>(null)
const pages = ref<any[]>([])
const page = ref<any>(null)
const toolTab = ref(studentTools[0]?.name)
// 老师设了“成绩开网”时，最前面多一个“完成情况”：自己和组员还差什么
const hasGate = ref(false)
const progressTool = { name: 'progress', label: '完成情况', component: defineAsyncComponent(() => import('../quiz/GroupProgress.vue')) }
// 教师关闭的功能（如课堂论坛）不显示对应标签
const tools = computed(() => [...(hasGate.value ? [progressTool] : []),
  ...studentTools.filter(t => !t.feature || !closedFeatures(lesson.value).includes(t.feature))])
async function checkGate() {
  try {
    const g = await api.get(`/student/lessons/${id}/net-gate/progress`)
    if (g?.enabled && !hasGate.value) { hasGate.value = true; toolTab.value = 'progress' }
    if (!g?.enabled) hasGate.value = false
  } catch { /* 忽略 */ }
}
let timer: number | undefined
let hbTimer: number | undefined

async function loadPages() {
  if (lesson.value?.status === 'ACTIVE') {
    // 顺带刷新教师对本堂课功能开关/分组/下课状态的改动
    api.get('/student/lessons/current').then((cur: any) => {
      if (cur && cur.id === id && lesson.value) {
        lesson.value.disabledFeatures = cur.disabledFeatures
        lesson.value.status = cur.status
        if (cur.myAttendance) lesson.value.myAttendance = cur.myAttendance
      } else if ((!cur || cur.id !== id) && lesson.value) {
        lesson.value.status = 'ENDED'
      }
    }).catch(handleSessionError)
  }
  pages.value = await api.get(`/student/lessons/${id}/pages`)
  if (page.value && !pages.value.some(p => p.id === page.value.id)) page.value = null
}

const contentCard = ref<any>(null)
const pageIndex = computed(() => pages.value.findIndex(p => p.id === page.value?.id))
const prevPage = computed(() => pageIndex.value > 0 ? pages.value[pageIndex.value - 1] : null)
const nextPage = computed(() => pageIndex.value >= 0 && pageIndex.value < pages.value.length - 1 ? pages.value[pageIndex.value + 1] : null)

async function openPage(pageId: number) {
  const switching = page.value != null && page.value.id !== pageId
  try {
    page.value = await api.get(`/student/lessons/${id}/pages/${pageId}`)
    if (isMobile.value) mobileNavOpen.value = false
  } catch (err) {
    ElMessage.error(errMsg(err))
    return
  }
  // 从长页面底部切到别的环节时，回到新页面的开头
  if (switching) {
    await nextTick()
    const el: HTMLElement | undefined = contentCard.value?.$el
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }
}

const sessionExpired = ref(false)
function stopPolling() {
  window.clearInterval(timer)
  window.clearInterval(hbTimer)
}
function handleSessionError(error: any) {
  if (error?.response?.status === 401 && !disposed) {
    sessionExpired.value = true
    stopPolling()
  }
}
const entryFailed = ref(false)
const reload = () => window.location.reload()
let disposed = false
onMounted(() => { initialize().catch(e => { handleSessionError(e); entryFailed.value = !sessionExpired.value }) })
async function initialize() {
  checkGate()
  const { data } = await http.get('/student/lessons/current', { timeout: 12000 })
  if (data?.code !== 0) throw new Error()
  const cur = data.data
  if (disposed) return
  if (cur && cur.id === id) {
    lesson.value = cur.myAttendance?.status === 'PRESENT' ? cur : (await http.post(`/student/lessons/${id}/join`, {}, { timeout: 20000 })).data.data
    if (!lesson.value) throw new Error()
  } else {
    // 已结束的课堂：只读查看
    const recs: any[] = await api.get('/student/records')
    const r = recs.find(x => x.lessonId === id)
    lesson.value = { id, courseName: r?.courseName, teacherName: r?.teacherName, status: 'ENDED', myAttendance: r }
  }
  await loadPages()
  // ?page= 指定打开的页面（如从“我的作品”补交入口跳转）
  const want = Number(route.query.page)
  if (pages.value.length) await openPage(pages.value.some(p => p.id === want) ? want : pages.value[0].id)
  if (disposed || sessionExpired.value) return
  // WebSocket 实时接收教师开/关页、下课、分组、成绩开网等变更；保留 30 秒兜底轮询
  timer = window.setInterval(() => {
    if (document.hidden || sessionExpired.value) return
    loadPages().catch(handleSessionError)
    checkGate()
  }, 30000)
  // 在线监控心跳：上报当前查看的页面（教师"在线监控"与"学情监控·页面停留时间"使用）；切换页面时立即上报
  beat()
  hbTimer = window.setInterval(beat, 20000)
}

let wsTimer: number | undefined
function scheduleWsRefresh(needGate: boolean) {
  if (disposed || sessionExpired.value) return
  window.clearTimeout(wsTimer)
  wsTimer = window.setTimeout(() => {
    loadPages().catch(handleSessionError)
    if (needGate) checkGate()
  }, 250)
}
useLessonChannel(id, false, (e) => {
  if (['PAGES_CHANGED', 'LESSON_CHANGED', 'GROUPS_CHANGED', 'ATTENDANCE_CHANGED'].includes(e.type)) {
    scheduleWsRefresh(e.type === 'LESSON_CHANGED' || e.type === 'GROUPS_CHANGED')
  } else if (e.type === 'NET_GATE_CHANGED') {
    checkGate()
  }
}, () => scheduleWsRefresh(true))
onBeforeUnmount(() => window.clearTimeout(wsTimer))
function beat() {
  if (sessionExpired.value || disposed) return
  if (lesson.value?.status === 'ACTIVE') {
    api.post(`/student/interact/lessons/${id}/heartbeat`, {
      pageId: page.value?.id ?? null, pageTitle: page.value?.title ?? '课堂首页', visible: !document.hidden
    }).catch(() => {})
  }
}
watch(() => page.value?.id, (v, old) => { if (v !== old && hbTimer) beat() })
// 切回/切走浏览器时立即上报，让后台时间不计入停留
document.addEventListener('visibilitychange', beat)
onBeforeUnmount(() => document.removeEventListener('visibilitychange', beat))
onBeforeUnmount(() => { disposed = true; stopPolling() })
</script>

<style scoped>
.lesson { display: flex; flex-direction: column; gap: 12px; }
.bar :deep(.el-card__body) { padding: 12px 18px; }
.bar-row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
.course { font-size: 1.05rem; font-weight: 600; margin-right: 10px; }
.meta { color: var(--el-text-color-secondary); font-size: 0.82rem; margin-right: 8px; }
.mobile-nav-bar { display: none; }
.mobile-nav-toggle { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 14px; border: 1px solid var(--el-border-color); border-radius: 10px; background: var(--el-bg-color); color: var(--el-text-color-primary); font: inherit; font-weight: 600; text-align: left; cursor: pointer; }
.mobile-nav-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mobile-nav-arrow { flex-shrink: 0; font-size: 0.82rem; color: var(--el-color-primary); }
.body { display: grid; grid-template-columns: 220px minmax(0, 1fr) 300px; gap: 12px; align-items: start; }
.nav-item { display: flex; gap: 10px; align-items: center; padding: 8px; border-radius: 8px; cursor: pointer; }
.nav-item:hover { background: var(--el-fill-color-light); }
.nav-item.active { background: var(--el-color-primary-light-9); color: var(--el-color-primary); }
.seq { width: 24px; height: 24px; border-radius: 50%; background: var(--el-fill-color); display: flex; align-items: center; justify-content: center; font-size: 0.78rem; flex-shrink: 0; }
.type { font-size: 0.78rem; color: var(--el-text-color-secondary); }
.refresh { margin-top: 8px; width: 100%; }
.ptitle { margin-top: 0; }
.content { scroll-margin-top: 12px; }
.pager { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 24px; padding-top: 14px; border-top: 1.5px dashed var(--el-border-color); }
.pager .grow { flex: 1; }
.pager .el-button { max-width: 100%; white-space: normal; height: auto; min-height: 36px; text-align: left; line-height: 1.4; }
.pager-type { opacity: .8; font-size: 0.8rem; }
/* 两栏时右侧工具栏排到下一行；左边“学习环节”占满两行，固定在屏幕上时不会盖住工具栏 */
.body.wide { grid-template-columns: 200px minmax(0, 1fr); }
.body.wide .nav { grid-row: span 2; }
.body.wide .tools { grid-column: 2; }
/* 左边“学习环节”跟着屏幕走：页面再长也能直接点到别的环节 */
@media (min-width: 761px) {
  .nav { position: sticky; top: 12px; max-height: calc(100vh - 24px); overflow-y: auto; }
}
@media (max-width: 1200px) { .body { grid-template-columns: 200px minmax(0, 1fr); } .nav { grid-row: span 2; } .tools { grid-column: 2; } }
@media (max-width: 760px) {
  .mobile-nav-bar { display: block; }
  .body, .body.wide { grid-template-columns: minmax(0, 1fr); }
  .nav, .body.wide .nav { grid-row: auto; }
  .tools, .body.wide .tools { grid-column: auto; }
  .pager .grow { display: none; }
  .pager .el-button { width: 100%; margin-left: 0; }
}
</style>
