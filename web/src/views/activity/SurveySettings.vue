<template>
  <div>
    <el-divider content-position="left">任务单 / 调查题目</el-divider>
    <el-form-item label="题目字号">
      <el-select v-model="questionFontSize" aria-label="题目字号" size="small" class="w130">
        <el-option label="默认" :value="0" />
        <el-option v-for="size in questionFontSizes" :key="size" :label="`${size} px`" :value="size" />
      </el-select>
    </el-form-item>
    <el-alert v-if="hasAnswers" type="info" :closable="false" show-icon class="mb"
      title="已有学生作答，题目只能改文字、参考答案和解析" />
    <div v-for="(it, i) in items" :key="it.id || it.key" class="item">
      <div class="item-head">
        <span class="no">{{ i + 1 }}</span>
        <el-select v-model="it.qtype" size="small" class="w100" :disabled="locked(it)" @change="onTypeChange(it)">
          <el-option v-for="(l, k) in typeLabel" :key="k" :label="l" :value="k" />
        </el-select>
        <el-input v-model="it.stem" size="small" placeholder="题目内容" maxlength="500" class="stem" />
        <el-button-group size="small">
          <el-button :disabled="i === 0" @click="move(i, -1)">↑</el-button>
          <el-button :disabled="i === items.length - 1" @click="move(i, 1)">↓</el-button>
          <el-button type="danger" :disabled="locked(it)" @click="items.splice(i, 1)">删除</el-button>
        </el-button-group>
      </div>
      <el-checkbox v-if="it.qtype === 'FILL'" v-model="it.numeric" class="numeric">只能填数字</el-checkbox>
      <div v-if="it.qtype === 'MATCH'" class="opts">
        <div v-for="(_, j) in it.options" :key="j" class="opt">
          <span class="letter">{{ letter(j) }}</span>
          <el-input v-model="it.options[j]" size="small" maxlength="100" placeholder="可拖拽的卡片" />
          <el-input v-model="it.slots[j]" size="small" maxlength="100" placeholder="按顺序显示的配对位置" />
          <el-button size="small" link type="danger" :disabled="locked(it) || it.options.length <= 2" @click="resizeMatch(it, j)">×</el-button>
        </div>
        <el-button size="small" link type="primary" :disabled="locked(it) || it.options.length >= 8" @click="resizeMatch(it)">+ 添加一张卡和一个位置</el-button>
      </div>
      <div v-if="it.qtype === 'SINGLE' || it.qtype === 'MULTI'" class="opts">
        <div v-for="(o, j) in it.options" :key="j" class="opt">
          <span class="letter">{{ String.fromCharCode(65 + j) }}.</span>
          <el-input v-model="it.options[j]" size="small" maxlength="100" />
          <el-button size="small" link type="danger" :disabled="locked(it) || it.options.length <= 2" @click="it.options.splice(j, 1)">×</el-button>
        </div>
        <el-button size="small" link type="primary" :disabled="locked(it) || it.options.length >= 8" @click="it.options.push('')">+ 添加选项</el-button>
      </div>
      <div class="grade-row">
        <span class="grade-label">参考答案（可选）：</span>
        <el-radio-group v-if="it.qtype === 'JUDGE'" v-model="it.answer" size="small">
          <el-radio-button value="">不判对错</el-radio-button>
          <el-radio-button value="T">对 / 是</el-radio-button>
          <el-radio-button value="F">错 / 否</el-radio-button>
        </el-radio-group>
        <el-select v-else-if="it.qtype === 'SINGLE'" v-model="it.answer" size="small" clearable placeholder="不判对错" class="w130">
          <el-option v-for="(_, j) in it.options" :key="j" :label="letter(j)" :value="letter(j)" />
        </el-select>
        <el-checkbox-group v-else-if="it.qtype === 'MULTI'" v-model="it.answerList" size="small">
          <el-checkbox v-for="(_, j) in it.options" :key="j" :value="letter(j)">{{ letter(j) }}</el-checkbox>
        </el-checkbox-group>
        <el-input v-else-if="it.qtype === 'MATCH'" v-model="it.answer" size="small" maxlength="8" class="ans-input"
          placeholder="按位置顺序填卡片字母，如 BCA" />
        <el-input v-else v-model="it.answer" size="small" clearable maxlength="300" class="ans-input"
          placeholder="留空不判对错；多个可接受答案用 | 隔开" />
        <el-input v-model="it.analysis" size="small" clearable maxlength="500" class="ana-input"
          placeholder="解析/提示（可选，提交后展示）" />
      </div>
    </div>
    <el-form-item>
      <el-dropdown @command="add">
        <el-button size="small">+ 添加题目</el-button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item v-for="(l, k) in typeLabel" :key="k" :command="k">{{ l }}</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </el-form-item>
    <el-form-item v-if="nameMode === 'NONE'" label="学生查看弹幕">
      <el-switch v-model="studentWall" />
      <span class="muted ml">本班学生可匿名查看，教师撤下的内容会隐藏</span>
    </el-form-item>
    <el-form-item v-if="nameMode === 'NONE' && studentWall" label="展示方式">
      <el-radio-group v-model="wallRank">
        <el-radio :value="false">滚动弹幕</el-radio>
        <el-radio :value="true">论证墙 · 点赞排行榜</el-radio>
      </el-radio-group>
    </el-form-item>
    <el-form-item v-if="nameMode === 'NONE' && studentWall && wallRank" label="每人最多投几票">
      <el-input-number v-model="wallMaxVotes" :min="0" :max="20" size="small" />
      <span class="muted ml">0 表示不限制总票数；设为 3 表示每人最多投 3 票，可取消重投</span>
    </el-form-item>
    <el-divider content-position="left">页内 AI 对话助手（可选）</el-divider>
    <el-form-item label="开启页内 AI 对话">
      <el-switch v-model="aiChatEnabled" />
      <span class="muted ml">开启后学生可在当前页面直接和 AI 多轮对话梳理思路，再填写并提交</span>
    </el-form-item>
    <template v-if="aiChatEnabled">
      <el-form-item label="助手标题">
        <el-input v-model="aiChatTitle" size="small" maxlength="60" placeholder="如：AI 思路助手" class="ans-input" />
      </el-form-item>
      <el-form-item label="学生引导语">
        <el-input v-model="aiChatIntro" size="small" maxlength="300" placeholder="显示在对话框顶部的简短说明" />
      </el-form-item>
      <el-form-item label="每人最多对话轮次">
        <el-input-number v-model="aiChatMaxTurns" :min="1" :max="12" size="small" />
        <span class="muted ml">建议 5 轮，防止刷接口</span>
      </el-form-item>
      <el-form-item label="快捷提问按钮">
        <el-input v-model="aiChatQuickPromptsText" type="textarea" :rows="3"
          placeholder="每行一条，最多 6 条（以中文冒号「：」结尾时点按钮只填入输入框让学生补充）" />
      </el-form-item>
      <el-form-item label="AI 引导规则">
        <el-input v-model="aiChatSystemPrompt" type="textarea" :rows="3" maxlength="2000" show-word-limit
          placeholder="写清本页讨论背景、引导角度及要求（例如：只启发正反理由，不直接替学生写完整结论）" />
      </el-form-item>
    </template>
    <el-divider content-position="left">页内嵌入外部网页（可选）</el-divider>
    <el-form-item label="嵌入网页地址">
      <el-input v-model="embedUrl" size="small" maxlength="1000" clearable
        placeholder="https://...（例如允许 iframe 嵌入的校内或第三方 AI 对话网页）" />
      <span class="muted">若目标网站自身禁止被框架嵌入，学生仍可点右上角「在新窗口打开」。</span>
    </el-form-item>
    <el-form-item v-if="embedUrl.trim()" label="嵌入窗口标题">
      <el-input v-model="embedTitle" size="small" maxlength="60" placeholder="如：AI 提问网页" class="ans-input" />
    </el-form-item>
    <el-form-item v-if="aiChatEnabled && embedUrl.trim()" label="默认显示">
      <el-radio-group v-model="defaultHelper">
        <el-radio value="ai">平台 AI 助手</el-radio>
        <el-radio value="embed">外部网页</el-radio>
      </el-radio-group>
      <span class="muted ml">同时开启两项时，学生进入页面默认优先打开哪一个（仍可自行切换）</span>
    </el-form-item>
    <el-form-item label="显示名字">
      <el-radio-group v-model="nameMode">
        <el-radio value="NONE">不显示</el-radio>
        <el-radio value="TEACHER">仅教师端显示</el-radio>
        <el-radio value="ALL">全部显示</el-radio>
      </el-radio-group>
      <Hint>只针对填空题汇总与弹幕：学生填写的每条回答旁是否显示作答者姓名。教师端“学生作答明细”始终可按学生查看对错与提交情况。</Hint>
    </el-form-item>
    <el-form-item label="学生看结果">
      <el-switch v-model="showResult" />
      <span class="muted ml">开启后学生提交完可看全班统计分布</span>
    </el-form-item>
    <el-form-item label="显示正确答案">
      <el-switch v-model="showAnswer" />
      <span class="muted ml">对设置了参考答案的题目：开启则交后同时给出正确答案；关闭则只提示对/错，让学生自己修改订正</span>
    </el-form-item>
    <el-form-item label="仅侧栏显示">
      <el-switch v-model="sidebarOnly" />
      <span class="muted ml">挂在互动网页或模拟实验右侧时开启，学生左侧“学习环节”不再单独重复显示这一页</span>
    </el-form-item>
    <el-form-item>
      <el-button size="small" type="primary" @click="save">保存任务单题目</el-button>
    </el-form-item>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { api, errMsg } from '../../api/client'

