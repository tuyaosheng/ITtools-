// 积木 → 行空板 M10 的 Python（和 Mind+ 2.0.7 Python 积木模式生成的代码一样：同样的分段、import、变量名、写法）。
// 积木的意思照 Mind+ 导出的每块积木的代码（docs/Mind+积木清单/数据/python/codes.json）；代码是平台自己写的。
// opts.sim：给模拟器跑的版本（等待改 await、循环每圈让一下、函数改成协程、主程序包进 _main）。
(function () {
  'use strict';
  var UNI = 'ext-DFRobot-unihiker@0.0.3_';
  var IND = '    ';
  var ORDER_ATOMIC = 0, ORDER_UNARY_POSTFIX = 1, ORDER_UNARY_PREFIX = 2, ORDER_MULTIPLICATIVE = 3, ORDER_ADDITIVE = 4,
    ORDER_RELATIONAL = 6, ORDER_LOGICAL_AND = 11, ORDER_NONE = 99;

  function indentCode(first, content) {
    return first + '\n' + String(content).split('\n').map(function (l) { return IND + l; }).join('\n');
  }
  function shortType(t) { return t.replace(/^(ext|dev)-[^_]+@[\d.]+_/, ''); }
  function specShadow(parentType, input) {
    var info = window.MP_BLOCK_INFO && window.MP_BLOCK_INFO[parentType];
    if (!info) return null;
    for (var i = 0; i < info.lines.length; i++) {
      for (var k = 0; k < info.lines[i].args.length; k++) {
        var a = info.lines[i].args[k];
        if (a.name === input && a.shadow) return a.shadow;
      }
    }
    return null;
  }
  // “合并”“格式化字符串 %”里的文字框都按字符串（带引号）
  function dynQuoted(type, input) { return type === 'data_textsrobotone' || (type === 'data_formatstring2f' && input === 'STRING1'); }
  function escStr(s) { return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"'); }
  function isNum(s) { return s !== '' && s != null && !isNaN(Number(s)); }
  function dictionaryKeyInput(type, input) {
    return (type === 'dictionary_init' && /^DICTIONARY_KEY_\d+$/.test(input)) ||
      (/^dictionary_(isInclude|getValue|setValue|deleteKey)$/.test(type) && input === 'KEY');
  }
  function dictionaryLiteral(type, input, value, opts) {
    var key = dictionaryKeyInput(type, input);
    var dictValue = (type === 'dictionary_init' && /^DICTIONARY_VALUE_\d+$/.test(input)) ||
      (type === 'dictionary_setValue' && input === 'VALUE');
    if (!key && !dictValue) return null;
    var source = String(value);
    var trimmed = source.trim();
    if ((key && !trimmed) || (opts && (key ? opts.dictionaryKeysText : opts.dictionaryValuesText) === false)) {
      return key ? trimmed : source;
    }
    if (/^(["'])[\s\S]*\1$/.test(trimmed)) return trimmed;
    return JSON.stringify(key ? trimmed : source);
  }
  var UID_OUTPUT = '__ITTOOLS_RFID_UID__:';

  function Gen(ws, opts) {
    this.ws = ws;
    this.sim = !!(opts && opts.sim);
    this.options = opts;
    this.captureRfidUid = !!(opts && opts.captureRfidUid);
    this.prompts = [];
    this.imports = {};
    this.variables = {};
    this.staticFn = {};
    this.setupInit = [];
    this.setupCode = [];
    this.loopCode = [];
    this.events = {};
    this.custom = {};
    this.inline = {};
    this.hasForever = false;
    this.fnKey = null;
    this.fnTable = null;
    this.fnGlobals = {};
    this.varNames = {};
    this.warnings = [];
  }
  var G = Gen.prototype;

  // ---------------- 名字：中文转拼音，和 Mind+ 一样 ----------------
  G.name = function (text) {
    var key = String(text);
    if (this.varNames[key]) return this.varNames[key];
    var v = key;
    if (/[^a-zA-Z0-9_$]/.test(v)) {
      v = (window.MPPinyin ? window.MPPinyin(v) : v).replace(/;/g, '').replace(/&#x/g, '_');
    }
    if (v && !isNaN(Number(v.slice(0, 1)))) v = '_' + v;
    v = v.trim().replace(/\s/g, '_');
    var used = {};
    var self = this;
    Object.keys(this.varNames).forEach(function (k) { used[self.varNames[k]] = 1; });
    if (used[v]) { for (var i = 1; i < 100; i++) { if (!used[v + i]) { v = v + i; break; } } }
    this.varNames[key] = v;
    return v;
  };
  G.varOf = function (block, field) {
    var f = block.getField(field);
    return this.name(f ? f.getText() : 'my variable');
  };

  // ---------------- 收集代码的接口（和 Mind+ 的生成器一样）----------------
  G.addImport = function (code) { this.imports[code.replace(/ /g, '')] = code; };
  G.addVariable = function (id, code, cover) {
    if (!this.variables[id] || cover) this.variables[id] = code;
    if (this.fnKey) {
      var parts = code.split('=');
      if (parts.length === 2) this.fnGlobals[this.fnKey][parts[0].trim()] = 1;
    }
  };
  G.addFunction = function (code) {
    var m = /def\s+([a-zA-Z_]\w*\s*\([^)]*\))\s*:/.exec(code);
    if (m && !this.staticFn[m[1]]) this.staticFn[m[1]] = code;
  };
  G.addInit = function (id, code, priority, cover) {
    priority = priority || 0;
    var t = this.setupInit.filter(function (x) { return x.id === id; })[0];
    if (t && !cover) return;
    if (t) { t.code = code; t.priority = priority; } else this.setupInit.push({ id: id, code: code, priority: priority });
  };
  G.addInlineCode = function (id, code) {
    if (this.fnKey) {
      var k = id + '_' + this.fnKey;
      if (this.inline[k]) return;
      this.inline[k] = 1;
      this.fnTable[this.fnKey].splice(1, 0, code);
      return;
    }
    var k2 = id + (this.hasForever ? '_loop' : '_setup');
    if (this.inline[k2]) return;
    this.inline[k2] = 1;
    (this.hasForever ? this.loopCode : this.setupCode).push(code);
  };
  G.formatColor = function (p) {
    if (p.parType === 'colour_picker' || p.parType === 'colour_palette') return '"' + String(p.code || '').replace(/^0x/i, '#') + '"';
    return p.code;
  };

  // ---------------- 参数 ----------------
  G.shadowCode = function (b, parentType, inputName) {
    var t = b.type;
    var f0 = function () {
      var fr = b.inputList[0] && b.inputList[0].fieldRow[0];
      return fr ? fr.getValue() : '0';
    };
    if (/^math_/.test(t)) { var tx = b.inputList[0].fieldRow[0].getText(); return tx === '' ? '0' : tx; }
    if (t === 'colour_palette' || t === 'colour_picker') return String(b.getFieldValue('COLOUR') || '#FF7D00').toUpperCase().replace('#', '0x');
    if (t === 'text' || t === 'mp_text_q') {
      var v = b.getFieldValue('TEXT') || '';
      var dictionary = dictionaryLiteral(parentType, inputName, v, this.options);
      if (dictionary !== null) return dictionary;
      var sp = specShadow(parentType, inputName);
      var sym = t === 'mp_text_q' || dynQuoted(parentType, inputName) ? '""' : (sp && sp.symbol) || '';
      if (sym === '""') return '"' + (isNum(v) ? v : escStr(v)) + '"';
      if (sym === '[]') return '[' + v + ']';
      if (sym === '()') return '(' + v + ')';
      if (sym === '{}') return '{' + v + '}';
      return v;
    }
    if (t === 'form_settings' || t === 'mqtt_settings') {
      try { return JSON.parse(b.getFieldValue(t === 'form_settings' ? 'FORM_SETTINGS' : 'MQTT')); } catch (e) { return {}; }
    }
    return f0();
  };
  G.valueToCode = function (b, parentType, inputName) {
    if (!b) return '';
    var code;
    var isArg = b.type === 'argument_reporter_string_number' || b.type === 'argument_reporter_boolean';
    if (isArg) return this.name(b.getFieldValue('VALUE'));
    if (!b.isShadow() || b.type === 'list_init' || /_eventHeadInner_$/.test(b.type)) {
      var r = this.blockToCode(b);
      if (Array.isArray(r)) {
        code = r[0];
        var inner = r[1];
        if (code !== '' && code != null && ORDER_UNARY_POSTFIX <= inner) code = '(' + code + ')';
      } else code = r;
      var next = b.getNextBlock();
      var nc = next ? this.valueToCode(next, parentType, inputName) : '';
      return code + (nc && code ? '\n' : '') + nc;
    }
    return this.shadowCode(b, parentType, inputName);
  };
  G.params = function (block) {
    var p = {};
    var self = this;
    block.inputList.forEach(function (inp) {
      var name = inp.name;
      if (name && name !== '_TEMP_COLLAPSED_INPUT') {
        p[name] = { code: '', parType: undefined };
        if (inp.type === Blockly.INPUT_VALUE && inp.connection && inp.connection.check_ && inp.connection.check_.length === 1 && inp.connection.check_[0] === 'Boolean') {
          p[name] = { code: false, parType: 'bool' };
        }
        var t = block.getInputTargetBlock(name);
        if (t) p[name] = { code: self.valueToCode(t, block.type, name), parType: t.type === 'mp_text_q' ? 'text' : t.type };
      }
      inp.fieldRow.forEach(function (f) {
        if (f.name && f.SERIALIZABLE !== false) p[f.name] = { code: block.getFieldValue(f.name), parType: 'menu' };
      });
    });
    return p;
  };

  // ---------------- 积木 → 代码 ----------------
  G.blockToCode = function (block) {
    if (!block || block.disabled) return '';
    if (block.type === 'start') return '';
    var fn = GEN[block.type] || GEN[shortType(block.type)];
    if (!fn) {
      this.warnings.push('不认识的积木：' + block.type);
      return block.outputConnection ? ['None', ORDER_ATOMIC] : '';
    }
    var code = fn.call(this, block, this.params(block), this);
    if (code == null) code = '';
    if (block.type !== 'control_if_else_special' && block.outputConnection && !Array.isArray(code)) code = [code, ORDER_ATOMIC];
    if (!Array.isArray(code)) {
      var cm = block.getCommentText && block.getCommentText();
      if (cm && code) code = '# ' + cm.split('\n').join('\n# ') + '\n' + code;
    }
    return code;
  };
  G.sub = function (p) { return (p && p.code) || 'pass'; };
  // 模拟运行：循环体前面加一句让步
  G.loopBody = function (p) {
    var c = (p && p.code) || '';
    if (this.sim) return 'await _tick()' + (c ? '\n' + c : '');
    return c || 'pass';
  };

  // ---------------- 各个积木 ----------------
  var GEN = {};
  // 控制
  GEN.control_wait = function (b, p) {
    if (this.sim) return 'await _sleep(' + p.DURATION.code + ')';
    this.addImport('import time');
    return 'time.sleep(' + p.DURATION.code + ')';
  };
  GEN.control_wait_until = function (b, p) {
    return indentCode('while not (' + (p.CONDITION.code || 'False') + '):', this.sim ? 'await _sleep(0.01)' : 'pass');
  };
  GEN.control_repeat = function (b, p) { return indentCode('for index in range(' + p.TIMES.code + '):', this.loopBody(p.SUBSTACK)); };
  GEN.control_repeat_until = function (b, p) { return indentCode('while not (' + (p.CONDITION.code || 'False') + '):', this.loopBody(p.SUBSTACK)); };
  GEN.control_forever = function (b, p) { return indentCode('while True:', this.loopBody(p.SUBSTACK)); };
  GEN.control_if_else = function (b, p) {
    return indentCode('if ' + (p.CONDITION.code || 'False') + ':', this.sub(p.SUBSTACK)) + '\n' + indentCode('else:', this.sub(p.SUBSTACK2));
  };
  GEN.control_if_else_special = function (b, p) {
    var code = '';
    for (var i = 0; p['IF' + i]; i++) {
      var cond = p['IF' + i].code || 'False';
      code += indentCode((i ? '\nelif ' : 'if ') + cond + ':', p['DO' + i] ? (p['DO' + i].code || 'pass') : 'pass');
    }
    if (p.ELSE) code += indentCode('\nelse:', p.ELSE.code || 'pass');
    return code;
  };
  GEN.control_loop_breakcontinue = function (b, p) { return String(p.LIST1.code); };
  GEN.control_for = function (b, p) {
    var n = this.varOf(b, 'MCNUMBER');
    this.addVariable(n, n + ' = 0', true);
    return indentCode('for ' + n + ' in range(' + p.MIN.code + ', ' + p.MAX.code + ', ' + p.STEP.code + '):', this.loopBody(p.SUBSTACK));
  };
  GEN.control_for_from_sequence = function (b, p) {
    var n = this.varOf(b, 'MCNUMBER');
    this.addVariable(n, n + ' = 0', true);
    return indentCode('for ' + n + ' in ' + p.SEQUENCE.code + ':', this.loopBody(p.SUBSTACK));
  };
  GEN.control_try_except = function (b, p) { return indentCode('try:', this.sub(p.SUBSTACK)) + '\n' + indentCode('except:', this.sub(p.SUBSTACK2)); };
  GEN.control_try_except_finally = function (b, p) {
    return indentCode('try:', this.sub(p.SUBSTACK)) + '\n' + indentCode('except:', this.sub(p.SUBSTACK2)) + '\n' + indentCode('finally:', this.sub(p.SUBSTACK3));
  };
  // 运算符
  GEN.operator_add = function (b, p) { return [p.NUM1.code + ' + ' + p.NUM2.code, ORDER_ADDITIVE]; };
  GEN.operator_subtract = function (b, p) { return [p.NUM1.code + ' - ' + p.NUM2.code, ORDER_ADDITIVE]; };
  GEN.operator_multiply = function (b, p) { return [p.NUM1.code + ' * ' + p.NUM2.code, ORDER_MULTIPLICATIVE]; };
  GEN.operator_divide = function (b, p) { return [p.NUM1.code + ' / ' + p.NUM2.code, ORDER_MULTIPLICATIVE]; };
  [['operator_lt', '<'], ['operator_lt_equals', '<='], ['operator_equals', '=='], ['operator_gt_equals', '>='], ['operator_gt', '>']].forEach(function (o) {
    GEN[o[0]] = function (b, p) { return [p.OPERAND1.code + o[1] + p.OPERAND2.code, ORDER_RELATIONAL]; };
  });
  GEN.operator_nums_caculate = function (b, p) {
    var op = p.OPERATOR.code === '×' ? '*' : p.OPERATOR.code === '÷' ? '/' : p.OPERATOR.code;
    return ['(' + p.NUM1.code + op + p.NUM2.code + ')', ORDER_ATOMIC];
  };
  GEN.operator_and = function (b, p) { return [(p.OPERAND1.code || 'False') + ' and ' + (p.OPERAND2.code || 'False'), ORDER_LOGICAL_AND]; };
  GEN.operator_or = function (b, p) { return [(p.OPERAND1.code || 'False') + ' or ' + (p.OPERAND2.code || 'False'), ORDER_LOGICAL_AND]; };
  GEN.operator_not = function (b, p) { return ['not ' + (p.OPERAND.code || 'False'), ORDER_UNARY_PREFIX]; };
  GEN.control_truefalse = function (b, p) { return [p.LIST1.code === 'true' ? 'True' : 'False', ORDER_ATOMIC]; };
  GEN.control_none = function () { return ['None', ORDER_ATOMIC]; };
  GEN.operator_lengthnew = function (b, p) { return ['len(' + p.STRING.code + ')', ORDER_ATOMIC]; };
  GEN.operator_maxmin = function (b, p) { return [p.LIST1.code + '(' + p.STRING.code + ')', ORDER_ATOMIC]; };
  function op3(v, parType, dflt) {
    if (parType === 'text') { if (v === '') v = dflt; }
    return v;
  }
  GEN.operator_value_is_true = function (b, p) { return ['bool(' + op3(p.OPERAND1.code, p.OPERAND1.parType, 'False') + ')', ORDER_ATOMIC]; };
  GEN.operator_value_type = function (b, p) { return ['type(' + op3(p.OPERAND1.code, p.OPERAND1.parType, 'None') + ')', ORDER_ATOMIC]; };
  GEN.operator_value_type_is = function (b, p) { return ['type(' + op3(p.OPERAND1.code, p.OPERAND1.parType, 'None') + ') == ' + p.LIST1.code, ORDER_RELATIONAL]; };
  GEN.operator_caculate_result = function (b, p) { return ['eval(' + p.OPERAND1.code + ')', ORDER_ATOMIC]; };
  // 数字
  GEN.data_num_input = function (b, p) { return [String(p.NUM1.code), ORDER_ATOMIC]; };
  function mathOp(g, op, num) {
    switch (op) {
      case 'abs': return ['abs(' + num + ')', ORDER_UNARY_POSTFIX];
      case 'floor': return ['math.floor(' + num + ')', ORDER_UNARY_POSTFIX];
      case 'ceiling': return ['math.ceil(' + num + ')', ORDER_UNARY_POSTFIX];
      case 'round': return ['round(' + num + ')', ORDER_UNARY_POSTFIX];
      case 'sqrt': return ['math.sqrt(' + num + ')', ORDER_UNARY_POSTFIX];
      case 'sin': return ['math.sin(math.radians(' + num + '))', ORDER_UNARY_POSTFIX];
      case 'cos': return ['math.cos(math.radians(' + num + '))', ORDER_UNARY_POSTFIX];
      case 'tan': return ['math.tan(math.radians(' + num + '))', ORDER_UNARY_POSTFIX];
      case 'asin': return ['math.asin(' + num + ')', ORDER_MULTIPLICATIVE];
      case 'acos': return ['math.acos(' + num + ')', ORDER_MULTIPLICATIVE];
      case 'atan': return ['math.atan(' + num + ')', ORDER_MULTIPLICATIVE];
      case 'ln': return ['math.log(' + num + ')', ORDER_UNARY_POSTFIX];
      case 'log': return ['math.log10(' + num + ')', ORDER_MULTIPLICATIVE];
      case 'e ^': return ['math.exp(' + num + ')', ORDER_UNARY_POSTFIX];
      case '10 ^': return ['math.pow(10, ' + num + ')', ORDER_UNARY_POSTFIX];
      case '-': return [String(num).indexOf('-') !== -1 ? '-(' + num + ')' : '-' + num, ORDER_ATOMIC];
      case 'int': return ['int(' + num + ')', ORDER_UNARY_POSTFIX];
      case 'float': return ['float(' + num + ')', ORDER_UNARY_POSTFIX];
      default: return ['abs(' + num + ')', ORDER_UNARY_POSTFIX];
    }
  }
  GEN.data_mathop_specially = function (b, p) { if (p.OPERATOR.code !== 'abs') this.addImport('import math'); return mathOp(this, p.OPERATOR.code, p.NUM.code); };
  GEN.data_mathop = function (b, p) { if (p.OPERATOR.code !== 'abs') this.addImport('import math'); return mathOp(this, p.OPERATOR.code, p.NUM.code); };
  GEN.data_special_num = function (b, p) {
    this.addImport('import math');
    var m = { 'π': 'math.pi', e: 'math.e', 'φ': '(1 + math.sqrt(5)) / 2', 'sqrt(2)': 'math.sqrt(2)', 'sqrt(½)': 'math.sqrt(1.0 / 2)', '∞': "float('inf')" };
    return [m[p.OPERATOR.code] || p.OPERATOR.code, ORDER_ATOMIC];
  };
  GEN.data_random_decimal = function () {
    this.addImport('import time'); this.addImport('import random');
    this.addInit('random.seed', 'random.seed(time.localtime())', 9);
    return ['random.random()', ORDER_ATOMIC];
  };
  GEN.data_nums_type = function (b, p) {
    var m = { 'is even': '% 2 == 0', 'is odd': '% 2 == 1', 'is int': '% 1 == 0', 'is positive': '> 0', 'is negative': '< 0' };
    return [p.NUM1.code + ' ' + (m[p.OPERATOR.code] || p.OPERATOR.code), ORDER_ATOMIC];
  };
  GEN.data_save2decimal = function (b, p) { return ['round(' + p.NUM1.code + ',' + (p.NUM2.code || '') + ')', ORDER_ATOMIC]; };
  GEN.data_list_caculate = function (b, p) {
    var c = p.OPERATOR.code, o = p.OPERAND1.code;
    if (c === 'sum of the numbers in the list') return ['sum(' + o + ')', ORDER_ATOMIC];
    if (c === 'minimum value in list') return ['min(' + o + ')', ORDER_ATOMIC];
    if (c === 'maximum value in the list') return ['max(' + o + ')', ORDER_ATOMIC];
    if (c === 'average in list') { this.addFunction('def math_mean(myList):\n\treturn float(sum(myList)) / len(myList)'); return ['math_mean(' + o + ')', ORDER_ATOMIC]; }
    if (c === 'number of digits in the list') {
      this.addFunction('def math_median(myList):\n\tlocalList = sorted(myList)\n\tif not localList: return\n\tif len(localList) % 2 == 0:\n\t\treturn (localList[len(localList) // 2 - 1] + localList[len(localList) // 2]) / 2.0\n\telse:\n\t\treturn localList[(len(localList) - 1) // 2]');
      return ['math_median(' + o + ')', ORDER_ATOMIC];
    }
    if (c === 'list mode') {
      this.addFunction('def math_modes(some_list):\n\tmodes = []\n\tcounts = []\n\tmaxCount = 1\n\tfor item in some_list:\n\t\tfound = False\n\t\tfor count in counts:\n\t\t\tif count[0] == item:\n\t\t\t\tcount[1] += 1\n\t\t\t\tmaxCount = max(maxCount, count[1])\n\t\t\t\tfound = True\n\t\tif not found:\n\t\t\tcounts.append([item, 1])\n\tfor counted_item, item_count in counts:\n\t\tif item_count == maxCount:\n\t\t\tmodes.append(counted_item)\n\treturn modes');
      return ['math_modes(' + o + ')', ORDER_ATOMIC];
    }
    if (c === 'standard deviation in the list') {
      this.addFunction('def math_standard_deviation(numbers):\n\tn = len(numbers)\n\tif n == 0: return\n\tmean = float(sum(numbers)) / n\n\tvariance = sum((x - mean) ** 2 for x in numbers) / n\n\treturn math.sqrt(variance)');
      this.addImport('import math');
      return ['math_standard_deviation(' + o + ')', ORDER_ATOMIC];
    }
    this.addImport('import random');
    return ['random.choice(' + o + ')', ORDER_ATOMIC];
  };
  GEN.data_random = function (b, p) {
    this.addImport('import random'); this.addImport('import time');
    return ['random.' + (p.TYPE.code === 'Integer' ? 'randint' : 'uniform') + '(' + p.FROM.code + ', ' + p.TO.code + ')', ORDER_MULTIPLICATIVE];
  };
  GEN.data_mod = function (b, p) { return ['(int(' + p.NUM1.code + ') % int(' + p.NUM2.code + '))', ORDER_MULTIPLICATIVE]; };
  GEN.data_quotient_int = function (b, p) { return [p.NUM1.code + '//' + p.NUM2.code, ORDER_ATOMIC]; };
  GEN.data_bin_negation = function (b, p) { return ['~' + (p.NUM1.code || '0'), ORDER_ATOMIC]; };
  GEN.data_int_to_string = function (b, p) {
    var t = { binary: 'bin', octal: 'oct', hex: 'hex' }[p.OPERATOR.code] || p.OPERATOR.code;
    return [t + '(' + (p.NUM1.code || '0') + ')', ORDER_ATOMIC];
  };
  GEN.data_binstr_to_int = function (b, p) {
    var t = { binary: '2', octal: '8', hex: '16' }[p.OPERATOR.code] || p.OPERATOR.code;
    return ['int(' + p.OPERAND1.code + ',' + t + ')', ORDER_ATOMIC];
  };
  GEN.data_int_to_byte = function (b, p) {
    this.addImport('import struct');
    var t = { 2: "'H'", 4: "'I'" }[p.OPERATOR.code] || p.OPERATOR.code;
    return ['struct.pack(' + t + ', ' + p.NUM1.code + ')', ORDER_ATOMIC];
  };
  GEN.data_int_to_ascii = function (b, p) { return ['chr(' + p.NUM1.code + ')', ORDER_ATOMIC]; };
  GEN.data_ascii_to_int = function (b, p) { return ['ord(' + p.OPERAND1.code + ')', ORDER_ATOMIC]; };
  GEN.data_str_to_int = function (b, p) { this.addImport('import binascii'); return ['binascii.hexlify(' + p.OPERAND1.code + '.encode())', ORDER_ATOMIC]; };
  GEN.data_hexstr_to_bin = function (b, p) { this.addImport('import binascii'); return ['binascii.unhexlify(' + p.OPERAND1.code + ')', ORDER_ATOMIC]; };
  GEN.data_str_to_base64 = function (b, p) { this.addImport('import binascii'); return ['binascii.b2a_base64(' + p.OPERAND1.code + '.encode())', ORDER_ATOMIC]; };
  GEN.data_base64_to_byte = function (b, p) { this.addImport('import binascii'); return ['binascii.a2b_base64(' + p.OPERAND1.code + ')', ORDER_ATOMIC]; };
  GEN.data_map = function (b, p) {
    this.addFunction('def numberMap(x, in_min, in_max, out_min, out_max):\n\treturn (x - in_min) * (out_max - out_min) / (in_max - in_min) + out_min\n');
    return ['numberMap(' + p.VALUE.code + ', ' + p.FROMLOW.code + ', ' + p.FROMHIGH.code + ', ' + p.TOLOW.code + ', ' + p.TOHIGH.code + ')', ORDER_UNARY_POSTFIX];
  };
  GEN.data_constrain = function (b, p) {
    this.addFunction('def constrain(amt,low,high):\n\treturn low if (amt)<(low) else (high if (amt)>(high) else (amt))\n');
    return ['constrain(' + p.VALUE.code + ', ' + p.MIN.code + ', ' + p.MAX.code + ')', ORDER_UNARY_POSTFIX];
  };
  // 文本
  GEN.data_inputstring = function (b, p) { return ['str(' + p.STRING1.code + ')', ORDER_UNARY_POSTFIX]; };
  GEN.data_formatstring2f = function (b, p) {
    var list = [];
    Object.keys(p).forEach(function (k) { if (/^INPUT_/.test(k)) list.push(p[k].code); });
    return [p.STRING1.code + '%(' + list.join(',') + ')', ORDER_UNARY_POSTFIX];
  };
  GEN.data_formatstring3 = function (b, p) { return [p.STRING1.code + '.format(' + p.OPERAND1.code + ')', ORDER_ATOMIC]; };
  GEN.data_text_escape = function (b, p) { return ['"' + p.TYPE.code + '"', ORDER_UNARY_POSTFIX]; };
  GEN.data_text_numorletter = function (b, p) {
    var t = { 'is number': 'isdigit', 'is letter': 'isalpha' }[p.TYPE.code] || p.TYPE.code;
    return [p.STRING1.code + '.' + t + '()', ORDER_ATOMIC];
  };
  GEN.data_text_isnone = function (b, p) { return ['not len(' + p.STRING1.code + ')', ORDER_UNARY_POSTFIX]; };
  GEN.data_text_length = function (b, p) { return ['len(' + p.STRING1.code + ')', ORDER_ATOMIC]; };
  GEN.data_textsrobotone = function (b, p) {
    var parts = [];
    Object.keys(p).forEach(function (k) { if (/^INPUT_/.test(k)) parts.push('str(' + p[k].code + ')'); });
    return [parts.join(' + '), ORDER_UNARY_POSTFIX];
  };
  GEN.data_textsrobotfour = function (b, p) { return [p.STRING1.code + '.find(' + p.STRING2.code + ')!=-1', ORDER_UNARY_POSTFIX]; };
  GEN.data_textsrobottwo = function (b, p) { return [p.LETTER.code + '[' + p.STRING.code + ']', ORDER_UNARY_POSTFIX]; };
  GEN.data_textsrobotseven = function (b, p) {
    var n1 = p.LIST.code === 'first' ? '' : (parseInt(p.STRING2.code, 10) === 0 ? '' : '-');
    var n2 = p.LIST1.code === 'first' ? '' : (parseInt(p.STRING3.code, 10) === 0 ? '' : '-');
    return [p.STRING1.code + '[' + n1 + p.STRING2.code + ':' + n2 + p.STRING3.code + ']', ORDER_UNARY_POSTFIX];
  };
  GEN.data_textsrobotsevenNew = function (b, p) {
    return [p.STRING2.code + (p.LIST1.code === 'first' ? '.find(' : '.rfind(') + p.STRING1.code + ')', ORDER_UNARY_POSTFIX];
  };
  GEN.data_stringToNum = function (b, p) { return [p.TYPE.code === 'Integer' ? 'int(float(' + p.STRING.code + '))' : 'float(' + p.STRING.code + ')', ORDER_UNARY_POSTFIX]; };
  GEN.data_numToASCII = function (b, p) { return ['chr(' + p.NUM.code + ')', ORDER_UNARY_POSTFIX]; };
  GEN.data_stringToASCII = function (b, p) { return ['ord(' + p.STRING.code + ')', ORDER_ATOMIC]; };
  GEN.data_numToString = function (b, p) { return ['str(' + p.NUM.code + ')', ORDER_UNARY_POSTFIX]; };
  // 变量
  function collectionVar(gen, block, defaultValue, field) {
    var name = gen.varOf(block, field || 'MCNUMBER');
    gen.addVariable(name, name + ' = ' + defaultValue, gen.variables[name] === name + ' = 0');
    return name;
  }
  function listVar(gen, b, field) { return collectionVar(gen, b, '[]', field); }
  function tupleVar(gen, b) { return collectionVar(gen, b, '()'); }
  function dictVar(gen, b) { return collectionVar(gen, b, '{}'); }
  function setVar(gen, b, field) { return collectionVar(gen, b, 'set()', field); }
  function collectionItems(b, p) {
    var items = [];
    for (var i = 0; i < b.count_; i++) items.push(p['INPUT_' + i].code || 'None');
    return items;
  }
  function collectionRange(gen, name, p) {
    gen.addFunction([
      'def list_tuple_range(v, s, sn, e, en):',
      '  s = not s if sn < 0 else s',
      '  e = not e if en < 0 else e',
      '  sn = abs(sn); en = abs(en)',
      '  if sn >= len(v) or en >= len(v):',
      '    if type(v) == list:return []',
      '    else: return ()',
      '  if not s: sn = len(v) - sn - 1',
      '  if not e: en = len(v) - en - 1',
      '  if en <= sn: return v[en:sn+1]',
      '  else: return v[sn:en+1]'
    ].join('\n'));
    var first = p.TYPE1.code === '#' ? 'True' : 'False';
    var last = p.TYPE2.code === '#' ? 'True' : 'False';
    var start = p.NUM1.parType === 'math_number' ? parseInt(p.NUM1.code, 10) : p.NUM1.code || '0';
    var end = p.NUM2.parType === 'math_number' ? parseInt(p.NUM2.code, 10) : p.NUM2.code || '0';
    return ['list_tuple_range(' + [name, first, start, last, end].join(', ') + ')', ORDER_ATOMIC];
  }

  GEN.list_init = function (b, p) { return ['[' + collectionItems(b, p).join(',') + ']', ORDER_ATOMIC]; };
  GEN.list_clear = function (b) { return listVar(this, b) + '.clear()'; };
  GEN.list_getLength = function (b) { return ['len(' + listVar(this, b) + ')', ORDER_ATOMIC]; };
  GEN.list_isEmpty = function (b) { return ['not len(' + listVar(this, b) + ')', ORDER_UNARY_PREFIX]; };
  GEN.list_join = function (b, p) { return [(p.SYMBOL.code || '""') + '.join(' + listVar(this, b) + ')', ORDER_ATOMIC]; };
  GEN.list_split = function (b, p) { return [(p.TEXT.code || '""') + '.split(' + (p.SYMBOL.code || 'None') + ')', ORDER_ATOMIC]; };
  GEN.list_getValue = function (b, p) { return [listVar(this, b) + '[' + (p.INDEX.code || '0') + ']', ORDER_ATOMIC]; };
  GEN.list_getValueRange = function (b, p) { return collectionRange(this, listVar(this, b), p); };
  GEN.list_insert = function (b, p) { return listVar(this, b) + '.insert(' + (p.INDEX.code || '0') + ',' + (p.VALUE.code || 'None') + ')'; };
  GEN.list_setValue = function (b, p) { return listVar(this, b) + '[' + (p.INDEX.code || '0') + ']=' + (p.VALUE.code || 'None'); };
  GEN.list_delete = function (b, p) { return listVar(this, b) + '.pop(' + (p.INDEX.code || '0') + ')'; };
  GEN.list_append = function (b, p) { return listVar(this, b) + '.append(' + (p.APPEND.code || 'None') + ')'; };
  GEN.list_extend = function (b) { return listVar(this, b) + '.extend(' + listVar(this, b, 'MCNUMBER2') + ')'; };
  GEN.list_tupleToList = function (b, p) { return ['list(' + (p.CONTENT.code || '()') + ')', ORDER_ATOMIC]; };
  GEN.list_findIndex = function (b, p) { return [listVar(this, b) + '.index(' + (p.VALUE.code || 'None') + ')', ORDER_ATOMIC]; };
  GEN.list_sort = function (b, p) {
    this.addFunction([
      'def lists_sort(my_list, type, reverse):',
      '  def try_float(s):',
      '    try:',
      '      return float(s)',
      '    except (TypeError, ValueError):',
      '      return 0',
      '  key_funcs = {',
      '    "NUMERIC": try_float,',
      '    "TEXT": str,',
      '    "IGNORE_CASE": lambda s: str(s).lower()',
      '  }',
      '  key_func = key_funcs[type]',
      '  list_cpy = list(my_list)',
      '  return sorted(list_cpy, key=key_func, reverse=reverse)'
    ].join('\n'));
    return ['lists_sort(' + listVar(this, b) + ', "' + p.TYPE.code + '", ' + p.MODE.code + ')', ORDER_ATOMIC];
  };
  GEN.list_has = function (b, p) { return [(p.VALUE.code || 'None') + ' in ' + listVar(this, b), ORDER_RELATIONAL]; };

  GEN.tuple_init = function (b, p) {
    var items = collectionItems(b, p);
    return ['(' + items.join(',') + (items.length === 1 ? ',' : '') + ')', ORDER_ATOMIC];
  };
  GEN.tuple_minMaxLength = function (b, p) { return [p.TYPE.code + '(' + tupleVar(this, b) + ')', ORDER_ATOMIC]; };
  GEN.tuple_isInclude = function (b, p) { return [(p.STRING.code || 'None') + ' in ' + tupleVar(this, b), ORDER_RELATIONAL]; };
  GEN.tuple_getValue = function (b, p) { return [tupleVar(this, b) + '[' + (p.INDEX.code || '0') + ']', ORDER_ATOMIC]; };
  GEN.tuple_getValueRange = function (b, p) { return collectionRange(this, tupleVar(this, b), p); };
  GEN.tuple_listToTulpe = function (b, p) { return ['tuple(' + (p.LIST.code || '[]') + ')', ORDER_ATOMIC]; };

  GEN.dictionary_init = function (b, p) {
    var entries = [];
    for (var i = 0; i < b.count_; i++) {
      var key = p['DICTIONARY_KEY_' + i].code;
      if (key) entries.push(key + ':' + (p['DICTIONARY_VALUE_' + i].code || 'None'));
    }
    return ['{' + entries.join(',') + '}', ORDER_ATOMIC];
  };
  GEN.dictionary_isInclude = function (b, p) { return [(p.KEY.code || 'None') + ' in ' + dictVar(this, b), ORDER_RELATIONAL]; };
  GEN.dictionary_getValue = function (b, p) { return [dictVar(this, b) + '[' + (p.KEY.code || 'None') + ']', ORDER_ATOMIC]; };
  GEN.dictionary_setValue = function (b, p) { return dictVar(this, b) + '[' + (p.KEY.code || 'None') + ']=' + (p.VALUE.code || 'None'); };
  GEN.dictionary_deleteKey = function (b, p) { return 'del(' + dictVar(this, b) + '[' + (p.KEY.code || 'None') + '])'; };
  GEN.dictionary_clear = function (b) { return dictVar(this, b) + '.clear()'; };
  GEN.dictionary_getLength = function (b) { return ['len(' + dictVar(this, b) + ')', ORDER_ATOMIC]; };
  GEN.dictionary_list = function (b, p) { return ['list(' + dictVar(this, b) + '.' + p.TYPE.code + '())', ORDER_ATOMIC]; };

  GEN.set_init = function (b, p) {
    var items = collectionItems(b, p);
    return [items.length ? '{' + items.join(',') + '}' : 'set()', ORDER_ATOMIC];
  };
  GEN.set_initEmpty = function () { return ['set()', ORDER_ATOMIC]; };
  GEN.set_update = function (b, p) {
    var method = { '|': 'intersection_update', '&': 'update', '-': 'difference_update' }[p.TYPE.code];
    return setVar(this, b) + '.' + method + '(' + setVar(this, b, 'MCNUMBER2') + ')';
  };
  GEN.set_remove = function (b, p) { return setVar(this, b) + '.remove(' + (p.VALUE.code || 'None') + ')'; };
  GEN.set_clear = function (b) { return setVar(this, b) + '.clear()'; };
  GEN.set_copy = function (b) { return [setVar(this, b) + '.copy()', ORDER_ATOMIC]; };
  GEN.set_has = function (b, p) { return [(p.VALUE.code || 'None') + ' in ' + setVar(this, b), ORDER_RELATIONAL]; };
  GEN.set_updateValue = function (b, p) { return setVar(this, b) + '.update(' + (p.VALUE.code || '()') + ')'; };
  GEN.set_addValue = function (b, p) { return setVar(this, b) + '.add(' + (p.VALUE.code || 'None') + ')'; };
  GEN.set_isSubsetSuperset = function (b, p) { return [setVar(this, b) + '.' + p.TYPE.code + '(' + setVar(this, b, 'MCNUMBER2') + ')', ORDER_ATOMIC]; };
  GEN.set_intersectionUnionSetDifference = function (b, p) {
    return [setVar(this, b) + ' ' + p.TYPE.code + ' ' + setVar(this, b, 'MCNUMBER2'), ORDER_ADDITIVE];
  };
  GEN.set_length = function (b) { return ['len(' + setVar(this, b) + ')', ORDER_ATOMIC]; };
  GEN.set_pop = function (b) { return [setVar(this, b) + '.pop()', ORDER_ATOMIC]; };
  GEN.data_stringmc = function (b) {
    var n = this.varOf(b, 'MCNUMBER');
    this.addVariable(n, n + ' = 0', false);
    return [n, ORDER_ATOMIC];
  };
  GEN.data_setStringtomc = function (b, p) {
    var n = this.varOf(b, 'MCNUMBER');
    this.addVariable(n, n + ' = 0', true);
    return n + ' = ' + (p.VALUE.code === '' || p.VALUE.code == null ? '0' : p.VALUE.code);
  };
  // 函数（自定义模块）
  function procName(code) { var i = code.indexOf('%'); return (i !== -1 ? code.slice(0, i) : code).trim(); }
  GEN.procedures_definition = function (b) {
    var proto = b.getInputTargetBlock('custom_block');
    if (!proto) return '';
    var self = this;
    var args = (proto.displayNames_ || proto.argumentNames_ || []).map(function (n) { return self.name(n); });
    return (this.sim ? 'async ' : '') + 'def ' + this.name(procName(proto.getProcCode())) + '(' + args.join(', ') + '):';
  };
  GEN.procedures_call = function (b, p) {
    var parts = [];
    (b.argumentIds_ || []).forEach(function (id) { if (p[id] && p[id].code !== '') parts.push(p[id].code); });
    return (this.sim ? 'await ' : '') + this.name(procName(b.getProcCode())) + '(' + parts.join(', ') + ')';
  };
  // Python
  GEN.pythonBase_print = function (b, p) {
    if (this.captureRfidUid && p.TEXT.parType === DFR0231 + 'readSerialNfcUid') {
      return 'print(' + JSON.stringify(UID_OUTPUT) + ' + str(' + p.TEXT.code + '))';
    }
    return 'print(' + p.TEXT.code + ')';
  };
  GEN.pythonBase_print_with_end = function (b, p) { return 'print(' + p.TEXT.code + ',end=' + (p.END ? p.END.code : '""') + ',flush=True)'; };
  GEN.pythonBase_input = function (b, p) { return [(this.sim ? '(await _input(' : 'input(') + p.TEXT.code + (this.sim ? '))' : ')'), ORDER_ATOMIC]; };
  GEN.pythonBase_file_open = function (b, p) {
    var mode = { read: '"r"', write: '"w"', add: '"a"' }[p.TYPE.code];
    var h = mode ? mode + ', encoding=' + p.Format.code : 'r';
    return p.FileObj.code + ' = open(get_asset_path_by_name(' + p.FileName.code + '), ' + h + ')';
  };
  GEN.pythonBase_file_open_b = function (b, p) {
    var h = { readBit: '"rb"', writeBit: '"wb"', addBit: '"ab"' }[p.TYPE.code] || 'r';
    return p.FileObj.code + ' = open(get_asset_path_by_name(' + p.FileName.code + '), ' + h + ')';
  };
  GEN.pythonBase_file_close = function (b, p) { return p.FileName.code + '.close()'; };
  GEN.pythonBase_file_read = function (b, p) {
    var c = p.TYPE.code === 'all' ? 'read' : p.TYPE.code === 'line' ? 'readline' : 'readlines';
    return [p.FileName.code + '.' + c + '()', ORDER_ATOMIC];
  };
  GEN.pythonBase_file_write = function (b, p) { return p.FileName.code + '.write(' + p.Value.code + ')'; };
  GEN.pythonBase_get_time = function (b, p) {
    this.addImport('import datetime');
    var m = { year: 'year', month: 'month', day: 'day', hour: 'hour', minute: 'minute', second: 'second' };
    if (m[p.TYPE.code]) return ['datetime.datetime.now().' + m[p.TYPE.code], ORDER_ATOMIC];
    if (p.TYPE.code === 'day of week') return ['datetime.datetime.now().isoweekday()', ORDER_ATOMIC];
    if (p.TYPE.code === 'day of year') {
      this.addImport('import time');
      return ['int((int(time.mktime(time.strptime(f"{datetime.datetime.now().year}-{datetime.datetime.now().month}-{datetime.datetime.now().day}", "%Y-%m-%d"))) - int(time.mktime(time.strptime(f"{datetime.datetime.now().year}-01-01", "%Y-%m-%d")))) / 60 / 60 / 24 + 1)', ORDER_ATOMIC];
    }
    return ['', ORDER_ATOMIC];
  };
  GEN.pythonBase_get_time_format = function (b, p) {
    this.addImport('import time');
    var m = { 'hour:minute:second': '%H:%M:%S', 'hour:minute': '%H:%M', 'year/month/day': '%Y/%m/%d', 'year/month': '%Y/%m', 'year-month-day': '%Y-%m-%d', 'year/month/day hour:minute:second': '%Y/%m/%d %H:%M:%S' };
    return ['time.strftime("' + (m[p.TYPE.code] || '') + '")', ORDER_ATOMIC];
  };
  GEN.pythonBase_get_timestamp = function () { this.addImport('import time'); return ['time.time()', ORDER_ATOMIC]; };
  GEN.pythonBase_get_time_format_custom = function (b, p) { this.addImport('import time'); return ['time.strftime(' + p.formatStr.code + ')', ORDER_ATOMIC]; };

  // ---------------- 行空板 M10 ----------------
  function gui(g) { g.addImport('from unihiker import GUI'); g.addInit('initUnihiker', 'u_gui=GUI()', 9); }
  function board(g) { g.addImport('from pinpong.board import Board,Pin'); g.addImport('from pinpong.extension.unihiker import *'); g.addInit('defaultBoardSensorImport', 'Board().begin()', 9); }
  function audio(g) { g.addImport('from unihiker import Audio'); g.addInit('init_audio', 'u_audio = Audio()', 9); }
  function nm(p) { return p.NAME.code !== '' ? p.NAME.code + '=' : ''; }
  var U = {};
  U.showText = function (b, p) { gui(this); return nm(p) + 'u_gui.draw_text(text=' + p.TEXT.code + ',x=' + p.X.code + ',y=' + p.Y.code + ',font_size=' + p.FONTSIZE.code + ', color=' + this.formatColor(p.COLOR) + ')'; };
  U.showTextWithDigitalTubeStyle = function (b, p) { gui(this); return nm(p) + 'u_gui.draw_digit(text=' + p.TEXT.code + ',x=' + p.X.code + ',y=' + p.Y.code + ',font_size=' + p.FONTSIZE.code + ', color=' + this.formatColor(p.COLOR) + ')'; };
  U.showImage = function (b, p) { gui(this); return nm(p) + 'u_gui.draw_image(image=get_asset_path_by_name(' + p.IMG.code + '),x=' + p.X.code + ',y=' + p.Y.code + ')'; };
  U.showInsetLiveExpression = function (b, p) { gui(this); return nm(p) + 'u_gui.draw_emoji(emoji=' + p.EXPRESSION.code + ',x=' + p.X.code + ',y=' + p.Y.code + ',duration=' + p.DURATION.code + ')'; };
  U.addButtonClickFun = function (b, p) { gui(this); return nm(p) + 'u_gui.add_button(text=' + p.BUTTON.code + ',x=' + p.X.code + ',y=' + p.Y.code + ',w=' + p.WIDTH.code + ',h=' + p.HEIGHT.code + ',onclick=' + p.FUN.code + ')'; };
  U.showClock = function (b, p) { gui(this); return nm(p) + 'u_gui.draw_clock(x=' + p.X.code + ',y=' + p.Y.code + ',r=' + p.RADIUS.code + ',color=' + this.formatColor(p.COLOR) + ')'; };
  U.showClockWithFillStyle = function (b, p) { gui(this); return nm(p) + 'u_gui.fill_clock(x=' + p.X.code + ',y=' + p.Y.code + ',r=' + p.RADIUS.code + ',color=' + this.formatColor(p.COLOR1) + ',fill=' + this.formatColor(p.COLOR2) + ')'; };
  U.showQrCode = function (b, p) { gui(this); return nm(p) + 'u_gui.draw_qr_code(text=' + p.VALUE.code + ',x=' + p.X.code + ',y=' + p.Y.code + ',w=' + p.WIDTH.code + ')'; };
  U.drawLine = function (b, p) { gui(this); return nm(p) + 'u_gui.draw_line(x0=' + p.X1.code + ',y0=' + p.Y1.code + ',x1=' + p.X2.code + ',y1=' + p.Y2.code + ',width=' + p.LINEWIDTH.code + ',color=' + this.formatColor(p.COLOR) + ')'; };
  U.drawRectangle = function (b, p) { gui(this); return nm(p) + 'u_gui.draw_rect(x=' + p.X.code + ',y=' + p.Y.code + ',w=' + p.WIDTH.code + ',h=' + p.HEIGHT.code + ',width=' + p.LINEWIDTH.code + ',color=' + this.formatColor(p.COLOR) + ')'; };
  U.drawRectangleWithFillStyle = function (b, p) { gui(this); return nm(p) + 'u_gui.fill_rect(x=' + p.X.code + ',y=' + p.Y.code + ',w=' + p.WIDTH.code + ',h=' + p.HEIGHT.code + ',color=' + this.formatColor(p.COLOR) + ')'; };
  U.drawRoundRectangle = function (b, p) { gui(this); return nm(p) + 'u_gui.draw_round_rect(x=' + p.X.code + ',y=' + p.Y.code + ',w=' + p.WIDTH.code + ',h=' + p.HEIGHT.code + ',r=' + p.RADIUS.code + ',width=' + p.LINEWIDTH.code + ',color=' + this.formatColor(p.COLOR) + ')'; };
  U.drawRoundRectangleWithFillStyle = function (b, p) { gui(this); return nm(p) + 'u_gui.fill_round_rect(x=' + p.X.code + ',y=' + p.Y.code + ',w=' + p.WIDTH.code + ',h=' + p.HEIGHT.code + ',r=' + p.RADIUS.code + ',color=' + this.formatColor(p.COLOR) + ')'; };
  U.drawCircle = function (b, p) { gui(this); return nm(p) + 'u_gui.draw_circle(x=' + p.X.code + ',y=' + p.Y.code + ',r=' + p.RADIUS.code + ',width=' + p.LINEWIDTH.code + ',color=' + this.formatColor(p.COLOR) + ')'; };
  U.drawCircleWithFillStyle = function (b, p) { gui(this); return nm(p) + 'u_gui.fill_circle(x=' + p.X.code + ',y=' + p.Y.code + ',r=' + p.RADIUS.code + ',color=' + this.formatColor(p.COLOR) + ')'; };
  U.updateObjectNumberParams = function (b, p) { gui(this); return (p.NAME.code || '') + '.config(' + p.PARAMS.code + '=' + p.VALUE.code + ')'; };
  U.updateObjectNumbersParams = function (b, p) { return (p.NAME.code || '') + '.config(' + p.PARAMS1.code + '=' + p.VALUE1.code + ',' + p.PARAMS2.code + '=' + p.VALUE2.code + ')'; };
  U.updateObjectStringParams = function (b, p) { gui(this); return (p.NAME.code || '') + '.config(text=' + p.VALUE.code + ')'; };
  U.updateObjectColorPalette = function (b, p) { gui(this); return (p.NAME.code || '') + '.config(color=' + this.formatColor(p.COLOR) + ')'; };
  U.updateObjectColorRGB = function (b, p) { gui(this); return (p.NAME.code || '') + '.config(color=(' + p.RED.code + ',' + p.GREEN.code + ',' + p.BLUE.code + '))'; };
  U.updateObjectColorName = function (b, p) { gui(this); return (p.NAME.code || '') + '.config(color=' + this.formatColor(p.COLOR) + ')'; };
  U.updateObjectStandardPoint = function (b, p) { gui(this); return (p.NAME.code || '') + '.config(origin="' + p.POSITION.code + '")'; };
  U.updateTimeObjectValue = function (b, p) { gui(this); return (p.NAME.code || '') + '.config(h=' + p.HOUR.code + ',m=' + p.MINUTE.code + ',s=' + p.SECOND.code + ')'; };
  U.setObjClickFun = function (b, p) { gui(this); return (p.NAME.code || '') + '.config(onclick=' + p.FUNCTIONNAME.code + ')'; };
  U.whenClickTriggerFun = function (b, p) { gui(this); return (this.sim ? 'async ' : '') + 'def ' + p.FUNCTIONNAME.code + '():'; };
  U.updateImgObjSrc = function (b, p) { gui(this); return (p.IMG.code || '') + '.config(image=get_asset_path_by_name(' + p.SRC.code + '))'; };
  U.updateExpressionObjSrc = function (b, p) { gui(this); return (p.NAME.code || '') + '.config(emoji=' + p.EXPRESSION.code + ')'; };
  U.updateButtonStatus = function (b, p) { return p.BUTTON.code + '.config(state="' + p.STATUS.code + '")'; };
  U.updateObjectParamWithInput = function (b, p) { return p.OBJECT.code + '.config(' + p.KEY.code + '=' + p.VALUE.code + ')'; };
  U.updateObjectParamsWithInput = function (b, p) { return p.OBJECT.code + '.config(' + p.KEY1.code + '=' + p.VALUE1.code + ',' + p.KEY2.code + '=' + p.VALUE2.code + ')'; };
  U.removeObject = function (b, p) { return p.OBJECT.code + '.remove()'; };
  U.removeAllObject = function () { return 'u_gui.clear()'; };
  U.whenMouseMove = function () { gui(this); this.addInit('whenMouseMove', 'u_gui.on_mouse_move(mouse_move)'); return (this.sim ? 'async ' : '') + 'def mouse_move(x,y):'; };
  U.whenMouseMove_X_eventHeadInner_ = function () { return 'x'; };
  U.whenMouseMove_Y_eventHeadInner_ = function () { return 'y'; };
  U.whenButtonABPress = function (b, p) {
    gui(this);
    var ab = p.BUTTONAB.code;
    this.addInit('unihiker_whenButtonABPress_' + ab, 'u_gui.on_' + ab + '_click(on_button' + ab + '_click_callback)');
    return (this.sim ? 'async ' : '') + 'def on_button' + ab + '_click_callback():';
  };
  U.whenKeyboardPress = function (b, p) {
    gui(this);
    var k = p.KEYBOARD.code || '', k2 = k.replace(/[<>"']/g, '');
    this.addInit('unihiker_whenKeyboardPress_' + k2, 'u_gui.on_key_click(' + k + ', on_' + k2 + '_click_callback)');
    return (this.sim ? 'async ' : '') + 'def on_' + k2 + '_click_callback():';
  };
  U.numberKeyboard = function (b, p) { return ['"' + p.KEYBOARD.code + '"', ORDER_ATOMIC]; };
  U.otherKeyboard = function (b, p) { return ['"' + p.KEYBOARD.code + '"', ORDER_ATOMIC]; };
  U.waitForWhenButtonABPress = function (b, p) { gui(this); return (this.sim ? 'await ' : '') + 'u_gui.wait_' + p.BUTTONAB.code + '_click()'; };
  U.startThread = function (b, p) { gui(this); return p.THREAD.code + '=u_gui.start_thread(u_' + p.THREAD.code + '_function)'; };
  U.quitThread = function (b, p) { gui(this); return 'u_gui.stop_thread(' + p.THREAD.code + ')'; };
  U.whenThreadStart = function (b, p) { return (this.sim ? 'async ' : '') + 'def u_' + p.THREAD.code + '_function():'; };
  U.isButtonABPressed = function (b, p) { board(this); return ['(button_' + p.BUTTONAB.code + '.is_pressed()==True)', ORDER_ATOMIC]; };
  U.readAmbientLight = function () { board(this); return ['light.read()', ORDER_ATOMIC]; };
  U.readMicrophoneSound = function () { audio(this); return ['u_audio.sound_level()', ORDER_ATOMIC]; };
  U.readXYZSAcceleratedSpeed = function (b, p) { board(this); return ['accelerometer.get_' + p.XYZS.code + '()', ORDER_ATOMIC]; };
  U.readGyroscopeXYZ = function (b, p) { board(this); return ['gyroscope.get_' + p.XYZ.code + '()', ORDER_ATOMIC]; };
  U.playMusic = function (b, p) {
    board(this);
    var c = 'buzzer.play(buzzer.' + p.MUSIC.code + ',buzzer.' + p.REPEAT.code + ')';
    return this.sim ? 'await _buzz_play(buzzer.' + p.MUSIC.code + ',buzzer.' + p.REPEAT.code + ')' : c;
  };
  U.musicSetTempo = function (b, p) { board(this); return 'buzzer.set_tempo(' + p.TICKS.code + ',' + p.TEMPO.code + ')'; };
  U.setBuzzerFreq = function (b, p) {
    board(this);
    var beats = { '1/4': 1, '1/2': 2, '3/4': 3, 1: 4, '3/2': 6, 2: 8, 3: 12, 4: 16 }[p.BEAT.code] || 1;
    return (this.sim ? 'await _buzz_pitch(' : 'buzzer.pitch(') + p.NOTE.code + ',' + beats + ')';
  };
  U.backgroundSetBuzzerFreq = function (b, p) { board(this); return 'buzzer.pitch(' + p.NOTE.code + ')'; };
  U.buzzerSwitch = function () { board(this); return 'buzzer.stop()'; };
  // 引脚参数：下拉选的写成 Pin.Pxx；接了“行空板引脚”积木的取里面的 Pxx；接变量的直接用
  function pinOf(p, menuPart) {
    var u = p.PIN.code, l = u, pt = p.PIN.parType || '';
    if (pt.indexOf('unihikerPin') !== -1) { var m = /P\d+/.exec(u); u = m ? m[0] : u; l = 'Pin.' + u; }
    if (pt.indexOf(menuPart) !== -1) l = 'Pin.' + u;
    return { u: u, l: l, isVar: pt === 'data_stringmc' };
  }
  U.buzzerRedirect = function (b, p) {
    board(this);
    var u = p.PIN.code, pt = p.PIN.parType || '';
    if (pt.indexOf('unihikerPin') !== -1) u = 'Pin.' + /P\d+/.exec(u)[0];
    if (pt.indexOf('menu_getUnihikerBuzzerRedirect_Menu') !== -1) u = 'Pin.' + u;
    return 'buzzer.redirect(' + u + ')';
  };
  U.unihikerPin = function (b, p) {
    board(this);
    var u = p.PIN.code;
    if ((p.PIN.parType || '').indexOf('menu_getUnihikerPinMenu') !== -1) u = 'Pin.' + u;
    return ['Pin((' + u + '))', ORDER_ATOMIC];
  };
  function pinInit(g, b, kind, pin, suffix, mode) {
    var line = 'p_' + pin.u.toLowerCase() + '_' + suffix + '=Pin(' + pin.l + ', Pin.' + mode + ')';
    if (pin.isVar) g.addInlineCode(kind + pin.u + b.id, line);
    else g.addInit(kind + pin.u, line);
  }
  U.digitalRead = function (b, p) {
    board(this);
    var pin = pinOf(p, 'menu_getUnihikerDigitalPinRead_Menu');
    pinInit(this, b, 'digitalRead', pin, 'in', 'IN');
    return ['(p_' + pin.u.toLowerCase() + '_in.read_digital()==True)', ORDER_ATOMIC];
  };
  U.analogRead = function (b, p) {
    board(this);
    var pin = pinOf(p, 'menu_getUnihikerReadPinAdc_Menu');
    pinInit(this, b, 'analogRead', pin, 'analog', 'ANALOG');
    return ['p_' + pin.u.toLowerCase() + '_analog.read_analog()', ORDER_ATOMIC];
  };
  U.digitalWrite = function (b, p) {
    board(this);
    var pin = pinOf(p, 'menu_getUnihikerDigitalPinWrite_Menu');
    pinInit(this, b, 'digitalWrite', pin, 'out', 'OUT');
    return 'p_' + pin.u.toLowerCase() + '_out.write_digital(' + p.VALUE.code + ')';
  };
  U.analogWrite = function (b, p) {
    board(this);
    var pin = pinOf(p, 'menu_getUnihikerAnalogPinWrite_Menu');
    pinInit(this, b, 'analogWrite', pin, 'pwm', 'PWM');
    return 'p_' + pin.u.toLowerCase() + '_pwm.write_analog(' + p.VALUE.code + ')';
  };
  U.getRecord = function (b, p) { audio(this); return (this.sim ? 'await ' : '') + 'u_audio.record(get_asset_path_by_name(' + p.NAME.code + '),' + p.TIME.code + ')'; };
  U.getRecordBackground = function (b, p) { audio(this); return 'u_audio.start_record(get_asset_path_by_name(' + p.NAME.code + '))'; };
  U.stopRecordBackground = function () { audio(this); return 'u_audio.stop_record()'; };
  U.playAudio = function (b, p) { audio(this); return (this.sim ? 'await ' : '') + 'u_audio.play(get_asset_path_by_name(' + p.NAME.code + '))'; };
  U.startPlayAudioBackground = function (b, p) { audio(this); return 'u_audio.start_play(get_asset_path_by_name(' + p.NAME.code + '))'; };
  U.getBgAudioRemainingDuration = function () { audio(this); return ['u_audio.play_time_remain()', ORDER_ATOMIC]; };
  U.pauseBgAudio = function () { audio(this); return 'u_audio.pause_play()'; };
  U.continueBgAudio = function () { audio(this); return 'u_audio.resume_play()'; };
  U.stopBgAudio = function () { audio(this); return 'u_audio.stop_play()'; };
  Object.keys(U).forEach(function (k) { GEN[UNI + k] = U[k]; });

  // ---------------- pinpong 和外接传感器 / 执行器 ----------------
  var PP = 'ext-DFRobot-pinpongBase@0.0.2_';
  function ppPin(p) {
    var v = String(p.Pin.code).replace(/^"|"$/g, '');
    if (p.Pin.parType === 'data_stringmc') return v;
    return isNaN(Number(v)) ? 'Pin.' + v : v;
  }
  GEN[PP + 'pinpongInit'] = function (b, p) {
    this.addImport('from pinpong.board import Board');
    var o = p.Board.code || '';
    if (o === 'auto' || o === 'unihiker' || o === '') this.addInit('defaultBoardSensorImport', 'Board().begin()', 2);
    else this.addInit('defaultBoardSensorImport', 'Board("' + o + '").begin()', 2, true);
    return '';
  };
  GEN[PP + 'pinpongUpdateFirmware'] = function (b, p) {
    this.addImport('from pinpong.board import Board');
    var o = p.Board.code || '';
    if (o === 'auto' || o === 'unihiker' || o === '') this.addInit('defaultBoardSensorImport', 'Board().begin(True)', 2);
    else this.addInit('defaultBoardSensorImport', 'Board("' + o + '").begin(True)', 2, true);
    return '';
  };
  GEN[PP + 'pinInit'] = function (b, p) {
    this.addImport('from pinpong.board import Pin');
    var pin = ppPin(p), m = p.Mod.code;
    return p.Instance.code + ' = Pin(' + pin + (m === 'NULL' ? '' : ', Pin.' + m) + ')';
  };
  GEN[PP + 'readPinValue'] = function (b, p) { return p.Instance.code + '.read_digital()'; };
  GEN[PP + 'setPinValue'] = function (b, p) { return p.Instance.code + '.write_digital(' + (p.Value.code || '0') + ')'; };
  GEN[PP + 'readAnalogValue'] = function (b, p) { return p.Instance.code + '.read_analog()'; };
  GEN[PP + 'setAnalogValue'] = function (b, p) { return p.Instance.code + '.write_analog(' + (p.Value.code || '0') + ')'; };
  function begin(g) { g.addImport('from pinpong.board import Board'); g.addInit('defaultBoardSensorImport', 'Board().begin()', 2); }
  GEN['ext-DFRobot-DFR0067@0.0.2_dhtInit'] = function (b, p) {
    begin(this);
    var m = p.DhtMod.code === 'DHT11' ? 'DHT11' : 'DHT22';
    this.addImport('from pinpong.board import ' + m);
    return p.Dht.code + ' = ' + m + '(' + p.Pin.code + ')';
  };
  GEN['ext-DFRobot-DFR0067@0.0.2_readCelsius'] = function (b, p) { return p.Dht.code + (p.Type.code === 'HUM' ? '.humidity()' : '.temp_c()'); };
  GEN['ext-DFRobot-SER0006@0.0.2_servoInit'] = function (b, p) { this.addImport('from pinpong.board import Servo'); begin(this); return p.Servo.code + ' = Servo(' + p.Pin.code + ')'; };
  GEN['ext-DFRobot-SER0006@0.0.2_setServo'] = function (b, p) { return p.Servo.code + '.write_angle(' + p.Deg.code + ')'; };
  GEN['ext-DFRobot-SEN0001@0.0.2_sr04_urm10Init'] = function (b, p) {
    this.addImport('from pinpong.board import SR04_URM10'); begin(this);
    return p.Sr04_urm10.code + ' = SR04_URM10(' + p.Triger.code + ',' + p.Echo.code + ')';
  };
  GEN['ext-DFRobot-SEN0001@0.0.2_readSr04_urm10'] = function (b, p) { return p.Sr04_urm10.code + '.distance_cm()'; };
  var NP = 'ext-DFRobot-FIT0352@0.0.2_';
  function hexToRgb(c) {
    if (!/0x/i.test(c)) return c;
    c = c.replace(/0x/i, '#');
    return '(' + parseInt(c.slice(1, 3), 16) + ',' + parseInt(c.slice(3, 5), 16) + ',' + parseInt(c.slice(5, 7), 16) + ')';
  }
  GEN[NP + 'neopixelInit'] = function (b, p) {
    this.addImport('from pinpong.board import NeoPixel'); begin(this);
    return p.Np.code + ' = NeoPixel(' + p.Pin.code + ', ' + p.Num.code + ')\n' + p.Np.code + '.brightness(128)';
  };
  GEN[NP + 'setNeopixel'] = function (b, p) { return p.Np.code + '[' + (p.No.code || 0) + '] = ' + hexToRgb(p.Color.code); };
  GEN[NP + 'showColorFromWith'] = function (b, p) { return p.Np.code + '.range_color(' + p.NUM1.code + ',' + p.NUM2.code + ',' + p.COLOR.code + ')'; };
  GEN[NP + 'showGradientColor'] = function (b, p) { return p.Np.code + '.rainbow(' + p.NUM1.code + ',' + p.NUM2.code + ',' + p.COLOR1.code + ',' + p.COLOR2.code + ')'; };
  GEN[NP + 'color'] = function (b, p) { return '(' + p.Red.code + ',' + p.Green.code + ',' + p.Blue.code + ')'; };
  GEN[NP + 'brightness'] = function (b, p) { return p.Np.code + '.brightness(' + p.BRIGHTNESS.code + ')'; };
  GEN[NP + 'neopixelClearSingle'] = function (b, p) { return p.Np.code + '[' + (p.No.code || 0) + '] = (0,0,0)'; };
  GEN[NP + 'neopixelClearMultiple'] = function (b, p) { return p.Np.code + '.range_color(' + p.NUM1.code + ',' + p.NUM2.code + ',0x000000)'; };
  GEN[NP + 'neopixelClear'] = function (b, p) { return p.Np.code + '.clear()'; };
  GEN[NP + 'shiftPixelsToShow'] = function (b, p) { return p.Np.code + '.shift(' + p.NUM.code + ')'; };
  GEN[NP + 'rotatePixelsToShow'] = function (b, p) { return p.Np.code + '.rotate(' + p.NUM.code + ')'; };
  // MQTT-py（siot 库）
  var MQ = 'ext-DFRobot-pyMqtt@0.0.2_';
  function clientId() { var s = ''; for (var i = 0; i < 16; i++) s += Math.floor(Math.random() * 10); return s; }
  GEN[MQ + 'initMqtt'] = function (b, p) {
    var s = p.SETTING.code || {};
    this.addImport('import siot');
    var cid = (this.ws.__mqttCid = this.ws.__mqttCid || clientId());
    var c = (s.platform_child || {});
    if (s.platform === 'easy iot' || s.platform === 'siot') {
      var easy = s.platform === 'easy iot';
      var cfg = (easy ? c.easy_iot : c.siot) || {};
      var server = easy ? (cfg.Server === 'China' ? 'iot.dfrobot.com.cn' : 'iot.dfrobot.com') : cfg.Server;
      var options = this.options || {};
      if (!easy && server === '{{服务器IP}}') server = options.mqttServer;
      var port = Number(!easy && cfg.Port === '{{MQTT端口}}' ? options.mqttPort : cfg.Port);
      if (!Number.isInteger(port) || port < 1 || port > 65535) port = 1883;
      this.addInit('mqtt', 'siot.init(client_id="' + cid + '",server=' + JSON.stringify(String(server || '')) +
        ',port=' + port + ',user=' + JSON.stringify(String((easy ? cfg.Username : cfg.User) || '')) +
        ',password=' + JSON.stringify(String(cfg.Password || '')) + ')', 9, true);
    }
    return '';
  };
  GEN[MQ + 'connect'] = function () { this.addInit('connect', 'siot.connect()', 0, true); return ''; };
  GEN[MQ + 'loop_forever'] = function () { this.addInit('loop', 'siot.loop()', 0, true); return ''; };
  GEN[MQ + 'loop_never_forever'] = function (b, p) { this.addInit('loop', 'siot.loop(' + (p.Time.code || 0) + ')', 0, true); return ''; };
  GEN[MQ + 'disconnect'] = function () { return 'siot.stop()'; };
  GEN[MQ + 'pushlish'] = function (b, p) { return 'siot.publish(topic=' + (p.Topic.code || '') + ', data=' + (p.INFO.code || '') + ')'; };
  GEN[MQ + 'pushlish_save'] = function (b, p) { return 'siot.publish_save(topic=' + (p.Topic.code || '') + ', data=' + (p.INFO.code || '') + ')'; };
  GEN[MQ + 'subscribe'] = function (b, p) { return 'siot.getsubscribe(topic=' + (p.Topic.code || '') + ')'; };
  GEN[MQ + 'received'] = function () { this.addInit('addCallback', 'siot.set_callback(on_message_callback)', 0, true); return (this.sim ? 'async ' : '') + 'def on_message_callback(client, userdata, msg):'; };
  GEN[MQ + 'topic_eventHeadInner_'] = function () { return 'msg.topic'; };
  GEN[MQ + 'mqttInfo_eventHeadInner_'] = function () { return 'msg.payload.decode()'; };

  GEN.ittools_wifi_connect = function (block) {
    var current = block;
    var parent = current.getParent();
    while (parent && parent.type !== 'control_forever' && parent.getNextBlock() === current && parent.type !== 'start') {
      current = parent;
      parent = current.getParent();
    }
    if (!parent || parent.type !== 'start' || parent.getNextBlock() !== current) {
      this.warnings.push('请把「启动时连接 Wi-Fi」接到 Python 主程序开始下方、循环外。');
      return '';
    }
    if (this.setupInit.some(function (entry) { return entry.id === 'wifi'; })) {
      this.warnings.push('启动时只使用第一个「连接 Wi-Fi」积木。');
      return '';
    }
    var ssid = block.getFieldValue('SSID') || '';
    if (this.sim) {
      this.addInit('wifi', 'print("[行空板] 模拟运行：沿用电脑网络连接 MQTT")', 1);
      return '';
    }
    var password = block.getFieldValue('PASSWORD') || '';
    this.addImport('import subprocess as _wifi_subprocess');
    this.addFunction([
      'def _ittools_connect_wifi(ssid, password):',
      '    if not ssid.strip():',
      '        raise SystemExit("[行空板] 请在 Wi-Fi 积木里填写网络名称。")',
      '    print("[行空板] 正在连接 Wi-Fi：" + ssid)',
      '    command = ["nmcli", "--wait", "25", "device", "wifi", "connect", ssid]',
      '    if password:',
      '        command.extend(["password", password])',
      '    try:',
      '        result = _wifi_subprocess.run(command, stdout=_wifi_subprocess.DEVNULL,',
      '                                      stderr=_wifi_subprocess.DEVNULL, timeout=30)',
      '    except FileNotFoundError:',
      '        raise SystemExit("[行空板] 系统缺少 nmcli，无法从积木连接 Wi-Fi。")',
      '    except _wifi_subprocess.TimeoutExpired:',
      '        raise SystemExit("[行空板] 连接 Wi-Fi 超时，请检查信号和热点。")',
      '    if result.returncode != 0:',
      '        raise SystemExit("[行空板] Wi-Fi 连接失败，请检查网络名称、密码和 2.4 GHz 设置。")',
      '    print("[行空板] Wi-Fi 已连接：" + ssid)'
    ].join('\n'));
    // MQTT 初始化也在启动段生成，Wi-Fi 连接必须先于 siot.connect()。
    this.addInit('wifi', '_ittools_connect_wifi(' + JSON.stringify(ssid) + ', ' + JSON.stringify(password) + ')', 1);
    return '';
  };

  var DFR0231 = 'ext-DFRobot-DFR0231@0.0.2_';
  function nfcReader(gen) {
    if (gen.sim) {
      gen.addImport('import ittools_rfid');
      return 'ittools_rfid';
    }
    gen.addVariable('p_nfc', 'p_nfc = None');
    return 'p_nfc';
  }
  GEN[DFR0231 + 'initSerialNfcIIC'] = function () {
    var reader = nfcReader(this);
    if (this.sim) return reader + '.init_scan()';
    begin(this);
    this.addImport('from pinpong.libs.dfrobot_pn532 import PN532_I2C');
    return reader + ' = PN532_I2C()\n' + reader + '.begin()';
  };
  GEN[DFR0231 + 'scanSerialNfc'] = function () { return nfcReader(this) + '.scan()'; };
  GEN[DFR0231 + 'readSerialNfcUid'] = function () { return nfcReader(this) + '.read_uid()'; };
  GEN[DFR0231 + 'scanSerialNfcUid'] = function (b, p) {
    return [nfcReader(this) + '.scan(' + (p.TEXT.code || '""') + ')', ORDER_ATOMIC];
  };
  GEN[DFR0231 + 'readSerialNfcAll'] = function (b, p) {
    return [nfcReader(this) + '.read_data(' + (p.DATABLOCK.code || '1') + ')', ORDER_ATOMIC];
  };
  GEN[DFR0231 + 'readSerialNfc'] = function (b, p) {
    return [nfcReader(this) + '.read_data(' + (p.DATABLOCK.code || '1') + ', ' + (p.BYTES.code || '1') + ')', ORDER_ATOMIC];
  };
  GEN[DFR0231 + 'writeSerialNfc'] = function (b, p) {
    return nfcReader(this) + '.write_index_data(' + (p.DATABLOCK.code || '1') + ', ' + (p.BYTES.code || '1') + ', ' + (p.VALUE.code || '0') + ')';
  };

  GEN.ittools_rfid_when_card_read = function () {
    if (this.sim) {
      this.addImport('import ittools_rfid');
      this.addInit('rfid_on_read', 'ittools_rfid.on_read(on_rfid_card_read)', -1, true);
    } else {
      begin(this);
      this.addImport('import threading as _rfid_threading');
      this.addImport('import time as _rfid_time');
      this.addVariable('_rfid_card_id', '_rfid_card_id = ""');
      this.addFunction([
        'def _ittools_start_rfid():',
        '    try:',
        '        from pinpong.libs.dfrobot_pn532 import PN532_I2C',
        '    except ImportError:',
        '        raise SystemExit("[行空板] PinPong 缺少 PN532 驱动，请检查板上的 PinPong 库。") from None',
        '    try:',
        '        reader = PN532_I2C()',
        '        if reader.begin() is False:',
        '            raise OSError("PN532 did not answer")',
        '    except Exception as error:',
        '        raise SystemExit("[行空板] 无法初始化 PN532，请检查 M10 的 I2C 接线和模块拨档：" + str(error)) from None',
        '    print("[行空板] PN532 已初始化，等待刷卡")',
        '    _rfid_threading.Thread(target=_ittools_poll_rfid, args=(reader,)).start()',
        '',
        'def _ittools_poll_rfid(reader):',
        '    global _rfid_card_id',
        '    last_uid = None',
        '    missed = 0',
        '    while True:',
        '        try:',
        '            # 从 PinPong 的 InListPassiveTarget 响应取完整 UID，保留全部字节。',
        '            reader.write_command([reader.COMMAND_INLISTPASSIVETARGET, 1, reader.MIFARE_ISO14443A], 3)',
        '            frame = reader.receive_ACK if reader.read_ack(30) else ()',
        '            length = frame[18] if len(frame) > 18 and frame[12] == 0x4B and frame[13] == 1 else 0',
        '            uid = bytes(frame[19:19+length]) if length in (4, 7, 10) and len(frame) >= 19+length else None',
        '        except Exception as error:',
        '            print("[行空板] PN532 读取失败：" + str(error))',
        '            return',
        '        if uid is None:',
        '            missed += 1',
        '            if missed >= 2:',
        '                last_uid = None',
        '        else:',
        '            missed = 0',
        '            if uid != last_uid:',
        '                last_uid = uid',
        '                _rfid_card_id = str(int.from_bytes(uid, "big"))',
        '                on_rfid_card_read()',
        '        _rfid_time.sleep(0.12)'
      ].join('\n'));
      this.addInit('rfid_on_read', '_ittools_start_rfid()', -1, true);
    }
    return (this.sim ? 'async ' : '') + 'def on_rfid_card_read():';
  };
  GEN.ittools_rfid_card_id = function () {
    if (this.sim) {
      this.addImport('import ittools_rfid');
      return ['ittools_rfid.card_id()', ORDER_ATOMIC];
    }
    this.addVariable('_rfid_card_id', '_rfid_card_id = ""');
    return ['_rfid_card_id', ORDER_ATOMIC];
  };

  // ---------------- 整个程序 ----------------
  G.mainToCode = function (top) {
    var b = top.getNextBlock();
    while (b && b.type !== 'control_forever') {
      var c = this.blockToCode(b);
      if (Array.isArray(c)) c = c[0];
      if (c) this.setupCode.push(c);
      b = b.getNextBlock();
    }
    if (b && b.type === 'control_forever') {
      this.hasForever = true;
      b = b.getInputTargetBlock('SUBSTACK');
      while (b) {
        var c2 = this.blockToCode(b);
        if (Array.isArray(c2)) c2 = c2[0];
        if (c2) this.loopCode.push(c2);
        b = b.getNextBlock();
      }
    }
  };
  G.fnToCode = function (top) {
    var key = top.id;
    var table = top.type === 'procedures_definition' ? this.custom : this.events;
    this.fnTable = table;
    var hat = this.blockToCode(top);
    if (Array.isArray(hat)) hat = hat[0];
    if (!hat) { this.fnTable = null; return; }
    table[key] = [hat];
    this.fnGlobals[key] = {};
    this.fnKey = key;
    var b = top.getNextBlock();
    while (b) {
      var c = this.blockToCode(b);
      if (typeof c === 'string' && c) table[key].push(c);
      b = b.getNextBlock();
    }
    var gl = Object.keys(this.fnGlobals[key]);
    if (gl.length) table[key].splice(1, 0, 'global ' + gl.join(', '));
    if (table[key].length === 1) table[key].push('pass');
    this.fnKey = null;
    this.fnTable = null;
  };
  function fnSection(obj, title) {
    var code = '';
    Object.keys(obj).forEach(function (k) {
      code += obj[k].map(function (blk, i) {
        var lines = blk.replace(/^\n+/, '').split('\n');
        return i === 0 ? lines.join('\n') : lines.map(function (l) { return IND + l; }).join('\n');
      }).join('\n') + '\n';
    });
    return code ? '\n# ' + title + '\n' + code + '\n' : '';
  }
  G.waitForMqttAfterWifi = function () {
    if (this.sim || !this.setupInit.some(function (entry) { return entry.id === 'wifi'; })) return;
    var mqttConnect = this.setupInit.find(function (entry) { return entry.id === 'connect'; });
    if (!mqttConnect) return;

    this.addImport('import errno as _wifi_errno');
    this.addImport('import time as _wifi_time');
    this.addFunction([
      'def _ittools_connect_mqtt_after_wifi():',
      '    deadline = _wifi_time.monotonic() + 20',
      '    waiting = False',
      '    while True:',
      '        try:',
      '            siot.connect()',
      '            return',
      '        except OSError as error:',
      '            if not isinstance(error, TimeoutError) and error.errno not in (',
      '                    _wifi_errno.ENETUNREACH, _wifi_errno.EHOSTUNREACH,',
      '                    _wifi_errno.ENETDOWN, _wifi_errno.EADDRNOTAVAIL):',
      '                raise',
      '            remaining = deadline - _wifi_time.monotonic()',
      '            if remaining <= 0:',
      '                raise SystemExit("[行空板] 到 MQTT 服务器的连接仍不可用。请检查板子的无线 IP、网关和目标服务器地址。") from None',
      '            if not waiting:',
      '                print("[行空板] Wi-Fi 已接入，正在等待到 MQTT 服务器的网络就绪…")',
      '                waiting = True',
      '            _wifi_time.sleep(min(1, remaining))'
    ].join('\n'));
    mqttConnect.code = '_ittools_connect_mqtt_after_wifi()';
  };

  G.finish = function () {
    this.waitForMqttAfterWifi();
    var out = '';
    if (this.prompts.length) out += this.prompts.join('\n') + '\n';
    out += '#  -*- coding: UTF-8 -*-\n#  MindPlus V2\n#  python-block\n';
    var imps = Object.keys(this.imports).map(function (k) { return this.imports[k]; }, this);
    if (this.sim) imps = imps.filter(function (i) { return i !== 'import time' || true; });
    imps.sort(function (a, b) { return a.length - b.length; });
    if (imps.length) out += imps.join('\n') + '\n';
    var vars = Object.keys(this.variables).map(function (k) { return this.variables[k]; }, this);
    if (vars.length) out += '\n# 变量\n' + vars.join('\n') + '\n';
    var sf = Object.keys(this.staticFn).map(function (k) { return this.staticFn[k]; }, this);
    if (sf.length) out += '\n# 静态函数\n' + sf.join('\n') + '\n\n';
    out += fnSection(this.events, '事件回调函数');
    out += fnSection(this.custom, '自定义函数');
    var init = this.setupInit.slice().sort(function (a, b) { return b.priority - a.priority; });
    var setup = init.filter(function (x) { return x.priority >= 0 && x.code; }).map(function (x) { return x.code; })
      .concat(this.setupCode)
      .concat(init.filter(function (x) { return x.priority < 0 && x.code; }).map(function (x) { return x.code; }));
    var loop = this.hasForever ? (this.loopCode.length ? indentCode('while True:', this.loopCode.join('\n')) : 'while True:\n\tpass') : '';
    if (this.sim) {
      // 模拟运行：主程序包进协程，循环每圈让一下；用到的变量都声明成全局
      var gl = Object.keys(this.variables);
      var body = setup.slice();
      // 主程序里赋值的名字（u_gui、对象名、引脚对象…）在真板子上是全局的，事件函数里也要用：都声明成全局
      body.concat(this.loopCode).join('\n').split('\n').forEach(function (ln) {
        var m = /^\s*([A-Za-z_]\w*)\s*=(?!=)/.exec(ln);
        if (m && gl.indexOf(m[1]) < 0) gl.push(m[1]);
      });
      if (this.hasForever) body.push(indentCode('while True:', 'await _tick()' + (this.loopCode.length ? '\n' + this.loopCode.join('\n') : '')));
      out += '\n# 主程序开始\n' + indentCode('async def _main():', (gl.length ? 'global ' + gl.join(', ') + '\n' : '') + (body.join('\n') || 'pass')) + '\n_run(_main)\n';
    } else {
      out += '\n# 主程序开始' + (setup.length ? '\n' + setup.join('\n') + '\n' : '');
      if (loop) out += '\n' + loop + (this.loopCode.length ? '\n\n' : '');
    }
    out = out.replace(/^\s+\n/, '').replace(/\n\s+$/, '\n').replace(/[ \t]+\n/g, '\n');
    return out;
  };

  window.MPCodegenPy = {
    dictionaryLiteral: dictionaryLiteral,
    uidOutputPrefix: UID_OUTPUT,
    generate: function (ws, opts) {
      var g = new Gen(ws, opts);
      var tops = ws.getTopBlocks(true).filter(function (b) { return !b.previousConnection && !b.outputConnection; });
      var hasMain = false;
      tops.forEach(function (b) {
        if (b.type === 'start') {
          if (hasMain) { g.prompts.push('！错误提示：程序头[Python主程序开始]仅能同时使用一个，请删除重复定义的模块。'); return; }
          hasMain = true;
          g.mainToCode(b);
          return;
        }
        if (b.type === 'procedures_prototype') return;
        g.fnToCode(b);
      });
      return { code: g.finish(), warnings: g.warnings };
    }
  };
})();
