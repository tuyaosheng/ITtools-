<template>
  <el-dialog
    :model-value="modelValue"
    :title="`图形化设置得分点：${pageTitle}`"
    fullscreen
    append-to-body
    destroy-on-close
    class="mp-rule-dlg"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="rb-wrap">
      <!-- 顶部操作条 -->
      <div class="rb-bar">
        <el-radio-group v-model="mode" size="small" @change="syncPickMode">
          <el-radio-button value="edit">✏️ 搭建 / 导入答案程序</el-radio-button>
          <el-radio-button value="pick">🎯 点选积木设得分点</el-radio-button>
        </el-radio-group>
        <el-button size="small" @click="sendCmd('openFile')">打开答案 (.mpcode)</el-button>
        <el-button v-if="hasStarter" size="small" @click="sendCmd('loadStarter')">载入起始程序</el-button>
        <el-button size="small" type="success" plain :disabled="!currentProject" @click="runAutoDiff">
          ✨ {{ starterProject ? '对比起始程序自动推荐得分点' : '按当前程序自动推荐得分点' }}
        </el-button>
        <span class="rb-tip">
          {{ mode === 'pick' ? '提示：直接点击左侧画布中任意积木，右侧即刻出现可选得分点' : '提示：可先在左侧补全答案或打开 .mpcode，再点“自动推荐”或切到“点选积木”' }}
        </span>
      </div>

      <!-- 主体：左画布 + 右侧得分点面板 -->
      <div class="rb-body">
        <div class="rb-left">
          <iframe ref="frameRef" :src="iframeSrc" class="rb-frame" />
        </div>

        <aside class="rb-right">
          <!-- 上半：候选得分点（点选或自动推荐） -->
          <section class="rb-sec rb-cand-sec">
            <div class="rb-sec-head">
              <strong>
                <template v-if="candSource === 'diff'">✨ 自动推荐的得分点（{{ candidates.length }} 项）</template>
                <template v-else-if="candSource === 'pick'">🎯 选中积木：{{ pickedBlockTitle }}</template>
                <template v-else>如何设置得分点</template>
              </strong>
              <el-button v-if="candidates.length" link size="small" @click="clearCandidates">收起</el-button>
            </div>

            <div v-if="!candidates.length" class="rb-guide">
              <ol>
                <li><strong>准备标准答案</strong>：左侧会自动载入本页起始程序；你可以直接在左侧把学生要完成的积木拼好，或点上方「打开答案 (.mpcode)」。</li>
                <li><strong>两种方式生成得分点</strong>：
                  <ul>
                    <li>点 <strong>「✨ 对比起始程序自动推荐得分点」</strong>，系统会自动找出你新增和修改的积木，一键生成得分点。</li>
                    <li>切到 <strong>「🎯 点选积木设得分点」</strong>，点画布上的任意一块积木，直接勾选要检查的输入或结构。</li>
                  </ul>
                </li>
                <li><strong>立即检验</strong>：点下方「用当前画布检验」，立刻确认标准答案能否拿到满分。</li>
              </ol>
            </div>

            <div v-else class="rb-cand-list">
              <div v-if="candSource === 'diff'" class="rb-diff-bar">
                <el-button size="small" type="primary" :disabled="!checkedCandidates.length" @click="applyDiff(false)">
                  追加已勾选 ({{ checkedCandidates.length }})
                </el-button>
                <el-button size="small" type="warning" plain :disabled="!checkedCandidates.length" @click="applyDiff(true)">
                  替换全部得分点
                </el-button>
              </div>

              <div v-for="(c, idx) in candidates" :key="c.id + '_' + idx" class="rb-cand-card">
                <div class="rb-cand-top">
                  <el-checkbox v-if="candSource === 'diff'" v-model="c.checked" />
                  <div class="rb-cand-title" @click="focusBlock(c.blockId)">
                    <el-tag size="small" effect="plain" :type="catTag(c.category)">{{ catName(c.category) }}</el-tag>
                    <span>{{ c.title }}</span>
                  </div>
                </div>
                <div class="rb-cand-desc">{{ c.detail }}</div>

                <!-- 可选模式：精确位置 vs 不限位置 / 特殊值预设 -->
                <div class="rb-cand-opts">
                  <el-radio-group v-if="c.looseRule" v-model="c.useLoose" size="small">
                    <el-radio-button :value="false">精确位置</el-radio-button>
                    <el-radio-button :value="true">不限位置</el-radio-button>
                  </el-radio-group>
                  <el-button
                    v-if="c.supportsUidWildcard"
                    size="small"
                    :type="isUidWildcard(c) ? 'primary' : 'default'"
                    plain
                    @click="toggleUidWildcard(c)"
                  >
                    {{ isUidWildcard(c) ? '✓ 任意合法卡号 (UID)' : '改为任意合法卡号 (UID)' }}
                  </el-button>
                  <el-button
                    v-if="c.supportsMqttPlaceholder"
                    size="small"
                    :type="isMqttPlaceholder(c) ? 'primary' : 'default'"
                    plain
                    @click="toggleMqttPlaceholder(c)"
                  >
                    {{ isMqttPlaceholder(c) ? '✓ 本组主题占位符' : `改为本组主题 (${MQTT_GROUP_TOPIC})` }}
                  </el-button>
                </div>

                <div class="rb-cand-edit">
                  <el-input v-model="c.editNote" size="small" placeholder="学生看到的得分说明" class="rb-note-in" />
                  <el-input-number v-model="c.editScore" size="small" :min="0" :max="100" controls-position="right" class="rb-score-in" />
                  <span class="rb-unit">分</span>
                  <el-button v-if="candSource !== 'diff'" size="small" type="primary" plain @click="addCandidate(c)">
                    + 加入
                  </el-button>
                </div>
              </div>
            </div>
          </section>

          <!-- 下半：已设置的得分点列表 -->
          <section class="rb-sec rb-rules-sec">
            <div class="rb-sec-head">
              <strong>
                已设置得分点（{{ draftRules.length }} 项）
                <el-tag size="small" :type="draftTotal === 100 ? 'success' : 'warning'" class="ml6">总分 {{ draftTotal }} 分</el-tag>
              </strong>
              <div class="rb-head-ops">
                <el-button v-if="draftRules.length" link size="small" @click="evenScores">均分100分</el-button>
                <el-button v-if="draftRules.length" link size="small" type="danger" @click="draftRules = []; testResult = null">清空</el-button>
              </div>
            </div>

            <div v-if="!draftRules.length" class="rb-empty">
              还没有得分点，请在上方点选积木或使用“自动推荐”添加。
            </div>

            <div v-else class="rb-rule-list">
              <div v-for="(r, i) in draftRules" :key="i" class="rb-rule-card">
                <div class="rb-rule-head">
                  <span class="rb-idx">{{ i + 1 }}</span>
                  <span class="rb-summary">{{ describeRule(r, labels) }}</span>
                  <div class="rb-rule-ops">
                    <el-button link size="small" :disabled="i === 0" @click="moveRule(i, -1)">↑</el-button>
                    <el-button link size="small" :disabled="i === draftRules.length - 1" @click="moveRule(i, 1)">↓</el-button>
                    <el-button link size="small" type="danger" @click="removeRule(i)">删</el-button>
                  </div>
                </div>
                <div class="rb-rule-row">
                  <el-input v-model="r.note" size="small" placeholder="说明（学生可见）" class="rb-note-in" />
                  <el-input-number v-model="r.score" size="small" :min="0" :max="100" controls-position="right" class="rb-score-in" />
                  <span class="rb-unit">分</span>
                </div>
                <details class="rb-raw">
                  <summary>原始参数（{{ r.type }}）</summary>
                  <div class="rb-raw-grid">
                    <el-input v-model="r.param1" size="small" placeholder="参数1" />
                    <el-input v-model="r.param2" size="small" placeholder="参数2" />
                    <el-input v-model="r.param3" size="small" placeholder="参数3" />
                  </div>
                </details>
                <div v-if="testResult && testResult.details[i]" class="rb-res" :class="testResult.details[i].passed ? 'ok' : 'bad'">
                  {{ testResult.details[i].passed ? '✓ 通过' : '✗ 未通过' }}：{{ testResult.details[i].message }}
                </div>
              </div>
            </div>
          </section>

          <!-- 底部提交栏 -->
          <footer class="rb-foot">
            <el-button :loading="testing" :disabled="!draftRules.length" @click="testWithWorkspace">
              🧪 用当前画布检验
            </el-button>
            <span v-if="testResult" class="rb-test-sum" :class="testResult.score === testResult.max ? 'ok' : 'bad'">
              得分 {{ testResult.score }}/{{ testResult.max }}
            </span>
            <div class="rb-spacer" />
            <el-button @click="emit('update:modelValue', false)">取消</el-button>
            <el-button type="primary" @click="confirmApply">确定并应用到评分点</el-button>
          </footer>
        </aside>
      </div>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { api, errMsg } from '../../api/client'
