<template>
  <el-alert v-if="comment" :title="automatic ? 'AI 自动批阅' : '教师确认的 AI 评语'" :closable="false" type="info" class="feedback">
    <div class="comment">{{ comment }}</div>
  </el-alert>
  <el-alert v-else-if="state === 'PENDING' || state === 'RUNNING'" title="已提交，AI 正在批阅积木得分点" :closable="false" type="info" class="feedback" />
  <el-alert v-else-if="state === 'FAILED'" title="作品已提交，AI 暂未生成评语" :closable="false" type="warning" class="feedback" />
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { api } from '../api/client'

const props = defineProps<{ kind: 'python' | 'mindplus'; submissionId: number; revision?: string }>()
const comment = ref('')
const state = ref('')
const automatic = ref(false)
watch(() => [props.submissionId, props.revision] as const, ([id], _, onCleanup) => {
  comment.value = ''
  state.value = ''
  automatic.value = false
  let active = true
  let pending = false
  async function load() {
    if (pending) return
    pending = true
    try {
      const url = `/student/ai/reviews/${props.kind}/${id}`
      if (props.kind === 'mindplus') {
        const result = await api.get<{ comment?: string; state?: string; automatic?: boolean }>(`${url}/state`)
        if (!active) return
        comment.value = result?.comment ?? ''
        state.value = result?.state ?? ''
        automatic.value = !!result?.automatic
      } else {
        const result = await api.get<string | null>(url)
        if (active) comment.value = result ?? ''
      }
    } catch {
      if (active) comment.value = ''
    } finally {
      pending = false
    }
  }
  void load()
  const timer = window.setInterval(load, props.kind === 'mindplus' ? 3000 : 10000)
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
