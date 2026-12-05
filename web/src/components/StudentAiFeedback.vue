<template>
  <el-alert v-if="comment" title="教师确认的 AI 评语" :closable="false" type="info" class="feedback">
    <div class="comment">{{ comment }}</div>
  </el-alert>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { api } from '../api/client'

const props = defineProps<{ kind: 'python' | 'mindplus'; submissionId: number; revision?: string }>()
const comment = ref('')
watch(() => [props.submissionId, props.revision] as const, ([id], _, onCleanup) => {
  comment.value = ''
  let active = true
  let pending = false
  async function load() {
    if (pending) return
    pending = true
    try {
      const result = await api.get<string | null>(`/student/ai/reviews/${props.kind}/${id}`)
      if (active) comment.value = result ?? ''
    } catch {
      if (active) comment.value = ''
    } finally {
      pending = false
    }
  }
  void load()
  const timer = window.setInterval(load, 10000)
  onCleanup(() => {
    active = false
    window.clearInterval(timer)
  })
}, { immediate: true })
</script>

<style scoped>
.feedback { margin: 8px 0; }
.comment { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
