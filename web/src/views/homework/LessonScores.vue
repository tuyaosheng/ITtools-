<template>
  <div>
    <div class="bar">
      <el-button size="small" @click="load">刷新</el-button>
      <el-button size="small" type="primary" @click="api.download(`/teacher/lessons/${lesson.id}/scores/export`)">导出 Excel</el-button>
      <el-input v-if="isMobile && data?.rows?.length" v-model="kw" size="small" clearable placeholder="搜索姓名或学号" class="search-m" />
    </div>
    <el-empty v-if="data && !filteredRows.length" description="暂无学生" />
    <div v-else-if="data && isMobile" class="hb-m-list">
      <div v-for="row in filteredRows" :key="row.studentId || row.studentNo" class="hb-m-card">
        <div class="hb-m-card-head">
          <div class="hb-m-card-title">{{ row.name }} <span class="muted">#{{ row.studentNo }}</span></div>
          <el-tag type="primary" size="small">合计 {{ row.total ?? 0 }}</el-tag>
        </div>
        <div class="hb-m-kv">
          <div v-for="c in data.columns" :key="c.key" class="hb-m-kv-item">
            <span class="k">{{ c.title }}（{{ typeLabel[c.type] }}/{{ Number(c.full) }}）</span>
            <span class="v">{{ row.scores[c.key] == null ? '—' : Number(row.scores[c.key]) }}</span>
          </div>
          <div class="hb-m-kv-item"><span class="k">课堂表现</span><span class="v">{{ row.lessonScore ?? '—' }}</span></div>
          <div class="hb-m-kv-item"><span class="k">回答 / 互助</span><span class="v">{{ row.answerCount ?? 0 }} / {{ row.helpCount ?? 0 }} 次</span></div>
        </div>
      </div>
    </div>
    <el-table v-else-if="data" :data="data.rows" size="small" stripe border max-height="560">
      <el-table-column prop="studentNo" label="班内学号" width="100" fixed />
      <el-table-column prop="name" label="姓名" width="104" fixed />
      <el-table-column v-for="c in data.columns" :key="c.key" :label="`${c.title}（${Number(c.full)}）`" min-width="130">
        <template #header><div class="col-h">{{ c.title }}<span class="muted">{{ typeLabel[c.type] }} · 满分 {{ Number(c.full) }}</span></div></template>
        <template #default="{ row }: { row: any }">{{ row.scores[c.key] == null ? '—' : Number(row.scores[c.key]) }}</template>
      </el-table-column>
      <el-table-column label="课堂表现" width="100"><template #default="{ row }: { row: any }">{{ row.lessonScore ?? '—' }}</template></el-table-column>
      <el-table-column prop="answerCount" label="主动回答（次）" width="144" sortable />
      <el-table-column prop="helpCount" label="帮助同学（次）" width="144" sortable />
      <el-table-column prop="total" label="合计" width="94" sortable fixed="right" />
    </el-table>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { api } from '../../api/client'
import { useIsMobile } from '../../composables/useIsMobile'
import { useLessonSync } from '../../composables/useLessonSync'

const props = defineProps<{ lesson: any }>()
const isMobile = useIsMobile()
const typeLabel: Record<string, string> = { QUIZ: '测验', HOMEWORK: '作品', PYTHON: 'Python' }
const data = ref<any>(null)
const kw = ref('')

const filteredRows = computed(() => {
  const rows: any[] = data.value?.rows || []
  const q = kw.value.trim().toLowerCase()
  if (!q) return rows
  return rows.filter(r => String(r.name || '').toLowerCase().includes(q) || String(r.studentNo || '').toLowerCase().includes(q))
})

async function load() { data.value = await api.get(`/teacher/lessons/${props.lesson.id}/scores`) }

useLessonSync(props.lesson.id, {
  tabName: 'scores',
  events: ['ATTENDANCE_CHANGED', 'HOMEWORK_CHANGED', 'QUIZ_CHANGED', 'PYTHON_CHANGED', 'LESSON_CHANGED'],
  load
})

onMounted(load)
</script>

<style scoped>
.bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.search-m { flex: 1; min-width: 140px; }
.muted { color: var(--el-text-color-secondary); font-size: 0.78rem; }
.col-h { display: flex; flex-direction: column; line-height: 1.3; }
</style>
