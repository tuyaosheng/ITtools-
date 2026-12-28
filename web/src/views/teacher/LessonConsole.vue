<template>
  <div v-if="lesson" class="console">
    <el-card shadow="never" class="head">
      <div class="head-row">
        <div>
          <div class="title">《{{ lesson.courseName }}》 <el-tag :type="active ? 'success' : 'info'" size="small">{{ active ? '上课中' : '已下课' }}</el-tag></div>
          <div class="meta">
            {{ lesson.className }} · {{ fmtTime(lesson.startedAt) }}{{ lesson.endedAt ? ' ~ ' + fmtTime(lesson.endedAt) : '' }}
            · 分组模型：{{ lesson.groupModelName || '不分组' }}
          </div>
          <div v-if="active" class="feat">
            学生功能：
            <span v-for="f in features" :key="f.key" class="feat-item">
              {{ f.label }}
              <el-switch :model-value="featureOn(f.key)" size="small" inline-prompt active-text="开" inactive-text="关"
                @change="(v: any) => setFeature(f.key, !!v)" />
            </span>
            <span class="feat-item">
              图形化编程
              <el-select :model-value="lesson.mpRunMode || 'DEFAULT'" size="small" class="w150" @change="setMpRunMode">
                <el-option label="跟系统设置" value="DEFAULT" />
                <el-option label="使用实物（按实验主板）" value="HARDWARE" />
                <el-option label="没有实物（模拟运行）" value="SIM" />
              </el-select>
              <Hint>学生打开每个实验时会采用这节课的默认运行方式。用实物时，编辑器按实验主板运行程序。需要虚拟设备时可在编辑器里切到模拟运行。</Hint>
            </span>
            <span class="feat-item">
              字典手填内容
              <el-checkbox :model-value="lesson.mpDictionaryKeysText" :disabled="savingDictionaryInput"
                @change="(value: unknown) => setDictionaryInput('mpDictionaryKeysText', value === true)">键按字符串</el-checkbox>
              <el-checkbox :model-value="lesson.mpDictionaryValuesText" :disabled="savingDictionaryInput"
                @change="(value: unknown) => setDictionaryInput('mpDictionaryValuesText', value === true)">值按字符串</el-checkbox>
            </span>
          </div>
        </div>
        <div class="stats">
          <div class="stat"><b>{{ present }}</b><span>出席</span></div>
          <div class="stat"><b>{{ notYet }}</b><span>未到</span></div>
          <div class="stat"><b>{{ leave }}</b><span>请假</span></div>
          <el-button v-if="active" type="danger" @click="endLesson">下课</el-button>
          <el-button v-if="!active" type="success" @click="reopenLesson">重新开课</el-button>
          <el-button v-if="!active" @click="router.push('/teacher/lessons')">返回记录</el-button>
        </div>
      </div>
    </el-card>

    <el-card shadow="never">
      <el-tabs v-model="tab">
        <el-tab-pane label="学生与考勤" name="students">
          <div class="tab-ops">
            <el-input v-model="kw" clearable placeholder="搜索姓名 / 学号" aria-label="搜索姓名或学号" class="w180" />
            <el-select v-model="studentFilter" aria-label="筛选学生状态" class="w180">
              <el-option v-for="f in studentFilters" :key="f.key" :value="f.key" :label="`${f.label}（${f.count}）`" />
            </el-select>
          </div>
          <div v-if="!isMobile" class="tab-ops">
            <el-select v-model="groupModelId" clearable placeholder="不分组" size="small" class="w180">
              <el-option v-for="g in groupModels" :key="g.id" :label="g.name" :value="g.id" />
            </el-select>
            <el-button size="small" @click="loadGroups">按机位重新分组</el-button>
            <el-button size="small" @click="refresh">刷新</el-button>
          </div>
          <!-- 手机：卡片列表，便于上课时快速评价 -->
          <div v-if="isMobile" class="m-list">
            <div v-for="row in filteredStudents" :key="row.studentId" class="m-card" :class="'st-' + (row.status || 'NONE')">
              <div class="m-top">
                <UserAvatar :user-id="row.hasAvatar ? row.studentId : undefined" :name="row.name" :size="34" />
                <div class="m-who">
                  <div class="m-name">{{ row.name }} <span class="m-no">{{ row.studentNo }}</span></div>
                  <div class="m-meta">{{ row.pcName || '未上机' }}{{ row.groupNo ? ` · ${row.groupLabel || `第${row.groupNo}组`}` : '' }}</div>
                </div>
                <el-radio-group :model-value="row.status" size="small" @change="(v: any) => patch(row, { status: v })">
                  <el-radio-button value="PRESENT">到</el-radio-button>
                  <el-radio-button value="ABSENT">缺</el-radio-button>
                  <el-radio-button value="LEAVE">假</el-radio-button>
                </el-radio-group>
                <el-dropdown trigger="click" @command="(c: string) => c === 'pwd' ? resetPwd(row) : kickStudent(row)">
                  <el-button text class="m-more">⋯</el-button>
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item command="pwd">重置密码</el-dropdown-item>
                      <el-dropdown-item command="kick">强制下线</el-dropdown-item>
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
              </div>
              <ParticipationActions :student="row" :busy="participationPending.has(row.studentId)"
                @record="kind => recordParticipation(row.studentId, kind)" @undo="recordId => undoParticipation(row.studentId, recordId)" />
              <div class="m-score">
                <el-input-number :model-value="row.score" :min="0" :max="100" :step="5" size="default" class="m-num" placeholder="得分"
                  @change="(v: number) => patch(row, { score: v })" />
                <span v-for="v in quickScores" :key="v" class="m-q" :class="{ on: row.score === v }" @click="patch(row, { score: v })">{{ v }}</span>
              </div>
              <el-input :model-value="row.comment" placeholder="评语（回车保存）"
                @focus="markEditing(row.studentId, 'comment', true)"
                @blur="markEditing(row.studentId, 'comment', false)"
                @change="(v: string) => patch(row, { comment: v })">
                <template #append>
                  <el-dropdown trigger="click" @command="(c: string) => patch(row, { comment: row.comment ? row.comment + '，' + c : c })">
                    <span class="m-quick">常用</span>
                    <template #dropdown>
                      <el-dropdown-menu>
                        <el-dropdown-item v-for="c in quickComments" :key="c" :command="c">{{ c }}</el-dropdown-item>
                      </el-dropdown-menu>
                    </template>
                  </el-dropdown>
                </template>
              </el-input>
            </div>
            <el-empty v-if="!filteredStudents.length" description="没有符合的学生" :image-size="60" />
          </div>
          <el-table v-else :data="filteredStudents" size="small" stripe empty-text="没有符合的学生">
            <el-table-column prop="studentNo" label="班内学号" width="104" />
            <el-table-column prop="name" label="姓名" min-width="96" />
            <el-table-column label="考勤" width="136">
              <template #default="{ row }: { row: any }">
                <el-select :model-value="row.status" size="small" placeholder="未进课" @change="(v: string) => patch(row, { status: v })">
                  <el-option label="出席" value="PRESENT" />
                  <el-option label="缺席" value="ABSENT" />
                  <el-option label="请假" value="LEAVE" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column prop="pcName" label="机位" width="100" />
            <el-table-column label="进课时间" width="150">
              <template #default="{ row }: { row: any }">{{ fmtTime(row.joinedAt) }}</template>
            </el-table-column>
            <el-table-column label="小组" width="136">
              <template #default="{ row }: { row: any }">
                <el-input-number :model-value="row.groupNo" :min="0" :max="50" size="small" controls-position="right"
                  class="w90" @focus="markEditing(row.studentId, 'groupNo', true)" @blur="markEditing(row.studentId, 'groupNo', false)"
                  @change="(v: number) => patch(row, { groupNo: v })" />
                <div v-if="row.groupLabel && row.groupLabel !== `第${row.groupNo}组`" class="muted">{{ row.groupLabel }}</div>
              </template>
            </el-table-column>
            <el-table-column label="课堂参与" width="210">
              <template #default="{ row }: { row: any }">
                <ParticipationActions :student="row" :busy="participationPending.has(row.studentId)"
                  @record="kind => recordParticipation(row.studentId, kind)" @undo="recordId => undoParticipation(row.studentId, recordId)" />
              </template>
            </el-table-column>
            <el-table-column label="课堂得分" width="128">
              <template #default="{ row }: { row: any }">
                <el-input-number :model-value="row.score" :min="0" :max="100" size="small" controls-position="right"
                  class="w90" @focus="markEditing(row.studentId, 'score', true)" @blur="markEditing(row.studentId, 'score', false)"
                  @change="(v: number) => patch(row, { score: v })" />
              </template>
            </el-table-column>
            <el-table-column label="评语" min-width="180">
              <template #default="{ row }: { row: any }">
                <el-input :model-value="row.comment" size="small" placeholder="课堂评语"
                  @focus="markEditing(row.studentId, 'comment', true)" @blur="markEditing(row.studentId, 'comment', false)"
                  @change="(v: string) => patch(row, { comment: v })" />
              </template>
            </el-table-column>
            <el-table-column label="账号" width="168">
              <template #default="{ row }: { row: any }">
                <el-button link type="primary" size="small" @click="resetPwd(row)">重置密码</el-button>
                <el-button link type="warning" size="small" @click="kickStudent(row)">强制下线</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="座位图" name="seats">
          <el-empty v-if="!seatMap?.room" description="该班级还没有配置机房" />
          <template v-else>
            <!-- 平时只看；“管理”才能点选座位，底部批量暂停 / 恢复网络 -->
            <div class="seatbar">
              <template v-if="!managing">
                <span class="chip">{{ seatMap.room.name }}</span>
                <span class="chip ok">{{ seatOnline }} / {{ seatList.length }} 台已签到</span>
                <span v-if="net.enabled" class="chip" :class="net.reachable ? 'ok' : 'bad'">
                  {{ net.reachable ? `网络控制器已连接 · ${seatPowered} 台开机` : '连不上网络控制器' }}
                </span>
                <span v-if="net.netGateActive" class="chip gate-on">成绩开网生效中</span>
                <el-button v-if="net.enabled && active" size="small" type="primary" @click="setManaging(true)">管理</el-button>
              </template>
              <template v-else>
                <el-button size="small" @click="selectSeats(() => true)">全选</el-button>
                <el-button size="small" @click="selectSeats(s => !!studentAt(s.pcName))">已签到</el-button>
                <el-button size="small" @click="selectSeats(s => !studentAt(s.pcName))">未签到</el-button>
                <el-button size="small" @click="selectSeats(s => netOf(s) === 'off')">已断网</el-button>
                <el-button size="small" @click="selected = new Set()">清空</el-button>
                <span class="muted">点座位选中，可多选</span>
              </template>
              <span class="grow" />
              <el-button v-if="net.enabled" link type="primary" size="small" @click="loadNet">刷新网络状态</el-button>
            </div>

            <div class="podium">讲 台</div>
            <div class="seatgrid" :class="{ managing }"
              :style="{ gridTemplateColumns: `repeat(${seatMap.room.cols}, minmax(96px, 1fr))` }">
              <template v-for="r in seatMap.room.rows" :key="'r' + r">
                <template v-for="c in seatMap.room.cols" :key="`${r}-${c}`">
                  <div v-if="seatAt(r, c)" class="seat" :class="seatClass(seatAt(r, c))"
                    :title="`${seatAt(r, c).pcName}  IP ${seatAt(r, c).ipAddress}`"
                    @click="toggleSel(seatAt(r, c))">
                    <div class="no">
                      <span>{{ studentAt(seatAt(r, c).pcName)?.studentNo ?? '' }}</span>
                      <span>{{ ipTail(seatAt(r, c)) }}</span>
                    </div>
                    <template v-if="studentAt(seatAt(r, c).pcName)">
                      <div class="who">
                        <UserAvatar :user-id="studentAt(seatAt(r, c).pcName).hasAvatar ? studentAt(seatAt(r, c).pcName).studentId : undefined"
                          :name="studentAt(seatAt(r, c).pcName).name" :size="26" />
                        <span class="nm">{{ studentAt(seatAt(r, c).pcName).name }}</span>
                        <span class="star" :class="{ on: studentAt(seatAt(r, c).pcName).attention }" title="关注（点击切换）"
                          @click.stop="toggleAttention(studentAt(seatAt(r, c).pcName))">★</span>
                      </div>
                      <div class="sub">
                        <span>{{ seatAt(r, c).pcName }}</span>
                        <span v-if="studentAt(seatAt(r, c).pcName).groupNo" class="grp">{{ studentAt(seatAt(r, c).pcName).groupLabel || `第${studentAt(seatAt(r, c).pcName).groupNo}组` }}</span>
                      </div>
                      <div class="flags">
                        <template v-if="flagOf(studentAt(seatAt(r, c).pcName))">
                          <span v-if="flagOf(studentAt(seatAt(r, c).pcName)).top10" class="fl top">前10</span>
                          <span v-if="flagOf(studentAt(seatAt(r, c).pcName)).essence > 0" class="fl ess">精品</span>
                          <span v-if="flagOf(studentAt(seatAt(r, c).pcName)).ungraded > 0" class="fl todo">待阅</span>
                          <span v-else-if="flagOf(studentAt(seatAt(r, c).pcName)).works > 0" class="fl read">已阅</span>
                        </template>
                        <span class="grow" />
                        <span v-if="net.enabled" class="net" :class="netOf(seatAt(r, c))">{{ netText(seatAt(r, c)) }}</span>
                      </div>
                    </template>
                    <template v-else>
                      <div class="nm idle-nm">{{ seatAt(r, c).pcName }}</div>
                      <div class="sub">未签到</div>
                      <div v-if="net.enabled" class="flags"><span class="grow" /><span class="net" :class="netOf(seatAt(r, c))">{{ netText(seatAt(r, c)) }}</span></div>
                    </template>
                  </div>
                  <div v-else class="seat gap" />
                </template>
              </template>
            </div>
            <div class="legend">
              <span class="fl top">前10</span>课堂总分前 10 <span class="fl ess">精品</span>有精华作品
              <span class="fl todo">待阅</span>有作品未批阅 <span class="fl read">已阅</span>已全部批阅 <span class="star on">★</span>关注
              <template v-if="net.enabled">· 🌐已开 🛡️白名单 ⛔已断 —没下发过</template>
              <Hint>灰色虚线表示该机位没有本节课的签到记录，账号登录情况请查看“登入记录”；点 ★ 切换关注。<template v-if="net.enabled">网络状态实时联动并在座位图打开时定时对账；上课中点“管理”可以批量暂停 / 恢复网络（成绩开网生效时也可批量恢复按成绩判定）。</template></Hint>
            </div>
            <div v-if="seatAbsent.length" class="absent">
              <b>缺席 / 请假（{{ seatAbsent.length }}）：</b>
              <el-tag v-for="a in seatAbsent" :key="a.studentId" size="small" :type="a.status === 'LEAVE' ? 'warning' : 'danger'" class="atag">
                {{ a.name }}{{ a.status === 'LEAVE' ? `（请假${a.leaveReason ? '·' + a.leaveReason : ''}）` : '' }}
              </el-tag>
            </div>

            <div v-if="managing" class="batchbar">
              <b>已选 {{ selected.size }} 台</b>
              <el-button size="small" :disabled="!selected.size" @click="batchNet('cut')">暂停网络</el-button>
              <el-button size="small" type="primary" :disabled="!selected.size" @click="batchNet('open')">恢复网络</el-button>
              <el-button v-if="net.netGateActive" size="small" type="warning" :disabled="!selected.size" @click="batchNet('auto')">恢复按成绩</el-button>
              <span class="grow" />
              <el-button size="small" @click="setManaging(false)">完成</el-button>
            </div>
          </template>
        </el-tab-pane>

        <el-tab-pane label="课堂页面" name="pages">
          <div v-if="isMobile" class="m-pages-bar">
            <el-button type="primary" plain size="small" @click="mobilePagesOpen = !mobilePagesOpen">
              {{ mobilePagesOpen ? '收起环节列表' : `切换环节：${currentPage?.title || '请选择'}` }}（{{ consolePages.length }}）
            </el-button>
          </div>
          <div class="pages-layout">
            <div v-show="!isMobile || mobilePagesOpen || !currentPage" class="page-list">
              <div v-for="(p, i) in consolePages" :key="p.id" class="page-row" :class="{ active: p.id === currentPage?.id }" @click="openPage(p)">
                <span class="seq">{{ i + 1 }}</span>
                <div class="pinfo">
                  <div>{{ p.title }}</div>
                  <div class="muted">{{ pageTypes[p.pageType]?.label }}<span v-if="p.sidebarOnly"> · 仅侧栏</span></div>
                </div>
                <el-switch :model-value="p.open" size="small" inline-prompt active-text="开" inactive-text="关"
                  @click.stop @change="(v: boolean) => togglePage(p, v)" />
              </div>
            </div>
            <div class="page-view">
              <el-empty v-if="!currentPage" description="选择左侧页面" />
              <template v-else>
                <h3>{{ currentPage.title }}</h3>
                <div v-if="demoConfig?.blockEditor" class="demo-bar">
                  <el-radio-group v-model="showDemo" size="small">
                    <el-radio-button :value="false">教师看板</el-radio-button>
                    <el-radio-button :value="true">学生视角演示</el-radio-button>
                  </el-radio-group>
                  <el-button v-if="showDemo" size="small" @click="demoRevision++">重置演示</el-button>
                  <el-button v-if="showDemo" size="small" @click="demoPanel?.requestFullscreen()">全屏</el-button>
                </div>
                <div v-if="showDemo" ref="demoPanel" class="demo-panel">
                  <iframe :key="demoRevision" :src="`/mpblocks/index.html?demoPage=${currentPage.id}&extensions=${encodeURIComponent(lesson.mpExtensions || '')}&dictionaryKeysText=${lesson.mpDictionaryKeysText ? 1 : 0}&dictionaryValuesText=${lesson.mpDictionaryValuesText ? 1 : 0}`"
                    title="学生视角模拟演示" />
                  <aside v-if="demoGuide" class="demo-guide"><strong>{{ demoGuide.title }}</strong><PageContent :page="demoGuide" /></aside>
                </div>
                <template v-else>
                  <PageContent v-if="!isSlides(currentPage)" :page="currentPage" />
                  <component :is="pageTypes[currentPage.pageType]?.teacher" v-if="pageTypes[currentPage.pageType]?.teacher"
                    :key="currentPage.id" :lesson-id="lesson.id" :page="currentPage" :lesson="lesson" />
                </template>
              </template>
              <div v-for="page in slidePages" v-show="currentPage?.id === page.id && !showDemo"
                :key="page.id" class="retained-slides">
                <PageContent :page="page" />
              </div>
            </div>
          </div>
        </el-tab-pane>

        <el-tab-pane v-for="t in consoleTabs" :key="t.name" :label="t.label" :name="t.name" lazy>
          <component v-if="t.name !== 'scores' || tab === 'scores'" :is="t.component" :lesson="lesson" />
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <el-dialog v-model="endDialogVisible" title="确认下课" width="min(94vw, 480px)" append-to-body>
      <div class="end-tip">下课后未进课且未请假的学生将记为缺席。可填写本课小结（可选）：</div>
      <el-input v-model="endSummary" type="textarea" :rows="3" placeholder="本课小结（可选）" />
      <div v-if="net.enabled" class="end-net">
        <el-checkbox v-model="endDisconnectRoom">下课后将当前电脑室在线学生机统一设为断网</el-checkbox>
      </div>
      <template #footer>
        <el-button @click="endDialogVisible = false">取消</el-button>
        <el-button type="danger" :loading="endingLesson" @click="confirmEndLesson">确认下课</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import UserAvatar from '../../components/UserAvatar.vue'
