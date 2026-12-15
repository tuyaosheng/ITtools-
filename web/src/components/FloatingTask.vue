<template>
  <aside ref="taskWinRef" class="task task-float" @pointermove="move" @pointerup="stop" @pointercancel="stop" @lostpointercapture="stop" :class="{ docked, folded: taskFolded, interacting: dragging }" :style="docked ? undefined : taskWinStyle" aria-label="置顶任务单窗口">
    <div class="task-head" title="按住此处拖动任务单位置" @pointerdown="start($event)">
      <span class="drag-grip" aria-hidden="true">⋮⋮</span>
      <b>{{ badge }}</b>
      <span v-if="!taskFolded" class="task-title">{{ title }}</span>
      <span class="grow" />
      <el-button v-if="!taskFolded" text title="回到默认右侧位置与大小" @pointerdown.stop @click="resetTaskWin">复位</el-button>
      <el-button text @pointerdown.stop @click="toggleTaskFold">{{ taskFolded ? '展开' : '收起' }}</el-button>
    </div>
    <div v-show="!taskFolded" class="task-body">
      <slot />
    </div>
    <template v-if="!taskFolded">
      <div class="rz rz-n" @pointerdown.stop.prevent="start($event, 'n')" />
      <div class="rz rz-s" @pointerdown.stop.prevent="start($event, 's')" />
      <div class="rz rz-w" @pointerdown.stop.prevent="start($event, 'w')" />
      <div class="rz rz-e" @pointerdown.stop.prevent="start($event, 'e')" />
      <div class="rz rz-nw" @pointerdown.stop.prevent="start($event, 'nw')" />
      <div class="rz rz-ne" @pointerdown.stop.prevent="start($event, 'ne')" />
      <div class="rz rz-sw" @pointerdown.stop.prevent="start($event, 'sw')" />
      <div class="rz rz-se" title="拖动调整任务单大小" @pointerdown.stop.prevent="start($event, 'se')" />
    </template>
  </aside>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = withDefaults(defineProps<{ title: string; badge?: string; storageKey: string; startDocked?: boolean }>(), { badge: '任务单' })
const docked = ref(!!props.startDocked)
const taskFolded = defineModel<boolean>('folded', { default: false })
const gesture = ref<{ id: number; dir: string; x0: number; y0: number; x: number; y: number; w: number; h: number }>()
const MIN_WIN_W = 300
const MIN_WIN_H = 200
const taskWinRef = ref<HTMLElement>()
const dragging = computed(() => !!gesture.value)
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
  const maxW = Math.max(1, vw - 16)
  const maxH = Math.max(1, vh - 16)
  const w = Math.min(maxW, Math.max(MIN_WIN_W, Math.round(taskWin.value.w)))
  const h = Math.min(maxH, Math.max(MIN_WIN_H, Math.round(taskWin.value.h)))
  const visibleW = taskFolded.value ? (taskWinRef.value?.offsetWidth || 180) : w
  const visibleH = taskFolded.value ? (taskWinRef.value?.offsetHeight || 46) : h
  const x = Math.min(Math.max(8, vw - visibleW - 8), Math.max(8, Math.round(taskWin.value.x)))
  const y = Math.min(Math.max(8, vh - visibleH - 8), Math.max(8, Math.round(taskWin.value.y)))
  taskWin.value = { x, y, w, h }
}
try {
  const raw = localStorage.getItem(props.storageKey)
  if (raw) {
    const saved = JSON.parse(raw)
    if (saved && [saved.x, saved.y, saved.w, saved.h].every((n: any) => typeof n === 'number' && isFinite(n))) {
      taskWin.value = { x: saved.x, y: saved.y, w: saved.w, h: saved.h }
    }
  }
} catch { /* 无痕 */ }
function saveTaskWin() {
  try { localStorage.setItem(props.storageKey, JSON.stringify(taskWin.value)) } catch { /* 无痕 */ }
}
function resetTaskWin() {
  taskFolded.value = false
  docked.value = !!props.startDocked
  taskWin.value = defaultTaskWin()
  clampTaskWin()
  saveTaskWin()
}
function toggleTaskFold() {
  taskFolded.value = !taskFolded.value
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

// Pointer capture keeps dragging across the embedded document without global move handlers.
function start(e: PointerEvent, dir = '') {
  if (e.button !== 0 || gesture.value || !taskWinRef.value) return
  e.preventDefault()
  taskWinRef.value.setPointerCapture(e.pointerId)
  // Start in viewport coordinates so detaching from the layout does not jump.
  if (docked.value) {
    const { left: x, top: y, width: w, height: h } = taskWinRef.value.getBoundingClientRect()
    taskWin.value = { x, y, w, h }
  }
  gesture.value = { id: e.pointerId, dir, x0: e.clientX, y0: e.clientY, ...taskWin.value }
}
function move(e: PointerEvent) {
  const g = gesture.value
  if (!g || g.id !== e.pointerId) return
  const dx = e.clientX - g.x0, dy = e.clientY - g.y0
  if (docked.value && Math.abs(dx) + Math.abs(dy) < 4) return
  docked.value = false
  const { x, y, w, h, dir } = g
  if (!dir) {
    taskWin.value = { x: x + dx, y: y + dy, w, h }
    clampTaskWin()
    return
  }
  const left = dir.includes('w') ? Math.max(8, Math.min(x + w - MIN_WIN_W, x + dx)) : x
  const top = dir.includes('n') ? Math.max(8, Math.min(y + h - MIN_WIN_H, y + dy)) : y
  const right = dir.includes('e') ? Math.min(window.innerWidth - 8, x + Math.max(MIN_WIN_W, w + dx)) : x + w
  const bottom = dir.includes('s') ? Math.min(window.innerHeight - 8, y + Math.max(MIN_WIN_H, h + dy)) : y + h
  taskWin.value = { x: left, y: top, w: right - left, h: bottom - top }
  clampTaskWin()
}
function stop(e: PointerEvent) {
  if (!gesture.value || gesture.value.id !== e.pointerId) return
  gesture.value = undefined
  saveTaskWin()
}
watch(taskFolded, clampTaskWin, { flush: 'post' })
onMounted(() => {
  clampTaskWin()
  window.addEventListener('resize', clampTaskWin)
})
onBeforeUnmount(() => window.removeEventListener('resize', clampTaskWin))
</script>

<style scoped>
.task-float {
  position: fixed;
  box-sizing: border-box;
  z-index: 2100;
  display: flex;
  flex-direction: column;
  background: var(--el-bg-color);
  border: 1.5px solid var(--el-color-primary-light-5);
  border-radius: 10px;
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.22);
  overflow: hidden;
}
.task-float.docked {
  position: relative;
  flex: none;
  width: clamp(320px, 32%, 460px);
  height: 100%;
  z-index: auto;
  box-shadow: none;
  border-radius: 0;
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
.task-head .el-button { margin: 0; padding: 4px 7px; font-size: 16px; }
.task-head .grow { flex: 1; }
.task-title { font-size: 16px; color: var(--el-text-color-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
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
</style>
