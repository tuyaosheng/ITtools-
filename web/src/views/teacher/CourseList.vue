<template>
  <el-card shadow="never">
    <template #header>
      <div class="card-head">
        <el-radio-group v-model="tab" @change="load">
          <el-radio-button value="mine">我的课程</el-radio-button>
          <el-radio-button value="shared">共享课程 / 模板</el-radio-button>
        </el-radio-group>
        <div class="ops">
          <el-select v-model="category" clearable placeholder="全部分类" class="w140">
            <el-option v-for="c in categories" :key="c" :label="c" :value="c" />
          </el-select>
          <el-select v-if="tab === 'mine'" v-model="termId" clearable placeholder="全部学期" size="default" @change="load">
            <el-option v-for="t in terms" :key="t.id" :label="t.label" :value="t.id" />
          </el-select>
          <el-upload v-if="tab === 'mine'" :show-file-list="false" accept=".zip" :http-request="importPack">
            <el-button :loading="importing">导入课程包</el-button>
          </el-upload>
          <el-checkbox v-if="tab === 'mine'" v-model="showArchived" @change="load">显示已归档</el-checkbox>
          <el-button v-if="tab === 'mine'" type="primary" @click="openCreate">新建课程</el-button>
        </div>
      </div>
    </template>

    <div v-if="isMobile" v-loading="loading" class="hb-m-list">
      <el-empty v-if="!filtered.length" description="暂无课程" :image-size="48" />
      <div v-for="row in filtered" :key="row.id" class="hb-m-card">
        <div class="hb-m-card-head">
          <el-link type="primary" class="hb-m-card-title" @click="router.push(`/teacher/courses/${row.id}`)">《{{ row.name }}》</el-link>
          <span>
            <el-tag v-if="row.shared && tab === 'mine'" size="small" class="ml">共享</el-tag>
            <el-tag v-if="row.archived" size="small" type="info" class="ml">已归档</el-tag>
          </span>
        </div>
        <div class="hb-m-meta">
          <span v-if="row.category">{{ row.category }}</span>
          <span v-if="row.termLabel">{{ row.termLabel }}</span>
          <span v-if="tab === 'shared' && row.teacherName">教师：{{ row.teacherName }}</span>
          <span>{{ row.pageCount }} 页</span>
          <span v-if="tab === 'mine'">开课 {{ row.lessonCount }} 次</span>
        </div>
        <div class="hb-m-actions">
          <template v-if="tab === 'mine'">
            <el-button v-if="!row.archived" size="small" type="primary" @click="startCourse = row.id; startVisible = true">开课</el-button>
            <el-button size="small" @click="router.push(`/teacher/courses/${row.id}`)">编辑</el-button>
            <el-button size="small" @click="openEdit(row)">属性</el-button>
            <el-button size="small" @click="copy(row)">复制</el-button>
            <el-button size="small" @click="setArchived(row, !row.archived)">{{ row.archived ? '取消归档' : '归档' }}</el-button>
            <el-button size="small" @click="exportPack(row)">导出</el-button>
            <el-popconfirm title="删除该课程？" @confirm="remove(row)">
              <template #reference><el-button size="small" type="danger" plain>删除</el-button></template>
            </el-popconfirm>
          </template>
          <template v-else>
            <el-button size="small" type="primary" @click="router.push(`/teacher/courses/${row.id}`)">查看</el-button>
            <el-button size="small" @click="copy(row)">以此为模板新建</el-button>
            <el-button size="small" @click="exportPack(row)">导出</el-button>
          </template>
        </div>
      </div>
    </div>
    <el-table v-else v-loading="loading" :data="filtered" stripe>
      <el-table-column label="课程名称" min-width="200">
        <template #default="{ row }: { row: any }">
          <el-link type="primary" @click="router.push(`/teacher/courses/${row.id}`)">《{{ row.name }}》</el-link>
          <el-tag v-if="row.shared && tab === 'mine'" size="small" class="ml">共享</el-tag>
          <el-tag v-if="row.archived" size="small" type="info" class="ml">已归档</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="category" label="分类" width="124" />
      <el-table-column prop="termLabel" label="学期" width="180" />
      <el-table-column v-if="tab === 'shared'" prop="teacherName" label="教师" width="108" />
      <el-table-column prop="pageCount" label="页面数" width="92" />
      <el-table-column v-if="tab === 'mine'" prop="lessonCount" label="开课次数" width="104" />
      <el-table-column label="操作" width="376" fixed="right">
        <template #default="{ row }: { row: any }">
          <template v-if="tab === 'mine'">
            <el-button v-if="!row.archived" link type="primary" @click="startCourse = row.id; startVisible = true">开课</el-button>
            <el-button link type="primary" @click="setArchived(row, !row.archived)">{{ row.archived ? '取消归档' : '归档' }}</el-button>
            <el-button link type="primary" @click="openEdit(row)">属性</el-button>
            <el-button link type="primary" @click="copy(row)">复制</el-button>
            <el-button link type="primary" @click="exportPack(row)">导出</el-button>
            <el-popconfirm title="删除该课程？" @confirm="remove(row)">
              <template #reference><el-button link type="danger">删除</el-button></template>
            </el-popconfirm>
          </template>
          <template v-else>
            <el-button link type="primary" @click="router.push(`/teacher/courses/${row.id}`)">查看</el-button>
            <el-button link type="primary" @click="copy(row)">以此为模板新建</el-button>
            <el-button link type="primary" @click="exportPack(row)">导出</el-button>
          </template>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialog" :title="editingId ? '课程属性' : '新建课程'" width="min(94vw, 480px)" append-to-body>
      <el-form :model="form" label-width="5.5rem">
        <el-form-item label="课程名称"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="分类">
          <el-select v-model="form.category" filterable allow-create clearable default-first-option placeholder="选择或输入分类" class="full">
            <el-option v-for="c in myCategories" :key="c" :label="c" :value="c" />
          </el-select>
        </el-form-item>
        <el-form-item label="学期">
          <el-select v-model="form.termId" clearable class="full">
            <el-option v-for="t in terms" :key="t.id" :label="t.label" :value="t.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="简介"><el-input v-model="form.description" type="textarea" :rows="3" /></el-form-item>
        <el-form-item label="共享"><el-switch v-model="form.shared" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialog = false">取消</el-button>
        <el-button type="primary" @click="submit">确定</el-button>
      </template>
    </el-dialog>
    <StartLessonDialog v-model="startVisible" :course-id="startCourse" />
    <el-dialog v-model="warnDialog" title="课程包已导入" width="min(94vw, 520px)" append-to-body>
      <p>已导入《{{ imported?.course?.name }}》，共 {{ imported?.pages }} 个页面。以下内容需要处理：</p>
      <ul class="warns"><li v-for="(w, i) in imported?.warnings" :key="i">{{ w }}</li></ul>
      <template #footer>
        <el-button @click="warnDialog = false">关闭</el-button>
        <el-button type="primary" @click="router.push(`/teacher/courses/${imported.course.id}`)">去编辑课程</el-button>
      </template>
    </el-dialog>
  </el-card>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import type { UploadRequestOptions } from 'element-plus'
