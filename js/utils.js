/* ============================================================
   VisualEX Player — shared utilities
   ============================================================ */
(function () {
  "use strict";

  const V = (window.VisualEX = window.VisualEX || {});
  const TAU = Math.PI * 2;

  V.TAU = TAU;
  V.clamp = function (value, min, max) {
    return Math.max(min, Math.min(max, value));
  };
  V.lerp = function (a, b, t) {
    return a + (b - a) * t;
  };
  V.mix = V.lerp;
  V.invLerp = function (a, b, value) {
    return b === a ? 0 : (value - a) / (b - a);
  };
  V.smoothstep = function (edge0, edge1, value) {
    const t = V.clamp((value - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  V.easeOutCubic = function (t) {
    return 1 - Math.pow(1 - V.clamp(t, 0, 1), 3);
  };
  V.easeOutQuart = function (t) {
    return 1 - Math.pow(1 - V.clamp(t, 0, 1), 4);
  };
  V.easeInOut = function (t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  };
  V.rand = function (min, max) {
    return min + Math.random() * (max - min);
  };
  V.randInt = function (min, max) {
    return Math.floor(min + Math.random() * (max - min + 1));
  };
  V.pick = function (array) {
    return array[Math.floor(Math.random() * array.length)];
  };
  V.hsla = function (h, s, l, a) {
    return "hsla(" + (((h % 360) + 360) % 360).toFixed(2) + "," + s + "%," + l + "%," + (a == null ? 1 : a) + ")";
  };
  V.hsl = function (h, s, l) {
    return V.hsla(h, s, l, 1);
  };
  V.mod = function (value, divisor) {
    return ((value % divisor) + divisor) % divisor;
  };
  V.fract = function (value) {
    return value - Math.floor(value);
  };
  V.polar = function (cx, cy, radius, angle) {
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  };
  V.dist = function (x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  };
  V.hash = function (x, y) {
    let h = (x | 0) * 374761393 + (y | 0) * 668265263;
    h = (h ^ (h >> 13)) * 1274126177;
    return ((h ^ (h >> 16)) >>> 0) / 4294967295;
  };
  V.hashFloat = function (n) {
    const s = Math.sin(n * 12.9898) * 43758.5453;
    return s - Math.floor(s);
  };
  V.fmtTime = function (seconds, showHundredths) {
    if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
    const total = Math.floor(seconds);
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    const hundredths = Math.floor((seconds - total) * 100);
    const base = mins + ":" + String(secs).padStart(2, "0");
    return showHundredths === false ? base : base + "." + String(hundredths).padStart(2, "0");
  };
  V.titleFromFilename = function (name) {
    return String(name || "")
      .replace(/\.[^.]+$/, "")
      .replace(/[_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  };
  V.formatBpm = function (bpm) {
    if (!Number.isFinite(bpm) || bpm <= 0) return "---";
    const rounded = Math.round(bpm * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  };

  /**
   * Neon palette rotated coherently for each scene.
   * Hue always moves forward, while the other colours keep fixed harmonic
   * relationships so the whole visual set still feels like one system.
   */
  V.makePalette = function (hue) {
    const h = ((hue % 360) + 360) % 360;
    const colors = [
      V.hsl(h, 100, 61),
      V.hsl(h + 55, 100, 63),
      V.hsl(h + 112, 100, 63),
      V.hsl(h + 180, 100, 65),
      V.hsl(h + 238, 100, 67),
      V.hsl(h + 300, 100, 65),
      V.hsl(h + 34, 100, 70),
      V.hsl(h + 158, 92, 59)
    ];
    return {
      hue: h,
      h: h,
      bg: V.hsl(h + 215, 52, 3.5),
      bgDeep: V.hsl(h + 240, 62, 1.8),
      bgAlt: V.hsl(h + 282, 56, 3.2),
      c1: colors[0],
      c2: colors[1],
      c3: colors[2],
      c4: colors[3],
      c5: colors[4],
      c6: colors[5],
      c7: colors[6],
      c8: colors[7],
      colors: colors,
      glow: V.hsl(h, 100, 78),
      soft: V.hsla(h, 100, 70, 0.25),
      white: "#f4feff",
      ink: "#02050c",
      h1: h,
      h2: h + 48,
      h3: h + 128,
      h4: h + 232,
      h5: h + 306,
      h6: h + 180,
      h7: h + 34,
      h8: h + 158
    };
  };

  V.paletteColors = function (palette) {
    return [palette.c1, palette.c2, palette.c3, palette.c4, palette.c5];
  };

  V.drawScanlines = function (ctx, width, height, alpha, offset) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 0.18 : alpha;
    ctx.fillStyle = "#000";
    const step = 4;
    for (let y = (offset || 0) % step; y < height; y += step) {
      ctx.fillRect(0, y, width, 1);
    }
    ctx.restore();
  };

  V.drawGlowLine = function (ctx, x1, y1, x2, y2, color, width, glow) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width || 1;
    ctx.shadowColor = color;
    ctx.shadowBlur = glow == null ? 10 : glow;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  };

  V.makeCanvas = function (width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(width));
    canvas.height = Math.max(1, Math.floor(height));
    return canvas;
  };
})();
