<template>
  <Teleport to="body">
    <dialog ref="dialog" class="image-preview" :class="{ pinned }" :style="panelPosition"
      aria-label="图片预览" @close="onClose" @click.self="close" @keydown.esc.stop.prevent="close">
      <header @pointerdown="startPanelDrag" @pointermove="movePanel"
        @pointerup="panelDrag = undefined" @pointercancel="panelDrag = undefined" @lostpointercapture="panelDrag = undefined">
        <strong :title="imagePreview?.alt">{{ imagePreview?.alt || '图片预览' }}</strong>
        <div class="tools">
          <button type="button" aria-label="缩小" :disabled="scale <= minScale" @click="zoom(scale / 1.2)">−</button>
          <output aria-label="缩放比例">{{ Math.round(scale * 100) }}%</output>
          <button type="button" aria-label="放大" :disabled="scale >= maxScale" @click="zoom(scale * 1.2)">+</button>
          <button type="button" @click="reset">适应窗口</button>
          <button type="button" @click="zoom(1, 0, 0, true)">原始大小</button>
          <button type="button" :aria-pressed="pinned" @click="togglePin">{{ pinned ? '取消固定' : '固定在前台' }}</button>
          <button type="button" @click="close">关闭</button>
        </div>
      </header>
      <div ref="viewport" class="viewport" :class="{ dragging: draggingImage }" tabindex="0"
        aria-label="图片。滚轮缩放，拖动或用方向键移动。" @wheel.prevent="onWheel"
        @pointerdown="startImageDrag" @pointermove="moveImage" @pointerup="stopImageDrag"
        @pointercancel="stopImageDrag" @lostpointercapture="stopImageDrag" @keydown="imageKeys">
        <img v-if="imagePreview" ref="picture" :src="imagePreview.src" :alt="imagePreview.alt" :style="pictureStyle"
          draggable="false" @load="reset" />
      </div>
    </dialog>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { imagePreview } from './imagePreview'

const dialog = ref<HTMLDialogElement>()
const viewport = ref<HTMLElement>()
const picture = ref<HTMLImageElement>()
const pinned = ref(false)
const scale = ref(1)
const fittedScale = ref(1)
const minScale = computed(() => Math.min(.1, fittedScale.value))
const maxScale = 8
const offset = ref({ x: 0, y: 0 })
const panelPosition = ref<{ left: string; top: string }>()
const draggingImage = ref(false)
type Drag = { id: number; x: number; y: number }
let imageDrag: Drag | undefined
let panelDrag: Drag | undefined
let returnFocus: HTMLElement | undefined
const route = useRoute()
const pictureStyle = computed(() => ({
  transform: `translate3d(${offset.value.x}px, ${offset.value.y}px, 0) scale(${scale.value})`,
}))

function boundedOffset(x: number, y: number) {
  const area = viewport.value
  const image = picture.value
  if (!area || !image) return { x: 0, y: 0 }
  const maxX = (area.clientWidth + image.naturalWidth * scale.value) / 2 - Math.min(40, area.clientWidth / 3)
  const maxY = (area.clientHeight + image.naturalHeight * scale.value) / 2 - Math.min(40, area.clientHeight / 3)
  return { x: Math.min(maxX, Math.max(-maxX, x)), y: Math.min(maxY, Math.max(-maxY, y)) }
}

function reset() {
  const area = viewport.value
  const image = picture.value
  if (!area || !image?.naturalWidth || !area.clientWidth) return
  fittedScale.value = Math.min(1, area.clientWidth / image.naturalWidth, area.clientHeight / image.naturalHeight)
  scale.value = fittedScale.value
  offset.value = { x: 0, y: 0 }
}

function zoom(value: number, x = 0, y = 0, center = false) {
  const next = Math.min(maxScale, Math.max(minScale.value, value))
  const factor = next / scale.value
  scale.value = next
  offset.value = center ? { x: 0, y: 0 } : boundedOffset(
    x + (offset.value.x - x) * factor,
    y + (offset.value.y - y) * factor,
  )
}

function onWheel(event: WheelEvent) {
  if (!event.deltaY) return
  const area = viewport.value?.getBoundingClientRect()
  if (!area) return
  zoom(scale.value * (event.deltaY < 0 ? 1.15 : 1 / 1.15),
    event.clientX - area.left - area.width / 2, event.clientY - area.top - area.height / 2)
}

function startImageDrag(event: PointerEvent) {
  if (event.button !== 0) return
  viewport.value?.setPointerCapture(event.pointerId)
  imageDrag = { id: event.pointerId, x: event.clientX - offset.value.x, y: event.clientY - offset.value.y }
  draggingImage.value = true
}

function moveImage(event: PointerEvent) {
  if (imageDrag?.id !== event.pointerId) return
  offset.value = boundedOffset(event.clientX - imageDrag.x, event.clientY - imageDrag.y)
}

function stopImageDrag() {
  imageDrag = undefined
  draggingImage.value = false
}

