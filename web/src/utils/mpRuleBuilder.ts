export interface MpBlock {
  opcode: string
  next?: string | null
  parent?: string | null
  inputs?: Record<string, any[]>
  fields?: Record<string, any[]>
  shadow?: boolean
  topLevel?: boolean
  mutation?: Record<string, any>
}

export interface MpProject {
  targets?: Array<{
    blocks?: Record<string, MpBlock>
    variables?: Record<string, any>
  }>
  [key: string]: any
}

export interface BlockLabelMeta {
  text: string
  cat?: string
  inputs?: Record<string, string>
}

export type BlockLabelMap = Record<string, BlockLabelMeta>

export interface GradingRule {
  type: string
  param1?: string
  param2?: string
  param3?: string
  score: number
  note?: string
}

export interface RuleCandidate {
  id: string
  category: 'input' | 'structure' | 'presence' | 'mqtt' | 'compare' | 'value'
  title: string
  detail: string
  rule: GradingRule
  looseRule?: GradingRule
  blockId?: string
  supportsUidWildcard?: boolean
  supportsMqttPlaceholder?: boolean
  checked?: boolean
}

const FALLBACK_LABELS: Record<string, string> = {
  start: 'Python主程序开始',
  control_forever: '循环执行',
  control_loop: '循环执行',
  control_if: '如果…那么',
  control_if_else: '如果…那么…否则',
  control_if_else_special: '如果…那么',
  control_wait: '等待',
  control_repeat: '重复执行指定次数',
  operator_equals: '等于 (=)',
  operator_gt: '大于 (>)',
  operator_lt: '小于 (<)',
  operator_and: '且 (and)',
  operator_or: '或 (or)',
  operator_not: '非 (not)',
  operator_join: '连接文本',
  pythonBase_print: '打印',
  data_setStringtomc: '设置字符串变量',
  data_stringmc: '字符串变量',
  data_setvariableto: '设置变量',
  data_variable: '变量',
  data_textsrobotone: '连接文本',
  dictionary_init: '字典',
  dictionary_isInclude: '字典包含键',
  dictionary_getValue: '获取字典值',
  list_append: '列表添加',
  list_has: '列表包含',
  procedures_definition: '定义函数',
  procedures_call: '调用函数',
  initSerialNfcIIC: '初始化RFID/NFC模块(I2C)',
  scanSerialNfc: '检测到卡片？',
  readSerialNfcUid: '读取RFID/NFC模块 UID(string)',
  scanSerialNfcUid: '检测到指定UID卡片？',
  setServo: '设置舵机角度',
  servoInit: '初始化舵机',
  pinInit: '初始化引脚',
  showText: '屏幕显示文字',
  updateObjectStringParams: '更新屏幕对象文字',
  updateObjectStandardPoint: '设置屏幕对象对齐',
  initMqtt: '初始化 MQTT',
  connect: 'MQTT 发起连接',
  subscribe: 'MQTT 订阅主题',
  publish: 'MQTT 发送消息',
  received: '当 MQTT 收到消息',
  mqttInfo_eventHeadInner_: 'MQTT信息',
  topic_eventHeadInner_: 'MQTT主题',
  ittools_rfid_when_card_read: '当虚拟RFID读到卡片',
  ittools_rfid_card_id: '读到的卡号',
  getSoundIntensity: '声音强度',
  readBrightness: '光线强度',
  displayInLine: 'OLED屏幕显示',
  setLightsColor: '设置RGB灯颜色',
  rgbDisable: '关闭RGB灯',
  mqtt_settings: 'MQTT 初始化参数',
  mqtt_subscribe: 'MQTT 订阅',
  mqtt_mqttSendToTopic: 'MQTT 发送消息'
}

const INPUT_NAME_CN: Record<string, string> = {
  CONDITION: '条件',
  IF0: '条件',
  IF1: '否则如果条件',
  OPERAND1: '左侧',
  OPERAND2: '右侧',
  SUBSTACK: '那么分支',
  SUBSTACK2: '否则分支',
  DO0: '那么分支',
  ELSE: '否则分支',
  DURATION: '等待秒数',
  TEXT: '内容',
  VALUE: '值',
  NAME: '对象名',
  Deg: '角度',
  Servo: '舵机名',
  Pin: '引脚',
  PIN: '引脚',
  Topic: '主题',
  TOPIC: '主题',
  KEY: '键',
  APPEND: '添加项',
  DICTIONARY_KEY_0: '第1个键',
  DICTIONARY_VALUE_0: '第1个值',
  DICTIONARY_KEY_1: '第2个键',
  DICTIONARY_VALUE_1: '第2个值',
  DICTIONARY_KEY_2: '第3个键',
  DICTIONARY_VALUE_2: '第3个值',
  NUM1: '数值1',
  NUM2: '数值2'
}

