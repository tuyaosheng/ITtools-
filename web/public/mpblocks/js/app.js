// 图形化编程页面：工作区、代码区、连接掌控板上传、打开 / 另存为 .mpcode、在课堂里自动保存和提交作品。
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  var demoPage = params.get('demoPage');
  var ruleBuilder = params.get('ruleBuilder') === '1';
  var ruleStarterPage = params.get('starterPage');
  var ruleStarterProject = null;
  var peerPreview = params.get('mode') === 'peer' && params.has('file');
  var H = 'dev-DFRobot-handpyEsp32@0.0.6_';
  // 主板：掌控板（上传模式）或行空板 M10（Python 积木模式），页面打开时由 board.js 定
  var IS_PY = !!window.MP_IS_PY;
  var BOARD = window.MP_BOARD_INFO;
  var CG = IS_PY ? window.MPCodegenPy : window.MPCodegen;
  // 换主板 = 带上 board 参数重新打开页面；pending 是要在新主板里打开的程序（打开了另一种主板的文件时）
  var switchingBoard = false;
  function switchBoard(board, pending, automatic) {
    switchingBoard = true;
    var u = new URL(location.href);
    if (board === 'unihiker') u.searchParams.set('board', 'unihiker'); else u.searchParams.delete('board');
    try {
      if (pending) sessionStorage.setItem('mpblocks.pending', JSON.stringify(pending));
      else if (!automatic) sessionStorage.setItem('mpblocks.forceBoard', board);
    } catch (e) { /* 无痕模式 */ }
    location.replace(u.toString());
  }
  function takeSession(key) {
    try { var v = sessionStorage.getItem(key); sessionStorage.removeItem(key); return v; } catch (e) { return null; }
  }
  document.title = '图形化编程 · ' + BOARD.name;
  (function () {
    var sel = $('boardSel');
    if (!sel) return;
    sel.value = window.MP_BOARD;
    if (params.get('readonly') === '1' || params.get('file') || params.get('student')) sel.disabled = true;
    sel.onchange = function () {
      var to = sel.value;
      sel.value = window.MP_BOARD;
      dialog('换成' + (to === 'unihiker' ? '行空板 M10' : '掌控板'), '换主板后是新主板的空白程序，现在的积木不会带过去。<br>要留着可以先点“另存为”存到电脑。',
        [{ text: '取消' }, { text: '换主板', ok: true, onClick: function () { switchBoard(to); } }]);
    };
  })();

  // ---------------- 小工具 ----------------
  var toastTimer = null;
  function toast(msg, ms) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, ms || 2600);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  // 嵌在课堂作品页里时，编辑器框可能比屏幕高（下半截在屏幕外）：弹框只放在框里屏幕看得见的那一段
  function fitModal() {
    var m = $('modal');
    var top = 0, h = window.innerHeight;
    try {
      var fe = window.frameElement;
      if (fe && window.parent !== window) {
        var r = fe.getBoundingClientRect();
        var ph = window.parent.innerHeight;
        top = Math.max(0, -r.top);
        var bottom = Math.min(window.innerHeight, ph - r.top);
        if (bottom - top >= 200) h = bottom - top; else top = 0;
      }
    } catch (e) { top = 0; h = window.innerHeight; }
    m.style.top = top + 'px';
    m.style.height = h + 'px';
    m.style.bottom = 'auto';
  }
  function dialog(title, bodyHtml, buttons, onClose) {
    $('dlgTitle').textContent = title;
    $('dlgBody').innerHTML = bodyHtml;
    var foot = $('dlgFoot');
    foot.innerHTML = '';
    (buttons || [{ text: '关闭' }]).forEach(function (b) {
      var el = document.createElement('button');
      el.textContent = b.text;
      if (b.ok) el.className = 'ok';
      el.onclick = function () { if (!b.onClick || b.onClick() !== false) close(); };
      foot.appendChild(el);
    });
    $('modal').hidden = false;
    fitModal();
    window.addEventListener('resize', fitModal);
    try { window.parent.addEventListener('scroll', fitModal, true); window.parent.addEventListener('resize', fitModal); } catch (e) { /* 不同源 */ }
    function close() {
      $('modal').hidden = true;
      window.removeEventListener('resize', fitModal);
      try { window.parent.removeEventListener('scroll', fitModal, true); window.parent.removeEventListener('resize', fitModal); } catch (e) { /* 不同源 */ }
      if (onClose) { var f = onClose; onClose = null; f(); }
    }
    $('dlgClose').onclick = close;
    return close;
  }

  // ---------------- 课堂里打开时的环境（服务器给：项目名、服务器地址、组名、配对号、保存接口）----------------
  var CTX = { lesson: params.get('lesson'), page: params.get('page'), mode: params.get('mode') || '' };
  var READONLY = params.get('readonly') === '1';
  var selectedExtensions = [];
  var legacyRfid = false;
  var starterLegacyRfid = false;
  var latestSubmission = null;

  // 和平台后端说话：同源，带登录会话和 CSRF 头
  function xsrf() { var m = document.cookie.match(/XSRF-TOKEN=([^;]+)/); return m ? decodeURIComponent(m[1]) : ''; }
  async function api(method, url, body, keepalive) {
    var isForm = body instanceof FormData;
    var r;
    try {
      r = await fetch(url, {
        method: method, credentials: 'same-origin', keepalive: !!keepalive,
        headers: isForm ? { 'X-XSRF-TOKEN': xsrf() } : { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf() },
        body: isForm ? body : body === undefined ? undefined : JSON.stringify(body)
      });
    } catch (err) {
      err.retryable = true;
      throw err;
    }
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok || (j.code !== undefined && j.code !== 0)) {
      var error = new Error(j.message || ('出错了（' + r.status + '）'));
      error.retryable = r.status === 429 || r.status >= 500;
      throw error;
    }
    return j.data;
  }

  // 平台注入（课堂里）：{ load(), save(project, code), submit(blob, code) }
  var host = window.MP_HOST || null;
  if (!host && ruleBuilder) {
    host = {
      load: async function () {
        if (!ruleStarterPage) return { project: null, context: { label: '图形化设置得分点' } };
        var result = await api('GET', '/api/teacher/mpblocks/pages/' + encodeURIComponent(ruleStarterPage) + '/starter');
        ruleStarterProject = result && result.project ? result.project : null;
        return { project: ruleStarterProject, starter: ruleStarterProject, context: { label: '图形化设置得分点' } };
      }
    };
  } else if (!host && demoPage) {
    host = {
      load: async function () {
        var result = await api('GET', '/api/teacher/mpblocks/pages/' + encodeURIComponent(demoPage) + '/starter');
        return { project: result.project, context: {
          label: '教师模拟演示', runMode: 'SIM', extensions: params.get('extensions'),
          mpDictionaryKeysText: params.get('dictionaryKeysText') !== '0',
          mpDictionaryValuesText: params.get('dictionaryValuesText') !== '0'
        } };
      }
    };
  } else if (!host && CTX.lesson && CTX.page && params.get('student')) {
    // 老师看学生自动保存的积木（只读）
    host = { load: function () { return api('GET', '/api/teacher/mpblocks/lessons/' + CTX.lesson + '/pages/' + CTX.page + '/students/' + params.get('student')); } };
    READONLY = true;
  } else if (!host && CTX.lesson && CTX.page) {
    var base = '/api/student/mpblocks/lessons/' + CTX.lesson + '/pages/' + CTX.page;
    host = {
      load: function () { return api('GET', base); },
      save: function (project, code, keepalive) { return api('PUT', base, { project: project, code: code }, keepalive); },
      submit: async function (blob, code, keepalive) {
        var fd = new FormData();
        fd.append('file', new File([blob], (CTX.fileName || '作品') + '.' + BOARD.ext, { type: 'application/zip' }));
        fd.append('title', (latestSubmission && latestSubmission.title) || CTX.fileName || '图形化编程作品');
        if (latestSubmission && latestSubmission.description != null) fd.append('description', latestSubmission.description);
        if (latestSubmission && latestSubmission.selfScore != null) fd.append('selfScore', latestSubmission.selfScore);
        var r = await api('POST', '/api/student/homework/lessons/' + CTX.lesson + '/pages/' + CTX.page, fd, keepalive);
        latestSubmission = r.submission;
        window.parent.postMessage({ type: 'mpblocks-submitted', lesson: CTX.lesson, page: CTX.page,
          submission: r.submission, canSubmit: r.canSubmit }, location.origin);
        return r;
      }
    };
  } else if (!host && params.get('starter')) {
    // 老师编辑作品页的起始程序：自动保存到那一页，学生第一次打开那一页时可以从它开始
    var sbase = '/api/teacher/mpblocks/pages/' + encodeURIComponent(params.get('starter')) + '/starter';
    host = {
      load: function () { return api('GET', sbase); },
      save: function (project, code, keepalive) { return api('PUT', sbase, { project: project }, keepalive); },
      starterMode: true
    };
  } else if (!host && params.get('free')) {
    // 学生随时练习（不在课里）：每人一份，自动保存到平台，换电脑也能接着做
    host = {
      load: function () { return api('GET', '/api/student/mpblocks/free'); },
      save: function (project, code, keepalive) { return api('PUT', '/api/student/mpblocks/free', { project: project, code: code }, keepalive); }
    };
  } else if (!host && params.get('file')) {
    // 老师打开学生交的 .mpcode（只读）
    host = {
      load: async function () {
        var r = await fetch(params.get('file'), { credentials: 'same-origin' });
        if (!r.ok) throw new Error('下载作品失败（' + r.status + '）');
        var p = await window.MPProject.fromFile(await r.blob());
        return { project: p, context: { label: params.get('title') || '学生作品（只读）' }, canSubmit: false };
      }
    };
    READONLY = true;
  }

  // ---------------- 工作区 ----------------
  Blockly.ScratchMsgs.setLocale('zh-cn');
  var workspace = Blockly.inject('blocklyDiv', {
    // 只读（老师查看学生的程序）：没有工具箱、不能改，可以连接掌控板上传演示
    readOnly: READONLY,
    toolbox: READONLY ? null : window.MP_TOOLBOX_XML(),
    media: 'vendor/scratch-blocks/media/',
    zoom: { controls: true, wheel: true, startScale: 0.75 },
    grid: { spacing: 40, length: 2, colour: '#ddd' },
    colours: { workspace: '#F9F9F9', flyout: '#F9F9F9', toolbox: '#FFFFFF', toolboxSelected: '#E9EEF2', scrollbar: '#CECDCE', scrollbarHover: '#CECDCE', insertionMarker: '#000000', insertionMarkerOpacity: 0.2, fieldShadow: 'rgba(255, 255, 255, 0.3)', dragShadowOpacity: 0.6 },
    comments: true,
    collapse: false,
    sounds: false,
    trashcan: true
  });
  window.MP_WORKSPACE = workspace;
  window.MP_SELECTED_EXTENSIONS = function () { return selectedExtensions.slice(); };
  var extensionButton = $('btnExtensions');
  extensionButton.hidden = READONLY;

  function updateExtensions() {
    if (!READONLY) workspace.updateToolbox(window.MP_TOOLBOX_XML(selectedExtensions, legacyRfid));
  }

  function extensionOf(opcode) {
    var info = window.MP_BLOCK_INFO[opcode];
    return info && window.MP_EXTENSIONS.some(function (ext) { return ext.id === info.cat; }) ? info.cat : null;
  }

  function includeExtension(id) {
    if (id && selectedExtensions.indexOf(id) < 0) selectedExtensions.push(id);
  }

  function projectOpcodes(p) {
    var targets = p && p.targets || [];
    if (p && !targets.length) Object.keys(p).forEach(function (key) {
      if (p[key] && p[key].targets) targets = targets.concat(p[key].targets);
    });
    return targets.reduce(function (out, target) {
      return out.concat(Object.keys(target.blocks || {}).map(function (id) { return target.blocks[id].opcode; }));
    }, []);
  }

  function configureExtensions(p) {
    var opcodes = projectOpcodes(p);
    selectedExtensions = [];
    var saved = p && p.ittools && p.ittools.extensions;
    var defaults = Array.isArray(saved) ? saved : String(CTX.extensions || '').split(',');
    defaults.forEach(function (id) {
      if (window.MP_EXTENSIONS.some(function (ext) { return ext.id === id; })) includeExtension(id);
    });
    opcodes.forEach(function (op) { if (!/^ittools_rfid_/.test(op)) includeExtension(extensionOf(op)); });
    legacyRfid = starterLegacyRfid || opcodes.some(function (op) { return /^ittools_rfid_/.test(op); });
    updateExtensions();
  }

  extensionButton.onclick = function () {
    var used = workspace.getAllBlocks().map(function (block) { return extensionOf(block.type); });
    var options = window.MP_EXTENSIONS.map(function (ext) {
      var required = used.indexOf(ext.id) >= 0 && (ext.id !== 'rfid' || workspace.getAllBlocks().some(function (block) {
        return /^ext-DFRobot-DFR0231@/.test(block.type);
      }));
      return '<label style="display:block;margin:.65em 0"><input type="checkbox" value="' + esc(ext.id) + '"' +
        ((required || selectedExtensions.indexOf(ext.id) >= 0) ? ' checked' : '') + (required ? ' disabled' : '') +
        '> ' + esc(ext.name) + (required ? '（程序正在使用）' : '') + '</label>';
    }).join('');
    dialog('扩展', options, [{ text: '取消' }, { text: '应用', ok: true, onClick: function () {
      var selected = Array.from($('dlgBody').querySelectorAll('input:checked')).map(function (input) { return input.value; });
      if (selected.length === selectedExtensions.length && selected.every(function (id) { return selectedExtensions.indexOf(id) >= 0; })) return;
      selectedExtensions = selected;
      updateExtensions();
      workChanged(true);
    } }]);
  };
  var undoButton = $('btnUndo');
  var redoButton = $('btnRedo');
  undoButton.hidden = READONLY;
  redoButton.hidden = READONLY;

  function updateUndoButton() {
    undoButton.disabled = READONLY || !workspace.hasUndoStack();
    redoButton.disabled = READONLY || !workspace.redoStack_.length;
  }

  function undoWorkspace(redo) {
    if (READONLY || loading || workspace.isDragging()) return;
    Blockly.hideChaff();
    // 粘贴和移动的事件由 Blockly 异步入栈。快速撤销前先提交已生成的事件。
    Blockly.Events.fireNow_();
    workspace.undo(redo);
    updateUndoButton();
  }

  undoButton.onclick = function () { undoWorkspace(false); };
  redoButton.onclick = function () { undoWorkspace(true); };

  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || document.fullscreenElement
      || !$('modal').hidden || window.parent === window) return;
    window.parent.postMessage({ type: 'mpblocks-exit-expanded' }, location.origin);
  });

  // Scratch Blocks 也监听了旧式 keyCode；接管这些组合键，避免一次按键执行两遍。
  document.addEventListener('keydown', function (e) {
    if (READONLY || !(e.ctrlKey || e.metaKey) || e.altKey || e.isComposing) return;
    var key = e.key.toLowerCase();
    if (['c', 'v', 'z', 'y'].indexOf(key) < 0) return;
    e.stopPropagation();
    var target = e.target;
    if (e.defaultPrevented || loading || workspace.isDragging() || !workspace.isVisible() ||
        !$('modal').hidden || (target instanceof Element &&
          (target.closest('input, textarea, select') || target.isContentEditable))) return;

    if (key === 'c') {
      var selection = window.getSelection();
      if (selection && !selection.isCollapsed) return;
      var selected = Blockly.selected;
      if (!selected || !selected.isMovable() ||
          (selected.workspace !== workspace && selected.workspace.targetWorkspace !== workspace)) return;
      e.preventDefault();
      Blockly.hideChaff();
      Blockly.copy_(selected);
    } else if (key === 'v') {
      if (!Blockly.clipboardXml_) return;
      e.preventDefault();
      var group = Blockly.Events.getGroup();
      if (!group) Blockly.Events.setGroup(true);
      try {
        workspace.paste(Blockly.clipboardXml_.cloneNode(true));
      } finally {
        Blockly.Events.setGroup(group);
      }
    } else {
      e.preventDefault();
      undoWorkspace(key === 'y' || e.shiftKey);
    }
  }, true);

  // 拖积木到左边（分类栏 / 积木区）：和 Mind+ 一样盖一层半透明遮罩，中间一个垃圾桶，进到能删除的地方桶盖翘起来、积木变淡
  (function () {
    var inj = document.querySelector('#blocklyDiv .injectionDiv');
    if (!inj || READONLY) return;
    var wrap = document.createElement('div');
    wrap.className = 'mp-trash';
    wrap.innerHTML = '<svg class="lid" viewBox="0 0 40 9" width="40" height="9"><path d="M14 0h12a2 2 0 0 1 2 2v3h10a2 2 0 0 1 0 4H2a2 2 0 0 1 0-4h10V2a2 2 0 0 1 2-2z" fill="#e6e6e6"/></svg>' +
      '<svg class="body" viewBox="0 0 36 32" width="36" height="32"><path d="M2 0h32a2 2 0 0 1 2 2v24a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6V2a2 2 0 0 1 2-2zm10 8a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1zm10 0a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1z" fill="#e6e6e6"/></svg>';
    inj.appendChild(wrap);
    function area() {
      var tb = inj.querySelector('.blocklyToolboxDiv'), fo = inj.querySelector('.blocklyFlyout');
      var r = inj.getBoundingClientRect(), right = r.left;
      [tb, fo].forEach(function (el) { if (el) { var b = el.getBoundingClientRect(); if (b.width) right = Math.max(right, b.right); } });
      return { left: r.left, top: r.top, width: right - r.left, height: r.height };
    }
    var shown = false;
    function show(on, open) {
      if (on && !shown) { var a = area(); wrap.style.width = a.width + 'px'; }
      shown = on;
      wrap.classList.toggle('show', on);
      wrap.classList.toggle('open', !!open);
    }
    var origDrag = Blockly.BlockDragger.prototype.dragBlock;
    Blockly.BlockDragger.prototype.dragBlock = function (e) {
      var r = origDrag.apply(this, arguments);
      if (this.workspace_ === workspace && e) {
        var a = area();
        var inside = e.clientX < a.left + a.width + 20 && e.clientY >= a.top && e.clientY <= a.top + a.height;
        var deletable = this.draggingBlock_ && this.draggingBlock_.isDeletable();
        show(inside && deletable, inside && this.wouldDeleteBlock_);
        var surf = this.workspace_.getBlockDragSurface && this.workspace_.getBlockDragSurface();
        if (surf && surf.getGroup) surf.getGroup().style.opacity = inside && deletable ? 0.7 : '';
      }
      return r;
    };
    var origEnd = Blockly.BlockDragger.prototype.endBlockDrag;
    Blockly.BlockDragger.prototype.endBlockDrag = function () {
      var r = origEnd.apply(this, arguments);
      show(false);
      var surf = workspace.getBlockDragSurface && workspace.getBlockDragSurface();
      if (surf && surf.getGroup) surf.getGroup().style.opacity = '';
      return r;
    };
  })();

  function newVar(type, label) {
    Blockly.prompt('新建' + label + '变量：', '', function (name) {
      name = (name || '').trim();
      if (!name) return;
      if (workspace.getVariable(name, type)) { toast('已经有叫“' + name + '”的变量了'); return; }
      workspace.createVariable(name, type);
      workspace.refreshToolboxSelection_();
    });
  }
  workspace.registerButtonCallback('MP_NEW_NUMBER', function () { newVar('', '数字类型'); });
  workspace.registerButtonCallback('MP_NEW_STRING', function () { newVar('string', '字符串类型'); });
  workspace.registerButtonCallback('MP_NEW_LIST', function () { newVar('list', '列表'); });
  workspace.registerButtonCallback('MP_NEW_MC', function () { newVar('mcnumber', ''); });

  // 自定义模块（函数）：名字 + 参数（数字或字符串 / 布尔值）
  Blockly.Procedures.externalProcedureDefCallback = function (mutation, cb) {
    var rows = [];
    var html = '<div class="form-row"><label>模块名称</label><input id="pName" placeholder="如：闪灯"></div>' +
      '<div id="pArgs"></div>' +
      '<div class="chips"><button id="pAddN">＋ 数字或字符串参数</button><button id="pAddB">＋ 布尔值参数</button></div>' +
      '<div class="hint">参数在模块里用“定义”积木上的参数小积木拿到。</div>';
    dialog('自定义模块', html, [{ text: '取消', onClick: function () { cb(null); } }, {
      text: '完成', ok: true, onClick: function () {
        var name = $('pName').value.trim();
        if (!name) { toast('先写模块名称'); return false; }
        var proccode = name, ids = [], names = [], defs = [];
        rows.forEach(function (r) {
          var n = r.input.value.trim() || ('参数' + (ids.length + 1));
          proccode += r.bool ? ' %b' : ' %s';
          ids.push(Blockly.utils.genUid());
          names.push(n);
          defs.push(r.bool ? 'false' : '');
        });
        var m = document.createElement('xml').ownerDocument.createElement('mutation');
        m.setAttribute('proccode', proccode);
        m.setAttribute('argumentids', JSON.stringify(ids));
        m.setAttribute('argumentnames', JSON.stringify(names));
        m.setAttribute('argumentdefaults', JSON.stringify(defs));
        m.setAttribute('warp', 'false');
        cb(m);
      }
    }]);
    function addRow(bool) {
      var div = document.createElement('div');
      div.className = 'form-row';
      div.innerHTML = '<label>' + (bool ? '布尔值参数' : '数字/字符串') + '</label><input placeholder="参数名">';
      $('pArgs').appendChild(div);
      rows.push({ bool: bool, input: div.querySelector('input') });
    }
    $('pAddN').onclick = function () { addRow(false); };
    $('pAddB').onclick = function () { addRow(true); };
  };

  // ---------------- MQTT 初始化参数（Mind+ 一样的 JSON）----------------
  window.MPApp = {};
  window.MPApp.editMqtt = function (json, done) {
    var s = {};
    try { s = JSON.parse(json || '{}'); } catch (e) { s = {}; }
    var p = s.params || {};
    var defServer = (CTX.server || location.hostname || '');
    var proj = CTX.mqttProject || '';
    var html =
      '<div class="form-row"><label>物联网平台</label><select id="mPlat"><option value="siot">SIoT（教师机 / 平台内置服务器）</option></select></div>' +
      '<div class="form-row"><label>服务器地址</label><input id="mWww" value="' + esc(p.siotwww || defServer) + '"></div>' +
      '<div class="form-row"><label>账号</label><input id="mId" value="' + esc(p.siotid || 'siot') + '"></div>' +
      '<div class="form-row"><label>密码</label><input id="mPwd" value="' + esc(p.siotpwd || 'dfrobot') + '"></div>' +
      (function () {
        var row = function (i) {
          var key = i === 0 ? 'topic' : 'topic_' + i;
          return '<div class="form-row"><label>Topic_' + i + '</label><input id="mT' + i + '" value="' + esc(p[key] || '') + '" placeholder="项目名/设备名"></div>';
        };
        // 一般只用 Topic_0：Topic_1~4 收起来，填过的话自动展开
        var more = [1, 2, 3, 4].some(function (i) { return p['topic_' + i]; });
        return row(0) + '<details class="more-topics"' + (more ? ' open' : '') + '><summary>更多主题（Topic_1~Topic_4）</summary>' +
          [1, 2, 3, 4].map(row).join('') + '</details>';
      })() +
      (proj ? '<div class="hint">本节课的 MQTT 项目：<b>' + esc(proj) + '</b>。主题要写成 “项目名/设备名”，如 ' + esc(proj) + '/' + esc(CTX.device || 'G01') + '</div>' +
        '<div class="chips">' + (CTX.topicSuggestions || []).map(function (t) { return '<button data-t="' + esc(t) + '">填入 ' + esc(t) + '</button>'; }).join('') + '</div>' : '');
    dialog('MQTT 初始化参数', html, [{ text: '取消' }, {
      text: '确定', ok: true, onClick: function () {
        var np = { siotwww: $('mWww').value.trim(), siotid: $('mId').value.trim(), siotpwd: $('mPwd').value, topic: $('mT0').value.trim() };
        for (var i = 1; i <= 4; i++) { var v = $('mT' + i).value.trim(); if (v) np['topic_' + i] = v; }
        done(JSON.stringify({ platform: 'siot', params: np }));
      }
    }]);
    document.querySelectorAll('.chips button[data-t]').forEach(function (b) {
      b.onclick = function () {
        var empty = [0, 1, 2, 3, 4].map(function (i) { return $('mT' + i); }).filter(function (el) { return !el.value; })[0] || $('mT0');
        empty.value = b.getAttribute('data-t');
      };
    });
  };

  window.MPApp.editPyMqtt = function (json, done) {
    var settings;
    try { settings = JSON.parse(json) || {}; } catch (e) { settings = {}; }
    var platforms = settings.platform_child || {};
    var siot = Object.assign({ Server: CTX.server || location.hostname, Port: '1883', User: 'siot', Password: 'dfrobot' }, platforms.siot);
    var easy = Object.assign({ Server: 'China', Port: '1883', Username: '', Password: '' }, platforms.easy_iot);
    function row(label, control) {
      return '<label class="form-row">' + label + control + '</label>';
    }
    function fields(prefix, cfg, userKey) {
      return row('端口', '<input required type="number" min="1" max="65535" id="' + prefix + 'Port" value="' + esc(cfg.Port) + '">') +
        row('账号', '<input id="' + prefix + 'User" value="' + esc(cfg[userKey]) + '">') +
        row('密码', '<input type="password" id="' + prefix + 'Password" value="' + esc(cfg.Password) + '">');
    }
    var html = row('物联网平台', '<select id="pyPlatform"><option value="siot">SIoT</option><option value="easy iot">EasyIoT</option></select>') +
      '<div id="pySiot">' + row('服务器地址', '<input id="siServer" value="' + esc(siot.Server) + '">') + fields('si', siot, 'User') + '</div>' +
      '<div id="pyEasy">' + row('服务器', '<select id="eiServer"><option value="China">EasyIoT 中国</option><option value="Global">EasyIoT 全球</option></select>') + fields('ei', easy, 'Username') + '</div>';
    dialog('行空板 MQTT 初始化参数', html, [{ text: '取消' }, { text: '确定', ok: true, onClick: function () {
      var isEasy = $('pyPlatform').value === 'easy iot';
      if (!$(isEasy ? 'eiPort' : 'siPort').reportValidity()) return false;
      function save(prefix, cfg, userKey) {
        cfg.Server = $(prefix + 'Server').value.trim();
        cfg.Port = $(prefix + 'Port').value;
        cfg[userKey] = $(prefix + 'User').value;
        cfg.Password = $(prefix + 'Password').value;
      }
      save('si', siot, 'User');
      save('ei', easy, 'Username');
      settings.platform = $('pyPlatform').value;
      settings.platform_child = Object.assign({}, platforms, { siot: siot, easy_iot: easy });
      done(JSON.stringify(settings));
    } }]);
    $('eiServer').value = easy.Server;
    $('pyPlatform').value = settings.platform === 'easy iot' ? 'easy iot' : 'siot';
    $('pyPlatform').onchange = function () {
      $('pySiot').hidden = this.value !== 'siot';
      $('pyEasy').hidden = this.value !== 'easy iot';
    };
    $('pyPlatform').onchange();
  };

  // 屏幕文字预览：128x64 黑底白字
  window.MPApp.previewText = function (block) {
    if (!block) return;
    var gen = function (name) {
      var t = block.getInputTargetBlock(name);
      if (!t) return '';
      return t.getFieldValue('TEXT') != null ? t.getFieldValue('TEXT') : t.getFieldValue('NUM');
    };
    var text = gen('TEXT'), x = Number(gen('X')) || 0, y = Number(gen('Y')) || 0;
    dialog('屏幕预览（128×64）', '<canvas id="pv" class="oled" width="128" height="64" style="width:384px;height:192px"></canvas><div class="hint" style="margin-left:0;text-align:center">实际字体以掌控板为准</div>');
    var c = $('pv').getContext('2d');
    c.fillStyle = '#000'; c.fillRect(0, 0, 128, 64);
    c.fillStyle = '#fff'; c.font = '12px "Microsoft YaHei", sans-serif'; c.textBaseline = 'top';
    c.fillText(text, x, y + 1);
  };

  // 屏幕显示图片：选一张图，转成黑白点阵（最大 128x64）
  window.MPApp.pickImage = function (value, done) {
    var info = {};
    try { info = JSON.parse(value || '{}') || {}; } catch (e) { info = {}; }
    var html = '<div class="form-row"><label>图片</label><input id="imgFile" type="file" accept="image/*"></div>' +
      '<div class="form-row"><label>宽 × 高</label><input id="imgW" type="number" min="1" max="128" value="' + (info.w || 50) + '"><input id="imgH" type="number" min="1" max="64" value="' + (info.h || 50) + '"></div>' +
      '<div class="form-row"><label>亮度阈值</label><input id="imgT" type="range" min="10" max="245" value="' + (info.t || 128) + '"></div>' +
      '<canvas id="imgPv" class="oled" width="128" height="64" style="width:384px;height:192px"></canvas>';
    var img = new Image();
    if (info.imgSrc) img.src = info.imgSrc;
    var result = info;
    function render() {
      if (!img.src) return;
      var w = Math.max(1, Math.min(128, Number($('imgW').value) || 50)), h = Math.max(1, Math.min(64, Number($('imgH').value) || 50));
      var th = Number($('imgT').value);
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(img, 0, 0, w, h);
      var px = cx.getImageData(0, 0, w, h).data;
      var rowBytes = Math.ceil(w / 8), bytes = new Uint8Array(rowBytes * h);
      var pv = $('imgPv').getContext('2d'); pv.fillStyle = '#000'; pv.fillRect(0, 0, 128, 64); pv.fillStyle = '#fff';
      for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
        var i = (yy * w + xx) * 4;
        var lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        if (lum < th) { bytes[yy * rowBytes + (xx >> 3)] |= 0x80 >> (xx & 7); pv.fillRect(xx, yy, 1, 1); }
      }
      var hex = Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      result = { imgSrc: img.src, w: w, h: h, t: th, bits: hex };
    }
    dialog('屏幕显示图片', html, [{ text: '取消' }, { text: '确定', ok: true, onClick: function () { if (result && result.bits) done(JSON.stringify(result)); } }]);
    img.onload = render;
    $('imgFile').onchange = function (e) {
      var f = e.target.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { img.src = rd.result; };
      rd.readAsDataURL(f);
    };
    ['imgW', 'imgH', 'imgT'].forEach(function (id) { $(id).oninput = render; });
  };

  // ---------------- 默认程序：ESP32 主程序 + 循环执行（Mind+ 新建项目就是这样）----------------
  function defaultProgram() {
    Blockly.Events.disable();
    try {
      workspace.clear();
      var xml = '<xml><block type="' + BOARD.head + '" x="80" y="80"><next><block type="control_forever"></block></next></block></xml>';
      Blockly.Xml.domToWorkspace(Blockly.Xml.textToDom(xml), workspace);
      workspace.clearUndo();
      updateUndoButton();
    } finally {
      Blockly.Events.enable();
    }
  }

  // ---------------- 代码区 ----------------
  var lastCode = '';
  var choosingStart = false;
  var editorReady = false;
  var lastCpp = '';
  // lastCode 始终是 MicroPython（存进作品里）；Mind+ 方式时代码区显示 C++（和 Mind+ 上传模式生成的一样）
  function codeOptions(extra) {
    return Object.assign({
      mqttServer: CTX.server || location.hostname,
      mqttPort: CTX.mqttPort,
      dictionaryKeysText: CTX.mpDictionaryKeysText !== false,
      dictionaryValuesText: CTX.mpDictionaryValuesText !== false
    }, extra);
  }
  function refreshCode() {
    var r = CG.generate(workspace, codeOptions());
    lastCode = r.code;
    var shown = r.code, warnings = r.warnings;
    if (upMode() === 'mindplus' && window.MPCppGen && window.MPCppGen.ready()) {
      var c = window.MPCppGen.generate(workspace);
      lastCpp = c.code;
      shown = c.code;
      warnings = c.warnings;
    }
    $('code').textContent = shown;
    var w = $('warn');
    w.hidden = !warnings.length;
    w.textContent = warnings.join('；');
  }
  var codeTimer = null;
  workspace.addChangeListener(function (e) {
    if (e.type === Blockly.Events.UI) return;
    updateUndoButton();
    clearTimeout(codeTimer);
    codeTimer = setTimeout(refreshCode, 200);
    // 单纯拖动工作区上的积木位置只存草稿，连接关系或参数有变化才重新交作品。
    var repositioned = e.type === Blockly.Events.MOVE && e.oldParentId === e.newParentId && e.oldInputName === e.newInputName;
    if (editorReady && !loading) workChanged(!repositioned);
    if (ruleBuilder && editorReady && !loading) scheduleRuleState();
  });
  $('btnCode').onclick = function () {
    var p = $('codePane');
    p.classList.toggle('hidden');
    this.classList.toggle('on', !p.classList.contains('hidden'));
    Blockly.svgResize(workspace);
  };
  $('btnSerial').onclick = function () {
    var p = $('serialPane');
    p.hidden = !p.hidden;
    this.classList.toggle('on', !p.hidden);
    Blockly.svgResize(workspace);
  };
  (function configureSerialPane() {
    var pane = $('serialPane');
    var output = $('serialOut');

    function bindSetting(id, key, apply) {
      var field = $(id);
      try {
        var stored = localStorage.getItem(key);
        if (Array.from(field.options).some(function (option) { return option.value === stored; })) field.value = stored;
      } catch (e) { /* 存储不可用时仍可在本页调整 */ }
      apply(field.value);
      field.onchange = function () {
        var atBottom = output.scrollHeight - output.scrollTop - output.clientHeight < 3;
        apply(field.value);
        if (atBottom) output.scrollTop = output.scrollHeight;
        Blockly.svgResize(workspace);
        try { localStorage.setItem(key, field.value); } catch (e) { /* 存储不可用 */ }
      };
    }

    bindSetting('serialFontSize', 'mpblocks.serialFontSize', function (value) {
      pane.style.setProperty('--serial-font-size', value + 'px');
    });
    bindSetting('serialHeight', 'mpblocks.serialHeight', function (value) {
      pane.style.setProperty('--serial-height', 'min(' + value + 'px, ' + (Number(value) > 270 ? '65vh' : '45vh') + ')');
    });
  })();
  $('btnCopy').onclick = function () {
    navigator.clipboard && navigator.clipboard.writeText($('code').textContent).then(function () { toast('代码已复制'); }, function () { toast('复制不了，手动选中复制'); });
  };
  window.addEventListener('resize', function () { Blockly.svgResize(workspace); });

  // ---------------- 打开 / 另存为 / 新建 ----------------
  var loading = false;
  // 程序是另一种主板的：换到那种主板再打开（返回 true 表示要换页面了）
  function wrongBoard(p, pending) {
    var b = window.MPProject.boardOf(p);
    if (!b || b === window.MP_BOARD) return false;
    switchBoard(b, pending ? p : null, true);
    return true;
  }
  function loadProjectJson(p) {
    if (wrongBoard(p, true)) return false;
    loading = true;
    Blockly.Events.disable();
    try {
      configureExtensions(p);
      var disconnected = window.MPProject.load(workspace, p);
      if (disconnected) toast('已拆开 ' + disconnected + ' 处积木形状不符的连接，请重新连接。', 4500);
      if (!workspace.getTopBlocks().length) defaultProgram();
      workspace.clearUndo();
      updateUndoButton();
    } finally {
      Blockly.Events.enable();
      loading = false;
    }
    refreshCode();
    if (ruleBuilder) postRuleState();
    return true;
  }
  $('btnNew').onclick = function () {
    dialog('新建项目', '清空现在的积木，从“' + (IS_PY ? 'Python主程序开始' : 'ESP32 主程序') + '”重新开始？', [{ text: '取消' }, {
      text: '新建', ok: true, onClick: function () { configureExtensions(null); defaultProgram(); refreshCode(); workChanged(true); if (ruleBuilder) postRuleState(); }
    }]);
  };
  function pickFile() { $('fileInput').value = ''; $('fileInput').click(); }

  // ---- 从老师给的起始程序 / 自己以前的程序开始 ----
  var STARTER = null;          // 课堂里：这一页老师给的起始程序（有才有）
  var uidTransfer = null;
  var uidStorageKey = '';
  var uidOutputTail = '';
  var loadedRfidTransfer = null;
  var UID_PATTERN = /^[0-9a-f]{4,20}$/i;
  function readCapturedUid() {
    if (!uidStorageKey) return '';
    try {
      var uid = localStorage.getItem(uidStorageKey) || '';
      return UID_PATTERN.test(uid) ? uid : '';
    } catch (e) { return ''; }
  }

  function reportUidToTaskSheet() {
    if (!uidTransfer || uidTransfer.role !== 'fill' || window.parent === window) return;
    window.parent.postMessage({
      type: 'mpblocks-rfid-uid',
      lesson: CTX.lesson,
      page: CTX.page,
      uid: readCapturedUid()
    }, location.origin);
  }

  window.addEventListener('storage', function (event) {
    if (event.key === uidStorageKey) reportUidToTaskSheet();
  });
  window.addEventListener('message', function (event) {
    if (event.origin === location.origin && event.source === window.parent && event.data?.type === 'mpblocks-rfid-uid-request') {
      reportUidToTaskSheet();
    }
  });

  async function setupUidTransfer() {
    if (!IS_PY || !studentHost() || !CTX.lesson || !CTX.page || !STARTER) return;
    var flow = STARTER.ittools && STARTER.ittools.rfidTransfer;
    if (!flow || !/^[a-z0-9-]{1,48}$/.test(flow.channel) || !['capture', 'fill'].includes(flow.role)) return;
    try {
      var me = await api('GET', '/api/auth/me');
      if (!me || !me.userId || me.role !== 'STUDENT') return;
      uidStorageKey = 'mpblocks.rfid.' + me.userId + '.' + CTX.lesson + '.' + flow.channel;
      uidTransfer = flow;
      if (flow.role === 'fill') {
        $('btnUseRfidUid').hidden = false;
        reportUidToTaskSheet();
      }
    } catch (e) { /* 手工填写仍可用 */ }
  }
  $('btnUseRfidUid').onclick = function () {
    var uid = readCapturedUid();
    if (!uid) { toast('请先在实验一运行并刷卡，看到串口输出后再回来。', 4500); return; }
    var dictionary = workspace.getBlockById(uidTransfer.blockId);
    var input = dictionary && dictionary.type === 'dictionary_init' && dictionary.getInputTargetBlock(uidTransfer.input);
    var field = input && input.isShadow() && input.getField('TEXT');
    if (!field) { toast('找不到字典的第二个键，请检查这处输入框，或手动填入 ' + uid, 5000); return; }
    field.setValue(CTX.mpDictionaryKeysText === false ? JSON.stringify(uid) : uid);
    refreshCode();
    workChanged(true);
    toast('已填入字典第二个键：' + uid);
  };
  function studentHost() { return !!host && !READONLY && !host.starterMode && !!(params.get('free') || (CTX.lesson && CTX.page)); }
  function historyAllowed() { return studentHost() && (!!params.get('free') || CTX.allowHistory !== false); }
  function fmtTime(t) {
    var d = new Date(t);
    if (isNaN(d)) return '';
    var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }
  function historyLabel(h) {
    if (h.kind === 'free') return '“图形化编程”随时练习';
    if (h.kind === 'file') return h.courseName + ' · ' + h.pageTitle + ' · 交过的作品 ' + h.fileName;
    return h.courseName + ' · ' + h.pageTitle;
  }
  function loadHistory() {
    var q = CTX.lesson && CTX.page && !params.get('free') ? '?lessonId=' + CTX.lesson + '&pageId=' + CTX.page : '';
    return api('GET', '/api/student/mpblocks/history' + q);
  }
  async function fetchHistory(h) {
    if (h.kind === 'work') return (await api('GET', '/api/student/mpblocks/history/work/' + h.lessonId + '/' + h.pageId)).project;
    if (h.kind === 'free') return (await api('GET', '/api/student/mpblocks/free')).project;
    var r = await fetch('/api/homework/submissions/' + h.submissionId + '/file', { credentials: 'same-origin' });
    if (!r.ok) throw new Error('下载作品失败（' + r.status + '）');
    return window.MPProject.fromFile(await r.blob());
  }
  function useProject(p, msg, submit) {
    choosingStart = false;
    if (p) { if (!loadProjectJson(p)) return; }
    else { defaultProgram(); refreshCode(); }
    workChanged(submit);
    if (msg) toast(msg);
  }
  // 选项：老师给的起始程序 / 我以前的程序（列表）/ 电脑里的文件 / 空白
  function chooseStart(title, intro, opts, history, onClose) {
    var html = '<p class="muted">' + esc(intro) + '</p><div class="start-opts">';
    if (opts.starter) html += '<label class="opt"><input type="radio" name="st" value="starter" checked> <b>老师给的起始程序</b></label>';
    if (history && history.length) {
      html += '<div class="opt"><b>我以前的程序</b><div class="hist">';
      history.forEach(function (h, i) {
        html += '<label><input type="radio" name="st" value="h' + i + '"' + (!opts.starter && i === 0 ? ' checked' : '') + '> '
          + esc(historyLabel(h)) + ' <span class="muted">' + esc(fmtTime(h.time)) + '</span></label>';
      });
      html += '</div></div>';
    } else if (opts.historyEmpty) {
      html += '<div class="opt muted">我以前的程序：还没有</div>';
    }
    if (opts.file) html += '<label class="opt"><input type="radio" name="st" value="file"' + (!opts.starter && !(history && history.length) ? ' checked' : '') + '> <b>电脑里的文件</b>（.mpcode / .mp，Mind+ 做的也行）</label>';
    if (opts.blank) html += '<label class="opt"><input type="radio" name="st" value="blank"' + (!opts.starter && !(history && history.length) ? ' checked' : '') + '> <b>空白</b>（只有主程序积木）</label>';
    html += '</div>';
    dialog(title, html, [{ text: '取消' }, {
      text: '确定', ok: true, onClick: function () {
        var el = document.querySelector('#dlgBody input[name=st]:checked');
        if (!el) { toast('先选一项'); return false; }
        var v = el.value;
        if (v === 'file') { pickFile(); return; }
        if (v === 'blank') { useProject(null, '已换成空白程序', !choosingStart); return; }
        if (v === 'starter') { useProject(JSON.parse(JSON.stringify(STARTER)), '已载入老师给的起始程序', !choosingStart); return; }
        var h = history[Number(v.slice(1))];
        fetchHistory(h).then(function (p) {
          if (!p) throw new Error('这份程序是空的');
          useProject(p, '已载入：' + historyLabel(h), true);
        }).catch(function (err) { toast('打不开：' + (err.message || err), 5000); });
      }
    }], onClose);
  }
  // 第一次打开这一页（本节课还没存过）：选从哪里开始；没有可选的就直接空白
  async function firstOpenChooser() {
    var history = [];
    if (historyAllowed()) { try { history = await loadHistory(); } catch (e) { history = []; } }
    if (!STARTER && !history.length) { defaultProgram(); refreshCode(); return; }
    choosingStart = true;
    defaultProgram(); refreshCode();
    chooseStart('从哪里开始？', '这一页还没有你的程序，选一个开始（之后自动保存在这一页）：', { starter: !!STARTER, blank: true }, history,
      function () { choosingStart = false; });
  }
  $('btnOpen').onclick = async function () {
    if (!studentHost() || (!STARTER && !historyAllowed())) { pickFile(); return; }
    var history = [];
    if (historyAllowed()) { try { history = await loadHistory(); } catch (e) { toast('读取以前的程序失败：' + (e.message || e), 4000); } }
    chooseStart('打开程序', '换成下面选的程序，现在的积木会被替换（要留着可以先点“另存为”存到电脑）：',
      { starter: !!STARTER, file: true, historyEmpty: historyAllowed() }, history);
  };
  $('fileInput').onchange = async function (e) {
    var f = e.target.files[0];
    if (!f) return;
    try {
      if (!loadProjectJson(await window.MPProject.fromFile(f))) return;
      choosingStart = false;
      workChanged(true);
      toast('已打开 ' + f.name);
    } catch (err) {
      toast('打不开：' + (err.message || err), 5000);
    }
  };
  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  $('btnSaveAs').onclick = function () {
    refreshCode();
    download(window.MPProject.toMpcode(workspace, lastCode, codeOptions()), (CTX.fileName || (IS_PY ? '行空板程序' : '掌控板程序')) + '.' + BOARD.ext);
  };

  // ---------------- 上传方式：Mind+ 方式（学生机上的掌控板助手本机编译）/ MicroPython 方式（浏览器串口）----------------
  // 默认运行方式老师定（系统设置 + 每堂课可改）：有实物 → Mind+ 方式，没有实物 → 模拟运行。
  // 每次进入课堂实验取这堂课的默认设置，学生可在打开的编辑器里临时切换。
  var UP = { pref: 'mindplus', agent: null, busy: false, loaded: {}, teacherDefault: 'HARDWARE' };
  var UH = { job: null, msg: '', stopping: false, starting: false, checking: false };
  function prefKey() { return 'mpblocks.upMode3.' + (IS_PY ? 'py.' : '') + UP.teacherDefault; }
  function classroomEditor() { return !!(CTX.lesson && CTX.page); }
  if (IS_PY) { $('outTitle').textContent = '行空板输出'; $('btnSerial').title = '显示 / 隐藏 行空板输出'; }
  var PY_MODES = { auto: 1, sim: 1, uhrun: 1, pyfile: 1 }, HP_MODES = { mindplus: 1, mpy: 1, auto: 1, sim: 1 };
  function loadPref() {
    if (demoPage) { UP.pref = 'sim'; return; }
    var def = UP.teacherDefault === 'SIM' ? 'sim' : IS_PY ? 'uhrun' : 'mindplus';
    UP.pref = def;
    if (classroomEditor()) return;
    try {
      UP.pref = localStorage.getItem(prefKey()) || (!IS_PY && UP.teacherDefault === 'HARDWARE' && localStorage.getItem('mpblocks.upMode2')) || def;
    } catch (e) { /* 无痕模式 */ }
    if (!(IS_PY ? PY_MODES : HP_MODES)[UP.pref]) UP.pref = def;
  }
  if (IS_PY) {
    $('upMode').innerHTML = '<option value="auto">自动（有实体板就用实物）</option><option value="sim">模拟运行（没有实物）</option><option value="uhrun">在行空板上运行（插数据线）</option><option value="pyfile">下载 .py（拷到行空板运行）</option>';
    $('upMode').title = '自动：助手检测到行空板时用实物，否则用模拟器。也可手动选择运行方式。';
  }
  if (demoPage) $('upMode').disabled = true;
  loadPref();
  function agentReady() { return !!(UP.agent && UP.agent.online && UP.agent.mindplus && window.MPCppGen && window.MPCppGen.ready()); }
  function upMode() {
    if (demoPage) return 'sim';
    if (IS_PY && UP.pref === 'auto') {
      if (UH.job || UH.starting) return 'uhrun';
      if (SIM.running) return 'sim';
      return UP.agent && UP.agent.online && UP.agent.unihiker ? 'uhrun' : 'sim';
    }
    if (UP.pref === 'mpy' || UP.pref === 'mindplus' || UP.pref === 'sim' || UP.pref === 'pyfile' || UP.pref === 'uhrun') return UP.pref;
    return agentReady() ? 'mindplus' : 'mpy';
  }
  async function loadMindplusPrims(files) {
    for (var i = 0; i < files.length; i++) {
      var name = files[i];
      if (UP.loaded[name]) continue;
      var r = await fetch('/api/mpagent/mindplus/' + encodeURIComponent(name) + '.js', { credentials: 'same-origin' });
      if (!r.ok) continue;
      window.MPCppGen.loadPrims(name, await r.text());
      UP.loaded[name] = true;
    }
  }
  async function checkAgent() {
    var before = upMode();
    try {
      UP.agent = await api('GET', '/api/mpagent/client/status');
      if (UP.agent.files && UP.agent.files.length && window.MPCppGen && !window.MPCppGen.ready()) await loadMindplusPrims(UP.agent.files);
    } catch (e) {
      UP.agent = null;
    }
    applyMode();
    if (upMode() !== before) refreshCode();
  }
  function applyMode() {
    if (peerPreview) return;
    var m = upMode();
    $('upMode').value = UP.pref;
    var mp = m === 'mindplus', sim = m === 'sim', pyf = m === 'pyfile', uh = m === 'uhrun';
    $('btnConnect').hidden = mp || sim || pyf || uh;
    $('btnFlash').hidden = mp || sim || pyf || uh;
    $('serialInput').hidden = mp || pyf || uh;
    $('codeLang').textContent = mp ? 'C++（Mind+ 上传模式，只读）' : IS_PY ? 'Python（只读）' : 'MicroPython（只读）';
    applySim(sim);
    if (sim) return;
    if (uh) {
      var us = $('devState'), ua = UP.agent;
      if (UH.job) { us.className = 'state on'; us.textContent = UH.msg || '行空板 · 运行中'; }
      else if (!ua || !ua.online) { us.className = 'state off'; us.textContent = '没有打开助手'; }
      else if (!ua.unihiker) { us.className = 'state off'; us.textContent = '助手 · 没连上行空板'; }
      else { us.className = 'state on'; us.textContent = '行空板 · ' + ua.unihiker; }
      us.title = '用数据线插好行空板，学生机上打开“掌控板助手”（新版也管行空板），程序会传到行空板上运行';
      $('btnUpload').disabled = UH.stopping || (UH.starting && !UH.job);
      $('btnUpload').textContent = UH.job ? '■ 停止' : '▶ 在行空板上运行';
      return;
    }
    if (pyf) {
      var st = $('devState');
      st.className = 'state off';
      st.textContent = '行空板 · 下载程序文件';
      st.title = '把程序存成 .py 文件，用行空板网页（10.1.2.3）或文件管理拷到行空板上运行';
      $('btnUpload').disabled = false;
      $('btnUpload').textContent = '下载 .py';
      return;
    }
    $('btnUpload').textContent = '上传到设备';
    if (mp) {
      if (UP.busy) return;
      var s = $('devState'), a = UP.agent;
      if (!a || !a.online) { s.className = 'state off'; s.textContent = '没有打开掌控板助手'; }
      else if (!a.mindplus) { s.className = 'state off'; s.textContent = '助手没找到 Mind+'; }
      else if (!window.MPCppGen.ready()) { s.className = 'state off'; s.textContent = '缺 Mind+ 的掌控板文件'; }
      else { s.className = 'state ' + (a.port ? 'on' : 'off'); s.textContent = a.port ? '掌控板助手 · ' + a.port : '掌控板助手 · 没插板子'; }
      $('btnUpload').disabled = false;
    } else {
      setDev(serial ? serial.connected() : false);
    }
  }
  $('upMode').onchange = function () {
    UP.pref = this.value;
    if (!classroomEditor()) {
      try { localStorage.setItem(prefKey(), UP.pref); } catch (e) { /* 无痕模式 */ }
    }
    applyMode();
    refreshCode();
  };

  // ---------------- 模拟运行：右边显示虚拟掌控板，程序在电脑里跑 ----------------
  var SIM = { mounted: false, running: false };
  function applySim(on) {
    var pane = $('simPane');
    if (!window.MPSim) { pane.hidden = true; return; }
    if (on && !SIM.mounted) {
      SIM.mounted = true;
      window.MPSim.mount(pane, {
        onOut: function (t) { appendRunOutput(t); },
        onError: function (t) {
          appendOut('\n出错了：' + t + '\n程序停在这里了，改好积木再点“模拟运行”。\n');
          $('serialPane').hidden = false;
          $('btnSerial').classList.add('on');
          Blockly.svgResize(workspace);
          toast('程序出错了，看下面“串口”里的说明', 4000);
        },
        onState: function (r) { if (!r) flushRunOutput(); SIM.running = r; applyMode(); }
      });
    }
    if (!on && SIM.mounted && SIM.running) window.MPSim.stop();
    var changed = pane.hidden === on;
    pane.hidden = !on;
    if (changed) Blockly.svgResize(workspace);
    if (!on) return;
    var s = $('devState');
    s.className = 'state ' + (SIM.running ? 'on' : 'off');
    s.textContent = SIM.running ? '模拟器 · 运行中' : '模拟器';
    s.title = '';
    var b = $('btnUpload');
    b.disabled = false;
    b.textContent = SIM.running ? '■ 停止' : '▶ 模拟运行';
  }
  function runSim() {
    if (SIM.running) { window.MPSim.stop(); return; }
    var r = CG.generate(workspace, codeOptions({ sim: true, captureRfidUid: capturesUid() }));
    uidOutputTail = '';
    outBuf = '';
    appendOut('');
    window.MPSim.run(r.code, { localOnly: !!demoPage });
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function appendOut(t) {
    outBuf = (outBuf + t).slice(-20000);
    var o = $('serialOut');
    o.textContent = outBuf;
    o.scrollTop = o.scrollHeight;
  }
  function capturesUid() { return !!uidTransfer && uidTransfer.role === 'capture'; }
  function uidOutputLine(line) {
    var prefix = CG.uidOutputPrefix;
    if (!line.startsWith(prefix)) return line;
    var uid = line.slice(prefix.length).trim();
    if (UID_PATTERN.test(uid)) {
      try { localStorage.setItem(uidStorageKey, uid); } catch (e) { /* 串口仍会显示卡号 */ }
    }
    return line.slice(prefix.length);
  }
  function appendRunOutput(text) {
    if (!capturesUid()) { appendOut(text); return; }
    var lines = (uidOutputTail + text).split('\n');
    uidOutputTail = lines.pop();
    if (lines.length) appendOut(lines.map(uidOutputLine).join('\n') + '\n');
  }
  function flushRunOutput() {
    if (uidOutputTail) appendOut(uidOutputLine(uidOutputTail));
    uidOutputTail = '';
  }
  async function uploadViaAgent() {
    if (!UP.agent || !UP.agent.online) {
      dialog('没有打开掌控板助手', 'Mind+ 方式要在这台电脑上打开“掌控板助手”（交付包“学生机脚本”里的 ITtools掌控板助手.exe），它会用这台电脑上的 Mind+ 编译并写进掌控板。<div class="hint" style="margin-left:0">也可以把上传方式换成“MicroPython 方式”。</div>');
      return;
    }
    if (!window.MPCppGen.ready()) { dialog('还不能用 Mind+ 方式', '平台还没拿到 Mind+ 的掌控板积木文件。请确认这台电脑的 Mind+ 下载过掌控板和网络扩展，助手会自动交给平台。'); return; }
    refreshCode();
    UP.busy = true;
    var btn = $('btnUpload');
    btn.disabled = true;
    $('serialPane').hidden = false;
    $('btnSerial').classList.add('on');
    Blockly.svgResize(workspace);
    outBuf = '';
    appendOut('');
    var s = $('devState');
    try {
      // 网页占着串口时助手写不进去：先断开
      if (serial && serial.connected()) { try { await serial.disconnect(); } catch (e) { /* 不要紧 */ } }
      s.className = 'state on';
      s.textContent = '发给掌控板助手…';
      var job = await api('POST', '/api/mpagent/client/jobs', { code: lastCpp });
      var from = 0;
      for (;;) {
        await sleep(800);
        var j = await api('GET', '/api/mpagent/client/jobs/' + job.id + '?logFrom=' + from);
        if (j.log) appendOut(j.log);
        from = j.logEnd;
        s.textContent = j.message || j.status;
        s.title = s.textContent;
        if (j.status === 'DONE') { toast(j.message || '上传完成', 4000); break; }
        if (j.status === 'FAILED') { s.className = 'state off'; dialog('上传失败', esc(j.message || '') + '<div class="hint" style="margin-left:0">详细输出在下面的“掌控板输出”里。</div>'); break; }
      }
    } catch (err) {
      s.className = 'state off';
      dialog('上传失败', esc(err.message || err));
    } finally {
      UP.busy = false;
      btn.disabled = false;
      setTimeout(applyMode, 4000);
    }
  }

  // ---------------- 行空板：助手把程序传到板子上运行，输出显示在下面 ----------------
  async function runOnUnihiker() {
    if (UH.job) {
      UH.stopping = true;
      applyMode();
      try { await api('POST', '/api/mpagent/client/jobs/' + UH.job + '/stop'); } catch (e) { /* 下面轮询会收尾 */ }
      return;
    }
    var a = UP.agent;
    if (!a || !a.online) {
      dialog('没有打开助手', '在行空板上运行，要在这台电脑上打开“掌控板助手”（交付包“学生机脚本”里的 ITtools掌控板助手.exe，1.2.0 以上的版本也管行空板），它会把程序传到行空板上运行。<div class="hint" style="margin-left:0">没有板子时可以把运行方式换成“模拟运行”。</div>');
      return;
    }
    if (!a.unihiker) {
      dialog('助手没连上行空板', '请用数据线把行空板插到这台电脑上，等板子开机、屏幕亮起来（大约半分钟），再点一次“在行空板上运行”。<div class="hint" style="margin-left:0">插好后电脑会多出一块网卡，行空板的地址是 10.1.2.3；助手每 20 秒左右检查一次。</div>');
      checkAgent();
      return;
    }
    refreshCode();
    $('serialPane').hidden = false;
    $('btnSerial').classList.add('on');
    Blockly.svgResize(workspace);
    outBuf = '';
    uidOutputTail = '';
    appendOut('');
    try {
      var code = capturesUid() ? CG.generate(workspace, codeOptions({ captureRfidUid: true })).code : lastCode;
      var job = await api('POST', '/api/mpagent/client/jobs', { code: code, kind: 'unihiker' });
      UH.job = job.id;
      UH.msg = '发给助手…';
      UH.stopping = false;
      applyMode();
      var from = 0;
      for (;;) {
        await sleep(700);
        var j = await api('GET', '/api/mpagent/client/jobs/' + job.id + '?logFrom=' + from);
        if (j.log) appendRunOutput(j.log);
        from = j.logEnd;
        UH.msg = j.status === 'RUNNING' ? '行空板 · 运行中' : (j.message || j.status);
        applyMode();
        if (j.status === 'DONE') { toast(j.message || '程序运行完了', 3000); break; }
        if (j.status === 'STOPPED') { toast('已停止', 2000); break; }
        if (j.status === 'FAILED') { dialog('没有运行成功', esc(j.message || '') + '<div class="hint" style="margin-left:0">详细输出在下面的“行空板输出”里。</div>'); break; }
      }
    } catch (err) {
      dialog('没有运行成功', esc(err.message || err));
    } finally {
      flushRunOutput();
      UH.job = null;
      UH.stopping = false;
      applyMode();
    }
  }

  // ---------------- 串口：连接、上传 ----------------
  var serial = window.MplSerial ? new window.MplSerial() : null;
  function setDev(on, text) {
    if ((upMode() === 'mindplus' || upMode() === 'sim') && !text) return;
    var s = $('devState');
    s.className = 'state ' + (on ? 'on' : 'off');
    s.textContent = text || (on ? '已连接掌控板' : '未连接设备');
    $('btnUpload').disabled = !on;
    $('btnConnect').textContent = on ? '断开' : '连接设备';
  }
  var outBuf = '';
  if (serial) {
    serial.onText = function (t) {
      outBuf = (outBuf + t).slice(-20000);
      var o = $('serialOut');
      o.textContent = outBuf;
      o.scrollTop = o.scrollHeight;
    };
    serial.onStatus = function () { setDev(serial.connected()); };
    serial.onReconnected = function () { setDev(true); };
  }
  $('btnConnect').onclick = async function () {
    if (!serial || !window.MplSerial.supported()) {
      dialog('连不上掌控板', '这个浏览器不能连接掌控板。请用 Chrome 或 Edge 打开；学生机要先运行一次交付包里的“配置学生机浏览器.bat”。');
      return;
    }
    try {
      if (serial.connected()) { await serial.disconnect(); setDev(false); return; }
      await serial.connect();
      setDev(true);
      var kind = serial.deviceKind ? serial.deviceKind() : '';
      if (kind === 'idf') dialog('板子里不是 MicroPython', '这块板子现在跑的不是 MicroPython（可能是 Mind+ 上传模式刷进去的程序）。点上面的“刷固件”给它刷一次 MicroPython 固件。');
    } catch (err) {
      setDev(false);
      if (err && err.name !== 'NotFoundError') toast('没连上：' + (err.message || err), 5000);
    }
  };
  $('btnUpload').onclick = async function () {
    if (UH.checking || (UH.starting && !UH.job)) return;
    if (IS_PY && UP.pref === 'auto' && !UH.job && !SIM.running) {
      UH.checking = true;
      try { await checkAgent(); }
      finally { UH.checking = false; }
    }
    if (upMode() === 'sim') { runSim(); return; }
    if (upMode() === 'uhrun') {
      if (UH.job) { await runOnUnihiker(); return; }
      UH.starting = true;
      applyMode();
      try { await runOnUnihiker(); }
      finally { UH.starting = false; applyMode(); }
      return;
    }
    if (upMode() === 'pyfile') {
      refreshCode();
      download(new Blob([lastCode], { type: 'text/x-python' }), (CTX.fileName || '行空板程序') + '.py');
      toast('已下载 .py 文件，拷到行空板上运行', 4000);
      return;
    }
    if (upMode() === 'mindplus') { await uploadViaAgent(); return; }
    refreshCode();
    var btn = this;
    btn.disabled = true;
    $('serialPane').hidden = false;
    $('btnSerial').classList.add('on');
    Blockly.svgResize(workspace);
    try {
      await serial.saveMain(lastCode, function (step) { setDev(true, step); });
      setDev(true, '上传完成');
      toast('上传完成，程序已经在掌控板上运行');
    } catch (err) {
      setDev(serial.connected(), '上传失败');
      dialog('上传失败', esc(err.message || err) + '<div class="hint" style="margin-left:0">板子卡住时：按一下掌控板背面的复位键再上传；还不行就点“刷固件”。</div>');
    } finally {
      btn.disabled = !serial.connected();
    }
  };
  $('btnClear').onclick = function () { outBuf = ''; $('serialOut').textContent = ''; };
  $('serialInput').onkeydown = function (e) {
    if (e.key === 'Enter' && upMode() === 'sim') { window.MPSim.serial(this.value + '\n'); appendOut('> ' + this.value + '\n'); this.value = ''; return; }
    if (e.key === 'Enter' && serial && serial.connected()) { serial._write(this.value + '\r'); this.value = ''; }
  };
  $('btnFlash').onclick = function () {
    if (window.MPFlash) window.MPFlash.open({ serial: serial, dialog: dialog, toast: toast });
    else dialog('刷固件', '刷固件功能还没有加载。');
  };

  // ---------------- 课堂：自动保存、提交作品 ----------------
  var canSubmit = false;
  var showAutoScore = false;
  function showScore(submission) {
    $('workScore').hidden = !showAutoScore;
    if (!showAutoScore) return;
    var score = submission && submission.autoScore;
    var max = submission && submission.autoMax;
    $('workScore').textContent = score == null ? '自动评分：待评分' : '自动评分：' + score + (max == null ? ' 分' : ' / ' + max);
  }
  function workChanged(submit) {
    if (!host || !host.save || READONLY || choosingStart) return;
    workSync.change(!!(submit && canSubmit && CTX.lesson && CTX.page));
  }
  var workSync = window.createMpWorkSync({
    ready: function () { return editorReady && !choosingStart && !loading && !workspace.isDragging(); },
    capture: function () {
      refreshCode();
      var extra = host && host.starterMode && loadedRfidTransfer ? { rfidTransfer: loadedRfidTransfer } : undefined;
      return { project: window.MPProject.toProject(workspace, extra), code: lastCode, options: codeOptions() };
    },
    save: function (snapshot, keepalive) {
      return host.save(snapshot.project, snapshot.code, keepalive);
    },
    submit: function (snapshot, keepalive) {
      var archive = window.MPProject.projectToMpcode(snapshot.project, snapshot.code, snapshot.options);
      return host.submit(archive, snapshot.code, keepalive);
    },
    state: function (stage, value) {
      var saveState = $('saveState'), submitState = $('submitState');
      if (stage === 'busy') $('btnSubmit').disabled = value || !canSubmit;
      if (stage === 'pending') {
        saveState.textContent = '未保存';
        if (value.submit) submitState.textContent = '修改后等待自动提交…';
      }
      if (stage === 'saving') saveState.textContent = '保存中…';
      if (stage === 'saved') saveState.textContent = value ? '有新修改待保存' : '已自动保存';
      if (stage === 'submitting') submitState.textContent = '正在提交并评分…';
      if (stage === 'submitted') {
        var result = value.result || {};
        if (result.canSubmit === false) canSubmit = false;
        if (result.config) showAutoScore = result.config.autoGrade !== false && result.config.autoVisibility !== 'NONE';
        showScore(result.submission);
        submitState.textContent = value.pending ? '有新修改待提交…' : value.manual ? '作品已提交' : '作品已自动提交';
        if (value.manual) toast(result.message || '作品已提交');
      }
      if (stage === 'error') {
        var message = (value.stage === 'save' ? '保存失败：' : '提交失败：') + (value.error.message || value.error);
        if (value.stage === 'save') saveState.textContent = '保存失败';
        if (!$('workResult').hidden) submitState.textContent = message;
        if (value.manual) toast(message, 5000);
      }
    }
  });
  window.addEventListener('online', workSync.resume);
  window.addEventListener('pagehide', function () {
    if (!editorReady) return;
    Blockly.Events.fireNow_();
    workSync.flush();
  });
  $('btnSubmit').onclick = function () {
    if (!canSubmit) return;
    Blockly.Events.fireNow_();
    workSync.submit();
  };

  // ---------------- 启动 ----------------
  if (READONLY) { $('btnNew').hidden = true; $('btnOpen').hidden = true; }
  // 代码区默认收起来（老师定 2026-11-24），积木区宽一些；点“代码区”可以打开
  $('codePane').classList.add('hidden');
  $('btnCode').classList.remove('on');
  setTimeout(function () { Blockly.svgResize(workspace); }, 0);
  if (peerPreview || ruleBuilder) {
    ['upMode', 'devState', 'btnConnect', 'btnUpload', 'btnFlash', 'btnSerial'].forEach(function (id) { $(id).hidden = true; });
  } else if (demoPage) applyMode();
  else {
    checkAgent();
    setInterval(checkAgent, 15000);
  }

  // ---------------- 图形化设置得分点桥接 ----------------
  var rulePickMode = false;
  var rulePickedBlockId = null;
  var ruleStateTimer = null;
  var ruleBanner = null;
  function collectBlockLabels() {
    var map = {};
    var spec = window.MP_SPEC;
    if (!spec || !Array.isArray(spec.blocks)) return map;
    spec.blocks.forEach(function (b) {
      var texts = [];
      var inputs = {};
      (b.lines || []).forEach(function (ln) {
        if (ln.text) texts.push(ln.text);
        (ln.args || []).forEach(function (a) {
          if (a.name) inputs[a.name] = a.name;
        });
      });
      map[b.type] = { text: texts.join(' '), cat: b.cat || '', inputs: inputs };
    });
    return map;
  }
  function setRuleHighlight(blockId) {
    if (rulePickedBlockId) {
      var prev = workspace.getBlockById(rulePickedBlockId);
      if (prev && prev.getSvgRoot && prev.getSvgRoot()) prev.getSvgRoot().classList.remove('mp-rule-picked');
    }
    rulePickedBlockId = blockId || null;
    if (rulePickedBlockId) {
      var cur = workspace.getBlockById(rulePickedBlockId);
      if (cur && cur.getSvgRoot && cur.getSvgRoot()) cur.getSvgRoot().classList.add('mp-rule-picked');
    }
  }
  function postRuleState(extra) {
    if (!ruleBuilder || window.parent === window) return;
    try {
      var msg = Object.assign({
        type: 'mpblocks-rule-state',
        project: window.MPProject.toProject(workspace),
        starter: ruleStarterProject,
        labels: collectBlockLabels(),
        board: window.MP_BOARD,
        pickMode: rulePickMode,
        pickedBlockId: rulePickedBlockId
      }, extra || {});
      window.parent.postMessage(msg, location.origin);
    } catch (e) { /* 忽略 */ }
  }
  function scheduleRuleState() {
    clearTimeout(ruleStateTimer);
    ruleStateTimer = setTimeout(function () { postRuleState(); }, 200);
  }
  function setRulePickMode(on) {
    rulePickMode = !!on;
    document.body.classList.toggle('rule-pick-mode', rulePickMode);
    if (ruleBanner) ruleBanner.hidden = !rulePickMode;
    postRuleState();
  }
  if (ruleBuilder) {
    ruleBanner = document.createElement('div');
    ruleBanner.className = 'rule-pick-banner';
    ruleBanner.textContent = '点选模式：点击画布上任意积木，在右侧添加对应得分点';
    ruleBanner.hidden = true;
    $('blocklyDiv').appendChild(ruleBanner);
    $('blocklyDiv').addEventListener('pointerdown', function (e) {
      if (!rulePickMode) return;
      var target = e.target;
      if (!target || !target.closest) return;
      if (target.closest('.blocklyFlyout') || target.closest('.blocklyToolboxDiv') || target.closest('.blocklyZoom')) return;
      var blkEl = target.closest('.blocklyBlockCanvas .blocklyDraggable[data-id]');
      if (!blkEl) return;
      var id = blkEl.getAttribute('data-id');
      var blk = id && workspace.getBlockById(id);
      if (!blk) return;
      while (blk && blk.isShadow && blk.isShadow() && blk.getParent()) blk = blk.getParent();
      e.preventDefault();
      e.stopPropagation();
      setRuleHighlight(blk.id);
      postRuleState({ type: 'mpblocks-rule-pick', blockId: blk.id });
    }, true);
    window.addEventListener('message', async function (e) {
      if (e.origin !== location.origin) return;
      var d = e.data || {};
      if (d.type !== 'mpblocks-rule-cmd') return;
      if (d.cmd === 'setPickMode') {
        setRulePickMode(!!d.value);
      } else if (d.cmd === 'highlightBlock') {
        setRuleHighlight(d.blockId || null);
        if (d.blockId && workspace.getBlockById(d.blockId)) {
          try { workspace.centerOnBlock(d.blockId); } catch (err) { /* 忽略 */ }
        }
      } else if (d.cmd === 'loadStarter') {
        if (ruleStarterProject) {
          if (loadProjectJson(ruleStarterProject)) toast('已载入起始程序');
        } else {
          defaultProgram();
          refreshCode();
          toast('该页未设置起始程序，已重置为空白');
        }
        setRuleHighlight(null);
        postRuleState();
      } else if (d.cmd === 'openFile') {
        $('fileInput').click();
      } else if (d.cmd === 'requestSnapshot') {
        postRuleState();
      } else if (d.cmd === 'exportMpcode') {
        refreshCode();
        var blob = window.MPProject.toMpcode(workspace, lastCode, codeOptions());
        var buf = await blob.arrayBuffer();
        window.parent.postMessage({ type: 'mpblocks-rule-mpcode', reqId: d.reqId, buffer: buf, ext: BOARD.ext }, location.origin, [buf]);
      }
    });
  }
  async function boot() {
    var pending = takeSession('mpblocks.pending'), forced = takeSession('mpblocks.forceBoard');
    if (host && host.load) {
      try {
        var r = await host.load();
        Object.assign(CTX, r.context || {});
        STARTER = r.starter || null;
        loadedRfidTransfer = (r.project && r.project.ittools && r.project.ittools.rfidTransfer)
          || (STARTER && STARTER.ittools && STARTER.ittools.rfidTransfer) || null;
        starterLegacyRfid = projectOpcodes(STARTER).some(function (op) { return /^ittools_rfid_/.test(op); });
        configureExtensions(r.project || STARTER);
        if (!pending && !forced && !r.project && r.fresh && studentHost() && STARTER && wrongBoard(STARTER, false)) return;
        await setupUidTransfer();
        if (CTX.label) $('ctxInfo').textContent = CTX.label;
        if (CTX.runMode === 'SIM' || CTX.runMode === 'HARDWARE') { UP.teacherDefault = CTX.runMode; loadPref(); applyMode(); refreshCode(); }
        if (host.submit && !READONLY) {
          canSubmit = r.canSubmit !== false;
          latestSubmission = r.submission;
          showAutoScore = r.showAutoScore === true;
          $('btnSubmit').hidden = !canSubmit;
          $('workResult').hidden = false;
          showScore(r.submission);
          $('submitState').textContent = !canSubmit ? '当前不可提交' : r.submission ? '作品已提交' : '修改积木后自动提交';
        }
        // 换主板后：先用新主板的空白程序（自动保存会盖掉原来另一种主板的程序）；打开文件换过来的：载入那个文件
        if (pending) { try { if (loadProjectJson(JSON.parse(pending))) workChanged(true); return; } catch (e) { /* 坏了就算了 */ } }
        if (forced === window.MP_BOARD && r.project && window.MPProject.boardOf(r.project) !== window.MP_BOARD) {
          defaultProgram(); refreshCode(); workChanged(false); return;
        }
        if (r.project) { if (wrongBoard(r.project, false)) return; loadProjectJson(r.project); return; }
        if (r.fresh && studentHost()) { await firstOpenChooser(); return; }
      } catch (err) {
        toast('读取已保存的程序失败：' + (err.message || err), 5000);
      }
    } else if (pending) {
      try { loadProjectJson(JSON.parse(pending)); return; } catch (e) { /* 坏了就算了 */ }
    }
    defaultProgram();
    refreshCode();
  }
  window.MPApp.workspace = workspace;
  window.MPApp.refreshCode = refreshCode;
  window.MPApp.loadProject = loadProjectJson;
  window.MPApp.getCode = function () { refreshCode(); return lastCode; };
  window.MPApp.toast = toast;
  boot().finally(function () {
    Blockly.Events.fireNow_();
    editorReady = true;
    if (ruleBuilder && !switchingBoard) postRuleState({ type: 'mpblocks-rule-ready' });
  });
})();
