<template>
  <div v-if="data">
    <el-empty v-if="!data.questions.length" description="还没有设置题目" />
    <template v-else>
      <div class="bar">
        <span class="muted">已抽取 {{ drawn }} / {{ data.students.length }} 人</span>
        <el-button size="small" @click="load">刷新</el-button>
      </div>
      <div v-if="isMobile" class="hb-m-list">
        <div v-for="row in data.students" :key="row.studentId || row.studentNo" class="hb-m-card">
          <div class="hb-m-card-head">
            <div class="hb-m-card-title">{{ row.name }} <span class="muted">#{{ row.studentNo }}</span></div>
            <el-tag v-if="row.drawnNo" size="small" type="success">已抽取</el-tag>
            <el-tag v-else-if="row.status === 'PRESENT'" size="small" type="info">未抽取</el-tag>
            <el-tag v-else size="small" type="danger">未进课</el-tag>
          </div>
          <div>
            <span class="qno">第 {{ row.questionNo }} 题</span>
            <span class="qtext">{{ data.questions[row.questionNo - 1] }}</span>
          </div>
        </div>
      </div>
      <el-table v-else :data="data.students" size="small" stripe max-height="460">
        <el-table-column prop="studentNo" label="班内学号" width="100" />
        <el-table-column prop="name" label="姓名" width="104" />
        <el-table-column label="分到的题目" min-width="260">
          <template #default="{ row }: { row: any }">
            <span class="qno">第 {{ row.questionNo }} 题</span>
            <span class="qtext">{{ data.questions[row.questionNo - 1] }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="114">
          <template #default="{ row }: { row: any }">
            <el-tag v-if="row.drawnNo" size="small" type="success">已抽取</el-tag>
            <el-tag v-else-if="row.status === 'PRESENT'" size="small" type="info">未抽取</el-tag>
            <el-tag v-else size="small" type="danger">未进课</el-tag>
          </template>
        </el-table-column>
      </el-table>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { api } from '../../api/client'
import { useIsMobile } from '../../composables/useIsMobile'
import { useLessonSync } from '../../composables/useLessonSync'

const props = defineProps<{ lessonId: number; page: any; lesson?: any }>()
const isMobile = useIsMobile()
const data = ref<any>(null)
const drawn = computed(() => data.value?.students.filter((s: any) => s.drawnNo).length || 0)

async function load() {
  data.value = await api.get(`/teacher/activity/lessons/${props.lessonId}/pages/${props.page.id}/take`)
}

useLessonSync(props.lessonId, {
  tabName: 'pages',
  events: ['TAKE_QUESTION_CHANGED', 'ATTENDANCE_CHANGED'],
  load
})

watch(() => props.page.id, load)
onMounted(load)
</script>

<style scoped>
.bar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.muted { color: var(--el-text-color-secondary); font-size: 0.78rem; }
.qno { color: var(--el-color-primary); margin-right: 6px; white-space: nowrap; }
.qtext { font-size: 0.85rem; color: var(--el-text-color-regular); word-break: break-word; }
</style>
