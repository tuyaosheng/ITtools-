<template>
  <section v-if="visible" class="ai-chat" aria-label="页内 AI 思路助手">
    <header class="chat-head">
      <div class="chat-title-wrap">
        <span class="chat-badge">AI</span>
        <h3>{{ title }}</h3>
      </div>
      <div class="chat-meta">
        <el-tag v-if="available && !demo" size="small" :type="remaining > 0 ? 'primary' : 'info'">
          剩余 {{ remaining }} / {{ maxTurns }} 轮
        </el-tag>
        <el-button size="small" text @click="collapsed = !collapsed">
          {{ collapsed ? '展开对话' : '收起' }}
        </el-button>
      </div>
    </header>

    <div v-show="!collapsed" class="chat-body">
      <p v-if="intro" class="chat-intro">{{ intro }}</p>

      <el-alert v-if="demo" type="info" :closable="false" show-icon class="chat-alert"
        title="教师演示模式下仅预览页内 AI 助手样式，学生上课登录本班后即可真实对话。" />
      <el-alert v-else-if="loaded && !available" type="info" :closable="false" show-icon class="chat-alert"
        title="老师尚未在平台中配置或开启 AI 接口，请直接思考并提交发言。" />
      <el-alert v-if="error" type="warning" :closable="false" class="chat-alert" :title="error" />

      <div v-if="quickPrompts.length" class="quick-prompts" aria-label="快捷提问">
        <span class="quick-label">快捷提问：</span>
        <button v-for="(prompt, i) in quickPrompts" :key="i" type="button" class="prompt-chip"
          :disabled="!canAsk" @click="usePrompt(prompt)">
          {{ prompt }}
        </button>
      </div>

      <div ref="listRef" class="chat-list" role="log" aria-live="polite">
        <div v-if="!messages.length && !sending" class="chat-empty">
          点上方快捷提问，或在下面输入问题，让 AI 帮你梳理支持/反对的理由。
        </div>
        <div v-for="msg in messages" :key="msg.id" class="bubble-row" :class="msg.role">
          <div class="bubble">
            <div class="bubble-role">{{ msg.role === 'user' ? '我' : title }}</div>
            <div class="bubble-text">{{ msg.content }}</div>
            <div v-if="msg.role === 'assistant'" class="bubble-actions">
              <button type="button" class="act-btn" @click="copyReply(msg)">
                {{ copiedId === msg.id ? '✓ 已复制' : '复制回复' }}
              </button>
              <button v-if="canApply" type="button" class="act-btn primary" @click="applyReply(msg.content)">
                填入理由框
              </button>
            </div>
          </div>
        </div>
        <div v-if="sending" class="bubble-row assistant">
          <div class="bubble thinking">
            <div class="bubble-role">{{ title }}</div>
            <div class="bubble-text">正在思考…</div>
          </div>
        </div>
      </div>

      <form class="chat-form" @submit.prevent="send()">
        <el-input ref="inputRef" v-model="draft" type="textarea" :rows="2" maxlength="400" show-word-limit
          :disabled="!canAsk" :placeholder="placeholderText" @keydown.enter.exact.prevent="send()" />
        <el-button native-type="submit" type="primary" :loading="sending" :disabled="!canAsk || !draft.trim()">
          发送
        </el-button>
      </form>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { api, errMsg } from '../api/client'

type ChatMessage = { id: number | string; role: 'user' | 'assistant'; content: string }
type ChatPreset = { enabled?: boolean; title?: string; intro?: string; quickPrompts?: string[]; maxTurns?: number }

const props = defineProps<{
  lessonId: number
  pageId: number
  active: boolean
  demo?: boolean
  canApply?: boolean
  preset?: ChatPreset | null
}>()

const emit = defineEmits<{ (e: 'apply-reply', text: string): void }>()

