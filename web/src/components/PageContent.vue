<template>
  <div ref="root" class="page-content" @click="previewImage" @keydown.enter="previewImage" @keydown.space="previewImage">
    <template v-if="page.content && page.pageType !== 'LINK'">
      <div class="rich" v-html="contentParts[0]" />
      <template v-if="contentParts.length > 1">
        <div class="mqtt-group-topic">
          <label class="mqtt-group-label">
            <strong>本组 MQTT 主题</strong>
            <input v-if="page.mqttGroupTopic" ref="topicField" :value="page.mqttGroupTopic" readonly
              spellcheck="false" @focus="topicField?.select()" />
          </label>
          <el-button v-if="page.mqttGroupTopic" size="small" type="primary" @click="copyGroupTopic">复制本组主题</el-button>
          <span v-else>加入小组后重新打开任务单，即可复制本组主题。</span>
        </div>
        <div class="rich" v-html="contentParts[1]" />
      </template>
    </template>

    <div v-if="page.pageType === 'FILE' || (page.filePath && page.pageType !== 'VIDEO' && page.pageType !== 'SCRATCH')" class="file-box">
      <template v-if="page.filePath">
        <el-icon class="file-icon"><Document /></el-icon>
        <span class="file-name">{{ page.fileName }}</span>
        <el-button v-if="previewable" size="small" @click="preview = !preview">{{ preview ? '收起' : '显示' }}</el-button>
        <el-button size="small" type="primary" @click="download">下载</el-button>
      </template>
      <el-empty v-else description="暂无附件" :image-size="50" />
    </div>
    <FilePreview
      v-if="preview && previewable && page.filePath"
      :file-name="page.fileName"
      :file-url="fileHref(true)"
      :preview-api="`/classroom/pages/${page.id}/preview`"
    />

    <div v-if="page.pageType === 'VIDEO'" class="video-box">
      <video v-if="page.filePath" controls class="video" :src="fileHref(true)" />
      <video v-else-if="page.linkUrl" controls class="video" :src="page.linkUrl" />
      <el-empty v-else description="暂无视频" :image-size="50" />
    </div>

    <div v-if="page.pageType === 'LINK'" class="link-box">
      <div v-if="page.content" class="rich" v-html="safeHtml(page.content)" />
      <el-link v-if="page.linkUrl" type="primary" :href="page.linkUrl" target="_blank">在新窗口打开：{{ page.linkUrl }}</el-link>
      <iframe v-if="page.linkUrl" class="preview-frame" :src="page.linkUrl" />
    </div>
    <dialog ref="imageDialog" class="image-dialog" aria-label="图片预览" @keydown.esc.stop @close="imageUrl = ''" @click.self="imageDialog?.close()">
      <div class="image-tools">
        <span class="image-caption">{{ imageAlt || '图片预览' }}</span>
        <el-button size="small" @click="actualSize = !actualSize">{{ actualSize ? '适应窗口' : '原始大小' }}</el-button>
        <el-button size="small" type="primary" @click="imageDialog?.close()">关闭</el-button>
      </div>
      <div class="image-scroll" :class="{ actual: actualSize }">
        <img v-if="imageUrl" :src="imageUrl" :alt="imageAlt" />
      </div>
    </dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import { Document } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { api } from '../api/client'
import { safeHtml } from '../utils/format'
import FilePreview from './FilePreview.vue'

const PREVIEW_EXTS = ['ppt', 'pptx', 'pps', 'ppsx', 'doc', 'docx', 'xlsx', 'xls', 'csv', 'et', 'pdf', 'txt', 'html', 'htm',
  'png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg', 'mp3', 'wav', 'ogg', 'm4a']

const props = defineProps<{ page: any }>()
// 能在线显示的课件（PPT、Word、Excel、PDF、图片等）默认直接显示，同时保留下载
const preview = ref(true)

const ext = computed(() => (props.page.fileName || '').split('.').pop()?.toLowerCase() || '')
const previewable = computed(() => PREVIEW_EXTS.includes(ext.value))
const contentParts = computed(() => {
  const html = safeHtml(props.page.content)
  const marker = /<p[^>]*>\s*\{\{本组MQTT主题\}\}\s*<\/p>/.exec(html)
  return marker ? [html.slice(0, marker.index), html.slice(marker.index + marker[0].length)] : [html]
})
const topicField = ref<HTMLInputElement>()