function imageKeys(event: KeyboardEvent) {
  const step = 38
  switch (event.key) {
    case 'ArrowLeft': offset.value = boundedOffset(offset.value.x - step, offset.value.y); break
    case 'ArrowRight': offset.value = boundedOffset(offset.value.x + step, offset.value.y); break
    case 'ArrowUp': offset.value = boundedOffset(offset.value.x, offset.value.y - step); break
    case 'ArrowDown': offset.value = boundedOffset(offset.value.x, offset.value.y + step); break
    case '+': case '=': zoom(scale.value * 1.2); break
    case '-': zoom(scale.value / 1.2); break
    case '0': reset(); break
    default: return
  }
  event.preventDefault()
}

function startPanelDrag(event: PointerEvent) {
  if (!pinned.value || event.button !== 0 || (event.target as Element).closest('button')) return
  const bounds = dialog.value?.getBoundingClientRect()
  if (!bounds) return
  const handle = event.currentTarget as HTMLElement
  handle.setPointerCapture(event.pointerId)
  panelDrag = { id: event.pointerId, x: event.clientX - bounds.left, y: event.clientY - bounds.top }
}

function placePanel(left: number, top: number) {
  const bounds = dialog.value?.getBoundingClientRect()
  if (!bounds) return
  panelPosition.value = {
    left: Math.max(0, Math.min(window.innerWidth - bounds.width, left)) + 'px',
    top: Math.max(0, Math.min(window.innerHeight - bounds.height, top)) + 'px',
  }
}

function movePanel(event: PointerEvent) {
  if (panelDrag?.id !== event.pointerId) return
  placePanel(event.clientX - panelDrag.x, event.clientY - panelDrag.y)
}

async function togglePin() {
  const element = dialog.value
  if (!element?.open) return
  const wasFitted = scale.value === fittedScale.value && offset.value.x === 0 && offset.value.y === 0
  element.close()
  pinned.value = !pinned.value
  panelPosition.value = undefined
  if (pinned.value) element.show()
  else element.showModal()
  await nextTick()
  if (wasFitted) reset()
  else offset.value = boundedOffset(offset.value.x, offset.value.y)
}

function close() {
  imagePreview.value = undefined
  dialog.value?.close()
  returnFocus?.focus({ preventScroll: true })
  returnFocus = undefined
}

function onClose() {
  if (!dialog.value?.open) close()
}

function onResize() {
  reset()
  if (!pinned.value || !panelPosition.value) return
  const bounds = dialog.value?.getBoundingClientRect()
  if (bounds) placePanel(bounds.left, bounds.top)
}

watch(imagePreview, async (image) => {
  if (!image) return
  if (!dialog.value?.open && document.activeElement instanceof HTMLElement) returnFocus = document.activeElement
  await nextTick()
  if (!dialog.value || !imagePreview.value) return
  if (!dialog.value.open) {
    pinned.value = false
    panelPosition.value = undefined
    dialog.value.showModal()
  }
  reset()
})
watch(() => route.path, close)
window.addEventListener('resize', onResize)
onBeforeUnmount(() => window.removeEventListener('resize', onResize))
</script>

<style scoped>
.image-preview { position: fixed; box-sizing: border-box; width: min(96vw, 1440px); height: min(90dvh, 1000px); max-width: none; max-height: none; padding: 0; overflow: hidden; border: 1px solid var(--el-border-color); border-radius: 12px; background: var(--el-bg-color); color: var(--el-text-color-primary); }
.image-preview[open] { display: flex; flex-direction: column; }
.image-preview::backdrop { background: rgb(0 0 0 / 68%); }
.image-preview.pinned { z-index: 4000; inset: auto 12px 12px auto; margin: 0; width: min(580px, calc(100vw - 24px)); height: min(420px, 65dvh); box-shadow: 0 12px 45px #0005; }
.image-preview header { display: flex; flex-wrap: wrap; gap: 7px 12px; align-items: center; padding: 8px 12px; }
.pinned header { cursor: move; touch-action: none; }
.image-preview strong { flex: 1 1 130px; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.tools { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }
.tools button { background: var(--el-bg-color); color: inherit; border: 1px solid var(--el-border-color); padding: 5px 8px; border-radius: 6px; cursor: pointer; font: inherit; font-size: 13px; }
.tools button:hover, .tools button[aria-pressed="true"] { background: var(--el-color-primary-light-9); border-color: var(--el-color-primary); }
.tools button:disabled { opacity: .5; cursor: default; }
.tools output { min-width: 42px; text-align: center; font-variant-numeric: tabular-nums; }
.viewport { display: grid; place-items: center; flex: 1; min-height: 0; position: relative; overflow: hidden; background: var(--el-fill-color-light); cursor: grab; touch-action: none; user-select: none; }
.viewport.dragging { cursor: grabbing; }
.viewport:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: -2px; }
.viewport img { position: absolute; max-width: none; max-height: none; pointer-events: none; }
</style>
