<template>
  <section v-if="enabled" class="classroom-question" aria-label="课堂 AI 答疑">
    <form class="question-form" @submit.prevent="ask">
      <label for="classroom-ai-question">问课堂 AI</label>
      <el-input id="classroom-ai-question" v-model="question" maxlength="350"
        placeholder="问一个与本节课有关的问题" />
      <el-button native-type="submit" type="primary" :loading="busy" :disabled="!question.trim()">提问</el-button>
    </form>
    <p v-if="answer" class="question-result" role="status">{{ answer }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { api, errMsg } from '../api/client'

const props = defineProps<{ lessonId: number; active: boolean }>()
const enabled = ref(false)
const question = ref('')
const answer = ref('')
const busy = ref(false)
let version = 0
const url = computed(() => `/student/ai/lessons/${props.lessonId}/question`)
watch(() => [props.lessonId, props.active], (_, __, onCleanup) => {
  version++
  enabled.value = false
  question.value = answer.value = ''
  busy.value = false
  if (!props.active) return
  const current = version
  async function load() {
    try {
      const result = await api.get<{ enabled: boolean }>(url.value)
      if (current === version) {
        enabled.value = result.enabled
        if (!result.enabled) answer.value = ''
      }
    } catch {
      if (current === version) enabled.value = false
    }
  }
  void load()
  const timer = window.setInterval(load, 12000)
  onCleanup(() => window.clearInterval(timer))
}, { immediate: true })

async function ask() {
  if (busy.value || !enabled.value || !question.value.trim()) return
  const current = version
  busy.value = true
  answer.value = ''
  try {
    const result = await api.post<{ answer: string }>(url.value, { question: question.value.trim() })
    if (current === version) answer.value = result.answer
  } catch (error) {
    if (current === version) answer.value = errMsg(error, '课堂 AI 暂时无法答复')
  } finally {
    if (current === version) busy.value = false
  }
}
</script>

<style scoped>
.classroom-question { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--el-border-color-lighter); }
.question-form { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.question-form label { font-weight: 700; }
.question-form .el-input { flex: 1; min-width: min(100%, 180px); }
.question-result { margin: 10px 0 0; padding: 8px 12px; border-radius: 6px; background: var(--el-fill-color-light); white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
