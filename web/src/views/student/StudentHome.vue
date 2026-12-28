<template>
  <div class="home">
    <div class="hello">
      <div>
        <h1>{{ greeting }}，{{ auth.user?.displayName }}</h1>
      </div>
      <div v-if="notices.unreadMessages" class="sticker" @click="router.push('/student/messages')">🔔 {{ notices.unreadMessages }} 条新消息</div>
    </div>

    <div class="grid">
      <el-card shadow="never" class="lesson">
        <template v-if="lesson">
          <span class="tag">正在上课</span>
          <h2>《{{ lesson.courseName }}》</h2>
          <div class="meta">{{ lesson.teacherName }} · {{ lesson.className }} · {{ fmtTime(lesson.startedAt) }} 开始</div>
          <div v-if="lesson.myAttendance?.status === 'PRESENT'" class="meta">
            ✅ 已签到 · 机位 {{ lesson.myAttendance.pcName || '未登记' }}{{ lesson.myAttendance.groupNo ? ' · ' + (lesson.myAttendance.groupLabel || '第 ' + lesson.myAttendance.groupNo + ' 组') : '' }}
          </div>
          <el-button type="primary" size="large" class="go" @click="enter">{{ lesson.myAttendance?.status === 'PRESENT' ? '回到课堂' : '进入课堂' }}</el-button>
        </template>
        <el-empty v-else :description="message" :image-size="90">
          <el-button v-if="expired" @click="router.replace('/login')">重新登录</el-button>
          <el-button v-else :loading="busy" @click="load">刷新</el-button>
        </el-empty>
      </el-card>

      <div class="tiles">
        <div v-for="t in tiles" :key="t.path" class="tile" @click="router.push(t.path)">
          <span class="ic">{{ t.icon }}</span>{{ t.label }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'
import { useNoticeStore } from '../../stores/notices'
import { useFeatureStore } from '../../stores/features'
import { http } from '../../api/http'
import { fmtTime } from '../../utils/format'

const router = useRouter()
const notices = useNoticeStore()
const auth = useAuthStore()
const lesson = ref<any>(null)
const greeting = computed(() => {
  const h = new Date().getHours()
  return h < 5 ? '你好' : h < 11 ? '早上好' : h < 13 ? '中午好' : h < 18 ? '下午好' : '晚上好'
})
const features = useFeatureStore()
const allTiles = [
  { path: '/student/tests', icon: '📝', label: '作业与测验' },
  { path: '/student/works', icon: '🎨', label: '我的作品' },
  { path: '/student/practice', icon: '✏️', label: '刷题练习' },
  { path: '/student/typing', icon: '⌨️', label: '指法练习' }
]
const tiles = computed(() => allTiles.filter(t => features.isOpen(t.path.split('/')[2])))

const busy = ref(false)
const expired = ref(false)
const message = ref('正在查询课堂…')
let disposed = false
let retry: number | undefined
let failures = 0
async function load() {
  if (disposed || busy.value || expired.value || lesson.value) return
  clearTimeout(retry)
  busy.value = true
  try {
    const { data } = await http.get('/student/lessons/current', { timeout: 12000 })
    if (disposed) return
    if (data?.code !== 0 || !('data' in data)) throw new Error()
    lesson.value = data.data
    failures = 0
    message.value = '当前账号所在班级暂无进行中的课堂，将自动刷新'
  } catch (e: any) {
    if (disposed) return
    if (e.response?.status === 401) {
      expired.value = true
      auth.user = null
      message.value = '登录已失效，请重新登录'
    } else {
      failures++
      message.value = '课堂查询失败，将自动重试，也可以手动刷新'
    }
  } finally {
    busy.value = false
    if (!disposed && !lesson.value && !expired.value) {
      const delay = failures ? Math.min(30, 3 * 2 ** Math.min(4, failures - 1)) : 15
      retry = window.setTimeout(load, delay * 1000 + Math.random() * 3000)
    }
  }
  if (disposed || !lesson.value) return
  try {
    const { data } = await http.get('/public/settings', { timeout: 5000 })
    if (!disposed && data.data?.loginMode === 'OPEN_CLASS') enter()
  } catch { /* 仍可手动进入 */ }
}

function enter() {
  router.push(`/student/lessons/${lesson.value.id}`)
}

onMounted(() => { features.load(); load() })
onBeforeUnmount(() => { disposed = true; clearTimeout(retry) })
</script>

<style scoped>
.home { max-width: 1080px; }
.hello { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; margin: 4px 0 18px; }
.hello h1 { margin: 0; font-size: 30px; color: var(--hb-ink); }
.sub { color: var(--el-text-color-secondary); margin: 6px 0 0; }
.sticker {
  background: var(--hb-paper); border: 2px solid var(--hb-ink); border-radius: 4px; padding: 8px 14px;
  font-weight: 700; color: var(--hb-ink); transform: rotate(1.5deg); cursor: pointer;
}
.grid { display: grid; grid-template-columns: 1.6fr 1fr; gap: 20px; align-items: start; }
.lesson :deep(.el-card__body) { padding: 24px; }
.tag {
  display: inline-block; background: var(--hb-marker); color: var(--hb-ink); font-weight: 700; font-size: 13px;
  padding: 3px 10px; transform: rotate(-2deg); margin-bottom: 8px;
}
.lesson h2 { margin: 0 0 6px; font-size: 26px; color: var(--hb-ink); }
.meta { color: var(--el-text-color-secondary); margin-top: 4px; }
.go { margin-top: 20px; min-width: 160px; }
.tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.tile {
  background: var(--hb-paper); border: 2px solid var(--hb-ink); border-radius: 6px; padding: 14px 16px;
  font-weight: 700; color: var(--hb-ink); cursor: pointer; transition: transform .1s;
}
.tile:nth-child(odd) { transform: rotate(-1deg); }
.tile:nth-child(even) { transform: rotate(1deg); }
.tile:hover { transform: rotate(0) translateY(-2px); box-shadow: 3px 3px 0 var(--hb-ink); }
.tile .ic { display: block; font-size: 26px; margin-bottom: 4px; }
.tile small { display: block; font-weight: 400; font-size: 12px; color: var(--el-text-color-secondary); margin-top: 2px; }
@media (max-width: 860px) { .grid { grid-template-columns: 1fr; } }
</style>