import {
  blockLabel,
  describeRule,
  diffStarterToRules,
  distributeScores,
  extractBlocks,
  suggestRulesForBlock,
  type BlockLabelMap,
  type GradingRule,
  type MpProject,
  type RuleCandidate
} from '../../utils/mpRuleBuilder'

type EditableCandidate = RuleCandidate & {
  useLoose: boolean
  editScore: number
  editNote: string
  origParam3: string
  origLooseParam3: string
}

const props = defineProps<{
  modelValue: boolean
  pageId: number
  pageTitle: string
  hasStarter: boolean
  initialRules: GradingRule[]
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void
  (e: 'apply', rules: GradingRule[]): void
}>()

const MQTT_GROUP_TOPIC = '{{MQTT项目}}/{{本组设备}}'
const frameRef = ref<HTMLIFrameElement | null>(null)
const mode = ref<'edit' | 'pick'>('edit')
const currentProject = ref<MpProject | null>(null)
const starterProject = ref<MpProject | null>(null)
const labels = ref<BlockLabelMap>({})
const candSource = ref<'none' | 'pick' | 'diff'>('none')
const pickedBlockTitle = ref('')
const candidates = ref<EditableCandidate[]>([])
const draftRules = ref<GradingRule[]>([])
const testing = ref(false)
const testResult = ref<any>(null)

