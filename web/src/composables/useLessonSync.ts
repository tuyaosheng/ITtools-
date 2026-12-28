import { inject, onBeforeUnmount, watch, type Ref } from 'vue'
import { useLessonChannel, type LessonEvent } from '../api/realtime'

export const ACTIVE_CONSOLE_TAB_KEY = Symbol('activeConsoleTab')

/**
 * 课堂控制台面板实时同步助手：
 * - 仅当所在标签页激活且页面可见时才做防抖拉取（350ms 合并突发事件，避免并发风暴）；
 * - 非激活标签页收到事件时只标记 stale=true，切换回该标签页时立刻补拉一次；
 * - WebSocket 断线重连或手机切回前台时自动同步当前激活标签页。
 */
export function useLessonSync(
  lessonId: number,
  options: {
    teacher?: boolean
    tabName?: string
    events: string[]
    load: () => void | Promise<void>
    debounceMs?: number
    filter?: (e: LessonEvent) => boolean
  }
) {
  const activeTab = inject<Ref<string> | null>(ACTIVE_CONSOLE_TAB_KEY, null)
  const eventSet = new Set(options.events)
  const debounceMs = options.debounceMs ?? 350
  let stale = false
  let timer: number | undefined

  const isVisibleActive = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false
    if (!options.tabName || !activeTab) return true
    return activeTab.value === options.tabName
  }

  const trigger = (immediate = false) => {
    if (!isVisibleActive()) {
      stale = true
      return
    }
    stale = false
    window.clearTimeout(timer)
    if (immediate) {
      void options.load()
    } else {
      timer = window.setTimeout(() => { void options.load() }, debounceMs)
    }
  }

  useLessonChannel(
    lessonId,
    options.teacher !== false,
    (e) => {
      if (!eventSet.has(e.type)) return
      if (options.filter && !options.filter(e)) return
      trigger(false)
    },
    () => trigger(false)
  )

  if (options.tabName && activeTab) {
    watch(activeTab, (name) => {
      if (name === options.tabName && stale) {
        trigger(true)
      }
    })
  }

  onBeforeUnmount(() => {
    window.clearTimeout(timer)
  })
}