const props = defineProps<{ page: any }>()
const typeLabel: Record<string, string> = { JUDGE: '判断题', SINGLE: '单选题', MULTI: '多选题', FILL: '填空题', MATCH: '拖拽配对' }
const letter = (j: number) => String.fromCharCode(65 + j)
const items = ref<any[]>([])
const nameMode = ref('NONE')
const showResult = ref(true)
const showAnswer = ref(true)
const studentWall = ref(false)
const wallRank = ref(false)
const wallMaxVotes = ref(0)
const aiChatEnabled = ref(false)
const aiChatTitle = ref('AI 思路助手')
const aiChatIntro = ref('')
const aiChatMaxTurns = ref(5)
const aiChatQuickPromptsText = ref('')
const aiChatSystemPrompt = ref('')
const embedUrl = ref('')
const embedTitle = ref('')
const defaultHelper = ref<'ai' | 'embed'>('ai')
const sidebarOnly = ref(false)
const questionFontSizes = [12, 14, 16, 18, 20, 22, 24, 28, 32, 36]
const questionFontSize = ref(0)
const hasAnswers = ref(false)
const answered = ref<string[]>([])
let seq = 0

const locked = (it: any) => !!it.id && answered.value.includes(it.id)

function toMultiList(ans: any): string[] {
  if (Array.isArray(ans)) return ans.map(String)
  if (typeof ans === 'string') return ans.toUpperCase().replace(/[^A-Z]/g, '').split('')
  return []
}