const iframeSrc = computed(() => `/mpblocks/index.html?ruleBuilder=1&starterPage=${encodeURIComponent(String(props.pageId))}`)
const draftTotal = computed(() => draftRules.value.reduce((s, r) => s + (Number(r.score) || 0), 0))
const checkedCandidates = computed(() => candidates.value.filter(c => c.checked))

watch(() => props.modelValue, (open) => {
  if (open) {
    draftRules.value = (props.initialRules || []).map(r => ({
      type: r.type,
      param1: r.param1 || '',
      param2: r.param2 || '',
      param3: r.param3 || '',
      score: Number(r.score) || 0,
      note: r.note || ''
    }))
    candidates.value = []
    candSource.value = 'none'
    testResult.value = null
    mode.value = 'edit'
  }
}, { immediate: true })

function sendCmd(cmd: string, extra?: Record<string, any>) {
  const win = frameRef.value?.contentWindow
  if (!win) return
  win.postMessage({ type: 'mpblocks-rule-cmd', cmd, ...(extra || {}) }, window.location.origin)
}

function syncPickMode() {
  sendCmd('setPickMode', { value: mode.value === 'pick' })
}

function focusBlock(blockId?: string) {
  if (blockId) sendCmd('highlightBlock', { blockId })
}

function toEditable(list: RuleCandidate[]): EditableCandidate[] {
  return list.map(c => ({
    ...c,
    rule: { ...c.rule },
    looseRule: c.looseRule ? { ...c.looseRule } : undefined,
    useLoose: false,
    editScore: c.rule.score,
    editNote: c.rule.note || c.title,
    origParam3: c.rule.param3 || '',
    origLooseParam3: c.looseRule?.param3 || ''
  }))
}

