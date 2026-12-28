<template>
  <el-card shadow="never">
    <el-tabs v-model="tab">
      <el-tab-pane label="待批阅作品" name="pending">
        <el-empty v-if="!pending.length" description="暂无学生作品" />
        <div v-else-if="isMobile" class="hb-m-list">
          <div v-for="row in pending" :key="`${row.lessonId}-${row.pageId}`" class="hb-m-card">
            <div class="hb-m-card-head">
              <div class="hb-m-card-title">《{{ row.courseName }}》· {{ row.title }}</div>
              <el-tag :type="row.ungraded ? 'danger' : 'success'" size="small">待批 {{ row.ungraded }}</el-tag>
            </div>
            <div class="hb-m-meta">
              <span>{{ row.className }}</span>
              <span>{{ fmtTime(row.startedAt) }}</span>
              <span>已交 {{ row.submitted }}</span>
            </div>
            <div class="hb-m-actions">
              <el-button size="small" type="primary" @click="open(row)">批阅</el-button>
            </div>
          </div>
        </div>
        <el-table v-else :data="pending" stripe>
          <el-table-column label="课程" min-width="160"><template #default="{ row }: { row: any }">《{{ row.courseName }}》</template></el-table-column>
          <el-table-column prop="title" label="作品页" min-width="120" />
          <el-table-column prop="className" label="班级" width="130" />
          <el-table-column label="上课时间" width="164"><template #default="{ row }: { row: any }">{{ fmtTime(row.startedAt) }}</template></el-table-column>
          <el-table-column prop="submitted" label="已交" width="80" />
          <el-table-column label="待批阅" width="96">
            <template #default="{ row }: { row: any }"><el-tag :type="row.ungraded ? 'danger' : 'success'" size="small">{{ row.ungraded }}</el-tag></template>
          </el-table-column>
          <el-table-column label="操作" width="96">
            <template #default="{ row }: { row: any }"><el-button link type="primary" @click="open(row)">批阅</el-button></template>
          </el-table-column>
        </el-table>
      </el-tab-pane>
      <el-tab-pane label="课后操作题" name="practice" lazy>
        <OpPracticeReport />
      </el-tab-pane>
      <el-tab-pane label="精华作品" name="showcase" lazy>
        <ShowcaseList />
      </el-tab-pane>
    </el-tabs>
    <el-dialog v-model="visible" :title="current ? `《${current.courseName}》${current.title} · ${current.className}` : ''" :width="isMobile ? '96%' : '90%'" top="4vh" append-to-body @closed="load">
      <TeacherHomeworkPanel v-if="current" :lesson-id="current.lessonId" :page="{ id: current.pageId }" in-modal />
    </el-dialog>
  </el-card>
</template>

<script setup lang="ts">
import OpPracticeReport from './OpPracticeReport.vue'
import { onMounted, ref } from 'vue'
import { api } from '../../api/client'
import { useIsMobile } from '../../composables/useIsMobile'
import { fmtTime } from '../../utils/format'
import TeacherHomeworkPanel from './TeacherHomeworkPanel.vue'
import ShowcaseList from './ShowcaseList.vue'

const isMobile = useIsMobile()
const tab = ref('pending')
const pending = ref<any[]>([])
const visible = ref(false)
const current = ref<any>(null)

async function load() { pending.value = await api.get('/teacher/homework/pending') }
function open(row: any) { current.value = row; visible.value = true }
onMounted(load)
</script>
