// 由 Mind+ 2.0.7 Python 积木模式导出的积木数据（docs/Mind+积木清单/数据/python/）生成行空板 M10 用的积木规格 public/mpblocks/js/spec_py.js。
// 只取积木的文字、参数、下拉选项、默认值、形状、颜色；生成 Python 代码是平台自己写的（见 js/codegen_py.js）。
// 用法：node scripts/mpblocks-spec-py.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.resolve(here, '../../docs/Mind+积木清单/数据/python')
const out = path.resolve(here, '../public/mpblocks/js/spec_py.js')
const read = (f) => JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8'))

const toolbox = read('toolbox.json')
const baseSymbols = read('base_symbols.json')
const EXT_FILES = {
  'ext-DFRobot-unihiker@0.0.3': 'ext_unihiker.json', 'ext-DFRobot-pinpongBase@0.0.2': 'ext_pinpongBase.json',
  'ext-DFRobot-pyMqtt@0.0.2': 'ext_pyMqtt.json', 'ext-DFRobot-DFR0067@0.0.2': 'ext_DFR0067.json',
  'ext-DFRobot-SER0006@0.0.2': 'ext_SER0006.json', 'ext-DFRobot-SEN0001@0.0.2': 'ext_SEN0001.json',
  'ext-DFRobot-FIT0352@0.0.2': 'ext_FIT0352.json'
}
const exts = {}
for (const [k, f] of Object.entries(EXT_FILES)) exts[k] = read(f)
const prefixOf = (type) => Object.keys(exts).find((p) => type.startsWith(p + '_'))
const extArgs = (type) => {
  const p = prefixOf(type)
  if (!p) return null
  const op = type.slice(p.length + 1)
  const b = exts[p].blocks.find((x) => x.opcode === op)
  return b ? b.arguments || {} : null
}

// 分类：导出时“更多”子分类都叫 “-更多”，按出现顺序归到前一个大分类
const MAIN = { '控制': 'control', '运算符': 'operators', '数字': 'numbers', '文本': 'texts', '变量': 'variables', '函数': 'myBlocks', 'Python': 'pythonBase',
  '行空板M10': 'unihiker', '-屏幕显示': 'unihiker_screen', '-鼠标键盘事件': 'unihiker_event', '-多线程': 'unihiker_thread', '-板载蜂鸣器': 'unihiker_buzzer', '-音频录放': 'unihiker_audio',
  'pinpong': 'pinpong', 'MQTT-py': 'pymqtt', 'DHT': 'dht', '舵机': 'servo', '超声波': 'sonar', '灯带': 'neopixel' }
const COLLECTIONS = { list: 'pylist', tuple: 'pytuple', dictionary: 'pydict', set: 'pyset' }

const seen = new Set()
const blocks = []
const menus = {}
let lastMain = ''
for (const it of toolbox) {
  const catName = it.cat.replace(/\n/g, '')
  let cat
  if (catName === '-更多') cat = lastMain + '_more'
  else { cat = MAIN[catName]; if (cat && !catName.startsWith('-')) lastMain = cat }
  cat = COLLECTIONS[it.type.split('_')[0]] || cat
  if (!cat) continue
  if (seen.has(it.type)) continue
  seen.add(it.type)
  const meta = extArgs(it.type) || {}
  const syms = baseSymbols[it.type] || {}
  const lines = [{ text: [], args: [] }]
  let icon = false
  const cur = () => lines[lines.length - 1]
  const addArg = (a) => { cur().args.push(a); cur().text.push('%' + cur().args.length) }
  for (const inp of it.inputs) {
    if (inp.type === 3) {
      lines.push({ text: ['%1'], args: [{ type: 'input_statement', name: inp.name }] })
      lines.push({ text: [], args: [] })
      continue
    }
    for (const f of inp.fields) {
      if (f.name == null) {
        if (typeof f.value === 'string' && f.value.startsWith('data:')) { icon = true; continue }
        if (typeof f.value === 'string' && /\.svg$/.test(f.value)) continue
        const t = (f.text || '').trim()
        if (t && t !== '?' && !(inp.name === 'ADD_DELETE_ROW' && t === '*')) cur().text.push(t)
        continue
      }
      if (f.name === 'SEPARATOR') continue
      if (/^MCNUMBER\d*$/.test(f.name)) {
        // Python 模式的变量（只有一种类型）
        addArg({ type: 'field_variable', name: f.name, variableTypes: ['mcnumber'], value: f.text })
      } else if (f.options) {
        addArg({ type: 'field_dropdown', name: f.name, options: f.options.filter((o) => !String(o[1]).endsWith('_ID')), value: f.value })
      } else {
        addArg({ type: 'field_input', name: f.name, value: f.value })
      }
    }
    if (inp.type === 1) {
      const a = { type: 'input_value', name: inp.name }
      const sh = inp.shadow
      if (sh) {
        const m = meta[inp.name] || {}
        const s = { type: sh.type, fields: {} }
        for (const f of sh.fields) {
          if (!f.name) continue
          s.fields[f.name] = f.value
          if (f.options && /menu_/.test(sh.type)) menus[sh.type] = { field: f.name, options: f.options }
        }
        const sym = (m.inputParams && m.inputParams.symbol) || syms[inp.name]
        if (sym) s.symbol = sym
        if (sh.type === 'text') s.quote = sym === '""' || it.type === 'data_textsrobotone' || (it.type === 'data_formatstring2f' && inp.name === 'STRING1')
        if (m.inputParams && m.inputParams.rangeMin != null) { s.min = m.inputParams.rangeMin; s.max = m.inputParams.rangeMax }
        if (/eventHeadInner/.test(sh.type)) s.label = sh.text
        // 老项目中的序列影子是文字框，继续按列表字面量解释。
        if (sh.type === 'list_init') { s.fields = {}; s.symbol = '[]' }
        a.shadow = s
      }
      addArg(a)
    }
  }
  const cleaned = lines.filter((l, i) => l.text.length || (i === 0))
  const stmts = it.inputs.filter((i) => i.type === 3).length
  blocks.push({
    type: it.type,
    cat,
    colour: it.colour,
    icon,
    shape: it.hat ? 'hat' : it.output ? (it.outputShape === 1 ? 'boolean' : 'reporter') : stmts ? (it.next ? 'c' : 'c_end') : it.next ? 'stack' : 'end',
    lines: cleaned.map((l) => ({ text: l.text.join(' '), args: l.args })),
  })
}

