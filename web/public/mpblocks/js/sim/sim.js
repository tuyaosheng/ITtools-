// 图形化编程 · 模拟运行：页面上的虚拟板子（外观照官方尺寸图 1:1，单位毫米）+ 控制 Worker 跑程序。
// MPSim.mount(容器, { onOut(text, kind), onError(text), onState(running) })；MPSim.run(code)；MPSim.stop()
(function () {
  'use strict';
  var BASE = (function () {
    var s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/[^/]*$/, '') : 'js/sim/';
  })();
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }

  // ======================= 掌控板 2.x（51.8 × 47.4 mm，见 mPython 官方外观规格图）=======================
  // 底部 P Y T H O N 金手指：照官方正面图描出来的轮廓（毫米）
  var HP_FINGERS2 = 'M28.52,45.27 L28.52,47.22 L30.59,47.22 L30.59,45.27Z M3.21,45.50 L3.17,47.22 L7.79,47.22 L7.79,45.66 L7.67,45.38 L7.43,45.23 L3.52,45.23Z M22.50,42.14 L22.18,42.49 L22.18,47.22 L24.26,47.22 L24.22,42.41 L23.94,42.14Z M17.45,42.14 L17.18,42.33 L17.10,42.61 L17.10,47.18 L19.17,47.22 L19.13,42.37 L18.86,42.14Z M35.80,40.34 L35.60,40.57 L35.60,40.81 L35.72,41.04 L35.99,41.08 L36.15,40.96 L36.19,40.57 L36.03,40.34Z M43.97,39.75 L43.74,40.06 L43.74,47.22 L45.81,47.22 L45.81,42.02 L46.17,41.67 L48.44,41.67 L48.75,41.90 L48.83,47.26 L49.77,47.18 L50.70,46.71 L50.86,46.56 L50.86,40.02 L50.78,39.87 L50.47,39.67 L44.17,39.67Z M49.77,40.14 L50.04,40.18 L50.35,40.53 L50.31,40.88 L50.00,41.16 L49.53,41.08 L49.33,40.77 L49.41,40.38Z M44.25,40.06 L44.56,40.06 L44.95,40.69 L45.03,40.69 L45.03,40.10 L45.38,40.10 L45.34,41.35 L45.03,41.35 L44.64,40.73 L44.56,40.73 L44.56,41.31 L44.21,41.31Z M35.13,39.71 L34.86,40.06 L34.86,46.83 L34.94,47.03 L35.21,47.22 L41.67,47.22 L41.82,47.14 L41.98,46.91 L41.94,39.91 L41.59,39.67Z M37.13,41.74 L37.44,41.63 L39.44,41.63 L39.87,41.90 L39.95,44.84 L39.71,45.19 L37.32,45.27 L37.01,45.03 L36.93,42.02Z M40.88,40.14 L41.24,40.22 L41.47,40.53 L41.39,40.96 L41.12,41.16 L40.73,41.12 L40.45,40.77 L40.53,40.38Z M35.68,40.06 L36.11,40.06 L36.46,40.34 L36.54,40.57 L36.46,41.08 L36.11,41.35 L35.68,41.35 L35.29,41.00 L35.29,40.45Z M28.52,39.67 L28.52,41.63 L30.59,41.63 L30.59,39.67Z M26.21,39.75 L25.98,40.14 L25.98,47.22 L28.05,47.22 L28.09,44.72 L30.95,44.72 L31.06,44.80 L31.06,47.22 L33.14,47.22 L33.14,40.10 L33.06,39.91 L32.71,39.67 L31.46,39.67 L31.18,39.83 L31.06,40.02 L31.03,42.14 L28.09,42.14 L27.97,39.87 L27.66,39.67Z M31.89,40.18 L32.28,40.18 L32.55,40.41 L32.59,40.81 L32.28,41.16 L31.85,41.12 L31.57,40.77 L31.65,40.38Z M26.49,40.06 L26.80,40.10 L26.80,40.53 L27.23,40.53 L27.23,40.10 L27.62,40.10 L27.58,41.35 L27.23,41.31 L27.23,40.81 L26.80,40.85 L26.76,41.35 L26.45,41.31Z M17.33,39.75 L17.10,40.14 L17.10,41.12 L17.29,41.55 L19.13,41.63 L19.44,41.74 L19.64,42.02 L19.64,47.22 L21.71,47.22 L21.75,41.94 L21.91,41.74 L22.22,41.63 L24.02,41.59 L24.26,41.24 L24.18,39.91 L23.83,39.67 L17.53,39.67Z M23.16,40.14 L23.55,40.26 L23.75,40.61 L23.67,40.92 L23.40,41.16 L23.08,41.16 L22.73,40.85 L22.77,40.41Z M17.61,40.06 L18.74,40.14 L18.66,40.34 L18.31,40.38 L18.27,41.35 L17.96,41.31 L17.96,40.34 L17.61,40.34Z M15.14,39.75 L13.73,39.67 L13.30,40.06 L13.30,44.80 L13.22,44.99 L12.83,45.23 L9.31,45.27 L9.08,45.54 L9.08,46.91 L9.23,47.14 L9.39,47.22 L15.06,47.22 L15.30,47.03 L15.38,46.83 L15.38,40.06Z M14.24,40.14 L14.59,40.22 L14.83,40.49 L14.79,40.92 L14.48,41.16 L14.08,41.12 L13.81,40.69 L13.93,40.34Z M9.23,39.79 L9.08,40.02 L9.12,44.48 L9.39,44.72 L12.60,44.68 L12.83,44.37 L12.79,39.95 L12.40,39.67 L9.51,39.67Z M9.51,40.06 L9.82,40.06 L10.05,40.45 L10.37,40.06 L10.72,40.10 L10.29,40.77 L10.25,41.35 L9.90,41.31 L9.90,40.77Z M0.70,39.91 L0.63,40.10 L0.63,46.52 L1.13,46.91 L1.88,47.18 L2.70,47.22 L2.70,45.11 L3.09,44.72 L7.39,44.72 L7.71,44.48 L7.79,40.14 L7.55,39.75 L7.32,39.67 L1.10,39.67Z M6.69,40.14 L7.04,40.22 L7.28,40.53 L7.20,40.96 L6.92,41.16 L6.53,41.12 L6.26,40.77 L6.34,40.38Z M1.96,40.06 L2.19,40.30 L2.15,40.69 L1.88,40.88 L1.49,40.88 L1.49,41.31 L1.17,41.35 L1.13,40.10Z';
  var HP_KEYS = [
    { key: 'touch_p', x: 0.6, w: 7.6, label: 'P' }, { key: 'touch_y', x: 8.6, w: 7.2, label: 'Y' },
    { key: 'touch_t', x: 16.4, w: 8.2, label: 'T' }, { key: 'touch_h', x: 25.0, w: 8.2, label: 'H' },
    { key: 'touch_o', x: 34.4, w: 8.0, label: 'O' }, { key: 'touch_n', x: 43.3, w: 7.9, label: 'N' }
  ];
  function ring(cx, cy) {
    var dots = '';
    for (var i = 0; i < 8; i++) {
      var a = (22.5 + 45 * i) * Math.PI / 180;
      dots += '<circle cx="' + (cx + 2.27 * Math.cos(a)).toFixed(2) + '" cy="' + (cy + 2.27 * Math.sin(a)).toFixed(2) + '" r="0.27" fill="#2a2a1a"/>';
    }
    return '<circle cx="' + cx + '" cy="' + cy + '" r="3.0" fill="url(#hpGold2)"/>' + dots +
      '<circle cx="' + cx + '" cy="' + cy + '" r="1.55" fill="#0b0b0b"/>';
  }
  function led(i, cx) {
    return '<g class="hp-led" data-i="' + i + '"><rect x="' + (cx - 1.45) + '" y="5.35" width="2.9" height="2.4" rx="0.25" fill="#e9e9e9"/>' +
      '<rect class="lens" x="' + (cx - 0.95) + '" y="5.85" width="1.9" height="1.35" rx="0.3" fill="#f7f7f7"/>' +
      '<circle class="glow" cx="' + cx + '" cy="6.55" r="3.2" fill="url(#hpGlow' + i + ')" opacity="0"/></g>';
  }
  function qr(x, y) {
    // 示意的二维码（不是真码）
    var s = '', c = 0.3, bits = '1110111100110101011011111000101100110010111010011101011001101011101';
    for (var r = 0; r < 12; r++) for (var k = 0; k < 12; k++) {
      var fx = (r < 3 && k < 3) || (r < 3 && k > 8) || (r > 8 && k < 3);
      if (fx ? !(r % 9 === 1 && k % 9 === 1) : bits[(r * 12 + k) % bits.length] === '1') s += '<rect x="' + (x + k * c).toFixed(2) + '" y="' + (y + r * c).toFixed(2) + '" width="' + c + '" height="' + c + '"/>';
    }
    return '<g fill="#7d7f84">' + s + '</g>';
  }
  function handpySvg() {
    return '<svg class="sim-board-svg" viewBox="-1.2 -1.6 54.2 50.4" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
      '<linearGradient id="hpGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e36d"/><stop offset="1" stop-color="#ebac4b"/></linearGradient>' +
      '<linearGradient id="hpGold2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3e872"/><stop offset="1" stop-color="#e8dc5e"/></linearGradient>' +
      '<linearGradient id="hpMetal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f4f4"/><stop offset="0.5" stop-color="#d9dadc"/><stop offset="1" stop-color="#c3c4c7"/></linearGradient>' +
      '<linearGradient id="hpPcb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1c1c"/><stop offset="1" stop-color="#121212"/></linearGradient>' +
      [0, 1, 2].map(function (i) { return '<radialGradient id="hpGlow' + i + '"><stop offset="0" stop-color="#fff" stop-opacity="0.9"/><stop offset="0.35" stop-color="#fff" stop-opacity="0.45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'; }).join('') +
      '</defs>' +
      // 顶边：A/B 按键（侧按）和 Type-C
      '<g class="hp-btn" data-key="btnA"><rect x="3.5" y="-0.9" width="4.95" height="2.1" rx="0.3" fill="#0e0e0e" stroke="#333" stroke-width="0.12"/><rect class="cap" x="4.4" y="-1.3" width="3.2" height="0.55" rx="0.2" fill="#d6d6d6"/></g>' +
      '<g class="hp-btn" data-key="btnB"><rect x="43.25" y="-0.9" width="4.95" height="2.1" rx="0.3" fill="#0e0e0e" stroke="#333" stroke-width="0.12"/><rect class="cap" x="44.15" y="-1.3" width="3.2" height="0.55" rx="0.2" fill="#d6d6d6"/></g>' +
      '<rect x="21.6" y="-0.55" width="8.8" height="0.8" rx="0.35" fill="#cfd0d2"/>' +
      // 板子
      '<rect x="0" y="0" width="51.8" height="47.4" rx="2.5" fill="url(#hpPcb)"/>' +
      '<text x="5.95" y="5.3" font-size="3.4" font-weight="700" fill="#fff" text-anchor="middle" font-family="Arial, sans-serif">A</text>' +
      '<text x="45.85" y="5.3" font-size="3.4" font-weight="700" fill="#fff" text-anchor="middle" font-family="Arial, sans-serif">B</text>' +
      ring(14.15, 4.1) + ring(37.5, 4.1) +
      '<g fill="#e3cf47"><rect x="22.45" y="0.8" width="0.22" height="0.85" rx="0.1"/><rect x="28.6" y="0.8" width="0.22" height="0.85" rx="0.1"/>' +
      '<rect x="22.5" y="3.45" width="0.75" height="0.28" rx="0.12"/><rect x="28.4" y="3.45" width="0.75" height="0.28" rx="0.12"/></g>' +
      led(0, 19.45) + led(1, 25.75) + led(2, 32.2) +
      // 屏幕（金属框 + 玻璃）
      '<path d="M8.0,9.0 H43.0 V32.7 H33.0 V33.35 H18.6 V32.7 H8.0 Z" fill="url(#hpMetal)" stroke="#b8b9bc" stroke-width="0.08"/>' +
      '<rect x="10.3" y="11.0" width="30.4" height="15.6" rx="0.55" fill="#1e2026"/>' +
      '<g fill="none" stroke="#8d8f94" stroke-width="0.32" stroke-linecap="round"><circle cx="11.9" cy="29.9" r="1.45"/><path d="M11.3,29.9 h1.2 M11.9,29.3 v1.2"/><path d="M12.6,28.3 l1.6,-1.4 M13.2,29.0 l1.7,-1.5 M13.6,29.8 l1.6,-1.4"/></g>' +
      '<text x="15.1" y="29.75" font-size="2.15" fill="#8d8f94" font-family="Microsoft YaHei, sans-serif">掌控板</text>' +
      '<text x="15.5" y="31.75" font-size="1.65" fill="#8d8f94" font-family="Arial, sans-serif">mPython</text>' +
      qr(29.4, 27.9) +
      '<text x="34.3" y="29.6" font-size="1.85" font-weight="700" fill="#8d8f94" font-family="Arial, sans-serif">00112</text>' +
      '<text x="34.3" y="31.85" font-size="1.85" font-weight="700" fill="#8d8f94" font-family="Arial, sans-serif">31234</text>' +
      // 麦克风、光线
      '<g fill="none" stroke="#fff" stroke-width="0.28" stroke-linecap="round"><rect x="2.45" y="17.55" width="1.0" height="1.7" rx="0.5"/><path d="M1.95,18.6 a1,1 0 0 0 2,0 M2.95,19.6 v0.6 M2.35,20.2 h1.2"/></g>' +
      '<circle class="hp-mic" cx="2.85" cy="22.1" r="1.85" fill="#232323" stroke="#d8d8d8" stroke-width="0.32"/>' +
      '<g stroke="#fff" stroke-width="0.22" stroke-linecap="round"><circle cx="48.75" cy="19.9" r="0.55" fill="none"/>' +
      [0, 45, 90, 135, 180, 225, 270, 315].map(function (a) { var r = a * Math.PI / 180; return '<line x1="' + (48.75 + 0.9 * Math.cos(r)).toFixed(2) + '" y1="' + (19.9 + 0.9 * Math.sin(r)).toFixed(2) + '" x2="' + (48.75 + 1.35 * Math.cos(r)).toFixed(2) + '" y2="' + (19.9 + 1.35 * Math.sin(r)).toFixed(2) + '"/>'; }).join('') + '</g>' +
      '<rect class="hp-light" x="47.35" y="21.55" width="2.8" height="1.1" rx="0.15" fill="#0b0b0b"/><rect x="47.35" y="21.55" width="0.5" height="1.1" fill="#e8e8e8"/><rect x="49.65" y="21.55" width="0.5" height="1.1" fill="#e8e8e8"/>' +
      // 下方圆孔
      '<circle cx="25.8" cy="36.55" r="1.9" fill="#e9d84d"/><circle cx="25.8" cy="36.55" r="1.48" fill="#0b0b0b"/>' +
      // 金手指
      '<path d="' + HP_FINGERS2 + '" fill="url(#hpGold)" fill-rule="evenodd"/>' +
      HP_KEYS.map(function (k) { return '<rect class="hp-touch" data-key="' + k.key + '" x="' + k.x + '" y="39.4" width="' + k.w + '" height="8.0" fill="transparent"/>'; }).join('') +
      // 按键点击区域（比按键大一点，标签也能点）
      '<rect class="hp-hit" data-key="btnA" x="1.5" y="-1.6" width="8.8" height="7.6" fill="transparent"/>' +
      '<rect class="hp-hit" data-key="btnB" x="41.5" y="-1.6" width="8.8" height="7.6" fill="transparent"/>' +
      // Wi-Fi 标志（连上后出现）
      '<g class="hp-wifi" opacity="0" stroke="#5ad1ff" stroke-width="0.35" fill="none" stroke-linecap="round"><path d="M45.2,9.8 a3,3 0 0 1 4.2,0 M45.9,10.6 a2,2 0 0 1 2.8,0"/><circle cx="47.3" cy="11.5" r="0.3" fill="#5ad1ff" stroke="none"/></g>' +
      '</svg>';
  }


  // ======================= 行空板 M10（51.6 × 82.9 mm，照官方正反面矢量图）=======================
  var UH_FINGERS = 'M48.77,80.23 L48.77,80.91 L49.04,80.91 L49.22,80.73 L49.22,80.41 L49.04,80.23Z M4.25,80.18 L4.16,80.32 L4.16,80.82 L4.29,80.96 L4.43,80.78 L4.43,80.37Z M45.34,77.99 L45.34,82.79 L45.39,82.83 L49.95,82.83 L50.00,82.79 L50.00,77.99 L49.27,78.54 L48.68,78.77 L48.17,78.86 L47.12,78.86 L46.71,78.77 L46.07,78.54Z M48.49,79.95 L49.13,79.95 L49.36,80.05 L49.50,80.18 L49.59,80.37 L49.59,80.73 L49.32,81.10 L49.09,81.19 L48.49,81.19 L48.45,81.14 L48.45,80.00Z M47.17,79.95 L47.44,79.95 L47.95,80.73 L47.95,80.00 L47.99,79.95 L48.26,80.00 L48.26,81.14 L48.22,81.19 L47.95,81.19 L47.44,80.46 L47.44,81.14 L47.40,81.19 L47.12,81.14 L47.12,80.00Z M46.03,80.09 L46.35,79.95 L46.71,79.95 L46.89,80.05 L46.85,80.32 L46.67,80.23 L46.39,80.23 L46.16,80.41 L46.16,80.73 L46.35,80.91 L46.62,80.87 L46.62,80.73 L46.35,80.68 L46.39,80.46 L46.89,80.46 L46.94,80.50 L46.94,81.05 L46.85,81.14 L46.30,81.19 L46.07,81.10 L45.84,80.87 L45.80,80.46Z M35.07,77.99 L35.02,78.08 L35.07,78.22 L35.02,78.26 L35.07,78.63 L35.02,78.68 L35.02,82.51 L35.07,82.56 L35.02,82.79 L35.07,82.83 L39.68,82.83 L39.73,82.79 L39.73,77.99 L39.63,77.99 L39.50,78.17 L39.13,78.45 L38.77,78.63 L37.85,78.86 L36.85,78.86 L36.39,78.77 L35.80,78.54Z M37.35,79.95 L37.67,80.00 L37.90,80.68 L37.90,80.87 L38.13,80.05 L38.22,79.95 L38.49,80.00 L38.13,81.10 L38.04,81.19 L37.76,81.19 L37.67,81.10 L37.40,80.18 L37.31,80.05Z M36.62,79.95 L36.94,79.95 L37.21,80.18 L37.21,80.37 L37.03,80.55 L37.21,80.68 L37.26,80.87 L37.17,81.05 L36.94,81.19 L36.58,81.19 L36.39,81.10 L36.44,80.87 L36.67,80.96 L36.89,80.91 L36.85,80.73 L36.53,80.64 L36.58,80.46 L36.80,80.46 L36.89,80.37 L36.85,80.23 L36.76,80.18 L36.53,80.27 L36.44,80.23 L36.44,80.09Z M23.56,77.99 L23.56,82.79 L23.61,82.83 L28.17,82.83 L28.22,82.79 L28.22,77.99 L27.49,78.54 L26.89,78.77 L26.39,78.86 L25.39,78.86 L24.89,78.77 L24.06,78.40Z M25.75,80.00 L26.21,79.95 L26.44,80.14 L26.48,80.27 L26.44,80.50 L25.98,80.87 L25.98,80.91 L26.44,80.91 L26.48,80.96 L26.44,81.19 L25.66,81.19 L25.62,81.14 L25.66,80.82 L26.12,80.41 L26.12,80.23 L25.84,80.23 L25.71,80.32 L25.66,80.27 L25.66,80.09Z M12.10,77.99 L12.05,78.04 L12.10,78.22 L12.05,78.45 L12.05,79.54 L12.10,79.59 L12.05,79.68 L12.05,81.14 L12.10,81.19 L12.05,82.74 L12.10,82.83 L16.71,82.83 L16.71,78.04 L16.67,77.99 L16.07,78.49 L15.39,78.77 L14.93,78.86 L13.88,78.86 L13.01,78.63 L12.47,78.31Z M14.61,79.95 L14.79,80.00 L14.79,81.14 L14.75,81.19 L14.47,81.14 L14.47,80.32 L14.34,80.41 L14.20,80.37 L14.20,80.18Z M1.83,77.99 L1.78,78.08 L1.78,82.79 L1.83,82.83 L6.39,82.83 L6.44,82.79 L6.44,77.99 L5.71,78.54 L5.11,78.77 L4.61,78.86 L3.56,78.86 L3.15,78.77 L2.28,78.40Z M4.16,79.95 L4.52,80.00 L4.70,80.18 L4.75,80.32 L4.70,80.91 L4.43,81.19 L4.16,81.19 L3.97,81.10 L3.84,80.87 L3.88,80.18Z M50.46,77.90 L50.41,77.99 L50.41,78.49 L50.46,78.54 L50.41,78.86 L50.41,79.77 L50.46,79.82 L50.41,79.95 L50.41,81.78 L50.46,81.83 L50.41,82.10 L50.55,82.24 L50.87,82.19 L51.19,82.24 L51.28,82.19 L51.32,82.05 L51.32,77.95 L51.28,77.90Z M0.50,77.90 L0.46,77.95 L0.46,82.15 L0.64,82.24 L1.23,82.24 L1.32,82.19 L1.32,77.90Z M44.11,77.85 L44.06,77.95 L44.11,78.22 L44.06,78.45 L44.11,78.54 L44.06,78.77 L44.06,81.64 L44.11,81.69 L44.06,82.42 L44.11,82.65 L44.06,82.79 L44.11,82.83 L44.89,82.83 L44.89,77.85Z M29.95,77.85 L29.91,77.95 L29.95,78.13 L29.91,78.17 L29.95,78.36 L29.91,78.40 L29.95,78.49 L29.91,78.54 L29.91,79.09 L29.95,79.13 L29.91,79.18 L29.91,79.91 L29.95,79.95 L29.91,80.18 L29.91,81.14 L29.95,81.19 L29.91,81.28 L29.91,82.37 L29.95,82.42 L29.91,82.51 L29.95,82.83 L30.73,82.83 L30.78,82.79 L30.78,77.90 L30.73,77.85Z M43.06,77.81 L42.83,77.85 L42.83,82.83 L43.61,82.83 L43.61,77.85Z M41.60,77.81 L41.51,77.90 L41.51,82.79 L41.55,82.83 L42.33,82.83 L42.33,77.85 L42.19,77.81 L42.15,77.85 L41.64,77.85Z M40.96,77.81 L40.23,77.90 L40.23,82.79 L40.27,82.83 L41.00,82.83 L41.05,82.79 L41.05,77.90Z M34.52,77.81 L33.79,77.90 L33.79,82.79 L33.84,82.83 L34.61,82.83 L34.61,77.85Z M32.60,77.81 L32.51,77.90 L32.51,82.79 L32.56,82.83 L33.29,82.83 L33.33,82.79 L33.33,77.90 L33.11,77.81 L32.97,77.85Z M31.92,77.81 L31.23,77.90 L31.23,82.79 L31.28,82.83 L32.01,82.83 L32.05,82.79 L32.05,77.90Z M28.77,77.81 L28.63,77.90 L28.63,82.79 L28.68,82.83 L29.45,82.83 L29.45,77.85Z M22.97,77.81 L22.33,77.85 L22.28,77.95 L22.28,78.81 L22.33,78.86 L22.28,79.13 L22.28,82.79 L22.33,82.83 L23.11,82.83 L23.11,77.85Z M21.23,77.81 L21.05,77.85 L21.05,82.83 L21.78,82.83 L21.83,82.79 L21.83,77.85Z M20.18,77.81 L19.73,77.90 L19.73,82.79 L19.77,82.83 L20.55,82.83 L20.55,77.85Z M19.04,77.81 L18.45,77.90 L18.45,82.79 L18.49,82.83 L19.22,82.83 L19.27,82.79 L19.27,77.90Z M17.49,77.81 L17.17,77.90 L17.17,82.79 L17.21,82.83 L17.95,82.83 L17.99,82.79 L17.99,77.90Z M10.78,77.81 L10.73,77.85 L10.73,82.79 L10.78,82.83 L11.51,82.83 L11.55,82.79 L11.55,77.90 L11.46,77.81 L11.37,77.85Z M10.18,77.81 L9.45,77.90 L9.45,82.79 L9.50,82.83 L10.23,82.83 L10.27,82.79 L10.27,77.90Z M8.45,77.81 L8.17,77.85 L8.13,77.95 L8.17,78.26 L8.13,78.49 L8.17,78.68 L8.13,78.81 L8.17,78.90 L8.13,78.95 L8.17,79.13 L8.13,79.22 L8.17,79.32 L8.13,79.73 L8.17,82.01 L8.13,82.24 L8.17,82.37 L8.13,82.56 L8.17,82.83 L8.95,82.83 L9.00,82.79 L9.00,77.90Z M6.99,77.81 L6.85,77.90 L6.85,82.79 L6.89,82.83 L7.67,82.83 L7.67,77.85Z';
  function unihikerSvg() {
    var tabs = function (x, y, h, key, label, side) {
      return '<rect class="uh-tab" data-key="' + key + '" x="' + x + '" y="' + y + '" width="1.3" height="' + h + '" rx="0.3" fill="#cfd0d3" stroke="#a9aaad" stroke-width="0.08"/>' +
        '<rect class="uh-hit" data-key="' + key + '" x="' + (side < 0 ? x - 3.2 : x - 0.6) + '" y="' + (y - 1.6) + '" width="5" height="' + (h + 3.2) + '" fill="transparent"/>' +
        '<text x="' + (side < 0 ? x - 0.5 : x + 1.9) + '" y="' + (y + h / 2 + 0.8) + '" font-size="2.2" fill="#9a8a70" text-anchor="' + (side < 0 ? 'end' : 'start') + '" font-family="Arial, sans-serif" font-weight="700">' + label + '</text>';
    };
    return '<svg class="sim-board-svg" viewBox="-8.5 -1 66.6 85.2" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><linearGradient id="uhGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e27a"/><stop offset="1" stop-color="#e3b85a"/></linearGradient>' +
      '<radialGradient id="uhLed"><stop offset="0" stop-color="#7fd3ff" stop-opacity="1"/><stop offset="0.4" stop-color="#3aa8ff" stop-opacity="0.6"/><stop offset="1" stop-color="#3aa8ff" stop-opacity="0"/></radialGradient></defs>' +
      // 侧边按键：右边 A、B（板子背面印着 A/B），左边 HOME
      tabs(51.6, 9.0, 3.1, 'btnA', 'A', 1) + tabs(51.6, 25.5, 3.1, 'btnB', 'B', 1) + tabs(-1.3, 9.0, 3.1, 'home', 'HOME', -1) +
      '<rect x="0" y="0" width="51.6" height="82.9" rx="2.6" fill="#1d1d1d"/>' +
      '<rect x="-0.05" y="32.0" width="0.5" height="12.3" fill="#d9d9d9"/>' +
      // 顶上一排：蜂鸣器、麦克风、蓝色 LED、光线传感器
      '<g fill="none" stroke="#fff" stroke-width="0.26" stroke-linecap="round"><path d="M6.6,1.4 a1.6,1.6 0 0 0 0,2.2 M7.3,1.75 a1,1 0 0 0 0,1.5"/><circle cx="8.6" cy="2.5" r="0.32" fill="#fff" stroke="none"/>' +
      '<rect x="14.35" y="1.35" width="0.75" height="1.35" rx="0.37"/><path d="M13.9,2.3 a0.85,0.85 0 0 0 1.7,0 M14.75,3.15 v0.5 M14.25,3.65 h1"/>' +
      '<g transform="translate(37.2,2.45)"><circle r="0.55"/><path d="M0,-1.1 v-0.4 M0,1.1 v0.4 M-1.1,0 h-0.4 M1.1,0 h0.4 M-0.78,-0.78 l-0.3,-0.3 M0.78,0.78 l0.3,0.3 M-0.78,0.78 l-0.3,0.3 M0.78,-0.78 l0.3,-0.3"/></g></g>' +
      '<rect x="16.7" y="1.8" width="3.2" height="1.35" rx="0.15" fill="#f4f4f4"/>' +
      '<rect x="21.0" y="1.75" width="0.9" height="1.45" rx="0.45" fill="#f2f2f2"/>' +
      '<g class="uh-led"><rect x="23.9" y="1.6" width="3.7" height="1.7" rx="0.2" fill="#2a2a2a"/><rect x="23.9" y="1.6" width="1.35" height="1.7" fill="url(#uhGold)"/><rect x="26.25" y="1.6" width="1.35" height="1.7" fill="url(#uhGold)"/>' +
      '<rect class="lens" x="25.25" y="1.85" width="1.0" height="1.2" fill="#3c4a55"/><circle class="glow" cx="25.75" cy="2.45" r="3" fill="url(#uhLed)" opacity="0"/></g>' +
      '<rect x="29.6" y="1.75" width="0.9" height="1.45" rx="0.45" fill="#f2f2f2"/>' +
      '<rect x="32.5" y="1.95" width="1.7" height="1.0" rx="0.12" fill="#efe9d6"/>' +
      // 屏幕：外框 + 黑边
      '<rect x="0.6" y="5.4" width="50.4" height="68.2" rx="0.6" fill="#dcdcdc"/>' +
      '<rect x="1.0" y="5.8" width="49.6" height="67.4" rx="0.4" fill="#585858"/>' +
      '<rect x="1.0" y="71.1" width="49.6" height="2.1" fill="#4a4a4a"/>' +
      '<rect x="2.25" y="7.45" width="46.9" height="62.5" fill="#fff"/>' +
      // 底部金手指（0 1 2 3V GND）
      '<path d="' + UH_FINGERS + '" fill="url(#uhGold)" fill-rule="evenodd"/>' +
      '</svg>';
  }

  var BOARDS = {
    handpy: {
      name: '掌控板',
      svg: handpySvg,
      // 屏幕在板子图上的位置（毫米，和 viewBox 对应）
      viewBox: [-1.2, -1.6, 54.2, 50.4],
      screen: { x: 11.1, y: 11.6, w: 28.8, h: 14.4, pw: 128, ph: 64 }
    },
    unihiker: {
      name: '行空板 M10',
      svg: unihikerSvg,
      viewBox: [-8.5, -1, 66.6, 85.2],
      screen: { x: 2.25, y: 7.45, w: 46.9, h: 62.5, pw: 240, ph: 320 }
    }
  };

  // ======================= OLED（128×64 单色）=======================
  function Oled(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.buf = new Uint8Array(128 * 64);
    this.rot = 0;
    this.tmp = document.createElement('canvas');
    this.tmp.width = 128; this.tmp.height = 20;
    this.tctx = this.tmp.getContext('2d', { willReadFrequently: true });
    this.clear();
  }
  Oled.prototype.clear = function () { this.buf.fill(0); this.rot = 0; this.show(); };
  Oled.prototype.px = function (x, y, c) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= 128 || y >= 64) return;
    this.buf[y * 128 + x] = c ? 1 : 0;
  };
  Oled.prototype.fillRect = function (x, y, w, h, c) {
    for (var j = y; j < y + h; j++) for (var i = x; i < x + w; i++) this.px(i, j, c);
  };
  Oled.prototype.line = function (x0, y0, x1, y1, c) {
    var dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1, err = dx + dy, n = 0;
    for (;;) {
      this.px(x0, y0, c);
      if ((x0 === x1 && y0 === y1) || ++n > 4000) break;
      var e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  };
  Oled.prototype.circle = function (cx, cy, r, c, fill) {
    var x = r, y = 0, err = 1 - r;
    while (x >= y) {
      if (fill) {
        this.line(cx - x, cy + y, cx + x, cy + y, c); this.line(cx - x, cy - y, cx + x, cy - y, c);
        this.line(cx - y, cy + x, cx + y, cy + x, c); this.line(cx - y, cy - x, cx + y, cy - x, c);
      } else {
        this.px(cx + x, cy + y, c); this.px(cx - x, cy + y, c); this.px(cx + x, cy - y, c); this.px(cx - x, cy - y, c);
        this.px(cx + y, cy + x, c); this.px(cx - y, cy + x, c); this.px(cx + y, cy - x, c); this.px(cx - y, cy - x, c);
      }
      y++;
      if (err < 0) err += 2 * y + 1; else { x--; err += 2 * (y - x) + 1; }
    }
  };
  // 掌控板的字是 16 点阵：用宋体 16px 画到小画布上，再按亮暗变成点
  Oled.prototype.text = function (s, x, y, mode) {
    var t = this.tctx;
    var w = Math.min(512, Math.max(1, s.length * 16));
    if (this.tmp.width < w) this.tmp.width = w;
    t.clearRect(0, 0, this.tmp.width, 20);
    t.fillStyle = '#fff';
    t.font = '16px SimSun, "宋体", NSimSun, "Songti SC", monospace';
    t.textBaseline = 'top';
    t.fillText(s, 0, 1);
    var tw = Math.min(this.tmp.width, Math.ceil(t.measureText(s).width) + 1);
    if (tw <= 0) return;
    var d = t.getImageData(0, 0, tw, 16).data;
    for (var j = 0; j < 16; j++) for (var i = 0; i < tw; i++) {
      if (d[(j * tw + i) * 4 + 3] > 110) this.px(x + i, y + j, mode !== 0);
    }
  };
  Oled.prototype.bitmap = function (x, y, hex, w, h, c) {
    var rowBytes = Math.ceil(w / 8);
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      var b = parseInt(hex.substr((j * rowBytes + (i >> 3)) * 2, 2), 16);
      if (b & (0x80 >> (i & 7))) this.px(x + i, y + j, c);
    }
  };
  Oled.prototype.show = function () {
    var img = this.ctx.createImageData(128, 64), d = img.data;
    for (var k = 0; k < 128 * 64; k++) {
      var src = this.rot ? 128 * 64 - 1 - k : k, on = this.buf[src];
      d[k * 4] = on ? 226 : 10; d[k * 4 + 1] = on ? 244 : 12; d[k * 4 + 2] = on ? 255 : 16; d[k * 4 + 3] = 255;
    }
    this.ctx.putImageData(img, 0, 0);
  };
  Oled.prototype.apply = function (o) {
    switch (o[0]) {
      case 'oled_fill': this.buf.fill(o[1] ? 1 : 0); break;
      case 'oled_fill_rect': this.fillRect(o[1], o[2], o[3], o[4], o[5]); break;
      case 'oled_rect':
        this.line(o[1], o[2], o[1] + o[3] - 1, o[2], o[5]); this.line(o[1], o[2] + o[4] - 1, o[1] + o[3] - 1, o[2] + o[4] - 1, o[5]);
        this.line(o[1], o[2], o[1], o[2] + o[4] - 1, o[5]); this.line(o[1] + o[3] - 1, o[2], o[1] + o[3] - 1, o[2] + o[4] - 1, o[5]);
        break;
      case 'oled_line': this.line(o[1], o[2], o[3], o[4], o[5]); break;
      case 'oled_pixel': this.px(o[1], o[2], o[3]); break;
      case 'oled_circle': this.circle(o[1], o[2], Math.max(0, o[3]), o[4], o[5]); break;
      case 'oled_text': this.text(String(o[1]), o[2], o[3], o[4]); break;
      case 'oled_bitmap': this.bitmap(o[1], o[2], String(o[3]), o[4], o[5], o[6]); break;
      case 'oled_rotate': this.rot = o[1] ? 1 : 0; break;
      case 'oled_show': this.show(); break;
    }
  };


  // ======================= 行空板屏幕（240×320，unihiker GUI 的显示对象）=======================
  var NAMED = { black: '#000', white: '#fff', red: '#f00', green: '#008000', blue: '#00f', yellow: '#ff0', orange: '#ffa500', purple: '#800080', pink: '#ffc0cb', gray: '#808080', grey: '#808080', cyan: '#0ff', brown: '#a52a2a' };
  function cssColor(c, dflt) {
    if (c == null || c === '') return dflt || '#000';
    if (Array.isArray(c)) return 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')';
    if (typeof c === 'number') return '#' + ('000000' + c.toString(16)).slice(-6);
    c = String(c);
    if (/^0x/i.test(c)) return '#' + c.slice(2);
    return NAMED[c.toLowerCase()] || c;
  }
  var EMOJI = { Angry: ['#ff6b4a', 'angry'], Nerve: ['#ffd24a', 'nerve'], Peace: ['#ffd24a', 'peace'], Shock: ['#ffd24a', 'shock'], Sleep: ['#9ec9ff', 'sleep'],
    Smile: ['#ffd24a', 'smile'], Sweat: ['#ffd24a', 'sweat'], Think: ['#ffd24a', 'think'], Wink: ['#ffd24a', 'wink'] };
  function num(v, d) { var n = Number(v); return isNaN(n) ? d : n; }
  function GuiScreen(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.objs = {};
    this.order = [];
    this.dirty = true;
    this.on = false;
    var self = this;
    this.timer = setInterval(function () { if (self.hasClock || self.dirty) { self.dirty = false; self.draw(); } }, 100);
    this.draw();
  }
  GuiScreen.prototype.clear = function () { this.objs = {}; this.order = []; this.on = false; this.dirty = true; this.draw(); };
  GuiScreen.prototype.apply = function (o) {
    switch (o[0]) {
      case 'gui_init': this.on = true; break;
      case 'gui_add': this.objs[o[1]] = { kind: o[2], p: JSON.parse(o[3]) }; this.order.push(o[1]); break;
      case 'gui_cfg': { var ob = this.objs[o[1]]; if (ob) Object.assign(ob.p, JSON.parse(o[2])); break; }
      case 'gui_rm': delete this.objs[o[1]]; this.order = this.order.filter(function (i) { return i !== o[1]; }); break;
      case 'gui_clear': this.objs = {}; this.order = []; break;
      default: return;
    }
    this.dirty = true;
  };
  // 文字的锚点：unihiker 默认左上角（origin）
  function anchor(ctx, origin) {
    var o = String(origin || 'top_left');
    ctx.textAlign = /left/.test(o) ? 'left' : /right/.test(o) ? 'right' : 'center';
    ctx.textBaseline = /top/.test(o) ? 'top' : /bottom/.test(o) ? 'bottom' : 'middle';
  }
  GuiScreen.prototype.draw = function () {
    var ctx = this.ctx, self = this;
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 240, 320);
    if (!this.on) {
      // 没在运行：和开机画面一样显示 UNIHIKER 字样
      ctx.fillStyle = '#0aa1e0';
      ctx.font = 'bold 28px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('UNIHIKER', 120, 175);
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#0aa1e0';
      ctx.beginPath(); ctx.arc(120, 120, 26, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      return;
    }
    this.hasClock = false;
    this.order.forEach(function (id) {
      var ob = self.objs[id];
      if (!ob) return;
      var p = ob.p, k = ob.kind;
      var x = num(p.x, 0), y = num(p.y, 0), col = cssColor(p.color, '#000');
      ctx.save();
      ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = num(p.width, 1);
      if (k === 'text' || k === 'digit') {
        var fs = Math.round(num(p.font_size, 14) * 1.33);
        ctx.font = k === 'digit' ? 'bold ' + fs + 'px "Courier New", monospace' : fs + 'px "Microsoft YaHei", sans-serif';
        anchor(ctx, p.origin);
        String(p.text == null ? '' : p.text).split('\n').forEach(function (ln, i) { ctx.fillText(ln, x, y + i * fs * 1.15); });
      } else if (k === 'line') {
        ctx.beginPath(); ctx.moveTo(num(p.x0, 0), num(p.y0, 0)); ctx.lineTo(num(p.x1, 0), num(p.y1, 0)); ctx.stroke();
      } else if (k === 'rect') {
        ctx.strokeRect(x, y, num(p.w, 0), num(p.h, 0));
      } else if (k === 'fill_rect') {
        ctx.fillRect(x, y, num(p.w, 0), num(p.h, 0));
      } else if (k === 'round_rect' || k === 'fill_round_rect') {
        var w = num(p.w, 0), h = num(p.h, 0), r = Math.max(0, Math.min(num(p.r, 0), w / 2, h / 2));
        ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
        if (k === 'fill_round_rect') ctx.fill(); else ctx.stroke();
      } else if (k === 'circle' || k === 'fill_circle') {
        ctx.beginPath(); ctx.arc(x, y, Math.max(0, num(p.r, 0)), 0, Math.PI * 2);
        if (k === 'fill_circle') ctx.fill(); else ctx.stroke();
      } else if (k === 'button') {
        var bw = num(p.w, 40), bh = num(p.h, 30), dis = p.state === 'disable';
        ctx.fillStyle = dis ? '#e6e6e6' : '#f0f0f0'; ctx.strokeStyle = '#9a9a9a'; ctx.lineWidth = 1;
        ctx.fillRect(x, y, bw, bh); ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);
        ctx.fillStyle = dis ? '#aaa' : '#000'; ctx.font = '14px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(p.text == null ? '' : p.text), x + bw / 2, y + bh / 2);
      } else if (k === 'clock' || k === 'fill_clock') {
        self.hasClock = true;
        var cr = num(p.r, 50), now = new Date();
        var hh = p.h != null ? num(p.h, 0) : now.getHours(), mm = p.m != null ? num(p.m, 0) : now.getMinutes(), ss = p.s != null ? num(p.s, 0) : now.getSeconds();
        if (k === 'fill_clock') { ctx.fillStyle = cssColor(p.fill, '#fff'); ctx.beginPath(); ctx.arc(x, y, cr, 0, Math.PI * 2); ctx.fill(); }
        ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, cr, 0, Math.PI * 2); ctx.stroke();
        for (var t = 0; t < 12; t++) { var a = t * Math.PI / 6; ctx.beginPath(); ctx.moveTo(x + Math.sin(a) * cr * 0.85, y - Math.cos(a) * cr * 0.85); ctx.lineTo(x + Math.sin(a) * cr * 0.95, y - Math.cos(a) * cr * 0.95); ctx.stroke(); }
        var hand = function (ang, len, wd) { ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(ang) * len, y - Math.cos(ang) * len); ctx.stroke(); };
        hand((hh % 12 + mm / 60) * Math.PI / 6, cr * 0.5, 3); hand((mm + ss / 60) * Math.PI / 30, cr * 0.72, 2); hand(ss * Math.PI / 30, cr * 0.85, 1);
      } else if (k === 'emoji') {
        var e = EMOJI[p.emoji] || EMOJI.Smile, er = 40, cx = x + er, cy = y + er;
        ctx.fillStyle = e[0]; ctx.beginPath(); ctx.arc(cx, cy, er, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#333'; ctx.strokeStyle = '#333'; ctx.lineWidth = 3;
        if (e[1] === 'sleep' || e[1] === 'wink') { ctx.beginPath(); ctx.moveTo(cx - 20, cy - 8); ctx.lineTo(cx - 8, cy - 8); ctx.stroke(); } else { ctx.beginPath(); ctx.arc(cx - 14, cy - 8, 5, 0, Math.PI * 2); ctx.fill(); }
        if (e[1] === 'sleep') { ctx.beginPath(); ctx.moveTo(cx + 8, cy - 8); ctx.lineTo(cx + 20, cy - 8); ctx.stroke(); } else { ctx.beginPath(); ctx.arc(cx + 14, cy - 8, 5, 0, Math.PI * 2); ctx.fill(); }
        ctx.beginPath();
        if (e[1] === 'angry' || e[1] === 'nerve') ctx.arc(cx, cy + 22, 12, Math.PI * 1.15, Math.PI * 1.85);
        else if (e[1] === 'shock') ctx.arc(cx, cy + 14, 8, 0, Math.PI * 2);
        else if (e[1] === 'peace' || e[1] === 'think' || e[1] === 'sleep') { ctx.moveTo(cx - 10, cy + 14); ctx.lineTo(cx + 10, cy + 14); }
        else ctx.arc(cx, cy + 6, 16, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      } else if (k === 'image') {
        ctx.strokeStyle = '#9a9a9a'; ctx.setLineDash([4, 3]); ctx.strokeRect(x + 0.5, y + 0.5, 80, 60); ctx.setLineDash([]);
        ctx.fillStyle = '#888'; ctx.font = '12px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('图片', x + 40, y + 22); ctx.fillText(String(p.image || '').slice(0, 12), x + 40, y + 40);
      } else if (k === 'qr') {
        // 示意的二维码（模拟器里不生成真码）
        var qw = num(p.w, 100), n = 21, cell = qw / n, txt = String(p.text || ''), hsh = 7;
        for (var i = 0; i < txt.length; i++) hsh = (hsh * 31 + txt.charCodeAt(i)) >>> 0;
        ctx.fillStyle = '#fff'; ctx.fillRect(x, y, qw, qw); ctx.fillStyle = '#000';
        for (var r2 = 0; r2 < n; r2++) {
          for (var c2 = 0; c2 < n; c2++) {
            var inF = (r2 < 7 && c2 < 7) || (r2 < 7 && c2 > 13) || (r2 > 13 && c2 < 7), on;
            if (inF) {
              var rr = r2 > 13 ? r2 - 14 : r2, cc = c2 > 13 ? c2 - 14 : c2;
              on = rr === 0 || rr === 6 || cc === 0 || cc === 6 || (rr >= 2 && rr <= 4 && cc >= 2 && cc <= 4);
            } else { hsh = (hsh * 1103515245 + 12345) >>> 0; on = (hsh >> 16) & 1; }
            if (on) ctx.fillRect(x + c2 * cell, y + r2 * cell, Math.ceil(cell), Math.ceil(cell));
          }
        }
      }
      ctx.restore();
    });
    ctx.restore();
  };
  // 点屏幕：找最上面的按钮（或设了点击回调的对象）
  GuiScreen.prototype.hit = function (px, py) {
    for (var i = this.order.length - 1; i >= 0; i--) {
      var ob = this.objs[this.order[i]];
      if (!ob || !ob.p.onclick) continue;
      var p = ob.p, x = num(p.x, 0), y = num(p.y, 0);
      if (ob.kind === 'fill_circle' || ob.kind === 'circle') {
        var r = num(p.r, 0);
        if ((px - x) * (px - x) + (py - y) * (py - y) <= r * r) return this.order[i];
        continue;
      }
      var w = num(p.w, ob.kind === 'button' ? 40 : 60), h = num(p.h, 30);
      if (px >= x && px <= x + w && py >= y && py <= y + h) return this.order[i];
    }
    return null;
  };

  // ======================= 蜂鸣器（Web Audio 方波）=======================
  var audio = { ctx: null, osc: null, gain: null, timer: null, muted: false };
  try { audio.muted = localStorage.getItem('mpblocks.simMute') === '1'; } catch (e) { /* 无痕模式 */ }
  function audioInit() {
    if (audio.ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio.ctx = new AC();
    audio.gain = audio.ctx.createGain();
    audio.gain.gain.value = 0;
    audio.gain.connect(audio.ctx.destination);
    audio.osc = audio.ctx.createOscillator();
    audio.osc.type = 'square';
    audio.osc.connect(audio.gain);
    audio.osc.start();
  }
  function tone(freq, ms, onChange) {
    clearTimeout(audio.timer);
    var on = freq > 0;
    if (audio.ctx) {
      if (on) audio.osc.frequency.setValueAtTime(freq, audio.ctx.currentTime);
      audio.gain.gain.setTargetAtTime(on && !audio.muted ? 0.035 : 0, audio.ctx.currentTime, 0.004);
    }
    onChange(on, freq);
    if (on && ms > 0) audio.timer = setTimeout(function () { tone(0, 0, onChange); }, ms);
  }

  // ======================= 模拟器 =======================
  var Sim = { board: window.MP_BOARD === 'unihiker' ? 'unihiker' : 'handpy', running: false, worker: null, workerReady: false, cb: {}, root: null, pins: {}, state: {} };

  function defaultState() {
    return { btnA: false, btnB: false, touch_p: false, touch_y: false, touch_t: false, touch_h: false, touch_o: false, touch_n: false,
      light: Sim.ui ? Number(Sim.ui.light.value) : 1500, sound: Sim.ui ? Number(Sim.ui.sound.value) : 120, ax: 0, ay: 0, az: -1 };
  }
  function setState(k, v) {
    Sim.state[k] = v;
    if (Sim.worker) Sim.worker.postMessage({ type: 'state', key: k, value: v });
  }
  function sendEvent(name) { if (Sim.worker && Sim.running) Sim.worker.postMessage({ type: 'event', name: name }); }

  var mqttClient = null;
  function closeMqtt() {
    var previous = mqttClient;
    mqttClient = null;
    if (previous) previous.end(true);
  }

  function mqttOutput(message, error) {
    if (Sim.cb.onOut) Sim.cb.onOut('[MQTT] ' + message + '\n', error ? 'err' : 'sys');
  }

  function handleMqtt(op) {
    if (Sim.localOnly) {
      if (op[1] === 'connect') mqttOutput('教师模拟演示使用本地模拟，课堂 MQTT 未接入。', false);
      return;
    }
    switch (op[1]) {
      case 'connect': {
        closeMqtt();
        try {
          var host = String(op[2]).trim() || location.hostname;
          var url = /^wss?:\/\//i.test(host) ? new URL(host) : new URL('ws://' + host + ':' + op[3] + '/mqtt');
          var client = window.mqtt.connect(url.href, {
            protocolVersion: 4,
            username: String(op[4]),
            password: String(op[5]),
            clientId: String(op[6] || '') + '-' + Math.random().toString(36).slice(2, 10),
            connectTimeout: 8000,
            reconnectPeriod: 0
          });
          mqttClient = client;
          client.on('connect', function () {
            if (client === mqttClient) mqttOutput('已连接 ' + url.host);
          });
          client.on('error', function (err) {
            if (client === mqttClient) mqttOutput(err.message, true);
          });
          client.on('close', function () {
            if (client === mqttClient) {
              mqttClient = null;
              mqttOutput('连接已关闭，请检查服务器地址、WebSocket 端口和账号密码', true);
            }
          });
          client.on('message', function (topic, payload) {
            if (client === mqttClient && Sim.worker && Sim.running) {
              Sim.worker.postMessage({ type: 'mqtt', topic: topic, msg: payload.toString('utf8') });
            }
          });
        } catch (err) {
          mqttOutput('无法建立连接：' + err.message, true);
        }
        break;
      }
      case 'subscribe': {
        var subscriber = mqttClient;
        if (subscriber) subscriber.subscribe(String(op[2]), function (err, granted) {
          if (subscriber !== mqttClient) return;
          if (err || !granted || !granted.length || granted[0].qos === 128) mqttOutput('订阅失败：' + op[2], true);
          else mqttOutput('已订阅 ' + op[2]);
        });
        break;
      }
      case 'publish':
        if (!mqttClient || !mqttClient.connected) mqttOutput('尚未连接，消息未发送', true);
        else mqttClient.publish(String(op[2]), String(op[3]), function (err) {
          if (err) mqttOutput('发送失败：' + err.message, true);
        });
        break;
      case 'disconnect': closeMqtt(); break;
    }
  }

  function newWorker() {
    var w = new Worker(BASE + 'worker.js?v=20261207-rfid');
    Sim.workerReady = false;
    w.onmessage = function (e) {
      var d = e.data || {};
      if (w !== Sim.worker) return;
      if (d.type === 'ready') { Sim.workerReady = true; return; }
      if (d.type === 'ops') { d.ops.forEach(applyOp); return; }
      if (d.type === 'error') {
        // 和真板子一样：出错程序就停了，屏幕和灯保持出错时的样子
        closeMqtt();
        w.terminate();
        Sim.worker = newWorker();
        Sim.running = false;
        tone(0, 0, showBuzz);
        setStatus('err', '出错了');
        Sim.cb.onError && Sim.cb.onError(d.text);
        Sim.cb.onState && Sim.cb.onState(false);
        return;
      }
      if (d.type === 'loadfail') { Sim.cb.onError && Sim.cb.onError(d.text); stop(); }
    };
    w.onerror = function (ev) { if (w === Sim.worker) { Sim.cb.onError && Sim.cb.onError('模拟器出错：' + (ev.message || '')); } };
    w.postMessage({ type: 'preload', board: Sim.board });
    return w;
  }

  function applyOp(o) {
    var k = o[0];
    if (k.indexOf('oled_') === 0 || k.indexOf('gui_') === 0) { Sim.screen.apply(o); return; }
    switch (k) {
      case 'out': Sim.cb.onOut && Sim.cb.onOut(String(o[1]), o[2]); break;
      case 'rgb': setLeds(o.slice(1)); break;
      case 'tone': tone(Number(o[1]), Number(o[2]), showBuzz); break;
      case 'pin_mode': pinMode(String(o[1]), String(o[2])); break;
      case 'pin':
        pinMode(String(o[1]), String(o[2])); pinValue(String(o[1]), Number(o[3]));
        // 行空板板载蓝色 LED 接在 P25
        if (Sim.board === 'unihiker' && o[1] === 'P25') setUhLed(Number(o[3]) > 0);
        break;
      case 'wifi': {
        var wf = Sim.root.querySelector('.hp-wifi');
        if (wf) wf.setAttribute('opacity', o[1] === 'connected' || o[1] === 'ap' ? '1' : '0');
        if (o[1] === 'connected') Sim.cb.onOut && Sim.cb.onOut('[模拟] Wi-Fi 已连接，IP ' + o[2] + '\n', 'sys');
        break;
      }
      case 'mqtt_ws': handleMqtt(o); break;
      case 'mqtt':
        if (o[1] === 'pub') Sim.cb.onOut && Sim.cb.onOut('[模拟 MQTT 发送] ' + o[2] + '：' + o[3] + '\n', 'sys');
        break;
      case 'rfid': updateRfid(o[1]); break;
      case 'dev': ensureDev(String(o[1]), String(o[2])); break;
      case 'servo': setServo(String(o[1]), Number(o[2])); break;
      case 'np': setStrip(String(o[1]), Number(o[2]), JSON.parse(o[3])); break;
    }
  }

  function setLeds(a) {
    Sim.root.querySelectorAll('.hp-led').forEach(function (g) {
      var i = Number(g.getAttribute('data-i'));
      var r = a[i * 3] || 0, gg = a[i * 3 + 1] || 0, b = a[i * 3 + 2] || 0;
      var on = r + gg + b > 0;
      var m = Math.max(r, gg, b) || 1;
      // 灯越暗颜色越淡：把颜色拉满再按亮度调透明度，看起来像真的灯
      var col = 'rgb(' + Math.round(r / m * 255) + ',' + Math.round(gg / m * 255) + ',' + Math.round(b / m * 255) + ')';
      g.querySelector('.lens').setAttribute('fill', on ? col : '#f7f7f7');
      var glow = g.querySelector('.glow');
      glow.setAttribute('opacity', on ? String(Math.min(1, 0.35 + m / 255 * 0.65)) : '0');
      var grad = Sim.root.querySelector('#hpGlow' + i);
      if (grad) grad.querySelectorAll('stop').forEach(function (s) { s.setAttribute('stop-color', col); });
    });
  }
  function showBuzz(on, f) {
    var b = Sim.root.querySelector('.sim-buzz');
    if (!b) return;
    b.classList.toggle('on', on);
    b.title = on ? '蜂鸣器 ' + f + ' Hz' : '蜂鸣器';
  }

  // ---------- 引脚面板：程序用到哪个引脚才出现 ----------
  var MODE_LABEL = { out: '数字输出', pwm: 'PWM 输出', in: '数字输入', adc: '模拟输入' };
  function pinMode(name, mode) {
    var p = Sim.pins[name];
    if (p && (p.mode === mode || (mode === 'out' && p.mode === 'pwm'))) return;
    if (!p) p = Sim.pins[name] = { value: 0 };
    p.mode = mode;
    renderPins();
  }
  function pinValue(name, v) {
    var p = Sim.pins[name];
    if (!p) return;
    p.value = v;
    var row = Sim.root.querySelector('.sim-pin[data-pin="' + name + '"]');
    if (!row) return;
    if (p.mode === 'out') { row.querySelector('.dot').classList.toggle('on', !!v); row.querySelector('.val').textContent = v ? '高电平 1' : '低电平 0'; }
    if (p.mode === 'pwm') { row.querySelector('.bar i').style.width = Math.max(0, Math.min(100, v / 1023 * 100)) + '%'; row.querySelector('.val').textContent = String(v); }
  }
  function renderPins() {
    var box = Sim.root.querySelector('.sim-pins');
    var names = Object.keys(Sim.pins).sort();
    box.hidden = !names.length;
    box.querySelector('.list').innerHTML = names.map(function (n) {
      var p = Sim.pins[n], ctl;
      if (p.mode === 'out') ctl = '<span class="dot' + (p.value ? ' on' : '') + '"></span><span class="val">' + (p.value ? '高电平 1' : '低电平 0') + '</span>';
      else if (p.mode === 'pwm') ctl = '<span class="bar"><i style="width:' + Math.min(100, p.value / 1023 * 100) + '%"></i></span><span class="val">' + p.value + '</span>';
      else if (p.mode === 'adc') ctl = '<input type="range" min="0" max="4095" value="' + (Sim.state['pin_' + n + '_a'] || 0) + '" data-k="pin_' + n + '_a"><span class="val">' + (Sim.state['pin_' + n + '_a'] || 0) + '</span>';
      else ctl = '<label class="sw"><input type="checkbox" data-k="pin_' + n + '"' + (Sim.state['pin_' + n] ? ' checked' : '') + '><span>接高电平</span></label>';
      return '<div class="sim-pin" data-pin="' + esc(n) + '"><b>' + esc(n) + '</b><span class="mode">' + (MODE_LABEL[p.mode] || '') + '</span>' + ctl + '</div>';
    }).join('');
    box.querySelectorAll('input[data-k]').forEach(function (inp) {
      inp.oninput = inp.onchange = function () {
        var k = inp.getAttribute('data-k');
        if (inp.type === 'checkbox') setState(k, inp.checked ? 1 : 0);
        else { setState(k, Number(inp.value)); inp.nextSibling.textContent = inp.value; }
      };
    });
  }

  // ---------- 倾斜：滑块 → 加速度（单位 g），板子图跟着斜 ----------
  function updateTilt() {
    var ui = Sim.ui;
    var lr = Number(ui.tiltLR.value) * Math.PI / 180, fb = Number(ui.tiltFB.value) * Math.PI / 180;
    var down = ui.faceDown.checked;
    var ax = -Math.sin(lr), ay = Math.sin(fb), az = -Math.cos(lr) * Math.cos(fb) * (down ? -1 : 1);
    // 摇一摇：猛地晃一下（加速度突变一次），再慢慢回到原来的值，“摇一摇”事件只触发一次
    if (Sim.shake > 0) { ax += 1.6 * Sim.shake; ay -= 0.9 * Sim.shake; az += 0.6 * Sim.shake; }
    setState('ax', Math.round(ax * 1000) / 1000);
    setState('ay', Math.round(ay * 1000) / 1000);
    setState('az', Math.round(az * 1000) / 1000);
    if (Sim.board === 'unihiker') {
      // 陀螺仪（度/秒）：拖滑块、摇一摇时有读数
      var now = Date.now(), dt = Math.max(0.05, (now - (Sim.lastTilt || now)) / 1000);
      var lrv = Number(ui.tiltLR.value), fbv = Number(ui.tiltFB.value);
      setState('gx', Math.round(((fbv - (Sim.lastFB || 0)) / dt + (Sim.shake > 0 ? 200 * Sim.shake : 0)) * 10) / 10);
      setState('gy', Math.round(((lrv - (Sim.lastLR || 0)) / dt) * 10) / 10);
      setState('gz', Sim.shake > 0 ? Math.round(150 * Sim.shake) : 0);
      Sim.lastTilt = now; Sim.lastLR = lrv; Sim.lastFB = fbv;
      clearTimeout(Sim.gyroTimer);
      Sim.gyroTimer = setTimeout(function () { setState('gx', 0); setState('gy', 0); setState('gz', 0); }, 300);
    }
    ui.board.style.transform = 'perspective(900px) rotateY(' + (Number(ui.tiltLR.value) * 0.45) + 'deg) rotateX(' + (Number(ui.tiltFB.value) * 0.45) + 'deg)' + (down ? ' rotateX(180deg)' : '');
    ui.tiltLRv.textContent = ui.tiltLR.value + '°';
    ui.tiltFBv.textContent = ui.tiltFB.value + '°';
  }

  function setStatus(cls, text) {
    var s = Sim.root && Sim.root.querySelector('.sim-status');
    if (!s) return;
    s.className = 'sim-status ' + cls;
    s.textContent = text;
  }

  function updateRfid(mode) {
    var panel = Sim.root.querySelector('.sim-rfid');
    if (mode === 'ready') {
      panel.querySelectorAll('button').forEach(function (button) { button.disabled = false; });
      return;
    }
    if ((mode !== 'show' && mode !== 'scan') || !panel.hidden) return;
    var scanned = mode === 'scan';
    var cards = scanned ? ['b28a943', '7c3e1a9', '4d8f2b6', 'a1b2c3d4'] : ['53152396', '53152018'];
    panel.hidden = false;
    var devices = devPanel();
    if (devices) panel.after(devices);
    panel.innerHTML = '<b>虚拟 RFID 读卡器</b><div class="rfid-cards">' +
      cards.map(function (id, index) {
        return '<button type="button" data-card="' + id + '">刷卡 ' + (index + 1) + ' <span>' + id + '</span></button>';
      }).join('') +
      '</div><output class="rfid-status" aria-live="polite">等待刷卡</output>';
    var buttons = panel.querySelectorAll('button');
    var output = panel.querySelector('output');
    buttons.forEach(function (button) {
      button.onclick = function () {
        if (!Sim.running) return;
        buttons.forEach(function (item) { item.disabled = true; });
        var id = button.dataset.card;
        output.textContent = '读到卡号 ' + id;
        sendEvent((scanned ? 'nfc_scan' : 'rfid') + '\u0001' + id);
      };
    });
  }

  // ---------- 外接件面板（行空板 pinpong：舵机、超声波、温湿度、灯带），程序用到才出现 ----------
  function devPanel() { return Sim.root && Sim.root.querySelector('.sim-devs'); }
  function ensureDev(kind, pin) {
    var box = devPanel();
    if (!box) return null;
    box.hidden = false;
    var id = kind + '_' + pin;
    var row = box.querySelector('[data-dev="' + id + '"]');
    if (row) return row;
    row = document.createElement('div');
    row.className = 'sim-dev';
    row.setAttribute('data-dev', id);
    if (kind === 'servo') {
      row.innerHTML = '<b>舵机 ' + esc(pin) + '</b><svg viewBox="0 0 60 34" class="servo"><path d="M4 32 A26 26 0 0 1 56 32" fill="none" stroke="#e8d8bd" stroke-width="3"/><line class="arm" x1="30" y1="32" x2="30" y2="8" stroke="#ffb23f" stroke-width="4" stroke-linecap="round"/><circle cx="30" cy="32" r="4" fill="#8a6a3a"/></svg><span class="val">90°</span>';
    } else if (kind === 'sonar') {
      row.innerHTML = '<b>超声波</b><input type="range" min="2" max="400" value="' + (Sim.state.sonar || 50) + '" data-k="sonar"><span class="val">' + (Sim.state.sonar || 50) + ' cm</span>';
    } else if (kind === 'dht') {
      row.innerHTML = '<b>温湿度</b><span class="lb2">温度</span><input type="range" min="-10" max="50" value="' + (Sim.state.dht_t || 25) + '" data-k="dht_t"><span class="val">' + (Sim.state.dht_t || 25) + '℃</span>' +
        '<span class="lb2">湿度</span><input type="range" min="0" max="100" value="' + (Sim.state.dht_h || 60) + '" data-k="dht_h"><span class="val">' + (Sim.state.dht_h || 60) + '%</span>';
    } else if (kind === 'np') {
      row.innerHTML = '<b>灯带 ' + esc(pin) + '</b><span class="strip"></span>';
    }
    box.querySelector('.list').appendChild(row);
    row.querySelectorAll('input[data-k]').forEach(function (inp) {
      inp.oninput = function () {
        var k = inp.getAttribute('data-k');
        setState(k, Number(inp.value));
        inp.nextSibling.textContent = inp.value + (k === 'sonar' ? ' cm' : k === 'dht_t' ? '℃' : '%');
      };
    });
    return row;
  }
  function setServo(pin, deg) {
    var row = ensureDev('servo', pin);
    if (!row) return;
    var a = (180 - deg) * Math.PI / 180;
    var arm = row.querySelector('.arm');
    arm.setAttribute('x2', (30 + Math.cos(a) * 24).toFixed(1));
    arm.setAttribute('y2', (32 - Math.sin(a) * 24).toFixed(1));
    row.querySelector('.val').textContent = deg + '°';
  }
  function setStrip(pin, br, colors) {
    var row = ensureDev('np', pin);
    if (!row) return;
    var strip = row.querySelector('.strip'), n = colors.length / 3;
    if (strip.children.length !== n) strip.innerHTML = new Array(n + 1).join('<i></i>');
    var k = br / 255;
    for (var i = 0; i < n; i++) {
      var r = colors[i * 3], g = colors[i * 3 + 1], b = colors[i * 3 + 2], on = r + g + b > 0;
      var el = strip.children[i];
      el.style.background = on ? 'rgb(' + Math.round(r * (0.4 + 0.6 * k)) + ',' + Math.round(g * (0.4 + 0.6 * k)) + ',' + Math.round(b * (0.4 + 0.6 * k)) + ')' : '#e9e9e9';
      el.style.boxShadow = on ? '0 0 ' + Math.round(4 + 8 * k) + 'px rgb(' + r + ',' + g + ',' + b + ')' : 'none';
    }
  }
  function setUhLed(on) {
    var g = Sim.root && Sim.root.querySelector('.uh-led');
    if (!g) return;
    g.querySelector('.glow').setAttribute('opacity', on ? '1' : '0');
    g.querySelector('.lens').setAttribute('fill', on ? '#9fdcff' : '#3c4a55');
  }

  function controlsHtml(board) {
    var tilt = '<div class="sim-row"><span class="lb">↔ 左右斜</span><input class="s-lr" type="range" min="-90" max="90" value="0"><span class="v v-lr">0°</span></div>' +
      '<div class="sim-row"><span class="lb">↕ 前后斜</span><input class="s-fb" type="range" min="-90" max="90" value="0"><span class="v v-fb">0°</span></div>' +
      '<div class="sim-row"><label class="sw"><input class="s-down" type="checkbox"><span>屏幕朝下</span></label><button class="mini s-shake">摇一摇</button><button class="mini s-level">放平</button>' +
      '<span class="grow"></span><label class="sw" title="关掉蜂鸣器的声音"><input class="s-mute" type="checkbox"' + (audio.muted ? ' checked' : '') + '><span>静音</span></label></div>';
    if (board === 'unihiker') {
      return '<div class="sim-row"><span class="lb">☀ 光线</span><input class="s-light" type="range" min="0" max="4095" value="1500"><span class="v v-light">1500</span></div>' +
        '<div class="sim-row"><span class="lb">🎤 声音</span><input class="s-sound" type="range" min="0" max="100" value="10"><span class="v v-sound">10</span><button class="mini s-clap" title="声音突然变大一下">拍手</button></div>' + tilt;
    }
    return '<div class="sim-row"><span class="lb">☀ 光线</span><input class="s-light" type="range" min="0" max="4095" value="1500"><span class="v v-light">1500</span></div>' +
      '<div class="sim-row"><span class="lb">🎤 声音</span><input class="s-sound" type="range" min="0" max="4095" value="120"><span class="v v-sound">120</span><button class="mini s-clap" title="声音突然变大一下">拍手</button></div>' + tilt;
  }

  function mount(container, cb) {
    Sim.cb = cb || {};
    Sim.board = window.MP_BOARD === 'unihiker' ? 'unihiker' : 'handpy';
    var b = BOARDS[Sim.board], uh = Sim.board === 'unihiker';
    Sim.root = container;
    var tip = uh ? '没有实物时用：程序在电脑里运行，结果显示在下面的虚拟行空板上。点右边的 A/B 键可以按，点屏幕上的按钮可以点；光线、声音、倾斜用滑块调；用到的舵机、超声波、温湿度、灯带会出现在下面。和真板子会有一点差别（字体、速度），以真板子为准。'
      : '没有实物时用：程序在电脑里运行，结果显示在下面的虚拟板子上。点 A/B 键、P Y T H O N 触摸键可以按；光线、声音、倾斜用滑块调。和真板子会有一点差别（字体、速度），以真板子为准。';
    container.innerHTML =
      '<div class="pane-head">模拟器 · ' + esc(b.name) + '<span class="hint-i" title="' + esc(tip) + '">ⓘ</span>' +
      '<span class="grow"></span><span class="sim-status idle">没在运行</span></div>' +
      '<div class="sim-body">' +
      '<div class="sim-stage"><div class="sim-board sim-' + Sim.board + '">' + b.svg() + '<canvas class="sim-screen" width="' + b.screen.pw + '" height="' + b.screen.ph + '"></canvas></div>' +
      '<div class="sim-buzz" title="蜂鸣器">♪</div></div>' +
      '<div class="sim-rfid" hidden></div>' +
      '<div class="sim-ctl">' + controlsHtml(Sim.board) + '</div>' +
      '<div class="sim-devs" hidden><div class="sub">外接件</div><div class="list"></div></div>' +
      '<div class="sim-pins" hidden><div class="sub">引脚</div><div class="list"></div></div>' +
      '</div>';
    var q = function (s) { return container.querySelector(s); };
    Sim.ui = { light: q('.s-light'), sound: q('.s-sound'), tiltLR: q('.s-lr'), tiltFB: q('.s-fb'), faceDown: q('.s-down'),
      tiltLRv: q('.v-lr'), tiltFBv: q('.v-fb'), board: q('.sim-board') };
    // 屏幕画布放到板子图上屏幕的位置
    var vb = b.viewBox, sc = b.screen, cv = q('.sim-screen');
    cv.style.left = ((sc.x - vb[0]) / vb[2] * 100) + '%';
    cv.style.top = ((sc.y - vb[1]) / vb[3] * 100) + '%';
    cv.style.width = (sc.w / vb[2] * 100) + '%';
    cv.style.height = (sc.h / vb[3] * 100) + '%';
    if (Sim.screen && Sim.screen.timer) clearInterval(Sim.screen.timer);
    Sim.screen = uh ? new GuiScreen(cv) : new Oled(cv);
    Sim.oled = Sim.screen;
    Sim.state = defaultState();
    if (uh) { Sim.state.sound = 10; Sim.state.sonar = 50; Sim.state.dht_t = 25; Sim.state.dht_h = 60; Sim.state.gx = 0; Sim.state.gy = 0; Sim.state.gz = 0; }
    updateTilt();

    // 按键、触摸键：按住算按下
    function bindHold(sel) {
      container.querySelectorAll(sel).forEach(function (n) {
        var key = n.getAttribute('data-key');
        var down = function (e) {
          e.preventDefault();
          if (Sim.state[key]) return;
          setState(key, true);
          container.querySelectorAll('[data-key="' + key + '"].hp-btn, [data-key="' + key + '"].uh-tab').forEach(function (g) { g.classList.add('down'); });
          if (key.indexOf('touch_') === 0) n.classList.add('down');
          sendEvent(key + ':down');
          var up = function () {
            document.removeEventListener('pointerup', up);
            setState(key, false);
            container.querySelectorAll('[data-key="' + key + '"].hp-btn, [data-key="' + key + '"].uh-tab').forEach(function (g) { g.classList.remove('down'); });
            n.classList.remove('down');
            sendEvent(key + ':up');
          };
          document.addEventListener('pointerup', up);
        };
        n.addEventListener('pointerdown', down);
      });
    }
    bindHold('.hp-hit');
    bindHold('.hp-btn');
    bindHold('.hp-touch');
    bindHold('.uh-hit');
    bindHold('.uh-tab');

    if (uh) {
      // 行空板触摸屏：点按钮触发回调，按住拖动给“鼠标移动”
      var toScreen = function (e) {
        var r = cv.getBoundingClientRect();
        return [Math.round((e.clientX - r.left) / r.width * 240), Math.round((e.clientY - r.top) / r.height * 320)];
      };
      cv.style.pointerEvents = 'auto';
      cv.style.cursor = 'pointer';
      var lastMove = 0, dragging = false;
      var move = function (e) {
        var pt = toScreen(e), now = Date.now();
        if (now - lastMove < 30) return;
        lastMove = now;
        setState('mouse_x', pt[0]); setState('mouse_y', pt[1]);
        sendEvent('mouse_move');
      };
      cv.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        var pt = toScreen(e);
        var id = Sim.screen.hit(pt[0], pt[1]);
        if (id != null) { setState('gui_click_id', id); sendEvent('gui_click'); }
        dragging = true;
        move(e);
      });
      cv.addEventListener('pointermove', function (e) { if (dragging) move(e); });
      document.addEventListener('pointerup', function () { dragging = false; });
      // 键盘：程序用了“当键盘按键被按下”时，在模拟器旁边按键盘
      if (!Sim.keyBound) {
        Sim.keyBound = true;
        document.addEventListener('keydown', function (e) {
          if (!Sim.running || Sim.board !== 'unihiker') return;
          var t = e.target;
          if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
          var k = e.key.length === 1 ? e.key.toLowerCase() : '<' + e.key + '>';
          var map = { '<ArrowUp>': '<Up>', '<ArrowDown>': '<Down>', '<ArrowLeft>': '<Left>', '<ArrowRight>': '<Right>', ' ': '<space>', '<Enter>': '<Return>', '<Delete>': '<Delete>' };
          sendEvent('key:' + (map[k] || k));
        });
      }
    }

    Sim.ui.light.oninput = function () { setState('light', Number(this.value)); q('.v-light').textContent = this.value; };
    Sim.ui.sound.oninput = function () { setState('sound', Number(this.value)); q('.v-sound').textContent = this.value; };
    q('.s-clap').onclick = function () {
      var old = Number(Sim.ui.sound.value), loud = uh ? 90 : 3800;
      setState('sound', loud); q('.v-sound').textContent = String(loud);
      setTimeout(function () { setState('sound', old); q('.v-sound').textContent = String(old); }, 400);
    };
    Sim.ui.tiltLR.oninput = Sim.ui.tiltFB.oninput = Sim.ui.faceDown.onchange = updateTilt;
    q('.s-level').onclick = function () { Sim.ui.tiltLR.value = 0; Sim.ui.tiltFB.value = 0; Sim.ui.faceDown.checked = false; updateTilt(); };
    q('.s-shake').onclick = function () {
      if (Sim.shakeTimer) return;
      Sim.shake = 1;
      var n = 0;
      updateTilt();
      Sim.shakeTimer = setInterval(function () {
        n++;
        if (n > 6) Sim.shake = Math.max(0, Sim.shake - 0.12);
        updateTilt();
        if (Sim.shake > 0) Sim.ui.board.style.transform += ' translateX(' + (n % 2 ? 4 : -4) + 'px)';
        else { clearInterval(Sim.shakeTimer); Sim.shakeTimer = null; }
      }, 60);
    };
    q('.s-mute').onchange = function () {
      audio.muted = this.checked;
      try { localStorage.setItem('mpblocks.simMute', audio.muted ? '1' : '0'); } catch (e) { /* 无痕模式 */ }
      if (audio.ctx && audio.muted) audio.gain.gain.value = 0;
    };
    // 先在后台把 Python 环境准备好，点“运行”时就快了
    if (!Sim.worker) Sim.worker = newWorker();
  }

  function resetBoard() {
    if (!Sim.root) return;
    Sim.screen.clear();
    if (Sim.board === 'handpy') setLeds([0, 0, 0, 0, 0, 0, 0, 0, 0]);
    setUhLed(false);
    tone(0, 0, showBuzz);
    var wf = Sim.root.querySelector('.hp-wifi');
    if (wf) wf.setAttribute('opacity', '0');
    Sim.pins = {};
    renderPins();
    var dv = devPanel();
    if (dv) { dv.hidden = true; dv.querySelector('.list').innerHTML = ''; }
    var reader = Sim.root && Sim.root.querySelector('.sim-rfid');
    if (reader && !reader.hidden) {
      reader.hidden = true;
      reader.innerHTML = '';
      if (dv) Sim.root.querySelector('.sim-ctl').after(dv);
    }
  }

  function run(code, options) {
    Sim.localOnly = !!(options && options.localOnly);
    closeMqtt();
    audioInit();
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
    if (Sim.running || !Sim.worker) { if (Sim.worker) Sim.worker.terminate(); Sim.worker = newWorker(); }
    resetBoard();
    var st = {};
    Object.keys(Sim.state).forEach(function (k) { if (k.indexOf('pin_') !== 0) st[k] = Sim.state[k]; });
    Object.keys(Sim.state).forEach(function (k) { if (k.indexOf('pin_') === 0) st[k] = Sim.state[k]; });
    Sim.worker.postMessage({ type: 'run', board: Sim.board, code: code, state: st });
    Sim.running = true;
    setStatus('run', Sim.workerReady ? '运行中' : '正在准备…');
    if (!Sim.workerReady) {
      var t = setInterval(function () { if (!Sim.running) { clearInterval(t); return; } if (Sim.workerReady) { clearInterval(t); setStatus('run', '运行中'); } }, 200);
    }
    Sim.cb.onState && Sim.cb.onState(true);
  }

  function stop() {
    closeMqtt();
    if (Sim.worker) Sim.worker.terminate();
    Sim.worker = null;
    Sim.running = false;
    resetBoard();
    setStatus('idle', '已停止');
    Sim.cb.onState && Sim.cb.onState(false);
    // 换一个新的 Worker 在后台准备好，下次运行不用等
    if (Sim.root) Sim.worker = newWorker();
  }

  window.MPSim = {
    mount: mount,
    run: run,
    stop: stop,
    isRunning: function () { return Sim.running; },
    serial: function (line) { if (Sim.worker && Sim.running) Sim.worker.postMessage({ type: 'serial', line: line }); },
    boards: BOARDS
  };
})();
