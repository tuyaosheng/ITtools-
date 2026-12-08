<template>
  <el-button class="wall-button" plain @click="open = true">{{ ranked ? '查看论证墙并点赞' : '查看本班匿名弹幕' }}</el-button>
  <el-dialog v-model="open" :title="ranked ? '本班论证墙' : '本班匿名弹幕'" width="min(680px, 94vw)" append-to-body>
    <el-alert v-if="error" :title="error" type="warning" :closable="false" />
    <el-empty v-else-if="!comments.length" description="暂时没有展示中的弹幕" />
    <ol v-else-if="ranked" class="rank-list">
      <li v-for="comment in comments" :key="comment.id">
        <span>{{ comment.text }} <small v-if="comment.mine">（我的发言）</small></span>
        <el-button size="small" plain :type="comment.liked ? 'primary' : 'default'"
          :disabled="!active || comment.mine || comment.liked || pending === comment.id" @click="like(comment.id)">
          {{ comment.liked ? '已点赞' : '点赞' }} · {{ comment.likes }}
        </el-button>
      </li>
    </ol>
    <template v-else>
      <el-button text @click="paused = !paused">{{ paused ? '继续滚动' : '暂停滚动' }}</el-button>
      <div class="student-wall" :class="{ paused }">
        <div v-for="(lane, i) in lanes" :key="i" class="lane">
          <div class="track" :style="{ animationDuration: (14 + lane.length * 6 + i * 2) + 's' }">
            <span v-for="comment in lane" :key="comment.id">{{ comment.text }}</span>
          </div>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { api, errMsg } from '../../api/client'

const props = defineProps<{ url: string; ranked?: boolean; active?: boolean }>()
const comments = ref<{ id: string; text: string; mine?: boolean; liked?: boolean; likes?: number }[]>([])
const pending = ref('')
const open = ref(false)
const paused = ref(false)
const error = ref('')
const lanes = computed(() => {
  const n = Math.min(3, comments.value.length)
  return Array.from({ length: n }, (_, i) => comments.value.filter((_, j) => j % n === i))
})
let timer: number | undefined

async function load() {
  const url = props.url
  try {
    const rows = await api.get(url)
    if (open.value && props.url === url) { comments.value = rows; error.value = '' }
  } catch (e) {
    if (open.value && props.url === url) error.value = errMsg(e)
  }
}

async function like(id: string) {
  if (pending.value) return
  pending.value = id
  const url = props.url
  try {
    await api.put(`${url}/${id}/like`, {})
    if (url === props.url) await load()
  } catch (e) {
    if (url === props.url) error.value = errMsg(e)
  } finally {
    pending.value = ''
  }
}

watch(open, value => {
  window.clearInterval(timer)
  comments.value = []
  error.value = ''
  paused.value = false
  if (value) { load(); timer = window.setInterval(load, 5000) }
})
watch(() => props.url, () => { open.value = false })
onBeforeUnmount(() => window.clearInterval(timer))
</script>

<style scoped>
.rank-list { display: grid; gap: 8px; padding-left: 25px; }
.rank-list li { padding: 8px 0; border-bottom: 1px solid var(--el-border-color-lighter); }
.rank-list li > span { overflow-wrap: anywhere; margin-right: 10px; }
.rank-list small { color: var(--el-text-color-secondary); }
.wall-button { margin: 4px 0 12px; }
.student-wall { background: #172337; color: white; border-radius: 8px; padding: 12px 0; }
.lane { overflow: hidden; padding: 5px 0; }
.track { display: inline-flex; white-space: nowrap; padding-left: 100%; gap: 14px; animation: slide linear infinite; }
.track span { background: #33425a; border-radius: 16px; padding: 4px 12px; }
.student-wall.paused .track { animation-play-state: paused; }
@keyframes slide { to { transform: translateX(-100%); } }
@media (prefers-reduced-motion: reduce) { .track { animation: none; padding: 4px; flex-wrap: wrap; white-space: normal; } }
</style>