// ITtools 为行空板提供的积木。
blocks.push(
  { type: 'ittools_wifi_connect', cat: 'pywifi', colour: '#237B83', shape: 'stack',
    lines: [{ text: '启动时连接 Wi-Fi 名称 %1 密码 %2', args: [
      { type: 'field_input', name: 'SSID', value: '' },
      { type: 'field_input', name: 'PASSWORD', value: '' }
    ] }] },
  { type: 'ittools_rfid_when_card_read', cat: 'rfid', colour: '#AF4B73', shape: 'hat',
    lines: [{ text: '当 RFID / NFC 读到卡片', args: [] }] },
  { type: 'ittools_rfid_card_id', cat: 'rfid', colour: '#AF4B73', shape: 'reporter',
    lines: [{ text: '读到的卡号', args: [] }] }
)

// DFR0231 的 Python 扩展库本地导出版本为 0.0.2。
const nfc = read('ext_DFR0231.json')
const nfcPrefix = 'ext-DFRobot-DFR0231@0.0.2_'
for (const [name, options] of Object.entries(nfc.menus)) {
  menus[nfcPrefix + 'menu_' + name] = { field: name, options: options.map(value => [value, value]), colour: nfc.color1 }
}
for (const item of nfc.blocks) {
  const args = []
  const text = item.text.replace('UID(srting)', 'UID(string)').replace(/\[(\w+)\]/g, (_, name) => {
    const input = item.arguments[name]
    let shadow
    if (input.menu) {
      shadow = { type: nfcPrefix + 'menu_' + input.menu, fields: { [input.menu]: input.defaultValue } }
    } else if (input.type === 'slider') {
      shadow = { type: 'math_nfc_byte', fields: { NUM: input.defaultValue } }
    } else {
      shadow = { type: 'text', fields: { TEXT: input.defaultValue }, quote: true, symbol: input.inputParams.symbol }
    }
    args.push({ type: 'input_value', name, shadow })
    return ' %' + args.length + ' '
  }).replace(/ +/g, ' ').trim()
  blocks.push({
    type: nfcPrefix + item.opcode, cat: 'rfid', colour: nfc.color1,
    shape: { command: 'stack', reporter: 'reporter', Boolean: 'boolean' }[item.blockType],
    lines: [{ text, args }]
  })
}

const head = '// 自动生成，不要手改：node scripts/mpblocks-spec-py.mjs（数据来自本机 Mind+ 2.0.7 的 Python 积木模式：行空板 M10、pinpong、MQTT-py、DHT、舵机、超声波、灯带、RFID/NFC）\n'
fs.writeFileSync(out, head + 'window.MP_SPEC_PY = ' + JSON.stringify({ blocks, menus }, null, 1) + ';\n')
console.log('blocks', blocks.length, 'menus', Object.keys(menus).length, '→', out)