async function copyGroupTopic() {
  const field = topicField.value
  if (!field || !field.value) return
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(field.value)
      ElMessage.success('已复制本组主题')
      return
    } catch { /* 教室局域网可回退到输入框选中复制 */ }
  }
  field.focus()
  field.select()
  if (document.execCommand('copy')) ElMessage.success('已复制本组主题')
  else ElMessage.info('已选中本组主题，请按 Ctrl+C 复制')
}

const root = ref<HTMLElement>()
const imageDialog = ref<HTMLDialogElement>()
const imageUrl = ref('')
const imageAlt = ref('')
const actualSize = ref(false)

watchEffect(() => {
  // v-html 插入的图片需要单独加入键盘导航。
  if (!props.page.content || !root.value) return
  root.value.querySelectorAll<HTMLImageElement>('.rich img').forEach(img => {
    if (img.closest('a')) return
    img.tabIndex = 0
    img.setAttribute('role', 'button')
    img.setAttribute('aria-label', img.alt ? '放大图片：' + img.alt : '放大图片')
  })
}, { flush: 'post' })

function previewImage(event: Event) {
  const img = event.target
  if (!(img instanceof HTMLImageElement) || !img.closest('.rich') || img.closest('a') || !imageDialog.value) return
  event.preventDefault()
  img.focus({ preventScroll: true })
  imageAlt.value = img.alt
  imageUrl.value = img.currentSrc || img.src
  actualSize.value = false
  imageDialog.value.showModal()
}

function fileHref(inline: boolean) {
  return `/api/classroom/pages/${props.page.id}/file${inline ? '?inline=true' : ''}`
}

function download() {
  api.download(`/classroom/pages/${props.page.id}/file`, props.page.fileName)
}
</script>

<style scoped>
.rich { font-size: 17px; line-height: 1.8; color: var(--el-text-color-primary); }
.rich :deep(img) { max-width: 100%; }
.rich :deep(img[role="button"]) { cursor: zoom-in; }
.mqtt-group-topic { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 12px; margin: 10px 0; background: var(--el-color-primary-light-9); border-radius: 8px; }
.mqtt-group-label { display: flex; flex: 1; flex-wrap: wrap; align-items: center; gap: 8px; min-width: min(100%, 270px); }
.mqtt-group-label input { flex: 1; min-width: 170px; max-width: 100%; font: inherit; font-family: monospace; padding: 5px 8px; border: 1px solid var(--el-border-color); border-radius: 4px; background: var(--el-bg-color); color: var(--el-text-color-primary); }
.image-dialog { width: min(96vw, 1640px); max-width: none; max-height: 94vh; padding: 0; border: 1px solid var(--el-border-color); border-radius: 10px; background: var(--el-bg-color); color: var(--el-text-color-primary); }
.image-dialog::backdrop { background: rgb(0 0 0 / 70%); }
.image-tools { display: flex; align-items: center; gap: 8px; padding: 8px 12px; }
.image-caption { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.image-scroll { overflow: auto; text-align: center; max-height: calc(94vh - 48px); background: var(--el-fill-color-light); }
.image-scroll img { display: block; max-width: 100%; max-height: calc(94vh - 48px); margin: auto; object-fit: contain; }
.image-scroll.actual img { max-width: none; max-height: none; }
.file-box { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border: 1px solid var(--el-border-color-lighter); border-radius: 8px; margin: 12px 0; background: var(--el-fill-color-lighter); }
.file-icon { font-size: 22px; color: var(--el-color-primary); }
.file-name { flex: 1; word-break: break-all; }
.link-box .preview-frame { width: 100%; height: 520px; border: 1px solid var(--el-border-color-lighter); border-radius: 8px; margin-top: 8px; background: var(--el-bg-color); }
.video { width: 100%; max-height: 520px; background: #000; border-radius: 8px; }
.link-box { display: flex; flex-direction: column; gap: 10px; }
</style>
