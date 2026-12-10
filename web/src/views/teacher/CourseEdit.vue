<template>
  <div v-if="course" class="course-edit">
    <el-page-header @back="router.push('/teacher/courses')">
      <template #content>
        <span class="title">《{{ course.name }}》</span>
        <el-tag size="small" class="ml">{{ course.termLabel || '未分学期' }}</el-tag>
        <el-tag v-if="!isOwner" size="small" type="info" class="ml">{{ course.teacherName }} 的共享课程（只读）</el-tag>
      </template>
      <template #extra>
        <el-button v-if="isOwner" @click="openVideos">课程视频</el-button>
        <el-button v-if="isOwner" @click="openGroupDefaults">默认分组</el-button>
        <el-button v-if="isOwner" type="primary" @click="startVisible = true">用此课程开课</el-button>
      </template>
    </el-page-header>

    <div class="layout">
      <el-card shadow="never" class="pages">
        <template #header>
          <div class="card-head">
            <span>课程页面（{{ pages.length }}）</span>
            <el-dropdown v-if="isOwner" split-button size="small" type="primary" @click="newPage()" @command="newPage">
              添加页面
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="DANMAKU">匿名弹幕墙</el-dropdown-item>
                  <el-dropdown-item command="RANK">论证墙 · 点赞排行榜</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
        </template>
        <el-empty v-if="!pages.length" description="还没有页面" :image-size="50" />
        <div v-for="(p, i) in pages" :key="p.id" class="page-item" :class="{ active: p.id === current?.id }" @click="select(p)">
          <span class="seq">{{ i + 1 }}</span>
          <div class="info">
            <div class="ptitle">{{ p.title }}</div>
            <div class="ptype">{{ pageTypes[p.pageType]?.label }}{{ p.studentVisible ? '' : ' · 默认隐藏' }}{{ p.visibleRoles ? ` · 只给${p.visibleRoles.split(',').join('、')}组` : '' }}</div>
          </div>
          <div v-if="isOwner" class="move" @click.stop>
            <el-button link size="small" :disabled="i === 0" @click="move(i, -1)">↑</el-button>
            <el-button link size="small" :disabled="i === pages.length - 1" @click="move(i, 1)">↓</el-button>
          </div>
        </div>
      </el-card>

      <el-card shadow="never" class="editor">
        <el-empty v-if="!current" description="选择左侧页面" />
        <template v-else-if="!isOwner">
          <h3>{{ current.title }}</h3>
          <PageContent :page="viewPage" />
        </template>
        <el-form v-else :model="current" label-width="90px">
          <el-form-item label="页面类型">
            <el-select v-model="current.pageType" class="w240">
              <el-option v-for="o in pageTypeOptions" :key="o.value" :label="o.label" :value="o.value">
                <span>{{ o.label }}</span><span class="opt-sub">{{ o.desc }}</span>
              </el-option>
            </el-select>
          </el-form-item>
          <el-form-item label="标题"><el-input v-model="current.title" /></el-form-item>
          <el-form-item label="说明/内容">
            <RichEditor :key="current.id ?? 'new'" v-model="current.content" :course-id="course.id" :media-revision="mediaRevision" />
          </el-form-item>
          <el-form-item v-if="['LINK', 'VIDEO'].includes(current.pageType)" :label="current.pageType === 'LINK' ? '网址' : '视频地址'">
            <el-input v-model="current.linkUrl" placeholder="https://..." />
          </el-form-item>
          <el-form-item v-if="['FILE', 'VIDEO', 'TEXT', 'HOMEWORK', 'DISCUSS', 'SCRATCH'].includes(current.pageType)" :label="current.pageType === 'SCRATCH' ? 'Scratch 作品' : '附件'">
            <div class="attach">
              <span v-if="current.fileName">{{ current.fileName }}</span>
              <span v-else class="muted">未上传</span>
              <el-upload :show-file-list="false" :http-request="uploadFile" :disabled="!current.id">
                <el-button size="small">{{ current.fileName ? '替换' : '上传' }}文件</el-button>
              </el-upload>
              <el-button v-if="attachmentPage" size="small" @click="attachmentVisible = true">预览附件</el-button>
              <span v-if="!current.id" class="muted">（先保存页面再上传）</span>
            </div>
          </el-form-item>
          <el-form-item v-if="current.pageType === 'QUIZ'" label="关联试卷">
            <el-select v-model="current.refId" filterable clearable placeholder="从题库试卷中选择" class="w240">
              <el-option v-for="p in papers" :key="p.id" :label="p.name" :value="p.id" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="current.pageType === 'PYTHON'" label="Python 题目">
            <el-select v-model="current.refId" filterable clearable placeholder="从 Python 题库中选择" class="w240">
              <el-option v-for="p in pyProblems" :key="p.id" :label="p.title + (p.mine ? '' : '（共享）')" :value="p.id" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="current.pageType === 'HOMEWORK'" label="分值">
            <el-input-number v-model="current.score" :min="0" :max="1000" />
          </el-form-item>
          <el-form-item v-if="current.pageType === 'QUIZ'" label="满分">
            <span v-if="currentPaper">{{ currentPaper.totalScore }} 分 <span class="muted">（来自试卷，要改请到“题库与试卷”改每题分值）</span></span>
            <span v-else class="muted">选好试卷后显示</span>
          </el-form-item>
          <el-form-item label="学生可见">
            <el-switch v-model="current.studentVisible" />
          </el-form-item>
          <template v-if="current.pageType === 'MQTT'">
            <el-form-item label="学生发送">
              <el-switch v-model="current.mqttSend.enabled" active-text="允许向本组发消息" />
            </el-form-item>
            <el-form-item v-if="current.mqttSend.enabled" label="快捷发送">
              <el-select v-model="current.mqttSend.payloads" multiple filterable allow-create default-first-option
                :multiple-limit="6" class="w240" placeholder="输入一条消息后按回车" />
              <Hint>每条消息对应学生端的一个一键发送按钮。保存页面后生效。</Hint>
            </el-form-item>
          </template>
          <el-form-item label="给哪些组看">
            <el-select v-model="current.visibleRoleList" multiple filterable allow-create default-first-option clearable
              placeholder="全班都看" class="w240">
              <el-option v-for="r in roleSuggestions" :key="r" :label="`只给${r}组`" :value="r" />
            </el-select>
            <Hint><span v-pre>不选 = 全班都看。选了角色（如“门铃”），只有课堂分组管理里设成这个角色的组能看到这一页，成绩开网也只要求这些组完成这一页。正文里可以写 {{组名}}、{{配对号}}、{{角色}}、{{组号}}，学生看到的是自己组的（如主题写 {{MQTT项目}}/Bell{{配对号}}）。</span></Hint>
          </el-form-item>
          <component :is="settingsComponent" v-if="settingsComponent && current.id" :page="current" />
          <el-form-item>
            <el-button type="primary" :loading="saving" @click="save">保存页面</el-button>
            <el-popconfirm v-if="current.id" title="删除该页面？" @confirm="removePage">
              <template #reference><el-button type="danger" plain>删除</el-button></template>
            </el-popconfirm>
          </el-form-item>
        </el-form>
      </el-card>
    </div>
    <el-dialog v-model="attachmentVisible" :title="attachmentPage?.fileName || '附件预览'" width="min(1050px, 96vw)" destroy-on-close>
      <PageContent v-if="attachmentPage" :key="attachmentPage.filePath" :page="attachmentPage" />
    </el-dialog>
    <StartLessonDialog v-model="startVisible" :course-id="course.id" />
    <el-dialog v-model="videosVisible" title="课程视频" width="min(640px, 95vw)">
      <p>替换后，引用这个视频的课件和导学案会播放新文件。已经打开的课堂页面刷新后即可看到。</p>
      <el-table v-loading="videosLoading" :data="videos" empty-text="本课程还没有随课程包导入的视频">
        <el-table-column prop="name" label="视频" />
        <el-table-column label="操作" width="130">
          <template #default="{ row }">
            <el-upload :accept="'.' + row.name.split('.').pop()" :show-file-list="false" :disabled="!!replacingVideo"
              :http-request="(opt: UploadRequestOptions) => replaceVideo(row.name, opt)">
              <el-button size="small" :loading="replacingVideo === row.name">替换视频</el-button>
            </el-upload>
          </template>
        </el-table-column>
      </el-table>
    </el-dialog>
    <el-dialog v-model="groupDefaultsVisible" title="课程默认分组" width="min(460px, 95vw)">
      <el-form :model="groupDefaults" label-width="120px">
        <GroupDefaultsFields v-model="groupDefaults" />
      </el-form>
      <template #footer>
        <el-button @click="groupDefaultsVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingGroupDefaults" @click="saveGroupDefaults">保存默认分组</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import type { UploadRequestOptions } from 'element-plus'
