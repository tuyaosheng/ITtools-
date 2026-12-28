<template>
  <div class="interact">
    <div class="col">
      <el-card shadow="never">
        <template #header>
          <div class="head">举手求助 <el-badge :value="openHelps.length" :hidden="!openHelps.length" /></div>
        </template>
        <el-empty v-if="!data.helps.length" description="暂无举手" :image-size="40" />
        <div v-for="h in data.helps" :key="h.id" class="help" :class="{ done: h.status !== 'OPEN' }">
          <div class="help-main">
            <b>{{ h.studentName }}</b> <span class="muted">{{ h.pcName }} · {{ fmtTime(h.createdAt) }}</span>
            <div v-if="h.message" class="hmsg">{{ h.message }}</div>
            <div v-if="h.helperName" class="hmsg">🤝 {{ h.helperName }} 帮助了 TA</div>
          </div>
          <el-button v-if="h.status === 'OPEN'" size="small" type="success" @click="resolve(h)">已处理</el-button>
          <el-tag v-else size="small" type="info">已处理</el-tag>
        </div>
      </el-card>

      <el-card v-if="data.helpers?.length" shadow="never">
        <template #header>互助榜</template>
        <div v-for="(h, i) in data.helpers" :key="h.studentId" class="bmsg">{{ i + 1 }}. {{ h.name }} <b>帮助 {{ h.count }} 人次</b></div>
      </el-card>

      <el-card shadow="never">
        <template #header>广播消息</template>
        <div class="send">
          <el-input v-model="content" placeholder="发送给全班的消息" :disabled="!active" @keyup.enter="send" />
          <el-button type="primary" :disabled="!active || !content" @click="send">发送</el-button>
        </div>
        <div v-for="b in data.broadcasts" :key="b.id" class="bmsg">{{ b.content }}<span class="muted"> · {{ fmtTime(b.createdAt) }}</span></div>
      </el-card>
    </div>

    <div class="col">
      <el-card shadow="never">
        <template #header>
          <div class="head">在线监控 <span class="muted">在线 {{ online }}/{{ data.monitor.length }}</span></div>
        </template>
        <div v-if="isMobile" class="hb-m-list monitor-m">
          <div v-for="row in data.monitor" :key="row.studentId || row.name" class="hb-m-card">
            <div class="hb-m-card-head">
              <div class="hb-m-card-title">{{ row.name }} <span v-if="row.pcName" class="muted">{{ row.pcName }}</span></div>
              <el-tag size="small" :type="row.online ? 'success' : 'info'">{{ row.online ? '在线' : row.status === 'PRESENT' ? '离开' : '未进课' }}</el-tag>
            </div>
            <div class="hb-m-meta">
              <span v-if="row.groupNo">第 {{ row.groupNo }} 组</span>
              <span>正在查看：{{ row.currentPage || '—' }}</span>
            </div>
          </div>
        </div>
        <el-table v-else :data="data.monitor" size="small" max-height="360">
          <el-table-column prop="name" label="姓名" width="96" />
          <el-table-column label="状态" width="92">
            <template #default="{ row }: { row: any }">
              <el-tag size="small" :type="row.online ? 'success' : 'info'">{{ row.online ? '在线' : row.status === 'PRESENT' ? '离开' : '未进课' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="pcName" label="机位" width="100" />
          <el-table-column prop="groupNo" label="组" width="60" />
          <el-table-column prop="currentPage" label="正在查看" min-width="140" show-overflow-tooltip />
        </el-table>
      </el-card>
      <el-card shadow="never">
        <template #header>学生动态</template>
        <div class="activity">
          <div v-for="a in data.activity" :key="a.id" class="act">
            <span class="muted">{{ fmtTime(a.createdAt).slice(11) }}</span> {{ a.studentName }} {{ actionLabel[a.action] || a.action }}{{ a.detail ? '：' + a.detail : '' }}
          </div>
        </div>
      </el-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import { api, errMsg } from '../../api/client'
import { useIsMobile } from '../../composables/useIsMobile'
import { ACTIVE_CONSOLE_TAB_KEY, useLessonSync } from '../../composables/useLessonSync'
import { fmtTime } from '../../utils/format'

const props = defineProps<{ lesson: any }>()
const isMobile = useIsMobile()
const activeTab = inject<Ref<string> | null>(ACTIVE_CONSOLE_TAB_KEY, null)
const data = ref<any>({ helps: [], broadcasts: [], monitor: [], activity: [] })
const content = ref('')
const active = computed(() => props.lesson.status === 'ACTIVE')
const openHelps = computed(() => data.value.helps.filter((h: any) => h.status === 'OPEN'))
const online = computed(() => data.value.monitor.filter((m: any) => m.online).length)
const actionLabel: Record<string, string> = { HELP: '举手', DISCUSS: '参与讨论', CONCLUSION: '提交小组结论', ANSWER_FIRST: '抢答' }
let timer: number | undefined

async function load() {
  data.value = await api.get(`/teacher/interact/lessons/${props.lesson.id}`)
}

async function resolve(h: any) {
  await api.post(`/teacher/interact/helps/${h.id}/resolve`)
  await load()
}

async function send() {
  try {
    await api.post(`/teacher/interact/lessons/${props.lesson.id}/broadcast`, { content: content.value })
    content.value = ''
    await load()
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

useLessonSync(props.lesson.id, {
  tabName: 'interact',
  events: ['HELP', 'HELP_CHANGED', 'HELP_RESOLVED', 'BROADCAST', 'DISCUSS', 'ANSWER_FIRST_ENTRY', 'ATTENDANCE_CHANGED'],
  load
})

onMounted(async () => {
  await load()
  // 在线监控心跳由学生端定时上报，无独立事件，仅在本页可见且上课时每 25 秒刷新一次
  timer = window.setInterval(() => {
    if (!active.value || document.hidden) return
    if (activeTab && activeTab.value !== 'interact') return
    void load()
  }, 25000)
})
onBeforeUnmount(() => window.clearInterval(timer))
</script>

<style scoped>
.interact { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.col { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.head { display: flex; align-items: center; gap: 8px; }
.muted { color: var(--el-text-color-secondary); font-size: 0.78rem; font-weight: normal; }
.help { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 8px 0; border-bottom: 1px dashed var(--el-border-color-lighter); }
.help-main { min-width: 0; }
.help.done { opacity: 0.6; }
.hmsg { font-size: 0.85rem; color: var(--el-text-color-regular); margin-top: 2px; word-break: break-word; }
.send { display: flex; gap: 8px; margin-bottom: 10px; }
.bmsg { font-size: 0.85rem; padding: 4px 0; border-bottom: 1px dashed var(--el-border-color-lighter); word-break: break-word; }
.activity { max-height: 260px; overflow-y: auto; font-size: 0.85rem; }
.act { padding: 3px 0; }
.monitor-m { max-height: 360px; overflow-y: auto; }
@media (max-width: 1000px) { .interact { grid-template-columns: 1fr; } }
</style>
