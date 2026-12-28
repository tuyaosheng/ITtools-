<template>
  <el-card shadow="never">
    <template #header>
      <div class="card-head">
        <span>上课记录</span>
        <el-radio-group v-model="status" size="small" @change="load">
          <el-radio-button value="">全部</el-radio-button>
          <el-radio-button value="ACTIVE">进行中</el-radio-button>
          <el-radio-button value="ENDED">已结束</el-radio-button>
        </el-radio-group>
      </div>
    </template>
    <div v-if="isMobile" v-loading="loading" class="hb-m-list">
      <el-empty v-if="!list.length" description="暂无上课记录" :image-size="48" />
      <div v-for="row in list" :key="row.id" class="hb-m-card">
        <div class="hb-m-card-head">
          <div class="hb-m-card-title">《{{ row.courseName }}》</div>
          <el-tag :type="row.status === 'ACTIVE' ? 'success' : 'info'" size="small">{{ row.status === 'ACTIVE' ? '上课中' : '已结束' }}</el-tag>
        </div>
        <div class="hb-m-meta">
          <span>{{ row.className }}</span>
          <span>{{ fmtTime(row.startedAt) }}</span>
          <span>出席 {{ row.presentCount }}/{{ row.studentCount }}</span>
          <span v-if="row.absentCount">缺席 {{ row.absentCount }}</span>
          <span v-if="row.leaveCount">请假 {{ row.leaveCount }}</span>
        </div>
        <div v-if="row.summary" class="muted">{{ row.summary }}</div>
        <div class="hb-m-actions">
          <el-button size="small" type="primary" @click="router.push(`/teacher/lessons/${row.id}`)">查看</el-button>
          <el-button v-if="row.status !== 'ACTIVE'" size="small" type="success" plain @click="reopen(row)">重新开课</el-button>
          <el-popconfirm title="撤销本次课堂？将清除本堂课全部学习记录（考勤、作品、测验、调查等），不可恢复" width="300" @confirm="revoke(row)">
            <template #reference><el-button size="small" type="danger" plain>撤销</el-button></template>
          </el-popconfirm>
        </div>
      </div>
    </div>
    <el-table v-else v-loading="loading" :data="list" stripe>
      <el-table-column label="课程" min-width="180">
        <template #default="{ row }: { row: any }">《{{ row.courseName }}》</template>
      </el-table-column>
      <el-table-column prop="className" label="班级" width="136" />
      <el-table-column label="上课时间" width="170">
        <template #default="{ row }: { row: any }">{{ fmtTime(row.startedAt) }}</template>
      </el-table-column>
      <el-table-column label="出席/人数" width="114">
        <template #default="{ row }: { row: any }">{{ row.presentCount }}/{{ row.studentCount }}</template>
      </el-table-column>
      <el-table-column prop="absentCount" label="缺席" width="80" />
      <el-table-column prop="leaveCount" label="请假" width="80" />
      <el-table-column label="状态" width="102">
        <template #default="{ row }: { row: any }">
          <el-tag :type="row.status === 'ACTIVE' ? 'success' : 'info'" size="small">{{ row.status === 'ACTIVE' ? '上课中' : '已结束' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="summary" label="小结" min-width="140" show-overflow-tooltip />
      <el-table-column label="操作" width="210">
        <template #default="{ row }: { row: any }">
          <el-button link type="primary" @click="router.push(`/teacher/lessons/${row.id}`)">查看</el-button>
          <el-button v-if="row.status !== 'ACTIVE'" link type="success" @click="reopen(row)">重新开课</el-button>
          <el-popconfirm title="撤销本次课堂？将清除本堂课全部学习记录（考勤、作品、测验、调查等），不可恢复" width="300" @confirm="revoke(row)">
            <template #reference><el-button link type="danger">撤销</el-button></template>
          </el-popconfirm>
        </template>
      </el-table-column>
    </el-table>
  </el-card>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { api, errMsg } from '../../api/client'
import { useIsMobile } from '../../composables/useIsMobile'
import { fmtTime } from '../../utils/format'

const router = useRouter()
const isMobile = useIsMobile()
const list = ref<any[]>([])
const status = ref('')
const loading = ref(false)

// 重新开课：已下课的课堂还原到上课中，然后进课堂控制台
async function reopen(row: any) {
  try {
    await ElMessageBox.confirm(`把《${row.courseName}》（${row.className}）还原到“上课中”？页面、分组、学生交的东西和成绩都保留，下课时自动记的缺席会撤回，成绩开网规则会恢复。`, '重新开课',
      { type: 'warning', confirmButtonText: '重新开课' })
    await api.post(`/teacher/lessons/${row.id}/reopen`)
    ElMessage.success('已重新开课')
    router.push(`/teacher/lessons/${row.id}`)
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error(errMsg(err))
  }
}

async function revoke(row: any) {
  try {
    await api.del(`/teacher/lessons/${row.id}`)
    ElMessage.success('已撤销')
    await load()
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

async function load() {
  loading.value = true
  try {
    list.value = await api.get('/teacher/lessons', status.value ? { status: status.value } : undefined)
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>

<style scoped>
.card-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
.muted { color: var(--el-text-color-secondary); font-size: 0.82rem; }
</style>