async function load() {
  const c = await api.get(`/teacher/activity/pages/${props.page.id}/config`)
  items.value = (c.items || []).map((x: any) => ({
    ...x,
    options: x.options ? [...x.options] : [],
    slots: x.slots ? [...x.slots] : [],
    answer: x.answer || '',
    answerList: x.qtype === 'MULTI' ? toMultiList(x.answer) : [],
    analysis: x.analysis || ''
  }))
  nameMode.value = c.nameMode || 'NONE'
  showResult.value = c.showResult !== false
  showAnswer.value = c.showAnswer !== false
  studentWall.value = c.studentWall === true
  wallRank.value = c.wallRank === true
  wallMaxVotes.value = typeof c.wallMaxVotes === 'number' ? c.wallMaxVotes : 0
  const chat = c.aiChat && typeof c.aiChat === 'object' ? c.aiChat : null
  aiChatEnabled.value = !!chat?.enabled
  aiChatTitle.value = chat?.title || 'AI 思路助手'
  aiChatIntro.value = chat?.intro || ''
  aiChatMaxTurns.value = typeof chat?.maxTurns === 'number' ? chat.maxTurns : 5
  aiChatQuickPromptsText.value = Array.isArray(chat?.quickPrompts) ? chat.quickPrompts.join('\n') : ''
  aiChatSystemPrompt.value = chat?.systemPrompt || ''
  embedUrl.value = typeof c.embedUrl === 'string' ? c.embedUrl : ''
  embedTitle.value = typeof c.embedTitle === 'string' ? c.embedTitle : ''
  defaultHelper.value = c.defaultHelper === 'embed' ? 'embed' : 'ai'
  sidebarOnly.value = !!c.sidebarOnly
  questionFontSize.value = c.questionFontSize || 0
  hasAnswers.value = c.hasAnswers
  answered.value = c.answeredItems || []
}

