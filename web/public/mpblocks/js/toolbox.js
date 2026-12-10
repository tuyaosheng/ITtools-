// 工具箱：分类顺序、分类里的小标题和 Mind+ 一样；变量分类按 Mind+ 的“数字 / 字符串 / 列表”三种变量动态生成。
(function () {
  'use strict';
  var SPEC = window.MP_SPEC;
  var C = window.MP_COLOURS;
  var H = 'dev-DFRobot-handpyEsp32@0.0.6_';

  // Mind+ 掌控分类里的小标题：放在哪个积木前面
  var LABEL_BEFORE = {};
  LABEL_BEFORE[H + 'esp32_buttonPress'] = '事件程序';
  LABEL_BEFORE[H + 'esp32_serialSend'] = '串口操作';
  LABEL_BEFORE[H + 'esp32_set_pinMode'] = '引脚操作';
  LABEL_BEFORE[H + 'esp32_timer'] = '系统资源';

  var CATS_PY = (function () {
    // 行空板（Python 积木模式）：分类和 Mind+ 一样，“更多”放在同一分类后半截（有小标题）
    var col = function (c) { return [c, c, window.MP_DARKEN(c)]; };
    var U = col('#00C4DD');
    return [
      { id: 'control', name: '控制', colour: C.control, more: 'control_more' },
      { id: 'operators', name: '运算符', colour: col('#40BF4A'), more: 'operators_more' },
      { id: 'numbers', name: '数字', colour: col('#ff8c1a'), more: 'numbers_more' },
      { id: 'texts', name: '文本', colour: col('#8f1bf9'), more: 'texts_more' },
      { id: 'variables', name: '变量', colour: col('#ED1B1B'), custom: 'MP_VARIABLE_PY' },
      { id: 'pylist', name: '列表', colour: col('#4cb5b1') },
      { id: 'pytuple', name: '元组', colour: col('#ffaa2e') },
      { id: 'pydict', name: '字典', colour: col('#c952e1') },
      { id: 'pyset', name: '集合', colour: col('#48bef9') },
      { id: 'myBlocks', name: '函数', colour: C.myBlocks, custom: 'PROCEDURE' },
      { id: 'pythonBase', name: 'Python', colour: col('#2e5474') },
      { id: 'unihiker', name: '行空板M10', colour: U },
      { id: 'unihiker_screen', name: '屏幕显示', colour: U },
      { id: 'unihiker_event', name: '鼠标键盘', colour: U },
      { id: 'unihiker_thread', name: '多线程', colour: U },
      { id: 'unihiker_buzzer', name: '蜂鸣器', colour: U },
      { id: 'unihiker_audio', name: '音频录放', colour: U },
      { id: 'pinpong', name: 'pinpong', colour: col('#4A8CFF') },
      { id: 'dht', name: '温湿度', colour: col('#4DB6AC') },
      { id: 'servo', name: '舵机', colour: col('#FF8C1A') },
      { id: 'rfid', name: 'NFC 模块', colour: col('#5867D6') },
      { id: 'legacyrfid', name: 'RFID / NFC', colour: col('#AF4B73') },
      { id: 'sonar', name: '超声波', colour: col('#9966FF') },
      { id: 'neopixel', name: '灯带', colour: col('#E74C9B') },
      { id: 'pywifi', name: 'Wi-Fi', colour: col('#237B83') },
      { id: 'pymqtt', name: 'MQTT', colour: col('#8B93E9') }
    ];
  })();
  // 行空板分类里的小标题（Mind+ 一样）
  var PY_LABEL = {
    'ext-DFRobot-unihiker@0.0.3_isButtonABPressed': '板载传感器',
    'ext-DFRobot-unihiker@0.0.3_unihikerPin': '引脚操作',
    pythonBase_input: '输入输出', pythonBase_file_open: '文件功能', pythonBase_get_time: '系统时间'
  };
  if (window.MP_IS_PY) Object.keys(PY_LABEL).forEach(function (k) { LABEL_BEFORE[k] = PY_LABEL[k]; });

  var CATS = window.MP_IS_PY ? CATS_PY : [
    { id: 'control', name: '控制', colour: C.control },
    { id: 'operators', name: '运算符', colour: C.operators },
    { id: 'variables', name: '变量', colour: C.var_number, custom: 'MP_VARIABLE' },
    { id: 'myBlocks', name: '函数', colour: C.myBlocks, custom: 'PROCEDURE' },
    { id: 'handpy', name: '掌控', colour: C.handpy, head: '掌控' },
    { id: 'handpy_sensor', name: '板载传感器', colour: C.handpy, head: '板载传感器' },
    { id: 'handpy_screen', name: '屏幕显示', colour: C.handpy, head: '屏幕显示' },
    { id: 'handpy_led', name: 'LED控制', colour: C.handpy, head: 'LED控制' },
    { id: 'handpy_music', name: '音乐', colour: C.handpy, head: '音乐' },
    { id: 'mqtt', name: 'MQTT', colour: C.net, head: 'MQTT' },
    { id: 'wifi', name: 'Wi-Fi', colour: C.net, head: 'Wi-Fi' }
  ];

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  // 参数框（影子积木）的 XML
  function shadowXml(a) {
    var s = a.shadow;
    if (!s) return '';
    var type = s.type, fields = s.fields || {};
    if (type === 'list_init') return '<value name="' + a.name + '">' + blockXml(byType(type), 'shadow') + '</value>';
    // 文字参数框：Mind+ 里显示引号（扩展积木里没标引号的除外）
    if (type === 'text' && s.quote !== false) type = 'mp_text_q';
    var inner = '';
    if (/_eventHeadInner_$/.test(type)) return '<value name="' + a.name + '"><shadow type="' + esc(type) + '"></shadow></value>';
    Object.keys(fields).forEach(function (k) { inner += '<field name="' + esc(k) + '">' + esc(fields[k]) + '</field>'; });
    return '<value name="' + a.name + '"><shadow type="' + esc(type) + '">' + inner + '</shadow></value>';
  }

  function blockXml(b, tag) {
    tag = tag || 'block';
    var x = '<' + tag + ' type="' + esc(b.type) + '">';
    b.lines.forEach(function (ln) {
      ln.args.forEach(function (a) {
        if (a.type === 'input_value') x += shadowXml(a);
        else if (a.type === 'field_dropdown' && a.value != null) x += '<field name="' + a.name + '">' + esc(a.value) + '</field>';
      });
    });
    if (b.type === 'control_if_else_special') x += '<mutation elseif="0" else="0"></mutation>';
    if (b.type === 'dictionary_init') x = x.replace(/^<block type="[^"]*">/, '$&<mutation count="1"></mutation>');
    if (b.type === 'data_textsrobotone' || b.type === 'data_formatstring2f') {
      // mutation 要放在最前面（先定好有几个框，再接影子）
      var n = 0;
      b.lines.forEach(function (ln) { ln.args.forEach(function (a) { if (/^INPUT_\d+$/.test(a.name)) n++; }); });
      x = x.replace(/^<block type="[^"]*">/, function (m0) { return m0 + '<mutation count="' + n + '"></mutation>'; });
    }
    return x + '</' + tag + '>';
  }
  window.MP_BLOCK_XML = blockXml;

  function catBlocks(id) {
    if (id === 'legacyrfid') return SPEC.blocks.filter(function (b) { return /^ittools_rfid_/.test(b.type); });
    if (id === 'rfid') return SPEC.blocks.filter(function (b) { return b.cat === id && !/^ittools_rfid_/.test(b.type); });
    return SPEC.blocks.filter(function (b) { return b.cat === id && !/_eventHeadInner_$/.test(b.type); });
  }

  var EXTENSION_IDS = ['pinpong', 'dht', 'servo', 'rfid', 'sonar', 'neopixel', 'pywifi', 'pymqtt', 'wifi', 'mqtt'];
  window.MP_EXTENSIONS = CATS.filter(function (c) { return EXTENSION_IDS.indexOf(c.id) >= 0; });
  window.MP_TOOLBOX_XML = function (selected, legacyRfid) {
    selected = selected || [];
    var x = '<xml id="toolbox" style="display:none">';
    CATS.forEach(function (c) {
      if (c.id === 'legacyrfid' && !legacyRfid) return;
      if (EXTENSION_IDS.indexOf(c.id) >= 0 && selected.indexOf(c.id) < 0) return;
      x += '<category name="' + esc(c.name) + '" id="' + c.id + '" colour="' + c.colour[0] + '" secondaryColour="' + c.colour[2] + '"' +
        (c.custom ? ' custom="' + c.custom + '"' : '') + '>';
      if (!c.custom) {
        catBlocks(c.id).forEach(function (b) {
          if (LABEL_BEFORE[b.type]) x += '<label text="' + esc(LABEL_BEFORE[b.type]) + '"></label>';
          x += blockXml(b);
        });
        if (c.more) {
          var more = catBlocks(c.more);
          if (more.length) {
            x += '<label text="更多"></label>';
            more.forEach(function (b) { x += blockXml(b); });
          }
        }
      }
      x += '</category>';
    });
    return x + '</xml>';
  };

  function byType(t) { return SPEC.blocks.filter(function (b) { return b.type === t; })[0]; }

  // 变量分类：三个按钮 + 每种变量的积木（和 Mind+ 一样分开放）
  window.MP_VARIABLE_FLYOUT = function (ws) {
    var xml = [];
    function btn(text, key) {
      var el = document.createElement('button');
      el.setAttribute('text', text);
      el.setAttribute('callbackKey', key);
      xml.push(el);
    }
    function add(str) { xml.push(Blockly.Xml.textToDom('<xml>' + str + '</xml>').firstChild); }
    function withVar(type, fieldName, v) {
      var b = byType(type);
      var s = blockXml(b).replace('<block type="' + type + '">',
        '<block type="' + type + '"><field name="' + fieldName + '" id="' + esc(v.getId()) + '" variabletype="' + esc(v.type) + '">' + esc(v.name) + '</field>');
      add(s);
    }
    btn('新建数字类型变量', 'MP_NEW_NUMBER');
    var nums = ws.getVariablesOfType('');
    nums.sort(function (a, b) { return a.name.localeCompare(b.name); });
    nums.forEach(function (v) { add('<block type="data_variable"><field name="VARIABLE" id="' + esc(v.getId()) + '" variabletype="">' + esc(v.name) + '</field></block>'); });
    if (nums.length) {
      withVar('data_setvariableto', 'VARIABLE', nums[0]);
      withVar('data_changevariableby', 'VARIABLE', nums[0]);
    }
    btn('新建字符串类型变量', 'MP_NEW_STRING');
    var strs = ws.getVariablesOfType('string');
    strs.sort(function (a, b) { return a.name.localeCompare(b.name); });
    strs.forEach(function (v) { add('<block type="data_string"><field name="STRING" id="' + esc(v.getId()) + '" variabletype="string">' + esc(v.name) + '</field></block>'); });
    if (strs.length) {
      withVar('data_setStringto', 'STRING', strs[0]);
      withVar('data_stringStartWith', 'STRING', strs[0]);
    }
    btn('新建列表', 'MP_NEW_LIST');
    var lists = ws.getVariablesOfType('list');
    lists.sort(function (a, b) { return a.name.localeCompare(b.name); });
    lists.forEach(function (v) { add('<block type="data_listcontents"><field name="LIST" id="' + esc(v.getId()) + '" variabletype="list">' + esc(v.name) + '</field></block>'); });
    if (lists.length) {
      ['data_addtolist', 'data_deleteoflist', 'data_deletealloflist', 'data_insertatlist', 'data_replaceitemoflist',
        'data_itemoflist', 'data_itemnumoflist', 'data_lengthoflist', 'data_listcontainsitem'].forEach(function (t) { withVar(t, 'LIST', lists[0]); });
    }
    return xml;
  };

  // 行空板的变量（Python 模式只有一种变量，类型 mcnumber）：新建按钮 + 每个变量 + 赋值积木
  window.MP_VARIABLE_FLYOUT_PY = function (ws) {
    var xml = [];
    var el = document.createElement('button');
    el.setAttribute('text', '新建变量');
    el.setAttribute('callbackKey', 'MP_NEW_MC');
    xml.push(el);
    function add(str) { xml.push(Blockly.Xml.textToDom('<xml>' + str + '</xml>').firstChild); }
    var vars = ws.getVariablesOfType('mcnumber');
    vars.sort(function (a, b) { return a.name.localeCompare(b.name); });
    vars.forEach(function (v) { add('<block type="data_stringmc"><field name="MCNUMBER" id="' + esc(v.getId()) + '" variabletype="mcnumber">' + esc(v.name) + '</field></block>'); });
    if (vars.length) {
      var b = byType('data_setStringtomc');
      add(blockXml(b).replace('<block type="data_setStringtomc">',
        '<block type="data_setStringtomc"><field name="MCNUMBER" id="' + esc(vars[0].getId()) + '" variabletype="mcnumber">' + esc(vars[0].name) + '</field>'));
    }
    return xml;
  };
  window.MP_CAT_CB = window.MP_CAT_CB || {};
  window.MP_CAT_CB.MP_VARIABLE_PY = window.MP_VARIABLE_FLYOUT_PY;
  window.MP_CATS = CATS;
  window.MP_CAT_CB = window.MP_CAT_CB || {};
  window.MP_CAT_CB.MP_VARIABLE = window.MP_VARIABLE_FLYOUT;
})();
