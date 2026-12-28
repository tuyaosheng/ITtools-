<template>
  <el-card shadow="never">
    <template #header>
      <div class="card-head">
        <span>我的课表</span>
        <div class="head-ops">
          <span><el-input-number v-model="periods" :min="4" :max="12" size="small" /> 节</span>
          <el-button type="primary" size="small" @click="save">保存课表</el-button>
        </div>
      </div>
    </template>
    <div v-if="isMobile">
      <el-radio-group v-model="mobileDay" size="small" class="day-tabs">
        <el-radio-button v-for="(d, i) in shortDays" :key="d" :value="i + 1">{{ d }}</el-radio-button>
      </el-radio-group>
      <div class="hb-m-list">
        <div v-for="p in periods" :key="p" class="m-period">
          <span class="m-p-label">第 {{ p }} 节</span>
          <el-input v-model="grid[`${p}-${mobileDay}`]" placeholder="点击填写课程或班级" />
        </div>
      </div>
    </div>
    <div v-else class="tt-wrap">
      <table class="tt">
        <thead>
          <tr><th>节次</th><th v-for="(d, i) in days" :key="d" :class="{ today: i + 1 === todayWd }">{{ d }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="p in periods" :key="p">
            <th>第 {{ p }} 节</th>
            <td v-for="w in 7" :key="w" :class="{ today: w === todayWd }">
              <input v-model="grid[`${p}-${w}`]" class="cell" placeholder="—" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </el-card>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { api, errMsg } from '../../api/client'
import { useIsMobile } from '../../composables/useIsMobile'

const isMobile = useIsMobile()
const days = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日']
const shortDays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const todayWd = new Date().getDay() || 7
const mobileDay = ref(todayWd)
const periods = ref(8)
const grid = reactive<Record<string, string>>({})

async function load() {
  const cells: any[] = await api.get('/teacher/timetable')
  cells.forEach(c => {
    grid[`${c.period}-${c.weekday}`] = c.content
    if (c.period > periods.value) periods.value = c.period
  })
}

async function save() {
  const cells = Object.entries(grid)
    .filter(([, v]) => v && v.trim())
    .map(([k, v]) => { const [period, weekday] = k.split('-').map(Number); return { period, weekday, content: v } })
    .filter(c => c.period <= periods.value)
  try {
    await api.put('/teacher/timetable', { cells })
    ElMessage.success('课表已保存')
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

onMounted(load)
</script>

<style scoped>
.card-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
.head-ops { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.day-tabs { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 12px; }
.m-period { display: flex; align-items: center; gap: 10px; }
.m-p-label { width: 4.5rem; flex: none; font-weight: 600; color: var(--el-text-color-regular); }
.tt-wrap { overflow-x: auto; }
.tt { width: 100%; min-width: 680px; border-collapse: collapse; }
.tt th, .tt td { border: 1px solid var(--el-border-color-lighter); padding: 4px; text-align: center; }
.tt th { background: var(--el-fill-color-lighter); font-weight: 500; color: var(--el-text-color-regular); white-space: nowrap; }
.tt .today { background: var(--el-color-primary-light-9); }
.cell { width: 100%; border: none; background: transparent; text-align: center; padding: 8px 4px; outline: none; font-size: 0.85rem; }
.cell:focus { background: var(--el-bg-color); box-shadow: inset 0 0 0 1px var(--el-color-primary); border-radius: 4px; }
</style>
