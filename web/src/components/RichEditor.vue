<template>
  <div class="rich-editor">
    <div class="toolbar">
      <button type="button" title="加粗" @mousedown.prevent="cmd('bold')"><b>B</b></button>
      <button type="button" title="斜体" @mousedown.prevent="cmd('italic')"><i>I</i></button>
      <button type="button" title="下划线" @mousedown.prevent="cmd('underline')"><u>U</u></button>
      <button type="button" title="标题" @mousedown.prevent="cmd('formatBlock', 'H3')">H</button>
      <button type="button" title="正文" @mousedown.prevent="cmd('formatBlock', 'P')">¶</button>
      <select v-if="courseId && !source" aria-label="字号" title="选中文字后调整字号" :disabled="!textSelection" @change="changeFontSize">
        <option value="">字号</option>
        <option v-for="size in fontSizes" :key="size" :value="size">{{ size }} px</option>
      </select>
      <button type="button" title="无序列表" @mousedown.prevent="cmd('insertUnorderedList')">• 列表</button>
      <button type="button" title="有序列表" @mousedown.prevent="cmd('insertOrderedList')">1. 列表</button>
      <button type="button" title="插入链接" @mousedown.prevent="insertLink">链接</button>
      <button type="button" title="插入图片（网址）" @mousedown.prevent="insertImage">图片</button>
      <button v-if="courseId && !source" type="button" @mousedown.prevent @click="insertVideo">插入视频</button>
      <button type="button" title="清除格式" @mousedown.prevent="cmd('removeFormat')">清除</button>
      <span class="spacer" />
      <button type="button" :class="{ on: source }" @mousedown.prevent="toggleSource">源码</button>
    </div>
    <div v-if="courseId && !source" class="toolbar media-toolbar">
      <label>媒体宽度
        <select :value="mediaWidth" aria-label="媒体宽度" :disabled="!selectedMedia" @change="changeMediaWidth">
          <option value="" disabled>原始宽度</option>
          <option v-for="width in mediaWidths" :key="width" :value="`${width}%`">{{ width }}%</option>
        </select>
      </label>
      <label>对齐
        <select :value="mediaPosition" aria-label="媒体对齐" :disabled="!selectedMedia" @change="changeMediaPosition">
          <option value="" disabled>原始对齐</option>
          <option value="left">靠左</option>
          <option value="center">居中</option>
          <option value="right">靠右</option>
        </select>
      </label>
      <span class="media-hint">点击图片或视频可调整大小，拖动手柄可调整顺序</span>
    </div>
    <textarea v-if="source" v-model="html" class="source" @input="emit('update:modelValue', html)" />
    <div v-else ref="canvas" class="editor-canvas">
      <div ref="area" class="area" contenteditable="true" @input="onInput" @pointerdown="selectMedia"
        @mouseup="rememberTextSelection" @keyup="rememberTextSelection" @focusout="rememberTextSelection"
        @dragstart="startMediaDrag" @dragover="previewMediaDrop" @dragleave="leaveDropArea"
        @drop="dropMedia" @dragend="endMediaDrag" />
      <button v-if="selectedMedia" type="button" class="media-handle" draggable="true"
        :style="{ top: `${handleTop}px` }" @dragstart="startMediaDrag" @dragend="endMediaDrag">拖动调整顺序</button>
      <div v-if="dropLine !== undefined" class="media-drop-line" :style="{ top: `${dropLine}px` }" aria-hidden="true" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref, shallowRef, watch } from 'vue'
import { safeHtml } from '../utils/format'
import { editableCourseHtml, renderEditableCourseMedia, resolveCourseMedia } from '../utils/courseMedia'

const props = defineProps<{ modelValue?: string | null; courseId?: number; mediaRevision?: number }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: string): void }>()
const area = ref<HTMLDivElement>()
const canvas = ref<HTMLDivElement>()
const source = ref(false)
const html = ref(props.modelValue || '')
const detailsStates = new WeakMap<HTMLDetailsElement, boolean>()
const fontSizes = [12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 48, 60, 72]
const mediaWidths = [10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 100]
const textSelection = shallowRef<Range>()
const selectedMedia = shallowRef<HTMLImageElement | HTMLVideoElement>()
const mediaWidth = ref('')
const mediaPosition = ref('')
const handleTop = ref(0)
const dropLine = ref<number>()
let draggedMedia: HTMLElement | undefined

function render() {
  if (area.value) {
    const rendered = safeHtml(renderEditableCourseMedia(html.value, props.courseId, props.mediaRevision))
    if (area.value.innerHTML !== rendered) {
      textSelection.value = undefined
      selectedMedia.value = undefined
      endMediaDrag()
      area.value.innerHTML = rendered
      if (props.courseId) area.value.querySelectorAll('details').forEach(el => detailsStates.set(el, el.open))
    }
  }
}

watch(() => props.modelValue, v => {
  if ((v || '') !== html.value) {
    html.value = v || ''
    render()
  }
})

