<template>
  <div ref="wrapRef" class="cw" :class="{ expanded, 'has-side': hasSide }">
    <el-empty v-if="loaded && !url" description="教师还没有上传课件包" />
    <template v-else-if="url">
      <div class="bar">
        <b v-if="expanded" class="title">{{ page.title }}</b>
        <span v-if="hasSide && isTeacherView" class="muted">课堂演示 · 演示作答不记入学生成绩</span>
        <span v-else-if="hasSide && !expanded" class="muted">拖动标题栏可移动任务单，点复位返回分栏。</span>
        <span class="grow" />
        <el-button v-if="hasSide" type="primary" @click="sideFolded ? showTask() : (sideFolded = true)">
          {{ sideFolded ? '打开' : '收起' }}{{ sideBadge }}
        </el-button>
        <el-button size="small" :type="expanded ? 'primary' : 'default'" :plain="expanded" @click="setExpanded(!expanded)">
          {{ expanded ? '退出铺满（Esc）' : '铺满窗口' }}
        </el-button>
        <el-link v-if="!expanded" :href="url" target="_blank" type="primary">在新窗口打开</el-link>
      </div>
      <div class="stage">
        <div class="frame-wrap">
          <!-- 隔离由服务端响应头 Content-Security-Policy: sandbox 保证（课件作为不同源的沙箱文档运行） -->
          <iframe ref="frameRef" :src="url" class="frame" allow="autoplay; fullscreen" />
        </div>
        <FloatingTask v-if="hasSide" v-show="!sideFolded" v-model:folded="sideFolded" :title="sideTask.title" :badge="sideBadge" storage-key="cw.taskWin" start-docked>
          <el-alert v-if="activityCompleted && sideTask.open" type="success" :closable="false"
             :title="isTeacherView ? '网页互动已完成，可以演示作答。' : '网页互动已完成，请完成悬浮任务单并提交。'" />
          <el-alert v-if="sideTask.missing" type="warning" :closable="false" title="找不到关联的做题/任务单页面，请告诉老师" />
          <el-alert v-else-if="!sideTask.open" type="info" :closable="false" :title="`老师还没打开《${sideTask.title}》，打开后即可作答`">
            <el-button size="small" @click="load">刷新</el-button>
          </el-alert>
          <template v-else-if="sidePage">
            <PageContent :page="sidePage" />
            <StudentSurveyPage v-if="sidePage.pageType === 'SURVEY' && lessonId" :key="sidePage.id"
              :lesson-id="lessonId" :page="sidePage" :lesson="lesson" :demo="isTeacherView" />
            <template v-else-if="sidePage.pageType === 'QUIZ' && isTeacherView">
              <el-empty v-if="!quizQuestions.length" description="此页还没有关联试卷或试题" />
              <QuestionItem v-for="(q, i) in quizQuestions" :key="q.id" :q="q" :index="i" v-model="quizAnswers[q.id]" />
              <el-button v-if="quizQuestions.length" size="small" @click="quizAnswers = {}">清空演示作答</el-button>
            </template>
            <StudentQuizPage v-else-if="sidePage.pageType === 'QUIZ' && lessonId" :lesson-id="lessonId" :page="sidePage" />
          </template>
        </FloatingTask>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import FloatingTask from '../../components/FloatingTask.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { api } from '../../api/client'
import { useAuthStore } from '../../stores/auth'
import PageContent from '../../components/PageContent.vue'
import StudentSurveyPage from './StudentSurveyPage.vue'
import StudentQuizPage from '../quiz/StudentQuizPage.vue'
import QuestionItem from '../quiz/QuestionItem.vue'

/** 课件包 / 互动网页在沙箱 iframe 中播放；可按课程配置悬浮显示任务单（SURVEY）、测验（QUIZ）或图文页。 */
const props = defineProps<{ page: any; lessonId?: number; lesson?: any; teacher?: boolean }>()
const auth = useAuthStore()
const wrapRef = ref<HTMLElement>()
const frameRef = ref<HTMLIFrameElement>()
const activityCompleted = ref(false)
const url = ref('')
const loaded = ref(false)
const expanded = ref(false)
const sideTask = ref<any>(null)
const sidePage = ref<any>(null)
const quizQuestions = ref<any[]>([])
const quizAnswers = ref<Record<number, unknown>>({})
let requestId = 0
const sideFolded = ref(false)
let autoCheckedPage: number | null = null

const isTeacherView = computed(() => !!(props.teacher || auth.user?.role === 'TEACHER' || !props.lessonId))
const hasSide = computed(() => !!props.lessonId && !!sideTask.value?.title)
const sideBadge = computed(() => sideTask.value?.pageType === 'QUIZ' ? '随堂检验' : '任务单')

function setExpanded(v: boolean) {
  expanded.value = v
  document.body.style.overflow = v ? 'hidden' : ''
}

