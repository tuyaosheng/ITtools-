<template>
  <div v-if="data">
    <div class="bar">
      <el-radio-group v-model="scope" size="small" @change="load">
        <el-radio-button value="CLASS">本班结果</el-radio-button>
        <el-radio-button value="GRADE">年级段结果</el-radio-button>
      </el-radio-group>
      <span v-if="scope === 'GRADE'" class="muted">同年级 {{ data.lessons }} 个课堂的汇总，不显示学生名字</span>
      <el-button size="small" @click="load">刷新</el-button>
      <el-button v-if="wallItems.length && scope === 'CLASS'" size="small" type="primary" @click="openWall">弹幕投屏</el-button>
    </div>
    <el-empty v-if="!items.length" description="还没有设置调查题目" />
    <SurveyResults v-else :items="items" :results="data.results" :total="scope === 'CLASS' ? data.classSize : undefined" />
    <el-dialog v-model="wallOpen" title="本班匿名弹幕" fullscreen append-to-body destroy-on-close>
      <div class="wall-controls">
        <el-select v-if="wallItems.length > 1" v-model="wallItemId" aria-label="选择投屏题目">
          <el-option v-for="item in wallItems" :key="item.id" :label="item.stem" :value="item.id" />
        </el-select>
        <span>{{ wallComments.length }} 条展示中</span>
        <el-button v-if="!managing" @click="paused = !paused">{{ paused ? '恢复滚动' : '暂停滚动' }}</el-button>
        <el-button @click="managing = !managing">{{ managing ? '返回投屏' : '管理弹幕' }}</el-button>
        <el-button @click="load">刷新</el-button>
        <el-button @click="wallOpen = false">退出投屏</el-button>
      </div>
      <h2>{{ wallItems.find(item => item.id === wallItemId)?.stem }}</h2>
      <template v-if="managing">
        <p class="muted">移除后，这条理由会退出投屏，原始作答仍可在调查结果查看。</p>
        <el-empty v-if="!allComments.length" description="暂时没有弹幕" />
        <ul v-else class="wall-manage-list">
          <li v-for="comment in allComments" :key="comment.id">
            <span>{{ comment.text }}</span>
            <el-button size="small" :type="comment.hidden ? 'default' : 'danger'" plain
              :disabled="saving" @click="moderate(comment)">{{ comment.hidden ? '恢复展示' : '移除弹幕' }}</el-button>
          </li>
        </ul>
      </template>
      <el-empty v-else-if="!wallComments.length" :description="allComments.length ? '当前没有展示中的弹幕' : '等学生提交理由后，这里会出现弹幕'" />
      <div v-else class="comment-wall" :class="{ paused }">
        <div v-for="(lane, index) in wallLanes" :key="index" class="wall-lane" :style="{ '--duration': (16 + lane.length * 7 + index * 3) + 's' }">
          <div class="wall-track">
            <span v-for="comment in lane" :key="comment.id" class="wall-comment">{{ comment.text }}</span>
          </div>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { api, errMsg } from '../../api/client'
import SurveyResults from './SurveyResults.vue'

const props = defineProps<{ lessonId: number; page: any; lesson?: any }>()
const data = ref<any>(null)
const scope = ref('CLASS')
const items = computed(() => data.value?.config?.items || [])
const wallOpen = ref(false)
const paused = ref(false)
const managing = ref(false)
const saving = ref(false)
const wallItemId = ref('')
const wallItems = computed<{ id: string; stem: string }[]>(() => data.value?.config?.nameMode === 'NONE'
  ? items.value.filter((item: any) => item.qtype === 'FILL' && !item.numeric) : [])
type Comment = { id: string; text: string; hidden: boolean }
const allComments = computed<Comment[]>(() => {
  const stats = data.value?.results?.items?.find((item: any) => item.id === wallItemId.value)
  return (stats?.texts || []).map((row: any) => ({
    id: row.wallId, text: String(row.text ?? '').trim(), hidden: row.wallHidden === true,
  })).filter((comment: Comment) => comment.id && comment.text)
})
const wallComments = computed(() => allComments.value.filter(comment => !comment.hidden))
const wallLanes = computed(() => {
  const count = Math.min(4, wallComments.value.length)
  return Array.from({ length: count }, (_, index) => wallComments.value.filter((_, i) => i % count === index))
})
function openWall() {
  wallItemId.value = wallItems.value[0]?.id || ''
  paused.value = false
  managing.value = false
  wallOpen.value = true
}
let timer: number | undefined
let request = 0
const surveyUrl = computed(() => `/teacher/activity/lessons/${props.lessonId}/pages/${props.page.id}/survey`)

async function load() {
  if (saving.value) return
  const version = ++request
  const result = await api.get(surveyUrl.value, { scope: scope.value })
  if (version === request) data.value = result
}

async function moderate(comment: Comment) {
  const version = ++request
  saving.value = true
  try {
    const result = await api.put(`${surveyUrl.value}/wall/${comment.id}`, { hidden: !comment.hidden })
    if (version === request) data.value = result
  } catch (error) {
    ElMessage.error(errMsg(error, '弹幕状态更新失败'))
  } finally {
    saving.value = false
    if (version !== request) load()
  }
}

onMounted(() => {
  load()
  if (props.lesson?.status === 'ACTIVE') timer = window.setInterval(() => scope.value === 'CLASS' && load(), 5000)
})
watch(surveyUrl, () => { ++request; wallOpen.value = false; data.value = null; load() })
watch(wallItems, allowed => {
  if (wallOpen.value && !allowed.some(item => item.id === wallItemId.value)) wallOpen.value = false
})
onBeforeUnmount(() => { ++request; window.clearInterval(timer) })
</script>

<style scoped>
.bar { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; flex-wrap: wrap; }
.muted { color: var(--el-text-color-secondary); font-size: 12px; }
.wall-controls { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.wall-controls .el-select { width: min(380px, 100%); }
.comment-wall {
  display: grid; gap: 12px; padding: 16px 0; border-radius: 12px;
  background: #f8f3e8; overflow: hidden;
}
.wall-lane { overflow: hidden; }
.wall-track { display: flex; width: max-content; gap: 24px; padding-left: 100%; animation: wall-scroll var(--duration) linear infinite; }
.wall-comment {
  display: block; max-width: min(540px, 72vw); padding: 9px 16px; border-radius: 16px;
  color: #3d2f25; background: #fffdf7; border: 1px solid #d6c7a8;
  font-size: clamp(17px, 2vw, 26px); overflow-wrap: anywhere;
}
.comment-wall.paused .wall-track { animation: none; padding: 4px 12px; width: auto; flex-wrap: wrap; }
.wall-manage-list { padding: 0; margin: 0; max-height: 65vh; overflow: auto; }
.wall-manage-list li { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 10px; border-bottom: 1px solid var(--el-border-color-lighter); }
.wall-manage-list span { white-space: pre-wrap; overflow-wrap: anywhere; min-width: 0; }
.wall-manage-list .el-button { flex-shrink: 0; }
@keyframes wall-scroll { to { transform: translateX(-100%); } }
@media (prefers-reduced-motion: reduce) {
  .wall-track { animation: none; padding: 4px 12px; width: auto; flex-wrap: wrap; }
}
</style>