import { api, errMsg } from '../../api/client'
import { useIsMobile } from '../../composables/useIsMobile'
import StartLessonDialog from '../../components/StartLessonDialog.vue'

const router = useRouter()
const isMobile = useIsMobile()
const tab = ref('mine')
const list = ref<any[]>([])
const terms = ref<any[]>([])
const termId = ref<number | undefined>()
const loading = ref(false)
const dialog = ref(false)
const editingId = ref<number | null>(null)
const form = reactive<any>({ name: '', category: '', termId: undefined, description: '', shared: false })
const startVisible = ref(false)
const startCourse = ref<number>()
const category = ref<string>()
const importing = ref(false)
const showArchived = ref(false)
const warnDialog = ref(false)
const imported = ref<any>(null)
const myCourses = ref<any[]>([])
const uniq = (l: any[]) => [...new Set(l.map(c => c.category).filter(Boolean))].sort() as string[]
const categories = computed(() => uniq(list.value))
const myCategories = computed(() => uniq(myCourses.value))
const filtered = computed(() => (category.value ? list.value.filter(c => c.category === category.value) : list.value))

async function exportPack(row: any) {
  try {
    await api.download(`/teacher/courses/${row.id}/pack`)
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

async function importPack(o: UploadRequestOptions) {
  importing.value = true
  try {
    imported.value = await api.upload('/teacher/courses/import-pack', o.file, termId.value ? { termId: termId.value } : undefined)
    if (imported.value.warnings?.length) warnDialog.value = true
    else ElMessage.success(`已导入《${imported.value.course.name}》`)
    await load()
  } catch (err) {
    ElMessage.error(errMsg(err))
  } finally {
    importing.value = false
  }
}

async function load() {
  loading.value = true
  try {
    const params: any = {}
    if (termId.value) params.termId = termId.value
    if (showArchived.value) params.includeArchived = true
    list.value = tab.value === 'mine'
      ? await api.get('/teacher/courses', params)
      : await api.get('/teacher/courses/shared')
    if (tab.value === 'mine' && !termId.value && !showArchived.value) myCourses.value = list.value
    if (category.value && !list.value.some(c => c.category === category.value)) category.value = undefined
  } finally {
    loading.value = false
  }
}

function openCreate() {
  editingId.value = null
  Object.assign(form, { name: '', category: '', termId: terms.value.find(t => t.current)?.id, description: '', shared: false })
  dialog.value = true
}

function openEdit(row: any) {
  editingId.value = row.id
  Object.assign(form, { name: row.name, category: row.category, termId: row.termId, description: row.description, shared: row.shared })
  dialog.value = true
}

async function submit() {
  try {
    if (editingId.value) {
      await api.put(`/teacher/courses/${editingId.value}`, form)
    } else {
      const c = await api.post('/teacher/courses', form)
      dialog.value = false
      router.push(`/teacher/courses/${c.id}`)
      return
    }
    dialog.value = false
    ElMessage.success('已保存')
    await load()
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

async function copy(row: any) {
  try {
    const c = await api.post(`/teacher/courses/${row.id}/copy`)
    ElMessage.success('已复制为：' + c.name)
    tab.value = 'mine'
    await load()
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

// 归档只是收起来：课程、上课记录、学生提交都不动，随时可以取消归档
async function setArchived(row: any, archived: boolean) {
  try {
    await api.post(`/teacher/courses/${row.id}/archive`, { archived })
    ElMessage.success(archived ? `已归档《${row.name}》（勾选“显示已归档”可以找回）` : `已取消归档《${row.name}》`)
    await load()
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

async function remove(row: any) {
  try {
    await api.del(`/teacher/courses/${row.id}`)
    ElMessage.success('已删除')
    await load()
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

onMounted(async () => {
  terms.value = await api.get('/teacher/terms')
  myCourses.value = await api.get('/teacher/courses')
  await load()
})
</script>

<style scoped>
.card-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
.ops { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.ml { margin-left: 6px; }
.full { width: 100%; }
.tip { margin-left: 10px; font-size: 12px; color: var(--el-text-color-secondary); }
.w140 { width: 150px; max-width: 100%; }
.warns { color: var(--el-color-warning-dark-2); line-height: 1.8; padding-left: 20px; }
</style>