import Hint from '../../components/Hint.vue'
import ParticipationActions from './ParticipationActions.vue'
import { computed, onBeforeUnmount, onMounted, provide, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, ElNotification } from 'element-plus'
import { api, errMsg } from '../../api/client'
import { useLessonChannel } from '../../api/realtime'
import { ACTIVE_CONSOLE_TAB_KEY } from '../../composables/useLessonSync'
import { fmtTime } from '../../utils/format'
import { pageTypes } from '../../modules/pageTypes'
import { closedFeatures, consoleTabs } from '../../modules/consoleTabs'
import PageContent from '../../components/PageContent.vue'
import { useIsMobile } from '../../composables/useIsMobile'

const route = useRoute()
const router = useRouter()
const id = Number(route.params.id)
const lesson = ref<any>(null)
const attendance = ref<any[]>([])
let attendanceRequest = 0
const participationPending = reactive(new Set<number>())
const seatMap = ref<any>(null)
const groupModels = ref<any[]>([])
const groupModelId = ref<number | undefined>()
const tab = ref('students')
provide(ACTIVE_CONSOLE_TAB_KEY, tab)
const currentPage = ref<any>(null)
const mobilePagesOpen = ref(true)
const endDialogVisible = ref(false)
const endSummary = ref('')
const endDisconnectRoom = ref(true)
const endingLesson = ref(false)
const editingFields = new Set<string>()
function markEditing(studentId: number, field: string, editing: boolean) {
  const key = `${studentId}:${field}`
  if (editing) editingFields.add(key)
  else editingFields.delete(key)
}
const consolePages = computed(() => (lesson.value?.pages || []).filter((page: any) => !page.sidebarOnly || page.pageType === 'SURVEY' || page.pageType === 'QUIZ'))
const slidePages = ref<any[]>([])
function isSlides(page: any) {
  return /\.(pptx?|ppsx?)$/i.test(page.fileName || '')
}
watch([currentPage, tab], () => {
  document.querySelectorAll<HTMLVideoElement>('.retained-slides video').forEach(video => video.pause())
})
const demoConfig = ref<any>(null)
const demoGuide = ref<any>(null)
const showDemo = ref(false)
const demoRevision = ref(0)
const demoPanel = ref<HTMLElement>()
let pageRequest = 0
let timer: number | undefined