import { api, errMsg } from '../../api/client'
import { useAuthStore } from '../../stores/auth'
import { pageTypes, pageTypeOptions } from '../../modules/pageTypes'
import RichEditor from '../../components/RichEditor.vue'
import PageContent from '../../components/PageContent.vue'
import StartLessonDialog from '../../components/StartLessonDialog.vue'
import Hint from '../../components/Hint.vue'
import GroupDefaultsFields from '../../components/GroupDefaultsFields.vue'
import { readMqttPage, writeMqttPage } from '../../utils/mqttPage'
import { resolveCourseMedia } from '../../utils/courseMedia'

// 页面可见角色：后端存 "门铃,显示"，编辑时用数组
const toList = (s?: string | null) => (s ? s.split(',').map(x => x.trim()).filter(Boolean) : [])
const withList = (p: any) => ({ ...p, visibleRoleList: toList(p.visibleRoles), mqttSend: readMqttPage(p.content || '') })
const roleSuggestions = computed(() => {
  const set = new Set<string>(['门铃', '显示'])
  for (const p of pages.value) toList(p.visibleRoles).forEach(r => set.add(r))
  return [...set]
})

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const course = ref<any>(null)
const pages = ref<any[]>([])
const current = ref<any>(null)
const mediaRevision = ref(0)
const attachmentVisible = ref(false)
const viewPage = computed(() => current.value && ({
  ...current.value,
  content: resolveCourseMedia(current.value.content || '', course.value?.id, mediaRevision.value),
}))
const attachmentPage = computed(() => current.value?.filePath && current.value.pageType !== 'SCRATCH'
  ? { ...current.value, content: null, linkUrl: null }
  : null)
