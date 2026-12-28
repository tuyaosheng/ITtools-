import { Client, type IMessage } from '@stomp/stompjs'
import { onBeforeUnmount } from 'vue'

export interface LessonEvent {
  type: string
  data: any
}

interface SharedChannel {
  key: string
  client: Client
  eventListeners: Set<(e: LessonEvent) => void>
  syncListeners: Set<() => void>
  connectedOnce: boolean
  authFailed: boolean
  lastVisibleSync: number
  onVisibility: () => void
  onOnline: () => void
}

const channels = new Map<string, SharedChannel>()

function acquireChannel(lessonId: number, teacher: boolean): SharedChannel {
  const key = `${lessonId}:${teacher ? 'T' : 'S'}`
  const existing = channels.get(key)
  if (existing) return existing

  const proto = location.protocol === 'https:' ? 'wss' : 'ws'
  const eventListeners = new Set<(e: LessonEvent) => void>()
  const syncListeners = new Set<() => void>()

  const client = new Client({
    brokerURL: `${proto}://${location.host}/ws`,
    reconnectDelay: 3000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000
  })

  const notifySync = () => {
    const now = Date.now()
    if (now - ch.lastVisibleSync < 800) return
    ch.lastVisibleSync = now
    for (const fn of Array.from(syncListeners)) {
      try { fn() } catch { /* ignore */ }
    }
  }

  const handle = (m: IMessage) => {
    let parsed: LessonEvent
    try {
      parsed = JSON.parse(m.body)
    } catch {
      return
    }
    for (const fn of Array.from(eventListeners)) {
      try { fn(parsed) } catch { /* ignore */ }
    }
  }

  const ch: SharedChannel = {
    key,
    client,
    eventListeners,
    syncListeners,
    connectedOnce: false,
    authFailed: false,
    lastVisibleSync: 0,
    onVisibility: () => {
      if (document.visibilityState !== 'visible' || ch.authFailed) return
      if (!client.connected && !client.active) {
        client.activate()
      } else if (!client.connected) {
        // 移动端锁屏/切后台回来时如果连接已半开，立即通知当前活跃视图补拉一次最新数据
        notifySync()
      } else {
        notifySync()
      }
    },
    onOnline: () => {
      if (ch.authFailed) return
      if (!client.connected && !client.active) client.activate()
      notifySync()
    }
  }

  client.onConnect = () => {
    const isReconnect = ch.connectedOnce
    ch.connectedOnce = true
    client.subscribe(`/topic/lesson.${lessonId}`, handle)
    if (teacher) client.subscribe(`/topic/lesson.${lessonId}.teacher`, handle)
    if (isReconnect) notifySync()
  }

  client.onStompError = (frame) => {
    const msg = String(frame.headers?.message || frame.body || '')
    if (msg.includes('未登录') || msg.includes('无权') || msg.includes('401')) {
      ch.authFailed = true
      client.deactivate()
    }
  }

  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', ch.onVisibility)
  if (typeof window !== 'undefined') window.addEventListener('online', ch.onOnline)

  client.activate()
  channels.set(key, ch)
  return ch
}

function releaseChannel(ch: SharedChannel) {
  if (ch.eventListeners.size > 0 || ch.syncListeners.size > 0) return
  channels.delete(ch.key)
  if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', ch.onVisibility)
  if (typeof window !== 'undefined') window.removeEventListener('online', ch.onOnline)
  ch.client.deactivate()
}

/**
 * 订阅课堂实时事件（STOMP over WebSocket，按 lessonId+role 复用单条连接）：
 * - 同一页面多个标签/面板共用一条 WebSocket 连接，彻底避免重复建连；
 * - 断线重连、手机息屏/切后台回到前台（visibilitychange）及网络恢复（online）时自动触发 onSync 补偿刷新。
 */
export function useLessonChannel(
  lessonId: number,
  teacher: boolean,
  onEvent: (e: LessonEvent) => void,
  onSync?: () => void
) {
  const ch = acquireChannel(lessonId, teacher)
  ch.eventListeners.add(onEvent)
  if (onSync) ch.syncListeners.add(onSync)
  onBeforeUnmount(() => {
    ch.eventListeners.delete(onEvent)
    if (onSync) ch.syncListeners.delete(onSync)
    releaseChannel(ch)
  })
  return ch.client
}