function buildRuleFromCandidate(c: EditableCandidate): GradingRule {
  const base = c.useLoose && c.looseRule ? c.looseRule : c.rule
  return {
    type: base.type,
    param1: base.param1 || '',
    param2: base.param2 || '',
    param3: base.param3 || '',
    score: Number(c.editScore) || 0,
    note: c.editNote || base.note || ''
  }
}

function replaceLastSegment(val: string, replacement: string): string {
  if (!val.includes(';')) return replacement
  const parts = val.split(';')
  parts[parts.length - 1] = replacement
  return parts.join(';')
}

function isUidWildcard(c: EditableCandidate): boolean {
  const cur = (c.useLoose && c.looseRule ? c.looseRule.param3 : c.rule.param3) || ''
  return cur === '#RFID_UID' || cur.endsWith(';#RFID_UID')
}

function toggleUidWildcard(c: EditableCandidate) {
  if (isUidWildcard(c)) {
    c.rule.param3 = c.origParam3
    if (c.looseRule) c.looseRule.param3 = c.origLooseParam3
  } else {
    c.rule.param3 = replaceLastSegment(c.origParam3, '#RFID_UID')
    if (c.looseRule) c.looseRule.param3 = replaceLastSegment(c.origLooseParam3, '#RFID_UID')
    c.editNote = c.editNote.replace(/["']?[0-9a-f]{4,20}["']?/i, '有效卡号')
  }
}

function isMqttPlaceholder(c: EditableCandidate): boolean {
  if (c.rule.type === 'MP_MQTT') return c.rule.param1 === '{{MQTT项目}}/{{本组设备}}'
  return c.rule.param3 === '{{MQTT项目}}/{{本组设备}}'
}

function toggleMqttPlaceholder(c: EditableCandidate) {
  const ph = '{{MQTT项目}}/{{本组设备}}'
  if (c.rule.type === 'MP_MQTT') {
    c.rule.param1 = c.rule.param1 === ph ? '' : ph
    return
  }
  if (isMqttPlaceholder(c)) {
    c.rule.param3 = c.origParam3
    if (c.looseRule) c.looseRule.param3 = c.origLooseParam3
  } else {
    c.rule.param3 = ph
    if (c.looseRule) c.looseRule.param3 = ph
    c.editNote = '填写本组完整 MQTT 主题'
  }
}

function runAutoDiff() {
  if (!currentProject.value) return
  const recs = diffStarterToRules(starterProject.value, currentProject.value, labels.value)
  if (!recs.length) {
    ElMessage.info('当前画布程序与起始程序没有差异，请先在左侧搭好标准答案或打开 .mpcode 文件')
    return
  }
  candSource.value = 'diff'
  candidates.value = toEditable(recs)
  ElMessage.success(`已自动识别 ${recs.length} 个推荐得分点，请核对后点击应用`)
}

function addCandidate(c: EditableCandidate) {
  draftRules.value.push(buildRuleFromCandidate(c))
  testResult.value = null
  ElMessage.success('已加入得分点')
}

function applyDiff(replaceAll: boolean) {
  const added = checkedCandidates.value.map(buildRuleFromCandidate)
  if (!added.length) return
  if (replaceAll) {
    draftRules.value = added
  } else {
    draftRules.value.push(...added)
  }
  testResult.value = null
  ElMessage.success(replaceAll ? `已替换为 ${added.length} 个得分点` : `已追加 ${added.length} 个得分点`)
}

function clearCandidates() {
  candidates.value = []
  candSource.value = 'none'
  sendCmd('highlightBlock', { blockId: null })
}

function moveRule(i: number, delta: number) {
  const [item] = draftRules.value.splice(i, 1)
  draftRules.value.splice(i + delta, 0, item)
  testResult.value = null
}

function removeRule(i: number) {
  draftRules.value.splice(i, 1)
  testResult.value = null
}

function evenScores() {
  const scores = distributeScores(draftRules.value.length, 100)
  draftRules.value.forEach((r, i) => { r.score = scores[i] })
}

function catName(cat: RuleCandidate['category']) {
  return { input: '输入/参数', structure: '嵌套结构', presence: '积木存在', mqtt: 'MQTT', compare: '比较数值', value: '文本/数值' }[cat] || '检测'
}

function catTag(cat: RuleCandidate['category']): '' | 'success' | 'warning' | 'info' {
  if (cat === 'input' || cat === 'mqtt') return ''
  if (cat === 'structure') return 'success'
  if (cat === 'compare') return 'warning'
  return 'info'
}

let pendingExport: { reqId: string; resolve: (v: { buffer: ArrayBuffer; ext: string }) => void; reject: (e: Error) => void } | null = null

function requestWorkspaceMpcode(): Promise<{ buffer: ArrayBuffer; ext: string }> {
  return new Promise((resolve, reject) => {
    const reqId = String(Date.now()) + '_' + Math.random().toString(36).slice(2)
    const timer = window.setTimeout(() => {
      if (pendingExport?.reqId === reqId) {
        pendingExport = null
        reject(new Error('导出画布程序超时，请稍后重试'))
      }
    }, 6000)
    pendingExport = {
      reqId,
      resolve: (v) => { window.clearTimeout(timer); resolve(v) },
      reject: (e) => { window.clearTimeout(timer); reject(e) }
    }
    sendCmd('exportMpcode', { reqId })
  })
}

async function testWithWorkspace() {
  if (!draftRules.value.length) return
  testing.value = true
  try {
    const { buffer, ext } = await requestWorkspaceMpcode()
    const file = new File([buffer], `answer.${ext || 'mpcode'}`, { type: 'application/zip' })
    testResult.value = await api.upload('/teacher/grading/test', file, { rules: JSON.stringify(draftRules.value) })
    const failed = testResult.value.details.filter((d: any) => !d.passed).length
    if (failed) ElMessage.warning(`当前画布有 ${failed} 个得分点未通过`)
    else ElMessage.success(`当前画布通过全部得分点（${testResult.value.score}/${testResult.value.max} 分）`)
  } catch (err) {
    ElMessage.error(errMsg(err))
  } finally {
    testing.value = false
  }
}

function confirmApply() {
  emit('apply', draftRules.value.map(r => ({ ...r })))
  emit('update:modelValue', false)
}

function onMessage(e: MessageEvent) {
  if (e.origin !== window.location.origin) return
  if (frameRef.value && e.source !== frameRef.value.contentWindow) return
  const d = e.data || {}
  if (d.type === 'mpblocks-rule-ready' || d.type === 'mpblocks-rule-state') {
    currentProject.value = d.project || null
    if (d.starter !== undefined) starterProject.value = d.starter
    if (d.labels) labels.value = d.labels
    if (d.type === 'mpblocks-rule-ready' && mode.value === 'pick') syncPickMode()
  } else if (d.type === 'mpblocks-rule-pick') {
    currentProject.value = d.project || null
    if (d.starter !== undefined) starterProject.value = d.starter
    if (d.labels) labels.value = d.labels
    if (d.project && d.blockId) {
      const blocks = extractBlocks(d.project)
      const blk = blocks[d.blockId]
      pickedBlockTitle.value = blk ? blockLabel(blk.opcode, labels.value) : '积木'
      const list = suggestRulesForBlock(d.project, d.blockId, labels.value)
      candSource.value = 'pick'
      candidates.value = toEditable(list)
    }
  } else if (d.type === 'mpblocks-rule-mpcode' && pendingExport && d.reqId === pendingExport.reqId) {
    const p = pendingExport
    pendingExport = null
    p.resolve({ buffer: d.buffer, ext: d.ext })
  }
}

onMounted(() => window.addEventListener('message', onMessage))
onBeforeUnmount(() => window.removeEventListener('message', onMessage))
</script>

<style scoped>
.rb-wrap { display: flex; flex-direction: column; height: calc(100vh - 82px); gap: 8px; }
.rb-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 6px 10px; background: #f5f7fa; border: 1px solid #e4e7ed; border-radius: 6px; }
.rb-tip { font-size: 12px; color: #606266; margin-left: auto; }
.rb-body { flex: 1; min-height: 0; display: flex; gap: 10px; }
.rb-left { flex: 1; min-width: 0; border: 1px solid #dcdfe6; border-radius: 6px; overflow: hidden; background: #fff; }
.rb-frame { width: 100%; height: 100%; border: 0; display: block; }
.rb-right { width: 470px; flex: none; display: flex; flex-direction: column; gap: 8px; min-height: 0; }
.rb-sec { display: flex; flex-direction: column; border: 1px solid #e4e7ed; border-radius: 6px; background: #fff; min-height: 0; overflow: hidden; }
.rb-cand-sec { flex: 1; }
.rb-rules-sec { flex: 1; }
.rb-sec-head { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; background: #fafafa; border-bottom: 1px solid #ebeef5; font-size: 13px; }
.rb-head-ops { display: flex; gap: 6px; align-items: center; }
.ml6 { margin-left: 6px; }
.rb-guide { padding: 12px 14px; font-size: 13px; line-height: 1.65; color: #4a5568; overflow: auto; }
.rb-guide ol { margin: 0; padding-left: 18px; }
.rb-guide ul { margin: 4px 0; padding-left: 18px; }
.rb-guide li { margin-bottom: 6px; }
.rb-cand-list, .rb-rule-list { flex: 1; overflow: auto; padding: 8px 10px; display: flex; flex-direction: column; gap: 8px; }
.rb-diff-bar { display: flex; gap: 8px; padding-bottom: 4px; border-bottom: 1px dashed #ebeef5; }
.rb-cand-card, .rb-rule-card { border: 1px solid #e4e7ed; border-radius: 6px; padding: 8px 10px; background: #fcfcfd; display: flex; flex-direction: column; gap: 6px; }
.rb-cand-top { display: flex; align-items: flex-start; gap: 6px; }
.rb-cand-title { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 13px; font-weight: 600; color: #1f2937; cursor: pointer; }
.rb-cand-desc { font-size: 12px; color: #6b7280; }
.rb-cand-opts { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.rb-cand-edit, .rb-rule-row { display: flex; align-items: center; gap: 6px; }
.rb-note-in { flex: 1; }
.rb-score-in { width: 82px; }
.rb-unit { font-size: 12px; color: #909399; }
.rb-empty { padding: 20px 14px; text-align: center; color: #909399; font-size: 13px; }
.rb-rule-head { display: flex; align-items: flex-start; gap: 6px; font-size: 13px; }
.rb-idx { width: 20px; height: 20px; border-radius: 50%; background: #ecf5ff; color: #409eff; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; flex: none; }
.rb-summary { flex: 1; color: #303133; font-weight: 500; line-height: 1.45; }
.rb-rule-ops { display: flex; gap: 2px; flex: none; }
.rb-raw { font-size: 12px; color: #909399; }
.rb-raw summary { cursor: pointer; user-select: none; }
.rb-raw-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 4px; margin-top: 4px; }
.rb-res { font-size: 12px; padding: 3px 6px; border-radius: 4px; }
.rb-res.ok { background: #f0f9eb; color: #67c23a; }
.rb-res.bad { background: #fef0f0; color: #f56c6c; }
.rb-foot { display: flex; align-items: center; gap: 8px; padding: 8px 10px; background: #fafafa; border: 1px solid #e4e7ed; border-radius: 6px; flex: none; }
.rb-spacer { flex: 1; }
.rb-test-sum { font-size: 13px; font-weight: 700; }
.rb-test-sum.ok { color: #67c23a; }
.rb-test-sum.bad { color: #f56c6c; }
@media (max-width: 960px) {
  .rb-body { flex-direction: column; }
  .rb-left { min-height: 360px; }
  .rb-right { width: 100%; }
  .rb-raw-grid { grid-template-columns: 1fr; }
}
</style>
