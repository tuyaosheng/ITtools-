import { describe, expect, it } from 'vitest'
import {
  buildAnchorPath,
  describeRule,
  diffStarterToRules,
  distributeScores,
  suggestRulesForBlock,
  type MpProject
} from '../mpRuleBuilder'

function makeNfcStarter(): MpProject {
  return {
    targets: [{
      blocks: {
        start1: { opcode: 'start', next: 'nfc_init', parent: null, inputs: {}, fields: {}, topLevel: true },
        nfc_init: { opcode: 'ext-DFRobot-DFR0231@0.0.2_initSerialNfcIIC', next: 'loop1', parent: 'start1', inputs: {}, fields: {} },
        loop1: { opcode: 'control_forever', next: null, parent: 'nfc_init', inputs: { SUBSTACK: [2, 'if_scan'] }, fields: {} },
        scan1: { opcode: 'ext-DFRobot-DFR0231@0.0.2_scanSerialNfc', next: null, parent: 'if_scan', inputs: {}, fields: {} },
        if_scan: { opcode: 'control_if_else_special', next: null, parent: 'loop1', inputs: { IF0: [2, 'scan1'], DO0: [2, 'set_uid'] }, fields: {} },
        set_uid: { opcode: 'data_setStringtomc', next: 'if_auth', parent: 'if_scan', inputs: { VALUE: [1, [10, '']] }, fields: { MCNUMBER: ['uid', 'v1.uid'] } },
        if_auth: { opcode: 'control_if_else', next: null, parent: 'set_uid', inputs: { SUBSTACK: [2, 'txt_open'], SUBSTACK2: [2, 'txt_deny'] }, fields: {} },
        txt_open: { opcode: 'ext-DFRobot-unihiker@0.0.3_updateObjectStringParams', next: null, parent: 'if_auth', inputs: { NAME: [1, [10, 'door_state']], VALUE: [1, [10, '门已打开']] }, fields: {} },
        txt_deny: { opcode: 'ext-DFRobot-unihiker@0.0.3_updateObjectStringParams', next: null, parent: 'if_auth', inputs: { NAME: [1, [10, 'door_state']], VALUE: [1, [10, '未授权']] }, fields: {} }
      }
    }]
  }
}

function makeNfcAnswer(): MpProject {
  const p = makeNfcStarter()
  const b = p.targets![0].blocks!
  b.read_uid = { opcode: 'ext-DFRobot-DFR0231@0.0.2_readSerialNfcUid', next: null, parent: 'set_uid', inputs: {}, fields: {} }
  b.set_uid.inputs!.VALUE = [3, 'read_uid', [10, '']]
  b.var_uid = { opcode: 'data_stringmc', next: null, parent: 'eq1', inputs: {}, fields: { MCNUMBER: ['uid', 'v1.uid'] } }
  b.eq1 = { opcode: 'operator_equals', next: null, parent: 'if_auth', inputs: { OPERAND1: [2, 'var_uid'], OPERAND2: [1, [10, '"b28a943"']] }, fields: {} }
  b.if_auth.inputs!.CONDITION = [2, 'eq1']
  b.txt_open.next = 'servo_open'
  b.servo_open = { opcode: 'ext-DFRobot-SER0006@0.0.2_setServo', next: 'wait_3', parent: 'txt_open', inputs: { Servo: [1, [10, 'servo1']], Deg: [1, [8, '180']] }, fields: {} }
  b.wait_3 = { opcode: 'control_wait', next: 'servo_close', parent: 'servo_open', inputs: { DURATION: [1, [5, '3']] }, fields: {} }
  b.servo_close = { opcode: 'ext-DFRobot-SER0006@0.0.2_setServo', next: 'txt_close', parent: 'wait_3', inputs: { Servo: [1, [10, 'servo1']], Deg: [1, [8, '0']] }, fields: {} }
  b.txt_close = { opcode: 'ext-DFRobot-unihiker@0.0.3_updateObjectStringParams', next: null, parent: 'servo_close', inputs: { NAME: [1, [10, 'door_state']], VALUE: [1, [10, '门已关闭']] }, fields: {} }
  return p
}

describe('mpRuleBuilder', () => {
  it('builds exact context-anchored path for nested servo reset block', () => {
    const answer = makeNfcAnswer()
    const blocks = answer.targets![0].blocks!
    const anchored = buildAnchorPath(blocks, 'servo_close', 'Deg')
    expect(anchored.anchorOpcode).toBe('control_if_else')
    expect(anchored.path).toBe('SUBSTACK:updateObjectStringParams.next:setServo.next:control_wait.next:setServo.Deg')
  })

  it('suggests plain-Chinese candidates when clicking a block', () => {
    const answer = makeNfcAnswer()
    const cands = suggestRulesForBlock(answer, 'set_uid')
    expect(cands.some(c => c.rule.type === 'MP_INPUT' && c.rule.param3 === '@readSerialNfcUid')).toBe(true)

    const ifCands = suggestRulesForBlock(answer, 'if_auth')
    const combo = ifCands.find(c => c.rule.param2 === 'CONDITION:operator_equals.OPERAND1;CONDITION:operator_equals.OPERAND2')
    expect(combo).toBeTruthy()
    expect(combo?.rule.param3).toBe('@data_stringmc;"b28a943"')
    expect(combo?.supportsUidWildcard).toBe(true)
  })

  it('diffs starter vs answer and generates all 6 expected scoring points totaling 100', () => {
    const starter = makeNfcStarter()
    const answer = makeNfcAnswer()
    const recs = diffStarterToRules(starter, answer)
    expect(recs.length).toBe(6)
    expect(recs.reduce((s, r) => s + r.rule.score, 0)).toBe(100)
    expect(recs.some(r => r.rule.param3 === '@readSerialNfcUid')).toBe(true)
    expect(recs.some(r => r.rule.param3 === '@data_stringmc;"b28a943"')).toBe(true)
    expect(recs.some(r => r.rule.param3 === '180')).toBe(true)
    expect(recs.some(r => r.rule.param3 === '3')).toBe(true)
    expect(recs.some(r => r.rule.param3 === '0')).toBe(true)
    expect(recs.some(r => r.rule.param3 === '门已关闭')).toBe(true)
  })

  it('describes MP_* rules in clear Chinese', () => {
    expect(describeRule({
      type: 'MP_INPUT',
      param1: 'control_if_else',
      param2: 'CONDITION:operator_equals.OPERAND2',
      param3: '#RFID_UID',
      score: 25
    })).toContain('任意有效卡号')

    expect(describeRule({
      type: 'MP_INPUT',
      param1: 'data_setStringtomc',
      param2: 'VALUE',
      param3: '@readSerialNfcUid',
      score: 25
    })).toContain('读取RFID/NFC模块 UID')

    expect(describeRule({
      type: 'MP_HAS_BLOCK',
      param1: 'readSerialNfcUid|setServo',
      param2: '1',
      score: 20
    })).toContain('读取RFID/NFC模块 UID')
  })

  it('distributes 100 points cleanly', () => {
    expect(distributeScores(4, 100)).toEqual([25, 25, 25, 25])
    expect(distributeScores(6, 100)).toEqual([20, 20, 15, 15, 15, 15])
    expect(distributeScores(3, 100).reduce((a, b) => a + b, 0)).toBe(100)
  })
})
