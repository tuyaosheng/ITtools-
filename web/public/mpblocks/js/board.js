// 选主板（页面打开时定，换主板要重新打开页面）：网址里 board=unihiker → 行空板 M10（Mind+ 的 Python 积木模式），否则掌控板（上传模式）。
// 后面的积木定义、工具箱都按 window.MP_SPEC 来，这里把它换成对应主板的积木规格。
(function () {
  'use strict';
  var b = new URLSearchParams(location.search).get('board');
  window.MP_BOARD = b === 'unihiker' ? 'unihiker' : 'handpy';
  window.MP_SPEC_HANDPY = window.MP_SPEC;
  if (window.MP_BOARD === 'unihiker') window.MP_SPEC = window.MP_SPEC_PY;
  window.MP_IS_PY = window.MP_BOARD === 'unihiker';
  // 主板信息：名字、文件后缀、新建项目的程序头
  window.MP_BOARD_INFO = {
    handpy: { name: '掌控板', ext: 'mpcode', mode: 'upload', head: 'dev-DFRobot-handpyEsp32@0.0.6_start' },
    unihiker: { name: '行空板 M10', ext: 'mpcode', mode: 'python-block', head: 'start' }
  }[window.MP_BOARD];
  document.documentElement.setAttribute('data-board', window.MP_BOARD);
})();