const ANCHOR_OPCODES = new Set([
  'control_if_else',
  'control_if_else_special',
  'control_if',
  'control_forever',
  'control_loop',
  'procedures_definition',
  'received',
  'ittools_rfid_when_card_read',
  'start'
])

const STRUCTURAL_OUTER = new Set([
  'control_forever',
  'control_loop',
  'control_if',
  'control_if_else',
  'control_if_else_special',
  'control_repeat',
  'received',
  'ittools_rfid_when_card_read',
  'procedures_definition'
])

export function extractBlocks(project: MpProject | null | undefined): Record<string, MpBlock> {
  const out: Record<string, MpBlock> = {}
  if (!project || typeof project !== 'object') return out
  const readTargets = (targets: any) => {
    if (!Array.isArray(targets)) return
    for (const t of targets) {
      if (!t || !t.blocks || typeof t.blocks !== 'object') continue
      for (const [id, blk] of Object.entries(t.blocks)) {
        if (blk && typeof blk === 'object') out[id] = blk as MpBlock
      }
    }
  }
  readTargets(project.targets)
  for (const v of Object.values(project)) {
    if (v && typeof v === 'object' && Array.isArray((v as any).targets)) {
      readTargets((v as any).targets)
    }
  }
  return out
}

export function shortOpcode(opcode: string): string {
  if (!opcode) return ''
  const m = /^(?:ext|dev)-[^_]+@[\d.]+_(.+)$/.exec(opcode)
  return m ? m[1] : opcode
}

export function blockLabel(opcode: string, labels?: BlockLabelMap): string {
  if (!opcode) return '积木'
  const meta = labels?.[opcode]
  if (meta?.text) return meta.text.replace(/\s*%[0-9]+\s*/g, ' … ').replace(/\s+/g, ' ').trim()
  const short = shortOpcode(opcode)
  if (FALLBACK_LABELS[opcode]) return FALLBACK_LABELS[opcode]
  if (FALLBACK_LABELS[short]) return FALLBACK_LABELS[short]
  if (labels) {
    for (const [k, v] of Object.entries(labels)) {
      if (shortOpcode(k) === short && v.text) {
        return v.text.replace(/\s*%[0-9]+\s*/g, ' … ').replace(/\s+/g, ' ').trim()
      }
    }
  }
  return short
}

export function inputLabel(opcode: string, inputName: string, labels?: BlockLabelMap): string {
  const fromSpec = labels?.[opcode]?.inputs?.[inputName]
  if (fromSpec) return fromSpec
  if (INPUT_NAME_CN[inputName]) return INPUT_NAME_CN[inputName]
  if (/^DICTIONARY_KEY_(\d+)$/.test(inputName)) {
    return `第${Number(inputName.split('_').pop()) + 1}个键`
  }
  if (/^DICTIONARY_VALUE_(\d+)$/.test(inputName)) {
    return `第${Number(inputName.split('_').pop()) + 1}个值`
  }
  return inputName
}

function readInputValue(blocks: Record<string, MpBlock>, raw: any[]): {
  kind: 'literal' | 'block' | 'shadow_block' | 'empty'
  literal?: string
  blockId?: string
} {
  if (!Array.isArray(raw) || raw.length < 2) return { kind: 'empty' }
  const v = raw[1]
  if (Array.isArray(v) && v.length >= 2 && typeof v[0] === 'number' && v[0] >= 4 && v[0] <= 10) {
    return { kind: 'literal', literal: String(v[1] ?? '') }
  }
  if (typeof v === 'string' && blocks[v]) {
    const child = blocks[v]
    return { kind: child.shadow ? 'shadow_block' : 'block', blockId: v }
  }
  return { kind: 'empty' }
}

function findConnectionEdge(parent: MpBlock, childId: string): string | null {
  if (parent.next === childId) return 'next'
  for (const [inputName, raw] of Object.entries(parent.inputs || {})) {
    if (Array.isArray(raw) && raw[1] === childId) return inputName
  }
  return null
}

/**
 * 构建从合适的上下文锚点积木到目标积木的 MP_INPUT 路径。
 */
