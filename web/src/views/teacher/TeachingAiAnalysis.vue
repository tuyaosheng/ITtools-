<template>
  <section class="analysis">
    <div class="toolbar">
      <el-select v-model="history" aria-label="课堂分析范围" class="history-select">
        <el-option label="只分析本节课" :value="0" />
        <el-option label="对比本班前 3 节课" :value="3" />
        <el-option label="对比本班前 5 节课" :value="5" />
        <el-option label="对比本班前 10 节课" :value="10" />
      </el-select>
      <el-button type="primary" :loading="busy" :disabled="available !== true" @click="analyze">
        {{ lesson.endedAt ? '生成课堂复盘' : '分析本节课' }}
      </el-button>
      <span v-if="report" class="muted">数据截至 {{ fmtTime(report.capturedAt) }}</span>
    </div>
    <el-alert v-if="available === false" title="AI 当前不可用。可在「我的 AI 设置」检查配置，或请管理员检查总开关。" type="info" :closable="false" />
    <el-alert v-if="error" :title="error" type="warning" :closable="false" />
    <template v-if="report">
      <div class="counts">
        <el-tag>已记录出席 {{ report.stats.attendance.present }}</el-tag>
        <el-tag>已记录缺席 {{ report.stats.attendance.absent }}</el-tag>
        <el-tag>待处理举手 {{ report.stats.help.pending }} / {{ report.stats.help.total }}</el-tag>
        <el-tag>调查作答条数 {{ report.stats.surveyResponseCount }}</el-tag>
      </div>
      <el-card shadow="never">
        <template #header>课堂分析与评语</template>
        <el-form label-position="top">
          <el-form-item label="本节概况"><el-input v-model="report.summary" type="textarea" :rows="3" maxlength="2000" /></el-form-item>
          <el-form-item v-if="report.stats.history.length || report.trend" label="与以往课堂对比">
            <el-input v-model="report.trend" type="textarea" :rows="3" maxlength="2000" />
          </el-form-item>
          <el-form-item label="共同卡点（每行一条）"><el-input v-model="observationsText" type="textarea" :rows="3" maxlength="2500" /></el-form-item>
          <el-form-item label="下一步教学建议（每行一条）"><el-input v-model="actionsText" type="textarea" :rows="3" maxlength="2500" /></el-form-item>
          <el-form-item label="课堂评语"><el-input v-model="report.comment" type="textarea" :rows="4" maxlength="2000" placeholder="教师可修改并保存为课堂复盘" /></el-form-item>
          <el-button type="primary" :loading="saving" :disabled="busy || !report.summary.trim()" @click="save">保存课堂分析与评语</el-button>
        </el-form>
      </el-card>
      <el-collapse v-if="report.stats.works.length || report.stats.python.length || report.stats.quizzes.length || report.stats.history.length">
        <el-collapse-item title="查看平台统计依据" name="evidence">
          <el-table v-if="report.stats.works.length" :data="report.stats.works" size="small">
            <el-table-column label="作品任务" prop="title" />
            <el-table-column label="已交／应交" width="110"><template #default="{ row }">{{ row.submitted }} / {{ row.expected }}</template></el-table-column>
            <el-table-column label="常见未通过项"><template #default="{ row }"><div v-for="check in row.checks" :key="check.check">{{ check.check }} · {{ check.failed }} 份</div></template></el-table-column>
          </el-table>
          <el-table v-if="report.stats.python.length" :data="report.stats.python" size="small">
            <el-table-column label="Python 题目" prop="title" />
            <el-table-column label="已提交" prop="submitted" width="90" />
            <el-table-column label="当前版本满分" prop="full" width="120" />
            <el-table-column label="待按新版评测" prop="stale" width="125" />
          </el-table>
          <el-table v-if="report.stats.quizzes.length" :data="report.stats.quizzes" size="small">
            <el-table-column label="测验" prop="title" />
            <el-table-column label="已交卷" prop="submitted" width="90" />
            <el-table-column label="已评分均分" width="110"><template #default="{ row }">{{ row.average ?? '—' }}</template></el-table-column>
          </el-table>
          <el-table v-if="report.stats.history.length" :data="report.stats.history" size="small">
            <el-table-column label="以往课堂时间" prop="date" min-width="145" />
            <el-table-column label="出席" prop="present" width="70" />
            <el-table-column label="举手" prop="help" width="70" />
            <el-table-column label="作品提交" prop="works" width="95" />
            <el-table-column label="Python 提交" prop="python" width="115" />
            <el-table-column label="测验交卷" prop="quizzes" width="95" />
          </el-table>
        </el-collapse-item>
      </el-collapse>
    </template>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { api, errMsg } from '../../api/client'
import { fmtTime } from '../../utils/format'

const props = defineProps<{ lesson: { id: number; endedAt?: string } }>()
const available = ref<boolean>()
const busy = ref(false)
const saving = ref(false)
const history = ref(5)
const observationsText = ref('')
const actionsText = ref('')
const error = ref('')
type Report = {
  capturedAt: string; summary: string; trend: string; comment: string; observations: string[]; actions: string[]
  stats: {
    attendance: { present: number; absent: number }; help: { total: number; pending: number }
    surveyResponseCount: number; works: object[]; python: object[]; quizzes: object[]; history: object[]
  }
}
const report = ref<Report>()
const endpoint = `/teacher/ai/lessons/${props.lesson.id}`

function fill(value: Report) {
  report.value = value
  observationsText.value = value.observations.join('\n')
  actionsText.value = value.actions.join('\n')
}

onMounted(async () => {
  try {
    const [enabled, saved] = await Promise.all([
      api.get<boolean>('/teacher/ai/available'), api.get<Report | null>(`${endpoint}/report`)
    ])
    available.value = enabled
    if (saved) fill(saved)
  } catch (err) {
    error.value = errMsg(err, '无法读取 AI 配置状态')
  }
})

async function analyze() {
  busy.value = true
  error.value = ''
  try {
    fill(await api.post(`${endpoint}/analysis`, undefined, { history: history.value }))
  } catch (err) {
    error.value = errMsg(err, '生成分析失败')
  } finally {
    busy.value = false
  }
}

async function save() {
  if (!report.value) return
  saving.value = true
  error.value = ''
  try {
    await api.put(`${endpoint}/report`, {
      ...report.value,
      observations: observationsText.value.split('\n').map(line => line.trim()).filter(Boolean),
      actions: actionsText.value.split('\n').map(line => line.trim()).filter(Boolean)
    })
    ElMessage.success('课堂分析和评语已保存')
  } catch (err) {
    error.value = errMsg(err, '保存课堂分析失败')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.analysis { display: grid; gap: 12px; }
.toolbar, .counts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.muted { color: var(--el-text-color-secondary); font-size: 12px; }
.history-select { width: 190px; }
</style>
