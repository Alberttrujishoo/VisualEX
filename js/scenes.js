/* ============================================================
   VisualEX Player — 16 procedural DDR/Y2K scenes
   All scenes receive a shared `state` from app.js and must leave
   the canvas context in the same save/restore depth they found it.
   ============================================================ */
(function () {
  "use strict";

  const V = (window.VisualEX = window.VisualEX || {});
  const TAU = Math.PI * 2;

  function background(ctx, w, h, top, bottom) {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, top);
    gradient.addColorStop(1, bottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  }

  function radialBackdrop(ctx, state, inner, outer, innerAlpha) {
    const w = state.w;
    const h = state.h;
    ctx.fillStyle = outer;
    ctx.fillRect(0, 0, w, h);
    const gradient = ctx.createRadialGradient(
      state.cx,
      state.cy,
      0,
      state.cx,
      state.cy,
      Math.max(w, h) * 0.74
    );
    gradient.addColorStop(0, inner);
    gradient.addColorStop(0.42, inner);
    gradient.addColorStop(1, "transparent");
    ctx.globalAlpha = innerAlpha == null ? 1 : innerAlpha;
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }

  function polygonPath(ctx, cx, cy, radius, sides, rotation, wobble, phase) {
    const count = Math.max(3, sides);
    for (let i = 0; i < count; i++) {
      const angle = rotation + (i / count) * TAU;
      const r = radius * (1 + Math.sin(angle * 3 + phase) * (wobble || 0));
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawArrow(ctx, x, y, size, rotation, color, alpha, filled, lineWidth) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.beginPath();
    ctx.moveTo(0, -0.54 * size);
    ctx.lineTo(0.6 * size, -0.06 * size);
    ctx.lineTo(0.23 * size, -0.06 * size);
    ctx.lineTo(0.23 * size, 0.52 * size);
    ctx.lineTo(-0.23 * size, 0.52 * size);
    ctx.lineTo(-0.23 * size, -0.06 * size);
    ctx.lineTo(-0.6 * size, -0.06 * size);
    ctx.closePath();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineWidth || 2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 0;
    if (filled) ctx.fill();
    else ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function starPath(ctx, cx, cy, outer, inner, points, rotation) {
    const count = Math.max(3, points) * 2;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU + (rotation || 0);
      const radius = i % 2 === 0 ? outer : inner;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function glowSpot(ctx, x, y, radius, color, alpha) {
    if (radius <= 0) return;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(0.28, color);
    gradient.addColorStop(1, "transparent");
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function segmentRingPath(ctx, cx, cy, radius, segments, gap, rotation) {
    const step = TAU / segments;
    for (let i = 0; i < segments; i++) {
      const start = rotation + i * step;
      const end = start + step * (1 - gap);
      ctx.moveTo(cx + Math.cos(start) * radius, cy + Math.sin(start) * radius);
      ctx.arc(cx, cy, radius, start, end);
    }
  }

  function spectrumBars(state, count) {
    const out = new Float32Array(count);
    const spectrum = state.spectrum;
    if (spectrum && spectrum.length) {
      for (let i = 0; i < count; i++) {
        const p = i / count;
        const index = Math.min(spectrum.length - 1, Math.floor(Math.pow(p, 1.72) * spectrum.length * 0.62));
        const value = spectrum[index] / 255;
        out[i] = Math.pow(value, 1.12);
      }
    } else {
      for (let i = 0; i < count; i++) {
        out[i] = 0.02 + Math.abs(Math.sin(i * 0.37 + state.time * 1.3)) * 0.04;
      }
    }
    return out;
  }

  /* ============================================================
     01 — VECTOR TUNNEL
     ============================================================ */
  const VectorTunnel = {
    id: 1,
    name: "Túnel Vectorial 3D",
    local: { phase: 0, spin: 0 },
    enter: function () {
      this.local.phase = 0;
      this.local.spin = Math.random() * TAU;
    },
    draw: function (ctx, s) {
      const w = s.w;
      const h = s.h;
      const cx = s.cx;
      const cy = s.cy;
      const speed = 0.52 + s.bpm / 430 + s.bass * 1.1;
      this.local.phase = V.mod(this.local.phase + s.dt * speed, 1);
      this.local.spin += s.dt * (0.11 + s.mid * 0.24);

      radialBackdrop(
        ctx,
        s,
        V.hsla(s.palette.h2, 100, 50, 0.13 + s.bass * 0.08),
        s.palette.bgDeep,
        1
      );

      // Layered nebula light makes the tunnel feel broader and more colourful.
      const nebulaA = ctx.createRadialGradient(
        cx - w * 0.2,
        cy + h * 0.12,
        0,
        cx - w * 0.2,
        cy + h * 0.12,
        Math.max(w, h) * 0.58
      );
      nebulaA.addColorStop(0, V.hsla(s.palette.h4, 100, 52, 0.1 + s.mid * 0.06));
      nebulaA.addColorStop(1, "transparent");
      ctx.fillStyle = nebulaA;
      ctx.fillRect(0, 0, w, h);
      const nebulaB = ctx.createRadialGradient(
        cx + w * 0.24,
        cy - h * 0.14,
        0,
        cx + w * 0.24,
        cy - h * 0.14,
        Math.max(w, h) * 0.46
      );
      nebulaB.addColorStop(0, V.hsla(s.palette.h5, 100, 54, 0.07));
      nebulaB.addColorStop(1, "transparent");
      ctx.fillStyle = nebulaB;
      ctx.fillRect(0, 0, w, h);

      const baseRadius = Math.min(w, h) * 0.22;
      const q = s.quality == null ? 1 : s.quality;
      const rings = q < 0.6 ? 12 : q < 0.8 ? 17 : 22;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // Depth sorted far -> near so the neon strokes bloom naturally.
      for (let i = rings; i >= 0; i--) {
        const u = V.mod(i / rings + this.local.phase, 1);
        const z = 0.35 + Math.pow(u, 1.35) * 10.5;
        const radius = baseRadius * (3.2 / z);
        if (radius > Math.max(w, h) * 2.5) continue;

        const ox = cx + Math.sin(z * 0.38 + s.time * 0.45) * (w * 0.028) * (0.55 + s.bass);
        const oy = cy + Math.cos(z * 0.31 - s.time * 0.38) * (h * 0.022) * (0.5 + s.bass);
        const rotation = this.local.spin + z * 0.11;
        const sides = i % 3 === 0 ? 4 : 24;
        const color = s.palette.colors[V.mod(i + Math.floor(s.beatInt), s.palette.colors.length)];
        const alpha = (1 - u) * (0.2 + 0.65 * (1 / z)) + s.pulse * 0.08;

        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(rotation);
        ctx.beginPath();
        const wobble = 0.04 + s.bass * 0.11;
        const count = sides;
        for (let k = 0; k < count; k++) {
          const angle = (k / count) * TAU;
          const rr =
            radius *
            (1 + Math.sin(angle * 5 + z * 1.7 + s.time * 1.2) * wobble) *
            (1 + s.pulse * 0.055);
          const px = Math.cos(angle) * rr;
          const py = Math.sin(angle) * rr;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();

        if (sides === 4) {
          ctx.fillStyle = color;
          ctx.globalAlpha = alpha * 0.035;
          ctx.fill();
        }

        // Wide soft under-stroke + crisp neon core = depth without real blur.
        ctx.strokeStyle = color;
        ctx.globalAlpha = V.clamp(alpha * 0.2, 0, 1);
        ctx.lineWidth = sides === 4 ? 5.5 : 4.2;
        ctx.stroke();

        ctx.globalAlpha = V.clamp(alpha, 0, 1);
        ctx.lineWidth = sides === 4 ? 1.2 : 0.72 + (1 - u) * 1.15;
        ctx.stroke();

        // Coloured nodes travelling on the ring silhouette.
        const nodes = sides === 4 ? 4 : 8;
        for (let n = 0; n < nodes; n++) {
          const angle = (n / nodes) * TAU;
          const nodeR = radius * (1 + Math.sin(angle * 5 + z * 1.7 + s.time * 1.2) * wobble);
          ctx.globalAlpha = V.clamp(alpha * 0.72, 0, 1);
          ctx.fillStyle = n % 2 ? s.palette.c7 : s.palette.c2;
          ctx.beginPath();
          ctx.arc(Math.cos(angle) * nodeR, Math.sin(angle) * nodeR, 0.9 + (1 - u) * 1.8, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      // Radial ribs bind the rings into one tunnel.
      const ribCount = q < 0.65 ? 10 : 16;
      for (let rib = 0; rib < ribCount; rib++) {
        const angle = this.local.spin * 0.7 + (rib / ribCount) * TAU;
        const p1 = V.polar(cx, cy, baseRadius * 0.16, angle);
        const p2 = V.polar(cx, cy, Math.max(w, h) * 0.7, angle);
        ctx.globalAlpha = 0.1 + s.bass * 0.14 + (rib % 4 === 0 ? 0.08 : 0);
        ctx.strokeStyle = s.palette.colors[rib % s.palette.colors.length];
        ctx.lineWidth = rib % 4 === 0 ? 1.1 : 0.58;
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.stroke();
      }

      // Cross-hair rails and orbiting sparks.
      ctx.globalAlpha = 0.14 + s.high * 0.12;
      ctx.strokeStyle = s.palette.c8;
      ctx.lineWidth = 0.8;
      ctx.setLineDash([3, 10]);
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.55, cy);
      ctx.lineTo(cx + w * 0.55, cy);
      ctx.moveTo(cx, cy - h * 0.55);
      ctx.lineTo(cx, cy + h * 0.55);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < 8; i++) {
        const angle = this.local.spin * 1.4 + (i / 8) * TAU;
        const orbit = baseRadius * (0.55 + (i % 3) * 0.35) * (1 + s.bass * 0.07);
        const x = cx + Math.cos(angle) * orbit;
        const y = cy + Math.sin(angle) * orbit * 0.78;
        glowSpot(ctx, x, y, Math.max(5, baseRadius * 0.08), s.palette.c2, 0.4);
      }

      // Central singularity.
      const coreSize = Math.min(w, h) * 0.2;
      glowSpot(ctx, cx, cy, coreSize * 1.25, s.palette.c4, 0.26 + s.bass * 0.18);
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreSize);
      core.addColorStop(0, V.hsla(s.palette.h1, 100, 94, 0.6 + s.bass * 0.25));
      core.addColorStop(0.12, V.hsla(s.palette.h5, 100, 65, 0.28));
      core.addColorStop(0.55, V.hsla(s.palette.h4, 100, 55, 0.08));
      core.addColorStop(1, "transparent");
      ctx.globalAlpha = 1;
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, coreSize, 0, TAU);
      ctx.fill();

      const starRot = -this.local.spin * 1.8 + s.time * 0.35;
      ctx.globalAlpha = 0.18 + s.pulse * 0.16;
      ctx.strokeStyle = s.palette.c7;
      ctx.lineWidth = 1;
      ctx.beginPath();
      starPath(ctx, cx, cy, baseRadius * (0.38 + s.pulse * 0.05), baseRadius * 0.12, 6, starRot);
      ctx.stroke();
      ctx.globalAlpha = 0.12;
      ctx.beginPath();
      starPath(ctx, cx, cy, baseRadius * 0.55, baseRadius * 0.2, 12, -starRot * 0.6);
      ctx.stroke();

      ctx.globalAlpha = 0.42;
      ctx.fillStyle = s.palette.c2;
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius * 0.055 + s.pulse * baseRadius * 0.035, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  };

  /* ============================================================
     02 — RADAR / CONCENTRIC WAVES
     ============================================================ */
  const RadarWaves = {
    id: 2,
    name: "Radar Concéntrico",
    draw: function (ctx, s) {
      const w = s.w;
      const h = s.h;
      const cx = s.cx;
      const cy = s.cy;
      const maxR = Math.hypot(w, h) * 0.55;
      const base = Math.min(w, h);
      const q = s.quality == null ? 1 : s.quality;

      radialBackdrop(
        ctx,
        s,
        V.hsla(s.palette.h3, 100, 54, 0.1 + s.mid * 0.12),
        s.palette.bgDeep,
        1
      );

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // Outer bezel with a dense ring of coloured ticks.
      const bezel = base * 0.475;
      ctx.globalAlpha = 0.4;
      ctx.strokeStyle = s.palette.c5;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, bezel, 0, TAU);
      ctx.stroke();
      const tickTotal = q < 0.65 ? 36 : 60;
      for (let i = 0; i < tickTotal; i++) {
        const angle = (i / tickTotal) * TAU + s.time * 0.012;
        const major = i % 5 === 0;
        const inner = bezel - base * (major ? 0.024 : 0.011);
        const p1 = V.polar(cx, cy, inner, angle);
        const p2 = V.polar(cx, cy, bezel + base * 0.008, angle);
        ctx.globalAlpha = major ? 0.42 : 0.16;
        ctx.strokeStyle = i % 3 === 0 ? s.palette.c2 : s.palette.c4;
        ctx.lineWidth = major ? 1 : 0.5;
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.stroke();
      }

      // Static contacts with trailing radar blips.
      const blips = q < 0.65 ? 9 : 14;
      for (let i = 0; i < blips; i++) {
        const angle = V.hash(i, 3) * TAU + s.time * (0.02 + V.hash(i, 9) * 0.03);
        const radius = maxR * (0.14 + V.hash(i, 7) * 0.58);
        const flare = Math.pow(0.55 + 0.45 * Math.sin(s.beat * 1.7 + i * 2.3), 5);
        const color = s.palette.colors[i % s.palette.colors.length];
        const p = V.polar(cx, cy, radius, angle);
        if (flare > 0.25) {
          glowSpot(ctx, p[0], p[1], base * (0.015 + flare * 0.045), color, 0.55);
          ctx.globalAlpha = 0.45 * flare;
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p[0], p[1]);
          ctx.lineTo(
            p[0] - Math.cos(angle) * base * 0.07 * flare,
            p[1] - Math.sin(angle) * base * 0.07 * flare
          );
          ctx.stroke();
        }
      }

      // Softly layered multi-hue signal glows.
      glowSpot(ctx, cx, cy, base * 0.26, s.palette.c3, 0.1 + s.bass * 0.08);


      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = s.palette.c4;
      ctx.lineWidth = 0.7;
      for (let r = base * 0.08; r < maxR; r += base * 0.075) {
        ctx.beginPath();
        ctx.arc(cx, cy, r * (1 + Math.sin(r * 0.017 + s.time) * 0.004), 0, TAU);
        ctx.stroke();
      }
      for (let a = 0; a < 12; a++) {
        const angle = (a / 12) * TAU + s.time * 0.03;
        const p = V.polar(cx, cy, maxR, angle);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(p[0], p[1]);
        ctx.stroke();
      }

      const rings = q < 0.65 ? 8 : 12;
      for (let i = 0; i < rings; i++) {
        const phase = V.fract(s.beat * 0.52 + i / rings);
        const radius = Math.pow(phase, 0.9) * maxR * (1 + s.bass * 0.07);
        if (radius < 3) continue;
        const alpha = Math.pow(1 - phase, 1.6) * (0.22 + s.mid * 0.9);
        const color = s.palette.colors[V.mod(i + Math.floor(s.beatInt), s.palette.colors.length)];
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(s.time * (i % 2 === 0 ? 0.07 : -0.05));
        ctx.beginPath();
        const points = q < 0.65 ? 44 : 72;
        for (let p = 0; p <= points; p++) {
          const angle = (p / points) * TAU;
          const warp =
            1 +
            Math.sin(angle * 7 + s.beat * 1.8 + i) * (0.018 + s.mid * 0.09) +
            Math.sin(angle * 3 - s.time * 1.4) * s.bass * 0.035;
          const rr = radius * warp * (1 + s.pulse * 0.035 * (1 - phase));
          const x = Math.cos(angle) * rr;
          const y = Math.sin(angle) * rr;
          if (p === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = color;
        ctx.globalAlpha = V.clamp(alpha * 0.22, 0, 1);
        ctx.lineWidth = 2 + (1 - phase) * 7;
        ctx.stroke();
        ctx.globalAlpha = V.clamp(alpha, 0, 1);
        ctx.lineWidth = 1 + (1 - phase) * 3.2;
        ctx.shadowColor = color;
        ctx.shadowBlur = 0;
        ctx.stroke();
        ctx.restore();
      }

      // Sweep needle.
      const sweepAngle = -Math.PI * 0.5 + s.time * 0.48;
      const sweep = ctx.createRadialGradient(cx, cy, 0, cx, cy, base * 0.46);
      sweep.addColorStop(0, V.hsla(s.palette.h1, 100, 70, 0.22));
      sweep.addColorStop(1, "transparent");
      ctx.fillStyle = sweep;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, base * 0.46, sweepAngle - 0.32, sweepAngle);
      ctx.closePath();
      ctx.fill();
      const needleEnd = V.polar(cx, cy, base * 0.47, sweepAngle);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(needleEnd[0], needleEnd[1]);
      ctx.strokeStyle = s.palette.glow;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.75;
      ctx.stroke();

      // Centre target.
      const pulseR = base * (0.02 + s.pulse * 0.035 + s.bass * 0.015);
      ctx.globalAlpha = 1;
      ctx.fillStyle = s.palette.c1;
      ctx.shadowColor = s.palette.c1;
      ctx.shadowBlur = 28;
      ctx.beginPath();
      ctx.arc(cx, cy, pulseR, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = s.palette.c2;
      ctx.globalAlpha = 0.66;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - base * 0.055, cy);
      ctx.lineTo(cx + base * 0.055, cy);
      ctx.moveTo(cx, cy - base * 0.055);
      ctx.lineTo(cx, cy + base * 0.055);
      ctx.stroke();

      // Inner scope petals / rotating gear.
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-s.time * 0.16);
      for (let ring = 0; ring < 3; ring++) {
        const radius = base * (0.085 + ring * 0.032);
        const segments = 12 + ring * 6;
        ctx.beginPath();
        segmentRingPath(ctx, 0, 0, radius, segments, 0.5 - ring * 0.06, ring * 0.4);
        ctx.globalAlpha = 0.22 + s.pulse * 0.12;
        ctx.strokeStyle = s.palette.colors[(ring + 2) % s.palette.colors.length];
        ctx.lineWidth = 1.3 - ring * 0.25;
        ctx.stroke();
      }
      ctx.restore();

      // Bearing ring labels.
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = s.palette.c1;
      ctx.font = "700 " + Math.max(7, Math.round(base * 0.011)) + "px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const labels = ["N", "E", "S", "W"];
      for (let i = 0; i < 4; i++) {
        const p = V.polar(cx, cy, bezel + base * 0.038, (i / 4) * TAU - Math.PI / 2);
        ctx.fillText(labels[i], p[0], p[1]);
      }
      ctx.restore();

      // HUD-like angle readout.
      ctx.save();
      ctx.font = "600 " + Math.max(8, Math.round(base * 0.012)) + "px Consolas, monospace";
      ctx.fillStyle = V.hsla(s.palette.h1, 100, 78, 0.45);
      ctx.textAlign = "center";
      ctx.fillText(
        "RANGE / " + String(Math.round(70 + s.mid * 130)).padStart(3, "0") +
          "   ·   BEARING " + String(Math.round(((sweepAngle * 180) / Math.PI + 450) % 360)).padStart(3, "0") + "°",
        cx,
        cy + maxR * 0.7
      );
      ctx.fillStyle = V.hsla(s.palette.h3, 100, 80, 0.34);
      ctx.font = "600 " + Math.max(7, Math.round(base * 0.009)) + "px Consolas, monospace";
      ctx.fillText("MULTI-BAND CONTACT SCAN  /  360°", cx, cy + maxR * 0.74);
      ctx.restore();
    }
  };

  /* ============================================================
     03 — MIRROR EQ / PHOSPHOR BARS
     ============================================================ */
  const MirrorEq = {
    id: 3,
    name: "Ecualizador Espejo",
    local: { bars: null, history: [], peaks: null },
    enter: function () {
      this.local.bars = null;
      this.local.history = [];
      this.local.peaks = null;
    },
    draw: function (ctx, s) {
      const w = s.w;
      const h = s.h;
      const q = s.quality == null ? 1 : s.quality;
      const count = q < 0.65 ? 48 : 72;
      const bars = spectrumBars(s, count);
      if (!this.local.bars || this.local.bars.length !== count) {
        this.local.bars = new Float32Array(count);
        this.local.peaks = new Float32Array(count);
        this.local.history = [];
      }
      const local = this.local;
      if (!local.peaks || local.peaks.length !== count) local.peaks = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        local.bars[i] += (bars[i] - local.bars[i]) * 0.44;
        local.peaks[i] = Math.max(local.bars[i], (local.peaks[i] || 0) - 0.006);
      }
      local.history.unshift(new Float32Array(local.bars));
      const historyLimit = q < 0.65 ? 3 : 5;
      if (local.history.length > historyLimit) local.history.pop();

      const top = gradientBackdrop(ctx, s, s.palette.bgDeep, s.palette.bg);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      glowSpot(ctx, w * 0.24, h * 0.46, Math.min(w, h) * 0.36, s.palette.c4, 0.12);
      glowSpot(ctx, w * 0.77, h * 0.54, Math.min(w, h) * 0.33, s.palette.c6, 0.1);
      ctx.globalAlpha = 0.12;
      ctx.strokeStyle = s.palette.c8;
      ctx.lineWidth = 0.7;
      for (let i = 0; i < 5; i++) {
        const y = h * (0.14 + i * 0.18);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const margin = w * 0.055;
      const usable = w - margin * 2;
      const step = usable / count;
      const barW = Math.max(1, step * 0.62);
      const mid = h * 0.5;
      const maxBar = h * 0.34;

      // Phosphor ghost history.
      for (let ghost = local.history.length - 1; ghost >= 1; ghost--) {
        const hist = local.history[ghost];
        const ghostAlpha = 0.09 / ghost;
        for (let i = 0; i < count; i++) {
          const value = hist[i];
          const x = margin + i * step + (step - barW) * 0.5;
          const bh = Math.max(1, value * maxBar);
          ctx.fillStyle = s.palette.colors[(i + ghost * 3) % s.palette.colors.length];
          ctx.globalAlpha = ghostAlpha;
          ctx.fillRect(x, mid - bh, barW, bh);
          ctx.fillRect(x, mid, barW, bh);
        }
      }

      for (let i = 0; i < count; i++) {
        const value = local.bars[i];
        const peak = local.peaks[i];
        const x = margin + i * step + (step - barW) * 0.5;
        const barH = Math.max(1, value * maxBar * (1 + s.pulse * 0.06));
        const colorA = s.palette.colors[i % s.palette.colors.length];
        const colorB = s.palette.colors[(i + 3) % s.palette.colors.length];
        if (q < 0.65) {
          ctx.fillStyle = colorA;
        } else {
          const gradient = ctx.createLinearGradient(0, mid - barH, 0, mid + barH);
          gradient.addColorStop(0, s.palette.white);
          gradient.addColorStop(0.18, colorA);
          gradient.addColorStop(0.48, colorB);
          gradient.addColorStop(0.52, colorA);
          gradient.addColorStop(0.82, colorB);
          gradient.addColorStop(1, s.palette.white);
          ctx.fillStyle = gradient;
        }
        ctx.globalAlpha = 0.86;
        ctx.shadowColor = colorA;
        ctx.shadowBlur = 0;
        ctx.fillRect(x, mid - barH, barW, barH);
        ctx.fillRect(x, mid, barW, barH);

        // White hot tip and coloured peak-hold cap.
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = s.palette.white;
        ctx.fillRect(x, mid - barH, barW, Math.min(2, barH));
        ctx.fillRect(x, mid, barW, Math.min(2, barH));
        const peakH = Math.max(1, peak * maxBar * 1.04);
        if (peakH > barH + 1) {
          ctx.globalAlpha = 0.72;
          ctx.fillStyle = colorB;
          ctx.fillRect(x, mid - peakH, barW, 1.4);
          ctx.fillRect(x, mid + peakH, barW, 1.4);
        }
      }

      // LED crown above and below the mirrored spectrum.
      const ledW = Math.max(1, step * 0.22);
      for (let i = 0; i < count; i += 2) {
        const x = margin + i * step + step * 0.5;
        const active = local.bars[i] > 0.32;
        ctx.globalAlpha = active ? 0.5 : 0.14;
        ctx.fillStyle = active ? s.palette.colors[i % s.palette.colors.length] : s.palette.c4;
        ctx.fillRect(x - ledW / 2, mid - maxBar - h * 0.025, ledW, active ? 3 : 1.5);
        ctx.fillRect(x - ledW / 2, mid + maxBar + h * 0.022, ledW, active ? 3 : 1.5);
      }

      // Horizontal centre rail.
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = s.palette.c1;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(margin * 0.35, mid + 0.5);
      ctx.lineTo(w - margin * 0.35, mid + 0.5);
      ctx.stroke();
      ctx.globalAlpha = 0.2;
      for (let line = 1; line <= 4; line++) {
        ctx.beginPath();
        ctx.moveTo(0, mid - maxBar * (line / 4));
        ctx.lineTo(w, mid - maxBar * (line / 4));
        ctx.moveTo(0, mid + maxBar * (line / 4));
        ctx.lineTo(w, mid + maxBar * (line / 4));
        ctx.stroke();
      }

      // Tiny scan heads.
      const scanX = margin + V.mod(s.time * 0.23 + s.bass * 0.1, 1) * usable;
      ctx.globalAlpha = 0.45 + s.pulse * 0.3;
      ctx.strokeStyle = s.palette.c5;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(scanX, h * 0.08);
      ctx.lineTo(scanX, h * 0.92);
      ctx.stroke();

      // Side VU columns complete the mirror-console look.
      const vuBars = q < 0.65 ? 10 : 16;
      for (let side = 0; side < 2; side++) {
        const x = side === 0 ? margin * 0.34 : w - margin * 0.34 - 5;
        const energy = side === 0 ? s.energy : s.brightness;
        for (let i = 0; i < vuBars; i++) {
          const active = i / vuBars < energy;
          ctx.globalAlpha = active ? 0.52 : 0.08;
          ctx.fillStyle = s.palette.colors[(i + side * 3) % s.palette.colors.length];
          ctx.fillRect(x, h * 0.32 + i * (h * 0.36 / vuBars), 5, h * 0.36 / vuBars - 2);
        }
      }
      ctx.restore();

      // Decorative data readout.
      ctx.save();
      ctx.font = "600 " + Math.max(8, Math.round(h * 0.012)) + "px Consolas, monospace";
      ctx.fillStyle = V.hsla(s.palette.h1, 100, 74, 0.45);
      ctx.textAlign = "left";
      ctx.fillText("FFT / MIRROR SPECTRUM", margin, h * 0.92);
      ctx.textAlign = "right";
      ctx.fillText(
        "PEAK " + String(Math.round(Math.max.apply(null, Array.from(local.bars)) * 100)).padStart(3, "0") + "%",
        w - margin,
        h * 0.92
      );
      ctx.restore();
      void top;
    }
  };

  function gradientBackdrop(ctx, s, top, bottom) {
    background(ctx, s.w, s.h, top, bottom);
    const glow = ctx.createRadialGradient(
      s.cx,
      s.cy,
      0,
      s.cx,
      s.cy,
      Math.max(s.w, s.h) * 0.6
    );
    glow.addColorStop(0, V.hsla(s.palette.h1, 100, 50, 0.09 + s.bass * 0.07));
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, s.w, s.h);
    return glow;
  }

  /* ============================================================
     04 — KALEIDOSCOPE
     ============================================================ */
  const Kaleidoscope = {
    id: 4,
    name: "Caleidoscopio Geométrico",
    draw: function (ctx, s) {
      const w = s.w;
      const h = s.h;
      const cx = s.cx;
      const cy = s.cy;
      const base = Math.min(w, h);
      const q = s.quality == null ? 1 : s.quality;
      const beatInt = Math.floor(s.beatInt);
      const jewelSides = [3, 4, 6, 8][V.mod(Math.abs(beatInt), 4)];

      radialBackdrop(
        ctx,
        s,
        V.hsla(s.palette.h4, 100, 48, 0.1 + s.bass * 0.06),
        V.hsl(s.palette.h + 250, 68, 2.2),
        1
      );
      glowSpot(ctx, cx, cy, base * 0.55, s.palette.c4, 0.08 + s.bass * 0.06);
      glowSpot(ctx, cx - base * 0.22, cy + base * 0.14, base * 0.32, s.palette.c6, 0.05);

      // Star dust behind the mandala.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < (q < 0.65 ? 22 : 38); i++) {
        ctx.globalAlpha = 0.08 + V.hash(i, 3) * 0.34;
        ctx.fillStyle = s.palette.colors[i % s.palette.colors.length];
        ctx.fillRect(V.hash(i, 1) * w, V.hash(i, 8) * h, 1.2, 1.2);
      }
      ctx.restore();

      ctx.save();
      ctx.translate(cx, cy);

      // Layered perimeter rings.
      for (let ring = 0; ring < 3; ring++) {
        const radius = base * (0.405 + ring * 0.035) * (1 + s.pulse * 0.006);
        ctx.beginPath();
        segmentRingPath(
          ctx,
          0,
          0,
          radius,
          40 + ring * 14,
          0.5 + ring * 0.04,
          s.time * (ring % 2 === 0 ? 0.022 : -0.018) + ring * 0.3
        );
        ctx.strokeStyle = s.palette.colors[(ring + 2) % s.palette.colors.length];
        ctx.globalAlpha = 0.22 - ring * 0.04;
        ctx.lineWidth = 1.1 - ring * 0.2;
        ctx.stroke();
      }

      // Faint radial spokes anchor the geometry.
      for (let ray = 0; ray < 24; ray++) {
        const angle = (ray / 24) * TAU + s.time * 0.012;
        const p1 = V.polar(0, 0, base * 0.14, angle);
        const p2 = V.polar(0, 0, base * 0.47, angle);
        ctx.globalAlpha = 0.045 + s.mid * 0.025;
        ctx.strokeStyle = s.palette.colors[ray % s.palette.colors.length];
        ctx.lineWidth = ray % 6 === 0 ? 0.8 : 0.45;
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.stroke();
      }

      // Main mirrored petals.
      const petalRings = q < 0.65 ? 3 : 4;
      const petals = 12;
      const half = (TAU / petals) * 0.38;
      for (let ring = 0; ring < petalRings; ring++) {
        const radius = base * (0.205 + ring * 0.071) * (1 + s.bass * 0.028 + s.pulse * 0.008);
        const inner = radius * 0.52;
        const ringRot =
          s.time * (ring % 2 === 0 ? 0.044 : -0.032) +
          ring * 0.135 +
          s.pulse * 0.015;
        for (let petal = 0; petal < petals; petal++) {
          const color = s.palette.colors[V.mod(ring * 3 + petal + beatInt, s.palette.colors.length)];
          const accent = s.palette.colors[V.mod(ring * 3 + petal + 5 + beatInt, s.palette.colors.length)];
          ctx.save();
          ctx.rotate(ringRot + (petal / petals) * TAU);
          ctx.beginPath();
          ctx.moveTo(Math.cos(-half) * inner, Math.sin(-half) * inner);
          ctx.lineTo(radius, 0);
          ctx.lineTo(Math.cos(half) * inner, Math.sin(half) * inner);
          ctx.lineTo(radius * 0.22, 0);
          ctx.closePath();
          ctx.fillStyle = color;
          ctx.globalAlpha = 0.075 + s.bass * 0.035 + ring * 0.01;
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.42 + ring * 0.055;
          ctx.lineWidth = ring === 0 ? 1.25 : 0.8;
          ctx.stroke();

          // Inner mirrored leaf.
          ctx.beginPath();
          ctx.moveTo(Math.cos(-half * 1.22) * inner * 0.62, Math.sin(-half * 1.22) * inner * 0.62);
          ctx.lineTo(radius * 0.6, 0);
          ctx.lineTo(Math.cos(half * 1.22) * inner * 0.62, Math.sin(half * 1.22) * inner * 0.62);
          ctx.closePath();
          ctx.fillStyle = accent;
          ctx.globalAlpha = 0.12;
          ctx.fill();
          ctx.strokeStyle = accent;
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = 0.55;
          ctx.stroke();

          ctx.globalAlpha = 0.6 + s.pulse * 0.16;
          ctx.fillStyle = s.palette.c7;
          ctx.beginPath();
          ctx.arc(radius, 0, 1.1 + ring * 0.25, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
      }

      // Star-frame overlay and orbit gems.
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < (q < 0.65 ? 2 : 3); i++) {
        ctx.beginPath();
        starPath(
          ctx,
          0,
          0,
          base * (0.31 + i * 0.055),
          base * (0.11 + i * 0.022),
          12,
          -s.time * (0.018 + i * 0.006) + i * 0.26
        );
        ctx.strokeStyle = s.palette.colors[(i + 4) % s.palette.colors.length];
        ctx.globalAlpha = 0.16 + i * 0.02;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      const orbitCount = q < 0.65 ? 12 : 24;
      for (let i = 0; i < orbitCount; i++) {
        const angle = (i / orbitCount) * TAU + s.time * (i % 2 === 0 ? 0.035 : -0.025);
        const radius = base * (0.245 + (i % 4) * 0.044) * (1 + s.bass * 0.03);
        const p = V.polar(0, 0, radius, angle);
        const size = base * (0.007 + (i % 3) * 0.0035);
        ctx.save();
        ctx.translate(p[0], p[1]);
        ctx.rotate(angle + s.time * 0.25);
        ctx.beginPath();
        starPath(ctx, 0, 0, size * 1.8, size * 0.52, 4, 0);
        ctx.fillStyle = s.palette.colors[i % s.palette.colors.length];
        ctx.globalAlpha = 0.52 + s.pulse * 0.15;
        ctx.fill();
        ctx.restore();
      }

      // Dark jewel socket keeps the center crisp instead of blown out.
      ctx.globalCompositeOperation = "source-over";
      const socket = ctx.createRadialGradient(0, 0, 0, 0, 0, base * 0.16);
      socket.addColorStop(0, V.hsla(s.palette.h + 240, 70, 2, 0.9));
      socket.addColorStop(0.62, V.hsla(s.palette.h + 240, 70, 2, 0.66));
      socket.addColorStop(1, "transparent");
      ctx.fillStyle = socket;
      ctx.beginPath();
      ctx.arc(0, 0, base * 0.16, 0, TAU);
      ctx.fill();

      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.45 + s.pulse * 0.16;
      ctx.strokeStyle = s.palette.c2;
      ctx.lineWidth = 1;
      ctx.beginPath();
      segmentRingPath(ctx, 0, 0, base * 0.135, 18, 0.58, s.time * 0.1);
      ctx.stroke();
      ctx.beginPath();
      starPath(ctx, 0, 0, base * 0.125, base * 0.048, 12, -s.time * 0.2);
      ctx.strokeStyle = s.palette.c7;
      ctx.globalAlpha = 0.3;
      ctx.stroke();

      glowSpot(ctx, 0, 0, base * 0.075, s.palette.c4, 0.24 + s.bass * 0.14);
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      polygonPath(ctx, 0, 0, base * (0.038 + s.pulse * 0.012), jewelSides, s.time * 0.18, 0.06, s.time);
      ctx.fillStyle = s.palette.c7;
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, base * 0.012, 0, TAU);
      ctx.fillStyle = s.palette.white;
      ctx.fill();

      // Floating mirror shards.
      for (let i = 0; i < (q < 0.65 ? 8 : 14); i++) {
        const phase = V.fract(s.beat * 0.18 + i / 14);
        const angle = (i / 14) * TAU + s.beat * 0.06;
        const dist = base * (0.18 + phase * 0.38);
        const size = base * 0.017 * (1 - phase);
        const p = V.polar(0, 0, dist, angle);
        ctx.beginPath();
        ctx.moveTo(p[0], p[1] - size);
        ctx.lineTo(p[0] + size * 0.9, p[1] + size * 0.7);
        ctx.lineTo(p[0] - size * 0.7, p[1] + size);
        ctx.closePath();
        ctx.fillStyle = s.palette.colors[i % s.palette.colors.length];
        ctx.globalAlpha = (1 - phase) * 0.58;
        ctx.fill();
      }
      ctx.restore();
    }
  };

  /* ============================================================
     05 — HYPERSPACE STARFIELD
     ============================================================ */
  const Starfield = {
    id: 5,
    name: "Starfield Hiperspacial",
    local: { stars: [] },
    enter: function () {
      this.local.stars = [];
      for (let i = 0; i < 260; i++) {
        this.local.stars.push({
          x: V.rand(-1, 1),
          y: V.rand(-1, 1),
          z: V.rand(0.06, 1.35),
          color: Math.random()
        });
      }
    },
    draw: function (ctx, s) {
      const w = s.w;
      const h = s.h;
      const cx = s.cx;
      const cy = s.cy;
      const base = Math.min(w, h);
      const q = s.quality == null ? 1 : s.quality;
      if (!this.local.stars.length) this.enter();

      radialBackdrop(
        ctx,
        s,
        V.hsla(s.palette.h4, 100, 48, 0.08 + s.bass * 0.08),
        s.palette.bgDeep,
        1
      );

      glowSpot(ctx, cx - w * 0.22, cy + h * 0.1, base * 0.62, s.palette.c4, 0.08 + s.mid * 0.04);
      glowSpot(ctx, cx + w * 0.26, cy - h * 0.16, base * 0.5, s.palette.c6, 0.07);

      // A distant galaxy ring and warp spokes give the field a stronger composition.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(cx, cy);
      ctx.rotate(-0.35 + s.time * 0.015);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 0, base * (0.34 + i * 0.07), base * (0.105 + i * 0.022), 0, 0.2, TAU - 0.33);
        ctx.strokeStyle = s.palette.colors[(i + 1) % s.palette.colors.length];
        ctx.globalAlpha = 0.08 + i * 0.012;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * TAU;
        const inner = base * 0.12;
        const outer = base * (0.28 + (i % 3) * 0.06);
        const p1 = V.polar(0, 0, inner, angle);
        const p2 = V.polar(0, 0, outer, angle);
        ctx.globalAlpha = 0.055 + s.high * 0.05;
        ctx.strokeStyle = s.palette.colors[i % s.palette.colors.length];
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.stroke();
      }
      ctx.restore();

      // Intermittent shooting stars.
      for (let i = 0; i < 3; i++) {
        const cycle = V.fract(s.time * (0.045 + i * 0.013) + i * 0.31);
        if (cycle > 0.22) continue;
        const travel = cycle / 0.22;
        const startX = w * (0.12 + i * 0.34);
        const startY = h * (0.08 + (i % 2) * 0.1);
        const x = startX + travel * w * 0.2;
        const y = startY + travel * h * 0.16;
        const length = base * 0.1 * (1 - Math.abs(travel - 0.5) * 1.3);
        ctx.strokeStyle = i % 2 ? s.palette.c7 : s.palette.c2;
        ctx.globalAlpha = Math.sin(travel * Math.PI) * 0.55;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - length * 1.8, y - length);
        ctx.stroke();
      }

      const speed = (0.16 + s.bpm / 170 + s.bass * 0.9 + s.pulse * 0.4) * (s.reactive == null ? 1 : s.reactive);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const stride = q < 0.6 ? 2 : 1;
      for (let i = 0; i < this.local.stars.length; i += stride) {
        const star = this.local.stars[i];
        star.z -= s.dt * speed;
        if (star.z < 0.035) {
          star.x = V.rand(-1, 1);
          star.y = V.rand(-1, 1);
          star.z = 1.2 + Math.random() * 0.8;
        }
        const perspective = 0.72 / star.z;
        const x = cx + star.x * base * perspective;
        const y = cy + star.y * base * perspective;
        if (x < -w * 0.4 || x > w * 1.4 || y < -h * 0.4 || y > h * 1.4) {
          star.z = 1.2;
          continue;
        }
        const previousZ = Math.min(2.2, star.z + 0.035 + speed * 0.04);
        const p2 = 0.72 / previousZ;
        const px = cx + star.x * base * p2;
        const py = cy + star.y * base * p2;
        const near = V.clamp(1 - star.z / 1.4, 0, 1);
        const color =
          star.color > 0.86
            ? s.palette.c2
            : star.color > 0.72
              ? s.palette.c1
              : star.color > 0.58
                ? s.palette.c4
                : star.color > 0.44
                  ? s.palette.c6
                  : star.color > 0.3
                    ? s.palette.c7
                    : s.palette.white;
        ctx.strokeStyle = color;
        ctx.lineWidth = 0.55 + near * 2.2;
        ctx.globalAlpha = 0.12 + near * 0.82;
        ctx.shadowColor = color;
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.stroke();
      }

      // A soft warp core so the centre never reads as empty.
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, base * 0.25);
      core.addColorStop(0, V.hsla(s.palette.h1, 100, 94, 0.12 + s.bass * 0.2));
      core.addColorStop(0.22, V.hsla(s.palette.h4, 100, 64, 0.08));
      core.addColorStop(1, "transparent");
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, base * 0.25, 0, TAU);
      ctx.fill();

      // Warp gate rings.
      for (let r = 0; r < 5; r++) {
        const rr = base * (0.11 + V.mod(s.time * 0.13 + r * 0.2, 0.55)) * (1 + s.bass * 0.08);
        ctx.beginPath();
        segmentRingPath(ctx, cx, cy, rr, 18 + r * 4, 0.42, s.time * (r % 2 ? 0.07 : -0.05) + r);
        ctx.strokeStyle = s.palette.colors[r % s.palette.colors.length];
        ctx.globalAlpha = 0.22 + s.pulse * 0.22;
        ctx.lineWidth = 1 + (r % 2) * 0.6;
        ctx.stroke();
      }
      for (let i = 0; i < 6; i++) {
        const angle = s.time * 0.3 + (i / 6) * TAU;
        const p = V.polar(cx, cy, base * 0.035, angle);
        ctx.fillStyle = s.palette.colors[i % s.palette.colors.length];
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(p[0], p[1], 1.5 + s.pulse * 1.5, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  };

  /* ============================================================
     06 — SCANLINES & GLITCH STROBE
     ============================================================ */
  const GlitchScanlines = {
    id: 6,
    name: "Scanlines & Glitch",
    local: { frame: 0, bands: [] },
    enter: function () {
      this.local.frame = 0;
      this.local.bands = [];
      for (let i = 0; i < 22; i++) {
        this.local.bands.push({
          x: Math.random(),
          y: Math.random(),
          height: V.rand(0.008, 0.08),
          offset: V.rand(-0.25, 0.25),
          speed: V.rand(0.02, 0.12)
        });
      }
    },
    draw: function (ctx, s) {
      const w = s.w;
      const h = s.h;
      const cx = s.cx;
      const cy = s.cy;
      const base = Math.min(w, h);
      const local = this.local;
      const q = s.quality == null ? 1 : s.quality;
      local.frame++;
      if (!local.bands.length) this.enter();

      background(ctx, w, h, s.palette.bgDeep, s.palette.bg);
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, base * 0.7);
      glow.addColorStop(0, V.hsla(s.palette.h2, 100, 50, 0.1 + s.bass * 0.07));
      glow.addColorStop(1, "transparent");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      const strobe = Math.max(s.pulse * (s.reactive == null ? 1 : s.reactive), s.bass * 0.3);
      const frameStep = Math.floor(s.time * 18);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // Tall chromatic columns behind the VHS tear.
      for (let col = 0; col < 5; col++) {
        const columnW = w * (0.035 + col * 0.006);
        const columnX = V.mod(col * 0.23 + s.time * 0.018, 1.1) * w - columnW * 0.5;
        ctx.globalAlpha = 0.05 + strobe * 0.05 + (col % 2) * 0.02;
        ctx.fillStyle = s.palette.colors[(col + 2) % s.palette.colors.length];
        ctx.fillRect(columnX, h * 0.08, columnW, h * 0.84);
        ctx.globalAlpha = 0.11;
        ctx.fillStyle = s.palette.white;
        ctx.fillRect(columnX + columnW * 0.35, 0, 1, h);
      }

      // Displaced horizontal VHS bands.
      const bandCount = q < 0.65 ? 12 : 22;
      for (let i = 0; i < bandCount; i++) {
        const band = local.bands[i];
        const y = V.mod(band.y + s.time * band.speed, 1.2) * h - band.height * h * 0.5;
        const jitter = Math.sin(frameStep * 0.8 + i * 4.1) * (0.6 + strobe * 4) * (0.4 + s.high);
        const x = band.x * w + jitter;
        const bw = w * (0.28 + s.mid * 0.3);
        const color = s.palette.colors[(i + 1) % s.palette.colors.length];
        ctx.globalAlpha = 0.09 + s.pulse * 0.11;
        ctx.fillStyle = color;
        ctx.fillRect(x - bw * 0.5, y, bw, h * band.height);
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = i % 2 ? "#ffffff" : color;
        ctx.fillRect(x - bw * 0.44, y + h * band.height * 0.15, bw * 0.6, 1 + s.pulse * 2);
      }

      // RGB slices.
      for (let i = 0; i < 10; i++) {
        const yy = V.hash(i + 3, Math.floor(s.time * 2)) * h;
        const offset = (0.5 - V.hash(i, Math.floor(s.time * 12))) * w * (0.1 + s.bass * 0.16);
        ctx.globalAlpha = 0.2 + strobe * 0.32;
        ctx.fillStyle = s.palette.colors[(i + 3) % s.palette.colors.length];
        ctx.fillRect(offset, yy, w, 1 + Math.floor(V.hash(i, 2) * 3));
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = s.palette.white;
        ctx.fillRect(-offset * 0.7, yy + 2, w * 0.72, 1);
      }

      // Big fragmented stencil logo with chromatic channels.
      const fontSize = Math.min(w * 0.17, h * 0.28);
      ctx.font = "900 " + Math.round(fontSize) + "px Arial Black, Impact, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const textY = cy + Math.sin(s.time * 0.7) * base * 0.02;
      const split = base * (0.008 + s.bass * 0.012);
      ctx.globalAlpha = 0.15 + strobe * 0.12;
      ctx.fillStyle = s.palette.c3;
      ctx.fillText("VISUALEX", cx - split, textY - split * 0.35);
      ctx.fillStyle = s.palette.c6;
      ctx.fillText("VISUALEX", cx + split, textY + split * 0.35);
      ctx.globalAlpha = 0.09 + strobe * 0.06;
      ctx.fillStyle = s.palette.white;
      ctx.fillText("VISUALEX", cx, textY);

      ctx.font = "700 " + Math.round(fontSize * 0.22) + "px Consolas, monospace";
      ctx.globalAlpha = 0.16 + strobe * 0.1;
      ctx.fillStyle = s.palette.c7;
      ctx.fillText("P L A Y E R   /   S Y N C   L O S T", cx + split * 0.4, textY + fontSize * 0.56);

      // Frame and corner registration marks.
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = s.palette.c2;
      ctx.lineWidth = 1;
      ctx.strokeRect(w * 0.035, h * 0.075, w * 0.93, h * 0.85);
      ctx.globalAlpha = 0.3;
      ctx.strokeStyle = s.palette.c7;
      for (let i = 0; i < 4; i++) {
        const x = i % 2 ? w * 0.95 : w * 0.05;
        const y = i < 2 ? h * 0.09 : h * 0.91;
        const dx = i % 2 ? -1 : 1;
        const dy = i < 2 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + dx * base * 0.035, y);
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + dy * base * 0.035);
        ctx.stroke();
      }

      // Digital noise and tracking artifacts.
      const noiseCount = q < 0.65 ? 24 : 46;
      for (let i = 0; i < noiseCount; i++) {
        const nx = V.hash(i + frameStep * 3, 11) * w;
        const ny = V.hash(i + frameStep * 7, 19) * h;
        const nw = 1 + V.hash(i, frameStep) * 13;
        ctx.globalAlpha = 0.06 + V.hash(i, 4) * 0.24;
        ctx.fillStyle = s.palette.colors[i % s.palette.colors.length];
        ctx.fillRect(nx, ny, nw, i % 5 === 0 ? 2 : 1);
      }

      // Scanline curtain.
      ctx.globalAlpha = 0.12 + s.pulse * 0.08;
      ctx.strokeStyle = s.palette.c3;
      ctx.lineWidth = 1;
      const scanY = V.mod(s.time * 0.31, 1) * h;
      ctx.beginPath();
      ctx.moveTo(0, scanY);
      ctx.lineTo(w, scanY);
      ctx.stroke();

      // Glitch blocks.
      const blockCount = q < 0.65 ? 2 : 4;
      for (let i = 0; i < blockCount; i++) {
        if (V.hash(i + 21, frameStep) < 0.72) continue;
        const bw = w * V.rand(0.05, 0.18);
        const bh = h * V.rand(0.008, 0.035);
        const x = V.rand(-bw * 0.2, w - bw * 0.8);
        const y = V.rand(0, h);
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = i % 2 ? s.palette.white : s.palette.c5;
        ctx.fillRect(x, y, bw, bh);
      }
      ctx.restore();

      // Tracking telemetry overlays.
      ctx.save();
      const readout = Math.max(7, Math.round(base * 0.01));
      ctx.font = "600 " + readout + "px Consolas, monospace";
      ctx.fillStyle = V.hsla(s.palette.h1, 100, 78, 0.46);
      ctx.textAlign = "left";
      ctx.fillText("CH 03  /  TRACKING", w * 0.055, h * 0.115);
      ctx.textAlign = "right";
      ctx.fillText("FRAME " + String(frameStep).padStart(5, "0") + "  /  AUTO", w - w * 0.055, h * 0.115);
      ctx.fillStyle = V.hsla(s.palette.h4, 100, 76, 0.34);
      ctx.textAlign = "center";
      ctx.fillText("NO SIGNAL CLEANUP  //  VISUALEX PLAYER", cx, h * 0.9);
      ctx.restore();

      // Fine scanlines & horizontal tear.
      V.drawScanlines(ctx, w, h, 0.28, Math.floor(s.time * 40));
      ctx.save();
      ctx.globalAlpha = 0.2 + strobe * 0.2;
      ctx.fillStyle = s.palette.c1;
      ctx.fillRect(0, h * V.mod(s.time * 0.11 + 0.3, 1), w, 1);
      ctx.restore();
    }
  };

  /* ============================================================
     07 — WIREFRAME SPHERE
     ============================================================ */
  const WireSphere = {
    id: 7,
    name: "Esfera Wireframe",
    draw: function (ctx, s) {
      const w = s.w;
      const h = s.h;
      const cx = s.cx;
      const cy = s.cy;
      const base = Math.min(w, h);
      radialBackdrop(
        ctx,
        s,
        V.hsla(s.palette.h3, 100, 50, 0.11 + s.bass * 0.08),
        s.palette.bgDeep,
        1
      );

      glowSpot(ctx, cx - base * 0.16, cy + base * 0.12, base * 0.46, s.palette.c4, 0.1);
      glowSpot(ctx, cx + base * 0.2, cy - base * 0.14, base * 0.4, s.palette.c6, 0.08);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(cx, cy);
      ctx.rotate(s.time * 0.04);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 0, base * (0.34 + i * 0.055), base * (0.08 + i * 0.02), 0.3 * i, 0, TAU);
        ctx.strokeStyle = s.palette.colors[(i + 1) % s.palette.colors.length];
        ctx.globalAlpha = 0.09;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.restore();

      const radius = base * (0.285 + s.pulse * 0.02 + s.bass * 0.025);
      const q = s.quality == null ? 1 : s.quality;
      const rotY = s.time * (0.28 + s.bpm / 1000) + s.beat * 0.06;
      const rotX = -0.32 + Math.sin(s.time * 0.31) * 0.18;
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const lats = q < 0.65 ? 8 : 12;
      const lons = q < 0.65 ? 16 : 24;
      const points = [];

      for (let lat = 0; lat <= lats; lat++) {
        const phi = (lat / lats) * Math.PI - Math.PI / 2;
        const ring = [];
        for (let lon = 0; lon <= lons; lon++) {
          const theta = (lon / lons) * TAU;
          const px = Math.cos(phi) * Math.cos(theta);
          const py = Math.sin(phi);
          const pz = Math.cos(phi) * Math.sin(theta);
          let x1 = px * cosY - pz * sinY;
          let z1 = px * sinY + pz * cosY;
          let y1 = py * cosX - z1 * sinX;
          const z2 = py * sinX + z1 * cosX;
          const perspective = 1.8 / (1.8 - z2 * 0.42);
          ring.push({
            x: cx + x1 * radius * perspective,
            y: cy + y1 * radius * perspective,
            z: z2
          });
        }
        points.push(ring);
      }

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineWidth = 0.72;
      for (let lat = 0; lat < points.length; lat++) {
        for (let lon = 0; lon < points[lat].length - 1; lon++) {
          const a = points[lat][lon];
          const b = points[lat][lon + 1];
          const depth = (a.z + b.z) * 0.5;
          const alpha = 0.13 + ((depth + 1) / 2) * 0.42;
          ctx.strokeStyle = s.palette.colors[V.mod(lat + Math.floor(s.beatInt), s.palette.colors.length)];
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      const meridianStep = q < 0.65 ? 3 : 2;
      for (let lon = 0; lon < lons; lon += meridianStep) {
        for (let lat = 0; lat < points.length - 1; lat++) {
          const a = points[lat][lon];
          const b = points[lat + 1][lon];
          const depth = (a.z + b.z) * 0.5;
          ctx.strokeStyle = s.palette.colors[V.mod(lon + 3 + Math.floor(s.beatInt), s.palette.colors.length)];
          ctx.globalAlpha = 0.1 + ((depth + 1) / 2) * 0.32;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      // Luminous vertices and a few radial spokes reinforce the 3D read.
      const vertexStep = q < 0.65 ? 4 : 2;
      for (let lat = 1; lat < points.length - 1; lat += 2) {
        for (let lon = 0; lon < lons; lon += vertexStep) {
          const p = points[lat][lon];
          const depth = (p.z + 1) / 2;
          ctx.globalAlpha = 0.16 + depth * 0.55;
          ctx.fillStyle = s.palette.colors[(lat + lon) % s.palette.colors.length];
          ctx.beginPath();
          ctx.arc(p.x, p.y, 0.7 + depth * 1.5, 0, TAU);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 0.1 + s.mid * 0.1;
      ctx.strokeStyle = s.palette.c7;
      ctx.lineWidth = 0.6;
      for (let i = 0; i < 8; i++) {
        const p = points[2 + (i % (points.length - 4))][Math.floor((i / 8) * lons)];
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      // Equator highlight + parallel rings.
      ctx.lineWidth = 1.1;
      for (let eq = 0; eq < 3; eq++) {
        const ringIndex = Math.floor(points.length / 2) + (eq - 1) * 2;
        if (ringIndex < 0 || ringIndex >= points.length) continue;
        const ring = points[ringIndex];
        ctx.beginPath();
        for (let i = 1; i < ring.length; i++) {
          ctx.moveTo(ring[i - 1].x, ring[i - 1].y);
          ctx.lineTo(ring[i].x, ring[i].y);
        }
        ctx.globalAlpha = eq === 1 ? 0.78 : 0.26;
        ctx.strokeStyle = s.palette.colors[(eq + 1) % s.palette.colors.length];
        ctx.lineWidth = eq === 1 ? 1.35 : 0.7;
        ctx.stroke();
      }

      // Axis skeleton.
      ctx.globalAlpha = 0.17;
      ctx.strokeStyle = s.palette.c8;
      ctx.setLineDash([3, 8]);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(cx - radius * 1.3, cy);
      ctx.lineTo(cx + radius * 1.3, cy);
      ctx.moveTo(cx, cy - radius * 1.3);
      ctx.lineTo(cx, cy + radius * 1.3);
      ctx.stroke();
      ctx.setLineDash([]);

      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 0.68);
      core.addColorStop(0, V.hsla(s.palette.h1, 100, 80, 0.14 + s.bass * 0.24));
      core.addColorStop(0.25, V.hsla(s.palette.h5, 100, 60, 0.07));
      core.addColorStop(1, "transparent");
      ctx.shadowBlur = 0;
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.68, 0, TAU);
      ctx.fill();

      // Orbital satellites.
      for (let i = 0; i < 4; i++) {
        const angle = s.time * (0.18 + i * 0.06) + (i * TAU) / 4;
        const orbitR = radius * (1.2 + i * 0.12);
        ctx.globalAlpha = 0.16 + s.mid * 0.22;
        ctx.strokeStyle = s.palette.colors[(i + 2) % s.palette.colors.length];
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.ellipse(cx, cy, orbitR, orbitR * (0.24 + i * 0.045), angle * 0.35, 0, TAU);
        ctx.stroke();
        const p = V.polar(cx, cy, orbitR, angle);
        const color = s.palette.colors[i % s.palette.colors.length];
        glowSpot(ctx, p[0], p[1], base * (0.014 + s.pulse * 0.015), color, 0.5);
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(p[0], p[1], 1.8 + s.pulse * 1.8, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  };

  /* ============================================================
     08 — DDR FLOATING ARROWS
     ============================================================ */
  const DdrArrows = {
    id: 8,
    name: "Flechas DDR",
    draw: function (ctx, s) {
      const w = s.w;
      const h = s.h;
      const cx = s.cx;
      const cy = s.cy;
      const base = Math.min(w, h);
      const q = s.quality == null ? 1 : s.quality;
      background(ctx, w, h, s.palette.bgDeep, s.palette.bg);

      // Arena glow and four coloured spotlights.
      glowSpot(ctx, cx, h * 0.36, base * 0.52, s.palette.c4, 0.09 + s.bass * 0.06);
      const horizon = h * 0.27;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 4; i++) {
        const targetX = cx + (i - 1.5) * w * 0.2;
        const gradient = ctx.createLinearGradient(cx, horizon, targetX, h);
        gradient.addColorStop(0, V.hsla(s.palette.h + i * 72, 100, 62, 0.1 + s.mid * 0.04));
        gradient.addColorStop(1, "transparent");
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.02, horizon);
        ctx.lineTo(cx + w * 0.02, horizon);
        ctx.lineTo(targetX + w * 0.055, h);
        ctx.lineTo(targetX - w * 0.055, h);
        ctx.closePath();
        ctx.fill();
      }

      // Star field and concentric stage rings.
      for (let i = 0; i < 36; i++) {
        ctx.globalAlpha = 0.1 + V.hash(i, 4) * 0.4;
        ctx.fillStyle = s.palette.colors[i % s.palette.colors.length];
        ctx.fillRect(V.hash(i, 1) * w, V.hash(i, 8) * horizon * 0.85, 1.5, 1.5);
      }
      ctx.globalAlpha = 0.14;
      ctx.strokeStyle = s.palette.c6;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(cx, h * 0.73, base * (0.24 + i * 0.08), base * (0.075 + i * 0.03), 0, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();

      // Receding step lanes.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.17 + s.mid * 0.08;
      ctx.strokeStyle = s.palette.c4;
      ctx.lineWidth = 0.8;
      for (let i = -4; i <= 4; i++) {
        const x = cx + i * (w * 0.115);
        ctx.beginPath();
        ctx.moveTo(cx + i * base * 0.012, horizon);
        ctx.lineTo(x, h * 1.04);
        ctx.stroke();
      }
      for (let i = 1; i < 9; i++) {
        const p = Math.pow(i / 9, 1.7);
        const y = horizon + p * (h - horizon);
        ctx.globalAlpha = 0.12 + p * 0.15;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Main four-panel arrow field.
      const cols = 4;
      const rows = 3;
      const spacingX = Math.min(w * 0.205, base * 0.32);
      const spacingY = Math.min(h * 0.22, base * 0.28);
      const size = Math.min(spacingX, spacingY) * 0.72;
      const rotations = [-Math.PI * 0.5, Math.PI, 0, Math.PI * 0.5]; // left, down, up, right
      const names = ["LEFT", "DOWN", "UP", "RIGHT"];
      const gridW = spacingX * (cols - 1);
      const gridH = spacingY * (rows - 1);
      const originX = cx - gridW / 2;
      const originY = cy - gridH / 2;

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const localBeat = s.beat * 0.5 + V.hash(col + 5, row + 2);
          const phase = V.fract(localBeat);
          const selected = V.hash(col + Math.floor(s.beat / 2), row + 11) > 0.42;
          const alpha = selected
            ? (0.24 + Math.pow(1 - phase, 1.6) * 0.78) * (0.72 + s.energy * 0.42)
            : 0.14;
          const directionColors = [s.palette.c2, s.palette.c7, s.palette.c1, s.palette.c4];
          const color = directionColors[col];
          const x =
            originX +
            col * spacingX +
            Math.sin(s.time * 0.7 + row + col) * base * 0.008;
          const y =
            originY +
            row * spacingY +
            Math.cos(s.time * 0.6 + col) * base * 0.007 -
            (selected ? s.pulse * base * 0.005 : 0);
          if (selected) {
            drawArrow(
              ctx,
              x,
              y,
              size * 1.12,
              rotations[col],
              color,
              alpha * 0.11,
              true,
              1
            );
          }
          drawArrow(
            ctx,
            x,
            y,
            size * (selected ? 1 + s.pulse * 0.035 : 0.94),
            rotations[col],
            color,
            alpha,
            false,
            1.2 + (selected ? (1 - phase) * 2.4 : 0)
          );

          // Panel brackets.
          ctx.globalAlpha = selected ? 0.24 : 0.1;
          ctx.strokeStyle = color;
          ctx.lineWidth = 0.6;
          const bracket = size * 0.82;
          ctx.strokeRect(x - bracket / 2, y - bracket / 2, bracket, bracket);
          if (selected) {
            ctx.globalAlpha = 0.2 + (1 - phase) * 0.35;
            ctx.beginPath();
            ctx.arc(x, y, bracket * (0.58 + phase * 0.28), 0, TAU);
            ctx.stroke();
          }
        }
      }

      // Floating arrows drifting through the arena.
      const driftCount = q < 0.65 ? 5 : 9;
      const driftRot = [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5];
      for (let i = 0; i < driftCount; i++) {
        const phase = V.fract(s.time * (0.025 + V.hash(i, 8) * 0.04) + V.hash(i, 2));
        const x = w * (0.08 + V.hash(i, 13) * 0.84) + Math.sin(s.time * 0.4 + i) * base * 0.03;
        const y = h * (0.08 + phase * 0.76);
        const alpha = Math.sin(phase * Math.PI) * (0.12 + V.hash(i, 6) * 0.24);
        drawArrow(
          ctx,
          x,
          y,
          base * (0.018 + V.hash(i, 3) * 0.026),
          driftRot[i % 4],
          s.palette.colors[i % s.palette.colors.length],
          alpha,
          false,
          1
        );
      }

      // Footer note lanes / central step target.
      const laneY = h * 0.83;
      const laneColors = [s.palette.c2, s.palette.c7, s.palette.c1, s.palette.c4];
      for (let lane = 0; lane < 4; lane++) {
        ctx.globalAlpha = 0.14 + s.pulse * 0.08;
        ctx.strokeStyle = laneColors[lane];
        ctx.lineWidth = lane === 1 ? 1.4 : 0.8;
        ctx.beginPath();
        ctx.moveTo(w * 0.13, laneY - base * 0.014 + lane * base * 0.012);
        ctx.lineTo(w * 0.87, laneY - base * 0.014 + lane * base * 0.012);
        ctx.stroke();
      }
      const targetX = cx + Math.sin(s.beat * 0.8) * w * 0.12;
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = 0.2 + (1 - i / 3) * 0.35;
        ctx.strokeStyle = laneColors[i];
        ctx.beginPath();
        ctx.ellipse(targetX, laneY + base * 0.035, base * (0.08 + i * 0.025), base * (0.018 + i * 0.008), 0, 0, TAU);
        ctx.stroke();
      }
      drawArrow(ctx, targetX, laneY - base * 0.045, base * 0.085, -Math.PI * 0.5, s.palette.c1, 0.65, true, 1);
      drawArrow(ctx, targetX, laneY - base * 0.045, base * 0.1, -Math.PI * 0.5, s.palette.c1, 0.24, false, 1.2);

      // Tall arcade speaker pillars.
      for (let side = 0; side < 2; side++) {
        const px = side === 0 ? w * 0.045 : w * 0.955;
        const columnGradient = ctx.createLinearGradient(px, h * 0.2, px, h * 0.92);
        columnGradient.addColorStop(0, "transparent");
        columnGradient.addColorStop(0.4, V.hsla(s.palette.h + side * 160, 100, 62, 0.16));
        columnGradient.addColorStop(1, "transparent");
        ctx.fillStyle = columnGradient;
        ctx.globalAlpha = 1;
        ctx.fillRect(px - 5, h * 0.18, 10, h * 0.74);
        for (let i = 0; i < 6; i++) {
          const active = i / 6 < s.energy;
          ctx.globalAlpha = active ? 0.52 : 0.12;
          ctx.fillStyle = s.palette.colors[(i + side * 2) % s.palette.colors.length];
          ctx.fillRect(px - 2, h * 0.25 + i * h * 0.09, 4, h * 0.035);
        }
      }
      ctx.restore();

      // Tiny panel labels.
      ctx.save();
      ctx.font = "600 " + Math.max(7, Math.round(base * 0.01)) + "px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = V.hsla(s.palette.h1, 100, 75, 0.35);
      for (let i = 0; i < 4; i++) {
        ctx.fillText(names[i], cx + (i - 1.5) * spacingX, h * 0.94);
      }
      ctx.restore();
    }
  };

  /* ============================================================
     09 — DIGITAL RAIN / MATRIX RAVE
     ============================================================ */
  const MatrixRain = {
    id: 9,
    name: "Lluvia Digital Rave",
    local: { columns: [], width: 0, height: 0 },
    enter: function () {
      this.local.columns = [];
      this.local.width = 0;
      this.local.height = 0;
    },
    draw: function (ctx, s) {
      const w = s.w;
      const h = s.h;
      const cx = s.cx;
      const cy = s.cy;
      const base = Math.min(w, h);
      const q = s.quality == null ? 1 : s.quality;
      const glyphs = "01ｱｲｳｴｵｶｷｸｹｺ<>+*#/\\|[]{}";
      const local = this.local;
      if (!local.columns.length || local.width !== w || local.height !== h) {
        local.width = w;
        local.height = h;
        local.columns = [];
        const count = Math.max(36, Math.min(82, Math.ceil(w / 22)));
        for (let i = 0; i < count; i++) {
          local.columns.push({
            x: (i + 0.5) * (w / count),
            y: V.rand(-h, h),
            speed: V.rand(0.14, 0.44),
            length: V.randInt(9, 22),
            bright: Math.random(),
            color: s.palette.colors[i % s.palette.colors.length]
          });
        }
      }

      background(ctx, w, h, s.palette.bgDeep, s.palette.bg);
      const haze = ctx.createLinearGradient(0, 0, 0, h);
      haze.addColorStop(0, V.hsla(s.palette.h3, 100, 40, 0.06));
      haze.addColorStop(0.62, "transparent");
      haze.addColorStop(1, V.hsla(s.palette.h3, 100, 45, 0.13));
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, w, h);

      // Circuit-board backdrop.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = s.palette.c8;
      ctx.globalAlpha = 0.07;
      ctx.lineWidth = 0.6;
      const gridStep = base * 0.075;
      for (let x = (w * 0.1) % gridStep; x < w; x += gridStep) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.14;
      for (let i = 0; i < 6; i++) {
        let x = V.hash(i, 5) * w;
        let y = V.hash(i, 9) * h;
        ctx.strokeStyle = s.palette.colors[i % s.palette.colors.length];
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let seg = 0; seg < 5; seg++) {
          if (seg % 2 === 0) x += (V.hash(i + seg, 2) - 0.5) * w * 0.22;
          else y += (V.hash(i + seg, 7) - 0.5) * h * 0.18;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, 2.2 + s.pulse * 1.5, 0, TAU);
        ctx.fillStyle = s.palette.colors[(i + 2) % s.palette.colors.length];
        ctx.fill();
      }

      // Giant ghost rings behind the falling code.
      ctx.globalAlpha = 0.06 + s.mid * 0.04;
      ctx.strokeStyle = s.palette.c4;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(cx, cy, base * (0.22 + i * 0.1) * (1 + s.bass * 0.01), 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.035 + s.pulse * 0.02;
      ctx.fillStyle = s.palette.c5;
      ctx.font = "900 " + Math.round(base * 0.38) + "px Arial Black, Impact, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("01", cx, cy);
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.font = "600 " + Math.max(12, Math.round(base * 0.025)) + "px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";

      const columnStride = q < 0.6 ? 2 : 1;
      for (let c = 0; c < local.columns.length; c += columnStride) {
        const col = local.columns[c];
        col.y += s.dt * h * col.speed * (0.32 + s.bpm / 220 + s.high * 0.9 + s.pulse * 0.12);
        if (col.y > h + col.length * base * 0.03) {
          col.y = V.rand(-h * 0.65, -h * 0.08);
          col.speed = V.rand(0.14, 0.44);
          col.length = V.randInt(9, 22);
          col.bright = Math.random();
          col.color = s.palette.colors[c % s.palette.colors.length];
        }
        const step = base * 0.032;
        const glyphLimit = q < 0.6 ? Math.min(10, col.length) : col.length;
        for (let i = 0; i < glyphLimit; i++) {
          const y = col.y - i * step;
          if (y < -step || y > h + step) continue;
          const fade = Math.pow(1 - i / glyphLimit, 1.15);
          const glyph = glyphs[Math.floor(V.hashFloat(c * 53 + i + Math.floor(y / 40)) * glyphs.length)];
          ctx.fillStyle = i === 0 ? s.palette.white : col.color;
          ctx.globalAlpha = (i === 0 ? 0.98 : 0.3 + fade * 0.68) * (0.72 + col.bright * 0.38);
          ctx.shadowBlur = 0;
          ctx.fillText(glyph, col.x, y);
        }

        // Data ticks between columns.
        ctx.globalAlpha = 0.1 + col.bright * 0.14;
        ctx.fillStyle = col.color;
        ctx.fillRect(col.x + step * 0.38, 0, 0.9, h);

        // Occasional luminous code block travelling with the head.
        if (c % 5 === 0) {
          ctx.globalAlpha = 0.16 + s.pulse * 0.12;
          ctx.fillStyle = col.color;
          ctx.fillRect(col.x - step * 0.55, col.y - step * 0.5, step * 1.1, step * 0.42);
        }
      }

      // Horizontal rave blocks.
      const blockY = V.mod(s.time * 0.18, 1) * h;
      ctx.globalAlpha = 0.1 + s.pulse * 0.16;
      ctx.fillStyle = s.palette.c5;
      ctx.fillRect(0, blockY, w, base * 0.006);
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = s.palette.c1;
      ctx.fillRect(0, V.mod(s.time * 0.12 + 0.5, 1) * h, w, 1);

      // Pulse bloom at the bottom.
      const bloom = ctx.createLinearGradient(0, h * 0.7, 0, h);
      bloom.addColorStop(0, "transparent");
      bloom.addColorStop(1, V.hsla(s.palette.h1, 100, 60, 0.1 + s.bass * 0.2));
      ctx.globalAlpha = 1;
      ctx.fillStyle = bloom;
      ctx.fillRect(0, h * 0.55, w, h * 0.45);

      // Twin data-sidebars.
      for (let side = 0; side < 2; side++) {
        const bx = side === 0 ? w * 0.045 : w * 0.94;
        for (let i = 0; i < 7; i++) {
          const value = V.hash(i + side * 7, Math.floor(s.time * 2));
          ctx.globalAlpha = 0.18 + value * 0.42;
          ctx.fillStyle = s.palette.colors[(i + side * 2) % s.palette.colors.length];
          ctx.fillRect(bx, h * 0.26 + i * h * 0.07, (6 + value * 22) * (side === 0 ? 1 : -1), 2);
        }
      }
      ctx.restore();

      ctx.save();
      ctx.font = "600 " + Math.max(8, Math.round(base * 0.011)) + "px Consolas, monospace";
      ctx.fillStyle = V.hsla(s.palette.h1, 100, 78, 0.42);
      ctx.globalAlpha = 0.55;
      ctx.textAlign = "left";
      ctx.fillText("VISUALEX // DATASTREAM", w * 0.045, h * 0.14);
      ctx.textAlign = "right";
      ctx.fillText("0x" + String(Math.floor(s.time * 37)).padStart(5, "0") + "  /  LIVE", w * 0.955, h * 0.14);
      ctx.restore();

      V.drawScanlines(ctx, w, h, 0.12 + s.pulse * 0.08, Math.floor(s.time * 45));
    }
  };

  /* ============================================================
     10 — HYPNOTIC SPIRAL ARCS
     ============================================================ */
  const SpiralArcs = {
    id: 10,
    name: "Espiral Hipnótica",
    draw: function (ctx, s) {
      const w = s.w;
      const h = s.h;
      const cx = s.cx;
      const cy = s.cy;
      const base = Math.min(w, h);
      const q = s.quality == null ? 1 : s.quality;
      radialBackdrop(
        ctx,
        s,
        V.hsla(s.palette.h4, 100, 48, 0.09 + s.mid * 0.08),
        s.palette.bgDeep,
        1
      );
      glowSpot(ctx, cx, cy, base * 0.4, s.palette.c3, 0.09 + s.bass * 0.07);
      glowSpot(ctx, cx, cy, base * 0.18, s.palette.c6, 0.12 + s.pulse * 0.05);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      // Slow radial spokes behind the hypnotic arcs.
      for (let ray = 0; ray < 24; ray++) {
        const angle = (ray / 24) * TAU + s.time * 0.018;
        const p1 = V.polar(cx, cy, base * 0.06, angle);
        const p2 = V.polar(cx, cy, base * 0.53, angle);
        ctx.globalAlpha = 0.035 + s.mid * 0.035;
        ctx.strokeStyle = s.palette.colors[ray % s.palette.colors.length];
        ctx.lineWidth = ray % 4 === 0 ? 1 : 0.5;
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.stroke();
      }

      const rings = q < 0.6 ? 18 : 26;
      for (let i = 0; i < rings; i++) {
        const t = i / rings;
        const radius =
          base * (0.028 + t * 0.47) *
          (1 + Math.sin(i * 0.9 + s.time * 0.9) * 0.012) *
          (1 + s.bass * 0.02);
        const direction = i % 2 === 0 ? 1 : -1;
        const rotation =
          direction * s.time * (0.09 + i * 0.0035) +
          i * 0.49 +
          s.beat * direction * 0.018;
        const span = 0.52 + Math.abs(Math.sin(s.time * 0.4 + i * 0.8)) * 1.35;
        const color = s.palette.colors[V.mod(i + Math.floor(s.beatInt), s.palette.colors.length)];
        ctx.beginPath();
        ctx.arc(cx, cy, radius, rotation, rotation + span);
        ctx.strokeStyle = color;
        ctx.globalAlpha = (0.13 + (1 - t) * 0.34) * (0.8 + s.mid * 0.6);
        ctx.lineWidth = 0.8 + (1 - t) * 2.8 + (i % 4 === 0 ? 0.8 : 0);
        ctx.stroke();

        const p = V.polar(cx, cy, radius, rotation);
        const pEnd = V.polar(cx, cy, radius, rotation + span);
        for (let e = 0; e < 2; e++) {
          const pt = e === 0 ? p : pEnd;
          ctx.save();
          ctx.translate(pt[0], pt[1]);
          ctx.rotate(rotation + span * e);
          ctx.beginPath();
          starPath(ctx, 0, 0, 2.2 + (1 - t) * 3.2, 0.8 + (1 - t), 4, 0);
          ctx.fillStyle = e === 0 ? s.palette.c7 : color;
          ctx.globalAlpha = 0.5 + s.pulse * 0.2;
          ctx.fill();
          ctx.restore();
        }
      }

      // Spiral thread.
      const spiralPoints = q < 0.6 ? 160 : 260;
      ctx.beginPath();
      for (let i = 0; i <= spiralPoints; i++) {
        const t = i / spiralPoints;
        const angle = t * TAU * 5.5 + s.time * 0.35;
        const r = base * (0.035 + t * 0.45) * (1 + s.bass * 0.025);
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = s.palette.c5;
      ctx.globalAlpha = 0.18 + s.high * 0.25;
      ctx.lineWidth = 0.7;
      ctx.shadowColor = s.palette.c5;
      ctx.shadowBlur = 0;
      ctx.stroke();

      // Counter-rotating twin spiral.
      ctx.beginPath();
      for (let i = 0; i <= spiralPoints; i++) {
        const t = i / spiralPoints;
        const angle = -t * TAU * 4.7 - s.time * 0.22;
        const r = base * (0.06 + t * 0.4) * (1 + s.mid * 0.03);
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = s.palette.c2;
      ctx.globalAlpha = 0.12 + s.mid * 0.16;
      ctx.lineWidth = 0.55;
      ctx.stroke();

      // Outer hypnotic crown.
      ctx.globalAlpha = 0.2 + s.pulse * 0.12;
      ctx.lineWidth = 1;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        segmentRingPath(
          ctx,
          cx,
          cy,
          base * (0.475 + i * 0.018),
          36 + i * 18,
          0.55,
          s.time * (0.02 + i * 0.01) * (i ? -1 : 1)
        );
        ctx.strokeStyle = s.palette.colors[(i + 4) % s.palette.colors.length];
        ctx.stroke();
      }

      // Eye at the centre.
      ctx.globalAlpha = 0.18 + s.mid * 0.18;
      ctx.strokeStyle = s.palette.c1;
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(
          cx,
          cy,
          base * (0.014 + i * 0.008) * (1 + s.pulse * 0.3),
          base * 0.004,
          s.time * (0.2 + i * 0.03),
          0,
          TAU
        );
        ctx.stroke();
      }
      ctx.globalAlpha = 0.38 + s.pulse * 0.2;
      ctx.beginPath();
      starPath(ctx, cx, cy, base * (0.055 + s.pulse * 0.01), base * 0.018, 8, -s.time * 0.4);
      ctx.strokeStyle = s.palette.c7;
      ctx.stroke();
      glowSpot(ctx, cx, cy, base * 0.09, s.palette.c1, 0.18 + s.bass * 0.14);
      ctx.restore();
    }
  };

  /* ============================================================
     11 — MULTI OSCILLOSCOPE
     ============================================================ */
  const Oscilloscope = {
    id: 11,
    name: "Osciloscopio Múltiple",
    draw: function (ctx, s) {
      const w = s.w;
      const h = s.h;
      const cx = s.cx;
      const cy = s.cy;
      const base = Math.min(w, h);
      const q = s.quality == null ? 1 : s.quality;
      background(ctx, w, h, s.palette.bgDeep, s.palette.bg);
      glowSpot(ctx, w * 0.2, h * 0.34, base * 0.5, s.palette.c4, 0.08);
      glowSpot(ctx, w * 0.76, h * 0.6, base * 0.5, s.palette.c6, 0.07);

      // Grid with perspective glow.
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = s.palette.c3;
      ctx.lineWidth = 0.6;
      const grid = Math.max(24, Math.min(70, Math.round(base / 14)));
      for (let x = (cx % grid); x < w; x += grid) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = (cy % grid); y < h; y += grid) {
        ctx.globalAlpha = 0.1 + (Math.round(y / grid) % 3) * 0.03;
        ctx.strokeStyle = s.palette.colors[(Math.round(y / grid) + 2) % s.palette.colors.length];
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = s.palette.c1;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.stroke();
      ctx.restore();

      const wave = s.waveform;
      const length = wave && wave.length ? wave.length : 512;
      const colors = [s.palette.c1, s.palette.c7, s.palette.c4];
      const amplitude = h * (0.13 + s.bass * 0.12);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let channel = 0; channel < 3; channel++) {
        const rgbOffsetX = (channel - 1) * (4 + s.bass * 14);
        const rgbOffsetY = (channel - 1) * (1 + s.mid * 4);
        ctx.beginPath();
        const points = q < 0.65 ? 150 : 240;
        for (let i = 0; i <= points; i++) {
          let v;
          if (wave && wave.length) {
            const wi = Math.floor((i / points) * (length - 1));
            v = (wave[wi] - 128) / 128;
          } else {
            v = Math.sin(i * 0.28 + s.time * 3 + channel) * 0.22;
          }
          const x = (i / points) * w + rgbOffsetX;
          const y =
            cy +
            v * amplitude +
            Math.sin(i * 0.035 + s.time * (1.1 + channel * 0.17)) * base * 0.025 * (0.2 + s.mid) +
            (channel - 1) * base * 0.018 +
            rgbOffsetY;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = colors[channel];
        ctx.globalAlpha = 0.34 + channel * 0.2;
        ctx.lineWidth = channel === 1 ? 2.1 : 1.15;
        ctx.shadowColor = colors[channel];
        ctx.shadowBlur = 0;
        ctx.stroke();
      }

      // Fast scan beam.
      const scan = V.fract(s.time * 0.22) * w;
      ctx.globalAlpha = 0.18 + s.pulse * 0.16;
      ctx.fillStyle = s.palette.c1;
      ctx.fillRect(scan, cy - amplitude * 1.7, 1.5, amplitude * 3.4);
      ctx.shadowBlur = 0;

      // Spectrum ribbon at the edges.
      const bars = q < 0.65 ? 30 : 48;
      const values = spectrumBars(s, bars);
      for (let i = 0; i < bars; i++) {
        const x = (i / bars) * w;
        const bh = values[i] * h * 0.09;
        ctx.globalAlpha = 0.12 + values[i] * 0.3;
        ctx.fillStyle = i % 2 ? s.palette.c4 : s.palette.c1;
        ctx.fillRect(x, h - bh, w / bars - 2, bh);
        ctx.fillRect(x, 0, w / bars - 2, bh * 0.55);
      }

      // Circular Lissajous side-scope.
      const scopeR = base * (q < 0.65 ? 0.065 : 0.085);
      const scopeX = w * 0.86;
      const scopeY = cy - base * 0.02;
      ctx.save();
      ctx.beginPath();
      ctx.arc(scopeX, scopeY, scopeR, 0, TAU);
      ctx.clip();
      ctx.globalAlpha = 0.14;
      ctx.strokeStyle = s.palette.c8;
      ctx.lineWidth = 0.7;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(scopeX, scopeY, scopeR * (0.35 + i * 0.3), 0, TAU);
        ctx.stroke();
      }
      ctx.beginPath();
      const lissPoints = q < 0.65 ? 72 : 140;
      for (let i = 0; i <= lissPoints; i++) {
        const p = (i / lissPoints) * TAU;
        const x = scopeX + Math.sin(p * 2 + s.time * 0.8) * scopeR * (0.7 + s.mid * 0.18);
        const y = scopeY + Math.sin(p * 3 + s.time * 0.53) * scopeR * (0.52 + s.bass * 0.2);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = s.palette.c7;
      ctx.globalAlpha = 0.56;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 0.32;
      ctx.strokeStyle = s.palette.c6;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(scopeX, scopeY, scopeR, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 0.28;
      ctx.font = "600 " + Math.max(7, Math.round(base * 0.009)) + "px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = s.palette.c2;
      ctx.fillText("X/Y", scopeX, scopeY + scopeR + base * 0.025);
      ctx.restore();

      // Scope readout.
      ctx.save();
      ctx.font = "600 " + Math.max(8, Math.round(base * 0.012)) + "px Consolas, monospace";
      ctx.fillStyle = V.hsla(s.palette.h1, 100, 80, 0.48);
      ctx.fillText("SCOPE / CH 01-03", w * 0.055, h * 0.11);
      ctx.textAlign = "right";
      ctx.fillText("TIME " + V.fmtTime(s.time).slice(0, 5), w - w * 0.055, h * 0.11);
      ctx.restore();
    }
  };

  /* ============================================================
     12 — SYNTHWAVE FLOOR
     ============================================================ */
  const Synthwave = {
    id: 12,
    name: "Piso Synthwave",
    draw: function (ctx, s) {
      const w = s.w;
      const h = s.h;
      const cx = s.cx;
      const base = Math.min(w, h);
      const q = s.quality == null ? 1 : s.quality;
      const horizon = h * (0.54 + Math.sin(s.time * 0.35) * 0.004) - s.pulse * h * 0.004;
      const sky = ctx.createLinearGradient(0, 0, 0, horizon);
      sky.addColorStop(0, V.hsl(s.palette.h + 245, 72, 2));
      sky.addColorStop(0.55, V.hsl(s.palette.h + 305, 65, 7));
      sky.addColorStop(0.87, V.hsla(s.palette.h + 330, 90, 22, 0.8));
      sky.addColorStop(1, V.hsla(s.palette.h1, 95, 34, 0.5));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, horizon);
      ctx.fillStyle = s.palette.bgDeep;
      ctx.fillRect(0, horizon, w, h - horizon);

      // Star field.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const starCount = q < 0.65 ? 42 : 70;
      for (let i = 0; i < starCount; i++) {
        const x = V.hash(i, 13) * w;
        const y = V.hash(i, 7) * horizon * 0.72;
        const alpha = 0.12 + V.hash(i, 31) * 0.5 + Math.sin(s.time + i) * 0.06;
        ctx.globalAlpha = V.clamp(alpha, 0, 0.72);
        ctx.fillStyle = i % 7 === 0 ? s.palette.c2 : i % 11 === 0 ? s.palette.c7 : "#dffcff";
        const size = i % 11 === 0 ? 2 : 1;
        ctx.fillRect(x, y, size, size);
      }

      // Ringed planet in the upper sky.
      const planetX = w * 0.78;
      const planetY = horizon * 0.34;
      const planetR = base * 0.042;
      const planetGradient = ctx.createLinearGradient(
        planetX - planetR,
        planetY - planetR,
        planetX + planetR,
        planetY + planetR
      );
      planetGradient.addColorStop(0, s.palette.c6);
      planetGradient.addColorStop(0.55, s.palette.c3);
      planetGradient.addColorStop(1, s.palette.c1);
      ctx.globalAlpha = 0.48;
      ctx.fillStyle = planetGradient;
      ctx.beginPath();
      ctx.arc(planetX, planetY, planetR, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.34;
      ctx.strokeStyle = s.palette.c2;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(planetX, planetY, planetR * 1.75, planetR * 0.38, -0.34, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 0.2;
      ctx.beginPath();
      ctx.ellipse(planetX, planetY, planetR * 1.35, planetR * 0.24, -0.34, 0, TAU);
      ctx.stroke();

      // Segmented geometric sun.
      const sunR = base * (0.17 + s.bass * 0.015);
      const sunY = horizon - sunR * 0.12;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, sunY, sunR, 0, TAU);
      ctx.clip();
      const sunGradient = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
      sunGradient.addColorStop(0, s.palette.c2);
      sunGradient.addColorStop(0.47, s.palette.c5);
      sunGradient.addColorStop(1, s.palette.c1);
      ctx.fillStyle = sunGradient;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(cx - sunR, sunY - sunR, sunR * 2, sunR * 2);
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = s.palette.bgDeep;
      for (let i = 1; i < 9; i++) {
        const gapY = sunY - sunR + (i / 9) * sunR * 2;
        const gapH = 1.5 + i * 0.75;
        ctx.fillRect(cx - sunR, gapY, sunR * 2, gapH);
      }
      ctx.restore();
      const sunGlow = ctx.createRadialGradient(cx, sunY, sunR * 0.2, cx, sunY, sunR * 1.7);
      sunGlow.addColorStop(0, V.hsla(s.palette.h5, 100, 60, 0.15));
      sunGlow.addColorStop(1, "transparent");
      ctx.fillStyle = sunGlow;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(0, horizon - sunR * 2, w, sunR * 3);

      // Sun rays fan.
      for (let i = 0; i < 14; i++) {
        const angle = (i / 14) * TAU + s.time * 0.03;
        const p1 = V.polar(cx, sunY, sunR * 1.06, angle);
        const p2 = V.polar(cx, sunY, sunR * (1.25 + (i % 3) * 0.12), angle);
        ctx.globalAlpha = 0.055 + (i % 2) * 0.03;
        ctx.strokeStyle = i % 2 ? s.palette.c2 : s.palette.c6;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.stroke();
      }

      // Distant wire mountains.
      ctx.globalAlpha = 0.23;
      ctx.strokeStyle = s.palette.c4;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, horizon);
      const segments = 9;
      for (let i = 0; i <= segments; i++) {
        const x = (i / segments) * w;
        const peak = horizon - (0.05 + V.hash(i, 4) * 0.11) * h;
        ctx.lineTo(x, peak);
        ctx.lineTo(x + w / segments / 2, horizon);
      }
      ctx.stroke();
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = s.palette.c7;
      ctx.beginPath();
      ctx.moveTo(0, horizon);
      const backSegments = 7;
      for (let i = 0; i <= backSegments; i++) {
        const x = (i / backSegments) * w;
        const peak = horizon - (0.02 + V.hash(i, 17) * 0.07) * h;
        ctx.lineTo(x, peak);
        ctx.lineTo(x + w / backSegments / 2, horizon);
      }
      ctx.stroke();
      ctx.restore();

      // Horizon glow.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const horizonGlow = ctx.createLinearGradient(0, horizon - base * 0.045, 0, horizon + base * 0.035);
      horizonGlow.addColorStop(0, "transparent");
      horizonGlow.addColorStop(0.46, V.hsla(s.palette.h1, 100, 70, 0.5));
      horizonGlow.addColorStop(0.54, V.hsla(s.palette.h5, 100, 72, 0.4));
      horizonGlow.addColorStop(1, "transparent");
      ctx.fillStyle = horizonGlow;
      ctx.fillRect(0, horizon - base * 0.045, w, base * 0.08);

      // Perspective floor.
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = s.palette.c3;
      ctx.lineWidth = 1;
      ctx.shadowColor = s.palette.c3;
      ctx.shadowBlur = 0;
      const scroll = V.fract(s.time * 0.16 + s.beat * 0.03);
      const floorLines = q < 0.65 ? 16 : 22;
      for (let i = 0; i < floorLines; i++) {
        const p = V.fract(i / floorLines + scroll);
        const y = horizon + Math.pow(p, 2.5) * (h - horizon);
        ctx.globalAlpha = 0.12 + p * 0.55;
        ctx.strokeStyle = i % 4 === 0 ? s.palette.c1 : s.palette.c3;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.36;
      ctx.strokeStyle = s.palette.c4;
      for (let col = -12; col <= 12; col++) {
        const x = cx + col * (w / 10);
        ctx.beginPath();
        ctx.moveTo(cx + col * (w / 155), horizon);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;

      // Solar reflection on the perspective floor.
      const reflectGradient = ctx.createLinearGradient(0, horizon, 0, h);
      reflectGradient.addColorStop(0, V.hsla(s.palette.h5, 100, 64, 0.24 + s.bass * 0.1));
      reflectGradient.addColorStop(0.55, V.hsla(s.palette.h2, 100, 60, 0.08));
      reflectGradient.addColorStop(1, "transparent");
      ctx.globalAlpha = 1;
      ctx.fillStyle = reflectGradient;
      ctx.beginPath();
      ctx.moveTo(cx - sunR * 0.45, horizon);
      ctx.lineTo(cx + sunR * 0.45, horizon);
      ctx.lineTo(cx + sunR * 1.15, h);
      ctx.lineTo(cx - sunR * 1.15, h);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 9; i++) {
        const p = (i + 1) / 10;
        const y = horizon + Math.pow(p, 2.2) * (h - horizon);
        const half = sunR * (0.35 + p * 0.9);
        ctx.globalAlpha = (1 - p) * 0.22 + s.pulse * 0.04;
        ctx.strokeStyle = i % 2 ? s.palette.c2 : s.palette.c6;
        ctx.lineWidth = 1 + p * 1.4;
        ctx.beginPath();
        ctx.moveTo(cx - half, y);
        ctx.lineTo(cx + half, y);
        ctx.stroke();
      }

      // Neon side beacons.
      for (let side = 0; side < 2; side++) {
        const bx = side === 0 ? w * 0.19 : w * 0.81;
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = side === 0 ? s.palette.c2 : s.palette.c4;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bx, horizon + base * 0.04);
        ctx.lineTo(bx, horizon - base * 0.16);
        ctx.stroke();
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = side === 0 ? s.palette.c7 : s.palette.c1;
        ctx.beginPath();
        ctx.arc(bx, horizon - base * 0.17, base * 0.009 + s.pulse * base * 0.004, 0, TAU);
        ctx.fill();
      }

      // Beat pulse on the floor.
      if (s.pulse > 0.01) {
        ctx.globalAlpha = s.pulse * 0.18;
        ctx.fillStyle = s.palette.c5;
        ctx.fillRect(0, horizon, w, h - horizon);
      }
      ctx.restore();
    }
  };

  /* ============================================================
     13 — NEON FIREWORKS
     ============================================================ */
  const Fireworks = {
    id: 13,
    name: "Fuegos Artificiales",
    local: { particles: [], rings: [], lastBeat: null },
    enter: function () {
      this.local.particles.length = 0;
      this.local.rings.length = 0;
      this.local.lastBeat = null;
    },
    spawnBurst: function (s, x, y) {
      const local = this.local;
      const q = s.quality == null ? 1 : s.quality;
      const hueShift = s.palette.hue + V.rand(-18, 18);
      const style = Math.random();
      const count = Math.round(
        V.randInt(style > 0.7 ? 46 : 34, style > 0.7 ? 70 : 58) * (0.55 + q * 0.45)
      );
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * TAU + V.rand(-0.09, 0.09);
        const innerShell = i % 5 === 0;
        const ringStyle = style < 0.34;
        const speedBase = ringStyle
          ? V.rand(195, 245)
          : style > 0.72
            ? V.rand(80, 220)
            : V.rand(95, 360) * (0.58 + s.energy * 0.62);
        const speed = innerShell ? speedBase * 0.54 : speedBase;
        const life = innerShell ? V.rand(1.1, 1.75) : ringStyle ? V.rand(1.0, 1.5) : V.rand(0.75, 1.65);
        const colorIndex = V.randInt(0, 6);
        local.particles.push({
          x: x,
          y: y,
          px: x,
          py: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: life,
          maxLife: life,
          gravity: ringStyle ? V.rand(25, 55) : V.rand(85, 170),
          hue: hueShift + colorIndex * 43 + (innerShell ? 160 : 0),
          size: V.rand(1.5, innerShell ? 2.8 : ringStyle ? 3.2 : 3.8)
        });
      }
      local.rings.push({ x: x, y: y, life: 0.62, maxLife: 0.62, hue: hueShift });
      local.rings.push({ x: x, y: y, life: 0.24, maxLife: 0.24, hue: hueShift + 120, flash: true });
      if (style > 0.62) {
        local.rings.push({ x: x, y: y, life: 0.95, maxLife: 0.95, hue: hueShift + 60 });
      }
      const cap = q < 0.65 ? 280 : 620;
      if (local.particles.length > cap) {
        local.particles.splice(0, local.particles.length - cap);
      }
    },
    draw: function (ctx, s) {
      const local = this.local;
      const w = s.w;
      const h = s.h;
      const cx = s.cx;
      const base = Math.min(w, h);
      const q = s.quality == null ? 1 : s.quality;
      const reactive = s.reactive == null ? 1 : s.reactive;
      if (local.lastBeat === null) local.lastBeat = s.beatInt;
      if (s.beatInt !== local.lastBeat) {
        local.lastBeat = s.beatInt;
        if (reactive > 0.16) {
          const x = cx + V.rand(-w * 0.24, w * 0.24);
          const y = h * 0.3 + V.rand(-h * 0.1, h * 0.16);
          this.spawnBurst(s, x, y);
          if (s.energy > 0.46) {
            this.spawnBurst(s, cx + V.rand(-w * 0.3, w * 0.3), h * 0.42 + V.rand(-h * 0.08, h * 0.12));
          }
        }
      }

      background(ctx, w, h, V.hsl(s.palette.h + 240, 65, 2.2), s.palette.bg);
      const haze = ctx.createRadialGradient(cx, h * 0.66, 0, cx, h * 0.66, base * 0.75);
      haze.addColorStop(0, V.hsla(s.palette.h1, 100, 56, 0.1 + s.bass * 0.08));
      haze.addColorStop(1, "transparent");
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, w, h);
      glowSpot(ctx, w * 0.2, h * 0.22, base * 0.38, s.palette.c4, 0.06);
      glowSpot(ctx, w * 0.78, h * 0.26, base * 0.35, s.palette.c6, 0.06);

      // Stars and a luminous moon.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 34; i++) {
        ctx.globalAlpha = 0.12 + V.hash(i, 7) * 0.35;
        ctx.fillStyle = i % 4 === 0 ? s.palette.c7 : "#dffcff";
        ctx.fillRect(V.hash(i, 12) * w, V.hash(i, 5) * h * 0.5, 1.5, 1.5);
      }
      const moonX = w * 0.65;
      const moonY = h * 0.12;
      const moonR = base * 0.026;
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = s.palette.c3;
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonR, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = s.palette.bgDeep;
      ctx.beginPath();
      ctx.arc(moonX + moonR * 0.36, moonY - moonR * 0.12, moonR * 0.88, 0, TAU);
      ctx.fill();
      ctx.restore();

      // Distant silhouettes and rooftop aerial lights.
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = s.palette.bgAlt;
      for (let i = 0; i < 30; i++) {
        const bw = w / 30;
        const bh = (0.025 + V.hash(i, 23) * 0.1) * h;
        ctx.fillRect(i * bw, h - bh - h * 0.03, bw + 1, bh);
      }
      ctx.globalAlpha = 0.2;
      ctx.strokeStyle = s.palette.c8;
      ctx.lineWidth = 0.7;
      for (let i = 0; i < 6; i++) {
        const bx = (0.08 + i * 0.16) * w;
        const by = h * (0.87 - V.hash(i, 5) * 0.06);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx, by - base * 0.06);
        ctx.stroke();
        ctx.fillStyle = s.palette.colors[i % s.palette.colors.length];
        ctx.globalAlpha = 0.5;
        ctx.fillRect(bx - 1, by - base * 0.06, 2, 2);
      }
      ctx.restore();

      // Faint city skyline.
      ctx.save();
      ctx.globalAlpha = 0.36;
      ctx.fillStyle = s.palette.bgDeep;
      for (let i = 0; i < 22; i++) {
        const bw = w / 22;
        const bh = (0.04 + V.hash(i, 9) * 0.16) * h;
        const x = i * bw;
        ctx.fillRect(x, h - bh, bw + 1, bh);
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = s.palette.colors[i % s.palette.colors.length];
        for (let wy = h - bh + 10; wy < h - 8; wy += 12) {
          for (let wx = x + 6; wx < x + bw - 4; wx += 12) {
            if (V.hash(i + wx, wy) > 0.6) ctx.fillRect(wx, wy, 2, 3);
          }
        }
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = s.palette.colors[(i + 3) % s.palette.colors.length];
        ctx.fillRect(x + 2, h - bh, bw - 3, 1);
        ctx.globalAlpha = 0.36;
        ctx.fillStyle = s.palette.bgDeep;
      }
      ctx.restore();

      // Waterfront shimmer under the skyline.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const waterY = h * 0.86;
      const waterGlow = ctx.createLinearGradient(0, waterY, 0, h);
      waterGlow.addColorStop(0, V.hsla(s.palette.h1, 100, 58, 0.14));
      waterGlow.addColorStop(1, "transparent");
      ctx.fillStyle = waterGlow;
      ctx.fillRect(0, waterY, w, h - waterY);
      for (let i = 0; i < 38; i++) {
        const x = V.hash(i, 2) * w;
        const yy = waterY + V.hash(i, 6) * (h - waterY);
        const length = 2 + V.hash(i, 9) * base * 0.055;
        ctx.globalAlpha = 0.1 + V.hash(i, 4) * 0.25;
        ctx.fillStyle = s.palette.colors[i % s.palette.colors.length];
        ctx.fillRect(x - length * 0.5, yy, length, 1);
      }
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // Shockwave rings.
      for (let i = local.rings.length - 1; i >= 0; i--) {
        const ring = local.rings[i];
        ring.life -= s.dt;
        if (ring.life <= 0) {
          local.rings.splice(i, 1);
          continue;
        }
        const p = 1 - ring.life / ring.maxLife;
        const radius = base * (0.015 + p * 0.25);
        ctx.globalAlpha = (1 - p) * 0.5;
        ctx.strokeStyle = V.hsl(ring.hue, 100, 68);
        ctx.lineWidth = 2.4 * (1 - p);
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, radius, 0, TAU);
        ctx.stroke();
        if (ring.flash) {
          const flash = ctx.createRadialGradient(ring.x, ring.y, 0, ring.x, ring.y, base * 0.1);
          flash.addColorStop(0, V.hsla(ring.hue, 100, 94, (1 - p) * 0.55));
          flash.addColorStop(0.18, V.hsla(ring.hue, 100, 66, (1 - p) * 0.25));
          flash.addColorStop(1, "transparent");
          ctx.globalAlpha = 1;
          ctx.fillStyle = flash;
          ctx.beginPath();
          ctx.arc(ring.x, ring.y, base * 0.1, 0, TAU);
          ctx.fill();
        }
      }

      // Particles.
      for (let i = local.particles.length - 1; i >= 0; i--) {
        const p = local.particles[i];
        p.life -= s.dt;
        if (p.life <= 0) {
          local.particles.splice(i, 1);
          continue;
        }
        p.px = p.x;
        p.py = p.y;
        p.vy += p.gravity * s.dt;
        p.vx *= 0.988;
        p.vy *= 0.988;
        p.x += p.vx * s.dt;
        p.y += p.vy * s.dt;
        const lifeT = p.life / p.maxLife;
        const color = V.hsl(p.hue, 100, 58 + lifeT * 22);
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.globalAlpha = Math.pow(lifeT, 1.35);
        ctx.shadowColor = color;
        ctx.shadowBlur = 0;
        ctx.lineWidth = p.size * (0.5 + lifeT);
        ctx.beginPath();
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.globalAlpha = lifeT * 0.85;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * lifeT, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // Ground fade.
      const ground = ctx.createLinearGradient(0, h * 0.75, 0, h);
      ground.addColorStop(0, "transparent");
      ground.addColorStop(1, "rgba(0,0,0,0.68)");
      ctx.fillStyle = ground;
      ctx.fillRect(0, h * 0.7, w, h * 0.3);
    }
  };

  /* ============================================================
     14 — HYPERCUBE
     ============================================================ */
  const Hypercube = {
    id: 14,
    name: "Hipercubo Wireframe",
    draw: function (ctx, s) {
      const w = s.w;
      const h = s.h;
      const cx = s.cx;
      const cy = s.cy;
      const base = Math.min(w, h);
      radialBackdrop(
        ctx,
        s,
        V.hsla(s.palette.h3, 100, 48, 0.1 + s.bass * 0.08),
        s.palette.bgDeep,
        1
      );
      glowSpot(ctx, cx, cy, base * 0.4, s.palette.c4, 0.07 + s.bass * 0.06);
      glowSpot(ctx, cx - base * 0.18, cy + base * 0.15, base * 0.3, s.palette.c6, 0.05);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 42; i++) {
        ctx.globalAlpha = 0.08 + V.hash(i, 3) * 0.28;
        ctx.fillStyle = s.palette.colors[i % s.palette.colors.length];
        const x = V.hash(i, 11) * w;
        const y = V.hash(i, 17) * h;
        ctx.fillRect(x, y, 1.2, 1.2);
      }
      ctx.restore();

      const vertices = [];
      for (let i = 0; i < 16; i++) {
        vertices.push({
          x: (i & 1) === 0 ? -1 : 1,
          y: (i & 2) === 0 ? -1 : 1,
          z: (i & 4) === 0 ? -1 : 1,
          w: (i & 8) === 0 ? -1 : 1
        });
      }

      const aXY = s.time * 0.28 + 0.4 + s.beat * 0.015;
      const aZW = s.time * 0.19 - 0.3;
      const aXW = s.time * 0.13 + s.bass * 0.36 + 0.2;
      const aYZ = s.time * 0.23 + 0.7;
      const cXY = Math.cos(aXY);
      const sXY = Math.sin(aXY);
      const cZW = Math.cos(aZW);
      const sZW = Math.sin(aZW);
      const cXW = Math.cos(aXW);
      const sXW = Math.sin(aXW);
      const cYZ = Math.cos(aYZ);
      const sYZ = Math.sin(aYZ);

      function rotate4(p) {
        let x = p.x;
        let y = p.y;
        let z = p.z;
        let ww = p.w;
        let nx = x * cXY - y * sXY;
        let ny = x * sXY + y * cXY;
        x = nx;
        y = ny;
        let nz = z * cZW - ww * sZW;
        let nw = z * sZW + ww * cZW;
        z = nz;
        ww = nw;
        nx = x * cXW - ww * sXW;
        nw = x * sXW + ww * cXW;
        x = nx;
        ww = nw;
        ny = y * cYZ - z * sYZ;
        nz = y * sYZ + z * cYZ;
        y = ny;
        z = nz;
        return { x: x, y: y, z: z, w: ww };
      }

      const cosY = Math.cos(s.time * 0.18);
      const sinY = Math.sin(s.time * 0.18);
      const cosX = Math.cos(-0.22 + s.time * 0.11);
      const sinX = Math.sin(-0.22 + s.time * 0.11);
      const scale = base * (0.19 + s.pulse * 0.018 + s.bass * 0.012);
      const projected = vertices.map(function (vertex) {
        const r = rotate4(vertex);
        const wFactor = 1.7 / (1.7 - r.w * 0.34);
        let x = r.x * wFactor;
        let y = r.y * wFactor;
        let z = r.z * wFactor;
        const x1 = x * cosY - z * sinY;
        const z1 = x * sinY + z * cosY;
        const y1 = y * cosX - z1 * sinX;
        const z2 = y * sinX + z1 * cosX;
        const perspective = 1 / (2.1 - z2 * 0.22);
        return {
          x: cx + x1 * scale * perspective * 1.55,
          y: cy + y1 * scale * perspective * 1.55,
          z: z2,
          w: r.w
        };
      });

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // Orbiting energy rings.
      for (let i = 0; i < 3; i++) {
        const angle = s.time * (0.12 + i * 0.06) + (i * TAU) / 3;
        const rx = base * (0.34 + i * 0.055 + s.bass * 0.012);
        ctx.globalAlpha = 0.16 + s.mid * 0.2;
        ctx.strokeStyle = s.palette.colors[(i + 2) % s.palette.colors.length];
        ctx.lineWidth = 0.8;
        ctx.setLineDash([3, 7]);
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, rx * (0.2 + i * 0.04), angle * 0.45, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        const node = V.polar(cx, cy, rx, angle);
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = s.palette.colors[(i + 5) % s.palette.colors.length];
        ctx.beginPath();
        ctx.arc(node[0], node[1], 2 + s.pulse * 2, 0, TAU);
        ctx.fill();
      }

      // Vertices first (edges over them).
      for (let i = 0; i < projected.length; i++) {
        const p = projected[i];
        const depth = V.clamp((p.z + 1.6) / 3.2, 0, 1);
        ctx.globalAlpha = 0.35 + depth * 0.55;
        ctx.fillStyle = depth > 0.7 ? s.palette.white : s.palette.c1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.2 + depth * 2 + s.pulse * 0.8, 0, TAU);
        ctx.fill();
      }

      for (let a = 0; a < 16; a++) {
        for (let b = a + 1; b < 16; b++) {
          const diff = a ^ b;
          if (diff !== 1 && diff !== 2 && diff !== 4 && diff !== 8) continue;
          const p1 = projected[a];
          const p2 = projected[b];
          const depth = V.clamp((p1.z + p2.z + 2.8) / 5.6, 0, 1);
          const color = depth > 0.62 ? s.palette.c1 : depth > 0.36 ? s.palette.c4 : s.palette.c3;
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.16 + depth * 0.64;
          ctx.lineWidth = 0.65 + depth * 1.5;
          ctx.shadowColor = color;
          ctx.shadowBlur = 0;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      }

      // Inner tesseract core, projected at half scale and counter-rotated.
      const inner = projected.map(function (p, i) {
        const wobble = Math.sin(s.time * 0.9 + i) * base * 0.004;
        return {
          x: cx + (p.x - cx) * 0.48 + wobble,
          y: cy + (p.y - cy) * 0.48 - wobble * 0.6,
          z: p.z * 1.1
        };
      });
      for (let a = 0; a < 16; a++) {
        for (let b = a + 1; b < 16; b++) {
          const diff = a ^ b;
          if (diff !== 1 && diff !== 2 && diff !== 4 && diff !== 8) continue;
          const p1 = inner[a];
          const p2 = inner[b];
          ctx.strokeStyle = (a + b) % 3 === 0 ? s.palette.c7 : s.palette.c2;
          ctx.globalAlpha = 0.18 + s.mid * 0.22;
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      }
      for (let i = 0; i < inner.length; i++) {
        ctx.fillStyle = s.palette.c7;
        ctx.globalAlpha = 0.42 + s.pulse * 0.2;
        ctx.beginPath();
        ctx.arc(inner[i].x, inner[i].y, 1.2, 0, TAU);
        ctx.fill();
      }

      // Vertex-axis crosshair.
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = s.palette.c8;
      ctx.setLineDash([3, 8]);
      ctx.beginPath();
      ctx.moveTo(cx - base * 0.29, cy);
      ctx.lineTo(cx + base * 0.29, cy);
      ctx.moveTo(cx, cy - base * 0.29);
      ctx.lineTo(cx, cy + base * 0.29);
      ctx.stroke();
      ctx.setLineDash([]);

      // 4D depth core.
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, base * 0.12);
      core.addColorStop(0, V.hsla(s.palette.h1, 100, 84, 0.42 + s.bass * 0.3));
      core.addColorStop(1, "transparent");
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, base * 0.12, 0, TAU);
      ctx.fill();

      ctx.font = "600 " + Math.max(7, Math.round(base * 0.009)) + "px Consolas, monospace";
      ctx.fillStyle = V.hsla(s.palette.h1, 100, 78, 0.34);
      ctx.textAlign = "center";
      ctx.fillText("4D TESSERACT  //  W-AXIS ROTATION", cx, cy + base * 0.34);
      ctx.fillStyle = V.hsla(s.palette.h4, 100, 78, 0.26);
      ctx.fillText("XY  ZW  XW  YZ", cx, cy + base * 0.37);
      ctx.restore();
    }
  };

  /* ============================================================
     15 — CHECKER WARP
     ============================================================ */
  const CheckerWarp = {
    id: 15,
    name: "Damero Warp",
    draw: function (ctx, s) {
      const w = s.w;
      const h = s.h;
      const cx = s.cx;
      const cy = s.cy;
      const base = Math.min(w, h);
      const maxR = Math.hypot(w, h) * 0.58;
      const time = s.time;
      const q = s.quality == null ? 1 : s.quality;

      const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
      bg.addColorStop(0, V.hsl(s.palette.h + 246, 64, 6.5));
      bg.addColorStop(0.58, V.hsl(s.palette.h + 270, 68, 3.3));
      bg.addColorStop(1, s.palette.bgDeep);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      glowSpot(ctx, cx - maxR * 0.3, cy + maxR * 0.18, maxR * 0.8, s.palette.c4, 0.06);
      glowSpot(ctx, cx + maxR * 0.32, cy - maxR * 0.16, maxR * 0.7, s.palette.c6, 0.05);

      const cols = q < 0.65 ? 16 : 20;
      const rows = q < 0.65 ? 12 : 14;
      const marginX = w * 0.16;
      const marginY = h * 0.18;
      const left = -marginX;
      const top = -marginY;
      const gridW = w + marginX * 2;
      const gridH = h + marginY * 2;

      function warpPoint(x, y) {
        const dx = (x - cx) / maxR;
        const dy = (y - cy) / maxR;
        const radius = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);
        const bulge =
          s.bass * 0.34 * Math.exp(-radius * radius * 2.3) +
          s.pulse * 0.035 * Math.exp(-radius * radius * 4);
        const ripple = Math.sin(radius * 10.5 - time * 2.15) * (0.006 + s.mid * 0.055) * Math.min(1, radius * 1.4);
        const swirl = Math.sin(angle * 4 + time * 0.42) * s.bass * 0.038 * Math.min(1, radius);
        const k = 1 + bulge + ripple + swirl;
        return [
          cx + dx * maxR * k,
          cy + dy * maxR * k * (0.96 + Math.sin(time * 0.23) * 0.02)
        ];
      }

      const points = [];
      for (let r = 0; r <= rows; r++) {
        const row = [];
        const y = top + (r / rows) * gridH;
        for (let c = 0; c <= cols; c++) {
          const x = left + (c / cols) * gridW;
          row.push(warpPoint(x, y));
        }
        points.push(row);
      }

      // Cell fills: a checkerboard bent by the low-frequency bass lens.
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p0 = points[r][c];
          const p1 = points[r][c + 1];
          const p2 = points[r + 1][c + 1];
          const p3 = points[r + 1][c];
          const midX = (p0[0] + p2[0]) * 0.5;
          const midY = (p0[1] + p2[1]) * 0.5;
          const distance = Math.hypot(midX - cx, midY - cy) / maxR;
          const alt = (r + c) % 2 === 0;
          if (!alt) continue;
          const wave = 0.5 + 0.5 * Math.sin(distance * 8 - time * 1.6);
          const cellColor = s.palette.colors[V.mod(r * 3 + c + Math.floor(s.beatInt), s.palette.colors.length)];
          ctx.beginPath();
          ctx.moveTo(p0[0], p0[1]);
          ctx.lineTo(p1[0], p1[1]);
          ctx.lineTo(p2[0], p2[1]);
          ctx.lineTo(p3[0], p3[1]);
          ctx.closePath();
          ctx.fillStyle = cellColor;
          ctx.globalAlpha = 0.075 + s.bass * 0.055 + wave * 0.025;
          ctx.fill();
        }
      }

      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // Grid lines (stronger every few divisions).
      for (let r = 0; r <= rows; r++) {
        const row = points[r];
        ctx.beginPath();
        row.forEach(function (p, i) {
          if (i === 0) ctx.moveTo(p[0], p[1]);
          else ctx.lineTo(p[0], p[1]);
        });
        ctx.globalAlpha = 0.12 + s.bass * 0.1 + (r % 4 === 0 ? 0.08 : 0);
        ctx.strokeStyle =
          r % 4 === 0
            ? s.palette.colors[V.mod(r + Math.floor(s.beatInt), s.palette.colors.length)]
            : s.palette.c3;
        ctx.lineWidth = r % 4 === 0 ? 1 : 0.55;
        ctx.stroke();
      }
      for (let c = 0; c <= cols; c++) {
        ctx.beginPath();
        for (let r = 0; r <= rows; r++) {
          const p = points[r][c];
          if (r === 0) ctx.moveTo(p[0], p[1]);
          else ctx.lineTo(p[0], p[1]);
        }
        ctx.globalAlpha = 0.1 + s.mid * 0.1 + (c % 4 === 0 ? 0.07 : 0);
        ctx.strokeStyle =
          c % 4 === 0
            ? s.palette.colors[V.mod(c + 3 + Math.floor(s.beatInt), s.palette.colors.length)]
            : s.palette.c4;
        ctx.lineWidth = c % 4 === 0 ? 0.95 : 0.5;
        ctx.stroke();
      }

      // Bright scanning meridian, travelling through the warped field.
      const scanAngle = time * 0.24;
      ctx.beginPath();
      for (let r = 0; r <= 100; r++) {
        const radius = (r / 100) * maxR * 1.1;
        const p = V.polar(cx, cy, radius, scanAngle + Math.sin(radius * 0.012 + time) * 0.12);
        if (r === 0) ctx.moveTo(p[0], p[1]);
        else ctx.lineTo(p[0], p[1]);
      }
      ctx.globalAlpha = 0.24 + s.mid * 0.22;
      ctx.strokeStyle = s.palette.c1;
      ctx.lineWidth = 1.3;
      ctx.shadowColor = s.palette.c1;
      ctx.shadowBlur = 15;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Analogue fisheye reticle.
      const lensR = base * (0.15 + s.bass * 0.018 + s.pulse * 0.016);
      glowSpot(ctx, cx, cy, lensR * 1.8, s.palette.c5, 0.09 + s.bass * 0.08);
      for (let i = 0; i < 5; i++) {
        ctx.globalAlpha = 0.27 - i * 0.04 + s.bass * 0.08;
        ctx.strokeStyle = s.palette.colors[(i + 2) % s.palette.colors.length];
        ctx.lineWidth = i === 0 ? 1.2 : 0.7;
        ctx.beginPath();
        ctx.arc(cx, cy, lensR * (1 + i * 0.3), 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.22 + s.pulse * 0.18;
      ctx.strokeStyle = s.palette.c2;
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * TAU + time * 0.08;
        const p1 = V.polar(cx, cy, lensR * 0.8, angle);
        const p2 = V.polar(cx, cy, lensR * 1.2, angle);
        ctx.strokeStyle = s.palette.colors[i % s.palette.colors.length];
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.24;
      ctx.beginPath();
      segmentRingPath(ctx, cx, cy, lensR * 1.55, 24, 0.55, -time * 0.12);
      ctx.strokeStyle = s.palette.c7;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Floating shards around the lens.
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * TAU + time * 0.03;
        const radius = lensR * (1.8 + (i % 3) * 0.28);
        const p = V.polar(cx, cy, radius, angle);
        const size = base * (0.005 + (i % 2) * 0.005);
        ctx.beginPath();
        starPath(ctx, p[0], p[1], size * 2, size * 0.65, 4, angle);
        ctx.fillStyle = s.palette.colors[(i + 4) % s.palette.colors.length];
        ctx.globalAlpha = 0.35 + s.pulse * 0.15;
        ctx.fill();
      }
      ctx.restore();

      // Beat glow and soft edge falloff.
      if (s.pulse > 0.015) {
        const bloom = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
        bloom.addColorStop(0, V.hsla(s.palette.h1, 100, 65, s.pulse * 0.08));
        bloom.addColorStop(0.55, "transparent");
        bloom.addColorStop(1, "transparent");
        ctx.fillStyle = bloom;
        ctx.fillRect(0, 0, w, h);
      }
      const edge = ctx.createRadialGradient(cx, cy, base * 0.18, cx, cy, maxR);
      edge.addColorStop(0, "transparent");
      edge.addColorStop(0.68, "transparent");
      edge.addColorStop(1, "rgba(0,0,0,0.48)");
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);

      V.drawScanlines(ctx, w, h, 0.08, Math.floor(time * 24));
      void cy;
    }
  };

  /* ============================================================
     16 — NEON HUD RINGS
     ============================================================ */
  const NeonHud = {
    id: 16,
    name: "Anillos de Neón",
    draw: function (ctx, s) {
      const w = s.w;
      const h = s.h;
      const cx = s.cx;
      const cy = s.cy;
      const base = Math.min(w, h);
      const q = s.quality == null ? 1 : s.quality;
      radialBackdrop(
        ctx,
        s,
        V.hsla(s.palette.h4, 100, 48, 0.09 + s.mid * 0.07),
        s.palette.bgDeep,
        1
      );
      glowSpot(ctx, cx, cy, base * 0.42, s.palette.c3, 0.06 + s.bass * 0.05);
      glowSpot(ctx, cx - base * 0.2, cy + base * 0.16, base * 0.3, s.palette.c6, 0.04);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 30; i++) {
        ctx.globalAlpha = 0.08 + V.hash(i, 5) * 0.25;
        ctx.fillStyle = s.palette.colors[i % s.palette.colors.length];
        ctx.fillRect(V.hash(i, 7) * w, V.hash(i, 11) * h, 1.2, 1.2);
      }
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const frac = s.beatFrac;
      const lock = V.easeOutQuart(frac);
      const stepRot = Math.floor(s.beat) * 0.28;

      const ringSegments = function (count) {
        return q < 0.65 ? Math.max(8, Math.round(count * 0.65)) : count;
      };
      const rings = [
        { radius: 0.43, width: 1.5, segments: ringSegments(36), gap: 0.38, dir: 1, start: 0.4, color: s.palette.c1 },
        { radius: 0.36, width: 2.4, segments: ringSegments(18), gap: 0.54, dir: -1, start: -0.2, color: s.palette.c4 },
        { radius: 0.29, width: 1, segments: ringSegments(72), gap: 0.65, dir: 1, start: 1.3, color: s.palette.c3 },
        { radius: 0.205, width: 3, segments: 8, gap: 0.72, dir: -1, start: 0.9, color: s.palette.c2 },
        { radius: 0.135, width: 1.2, segments: ringSegments(24), gap: 0.42, dir: 1, start: 2.2, color: s.palette.c5 },
        { radius: 0.315, width: 0.8, segments: ringSegments(48), gap: 0.77, dir: -1, start: 0.1, color: s.palette.c7 }
      ];

      rings.forEach(function (ring, index) {
        const radius = base * ring.radius * (1 + s.bass * 0.018 + s.pulse * 0.01);
        const step = TAU / ring.segments;
        const rotation =
          ring.start +
          ring.dir * (stepRot * (index % 2 === 0 ? 1 : 0.7) + lock * 0.3 * ring.dir) +
          s.time * ring.dir * (0.015 + index * 0.004);

        // Cheap neon halo: one wide translucent circle per ring, no shadow.
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = Math.max(5, ring.width * 5);
        ctx.globalAlpha = 0.045 + s.pulse * 0.025;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, TAU);
        ctx.stroke();

        ctx.lineWidth = ring.width;
        ctx.globalAlpha = 0.55 - index * 0.055 + s.pulse * 0.12;
        ctx.beginPath();
        for (let i = 0; i < ring.segments; i++) {
          const start = rotation + i * step;
          const end = start + step * (1 - ring.gap);
          ctx.moveTo(cx + Math.cos(start) * radius, cy + Math.sin(start) * radius);
          ctx.arc(cx, cy, radius, start, end);
        }
        ctx.stroke();
      });

      // Circular waveform ribbon riding between the outer rings.
      const wave = s.waveform;
      const circularSamples = q < 0.65 ? 72 : 128;
      const waveRadius = base * 0.398;
      ctx.beginPath();
      for (let i = 0; i <= circularSamples; i++) {
        const p = i / circularSamples;
        const wi = wave && wave.length ? Math.floor(p * (wave.length - 1)) : 0;
        const amplitude = wave && wave.length ? ((wave[wi] - 128) / 128) * base * 0.022 * (0.45 + s.bass) : 0;
        const angle = p * TAU + s.time * 0.03;
        const r = waveRadius + amplitude;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = s.palette.c7;
      ctx.globalAlpha = 0.28 + s.mid * 0.22;
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Radial spectrum crown.
      const spectrum = s.spectrum;
      const spikes = q < 0.65 ? 36 : 60;
      for (let i = 0; i < spikes; i++) {
        const p = i / spikes;
        const value = spectrum && spectrum.length ? spectrum[Math.floor(Math.pow(p, 1.5) * spectrum.length * 0.55)] / 255 : 0;
        const angle = p * TAU - Math.PI * 0.5 + s.time * 0.02;
        const r1 = base * 0.455;
        const r2 = r1 + base * (0.008 + value * 0.045);
        const a = V.polar(cx, cy, r1, angle);
        const b = V.polar(cx, cy, r2, angle);
        ctx.strokeStyle = s.palette.colors[i % s.palette.colors.length];
        ctx.globalAlpha = 0.16 + value * 0.5;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      }
      const tickCount = q < 0.65 ? 48 : 72;
      const tickRadius = base * 0.48;
      for (let pass = 0; pass < 2; pass++) {
        const majorPass = pass === 0;
        ctx.strokeStyle = majorPass ? s.palette.c2 : s.palette.c4;
        ctx.globalAlpha = majorPass ? 0.48 : 0.18;
        ctx.lineWidth = majorPass ? 1.1 : 0.55;
        ctx.beginPath();
        for (let i = 0; i < tickCount; i++) {
          const major = i % 6 === 0;
          if (major !== majorPass) continue;
          const angle = (i / tickCount) * TAU + s.time * 0.012;
          const inner = tickRadius - base * (major ? 0.018 : 0.009);
          const outer = tickRadius;
          const a = V.polar(cx, cy, inner, angle);
          const b = V.polar(cx, cy, outer, angle);
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
        }
        ctx.stroke();
      }

      // Cardinal arcs — one combined path.
      ctx.globalAlpha = 0.65 + s.pulse * 0.2;
      ctx.strokeStyle = s.palette.c1;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const start = i * (TAU / 4) - 0.12;
        ctx.moveTo(cx + Math.cos(start) * base * 0.486, cy + Math.sin(start) * base * 0.486);
        ctx.arc(cx, cy, base * 0.486, start, i * (TAU / 4) + 0.12);
      }
      ctx.stroke();

      // Central reticle.
      const centerR = base * (0.07 + s.pulse * 0.008);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = s.palette.c1;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, centerR, 0, TAU);
      ctx.moveTo(cx + centerR * 0.46, cy);
      ctx.arc(cx, cy, centerR * 0.46, 0, TAU);
      ctx.moveTo(cx - centerR * 1.45, cy);
      ctx.lineTo(cx + centerR * 1.45, cy);
      ctx.moveTo(cx, cy - centerR * 1.45);
      ctx.lineTo(cx, cy + centerR * 1.45);
      ctx.stroke();

      // Rotating diamond.
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s.time * 0.22 + s.beat * 0.05);
      ctx.globalAlpha = 0.36 + s.bass * 0.26;
      ctx.strokeStyle = s.palette.c5;
      ctx.beginPath();
      ctx.moveTo(0, -centerR * 0.8);
      ctx.lineTo(centerR * 0.8, 0);
      ctx.lineTo(0, centerR * 0.8);
      ctx.lineTo(-centerR * 0.8, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Arc brackets around text.
      ctx.globalAlpha = 0.34;
      ctx.strokeStyle = s.palette.c2;
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * TAU + s.time * 0.04;
        const r1 = base * 0.51;
        const r2 = base * 0.53;
        ctx.beginPath();
        ctx.arc(cx, cy, r1, angle, angle + 0.13);
        ctx.arc(cx, cy, r2, angle + 0.13, angle, true);
        ctx.closePath();
        ctx.stroke();
      }

      // Outer pod arcs and cardinal diamond markers.
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * TAU + s.time * 0.02;
        ctx.beginPath();
        ctx.arc(cx, cy, base * 0.535, angle, angle + 0.06);
        ctx.strokeStyle = s.palette.colors[(i + 2) % s.palette.colors.length];
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 2;
        ctx.stroke();
        if (i % 2 === 0) {
          const p = V.polar(cx, cy, base * 0.535, angle + 0.03);
          ctx.save();
          ctx.translate(p[0], p[1]);
          ctx.rotate(angle);
          ctx.beginPath();
          starPath(ctx, 0, 0, base * 0.012, base * 0.004, 4, 0);
          ctx.fillStyle = s.palette.colors[i % s.palette.colors.length];
          ctx.globalAlpha = 0.55;
          ctx.fill();
          ctx.restore();
        }
      }

      // Horizontal scan split.
      const scanY = cy + Math.sin(s.time * 0.9) * base * 0.2;
      const scanGradient = ctx.createLinearGradient(cx - base * 0.5, 0, cx + base * 0.5, 0);
      scanGradient.addColorStop(0, "transparent");
      scanGradient.addColorStop(0.5, s.palette.c2);
      scanGradient.addColorStop(1, "transparent");
      ctx.strokeStyle = scanGradient;
      ctx.globalAlpha = 0.25 + s.pulse * 0.2;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - base * 0.49, scanY);
      ctx.lineTo(cx + base * 0.49, scanY);
      ctx.stroke();
      ctx.restore();

      // Interface labels.
      ctx.save();
      const font = Math.max(8, Math.round(base * 0.011));
      ctx.font = "600 " + font + "px Consolas, monospace";
      ctx.fillStyle = V.hsla(s.palette.h1, 100, 76, 0.55);
      ctx.textAlign = "center";
      ctx.fillText("V I S U A L E X   //   S Y N C   " + String(Math.abs(s.beatInt)).padStart(3, "0"), cx, cy + base * 0.61);
      ctx.fillStyle = V.hsla(s.palette.h4, 100, 72, 0.38);
      ctx.font = "600 " + Math.max(7, font - 2) + "px Consolas, monospace";
      ctx.fillText("4/4  ·  " + V.formatBpm(s.bpm) + " BPM  ·  LOCK " + (s.beatFrac < 0.16 ? "ON" : "SYNC"), cx, cy + base * 0.65);
      ctx.restore();
    }
  };

  const SCENES = [
    VectorTunnel,
    RadarWaves,
    MirrorEq,
    Kaleidoscope,
    Starfield,
    GlitchScanlines,
    WireSphere,
    DdrArrows,
    MatrixRain,
    SpiralArcs,
    Oscilloscope,
    Synthwave,
    Fireworks,
    Hypercube,
    CheckerWarp,
    NeonHud
  ];

  /* ============================================================
     SCENE DIRECTOR
     ============================================================ */
  class SceneDirector {
    constructor() {
      this.currentIndex = -1;
      this.currentScene = null;
      this.hue = 194;
      this.palette = V.makePalette(this.hue);
      this.fade = 0;
      this.flash = 0;
      this.changes = 0;
    }

    get sceneName() {
      return this.currentScene ? this.currentScene.name : "Ambient";
    }

    change(state) {
      let next = Math.floor(Math.random() * SCENES.length);
      if (SCENES.length > 1) {
        let guard = 0;
        while (next === this.currentIndex && guard < 20) {
          next = Math.floor(Math.random() * SCENES.length);
          guard++;
        }
        if (next === this.currentIndex) next = (next + 1) % SCENES.length;
      }

      this.currentIndex = next;
      this.currentScene = SCENES[next];
      this.hue = (this.hue + 137.508 + V.rand(-17, 17) + 360) % 360;
      this.palette = V.makePalette(this.hue);
      this.fade = 0;
      this.flash = 1;
      this.changes++;
      state.palette = this.palette;
      state.sceneIndex = this.currentIndex;
      if (typeof this.currentScene.enter === "function") {
        this.currentScene.enter(state);
      }
      return this.currentScene;
    }

    update(dt) {
      this.fade = Math.min(1, this.fade + dt * 4.6);
      this.flash = Math.max(0, this.flash - dt * 4.2);
    }

    clear() {
      this.currentIndex = -1;
      this.currentScene = null;
      this.fade = 0;
      this.flash = 0;
    }

    draw(ctx, state, alpha) {
      if (!this.currentScene) return;
      ctx.save();
      ctx.globalAlpha = V.clamp(alpha * this.fade, 0, 1);
      this.currentScene.draw(ctx, state);
      ctx.restore();
    }
  }

  /* ============================================================
     AMBIENT / REST STATE
     ============================================================ */
  class AmbientRenderer {
    draw(ctx, state) {
      const w = state.w;
      const h = state.h;
      const cx = state.cx;
      const cy = state.cy;
      const base = Math.min(w, h);
      const t = state.ambientTime;
      const bass = state.bass || 0;
      const pulse = state.pulse || 0;
      const pal = state.palette || V.makePalette(194);
      const q = state.quality == null ? 1 : state.quality;

      const bg = ctx.createRadialGradient(cx, h * 0.52, 0, cx, h * 0.52, Math.max(w, h) * 0.78);
      bg.addColorStop(0, V.hsl(pal.h + 222, 45, 8));
      bg.addColorStop(0.5, V.hsl(pal.h + 238, 54, 3.6));
      bg.addColorStop(1, pal.bgDeep);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle star dust.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      glowSpot(ctx, cx - w * 0.2, cy * 0.82, base * 0.62, pal.c4, 0.045 + bass * 0.03);
      glowSpot(ctx, cx + w * 0.24, cy * 0.7, base * 0.5, pal.c7, 0.035);
      glowSpot(ctx, cx, cy * 0.92, base * 0.3, pal.c2, 0.05 + bass * 0.04);
      const dustCount = q < 0.65 ? 34 : 54;
      for (let i = 0; i < dustCount; i++) {
        const x = V.hash(i, 2) * w;
        const y = V.hash(i, 9) * h;
        const twinkle = 0.5 + Math.sin(t * (0.3 + V.hash(i, 4) * 0.7) + i) * 0.5;
        ctx.globalAlpha = 0.04 + twinkle * 0.12;
        ctx.fillStyle = i % 9 === 0 ? pal.c2 : i % 13 === 0 ? pal.c7 : pal.c1;
        ctx.fillRect(x, y, 1, 1);
      }

      // Coloured horizon filament.
      const horizon = h * 0.6;
      const horizonGradient = ctx.createLinearGradient(0, 0, w, 0);
      horizonGradient.addColorStop(0, "transparent");
      horizonGradient.addColorStop(0.22, pal.c4);
      horizonGradient.addColorStop(0.5, pal.c7);
      horizonGradient.addColorStop(0.78, pal.c6);
      horizonGradient.addColorStop(1, "transparent");
      ctx.globalAlpha = 0.12 + pulse * 0.08;
      ctx.strokeStyle = horizonGradient;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, horizon);
      ctx.lineTo(w, horizon);
      ctx.stroke();

      // Faint perspective floor grid.
      const scroll = V.fract(t * 0.055);
      ctx.globalAlpha = 0.1 + bass * 0.11 + pulse * 0.03;
      ctx.strokeStyle = pal.c4;
      ctx.lineWidth = 0.6;
      for (let i = 0; i < 15; i++) {
        const p = V.fract(i / 15 + scroll);
        const y = horizon + Math.pow(p, 2.35) * (h - horizon) * 1.15;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * (w * 0.018), horizon);
        ctx.lineTo(cx + i * (w * 0.16), h * 1.05);
        ctx.stroke();
      }

      // Slow concentric rings.
      for (let i = 0; i < 5; i++) {
        const phase = V.fract(t * 0.035 + i / 5);
        const radius = base * (0.06 + phase * 0.44);
        ctx.globalAlpha = (1 - phase) * (0.055 + bass * 0.06);
        ctx.strokeStyle = pal.colors[(i + 2) % pal.colors.length];
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(cx, cy * 0.92, radius, 0, TAU);
        ctx.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * TAU + t * 0.03;
        const p = V.polar(cx, cy * 0.92, base * 0.19, angle);
        ctx.globalAlpha = 0.08 + bass * 0.1 + (i % 3) * 0.02;
        ctx.fillStyle = pal.colors[i % pal.colors.length];
        ctx.beginPath();
        ctx.arc(p[0], p[1], 1.2, 0, TAU);
        ctx.fill();
      }

      // Soft bass core.
      const coreR = base * (0.15 + bass * 0.03 + pulse * 0.01);
      const core = ctx.createRadialGradient(cx, cy * 0.92, 0, cx, cy * 0.92, coreR);
      core.addColorStop(0, V.hsla(pal.h1, 100, 65, 0.045 + bass * 0.075));
      core.addColorStop(0.45, V.hsla(pal.h4, 100, 55, 0.025));
      core.addColorStop(1, "transparent");
      ctx.globalAlpha = 1;
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy * 0.92, coreR, 0, TAU);
      ctx.fill();

      // Wire hexagon marker.
      ctx.save();
      ctx.translate(cx, cy * 0.92);
      ctx.rotate(t * 0.04);
      ctx.globalAlpha = 0.1 + bass * 0.12;
      ctx.strokeStyle = pal.c1;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      polygonPath(ctx, 0, 0, base * (0.09 + pulse * 0.01), 6, 0, 0.04, t);
      ctx.stroke();
      ctx.restore();

      // Horizontal signal scan.
      ctx.globalAlpha = 0.09;
      ctx.strokeStyle = pal.c2;
      ctx.lineWidth = 0.7;
      const scanY = V.mod(t * 0.03, 1) * h;
      ctx.beginPath();
      ctx.moveTo(0, scanY);
      ctx.lineTo(w, scanY);
      ctx.stroke();
      ctx.restore();
    }
  }

  V.SCENES = SCENES;
  V.SceneDirector = SceneDirector;
  V.AmbientRenderer = AmbientRenderer;
})();
