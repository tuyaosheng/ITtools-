<template>
  <el-dialog :model-value="modelValue" title="开课" width="min(460px, 95vw)" append-to-body
    @update:model-value="(v: boolean) => emit('update:modelValue', v)" @open="load">
    <el-form :model="form" label-width="120px">
      <el-form-item label="课程">
        <el-select v-model="form.courseId" filterable placeholder="选择课程" class="full" @change="applyCourseDefaults">
          <el-option v-for="c in courses" :key="c.id" :label="c.name" :value="c.id">
            <span>{{ c.name }}</span><span class="opt-sub">{{ c.termLabel }}</span>
          </el-option>
        </el-select>
      </el-form-item>
      <el-form-item label="上课班级">
        <el-select v-model="form.classId" filterable placeholder="选择班级" class="full">
          <el-option v-for="k in classes" :key="k.id" :label="`${k.name}（${k.studentCount}人）`" :value="k.id" />
        </el-select>
      </el-form-item>
      <GroupDefaultsFields v-if="form.courseId && !loading" v-model="groups" />
      <el-form-item label="分组模型">
        <el-select v-model="form.groupModelId" clearable placeholder="不按机位分组" class="full">
          <el-option v-for="g in groupModels" :key="g.id" :label="g.name" :value="g.id" />
        </el-select>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :loading="starting" :disabled="loading || !form.courseId || !form.classId" @click="start">开始上课</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { api, errMsg } from '../api/client'
import GroupDefaultsFields from './GroupDefaultsFields.vue'

const props = defineProps<{ modelValue: boolean; courseId?: number }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: boolean): void }>()
const router = useRouter()
const courses = ref<any[]>([])
const classes = ref<any[]>([])
const groupModels = ref<any[]>([])
const loading = ref(false)
const starting = ref(false)
const form = reactive<{ courseId?: number; classId?: number; groupModelId?: number }>({})
const groups = ref({ groupCount: 0, maxSize: 0, joinOpen: false })

function applyCourseDefaults() {
  const course = courses.value.find(c => c.id === form.courseId)
  groups.value = {
    groupCount: course?.defaultGroupCount ?? 0,
    maxSize: course?.defaultGroupMaxSize ?? 0,
    joinOpen: course?.defaultGroupJoinOpen ?? false,
  }
}

async function load() {
  form.courseId = props.courseId
  loading.value = true
  try {
    const [c, k, g] = await Promise.all([api.get('/teacher/courses'), api.get('/teacher/classes'), api.get('/teacher/lab/group-models')])
    courses.value = c
    classes.value = k
    groupModels.value = g
    applyCourseDefaults()
  } catch (err) {
    form.courseId = undefined
    ElMessage.error(errMsg(err))
  } finally {
    loading.value = false
  }
}

async function start() {
  starting.value = true
  try {
    const lesson = await api.post('/teacher/lessons', { ...form, ...groups.value })
    ElMessage.success('已开课')
    emit('update:modelValue', false)
    router.push(`/teacher/lessons/${lesson.id}`)
  } catch (err) {
    ElMessage.error(errMsg(err))
  } finally {
    starting.value = false
  }
}
</script>

<style scoped>
.full { width: 100%; }
.opt-sub { float: right; color: var(--el-text-color-secondary); font-size: 12px; margin-left: 12px; }
</style>
