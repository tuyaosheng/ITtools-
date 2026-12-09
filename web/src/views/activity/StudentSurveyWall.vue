<template>
  <section v-if="ranked" class="rank-wall" aria-label="本班论证墙">
    <header>
      <h3>本班论证墙</h3>
      <div class="wall-stats">
        <span v-if="maxVotes > 0" class="vote-quota">已投 {{ myVotes }} / {{ maxVotes }} 票（点已赞可取消重投）</span>
        <span>{{ comments.length }} 条发言</span>
      </div>
    </header>
    <el-alert v-if="error" :title="error" type="warning" :closable="false" />
    <ol v-if="comments.length" class="rank-list">
      <li v-for="comment in comments" :key="comment.id">
        <span>{{ comment.text }} <small v-if="comment.mine">（我的发言）</small></span>
        <el-button size="small" :plain="!comment.liked" :type="comment.liked ? 'primary' : 'default'"
          :disabled="!active || comment.mine || pending.has(comment.id) || (!comment.liked && quotaFull)"
          @click="toggleLike(comment)">
          {{ comment.liked ? '已赞（取消）' : '点赞' }} · {{ comment.likes }}
        </el-button>
      </li>
    </ol>
    <el-empty v-else :image-size="56" description="同学的发言提交后会显示在这里" />
  </section>
  <template v-else>
    <el-button class="wall-button" plain @click="open = true">查看本班匿名弹幕</el-button>
    <el-dialog v-model="open" title="本班匿名弹幕" width="min(680px, 94vw)" append-to-body>
      <el-alert v-if="error" :title="error" type="warning" :closable="false" />
      <el-empty v-else-if="!comments.length" description="暂时没有展示中的弹幕" />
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
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { api, errMsg } from '../../api/client'
import { useLessonChannel } from '../../api/realtime'

const props = defineProps<{ url: string; lessonId: number; pageId: number; ranked?: boolean; active?: boolean; maxVotes?: number }>()
const comments = ref<{ id: string; text: string; mine?: boolean; liked?: boolean; likes?: number }[]>([])
const pending = reactive(new Set<string>())
const open = ref(false)
const visible = computed(() => props.ranked || open.value)
const maxVotes = computed(() => props.maxVotes && props.maxVotes > 0 ? props.maxVotes : 0)
const myVotes = computed(() => comments.value.filter(c => c.liked).length)
const quotaFull = computed(() => maxVotes.value > 0 && myVotes.value >= maxVotes.value)
const paused = ref(false)
const error = ref('')
const lanes = computed(() => {
  const n = Math.min(3, comments.value.length)
  return Array.from({ length: n }, (_, i) => comments.value.filter((_, j) => j % n === i))
})
let timer: number | undefined
let refresh: number | undefined
let request = 0

async function load() {
  if (!visible.value) return
  const version = ++request
  try {
    const rows = await api.get(props.url)
    if (version === request) { comments.value = rows; error.value = '' }
  } catch (e) {
    if (version === request) error.value = errMsg(e)
  }
}

async function toggleLike(comment: { id: string; liked?: boolean }) {
  const id = comment.id
  if (pending.has(id)) return
  pending.add(id)
  const url = props.url
  try {
    if (comment.liked) await api.del(`${url}/${id}/like`)
    else await api.put(`${url}/${id}/like`, {})
    if (url === props.url) await load()
  } catch (e) {
    if (url === props.url) error.value = errMsg(e)
  } finally {
    pending.delete(id)
  }
}

watch([visible, () => props.url], ([show]) => {
  ++request
  window.clearInterval(timer)
  comments.value = []
  error.value = ''
  paused.value = false
  if (show) { load(); timer = window.setInterval(load, 5000) }
}, { immediate: true })

useLessonChannel(props.lessonId, false, event => {
  if (!visible.value || event.type !== 'survey-wall-changed' || event.data !== Number(props.pageId)) return
  window.clearTimeout(refresh)
  refresh = window.setTimeout(load, 120)
})
onBeforeUnmount(() => {
  ++request
  window.clearInterval(timer)
  window.clearTimeout(refresh)
})
</script>

<style scoped>
.rank-wall { margin-top: 18px; padding: 16px; border: 1px solid var(--el-border-color-lighter); border-radius: 8px; background: var(--el-bg-color); }
.rank-wall header, .rank-list li { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.rank-wall header h3 { margin: 0; }
.wall-stats { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; color: var(--el-text-color-secondary); font-size: 13px; }
.vote-quota { color: var(--el-color-primary); font-weight: 500; }
.rank-list small { color: var(--el-text-color-secondary); white-space: nowrap; }
.rank-list { display: grid; gap: 8px; padding: 0; margin: 12px 0 0; list-style: none; }
.rank-list li { padding: 10px 0; border-top: 1px solid var(--el-border-color-lighter); }
.rank-list li > span { overflow-wrap: anywhere; }
.wall-button { margin: 4px 0 12px; }
.student-wall { background: #172337; color: white; border-radius: 8px; padding: 12px 0; }
.lane { overflow: hidden; padding: 5px 0; }
.track { display: inline-flex; white-space: nowrap; padding-left: 100%; gap: 14px; animation: slide linear infinite; }
.track span { background: #33425a; border-radius: 16px; padding: 4px 12px; }
.student-wall.paused .track { animation-play-state: paused; }
@keyframes slide { to { transform: translateX(-100%); } }
@media (prefers-reduced-motion: reduce) { .track { animation: none; padding: 4px; flex-wrap: wrap; white-space: normal; } }
</style>