export function buildAnchorPath(
  blocks: Record<string, MpBlock>,
  targetId: string,
  leafSegment: string,
  labels?: BlockLabelMap
): { anchorId: string; anchorOpcode: string; anchorLabel: string; path: string } {
  const target = blocks[targetId]
  if (!target) {
    return { anchorId: targetId, anchorOpcode: '', anchorLabel: '', path: leafSegment }
  }

  const steps: Array<{ edge: string; childOpcode: string }> = []
  let currId = targetId
  let curr: MpBlock | undefined = target
  let bestAnchorId = targetId
  let bestSteps: Array<{ edge: string; childOpcode: string }> = []

  for (let depth = 0; depth < 8 && curr?.parent; depth++) {
    const parentId: string = curr.parent
    const parent: MpBlock | undefined = blocks[parentId]
    if (!parent) break
    const edge = findConnectionEdge(parent, currId)
    if (!edge) break
    steps.unshift({ edge, childOpcode: shortOpcode(curr.opcode) })
    const parentShort = shortOpcode(parent.opcode)
    if (ANCHOR_OPCODES.has(parent.opcode) || ANCHOR_OPCODES.has(parentShort)) {
      bestAnchorId = parentId
      bestSteps = steps.slice()
      // 优先停在最近的事件/条件/函数锚点，不必一路爬到 start
      if (parent.opcode !== 'start') break
    }
    currId = parentId
    curr = parent
  }

  const anchor = blocks[bestAnchorId]
  const prefix = bestSteps.map(s => `${s.edge}:${s.childOpcode}`).join('.')
  const path = prefix ? `${prefix}.${leafSegment}` : leafSegment
  return {
    anchorId: bestAnchorId,
    anchorOpcode: shortOpcode(anchor.opcode),
    anchorLabel: blockLabel(anchor.opcode, labels),
    path
  }
}