function add(qtype: string) {
  items.value.push({
    key: `n${++seq}`,
    qtype,
    stem: '',
    options: ['SINGLE', 'MULTI', 'MATCH'].includes(qtype) ? ['', '', ''] : [],
    slots: qtype === 'MATCH' ? ['', '', ''] : [],
    answer: '',
    answerList: [],
    analysis: ''
  })
}

function onTypeChange(it: any) {
  it.answer = ''
  it.answerList = []
  if (['SINGLE', 'MULTI', 'MATCH'].includes(it.qtype) && it.options.length < 2) {
    it.options = ['', '', '']
  }
  if (it.qtype === 'MATCH') it.slots = it.options.map((_: string, i: number) => it.slots[i] || '')
}

function resizeMatch(it: any, index?: number) {
  if (index === undefined) {
    it.options.push('')
    it.slots.push('')
  } else {
    it.options.splice(index, 1)
    it.slots.splice(index, 1)
  }
  it.answer = ''
}

function move(i: number, d: number) {
  const [x] = items.value.splice(i, 1)
  items.value.splice(i + d, 0, x)
}

async function save() {
  try {
    await api.put(`/teacher/activity/pages/${props.page.id}/survey`, {
      nameMode: nameMode.value,
      showResult: showResult.value,
      showAnswer: showAnswer.value,
      studentWall: nameMode.value === 'NONE' && studentWall.value,
      wallRank: wallRank.value,
      wallMaxVotes: wallMaxVotes.value || 0,
      aiChat: aiChatEnabled.value ? {
        enabled: true,
        title: aiChatTitle.value.trim() || 'AI 思路助手',
        intro: aiChatIntro.value.trim(),
        maxTurns: aiChatMaxTurns.value || 5,
        quickPrompts: aiChatQuickPromptsText.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean),
        systemPrompt: aiChatSystemPrompt.value.trim()
      } : null,
      embedUrl: embedUrl.value.trim(),
      embedTitle: embedTitle.value.trim(),
      defaultHelper: defaultHelper.value,
      sidebarOnly: sidebarOnly.value,
      questionFontSize: questionFontSize.value,
      items: items.value.map(x => ({
        id: x.id,
        qtype: x.qtype,
        stem: x.stem,
        options: ['SINGLE', 'MULTI', 'MATCH'].includes(x.qtype) ? x.options : undefined,
        slots: x.qtype === 'MATCH' ? x.slots : undefined,
        numeric: x.qtype === 'FILL' ? !!x.numeric : undefined,
        answer: x.qtype === 'MULTI' ? (x.answerList || []).join('') : (x.answer || undefined),
        analysis: x.analysis || undefined,
        prompts: x.prompts
      }))
    })
    ElMessage.success('任务单题目已保存')
    await load()
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

onMounted(load)
watch(() => props.page.id, load)
</script>

<style scoped>
.item { border: 1px solid var(--el-border-color-lighter); border-radius: 6px; padding: 8px; margin: 0 0 8px 90px; }
.item-head { display: flex; align-items: center; gap: 6px; }
.no { width: 22px; height: 22px; border-radius: 50%; background: var(--el-fill-color); display: inline-flex; align-items: center; justify-content: center; font-size: 12px; flex-shrink: 0; }
.stem { flex: 1; }
.opts { margin: 6px 0 0 28px; display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
.opt { display: flex; align-items: center; gap: 4px; width: 100%; max-width: 420px; }
.letter { width: 18px; color: var(--el-text-color-secondary); }
.grade-row { margin: 8px 0 0 28px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding-top: 6px; border-top: 1px dashed var(--el-border-color-lighter); }
.grade-label { font-size: 12px; color: var(--el-text-color-secondary); }
.w100 { width: 100px; }
.w130 { width: 130px; }
.ans-input { width: 240px; }
.ana-input { flex: 1; min-width: 200px; }
.mb { margin: 0 0 8px 90px; width: auto; }
.muted { color: var(--el-text-color-secondary); font-size: 12px; }
.ml { margin-left: 8px; }
</style>
