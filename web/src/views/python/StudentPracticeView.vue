<template>
  <el-card shadow="never">
    <template #header>
      <div class="card-head">
        <span v-if="!current">Python 课后练习</span>
        <el-button v-else link type="primary" @click="back">← 返回题目列表</el-button>
      </div>
    </template>

    <template v-if="!current">
      <div v-if="isMobile" class="hb-m-list">
        <el-empty v-if="!list.length" description="老师还没有开放课后练习题" :image-size="48" />
        <div v-for="row in list" :key="row.id" class="hb-m-card">
          <div class="hb-m-card-head">
            <el-link type="primary" class="hb-m-card-title" @click="open(row.id)">{{ row.title }}</el-link>
            <el-tag v-if="row.bestScore != null" :type="Number(row.bestScore) >= Number(row.totalScore) ? 'success' : 'warning'" size="small">
              {{ Number(row.bestScore) }} / {{ row.totalScore }}
            </el-tag>
            <span v-else class="muted">未完成</span>
          </div>
          <div class="hb-m-meta">
            <span>{{ row.teacherName }}</span>
            <span>提交 {{ row.submitCount || 0 }} 次</span>
            <span v-if="row.gradedAt">{{ fmtTime(row.gradedAt) }}</span>
          </div>
          <div class="hb-m-actions">
            <el-button size="small" type="primary" @click="open(row.id)">去做题</el-button>
          </div>
        </div>
      </div>
      <el-table v-else :data="list" stripe empty-text="老师还没有开放课后练习题">
        <el-table-column label="题目" min-width="220">
          <template #default="{ row }"><el-link type="primary" @click="open(row.id)">{{ row.title }}</el-link></template>
        </el-table-column>
        <el-table-column prop="teacherName" label="出题老师" width="116" />
        <el-table-column label="我的最高分" width="144">
          <template #default="{ row }">
            <template v-if="row.bestScore != null">
              <el-tag :type="Number(row.bestScore) >= Number(row.totalScore) ? 'success' : 'warning'" size="small">
                {{ Number(row.bestScore) }} / {{ row.totalScore }}
              </el-tag>
            </template>
            <span v-else class="muted">未完成（满分 {{ row.totalScore }}）</span>
          </template>
        </el-table-column>
        <el-table-column label="提交次数" width="104">
          <template #default="{ row }">{{ row.submitCount || 0 }}</template>
        </el-table-column>
        <el-table-column label="最近评分" width="164">
          <template #default="{ row }">{{ fmtTime(row.gradedAt) }}</template>
        </el-table-column>
      </el-table>
    </template>
    <PythonWorkbench v-else :view="current" :base-path="`/student/python/practice/${current.id}`" @update="v => (current = v)" />
  </el-card>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { api, errMsg } from '../../api/client'
import { useIsMobile } from '../../composables/useIsMobile'
import { fmtTime } from '../../utils/format'
import PythonWorkbench from './PythonWorkbench.vue'

const isMobile = useIsMobile()
const list = ref<any[]>([])
const current = ref<any>(null)

async function load() { list.value = await api.get('/student/python/practice') }

async function open(id: number) {
  try {
    current.value = await api.get(`/student/python/practice/${id}`)
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

async function back() {
  current.value = null
  await load()
}

onMounted(load)
</script>

<style scoped>
.card-head { display: flex; justify-content: space-between; align-items: center; }
.muted { color: var(--el-text-color-secondary); font-size: 0.78rem; }
</style>
