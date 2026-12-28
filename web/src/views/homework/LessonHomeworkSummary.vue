<template>
  <div>
    <el-empty v-if="!list.length" description="本课程没有作品提交页" />
    <div v-else-if="isMobile" class="hb-m-list">
      <div v-for="row in list" :key="row.pageId" class="hb-m-card">
        <div class="hb-m-card-head">
          <div class="hb-m-card-title">{{ row.title }}</div>
          <el-tag v-if="row.visibleRoles" size="small">{{ row.visibleRoles }}组</el-tag>
          <span v-else class="muted">全班</span>
        </div>
        <el-progress :percentage="row.studentCount ? Math.round(row.submitted * 100 / row.studentCount) : 0" :format="() => `已交 ${row.submitted}/${row.studentCount}`" />
        <div class="hb-m-meta">
          <span>满分 {{ row.fullScore || '—' }}</span>
          <span>已批阅 {{ row.graded }}/{{ row.submitted }}</span>
          <span>平均分 {{ row.avgScore ?? '—' }}</span>
          <span>精华 {{ row.essence ?? 0 }}</span>
        </div>
        <div class="hb-m-actions">
          <el-button type="primary" size="small" @click="open(row)">批阅作品</el-button>
        </div>
      </div>
    </div>
    <el-table v-else :data="list" stripe>
      <el-table-column prop="title" label="作品页" min-width="150" />
      <el-table-column label="对象" width="96">
        <template #default="{ row }: { row: any }"><el-tag v-if="row.visibleRoles" size="small">{{ row.visibleRoles }}组</el-tag><span v-else class="muted">全班</span></template>
      </el-table-column>
      <el-table-column label="满分" width="84"><template #default="{ row }: { row: any }">{{ row.fullScore || '—' }}</template></el-table-column>
      <el-table-column label="提交" width="130">
        <template #default="{ row }: { row: any }">
          <el-progress :percentage="row.studentCount ? Math.round(row.submitted * 100 / row.studentCount) : 0" :format="() => `${row.submitted}/${row.studentCount}`" />
        </template>
      </el-table-column>
      <el-table-column label="已批阅" width="100"><template #default="{ row }: { row: any }">{{ row.graded }}/{{ row.submitted }}</template></el-table-column>
      <el-table-column prop="avgScore" label="平均分" width="96" />
      <el-table-column prop="essence" label="精华" width="80" />
      <el-table-column label="操作" width="92">
        <template #default="{ row }: { row: any }"><el-button link type="primary" @click="open(row)">批阅</el-button></template>
      </el-table-column>
    </el-table>
    <template v-if="groups.length">
      <el-divider content-position="left">按小组统计（只统计已进课的学生）</el-divider>
      <div v-if="isMobile" class="hb-m-list">
        <div v-for="(row, idx) in groups" :key="idx" class="hb-m-card">
          <div class="hb-m-card-head">
            <div class="hb-m-card-title">{{ row.pageTitle }}</div>
            <el-tag size="small">{{ row.groupNo ? `第 ${row.groupNo} 组` : '未分组' }}</el-tag>
          </div>
          <div class="hb-m-meta">
            <span>已交 {{ row.submitted }} / {{ row.members }}</span>
            <span>平均分 {{ row.avgScore ?? '—' }}</span>
            <span>精华 {{ row.essence ?? 0 }}</span>
          </div>
        </div>
      </div>
      <el-table v-else :data="groups" size="small" border>
        <el-table-column prop="pageTitle" label="作品页" min-width="150" />
        <el-table-column label="小组" width="104"><template #default="{ row }: { row: any }">{{ row.groupNo ? `第 ${row.groupNo} 组` : '未分组' }}</template></el-table-column>
        <el-table-column label="已交 / 人数" width="124"><template #default="{ row }: { row: any }">{{ row.submitted }} / {{ row.members }}</template></el-table-column>
        <el-table-column prop="avgScore" label="平均分" width="96" />
        <el-table-column prop="essence" label="精华" width="80" />
      </el-table>
    </template>
    <el-dialog v-model="visible" :title="current?.title" :width="isMobile ? '96%' : '90%'" top="4vh" append-to-body @closed="load">
      <TeacherHomeworkPanel v-if="current" :lesson-id="lesson.id" :page="{ id: current.pageId }" in-modal />
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { api } from '../../api/client'
import { useIsMobile } from '../../composables/useIsMobile'
import { useLessonSync } from '../../composables/useLessonSync'
import TeacherHomeworkPanel from './TeacherHomeworkPanel.vue'

const props = defineProps<{ lesson: any }>()
const isMobile = useIsMobile()
const list = ref<any[]>([])
const groups = ref<any[]>([])
const visible = ref(false)
const current = ref<any>(null)

function open(row: any) {
  current.value = row
  visible.value = true
}

async function load() {
  const [l, g] = await Promise.all([
    api.get(`/teacher/homework/lessons/${props.lesson.id}/summary`),
    api.get(`/teacher/homework/lessons/${props.lesson.id}/group-stats`)
  ])
  list.value = l
  // 全班都没分组时不显示按组统计
  groups.value = g.every((x: any) => !x.groupNo) ? [] : g
}

useLessonSync(props.lesson.id, {
  tabName: 'homework',
  events: ['HOMEWORK_CHANGED', 'GROUPS_CHANGED', 'ATTENDANCE_CHANGED'],
  load
})

onMounted(load)
</script>

<style scoped>
.muted { color: var(--el-text-color-secondary); font-size: 0.78rem; }
</style>
