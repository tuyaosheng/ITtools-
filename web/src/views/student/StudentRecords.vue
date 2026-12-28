<template>
  <el-card shadow="never">
    <template #header>学习记录</template>
    <div v-if="isMobile" class="hb-m-list">
      <el-empty v-if="!records.length" description="暂无学习记录" :image-size="48" />
      <div v-for="row in records" :key="row.lessonId" class="hb-m-card">
        <div class="hb-m-card-head">
          <el-link type="primary" class="hb-m-card-title" @click="router.push(`/student/lessons/${row.lessonId}`)">《{{ row.courseName }}》</el-link>
          <el-tag size="small" :type="attendanceTag[row.status]">{{ attendanceLabel[row.status] }}</el-tag>
        </div>
        <div class="hb-m-meta">
          <span>{{ row.teacherName }}</span>
          <span>{{ fmtTime(row.startedAt) }}</span>
          <span v-if="row.pcName">机位 {{ row.pcName }}</span>
          <span v-if="row.score != null">课堂得分 {{ row.score }}</span>
        </div>
        <div v-if="row.comment" class="muted">老师评语：{{ row.comment }}</div>
      </div>
    </div>
    <el-table v-else :data="records" stripe>
      <el-table-column label="课程" min-width="180">
        <template #default="{ row }: { row: any }">
          <el-link type="primary" @click="router.push(`/student/lessons/${row.lessonId}`)">《{{ row.courseName }}》</el-link>
        </template>
      </el-table-column>
      <el-table-column prop="teacherName" label="教师" width="110" />
      <el-table-column label="上课时间" width="170"><template #default="{ row }: { row: any }">{{ fmtTime(row.startedAt) }}</template></el-table-column>
      <el-table-column label="考勤" width="90">
        <template #default="{ row }: { row: any }"><el-tag size="small" :type="attendanceTag[row.status]">{{ attendanceLabel[row.status] }}</el-tag></template>
      </el-table-column>
      <el-table-column prop="pcName" label="机位" width="100" />
      <el-table-column prop="score" label="课堂得分" width="104" />
      <el-table-column prop="comment" label="老师评语" min-width="160" />
    </el-table>
  </el-card>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../../api/client'
import { useIsMobile } from '../../composables/useIsMobile'
import { attendanceLabel, attendanceTag, fmtTime } from '../../utils/format'

const router = useRouter()
const isMobile = useIsMobile()
const records = ref<any[]>([])
onMounted(async () => { records.value = await api.get('/student/records') })
</script>

<style scoped>
.muted { color: var(--el-text-color-secondary); font-size: 0.82rem; }
</style>