function autoExpandIfNarrow() {
  if (props.lesson?.coursewareLayout === 'NORMAL') return
  if (props.lesson?.coursewareLayout === 'FULL') { setExpanded(true); return }
  if (!hasSide.value || expanded.value) return
  const w = wrapRef.value?.clientWidth || 0
  if (w > 0 && w < 1080) setExpanded(true)
}

function handleEscape(event: KeyboardEvent) {
  if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing && expanded.value) setExpanded(false)
}

// Keep the worksheet mounted so folding it never clears answers or resets the game.
async function showTask(question?: number) {
  sideFolded.value = false
  await nextTick()
  const panel = wrapRef.value?.querySelector('.task-body')
  if (!panel || !question) return
  const items = panel.querySelectorAll<HTMLElement>('.form .el-form-item, .review-list .review-item')
  const target = items[question - 1]
  if (target) {
    panel.scrollTop += target.getBoundingClientRect().top - panel.getBoundingClientRect().top - 12
    target.animate?.([{ backgroundColor: 'var(--el-color-primary-light-8)' }, { backgroundColor: 'transparent' }], 1400)
  }
}

function handleActivityMessage(event: MessageEvent) {
  if (!frameRef.value || event.source !== frameRef.value.contentWindow) return
  const type = event.data?.type
  if (type === 'ittools-courseware-exit-expanded' && expanded.value) {
    setExpanded(false)
  } else if (type === 'ittools-courseware-question' && hasSide.value) {
    const n = event.data.question
    if (Number.isSafeInteger(n) && n > 0) showTask(n)
  } else if (type === 'ittools-courseware-completed' && hasSide.value) {
    activityCompleted.value = true
    sideFolded.value = false
  }
}

async function load() {
  const request = ++requestId
  loaded.value = false
  sideTask.value = null
  sidePage.value = null
  quizQuestions.value = []
  quizAnswers.value = {}
  const c = isTeacherView.value
    ? await api.get(`/teacher/courseware/pages/${props.page.id}`)
    : await api.get(`/student/courseware/lessons/${props.lessonId}/pages/${props.page.id}`)
  if (request !== requestId) return
  url.value = c.url ? encodeURI(c.url) : ''
  sideTask.value = c.sideTask || null
  if (sideTask.value?.open && sideTask.value.pageId && props.lessonId) {
    const role = isTeacherView.value ? 'teacher' : 'student'
    const page = await api.get(`/${role}/lessons/${props.lessonId}/pages/${sideTask.value.pageId}`)
    if (request !== requestId) return
    sidePage.value = page
    if (isTeacherView.value && page.pageType === 'QUIZ' && page.refId) {
      const paper = await api.get(`/teacher/quiz/papers/${page.refId}`)
      if (request !== requestId) return
      quizQuestions.value = paper.questions || []
    }
  }
  loaded.value = true
  if (!isTeacherView.value && autoCheckedPage !== props.page.id) {
    autoCheckedPage = props.page.id
    await nextTick()
    autoExpandIfNarrow()
  }
}

watch(() => props.page.id, () => { activityCompleted.value = false; sideFolded.value = false; setExpanded(false); load() })
onMounted(() => {
  window.addEventListener('keydown', handleEscape)
  window.addEventListener('message', handleActivityMessage)
  load()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleEscape)
  window.removeEventListener('message', handleActivityMessage)
  document.body.style.overflow = ''
})
</script>

<style scoped>
.cw { container-type: inline-size; display: flex; flex-direction: column; }
.bar { display: flex; gap: 10px; align-items: center; margin-bottom: 8px; flex-wrap: wrap; }
.bar .grow { flex: 1; }
.title { font-size: 15px; }
.muted { color: var(--el-text-color-secondary); font-size: 12px; }
.stage { display: flex; width: 100%; border: 1px solid var(--el-border-color); border-radius: 8px; overflow: hidden; background: var(--el-bg-color); }
.cw:not(.has-side) .frame-wrap { width: 100%; aspect-ratio: 16 / 10; }
.cw.has-side .stage { height: 78vh; min-height: 540px; }
.frame-wrap { flex: 1; min-height: 0; min-width: 0; height: 100%; background: var(--el-bg-color); }
.frame { width: 100%; height: 100%; border: 0; display: block; }
@container (max-width: 900px) {
  .stage { flex-direction: column; }
  .stage > .task-float.docked { width: 100%; height: 39%; border-left: none; }
}

.cw.expanded {
  position: fixed; inset: 0; z-index: 3000; display: flex; flex-direction: column;
  padding: 8px 10px; background: var(--el-bg-color);
}
.cw.expanded .stage { flex: 1; min-height: 0; height: auto; }
.cw.expanded .frame-wrap { aspect-ratio: auto; height: 100%; }
</style>