watch(() => [props.courseId, props.mediaRevision], render)
onMounted(render)

function onInput() {
  if (selectedMedia.value && !area.value?.contains(selectedMedia.value)) selectedMedia.value = undefined
  html.value = area.value ? editableCourseHtml(area.value, props.courseId, detailsStates) : ''
  emit('update:modelValue', html.value)
}

function rememberTextSelection() {
  if (!props.courseId) return
  const selection = window.getSelection()
  if (!selection?.rangeCount) return
  const range = selection.getRangeAt(0)
  if (area.value?.contains(range.commonAncestorContainer)) {
    textSelection.value = range.collapsed ? undefined : range.cloneRange()
  }
}

function changeFontSize(event: Event) {
  const field = event.target as HTMLSelectElement
  const size = Number(field.value)
  field.value = ''
  const range = textSelection.value
  const editor = area.value
  if (!editor || !range || range.collapsed || !editor.contains(range.commonAncestorContainer) || !fontSizes.includes(size)) return

  const walker = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT)
  const parts: { node: Text; start: number; end: number }[] = []
  let node: Node | null = range.commonAncestorContainer instanceof Text ? range.commonAncestorContainer : walker.nextNode()
  while (node instanceof Text) {
    if (range.intersectsNode(node)) {
      const start = node === range.startContainer ? range.startOffset : 0
      const end = node === range.endContainer ? range.endOffset : node.length
      if (end > start) parts.push({ node, start, end })
    }
    node = walker.nextNode()
  }
  const formatted = parts.map(({ node, start, end }) => {
    if (end < node.length) node.splitText(end)
    const text = start ? node.splitText(start) : node
    const parent = text.parentElement
    if (parent?.tagName === 'SPAN' && parent.childNodes.length === 1 && parent.style.fontSize) {
      parent.style.fontSize = `${size}px`
    } else {
      const span = document.createElement('span')
      span.style.fontSize = `${size}px`
      text.before(span)
      span.append(text)
    }
    return text
  })
  if (!formatted.length) return
  range.setStart(formatted[0], 0)
  const last = formatted[formatted.length - 1]
  range.setEnd(last, last.length)
  editor.focus()
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
  onInput()
}

function selectMedia(event: Event) {
  if (!props.courseId) return
  const media = event.target
  setSelectedMedia(media instanceof HTMLImageElement || media instanceof HTMLVideoElement ? media : undefined)
}

function setSelectedMedia(media?: HTMLImageElement | HTMLVideoElement) {
  selectedMedia.value = media
  if (!selectedMedia.value) {
    mediaWidth.value = ''
    mediaPosition.value = ''
    return
  }
  const style = selectedMedia.value.style
  mediaWidth.value = mediaWidths.some(width => `${width}%` === style.width) ? style.width : ''
  mediaPosition.value = style.display === 'block' && !style.cssFloat
    ? style.marginLeft === 'auto' ? (style.marginRight === 'auto' ? 'center' : 'right') : 'left'
    : ''
  positionMediaHandle()
}

function positionMediaHandle() {
  const media = selectedMedia.value
  if (media && canvas.value) {
    handleTop.value = Math.max(0, media.getBoundingClientRect().top - canvas.value.getBoundingClientRect().top)
  }
}

function startMediaDrag(event: DragEvent) {
  if (!props.courseId || !event.dataTransfer) return
  // Images are directly draggable. The handle also moves videos without taking over their player controls.
  if (event.currentTarget === area.value) {
    if (!(event.target instanceof HTMLImageElement)) return
    setSelectedMedia(event.target)
  }
  const editor = area.value
  const media = selectedMedia.value
  if (!editor || !media || !editor.contains(media)) return
  const figure = media.closest('figure')
  let movable: HTMLElement = media
  if (figure && figure.querySelectorAll('img, video').length === 1) {
    movable = figure
  } else {
    // Carry a standalone media paragraph or link so its formatting follows it.
    let parent = movable.parentElement
    while (parent && parent !== editor && /^(A|SPAN|P|DIV)$/.test(parent.tagName) &&
      Array.from(parent.childNodes).every(node => node === movable || (node instanceof Text && !node.data.trim()))) {
      movable = parent
      if (parent.matches('p, div')) break
      parent = parent.parentElement
    }
  }
  draggedMedia = movable
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('application/x-ittools-media', 'move')
}

function mediaDropTarget(event: DragEvent) {
  const editor = area.value
  const movable = draggedMedia
  const target = event.target
  if (!editor || !movable || !editor.contains(movable) || !(target instanceof Element) || !editor.contains(target)) return

  // Keep drops out of table rows, lists and figures, whose children have their own structure.
  let block = target.closest('table, ul, ol, figure') ||
    target.closest('p, h1, h2, h3, h4, h5, h6, div, section, blockquote, pre, details, hr')
  if (!block || block === editor || !editor.contains(block)) {
    const blocks = Array.from(editor.children)
    block = blocks.find(child => event.clientY <= child.getBoundingClientRect().bottom) || blocks[blocks.length - 1]
  }
  if (!block || block.contains(movable) || movable.contains(block)) return
  const rect = block.getBoundingClientRect()
  const before = event.clientY < rect.top + rect.height / 2
  return { block, before, edge: before ? rect.top : rect.bottom }
}

