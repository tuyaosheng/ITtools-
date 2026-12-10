/* 图形化编程 · 模拟运行：在 Web Worker 里用 Brython（平台已有的 /pyrunner/）跑积木生成的 Python。
 * 程序里用到的掌控板库（mpython、music、machine、network…）由 mock_*.js 里的 Python 代码提供，
 * 它们把“屏幕画什么、灯亮什么颜色、蜂鸣器响多少赫兹”发给页面，页面上的虚拟板子照着显示；
 * 页面上按的按键、拖的滑块发回来放在 S 里，程序读传感器时就读到这些值。
 * 停止 = 页面直接结束这个 Worker。
 * 消息：页面 → { type:'run', board, code, state } / { type:'state', key, value } / { type:'event', name } / { type:'serial', line } / { type:'mqtt', topic, msg }
 *       Worker → { type:'ready' } / { type:'ops', ops:[[类型, 参数…], …] } / { type:'error', text } / { type:'loadfail', text } */
/* global importScripts, __BRYTHON__ */
'use strict';
var S = {};             // 页面上的输入状态：btnA、btnB、touch_p…、light、sound、ax/ay/az、pin_P0…
var EVQ = [];           // 按键 / 触摸事件、MQTT 收到的消息
var SERQ = [];          // 串口收到的字符
var batch = [];
var flushTimer = null;

function flush() {
  flushTimer = null;
  if (!batch.length) return;
  var b = batch;
  batch = [];
  self.postMessage({ type: 'ops', ops: b });
}
// Python 调用：op('oled_text', 'Hi', 0, 0, 1) … 攒一会儿一起发，屏幕显示时立刻发
self.op = function () {
  var a = Array.prototype.slice.call(arguments);
  batch.push(a);
  if (a[0] === 'oled_show' || batch.length > 400) { if (flushTimer) clearTimeout(flushTimer); flush(); return; }
  if (!flushTimer) flushTimer = setTimeout(flush, 15);
};
self.st = function (k) { var v = S[k]; return v === undefined ? 0 : v; };
self.popEvent = function () { return EVQ.length ? EVQ.shift() : ''; };
self.serAvail = function () { return SERQ.length > 0; };
self.serRead1 = function () { return SERQ.length ? SERQ.shift() : ''; };
self.serHasLine = function () { return SERQ.indexOf('\n') >= 0; };
self.serReadLine = function () { var i = SERQ.indexOf('\n'); var s = SERQ.splice(0, i + 1).join(''); return s; };
self.pyErr = function (text) { flush(); self.postMessage({ type: 'error', text: String(text) }); };

var loaded = false, prepared = '';
function load(board) {
  try {
    if (!loaded) {
      importScripts('/pyrunner/brython.min.js', '/pyrunner/brython_stdlib.js', 'mock_common.js', 'mock_handpy.js', 'mock_unihiker.js?v=20261207-rfid');
      loaded = true;
    }
    // 把这块板子的库先跑一遍（只做一次），运行学生程序时就不用再等
    if (prepared !== board) {
      __BRYTHON__.runPythonSource(self.MOCK_COMMON + '\n' + (self['MOCK_' + board.toUpperCase()] || '') + '\n' + self.MOCK_START, { id: 'sim_' + board });
      prepared = board;
    }
    return true;
  } catch (err) {
    self.postMessage({ type: 'loadfail', text: '加载模拟器失败：' + ((err && err.message) || err) });
    return false;
  }
}

self.onmessage = function (e) {
  var d = e.data || {};
  if (d.type === 'state') { S[d.key] = d.value; return; }
  if (d.type === 'event') { EVQ.push(d.name); return; }
  if (d.type === 'serial') { SERQ.push.apply(SERQ, String(d.line).split('')); return; }
  if (d.type === 'mqtt') { EVQ.push('mqtt\u0001' + d.topic + '\u0001' + d.msg); return; }
  if (d.type === 'preload') { if (load(d.board || 'handpy')) self.postMessage({ type: 'ready' }); return; }
  if (d.type !== 'run') return;
  if (!load(d.board || 'handpy')) return;
  S = d.state || {};
  self.pyCode = d.code || '';
  try {
    self.simStart();
  } catch (err) {
    self.pyErr((err && err.message) || err);
  }
};
