<template>
  <div>
    <el-divider content-position="left">课件包 / 互动网页</el-divider>
    <el-form-item label="上传课件包">
      <div class="col">
        <div class="row">
          <el-upload :show-file-list="false" accept=".zip,.html,.htm" :http-request="upload">
            <el-button size="small" :loading="uploading">{{ info.url ? '重新上传' : '选择 zip 或 html 文件' }}</el-button>
          </el-upload>
          <span v-if="info.fileName" class="muted">当前：{{ info.fileName }}</span>
        </div>
        <div><Hint block>Storyline 发布（HTML5）后的文件夹打包成 zip 上传；也可以上传自己制作的网站。系统自动识别 story.html / index.html 作为主页。单个网页（所有内容都在一个 html 文件里的互动网页）可以直接上传 html 文件，不用压缩。</Hint></div>
      </div>
    </el-form-item>
    <el-form-item v-if="info.htmlFiles?.length" label="主页文件">
      <el-select :model-value="entry" filterable class="w300" @change="setEntry">
        <el-option v-for="f in info.htmlFiles" :key="f" :label="f" :value="f" />
      </el-select>
    </el-form-item>
    <el-form-item label="悬浮任务单">
      <div class="col">
        <div class="row">
          <el-select v-model="sidePageTitle" clearable filterable placeholder="不显示（仅显示互动网页）" class="w300">
            <el-option v-for="p in sidePages" :key="p.id" :label="`${p.title}（${typeName(p.pageType)}）`" :value="p.title" />
          </el-select>
          <el-button size="small" type="primary" plain :loading="savingSide" @click="saveSidePage">保存悬浮窗</el-button>
        </div>
        <el-checkbox v-if="sidePageTitle" v-model="hideSideInNav">仅在悬浮窗显示（不在学生左侧“学习环节”重复列出）</el-checkbox>
        <div class="muted">学生可拖动任务单标题栏移动位置，拖动边角缩放，也可收起或复位（支持带图文的“课堂调查/任务单”实时判对错，或“课堂测验”）。</div>
        <div v-if="sidePageTitle && !sidePages.some(p => p.title === sidePageTitle)" class="warn">
          课程里找不到标题为“{{ sidePageTitle }}”的页面，如改过标题请重新选择
        </div>
      </div>
    </el-form-item>
    <el-form-item v-if="info.url" label="兼容模式">
      <el-switch :model-value="info.compat" @change="setCompat" />
      <Hint>默认课件在隔离沙箱中运行；个别课件（需要本地存储进度等）无法正常播放时再开启。开启后课件脚本可以以登录用户身份访问平台，请只对可信来源的课件开启。</Hint>
    </el-form-item>
    <el-form-item v-if="info.url" label="预览">
      <el-button size="small" @click="preview = !preview">{{ preview ? '收起预览' : '预览课件' }}</el-button>
    </el-form-item>
    <div v-if="preview && info.url" class="pv"><CoursewareFrame :key="info.url" :page="page" teacher /></div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { UploadRequestOptions } from 'element-plus'
import { api, errMsg } from '../../api/client'
import CoursewareFrame from './CoursewareFrame.vue'

const props = defineProps<{ page: any }>()
const info = ref<any>({})
const sidePages = ref<any[]>([])
const sidePageTitle = ref<string | null>(null)
const hideSideInNav = ref(true)
const uploading = ref(false)
const savingSide = ref(false)
const preview = ref(false)
const entry = computed(() => (info.value.url ? decodeURIComponent(String(info.value.url).split('/').slice(3).join('/')) : ''))
const typeName = (t: string) => ({ SURVEY: '任务单/调查', QUIZ: '课堂测验', TEXT: '图文说明' }[t] || t)

async function loadSidePages() {
  if (!props.page?.courseId) return
  try {
    const c = await api.get(`/teacher/courses/${props.page.courseId}`)
    sidePages.value = (c.pages || []).filter((p: any) => ['SURVEY', 'QUIZ', 'TEXT'].includes(p.pageType) && p.id !== props.page.id)
  } catch {
    sidePages.value = []
  }
}

async function load() {
  loadSidePages()
  info.value = await api.get(`/teacher/courseware/pages/${props.page.id}`)
  sidePageTitle.value = info.value.sidePageTitle || null
  hideSideInNav.value = info.value.hideSideInNav !== false
}

async function upload(o: UploadRequestOptions) {
  uploading.value = true
  try {
    info.value = await api.upload(`/teacher/courseware/pages/${props.page.id}`, o.file)
    ElMessage.success('课件包已上传')
  } catch (err) {
    ElMessage.error(errMsg(err))
  } finally {
    uploading.value = false
  }
}

async function saveSidePage() {
  savingSide.value = true
  try {
    info.value = await api.put(`/teacher/courseware/pages/${props.page.id}/side-page`, {
      sidePageTitle: sidePageTitle.value || null,
      hideSideInNav: hideSideInNav.value
    })
    ElMessage.success('悬浮任务单设置已保存')
  } catch (err) {
    ElMessage.error(errMsg(err))
  } finally {
    savingSide.value = false
  }
}

async function setCompat(v: boolean) {
  try {
    info.value = await api.put(`/teacher/courseware/pages/${props.page.id}/compat`, { compat: v })
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

async function setEntry(v: string) {
  try {
    info.value = await api.put(`/teacher/courseware/pages/${props.page.id}/entry`, { entry: v })
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

onMounted(load)
watch(() => props.page.id, load)
</script>

<style scoped>
.col { display: flex; flex-direction: column; gap: 6px; }
.row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.muted { color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.6; }
.warn { color: var(--el-color-danger); font-size: 12px; }
.w300 { width: 300px; }
.pv { margin: 0 0 12px 90px; }
</style>