const isMobile = useIsMobile()
const kw = ref('')
const studentFilter = ref('ALL')
const quickScores = [60, 80, 90, 100]
const quickComments = ['认真专注', '积极发言', '作品有创意', '乐于助人', '进步明显', '需要更专心', '注意课堂纪律']
const studentFilters = computed(() => [
  { key: 'ALL', label: '全部', count: attendance.value.length },
  { key: 'PRESENT', label: '出席', count: present.value },
  { key: 'ABSENT', label: '缺席', count: attendance.value.filter(a => a.status === 'ABSENT').length },
  { key: 'LEAVE', label: '请假', count: leave.value },
  { key: 'NONE', label: '未进课', count: attendance.value.filter(a => !a.status).length },
  { key: 'UNSCORED', label: '未评分', count: attendance.value.filter(a => a.score == null).length },
])
const filteredStudents = computed(() => {
  const k = kw.value.trim()
  return attendance.value.filter(a => {
    if (k && !(String(a.name || '').includes(k) || String(a.studentNo || '').includes(k))) return false
    if (studentFilter.value === 'ALL') return true
    if (studentFilter.value === 'UNSCORED') return a.score == null
    return (a.status || 'NONE') === studentFilter.value
  })
})

const active = computed(() => lesson.value?.status === 'ACTIVE')
const present = computed(() => attendance.value.filter(a => a.status === 'PRESENT').length)
const leave = computed(() => attendance.value.filter(a => a.status === 'LEAVE').length)
const notYet = computed(() => attendance.value.filter(a => !a.status || a.status === 'ABSENT').length)