const loaded = ref(false)
const enabled = ref(false)
const available = ref(false)
const title = ref('AI 思路助手')
const intro = ref('')
const quickPrompts = ref<string[]>([])
const maxTurns = ref(5)
const usedTurns = ref(0)
const messages = ref<ChatMessage[]>([])
const draft = ref('')
const sending = ref(false)
const error = ref('')
const collapsed = ref(false)
const copiedId = ref<number | string | null>(null)
let copiedTimer: number | undefined
const listRef = ref<HTMLElement>()
const inputRef = ref<any>()
let requestVersion = 0

const visible = computed(() => enabled.value || !!props.preset?.enabled)
const remaining = computed(() => Math.max(0, maxTurns.value - usedTurns.value))
const canAsk = computed(() => !props.demo && props.active && available.value && !sending.value && remaining.value > 0)
const placeholderText = computed(() => {
  if (props.demo) return '演示模式下不调用 AI 接口'
  if (!props.active) return '课堂已结束，不能继续提问'
  if (!available.value) return 'AI 接口暂不可用'
  if (remaining.value <= 0) return `本环节 ${maxTurns.value} 轮对话已用完，请提炼自己的一句话理由提交`
  return '输入你想问 AI 的问题（按 Enter 发送，Shift+Enter 换行）'
})

function applyPreset() {
  const p = props.preset
  enabled.value = !!p?.enabled
  title.value = p?.title || 'AI 思路助手'
  intro.value = p?.intro || ''
  quickPrompts.value = Array.isArray(p?.quickPrompts) ? p!.quickPrompts! : []
  maxTurns.value = p?.maxTurns || 5
}

async function scrollBottom() {
  await nextTick()
  if (listRef.value) listRef.value.scrollTop = listRef.value.scrollHeight
}

async function load() {
  const version = ++requestVersion
  loaded.value = false
  error.value = ''
  messages.value = []
  usedTurns.value = 0
  draft.value = ''
  applyPreset()
  if (!props.preset?.enabled || props.demo) {
    loaded.value = true
    return
  }
  try {
    const res = await api.get(`/student/ai/lessons/${props.lessonId}/pages/${props.pageId}/chat`)
    if (version !== requestVersion) return
    enabled.value = !!res.enabled
    available.value = !!res.available
    title.value = res.title || title.value
    intro.value = res.intro ?? intro.value
    quickPrompts.value = Array.isArray(res.quickPrompts) ? res.quickPrompts : quickPrompts.value
    maxTurns.value = res.maxTurns || maxTurns.value
    usedTurns.value = res.usedTurns || 0
    messages.value = Array.isArray(res.messages) ? res.messages : []
    loaded.value = true
    await scrollBottom()
  } catch (e) {
    if (version !== requestVersion) return
    loaded.value = true
    available.value = false
    error.value = errMsg(e, '无法加载 AI 思路助手')
  }
}

function usePrompt(prompt: string) {
  if (!canAsk.value) return
  if (prompt.endsWith('：') || prompt.endsWith(':')) {
    draft.value = prompt
    inputRef.value?.focus?.()
    return
  }
  void send(prompt)
}

async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch { /* 局域网 HTTP 环境回退到 execCommand */ }
  }
  const ta = document.createElement('textarea')
  ta.value = text
  ta.setAttribute('readonly', '')
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  let ok = false
  try { ok = document.execCommand('copy') } catch { ok = false }
  ta.remove()
  return ok
}

async function copyReply(msg: ChatMessage) {
  if (await copyText(msg.content)) {
    copiedId.value = msg.id
    window.clearTimeout(copiedTimer)
    copiedTimer = window.setTimeout(() => { copiedId.value = null }, 1800)
    ElMessage.success('已复制 AI 回复，可直接 Ctrl+V 粘贴')
  } else {
    ElMessage.warning('复制失败，请手动选中文字按 Ctrl+C')
  }
}

function applyReply(text: string) {
  emit('apply-reply', text)
}

