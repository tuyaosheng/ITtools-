<template>
  <el-card shadow="never">
    <template #header>
      <div class="card-head">
        <el-radio-group v-model="kind" @change="load">
          <el-radio-button value="HOMEWORK">课后作业</el-radio-button>
          <el-radio-button value="TEST">测验</el-radio-button>
          <el-radio-button value="">全部</el-radio-button>
        </el-radio-group>
        <el-button type="primary" @click="publishVisible = true">{{ kind === 'TEST' ? '发布测验' : '布置课后作业' }}</el-button>
      </div>
    </template>
    <div v-if="isMobile" class="hb-m-list">
      <el-empty v-if="!tests.length" description="暂无记录" :image-size="48" />
      <div v-for="row in tests" :key="row.id" class="hb-m-card">
        <div class="hb-m-card-head">
          <div class="hb-m-card-title">{{ row.title }}</div>
          <el-tag :type="(testStatus(row).type as any)" size="small">{{ testStatus(row).text }}</el-tag>
        </div>
        <div class="hb-m-meta">
          <span>{{ row.className }}</span>
          <span>{{ row.lessonId ? '课堂测验' : kindLabel[row.kind] }} · {{ modeLabel[row.mode] }}</span>
          <span>已交 {{ row.submittedCount }}/{{ row.studentCount }}</span>
          <span>均分 {{ row.avgScore ?? '—' }}/{{ row.totalScore }}</span>
          <span>{{ fmtTime(row.createdAt) }}</span>
        </div>
        <div class="hb-m-actions">
          <el-button size="small" type="primary" @click="open(row.id)">查看</el-button>
          <el-popconfirm v-if="!row.lessonId" title="删除？已有学生提交的课后作业不能删除" @confirm="remove(row)">
            <template #reference><el-button size="small" type="danger" plain>删除</el-button></template>
          </el-popconfirm>
        </div>
      </div>
    </div>
    <el-table v-else :data="tests" stripe>
      <el-table-column prop="title" label="名称" min-width="180" />
      <el-table-column prop="className" label="班级" width="130" />
      <el-table-column label="类型" width="124">
        <template #default="{ row }: { row: any }">
          {{ row.lessonId ? '课堂测验' : kindLabel[row.kind] }}
          <div class="muted">{{ modeLabel[row.mode] }}</div>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="144">
        <template #default="{ row }: { row: any }"><el-tag :type="(testStatus(row).type as any)" size="small">{{ testStatus(row).text }}</el-tag></template>
      </el-table-column>
      <el-table-column label="已交" width="102">
        <template #default="{ row }: { row: any }">
          {{ row.submittedCount }}/{{ row.studentCount }}
          <div v-if="row.returnedCount" class="muted">发还 {{ row.returnedCount }}</div>
        </template>
      </el-table-column>
      <el-table-column prop="avgScore" label="平均分" width="92" />
      <el-table-column prop="totalScore" label="满分" width="80" />
      <el-table-column label="发布时间" width="164"><template #default="{ row }: { row: any }">{{ fmtTime(row.createdAt) }}</template></el-table-column>
      <el-table-column label="操作" width="144">
        <template #default="{ row }: { row: any }">
          <el-button link type="primary" @click="open(row.id)">查看</el-button>
          <el-popconfirm v-if="!row.lessonId" title="删除？已有学生提交的课后作业不能删除" @confirm="remove(row)">
            <template #reference><el-button link type="danger">删除</el-button></template>
          </el-popconfirm>
        </template>
      </el-table-column>
    </el-table>
    <el-drawer v-model="detailVisible" :size="isMobile ? '94%' : '72%'" :title="'详情'" @closed="load">
      <TestDetail v-if="openId" :key="openId" :load-url="`/teacher/quiz/tests/${openId}`" />
    </el-drawer>
    <PublishTestDialog v-model="publishVisible" :kind="kind || 'HOMEWORK'" @published="(t: any) => { load(); open(t.id) }" />
  </el-card>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { api, errMsg } from '../../api/client'
import { useIsMobile } from '../../composables/useIsMobile'
import { fmtTime } from '../../utils/format'
import TestDetail from './TestDetail.vue'
import PublishTestDialog from './PublishTestDialog.vue'
import { kindLabel, modeLabel, testStatus } from './labels'

const route = useRoute()
const isMobile = useIsMobile()
const kind = ref('HOMEWORK')
const tests = ref<any[]>([])
const detailVisible = ref(false)
const openId = ref<number | null>(null)
const publishVisible = ref(false)

async function load() { tests.value = await api.get('/teacher/quiz/tests', { kind: kind.value || undefined }) }
function open(id: number) { openId.value = id; detailVisible.value = true }
async function remove(row: any) {
  try { await api.del(`/teacher/quiz/tests/${row.id}`); await load() } catch (err) { ElMessage.error(errMsg(err)) }
}

onMounted(async () => {
  if (route.query.open) kind.value = ''
  await load()
  if (route.query.open) open(Number(route.query.open))
})
</script>

<style scoped>
.card-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
.muted { color: var(--el-text-color-secondary); font-size: 0.78rem; }
</style>