// 本堂课可开关的学生互动功能（对应后端 LessonService.FEATURES）
const features = [{ key: 'HELP', label: '举手求助' }, { key: 'FORUM', label: '课堂论坛' }]
const featureOn = (key: string) => !closedFeatures(lesson.value).includes(key)
async function setFeature(key: string, on: boolean) {
  try {
    Object.assign(lesson.value, await api.put(`/teacher/lessons/${id}/features`, { [key]: on }))
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

async function setMpRunMode(mode: string) {
  try {
    Object.assign(lesson.value, await api.put(`/teacher/lessons/${id}/mp-run-mode`, { mode: mode === 'DEFAULT' ? '' : mode }))
    ElMessage.success('已设置，学生重新打开图形化编程后生效')
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

const savingDictionaryInput = ref(false)
async function setDictionaryInput(key: 'mpDictionaryKeysText' | 'mpDictionaryValuesText', value: boolean) {
  savingDictionaryInput.value = true
  try {
    const updated = await api.put(`/teacher/lessons/${id}/mp-dictionary-input`, {
      mpDictionaryKeysText: lesson.value.mpDictionaryKeysText,
      mpDictionaryValuesText: lesson.value.mpDictionaryValuesText,
      [key]: value,
    })
    Object.assign(lesson.value, updated)
    ElMessage.success('已设置，学生重新打开图形化编程后生效')
  } catch (err) {
    ElMessage.error(errMsg(err))
  } finally {
    savingDictionaryInput.value = false
  }
}

async function loadLesson() {
  lesson.value = await api.get(`/teacher/lessons/${id}`)
  groupModelId.value = lesson.value.groupModelId ?? undefined
}

async function refresh() {
  const request = ++attendanceRequest
  const rows: any[] = await api.get(`/teacher/lessons/${id}/attendance`)
  if (request === attendanceRequest) {
    // 保留正在聚焦编辑中的评语/分数/小组号，避免自动同步打断教师输入
    if (editingFields.size > 0 && attendance.value.length > 0) {
      const prevById = new Map(attendance.value.map(a => [a.studentId, a]))
      for (const r of rows) {
        const prev = prevById.get(r.studentId)
        if (!prev) continue
        if (editingFields.has(`${r.studentId}:comment`)) r.comment = prev.comment
        if (editingFields.has(`${r.studentId}:score`)) r.score = prev.score
        if (editingFields.has(`${r.studentId}:groupNo`)) r.groupNo = prev.groupNo
      }
    }
    attendance.value = rows
  }
  if (tab.value === 'seats') await loadSeats()
}

async function updateParticipation(studentId: number, update: (base: string) => Promise<unknown>) {
  if (participationPending.has(studentId)) return
  participationPending.add(studentId)
  try {
    const totals = await update(`/teacher/lessons/${id}/attendance/${studentId}/participation`)
    attendanceRequest++
    const row = attendance.value.find(a => a.studentId === studentId)
    if (row) Object.assign(row, totals)
  } catch (err) {
    try {
      await refresh()
    } catch {
      // A later refresh will retrieve the saved counts when the connection returns.
    }
    ElMessage.error(errMsg(err, '操作结果未确认，请查看刷新后的次数'))
  } finally {
    participationPending.delete(studentId)
  }
}

function recordParticipation(studentId: number, kind: string) {
  // getRandomValues also works on the classroom LAN over HTTP.
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
  const requestId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
  return updateParticipation(studentId, base => api.put(`${base}/${requestId}`, { kind }))
}

function undoParticipation(studentId: number, recordId: number) {
  return updateParticipation(studentId, base => api.del(`${base}/${recordId}`))
}

async function loadSeats() {
  const [m, f] = await Promise.all([api.get(`/teacher/lessons/${id}/seat-map`), api.get(`/teacher/lessons/${id}/seat-flags`).catch(() => [])])
  seatMap.value = m
  seatFlags.value = Object.fromEntries((f as any[]).map(x => [x.studentId, x]))
}

const seatFlags = ref<Record<number, any>>({})
const flagOf = (a: any) => seatFlags.value[a.studentId]
const seatAbsent = computed(() => (seatMap.value?.attendance || []).filter((a: any) => a.status !== 'PRESENT'))

async function toggleAttention(a: any) {
  await patch(a, { attention: !a.attention })
}

// 手机上课时也能直接给学生重置密码（原来要切到电脑版“我的班级”）
async function resetPwd(row: any) {
  try {
    const { value } = await ElMessageBox.prompt(`为 ${row.name} 设置新密码`, '重置密码',
      { inputValue: '123456', confirmButtonText: '重置', inputValidator: (v: string) => !!v?.trim() || '密码不能为空' })
    await api.post(`/teacher/students/${row.studentId}/reset-password`, { password: value })
    ElMessage.success('密码已重置')
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error(errMsg(err))
  }
}

// 强制下线：学生要换电脑、或账号被别的电脑占住登不上时用
async function kickStudent(row: any) {
  try {
    await ElMessageBox.confirm(`让 ${row.name} 的账号在所有电脑上下线？下线后他可以在任意一台电脑重新登录。`, '强制下线',
      { type: 'warning', confirmButtonText: '下线' })
    const n = await api.post(`/teacher/students/${row.studentId}/kick`, {})
    ElMessage.success(n ? `${row.name} 已下线` : `${row.name} 当前不在线`)
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error(errMsg(err))
  }
}

async function patch(row: any, body: any) {
  try {
    await api.put(`/teacher/lessons/${id}/attendance/${row.studentId}`, body)
    attendanceRequest++
    Object.assign(row, body)
    const mirror = attendance.value.find(a => a.studentId === row.studentId)
    if (mirror && mirror !== row) Object.assign(mirror, body)
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

async function loadGroups() {
  await api.post(`/teacher/lessons/${id}/load-groups`, null, groupModelId.value ? { groupModelId: groupModelId.value } : undefined)
  await refresh()
  await loadLesson()
  ElMessage.success('已按机位重新分组')
}

async function togglePage(p: any, open: boolean) {
  await api.put(`/teacher/lessons/${id}/pages/${p.id}`, { open })
  p.open = open
}

async function openPage(p: any) {
  const request = ++pageRequest
  showDemo.value = false
  demoConfig.value = null
  demoGuide.value = null
  // 走课堂接口：正文里的 {{MQTT项目}}、{{媒体:…}} 等占位符替换成本节课的值，和学生看到的一样
  const page = await api.get(`/teacher/lessons/${id}/pages/${p.id}`)
  if (request !== pageRequest) return
  currentPage.value = page
  if (isMobile.value) mobilePagesOpen.value = false
  if (isSlides(page) && !slidePages.value.some(item => item.id === page.id)) slidePages.value.push(page)
  if (page.pageType !== 'HOMEWORK') return
  const config: any = await api.get(`/teacher/homework/pages/${p.id}/config`)
  if (request !== pageRequest) return
  demoConfig.value = config
  const task = lesson.value.pages.find((item: any) => item.title === config?.taskPageTitle &&
    ['TEXT', 'SURVEY'].includes(item.pageType))
  if (task) {
    const guide = await api.get(`/teacher/lessons/${id}/pages/${task.id}`)
    if (request === pageRequest) demoGuide.value = guide
  }
}

// 重新开课：已下课的课堂还原到上课中（下课时自动记的缺席撤回，成绩开网规则恢复）
async function reopenLesson() {
  try {
    await ElMessageBox.confirm('把这节课还原到“上课中”？页面、分组、学生交的东西和成绩都保留，下课时自动记的缺席会撤回，成绩开网规则会恢复。', '重新开课',
      { type: 'warning', confirmButtonText: '重新开课' })
    await api.post(`/teacher/lessons/${id}/reopen`)
    ElMessage.success('已重新开课')
    await loadLesson()
  } catch (err: any) {
    if (err !== 'cancel' && err !== 'close') ElMessage.error(errMsg(err))
  }
}

function endLesson() {
  endSummary.value = lesson.value?.summary || ''
  endDisconnectRoom.value = true
  endDialogVisible.value = true
}

async function confirmEndLesson() {
  endingLesson.value = true
  try {
    await api.post(`/teacher/lessons/${id}/end`, { summary: endSummary.value, disconnectRoom: endDisconnectRoom.value })
    endDialogVisible.value = false
    ElMessage.success(net.enabled && endDisconnectRoom.value ? '已下课，当前电脑室已设为断网' : '已下课')
    await loadLesson()
    await refresh()
    if (net.enabled) await loadNet()
  } catch (err: any) {
    ElMessage.error(errMsg(err))
  } finally {
    endingLesson.value = false
  }
}

const seatAt = (r: number, c: number) => seatMap.value?.room?.seats.find((s: any) => s.row === r && s.col === c)
const studentAt = (pc: string) => seatMap.value?.attendance.find((a: any) => a.pcName === pc && a.status === 'PRESENT')
const seatList = computed<any[]>(() => seatMap.value?.room?.seats || [])
const seatOnline = computed(() => seatList.value.filter(s => studentAt(s.pcName)).length)
const ipTail = (s: any) => (s?.ipAddress ? '.' + s.ipAddress.split('.').pop() : '')

// ---- 座位图：网络状态 + “管理”多选批量暂停 / 恢复网络 ----
const managing = ref(false)
const selected = ref<Set<string>>(new Set())
const net = reactive<{ enabled: boolean; reachable: boolean; netGateActive?: boolean; status: Record<string, any>; last: Record<string, boolean> }>(
  { enabled: false, reachable: false, netGateActive: false, status: {}, last: {} })
const seatPowered = computed(() => seatList.value.filter(s => net.status[s.ipAddress]?.online).length)
function netOf(s: any): 'on' | 'whitelist' | 'off' | 'unk' {
  // 优先用控制器实测状态（normal = 网络正常，whitelist = 白名单，其余 = 已断开）；电脑不在线时退回本平台最后下发的指令
  const a = net.status[s?.ipAddress]
  if (a?.online && a.netState) return a.netState === 'normal' ? 'on' : a.netState === 'whitelist' ? 'whitelist' : 'off'
  const v = net.last[s?.ipAddress]
  return v === true ? 'on' : v === false ? 'off' : 'unk'
}
const netText = (s: any) => ({ on: '🌐已开', whitelist: '🛡️白名单', off: '⛔已断', unk: '—' }[netOf(s)])
const seatClass = (s: any) => ({
  idle: !studentAt(s.pcName),
  on: !!studentAt(s.pcName),
  cut: netOf(s) === 'off',
  sel: selected.value.has(s.ipAddress),
})

function setManaging(v: boolean) {
  managing.value = v
  selected.value = new Set()
}

function toggleSel(s: any) {
  if (!managing.value || !s?.ipAddress) return
  const n = new Set(selected.value)
  if (n.has(s.ipAddress)) n.delete(s.ipAddress)
  else n.add(s.ipAddress)
  selected.value = n
}

function selectSeats(fn: (s: any) => boolean) {
  selected.value = new Set(seatList.value.filter(fn).map(s => s.ipAddress))
}

async function loadNet() {
  try {
    Object.assign(net, await api.get(`/teacher/lessons/${id}/network/status`))
  } catch {
    net.enabled = false
  }
}

async function batchNet(action: 'open' | 'cut' | 'auto') {
  const list = seatList.value.filter(s => selected.value.has(s.ipAddress))
  const label = action === 'open' ? '恢复网络' : action === 'cut' ? '暂停网络' : '恢复按成绩开网'
  const names = list.map(s => studentAt(s.pcName)?.name || s.pcName)
  try {
    await ElMessageBox.confirm(`对选中的 ${list.length} 台执行「${label}」？` + (list.length <= 8 ? `\n${names.join('、')}` : ''), label, { type: 'warning' })
  } catch {
    return
  }
  try {
    const r: any = await api.post(`/teacher/lessons/${id}/network/batch`, { action, ips: list.map(s => s.ipAddress) })
    if (r.failed?.length) ElMessage.warning(`已完成 ${r.count} 台，失败 ${r.failed.length} 台：${r.failed.join('、')}`)
    else ElMessage.success(`已完成 ${r.count} 台`)
    await loadNet()
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

let lessonSyncTimer: number | undefined
let attSyncTimer: number | undefined
let seatSyncTimer: number | undefined
const scheduleLessonSync = () => {
  window.clearTimeout(lessonSyncTimer)
  lessonSyncTimer = window.setTimeout(() => { void loadLesson() }, 300)
}
const scheduleAttSync = () => {
  window.clearTimeout(attSyncTimer)
  attSyncTimer = window.setTimeout(() => { void refresh() }, 350)
}
const scheduleSeatSync = () => {
  if (tab.value !== 'seats') return
  window.clearTimeout(seatSyncTimer)
  seatSyncTimer = window.setTimeout(() => { void loadSeats(); if (net.enabled) void loadNet() }, 350)
}

// 手机 + 电脑双端同登实时同步：无论是否已点开子标签页，始终订阅本堂课共享 WebSocket
useLessonChannel(
  id,
  true,
  (e) => {
    if (e.type === 'LESSON_CHANGED' || e.type === 'PAGES_CHANGED') {
      scheduleLessonSync()
      if (e.type === 'LESSON_CHANGED') scheduleAttSync()
    } else if (e.type === 'ATTENDANCE_CHANGED' || e.type === 'GROUPS_CHANGED') {
      scheduleAttSync()
      scheduleSeatSync()
    } else if (e.type === 'HOMEWORK_CHANGED' || e.type === 'NETWORK_CHANGED' || e.type === 'NET_GATE_CHANGED') {
      scheduleSeatSync()
    } else if (e.type === 'HELP' && tab.value !== 'interact') {
      ElNotification({
        title: '有学生举手求助',
        message: `${e.data?.studentName || '学生'}（${e.data?.pcName || '未知机位'}）：${e.data?.message || '举手求助'}`,
        type: 'warning',
        duration: 6000
      })
    }
  },
  () => {
    scheduleLessonSync()
    scheduleAttSync()
    scheduleSeatSync()
  }
)

watch(tab, (name) => {
  if (name === 'seats') {
    void loadSeats()
    if (net.enabled) void loadNet()
  } else if (name === 'students') {
    void refresh()
  }
})

onMounted(async () => {
  await loadLesson()
  groupModels.value = await api.get('/teacher/lab/group-models')
  await loadSeats()
  await refresh()
  await loadNet()
  // 仅当座位图标签激活且页面可见时，低频刷新硬件网络控制器实测状态（其余数据全部由 WebSocket 驱动）
  timer = window.setInterval(() => {
    if (!active.value || document.visibilityState === 'hidden') return
    if (net.enabled && tab.value === 'seats') void loadNet()
  }, 10000)
})
onBeforeUnmount(() => {
  window.clearInterval(timer)
  window.clearTimeout(lessonSyncTimer)
  window.clearTimeout(attSyncTimer)
  window.clearTimeout(seatSyncTimer)
})
</script>

<style scoped>
.demo-bar { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
.demo-bar :deep(.el-button) { margin-left: 0; }
.demo-panel {
  display: flex; height: 76vh; min-height: 460px; background: var(--el-bg-color);
  border: 1px solid var(--el-border-color); overflow: hidden;
}
.demo-panel:fullscreen { height: 100%; border: 0; }
.demo-panel iframe { flex: 1; min-width: 0; border: 0; }
.demo-guide {
  width: min(34%, 360px); padding: 12px; overflow: auto; border-left: 1px solid var(--el-border-color);
}
.m-list { display: flex; flex-direction: column; gap: 10px; }
.m-card { display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; border-radius: 12px; background: var(--hb-paper);
  border: 1.5px solid var(--hb-line); border-left: 5px solid var(--el-border-color); }
.m-card.st-PRESENT { border-left-color: var(--el-color-success); }
.m-card.st-ABSENT { border-left-color: var(--el-color-danger); }
.m-card.st-LEAVE { border-left-color: var(--el-color-warning); }
.m-top { display: flex; align-items: center; gap: 10px; }
.m-who { flex: 1; min-width: 0; }
.m-name { font-weight: 800; font-size: 16px; color: var(--hb-ink-deep); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.m-no { font-weight: normal; font-size: 12px; color: var(--el-text-color-secondary); }
.m-meta { font-size: 12px; color: var(--el-text-color-secondary); }
.m-score { display: flex; align-items: center; gap: 5px; }
.m-lbl { font-size: 12px; color: var(--el-text-color-secondary); }
.m-num { width: 112px; flex: none; }
.m-q { flex: 1; min-width: 0; text-align: center; padding: 5px 0; border-radius: 8px; border: 1px solid var(--el-border-color); font-size: 13px; cursor: pointer; background: var(--hb-paper); }
.m-q.on { background: var(--el-color-primary); border-color: var(--el-color-primary); color: #fff; font-weight: 700; }
.m-quick { cursor: pointer; font-size: 13px; }
@media (max-width: 768px) {
  .head-row { align-items: flex-start; }
  .title { font-size: 16px; }
  .stats { width: 100%; justify-content: space-between; gap: 8px; }
  .feat-item { display: inline-flex; align-items: center; gap: 4px; margin: 4px 10px 0 0; }
  .console :deep(.el-card__body) { padding: 12px; }
  .seatgrid { padding: 8px; }
}
.console { display: flex; flex-direction: column; gap: 16px; }
.head-row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
.title { font-size: 18px; font-weight: 600; }
.meta { color: var(--el-text-color-secondary); font-size: 13px; margin-top: 6px; }
.stats { display: flex; align-items: center; gap: 18px; }
.stat { display: flex; flex-direction: column; align-items: center; }
.stat b { font-size: 22px; color: var(--el-color-primary); }
.stat span { font-size: 12px; color: var(--el-text-color-secondary); }
.tab-ops { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 10px; }
.w180 { width: 180px; }
.w90 { width: 90px; }
.muted { color: var(--el-text-color-placeholder); font-size: 12px; }
.pages-layout { display: grid; grid-template-columns: 280px 1fr; gap: 16px; }
.page-row { display: flex; align-items: center; gap: 10px; padding: 8px; border-radius: 8px; cursor: pointer; }
.page-row:hover { background: var(--el-fill-color-light); }
.page-row.active { background: var(--el-color-primary-light-9); }
.seq { width: 22px; height: 22px; border-radius: 50%; background: var(--el-fill-color); display: flex; align-items: center; justify-content: center; font-size: 12px; }
.pinfo { flex: 1; }
.page-view h3 { margin-top: 0; }
@media (max-width: 1000px) { .pages-layout { grid-template-columns: 1fr; } }
/* 座位图：与管理员端机房座位图（LabRoomView）同一套座位卡 */
.podium { text-align: center; background: var(--el-fill-color); border-radius: 6px; padding: 6px; margin-bottom: 12px; color: var(--el-text-color-regular); letter-spacing: 8px; }
.chip { font-size: 12px; padding: 2px 10px; border-radius: 999px; background: var(--el-fill-color); color: var(--el-text-color-regular); }
.chip.ok { background: var(--el-color-success-light-9); color: var(--el-color-success-dark-2); }
.chip.bad { background: var(--el-color-danger-light-9); color: var(--el-color-danger); }
.chip.gate-on { background: var(--el-color-primary-light-9); color: var(--el-color-primary); font-weight: 700; }
.m-pages-bar { margin-bottom: 10px; }
.end-tip { margin-bottom: 10px; color: var(--el-text-color-regular); }
.end-net { margin-top: 12px; }
.seat .net.whitelist { color: var(--el-color-warning-dark-2); }
.feat { margin-top: 6px; font-size: 13px; color: var(--el-text-color-secondary); }
.feat-item { margin-right: 14px; }
.w150 { width: 170px; }
.seatbar { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 12px; }
.seatbar .el-button + .el-button { margin-left: 0; }
.grow { flex: 1; }
.seatgrid { display: grid; gap: 8px; padding: 14px; overflow-x: auto; background: var(--el-fill-color-lighter);
  border: 1.5px dashed var(--hb-line); border-radius: 10px; }
.seat { position: relative; min-height: 84px; padding: 5px 7px; border: 2px solid var(--el-border-color); border-radius: 10px;
  background: var(--hb-paper); font-size: 12px; user-select: none; overflow: hidden; transition: border-color .15s, box-shadow .15s; }
.seat.gap { visibility: hidden; }
.seatgrid.managing .seat:not(.gap) { cursor: pointer; }
.seatgrid.managing .seat:not(.gap):hover { border-color: var(--el-border-color-darker); }
.seat .no { display: flex; justify-content: space-between; font-family: Consolas, monospace; font-size: 11px; color: var(--el-text-color-secondary); }
.seat .who { display: flex; align-items: center; gap: 5px; margin: 3px 0 1px; min-width: 0; }
.seat .nm { flex: 1; min-width: 0; font-size: 15px; font-weight: 800; color: var(--hb-ink-deep); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.seat .idle-nm { display: block; margin: 4px 0 1px; font-size: 14px; color: var(--el-text-color-placeholder); }
.seat .sub { display: flex; justify-content: space-between; gap: 4px; font-size: 11px; color: var(--el-text-color-secondary); white-space: nowrap; overflow: hidden; }
.seat .grp { color: var(--el-color-primary); font-weight: 700; }
.seat .net { font-weight: 700; font-size: 11px; }
.seat .net.on { color: var(--el-color-success-dark-2); }
.seat .net.off { color: var(--el-color-danger); }
.seat .net.unk { color: var(--el-text-color-placeholder); }
.seat.on { border-color: var(--el-color-success-light-5); background: var(--el-color-success-light-9); }
.seat.idle { border-style: dashed; background: var(--el-fill-color-light); color: var(--el-text-color-placeholder); }
.seat.cut { background: var(--el-color-danger-light-9); }
.seat.sel { border-color: var(--el-color-primary); border-style: solid; background: var(--el-color-primary-light-9); box-shadow: 0 0 0 3px var(--el-color-primary-light-5); }
.seat.sel .no::before { content: "✓"; color: var(--el-color-primary); font-weight: 800; }
.flags { display: flex; gap: 3px; align-items: center; margin-top: 3px; flex-wrap: wrap; min-height: 15px; }
.star { cursor: pointer; color: var(--el-text-color-placeholder); font-size: 14px; line-height: 1; }
.star:hover { color: var(--el-color-warning-light-3); }
.star.on { color: var(--el-color-warning); }
.fl { font-size: 10px; padding: 0 4px; border-radius: 3px; line-height: 15px; }
.fl.top { background: var(--el-color-warning-light-9); color: var(--el-color-warning-dark-2); }
.fl.ess { background: var(--el-color-danger-light-9); color: var(--el-color-danger); }
.fl.todo { background: var(--el-color-primary-light-9); color: var(--el-color-primary); }
.fl.read { background: var(--el-color-success-light-9); color: var(--el-color-success-dark-2); }
.legend { margin-top: 8px; font-size: 12px; line-height: 1.8; color: var(--el-text-color-secondary); display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.legend .fl { margin-left: 6px; }
.batchbar { position: sticky; bottom: 12px; z-index: 5; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-top: 14px;
  padding: 10px 16px; border-radius: 12px; background: var(--hb-ink-deep); color: var(--hb-paper); box-shadow: 4px 4px 0 var(--hb-line); }
.batchbar .el-button + .el-button { margin-left: 0; }
.absent { margin-top: 10px; font-size: 13px; }
.atag { margin: 0 4px 4px 0; }
</style>