async function send(presetText?: string) {
  const text = (presetText ?? draft.value).trim()
  if (!text || !canAsk.value) return
  const version = requestVersion
  error.value = ''
  sending.value = true
  const optimisticId = `pending-${Date.now()}`
  const prevMessages = [...messages.value]
  messages.value = [...prevMessages, { id: optimisticId, role: 'user', content: text }]
  if (!presetText) draft.value = ''
  await scrollBottom()
  try {
    const res = await api.post(`/student/ai/lessons/${props.lessonId}/pages/${props.pageId}/chat`, { message: text })
    if (version !== requestVersion) return
    messages.value = Array.isArray(res.messages) ? res.messages : prevMessages
    usedTurns.value = res.usedTurns ?? usedTurns.value + 1
    maxTurns.value = res.maxTurns || maxTurns.value
    await scrollBottom()
  } catch (e) {
    if (version !== requestVersion) return
    messages.value = prevMessages
    if (!presetText) draft.value = text
    error.value = errMsg(e, 'AI 暂时无法回复，请稍后重试')
  } finally {
    if (version === requestVersion) sending.value = false
  }
}

watch(() => [props.lessonId, props.pageId, props.demo, props.preset?.enabled], () => {
  void load()
}, { immediate: true })
</script>

<style scoped>
.ai-chat {
  border: 1px solid var(--el-color-primary-light-7);
  border-radius: 10px;
  background: var(--el-bg-color);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.chat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  background: var(--el-color-primary-light-9);
  border-bottom: 1px solid var(--el-color-primary-light-8);
}
.chat-title-wrap, .chat-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}
.chat-head h3 {
  margin: 0;
  font-size: 15px;
  color: var(--el-text-color-primary);
}
.chat-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}
.chat-body {
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.chat-intro {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}
.chat-alert {
  margin: 0;
}
.quick-prompts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.quick-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.prompt-chip {
  border: 1px solid var(--el-color-primary-light-5);
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary-dark-2);
  border-radius: 16px;
  padding: 4px 10px;
  font-size: 12px;
  line-height: 1.4;
  cursor: pointer;
  text-align: left;
  transition: background 0.15s, border-color 0.15s;
}
.prompt-chip:hover:not(:disabled) {
  background: var(--el-color-primary-light-8);
  border-color: var(--el-color-primary);
}
.prompt-chip:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.chat-list {
  min-height: 160px;
  max-height: 360px;
  overflow-y: auto;
  padding: 10px;
  border-radius: 8px;
  background: var(--el-fill-color-lighter);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.chat-empty {
  color: var(--el-text-color-secondary);
  font-size: 13px;
  text-align: center;
  margin: auto 0;
  padding: 20px 8px;
  line-height: 1.6;
}
.bubble-row {
  display: flex;
}
.bubble-row.user {
  justify-content: flex-end;
}
.bubble-row.assistant {
  justify-content: flex-start;
}
.bubble {
  max-width: 88%;
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 14px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.bubble-row.user .bubble {
  background: var(--el-color-primary);
  color: #fff;
  border-bottom-right-radius: 3px;
}
.bubble-row.assistant .bubble {
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
  border: 1px solid var(--el-border-color-lighter);
  border-bottom-left-radius: 3px;
}
.bubble.thinking {
  color: var(--el-text-color-secondary);
}
.bubble-role {
  font-size: 11px;
  opacity: 0.8;
  margin-bottom: 2px;
}
.bubble-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
  padding-top: 6px;
  border-top: 1px dashed var(--el-border-color-lighter);
}
.act-btn {
  border: 1px solid var(--el-border-color);
  background: var(--el-fill-color-lighter);
  color: var(--el-text-color-regular);
  border-radius: 5px;
  padding: 2px 8px;
  font-size: 12px;
  line-height: 1.5;
  cursor: pointer;
}
.act-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}
.act-btn.primary {
  border-color: var(--el-color-primary-light-5);
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary-dark-2);
}
.chat-form {
  display: flex;
  gap: 8px;
  align-items: flex-end;
}
.chat-form .el-textarea {
  flex: 1;
}
</style>
