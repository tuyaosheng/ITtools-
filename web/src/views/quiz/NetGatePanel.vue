<template>
  <div class="gate" :class="{ mobile: isMobile }">
    <el-alert v-if="!hasAnyGatePage" type="info" :closable="false"
      title="这节课还没有测验、作品提交或任务单（课堂调查）页面，请先在课程里添加至少一种" />
    <template v-else>
      <!-- 手机端已启用时默认折叠成规则摘要条，首屏直接展示学生名单 -->
      <div v-if="isMobile && rule && !ruleExpanded" class="m-rule-bar">
        <div class="m-rule-info">
          <div class="m-rule-title">成绩开网生效中</div>
          <div class="m-rule-desc">{{ ruleSummary }}</div>
        </div>
        <div class="m-rule-ops">
          <el-button size="small" type="primary" plain @click="ruleExpanded = true">编辑规则</el-button>
          <el-button size="small" type="danger" plain :disabled="!active || saving" @click="remove">取消并断网</el-button>
        </div>
      </div>

      <!-- 规则配置区（桌面常驻；手机未启用或点“编辑规则”展开） -->
      <div v-if="!isMobile || !rule || ruleExpanded" class="rule-box">
        <div v-if="isMobile && rule" class="rule-box-head">
          <b>编辑开网规则</b>
          <el-button link type="primary" @click="ruleExpanded = false">收起</el-button>
        </div>

        <div class="rule-section">
          <div class="sec-title">1. 达标条件（至少选一项，支持无测验仅按作品/任务单）</div>
          <div class="sec-grid">
            <div v-if="quizPages.length" class="field">
              <label>测验页面</label>
              <el-select v-model="form.pageId" clearable placeholder="不选则不看测验" :disabled="saving" class="w-full">
                <el-option v-for="p in quizPages" :key="p.id" :label="p.title" :value="p.id" />
              </el-select>
            </div>
            <div v-if="form.pageId" class="field">
              <label>测验达标分 <span v-if="quizTotal" class="unit">（满分 {{ quizTotal }}）</span></label>
              <el-input-number v-model="form.passScore" :min="0" :step="5" :disabled="saving" class="w-full" />
            </div>
            <div v-if="form.pageId" class="field">
              <label>每人机会（次）</label>
              <el-input-number v-model="form.maxTries" :min="1" :max="20" :disabled="saving" class="w-full" />
            </div>
            <div v-if="homeworkPages.length" class="field">
              <label>必须完成的作品</label>
              <el-select v-model="form.pageIds" multiple collapse-tags collapse-tags-tooltip clearable
                placeholder="不选则不看作品" :disabled="saving" class="w-full">
                <el-option v-for="p in homeworkPages" :key="p.id" :label="p.title" :value="p.id" />
              </el-select>
            </div>
            <div v-if="form.pageIds.length" class="field">
              <label>每个作品达标分</label>
              <el-input-number v-model="form.homeworkPass" :min="0" :step="10" :disabled="saving" class="w-full" />
            </div>
            <div v-if="surveyPages.length" class="field">
              <label>必须完成的任务单</label>
              <el-select v-model="form.sheetIds" multiple collapse-tags collapse-tags-tooltip clearable
                placeholder="不选则不看任务单" :disabled="saving" class="w-full">
                <el-option v-for="p in surveyPages" :key="p.id" :label="p.title" :value="p.id" />
              </el-select>
            </div>
          </div>
        </div>

        <div class="rule-section">
          <div class="sec-title">2. 判定范围与没达标时的限网方式</div>
          <div class="sec-row">
            <div class="opt-group">
              <span class="opt-lbl">判定范围</span>
              <el-radio-group v-model="form.requireGroup" :disabled="saving">
                <el-radio-button :value="false">按个人达标</el-radio-button>
                <el-radio-button :value="true">按小组全员达标</el-radio-button>
              </el-radio-group>
            </div>
            <div v-if="form.requireGroup && form.pageIds.length" class="opt-group">
              <span class="opt-lbl">作品组内有人交就算</span>
              <el-switch v-model="form.groupPrograms" :disabled="saving" />
            </div>
            <div class="opt-group">
              <span class="opt-lbl">没达标时</span>
              <el-radio-group v-model="form.closedMode" :disabled="saving">
                <el-radio-button value="WHITELIST">白名单</el-radio-button>
                <el-radio-button value="DISCONNECT">断网</el-radio-button>
              </el-radio-group>
            </div>
          </div>
        </div>

        <div class="rule-actions">
          <el-button type="primary" :loading="saving" :disabled="!canSave || !active || (!!rule && !formDirty)" @click="save">
            {{ rule ? (formDirty ? '保存修改' : '规则已生效') : '启用成绩开网' }}
          </el-button>
          <el-button v-if="rule" type="danger" plain :disabled="!active || saving" @click="remove">
            取消并全室断网
          </el-button>
          <Hint>
            启用后，没达标的学生进入白名单（白名单为空时自动退回断网）或断网；所选条件全部达标即自动开网。
            取消成绩开网或下课后，当前电脑室在线学生机将统一改为断网（不影响其他机房）。
            按小组全员达标时，需关闭自由选组才开始按组放行（启用时可一键自动关闭）；手动“放行”单个学生时同时计作本人已达标，不拖累同组其他同学。
            手动“断网”的学生始终断网；“+1 机会”仅增加测验次数，不会改动手动放行/断网状态。
          </Hint>
        </div>
      </div>

      <!-- 若按小组开网期间，老师又在分组管理重新开了自由选组，给出清晰提示和一键关闭入口 -->
      <div v-if="rule?.groupLockPending" class="group-pending-bar">
        <div>
          <b>自由选组 / 选角色当前开放中，按组自动放行已暂停</b>
          <div class="unit">学生仍可换组；关闭自由选组后立即按当前分组判定开网。</div>
        </div>
        <el-button type="primary" :disabled="!active || saving" :loading="locking" @click="closeGroupJoin">
          关闭自由选组并开始判定
        </el-button>
      </div>

      <!-- 搜索与状态筛选（桌面 + 手机共用） -->
      <div v-if="rule" class="filter-bar">
        <el-input v-model="kw" clearable placeholder="搜索姓名 / 学号" class="kw-input" />
        <el-select v-model="stateFilter" class="st-select" aria-label="筛选学生状态">
          <el-option v-for="f in filterOptions" :key="f.key" :value="f.key" :label="`${f.label}（${f.count}）`" />
        </el-select>
        <el-button v-if="!isMobile" link type="primary" @click="load">刷新</el-button>
      </div>

      <!-- 手机端：竖排学生卡片（零横向滚动、触控大按钮） -->
      <div v-if="rule && isMobile" class="hb-m-list">
        <div v-for="row in filteredStudents" :key="row.studentId" class="hb-m-card m-stu" :class="'net-' + (row.net || 'unk')">
          <div class="hb-m-head">
            <div>
              <div class="hb-m-title">
                {{ row.name }}
                <span class="m-no">{{ row.studentNo }}</span>
                <span v-if="row.groupNo" class="m-grp">{{ row.groupLabel || `第${row.groupNo}组` }}</span>
              </div>
              <div class="hb-m-sub">
                <span v-if="rule.hasQuiz">测验：{{ row.bestScore ?? '未交' }}（{{ row.tries }}/{{ row.allowed }}次）</span>
                <span v-if="row.ip"> · {{ row.ip.split('.').pop() }}号机</span>
                <span v-else> · 未进课</span>
              </div>
            </div>
            <div class="hb-m-tags">
              <el-tag size="small" :type="stateTag[row.state]?.type || 'info'">{{ stateTag[row.state]?.text || row.state }}</el-tag>
              <el-tag v-if="row.override" size="small" effect="plain" :type="row.override === 'OPEN' ? 'success' : 'danger'">
                {{ row.override === 'OPEN' ? '手动放行' : '手动断网' }}
              </el-tag>
              <span class="net-chip" :class="row.net || 'unk'">{{ netLabel(row) }}</span>
            </div>
          </div>

          <div v-if="rule.pages?.length || (rule.groupPrograms && row.groupMissing?.length)" class="hb-m-tags">
            <template v-for="p in rule.pages" :key="p.id">
              <template v-for="x in row.programs.filter((g: any) => g.pageId === p.id)" :key="x.pageId">
                <el-tag size="small" :type="itemTagType(p, x)" effect="light">
                  {{ p.title }}：{{ itemTagText(p, x) }}
                </el-tag>
              </template>
            </template>
            <el-tag v-if="rule.groupPrograms && row.groupMissing?.length" size="small" type="danger" effect="plain">
              本组还差：{{ row.groupMissing.join('、') }}
            </el-tag>
          </div>

          <div class="hb-m-actions">
            <el-button v-if="rule.hasQuiz" type="primary" plain :disabled="!active" @click="grant(row)">+1 机会</el-button>
            <el-button v-if="row.override" plain :disabled="!active" @click="setOverride(row, null)">恢复按成绩</el-button>
            <el-button v-if="row.override !== 'OPEN'" type="success" plain :disabled="!active" @click="setOverride(row, 'OPEN')">放行</el-button>
            <el-button v-if="row.override !== 'CUT'" type="danger" plain :disabled="!active" @click="setOverride(row, 'CUT')">断网</el-button>
          </div>
        </div>
        <el-empty v-if="!filteredStudents.length" description="没有符合条件的学生" :image-size="60" />
      </div>

      <!-- 桌面端：加宽表头不折字 + 三态网络实测 + 三态清晰操作按钮 -->
      <el-table v-else-if="rule" :data="filteredStudents" size="small" stripe class="tbl" empty-text="没有符合条件的学生">
        <el-table-column prop="studentNo" label="学号" width="90" />
        <el-table-column prop="name" label="姓名" min-width="96" />
        <el-table-column v-if="rule.requireGroup || hasRoles" prop="groupNo" label="小组" min-width="108" sortable>
          <template #default="{ row }: { row: any }">{{ row.groupNo ? (row.groupLabel || `第 ${row.groupNo} 组`) : '未分组' }}</template>
        </el-table-column>
        <el-table-column label="达标状态" min-width="150">
          <template #default="{ row }: { row: any }">
            <el-tag size="small" :type="stateTag[row.state]?.type || 'info'">{{ stateTag[row.state]?.text || row.state }}</el-tag>
            <el-tag v-if="row.override" size="small" effect="plain" :type="row.override === 'OPEN' ? 'success' : 'danger'" class="ml">
              {{ row.override === 'OPEN' ? '手动放行' : '手动断网' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="rule.hasQuiz" label="交卷次数" width="106">
          <template #default="{ row }: { row: any }">{{ row.tries }} / {{ row.allowed }}</template>
        </el-table-column>
        <el-table-column v-if="rule.hasQuiz" label="最好成绩" width="104">
          <template #default="{ row }: { row: any }">{{ row.bestScore ?? '—' }}</template>
        </el-table-column>
        <el-table-column v-for="p in rule.pages" :key="p.id" :label="p.title" min-width="116">
          <template #default="{ row }: { row: any }">
            <template v-for="x in row.programs.filter((g: any) => g.pageId === p.id)" :key="x.pageId">
              <span v-if="x.na" class="muted">不用做</span>
              <template v-else-if="p.pageType === 'SURVEY'">
                <span v-if="x.ok" class="ok">✓ 已达标</span>
                <span v-else class="muted">未完成</span>
              </template>
              <span v-else-if="x.ok" class="ok">✓ {{ x.score }}</span>
              <span v-else-if="x.groupOk" class="ok">组员已交</span>
              <span v-else-if="x.returned" class="off">已发回</span>
              <span v-else-if="x.score != null" class="off">{{ x.score }}</span>
              <span v-else class="muted">未达标</span>
            </template>
          </template>
        </el-table-column>
        <el-table-column v-if="rule.groupPrograms" label="本组还差作品" min-width="140">
          <template #default="{ row }: { row: any }">
            <span v-if="row.groupMissing?.length" class="off">{{ row.groupMissing.join('、') }}</span>
            <span v-else-if="row.groupNo" class="ok">—</span>
          </template>
        </el-table-column>
        <el-table-column label="网络（实测）" width="128">
          <template #default="{ row }: { row: any }">
            <span class="net-chip" :class="row.net || 'unk'">{{ netLabel(row) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" min-width="230">
          <template #default="{ row }: { row: any }">
            <div class="row-ops">
              <el-button v-if="rule.hasQuiz" link type="primary" size="small" :disabled="!active" @click="grant(row)">+1 机会</el-button>
              <el-button v-if="row.override" link size="small" :disabled="!active" @click="setOverride(row, null)">恢复按成绩</el-button>
              <el-button v-if="row.override !== 'OPEN'" link type="success" size="small" :disabled="!active" @click="setOverride(row, 'OPEN')">放行</el-button>
              <el-button v-if="row.override !== 'CUT'" link type="danger" size="small" :disabled="!active" @click="setOverride(row, 'CUT')">断网</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, reactive, ref, watch, type Ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { api, errMsg } from '../../api/client'
import { useIsMobile } from '../../composables/useIsMobile'
import { ACTIVE_CONSOLE_TAB_KEY, useLessonSync } from '../../composables/useLessonSync'
import Hint from '../../components/Hint.vue'

const props = defineProps<{ lesson: any }>()
const lessonId = props.lesson.id
const isMobile = useIsMobile()
const activeTab = inject<Ref<string> | null>(ACTIVE_CONSOLE_TAB_KEY, null)
const active = computed(() => props.lesson.status === 'ACTIVE')
const quizPages = computed<any[]>(() => (props.lesson.pages || []).filter((p: any) => p.pageType === 'QUIZ'))
const homeworkPages = computed<any[]>(() => (props.lesson.pages || []).filter((p: any) => p.pageType === 'HOMEWORK'))
const surveyPages = computed<any[]>(() => (props.lesson.pages || []).filter((p: any) => p.pageType === 'SURVEY'))
const hasAnyGatePage = computed(() => quizPages.value.length > 0 || homeworkPages.value.length > 0 || surveyPages.value.length > 0)

const rule = ref<any>(null)
const students = ref<any[]>([])
const saving = ref(false)
const locking = ref(false)
const ruleExpanded = ref(false)
const kw = ref('')
const stateFilter = ref('ALL')
const papers = ref<any[]>([])
let initialized = false

const form = reactive<{
  pageId?: number
  passScore?: number
  maxTries: number
  pageIds: number[]
  sheetIds: number[]
  homeworkPass: number
  requireGroup: boolean
  groupPrograms: boolean
  closedMode: string
}>({
  pageId: undefined,
  passScore: undefined,
  maxTries: 2,
  pageIds: [],
  sheetIds: [],
  homeworkPass: 100,
  requireGroup: false,
  groupPrograms: false,
  closedMode: 'WHITELIST'
})

const hasRoles = computed(() => students.value.some((s: any) => s.role))
const quizTotal = computed<number | undefined>(() => {
  const refId = quizPages.value.find((p: any) => p.id === form.pageId)?.refId
  const total = papers.value.find((p: any) => p.id === refId)?.totalScore
  return total == null ? undefined : Number(total)
})

watch(() => form.pageId, (id) => {
  if (id === undefined || id === null) {
    form.passScore = undefined
    return
  }
  if (rule.value?.pageId === id) return
  form.passScore = quizTotal.value ? Math.ceil(quizTotal.value * 60 / 100) : 60
})

const canSave = computed(() => {
  const hasAny = form.pageId != null || form.pageIds.length > 0 || form.sheetIds.length > 0
  const quizValid = form.pageId == null || form.passScore != null
  return hasAny && quizValid
})

function formSnapshot(f: typeof form) {
  return JSON.stringify({
    pageId: f.pageId ?? null,
    passScore: f.pageId != null ? Number(f.passScore ?? 0) : null,
    maxTries: f.pageId != null ? Number(f.maxTries) : 1,
    pageIds: [...f.pageIds].sort((a, b) => a - b),
    sheetIds: [...f.sheetIds].sort((a, b) => a - b),
    homeworkPass: Number(f.homeworkPass ?? 100),
    requireGroup: !!f.requireGroup,
    groupPrograms: !!(f.requireGroup && f.groupPrograms),
    closedMode: f.closedMode === 'DISCONNECT' ? 'DISCONNECT' : 'WHITELIST'
  })
}

function ruleSnapshot(r: any) {
  if (!r) return ''
  const pages = r.pages || []
  return JSON.stringify({
    pageId: r.pageId ?? null,
    passScore: r.pageId != null ? Number(r.passScore ?? 0) : null,
    maxTries: r.pageId != null ? Number(r.maxTries) : 1,
    pageIds: pages.filter((p: any) => p.pageType !== 'SURVEY').map((p: any) => p.id).sort((a: number, b: number) => a - b),
    sheetIds: pages.filter((p: any) => p.pageType === 'SURVEY').map((p: any) => p.id).sort((a: number, b: number) => a - b),
    homeworkPass: Number(r.homeworkPass ?? 100),
    requireGroup: !!r.requireGroup,
    groupPrograms: !!(r.requireGroup && r.groupPrograms),
    closedMode: r.closedMode === 'DISCONNECT' ? 'DISCONNECT' : 'WHITELIST'
  })
}

let lastSyncedRule = ''
const formDirty = computed(() => {
  if (!rule.value) return true
  return formSnapshot(form) !== lastSyncedRule
})

const ruleSummary = computed(() => {
  const r = rule.value
  if (!r) return ''
  const parts: string[] = []
  if (r.hasQuiz) parts.push(`测验≥${r.passScore}分`)
  const hwCnt = (r.pages || []).filter((p: any) => p.pageType !== 'SURVEY').length
  const svCnt = (r.pages || []).filter((p: any) => p.pageType === 'SURVEY').length
  if (hwCnt) parts.push(`作品${hwCnt}项(≥${r.homeworkPass})`)
  if (svCnt) parts.push(`任务单${svCnt}项`)
  parts.push(r.requireGroup ? '按小组' : '按个人')
  parts.push(r.closedMode === 'DISCONNECT' ? '断网' : '白名单')
  return parts.join(' · ')
})

const stateTag: Record<string, { text: string; type: any }> = {
  PASS: { text: '已达标', type: 'success' },
  PROGRAM: { text: '差作品', type: 'warning' },
  SHEET: { text: '差任务单', type: 'warning' },
  GROUP: { text: '等组员', type: 'warning' },
  GROUP_PENDING: { text: '选组中暂停', type: 'info' },
  NO_GROUP: { text: '未进组', type: 'danger' },
  TRYING: { text: '答题中', type: 'warning' },
  NOT_STARTED: { text: '未开始', type: 'info' },
  EXHAUSTED: { text: '机会用完', type: 'danger' }
}

const filterOptions = computed(() => [
  { key: 'ALL', label: '全部学生', count: students.value.length },
  { key: 'PENDING', label: '未达标', count: students.value.filter(s => s.state !== 'PASS' && s.override !== 'OPEN').length },
  { key: 'EXHAUSTED', label: '机会用完', count: students.value.filter(s => s.state === 'EXHAUSTED').length },
  { key: 'PASS', label: '已达标', count: students.value.filter(s => s.state === 'PASS').length },
  { key: 'OVERRIDE', label: '手动干预', count: students.value.filter(s => !!s.override).length }
])

const filteredStudents = computed(() => {
  const k = kw.value.trim()
  return students.value.filter(s => {
    if (k && !(String(s.name || '').includes(k) || String(s.studentNo || '').includes(k))) return false
    if (stateFilter.value === 'ALL') return true
    if (stateFilter.value === 'PENDING') return s.state !== 'PASS' && s.override !== 'OPEN'
    if (stateFilter.value === 'OVERRIDE') return !!s.override
    return s.state === stateFilter.value
  })
})

function netLabel(row: any) {
  if (row.net === 'on') return '🌐 已开'
  if (row.net === 'whitelist') return '🛡️ 白名单'
  if (row.net === 'off') return '⛔ 已断'
  return row.ip ? '电脑不在线' : '未进课'
}

function itemTagType(p: any, x: any) {
  if (x.na) return 'info'
  if (x.ok || x.groupOk) return 'success'
  if (x.returned || (p.pageType !== 'SURVEY' && x.score != null)) return 'danger'
  return 'warning'
}

function itemTagText(p: any, x: any) {
  if (x.na) return '不用做'
  if (p.pageType === 'SURVEY') return x.ok ? '已达标' : '未完成'
  if (x.ok) return `${x.score}分`
  if (x.groupOk) return '组员已交'
  if (x.returned) return '已发回'
  return x.score != null ? `${x.score}分` : '未达标'
}

function syncFormFromRule(r: any) {
  form.pageId = r.pageId ?? undefined
  form.passScore = r.pageId != null ? Number(r.passScore) : undefined
  form.maxTries = r.pageId != null ? Number(r.maxTries) : 2
  form.pageIds = (r.pages || []).filter((p: any) => p.pageType !== 'SURVEY').map((p: any) => p.id)
  form.sheetIds = (r.pages || []).filter((p: any) => p.pageType === 'SURVEY').map((p: any) => p.id)
  form.homeworkPass = Number(r.homeworkPass ?? 100)
  form.requireGroup = !!r.requireGroup
  form.groupPrograms = !!r.groupPrograms
  form.closedMode = r.closedMode === 'DISCONNECT' ? 'DISCONNECT' : 'WHITELIST'
  lastSyncedRule = ruleSnapshot(r)
}

function resetEmptyForm() {
  form.pageId = quizPages.value.length === 1 ? quizPages.value[0].id : undefined
  form.pageIds = []
  form.sheetIds = []
  form.homeworkPass = 100
  form.requireGroup = false
  form.groupPrograms = false
  form.closedMode = 'WHITELIST'
  lastSyncedRule = ''
}

async function load() {
  const d = await api.get(`/teacher/quiz/lessons/${lessonId}/net-gate`)
  const prevRuleSnap = lastSyncedRule
  const wasDirty = initialized && rule.value != null && formSnapshot(form) !== prevRuleSnap
  rule.value = d.rule
  students.value = d.students
  if (d.rule) {
    const incomingSnap = ruleSnapshot(d.rule)
    if (!initialized || !wasDirty || incomingSnap === formSnapshot(form)) {
      syncFormFromRule(d.rule)
    } else {
      lastSyncedRule = incomingSnap
    }
  } else if (!initialized || prevRuleSnap !== '') {
    resetEmptyForm()
  }
  initialized = true
}

async function save() {
  let closeGroupJoin = false
  if (form.requireGroup) {
    try {
      const grp: any = await api.get(`/teacher/groups/lessons/${lessonId}`)
      if (grp?.joinOpen || grp?.roleOpen) {
        await ElMessageBox.confirm(
          '当前自由选组或学生选角色仍处于开放状态。启用“按小组全员达标”将自动关闭自由选组与选角色（老师仍可手动调组）并立即开始按组判定，确定继续？',
          '自动关闭自由选组',
          { type: 'info', confirmButtonText: '关闭选组并启用', cancelButtonText: '取消' }
        )
        closeGroupJoin = true
      }
    } catch (err) {
      if (err === 'cancel' || err === 'close') return
    }
  }
  saving.value = true
  try {
    await api.put(`/teacher/quiz/lessons/${lessonId}/net-gate`, {
      pageId: form.pageId ?? null,
      passScore: form.pageId != null ? form.passScore : null,
      maxTries: form.maxTries,
      enabled: true,
      pageIds: [...form.pageIds, ...form.sheetIds],
      homeworkPass: form.homeworkPass,
      requireGroup: form.requireGroup,
      groupPrograms: form.requireGroup && form.groupPrograms,
      closeGroupJoin,
      closedMode: form.closedMode
    })
    initialized = false
    await load()
    ruleExpanded.value = false
    ElMessage.success(rule.value?.groupLockPending ? '已保存，关闭自由选组后将开始按组放行' : '成绩开网规则已生效')
  } catch (err) {
    ElMessage.error(errMsg(err))
  } finally {
    saving.value = false
  }
}

async function closeGroupJoin() {
  locking.value = true
  try {
    await api.put(`/teacher/quiz/lessons/${lessonId}/net-gate/group-lock`, { locked: true })
    await load()
    ElMessage.success('已关闭自由选组，开始按小组判定开网')
  } catch (err) {
    ElMessage.error(errMsg(err))
  } finally {
    locking.value = false
  }
}

async function remove() {
  try {
    await ElMessageBox.confirm('取消成绩开网后，将删除本节课规则，并立即把当前电脑室在线学生机统一设为断网。确定？', '取消并全室断网', { type: 'warning', confirmButtonText: '取消并断网' })
    await api.del(`/teacher/quiz/lessons/${lessonId}/net-gate`)
    rule.value = null
    students.value = []
    ruleExpanded.value = false
    initialized = false
    await load()
    ElMessage.success('已取消成绩开网，当前电脑室已设为断网')
  } catch (err) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error(errMsg(err))
  }
}

async function grant(row: any) {
  try {
    students.value = await api.post(`/teacher/quiz/lessons/${lessonId}/net-gate/students/${row.studentId}/tries`, { n: 1 })
    ElMessage.success(`${row.name} 加了 1 次机会`)
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

async function setOverride(row: any, mode: 'OPEN' | 'CUT' | null) {
  try {
    students.value = await api.put(`/teacher/quiz/lessons/${lessonId}/net-gate/students/${row.studentId}/override`, { mode })
    ElMessage.success(mode === 'OPEN' ? `已手动放行 ${row.name}` : mode === 'CUT' ? `已手动断网 ${row.name}` : `${row.name} 已恢复按成绩判定`)
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

useLessonSync(lessonId, {
  tabName: 'netgate',
  events: ['NET_GATE_CHANGED', 'GROUPS_CHANGED', 'ATTENDANCE_CHANGED', 'NETWORK_CHANGED', 'LESSON_CHANGED'],
  load
})

let netPoll: number | undefined
onMounted(async () => {
  papers.value = await api.get('/teacher/quiz/papers').catch(() => [])
  await load()
  // 仅在“成绩开网”标签激活且页面可见时，低频刷新硬件网络控制器实测状态
  netPoll = window.setInterval(() => {
    if (!rule.value || !active.value) return
    if (document.visibilityState === 'hidden') return
    if (activeTab && activeTab.value !== 'netgate') return
    load()
  }, 10000)
})
onBeforeUnmount(() => window.clearInterval(netPoll))
</script>

<style scoped>
.gate { display: flex; flex-direction: column; gap: 12px; }
.rule-box { border: 1.5px solid var(--hb-line); border-radius: 10px; padding: 14px; background: var(--el-fill-color-lighter); display: flex; flex-direction: column; gap: 12px; }
.rule-box-head { display: flex; align-items: center; justify-content: space-between; }
.rule-section { display: flex; flex-direction: column; gap: 8px; }
.sec-title { font-size: 13px; font-weight: 700; color: var(--hb-ink); }
.sec-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr)); gap: 10px 14px; }
.field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.field label { font-size: 13px; font-weight: 600; color: var(--el-text-color-regular); }
.w-full { width: 100%; }
.sec-row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px; }
.opt-group { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.opt-lbl { font-size: 13px; font-weight: 600; color: var(--el-text-color-regular); white-space: nowrap; }
.rule-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding-top: 6px; border-top: 1px dashed var(--hb-line); }
.rule-actions :deep(.el-button) { margin-left: 0; }
.unit { color: var(--el-text-color-secondary); font-weight: normal; font-size: 13px; }
.group-pending-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 14px; border-radius: 10px; background: var(--el-color-warning-light-9); border: 1.5px solid var(--el-color-warning-light-5); }
.filter-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.kw-input { width: min(100%, 220px); }
.st-select { width: min(100%, 190px); }
.tbl { margin-top: 2px; }
.ml { margin-left: 4px; }
.row-ops { display: flex; flex-wrap: nowrap; align-items: center; gap: 8px; }
.row-ops :deep(.el-button) { margin-left: 0; }
.ok { color: var(--el-color-success-dark-2); font-weight: 600; }
.off { color: var(--el-color-danger); font-weight: 600; }
.muted { color: var(--el-text-color-placeholder); }
.net-chip { font-weight: 700; font-size: 13px; white-space: nowrap; }
.net-chip.on { color: var(--el-color-success-dark-2); }
.net-chip.whitelist { color: var(--el-color-warning-dark-2); }
.net-chip.off { color: var(--el-color-danger); }
.net-chip.unk { color: var(--el-text-color-placeholder); font-weight: normal; }

.m-rule-bar { display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: 10px; border: 1.5px solid var(--el-color-primary-light-5); background: var(--el-color-primary-light-9); }
.m-rule-title { font-weight: 700; color: var(--hb-ink-deep); }
.m-rule-desc { font-size: 13px; color: var(--el-text-color-regular); margin-top: 2px; }
.m-rule-ops { display: flex; gap: 8px; }
.m-rule-ops :deep(.el-button) { flex: 1; margin-left: 0; }
.m-stu { border-left: 5px solid var(--hb-line); }
.m-stu.net-on { border-left-color: var(--el-color-success); }
.m-stu.net-whitelist { border-left-color: var(--el-color-warning); }
.m-stu.net-off { border-left-color: var(--el-color-danger); }
.m-no { font-weight: normal; font-size: 13px; color: var(--el-text-color-secondary); margin-left: 4px; }
.m-grp { font-weight: 600; font-size: 13px; color: var(--el-color-primary); margin-left: 6px; }

.gate.mobile .kw-input, .gate.mobile .st-select { width: 100%; }
.gate.mobile .rule-actions :deep(.el-button) { flex: 1 1 auto; }
</style>
