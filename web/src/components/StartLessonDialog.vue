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
      <el-form-item label="图形化编程">
        <el-select v-model="mpLayout" class="full">
          <el-option v-for="option in layouts" :key="option.value" v-bind="option" />
        </el-select>
      </el-form-item>
      <el-form-item label="互动网页">
        <el-select v-model="coursewareLayout" class="full">
          <el-option v-for="option in layouts" :key="option.value" v-bind="option" />
        </el-select>
      </el-form-item>
      <el-form-item label="字典手填内容">
        <div>
          <el-checkbox v-model="mpDictionaryKeysText">键按字符串</el-checkbox>
          <el-checkbox v-model="mpDictionaryValuesText">值按字符串</el-checkbox>
          <div class="opt-note">关闭后按 Python 字面量处理。接进来的数值和变量积木保持原类型。</div>
        </div>
      </el-form-item>
      <el-form-item label="默认编程扩展">
        <el-select v-model="extensions" class="full" multiple filterable collapse-tags collapse-tags-tooltip placeholder="按起始程序显示所需扩展">
          <el-option v-for="option in extensionOptions" :key="option.value" v-bind="option" />
        </el-select>
      </el-form-item>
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
const mpLayout = ref('AUTO')
const coursewareLayout = ref('AUTO')
const mpDictionaryKeysText = ref(true)
const mpDictionaryValuesText = ref(true)
const extensions = ref<string[]>([])
const layouts = [
  { value: 'AUTO', label: '窄窗口自动铺满' },
  { value: 'FULL', label: '打开即铺满窗口' },
  { value: 'NORMAL', label: '在课堂页面内打开' },
]
const extensionOptions = [
  { value: 'pinpong', label: 'PinPong（行空板 M10）' },
  { value: 'rfid', label: 'NFC 模块（行空板 M10）' },
  { value: 'servo', label: '舵机（行空板 M10）' },
  { value: 'dht', label: '温湿度（行空板 M10）' },
  { value: 'sonar', label: '超声波（行空板 M10）' },
  { value: 'neopixel', label: '灯带（行空板 M10）' },
  { value: 'pywifi', label: 'Wi-Fi（行空板 M10）' },
  { value: 'pymqtt', label: 'MQTT（行空板 M10）' },
  { value: 'wifi', label: 'Wi-Fi（掌控板）' },
  { value: 'mqtt', label: 'MQTT（掌控板）' },
]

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
  mpDictionaryKeysText.value = true
  mpDictionaryValuesText.value = true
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
    const lesson = await api.post('/teacher/lessons', {
      ...form, ...groups.value,
      mpLayout: mpLayout.value, coursewareLayout: coursewareLayout.value,
      mpExtensions: extensions.value.join(','),
      mpDictionaryKeysText: mpDictionaryKeysText.value, mpDictionaryValuesText: mpDictionaryValuesText.value,
    })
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
.opt-note { color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.5; }
.opt-sub { float: right; color: var(--el-text-color-secondary); font-size: 12px; margin-left: 12px; }
</style>