function previewMediaDrop(event: DragEvent) {
  if (!draggedMedia || !event.dataTransfer || !canvas.value) return
  event.preventDefault()
  const target = mediaDropTarget(event)
  event.dataTransfer.dropEffect = target ? 'move' : 'none'
  dropLine.value = target ? target.edge - canvas.value.getBoundingClientRect().top : undefined
}

function leaveDropArea(event: DragEvent) {
  if (!(event.relatedTarget instanceof Node) || !area.value?.contains(event.relatedTarget)) dropLine.value = undefined
}

function dropMedia(event: DragEvent) {
  const movable = draggedMedia
  if (!movable) return
  event.preventDefault()
  const target = mediaDropTarget(event)
  endMediaDrag()
  if (!target) return
  if (target.before) target.block.before(movable)
  else target.block.after(movable)
  textSelection.value = undefined
  positionMediaHandle()
  onInput()
}

function endMediaDrag() {
  draggedMedia = undefined
  dropLine.value = undefined
}

function changeMediaWidth(event: Event) {
  const media = selectedMedia.value
  if (!media) return
  mediaWidth.value = (event.target as HTMLSelectElement).value
  media.style.width = mediaWidth.value
  media.style.height = 'auto'
  onInput()
}

function changeMediaPosition(event: Event) {
  const media = selectedMedia.value
  if (!media) return
  mediaPosition.value = (event.target as HTMLSelectElement).value
  media.style.display = 'block'
  media.style.cssFloat = 'none'
  media.style.marginLeft = mediaPosition.value === 'left' ? '0' : 'auto'
  media.style.marginRight = mediaPosition.value === 'right' ? '0' : 'auto'
  onInput()
}

function cmd(name: string, value?: string) {
  area.value?.focus()
  document.execCommand(name, false, value)
  onInput()
}

function insertLink() {
  const url = window.prompt('链接地址', 'https://')
  if (url) cmd('createLink', url)
}

function insertImage() {
  const url = window.prompt('图片地址')
  if (url) cmd('insertImage', url)
}

function insertVideo() {
  const url = window.prompt('视频文件地址，也可填写 {{媒体:文件名}}')?.trim()
  if (!url) return
  const video = document.createElement('video')
  video.setAttribute('src', resolveCourseMedia(url, props.courseId, props.mediaRevision))
  video.controls = true
  video.preload = 'metadata'
  cmd('insertHTML', safeHtml(video.outerHTML))
}

async function toggleSource() {
  endMediaDrag()
  selectedMedia.value = undefined
  textSelection.value = undefined
  source.value = !source.value
  if (!source.value) {
    await nextTick()
    render()
  }
}
</script>

<style scoped>
.rich-editor { border: 1px solid var(--el-border-color); border-radius: 6px; width: 100%; }
.toolbar { display: flex; flex-wrap: wrap; gap: 4px; padding: 6px; border-bottom: 1px solid var(--el-border-color-lighter); background: var(--el-fill-color-lighter); border-radius: 6px 6px 0 0; }
.toolbar button { border: 1px solid transparent; background: none; padding: 2px 8px; border-radius: 4px; cursor: pointer; font-size: 13px; color: var(--el-text-color-regular); }
.toolbar button:hover, .toolbar button.on { border-color: var(--el-border-color); background: var(--el-bg-color); }
.toolbar select { font: inherit; color: var(--el-text-color-regular); background: var(--el-bg-color); border: 1px solid var(--el-border-color); border-radius: 4px; }
.media-toolbar { align-items: center; gap: 4px 12px; font-size: 13px; }
.media-hint { color: var(--el-text-color-secondary); }
.editor-canvas { position: relative; }
.media-handle { position: absolute; right: 12px; z-index: 1; padding: 3px 8px; border: 1px solid var(--el-border-color); border-radius: 4px; background: var(--el-bg-color); color: var(--el-text-color-regular); cursor: grab; }
.media-handle:active { cursor: grabbing; }
.media-drop-line { position: absolute; z-index: 2; left: 12px; right: 12px; height: 3px; transform: translateY(-50%); background: var(--el-color-primary); pointer-events: none; }
.spacer { flex: 1; }
.area { min-height: 180px; padding: 10px 12px; outline: none; line-height: 1.8; }
.area :deep(img), .area :deep(video) { max-width: 100%; }
.source { width: 100%; min-height: 180px; border: none; padding: 10px; font-family: monospace; box-sizing: border-box; outline: none; }
</style>