const saving = ref(false)
const papers = ref<any[]>([])
const pyProblems = ref<any[]>([])
const currentPaper = computed(() => papers.value.find(p => p.id === current.value?.refId))
const startVisible = ref(false)
const isOwner = computed(() => course.value && course.value.teacherId === auth.user?.userId)
const groupDefaultsVisible = ref(false)
const savingGroupDefaults = ref(false)
const groupDefaults = ref({ groupCount: 0, maxSize: 0, joinOpen: false })
const videosVisible = ref(false)
const videosLoading = ref(false)
const videos = ref<{ name: string; size: number }[]>([])
const replacingVideo = ref('')

async function openVideos() {
  videosVisible.value = true
  videosLoading.value = true
  try {
    videos.value = await api.get(`/teacher/courses/${course.value.id}/videos`)
  } catch (err) {
    ElMessage.error(errMsg(err))
  } finally {
    videosLoading.value = false
  }
}

async function replaceVideo(name: string, opt: UploadRequestOptions) {
  replacingVideo.value = name
  try {
    await api.upload(`/teacher/courses/${course.value.id}/videos/replace`, opt.file, { name })
    mediaRevision.value = Date.now()
    ElMessage.success('已替换视频')
  } catch (err) {
    ElMessage.error(errMsg(err))
  } finally {
    replacingVideo.value = ''
  }
}

function openGroupDefaults() {
  const c = course.value
  groupDefaults.value = { groupCount: c.defaultGroupCount, maxSize: c.defaultGroupMaxSize, joinOpen: c.defaultGroupJoinOpen }
  groupDefaultsVisible.value = true
}

async function saveGroupDefaults() {
  savingGroupDefaults.value = true
  try {
    Object.assign(course.value, await api.put(`/teacher/courses/${course.value.id}/group-defaults`, groupDefaults.value))
    groupDefaultsVisible.value = false
    ElMessage.success('已保存课程默认分组')
  } catch (err) {
    ElMessage.error(errMsg(err))
  } finally {
    savingGroupDefaults.value = false
  }
}