function isLikelyUid(val: string): boolean {
  const s = val.trim()
  return /^(['"]?)[0-9a-f]{4,20}\1$/i.test(s) && !/^\d{1,3}$/.test(s.replace(/['"]/g, ''))
}

function isLikelyMqttBlock(opcode: string): boolean {
  const s = shortOpcode(opcode).toLowerCase()
  return s.includes('mqtt') || s === 'subscribe' || s === 'publish' || s === 'initmqtt'
}

function makeCandidateId(rule: GradingRule): string {
  return [rule.type, rule.param1 || '', rule.param2 || '', rule.param3 || ''].join('|')
}

export function resolveClickableBlock(blocks: Record<string, MpBlock>, blockId: string): string {
  let id = blockId
  let guard = 0
  while (id && blocks[id]?.shadow && blocks[id].parent && guard++ < 10) {
    id = blocks[id].parent as string
  }
  return id
}

/**
 * 为教师在画布中点选的积木生成易懂的中文候选得分点。
 */
export function suggestRulesForBlock(
  project: MpProject,
  rawBlockId: string,
  labels?: BlockLabelMap
): RuleCandidate[] {
  const blocks = extractBlocks(project)
  const blockId = resolveClickableBlock(blocks, rawBlockId)
  const blk = blocks[blockId]
  if (!blk) return []

  const candidates: RuleCandidate[] = []
  const seen = new Set<string>()
  const push = (c: RuleCandidate) => {
    const key = makeCandidateId(c.rule)
    if (seen.has(key)) return
    seen.add(key)
    candidates.push(c)
  }

  const op = blk.opcode
  const short = shortOpcode(op)
  const label = blockLabel(op, labels)

  // 1. 特殊处理：掌控板 MQTT 设置积木
  if (op === 'mqtt_settings') {
    const raw = blk.fields?.MQTT?.[0]
    try {
      const parsed = JSON.parse(String(raw || '{}'))
      const prm = parsed.params || {}
      const topic = prm.topic || prm.topic_1 || ''
      const server = prm.siotwww || ''
      const platform = parsed.platform || 'siot'
      const rule: GradingRule = {
        type: 'MP_MQTT',
        param1: topic,
        param2: server,
        param3: platform,
        score: 20,
        note: 'MQTT 参数设置正确'
      }
      push({
        id: makeCandidateId(rule),
        category: 'mqtt',
        title: `检查 MQTT 配置（平台 ${platform}${server ? `，服务器 ${server}` : ''}${topic ? `，主题 ${topic}` : ''}）`,
        detail: '可直接将主题改为 {{MQTT项目}}/{{本组设备}} 按学生组号自动判分',
        rule,
        blockId,
        supportsMqttPlaceholder: true
      })
    } catch { /* ignore */ }
  }

  // 2. 特殊处理：如果 / 如果…否则 积木的条件判断（直接展开条件内部的比较表达式）
  const condInputName = blk.inputs?.CONDITION ? 'CONDITION' : blk.inputs?.IF0 ? 'IF0' : null
  if (condInputName && blk.inputs?.[condInputName]) {
    const condVal = readInputValue(blocks, blk.inputs[condInputName])
    if (condVal.kind === 'block' && condVal.blockId) {
      const condBlk = blocks[condVal.blockId]
      const condShort = shortOpcode(condBlk.opcode)
      const condLabel = blockLabel(condBlk.opcode, labels)
      if (['operator_equals', 'operator_gt', 'operator_lt'].includes(condBlk.opcode)) {
        const left = readInputValue(blocks, condBlk.inputs?.OPERAND1 || [])
        const right = readInputValue(blocks, condBlk.inputs?.OPERAND2 || [])
        const paths: string[] = []
        const vals: string[] = []
        const descParts: string[] = []

        if (left.kind === 'block' && left.blockId) {
          const leftOp = shortOpcode(blocks[left.blockId].opcode)
          const leftName = blockLabel(blocks[left.blockId].opcode, labels)
          paths.push(`${condInputName}:${condShort}.OPERAND1`)
          vals.push(`@${leftOp}`)
          descParts.push(`左侧接入「${leftName}」`)

          const leftRule: GradingRule = {
            type: 'MP_INPUT',
            param1: short,
            param2: `${condInputName}:${condShort}.OPERAND1`,
            param3: `@${leftOp}`,
            score: 20,
            note: `「${label}」条件左侧接入「${leftName}」`
          }
          push({
            id: makeCandidateId(leftRule),
            category: 'input',
            title: `条件左侧接入「${leftName}」`,
            detail: `检查「${label}」的条件中，${condLabel} 左侧是否为「${leftName}」`,
            rule: leftRule,
            blockId
          })
        } else if (left.kind === 'literal' && left.literal !== '') {
          paths.push(`${condInputName}:${condShort}.OPERAND1`)
          vals.push(left.literal!)
          descParts.push(`左侧为 ${left.literal}`)
        }

        if (right.kind === 'literal' && right.literal !== '') {
          paths.push(`${condInputName}:${condShort}.OPERAND2`)
          vals.push(right.literal!)
          descParts.push(`右侧为 ${right.literal}`)

          const rightRule: GradingRule = {
            type: 'MP_INPUT',
            param1: short,
            param2: `${condInputName}:${condShort}.OPERAND2`,
            param3: right.literal!,
            score: 20,
            note: `「${label}」条件右侧填写 ${right.literal}`
          }
          push({
            id: makeCandidateId(rightRule),
            category: 'input',
            title: `条件右侧填写 ${right.literal}`,
            detail: `检查「${label}」的条件中，${condLabel} 右侧是否等于 ${right.literal}`,
            rule: rightRule,
            blockId,
            supportsUidWildcard: isLikelyUid(right.literal!)
          })
        } else if (right.kind === 'block' && right.blockId) {
          const rightOp = shortOpcode(blocks[right.blockId].opcode)
          const rightName = blockLabel(blocks[right.blockId].opcode, labels)
          paths.push(`${condInputName}:${condShort}.OPERAND2`)
          vals.push(`@${rightOp}`)
          descParts.push(`右侧接入「${rightName}」`)
        }

        if (paths.length >= 2) {
          const comboRule: GradingRule = {
            type: 'MP_INPUT',
            param1: short,
            param2: paths.join(';'),
            param3: vals.join(';'),
            score: 25,
            note: `「${label}」条件完整（${descParts.join('，')}）`
          }
          push({
            id: makeCandidateId(comboRule),
            category: 'input',
            title: `条件完整：${descParts.join('，')}`,
            detail: `同时检查「${label}」的 ${condLabel} 两侧`,
            rule: comboRule,
            blockId,
            supportsUidWildcard: right.kind === 'literal' && isLikelyUid(right.literal || '')
          })
        }
      } else {
        const condRule: GradingRule = {
          type: 'MP_INPUT',
          param1: short,
          param2: condInputName,
          param3: `@${condShort}`,
          score: 25,
          note: `「${label}」条件接入「${condLabel}」`
        }
        push({
          id: makeCandidateId(condRule),
          category: 'input',
          title: `条件槽接入「${condLabel}」`,
          detail: `检查「${label}」的六边形条件槽是否放入「${condLabel}」`,
          rule: condRule,
          blockId
        })
      }
    }
  }

  // 3. 积木自身的所有输入槽（字面量 / 嵌套积木）
  const literalInputs: Array<{ name: string; label: string; value: string }> = []
  for (const [inName, raw] of Object.entries(blk.inputs || {})) {
    if (['SUBSTACK', 'SUBSTACK2', 'DO0', 'DO1', 'ELSE', 'CONDITION', 'IF0', 'IF1', 'custom_block'].includes(inName)) {
      continue
    }
    const val = readInputValue(blocks, raw)
    const inCn = inputLabel(op, inName, labels)

    if (val.kind === 'literal' && val.literal !== undefined && val.literal !== '') {
      literalInputs.push({ name: inName, label: inCn, value: val.literal })
      const anchored = buildAnchorPath(blocks, blockId, inName, labels)
      const strictRule: GradingRule = {
        type: 'MP_INPUT',
        param1: anchored.anchorOpcode,
        param2: anchored.path,
        param3: val.literal,
        score: 15,
        note: `「${label}」的${inCn}填 ${val.literal}`
      }
      const looseRule: GradingRule = {
        type: 'MP_INPUT',
        param1: short,
        param2: inName,
        param3: val.literal,
        score: 15,
        note: `「${label}」的${inCn}填 ${val.literal}`
      }
      const hasDistinctAnchor = anchored.anchorId !== blockId
      push({
        id: makeCandidateId(strictRule),
        category: 'input',
        title: `「${inCn}」填写为 ${val.literal}`,
        detail: hasDistinctAnchor
          ? `检查「${anchored.anchorLabel}」中此积木的「${inCn}」是否为 ${val.literal}`
          : `检查「${label}」的「${inCn}」是否为 ${val.literal}`,
        rule: strictRule,
        looseRule: hasDistinctAnchor ? looseRule : undefined,
        blockId,
        supportsUidWildcard: isLikelyUid(val.literal) || op === 'dictionary_init',
        supportsMqttPlaceholder: isLikelyMqttBlock(op) && inName.toLowerCase().includes('topic')
      })
    } else if (val.kind === 'block' && val.blockId) {
      const child = blocks[val.blockId]
      const childShort = shortOpcode(child.opcode)
      const childLabel = blockLabel(child.opcode, labels)
      const anchored = buildAnchorPath(blocks, blockId, inName, labels)
      const strictRule: GradingRule = {
        type: 'MP_INPUT',
        param1: anchored.anchorOpcode,
        param2: anchored.path,
        param3: `@${childShort}`,
        score: 20,
        note: `「${label}」的${inCn}接入「${childLabel}」`
      }
      const looseRule: GradingRule = {
        type: 'MP_INPUT',
        param1: short,
        param2: inName,
        param3: `@${childShort}`,
        score: 20,
        note: `「${label}」的${inCn}接入「${childLabel}」`
      }
      const hasDistinctAnchor = anchored.anchorId !== blockId
      push({
        id: makeCandidateId(strictRule),
        category: 'input',
        title: `「${inCn}」接入积木「${childLabel}」`,
        detail: hasDistinctAnchor
          ? `检查「${anchored.anchorLabel}」中此积木的「${inCn}」是否放入「${childLabel}」`
          : `检查「${label}」的「${inCn}」是否放入「${childLabel}」`,
        rule: strictRule,
        looseRule: hasDistinctAnchor ? looseRule : undefined,
        blockId
      })
    } else if (val.kind === 'shadow_block' && val.blockId) {
      const child = blocks[val.blockId]
      for (const [fName, fVal] of Object.entries(child.fields || {})) {
        if (Array.isArray(fVal) && fVal[0] != null && String(fVal[0]) !== '') {
          const leaf = `${inName}:${shortOpcode(child.opcode)}.field:${fName}`
          const anchored = buildAnchorPath(blocks, blockId, leaf, labels)
          const strictRule: GradingRule = {
            type: 'MP_INPUT',
            param1: anchored.anchorOpcode,
            param2: anchored.path,
            param3: String(fVal[0]),
            score: 10,
            note: `「${label}」的${inCn}选为 ${fVal[0]}`
          }
          const looseRule: GradingRule = {
            type: 'MP_INPUT',
            param1: short,
            param2: leaf,
            param3: String(fVal[0]),
            score: 10,
            note: `「${label}」的${inCn}选为 ${fVal[0]}`
          }
          push({
            id: makeCandidateId(strictRule),
            category: 'input',
            title: `「${inCn}」选择为 ${fVal[0]}`,
            detail: `检查「${label}」的「${inCn}」选项是否为 ${fVal[0]}`,
            rule: strictRule,
            looseRule: anchored.anchorId !== blockId ? looseRule : undefined,
            blockId
          })
        }
      }
    }
  }

  // 多输入组合检查（如 更新对象名 door_state + 文字 门已关闭）
  if (literalInputs.length === 2 && !['showText', 'dictionary_init'].includes(short)) {
    const a0 = buildAnchorPath(blocks, blockId, literalInputs[0].name, labels)
    const a1 = buildAnchorPath(blocks, blockId, literalInputs[1].name, labels)
    const comboStrict: GradingRule = {
      type: 'MP_INPUT',
      param1: a0.anchorOpcode,
      param2: `${a0.path};${a1.path}`,
      param3: `${literalInputs[0].value};${literalInputs[1].value}`,
      score: 15,
      note: `「${label}」：${literalInputs[0].label}=${literalInputs[0].value}，${literalInputs[1].label}=${literalInputs[1].value}`
    }
    const comboLoose: GradingRule = {
      type: 'MP_INPUT',
      param1: short,
      param2: `${literalInputs[0].name};${literalInputs[1].name}`,
      param3: `${literalInputs[0].value};${literalInputs[1].value}`,
      score: 15,
      note: comboStrict.note
    }
    push({
      id: makeCandidateId(comboStrict),
      category: 'input',
      title: `同时检查：${literalInputs[0].label}=${literalInputs[0].value} 且 ${literalInputs[1].label}=${literalInputs[1].value}`,
      detail: '两个输入框都填对才得分',
      rule: comboStrict,
      looseRule: a0.anchorId !== blockId ? comboLoose : undefined,
      blockId
    })
  }

  // 4. 积木的下拉字段（如 变量名、模式）
  for (const [fName, fVal] of Object.entries(blk.fields || {})) {
    if (fName === 'SEPARATOR' || fName === 'MQTT' || fName === 'FORM_SETTINGS') continue
    if (Array.isArray(fVal) && fVal[0] != null && String(fVal[0]) !== '') {
      const leaf = `field:${fName}`
      const anchored = buildAnchorPath(blocks, blockId, leaf, labels)
      const rule: GradingRule = {
        type: 'MP_INPUT',
        param1: anchored.anchorOpcode,
        param2: anchored.path,
        param3: String(fVal[0]),
        score: 10,
        note: `「${label}」选择 ${fVal[0]}`
      }
      const looseRule: GradingRule = {
        type: 'MP_INPUT',
        param1: short,
        param2: leaf,
        param3: String(fVal[0]),
        score: 10,
        note: `「${label}」选择 ${fVal[0]}`
      }
      push({
        id: makeCandidateId(rule),
        category: 'input',
        title: `下拉选项选择「${fVal[0]}」`,
        detail: `检查「${label}」的选项字段是否为「${fVal[0]}」`,
        rule,
        looseRule: anchored.anchorId !== blockId ? looseRule : undefined,
        blockId
      })
    }
  }

  // 5. 比较积木填数值（MP_COMPARE_FILLED）
  if (op === 'operator_gt' || op === 'operator_lt') {
    const cmpWord = op === 'operator_gt' ? '大于' : '小于'
    const rule: GradingRule = {
      type: 'MP_COMPARE_FILLED',
      param1: cmpWord,
      param2: '1',
      param3: '50',
      score: 15,
      note: `「${cmpWord}」比较积木已填写非默认阈值`
    }
    push({
      id: makeCandidateId(rule),
      category: 'compare',
      title: `比较积木「${cmpWord}」已填写数值（排除默认值 50）`,
      detail: '适合开放阈值实验，学生只要改了阈值数字即可得分',
      rule,
      blockId
    })
  }

  // 6. 嵌套位置检查（MP_BLOCK_IN）
  let pId = blk.parent
  let guard = 0
  while (pId && blocks[pId] && guard++ < 50) {
    const anc = blocks[pId]
    const ancShort = shortOpcode(anc.opcode)
    if (STRUCTURAL_OUTER.has(anc.opcode) || STRUCTURAL_OUTER.has(ancShort)) {
      const ancLabel = blockLabel(anc.opcode, labels)
      const rule: GradingRule = {
        type: 'MP_BLOCK_IN',
        param1: short,
        param2: ancShort,
        param3: '',
        score: 15,
        note: `「${label}」放在「${ancLabel}」里面`
      }
      push({
        id: makeCandidateId(rule),
        category: 'structure',
        title: `放在「${ancLabel}」里面`,
        detail: `检查「${label}」是否嵌套在「${ancLabel}」结构中`,
        rule,
        blockId
      })
      break
    }
    pId = anc.parent
  }

  // 7. 使用了该积木（MP_HAS_BLOCK）
  const hasRule: GradingRule = {
    type: 'MP_HAS_BLOCK',
    param1: short,
    param2: '1',
    param3: '',
    score: 15,
    note: `使用了「${label}」积木`
  }
  push({
    id: makeCandidateId(hasRule),
    category: 'presence',
    title: `程序中使用了「${label}」积木`,
    detail: '不限制具体位置和参数，只要用到这块积木即可得分',
    rule: hasRule,
    blockId
  })

  return candidates
}

/**
 * 分配总分为 100 的整数分值（优先 5 的倍数）。
 */
export function distributeScores(count: number, total = 100): number[] {
  if (count <= 0) return []
  const unit = total % 5 === 0 && count <= total / 5 ? 5 : 1
  const units = Math.floor(total / unit)
  const base = Math.floor(units / count)
  const rem = units % count
  return Array.from({ length: count }, (_, i) => (base + (i < rem ? 1 : 0)) * unit)
}

function blockContextSignature(blocks: Record<string, MpBlock>, id: string): string {
  const parts: string[] = []
  let currId: string | null | undefined = id
  for (let i = 0; i < 6 && currId && blocks[currId]; i++) {
    const b: MpBlock = blocks[currId]
    const parentId = b.parent
    const edge = parentId && blocks[parentId] ? findConnectionEdge(blocks[parentId], currId) || '?' : 'top'
    parts.push(`${edge}:${shortOpcode(b.opcode)}`)
    currId = parentId
  }
  return parts.join('<')
}

/**
 * 对比「起始程序」与当前画布上的「标准答案」，自动识别学生需要完成的新增/修改部分并推荐得分点。
 */
export function diffStarterToRules(
  starter: MpProject | null | undefined,
  answer: MpProject,
  labels?: BlockLabelMap
): RuleCandidate[] {
  const sBlocks = extractBlocks(starter)
  const aBlocks = extractBlocks(answer)
  const hasStarter = Object.keys(sBlocks).length > 0

  // 按签名建立起始程序映射，兼容导入重新生成的 blockId
  const starterBySig = new Map<string, MpBlock[]>()
  for (const [id, b] of Object.entries(sBlocks)) {
    if (b.shadow) continue
    const sig = blockContextSignature(sBlocks, id)
    const list = starterBySig.get(sig) || []
    list.push(b)
    starterBySig.set(sig, list)
  }

  const findStarterMatch = (id: string, b: MpBlock): MpBlock | null => {
    if (sBlocks[id] && sBlocks[id].opcode === b.opcode) return sBlocks[id]
    const sig = blockContextSignature(aBlocks, id)
    const list = starterBySig.get(sig)
    return list && list.length ? list[0] : null
  }

  const orderedIds: string[] = []
  const visited = new Set<string>()
  const walk = (id: string | null | undefined) => {
    if (!id || visited.has(id) || !aBlocks[id]) return
    visited.add(id)
    const b = aBlocks[id]
    if (!b.shadow) orderedIds.push(id)
    for (const raw of Object.values(b.inputs || {})) {
      if (Array.isArray(raw) && typeof raw[1] === 'string') walk(raw[1])
    }
    if (b.next) walk(b.next)
  }
  for (const [id, b] of Object.entries(aBlocks)) {
    if (b.topLevel && !b.shadow) walk(id)
  }
  for (const id of Object.keys(aBlocks)) walk(id)

  const candidates: RuleCandidate[] = []
  const seen = new Set<string>()
  const add = (c: RuleCandidate) => {
    const key = makeCandidateId(c.rule)
    if (seen.has(key)) return
    seen.add(key)
    candidates.push({ ...c, checked: true })
  }

  for (const id of orderedIds) {
    const b = aBlocks[id]
    if (!b || b.shadow) continue
    const op = b.opcode
    if (op === 'start' || op === 'procedures_prototype' || op === 'argument_reporter_string_number') continue

    const sMatch = hasStarter ? findStarterMatch(id, b) : null

    if (sMatch) {
      // 起始程序中已存在的积木：检查哪些输入被学生补全或修改了
      for (const [inName, raw] of Object.entries(b.inputs || {})) {
        if (['SUBSTACK', 'SUBSTACK2', 'DO0', 'DO1', 'ELSE', 'custom_block'].includes(inName)) continue
        const aVal = readInputValue(aBlocks, raw)
        const sVal = readInputValue(sBlocks, sMatch.inputs?.[inName] || [])

        // 条件槽补齐（如果 / 如果…否则）
        if ((inName === 'CONDITION' || inName === 'IF0') && aVal.kind === 'block' && aVal.blockId) {
          const sOp = sVal.blockId ? sBlocks[sVal.blockId]?.opcode : null
          const aChild = aBlocks[aVal.blockId]
          if (sOp !== aChild.opcode || ['operator_equals', 'operator_gt', 'operator_lt'].includes(aChild.opcode)) {
            const suggestions = suggestRulesForBlock(answer, id, labels)
            const condCombo = suggestions.find(c => c.category === 'input' && c.rule.param2?.includes(';'))
            if (condCombo) {
              add(condCombo)
            } else {
              suggestions.filter(c => c.category === 'input' && c.rule.param2?.startsWith(inName)).forEach(add)
            }
          }
          continue
        }

        // 输入槽从空/旧值变为新值或接入新积木
        if (aVal.kind === 'block' && aVal.blockId) {
          const aChildOp = shortOpcode(aBlocks[aVal.blockId].opcode)
          const sChildOp = sVal.kind === 'block' && sVal.blockId ? shortOpcode(sBlocks[sVal.blockId].opcode) : null
          if (aChildOp !== sChildOp) {
            const suggestions = suggestRulesForBlock(answer, id, labels)
            const hit = suggestions.find(c => c.rule.type === 'MP_INPUT' && c.rule.param3 === `@${aChildOp}`)
            if (hit) add(hit)
          }
        } else if (aVal.kind === 'literal' && aVal.literal !== undefined && aVal.literal !== '') {
          const sLit = sVal.kind === 'literal' ? sVal.literal : ''
          if (aVal.literal !== sLit) {
            const suggestions = suggestRulesForBlock(answer, id, labels)
            const hit = suggestions.find(c =>
              c.rule.type === 'MP_INPUT' &&
              c.rule.param3 === aVal.literal &&
              !c.rule.param2?.includes(';')
            )
            if (hit) add(hit)
          }
        }
      }
    } else {
      // 起始程序中不存在的新增积木
      // 跳过已被父级条件/输入规则覆盖的表达式/变量报告积木
      const parent = b.parent ? aBlocks[b.parent] : null
      if (parent) {
        const edge = findConnectionEdge(parent, id)
        if (edge && edge !== 'next' && !['SUBSTACK', 'SUBSTACK2', 'DO0', 'DO1', 'ELSE'].includes(edge)) {
          continue
        }
      }

      const suggestions = suggestRulesForBlock(answer, id, labels)
      // 优先选择最关键的输入项（比如舵机的 Deg、等待的 DURATION、更新文本的 VALUE）
      const priorityInput = suggestions.find(c => {
        if (c.category !== 'input' || c.rule.param2?.includes(';')) return false
        const leaf = (c.rule.param2 || '').split('.').pop() || ''
        return ['Deg', 'DURATION', 'VALUE', 'TEXT', 'Topic', 'TOPIC', 'OPERAND2'].includes(leaf)
      })
      if (priorityInput) {
        add(priorityInput)
      } else {
        const firstInput = suggestions.find(c => c.category === 'input' || c.category === 'mqtt')
        if (firstInput) add(firstInput)
        else {
          const structOrPresence = suggestions.find(c => c.category === 'structure') || suggestions.find(c => c.category === 'presence')
          if (structOrPresence) add(structOrPresence)
        }
      }
    }
  }

  const scores = distributeScores(candidates.length, 100)
  return candidates.map((c, idx) => ({
    ...c,
    rule: { ...c.rule, score: scores[idx] },
    looseRule: c.looseRule ? { ...c.looseRule, score: scores[idx] } : undefined
  }))
}

/**
 * 把任意 MP_* 评分规则翻译成教师一眼能懂的中文说明。
 */
export function describeRule(rule: GradingRule, labels?: BlockLabelMap): string {
  const p1 = (rule.param1 || '').trim()
  const p2 = (rule.param2 || '').trim()
  const p3 = (rule.param3 || '').trim()

  switch (rule.type) {
    case 'MP_HAS_BLOCK': {
      const names = p1.split('|').filter(Boolean).map(k => `「${blockLabel(k.trim(), labels)}」`).join(' 且 ')
      const min = p2 && Number(p2) > 1 ? `（至少 ${p2} 个）` : ''
      return names ? `程序使用了 ${names}${min}` : '检查是否使用了指定积木'
    }
    case 'MP_BLOCK_IN': {
      return `「${blockLabel(p1, labels)}」放在「${blockLabel(p2, labels)}」里面`
    }
    case 'MP_COMPARE_FILLED': {
      const cmp = p1 || '大于|小于'
      const cnt = p2 || '1'
      const ign = p3 ? `（不含默认值 ${p3}）` : ''
      return `至少 ${cnt} 个「${cmp}」比较积木填了数值${ign}`
    }
    case 'MP_VALUE': {
      const vals = p1.split('|').filter(Boolean).map(v => `「${v.trim()}」`).join('、')
      return vals ? `程序中填写了 ${vals}` : '检查程序是否填写了指定数值/文字'
    }
    case 'MP_MQTT': {
      const parts: string[] = []
      if (p3) parts.push(`平台=${p3}`)
      if (p2) parts.push(`服务器=${p2}`)
      if (p1) parts.push(`主题=${p1}`)
      return parts.length ? `MQTT 设置：${parts.join('，')}` : '检查 MQTT 设置'
    }
    case 'MP_INPUT': {
      const anchor = blockLabel(p1, labels)
      const paths = p2.split(';')
      const vals = paths.length === 1 ? [p3] : p3.split(';')
      const items = paths.map((rawPath, idx) => {
        const expected = vals[idx] ?? ''
        const segs = rawPath.split('.').map(seg => {
          const [head, op] = seg.split(':', 2)
          if (head === 'field') return `选项(${op || ''})`
          if (head === 'next') return op ? `后续「${blockLabel(op, labels)}」` : '下一块'
          const headCn = INPUT_NAME_CN[head] || head
          return op ? `${headCn}「${blockLabel(op, labels)}」` : headCn
        })
        let valDesc = `填 ${expected}`
        if (expected.startsWith('@')) {
          valDesc = `接入「${blockLabel(expected.slice(1), labels)}」`
        } else if (expected === '#RFID_UID') {
          valDesc = '填入任意有效卡号 (UID)'
        }
        return `${segs.join(' → ')} ${valDesc}`
      })
      return `「${anchor}」：${items.join('；')}`
    }
    default:
      return rule.note || rule.type
  }
}