// 作品提交页的专属设置（允许的文件类型、自动评分规则等）由作业模块提供
const homeworkSettings = defineAsyncComponent(() => import('../homework/HomeworkPageSettings.vue'))
const quizSettings = defineAsyncComponent(() => import('../quiz/QuizPageSettings.vue'))
const settingsComponent = computed(() => (current.value?.pageType === 'HOMEWORK' ? homeworkSettings
  : current.value?.pageType === 'QUIZ' ? quizSettings : pageTypes[current.value?.pageType]?.settings || null))

async function load() {
  const id = Number(route.params.id)
  course.value = await api.get(`/teacher/courses/${id}`)
  pages.value = course.value.pages
  if (current.value?.id) {
    current.value = withList(pages.value.find(p => p.id === current.value.id) || current.value)
  }
}

function select(p: any) {
  current.value = withList(p)
}

function newPage(preset?: 'DANMAKU' | 'RANK') {
  const title = preset === 'RANK' ? '论证墙' : preset === 'DANMAKU' ? '匿名弹幕墙' : '新页面'
  current.value = withList({ title, pageType: preset ? 'SURVEY' : 'TEXT', content: '', studentVisible: true,
    score: 0, surveyWallPreset: preset })
}

async function save() {
  saving.value = true
  try {
    const body = { ...current.value, visibleRoles: (current.value.visibleRoleList || []).join(',') || null }
    if (body.pageType === 'MQTT') {
      body.content = writeMqttPage(body.content || '', body.mqttSend.enabled, body.mqttSend.payloads)
    }
    delete body.mqttSend
    delete body.visibleRoleList
    const saved = current.value.id
      ? await api.put(`/teacher/pages/${current.value.id}`, body)
      : await api.post(`/teacher/courses/${course.value.id}/pages`, body)
    current.value = withList(saved)
    ElMessage.success('已保存')
    await load()
  } catch (err) {
    ElMessage.error(errMsg(err))
  } finally {
    saving.value = false
  }
}

async function removePage() {
  try {
    await api.del(`/teacher/pages/${current.value.id}`)
    current.value = null
    await load()
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

async function move(i: number, d: number) {
  const ids = pages.value.map(p => p.id)
  ;[ids[i], ids[i + d]] = [ids[i + d], ids[i]]
  pages.value = await api.put(`/teacher/courses/${course.value.id}/pages/order`, { ids })
}

async function uploadFile(opt: UploadRequestOptions) {
  try {
    const saved = await api.upload(`/teacher/pages/${current.value.id}/file`, opt.file)
    current.value.fileName = saved.fileName
    current.value.filePath = saved.filePath
    ElMessage.success('已上传')
    await load()
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

onMounted(async () => {
  await load()
  try {
    papers.value = await api.get('/teacher/quiz/papers')
  } catch {
    papers.value = []
  }
  try {
    const [mine, shared] = await Promise.all([api.get('/teacher/python/problems'), api.get('/teacher/python/problems', { shared: true })])
    pyProblems.value = [...mine.map((p: any) => ({ ...p, mine: true })), ...shared]
  } catch {
    pyProblems.value = []
  }
})
</script>

<style scoped>
.course-edit { display: flex; flex-direction: column; gap: 16px; }
.title { font-weight: 600; font-size: 16px; }
.ml { margin-left: 8px; }
.layout { display: grid; grid-template-columns: 300px 1fr; gap: 16px; align-items: start; }
.card-head { display: flex; justify-content: space-between; align-items: center; }
.page-item { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 8px; cursor: pointer; border: 1px solid transparent; }
.page-item:hover { background: var(--el-fill-color-light); }
.page-item.active { border-color: var(--el-color-primary); background: var(--el-color-primary-light-9); }
.seq { width: 24px; height: 24px; border-radius: 50%; background: var(--el-fill-color); display: flex; align-items: center; justify-content: center; font-size: 12px; flex-shrink: 0; }
.info { flex: 1; min-width: 0; }
.ptitle { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ptype { font-size: 12px; color: var(--el-text-color-secondary); }
.w240 { width: 240px; }
.opt-sub { float: right; color: var(--el-text-color-placeholder); font-size: 12px; margin-left: 16px; }
.attach { display: flex; align-items: center; gap: 10px; }
.muted { color: var(--el-text-color-placeholder); font-size: 12px; }
@media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } }
</style>
