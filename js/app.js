/* ============================================================
   VisualEX Player — application orchestrator
   ============================================================ */
(function () {
  "use strict";

  const V = window.VisualEX;
  const QUALITY_LEVELS = [
    { scale: 1.0, quality: 1.0 },
    { scale: 0.85, quality: 0.88 },
    { scale: 0.72, quality: 0.76 },
    { scale: 0.6, quality: 0.64 },
    { scale: 0.5, quality: 0.52 },
    { scale: 0.42, quality: 0.46 },
    { scale: 0.34, quality: 0.38 }
  ];
  const TARGET_MIN_FPS = 58;
  const MAX_BASE_DPR = 1.5;

  const $ = function (id) {
    return document.getElementById(id);
  };

  const els = {
    canvas: $("stage"),
    idleScreen: $("idle-screen"),
    idleAudioBtn: $("idle-audio-btn"),
    idleChartBtn: $("idle-chart-btn"),
    idleDemoBtn: $("idle-demo-btn"),
    audioInput: $("audio-input"),
    chartInput: $("chart-input"),
    loadAudioBtn: $("load-audio-btn"),
    loadChartBtn: $("load-chart-btn"),
    playBtn: $("play-btn"),
    playIcon: $("play-icon"),
    transportOverlay: $("transport-overlay"),
    transportIcon: document.querySelector(".transport-icon"),
    transportLabel: $("transport-label"),
    centerTitle: $("center-title"),
    centerTitleText: $("center-title-text"),
    centerTitleArtist: $("center-title-artist"),
    seek: $("seek"),
    timeNow: $("time-now"),
    timeTotal: $("time-total"),
    markStart: $("mark-start"),
    markEnd: $("mark-end"),
    difficultySelect: $("difficulty-select"),
    qualitySelect: $("quality-select"),
    offsetValue: $("offset-value"),
    offsetReset: $("offset-reset"),
    offsetButtons: Array.prototype.slice.call(document.querySelectorAll("[data-offset]")),
    trackHud: $("track-hud"),
    hudMode: $("hud-mode"),
    hudSource: $("hud-source"),
    hudTitle: $("hud-title"),
    hudArtist: $("hud-artist"),
    hudDifficulty: $("hud-difficulty"),
    hudBpmMini: $("hud-bpm-mini"),
    telBpm: $("tel-bpm"),
    telBeat: $("tel-beat"),
    telBar: $("tel-bar"),
    telState: $("tel-state"),
    telScene: $("tel-scene"),
    telFps: $("tel-fps"),
    energyFill: $("energy-fill"),
    deckStatusMode: $("deck-status-mode"),
    deckStatusChart: $("deck-status-chart"),
    audioFileLabel: $("audio-file-label"),
    chartFileLabel: $("chart-file-label"),
    dropOverlay: $("drop-overlay"),
    toast: $("toast"),
    loadingScreen: $("loading-screen"),
    loadingLabel: $("loading-label"),
    loadingBar: $("loading-bar"),
    controlDeck: $("control-deck"),
    liveDot: $("live-dot")
  };

  const S = {
    ctx: els.canvas.getContext("2d", { alpha: false, desynchronized: true }),
    audio: new V.AudioEngine(),
    freeClock: new V.FreeBeatClock(),
    director: new V.SceneDirector(),
    ambient: new V.AmbientRenderer(),
    w: 0,
    h: 0,
    cx: 0,
    cy: 0,
    dpr: 1,
    idlePalette: V.makePalette(194),
    quality: 1,
    qualityMode: "auto",
    perf: {
      level: 0,
      samples: [],
      fps: 60,
      lastRenderedAt: 0,
      lastSampledAt: 0,
      lastCheckAt: 0,
      lastQualityChange: 0,
      highSince: 0,
      lastUpgradeAt: 0,
      recoveryLocked: false
    },
    media: {
      audioFile: null,
      audioName: "",
      audioTitle: "",
      audioArtist: "",
      chartFile: null,
      chartName: "",
      sm: null,
      timeline: null,
      chartIndex: 0,
      activeChart: null,
      isDemo: false
    },
    demoLoading: false,
    demoFiles: null,
    timing: {
      firstTime: null,
      lastTime: null
    },
    titleOpacity: -1,
    manualOffsetMs: 0,
    phase: "IDLE",
    currentBeat: 0,
    currentBpm: 124,
    time: 0,
    sceneTime: 0,
    sceneBeat: 0,
    pulse: 0,
    sceneActive: false,
    sceneAlpha: 0,
    lastBar: null,
    lastBeatInt: null,
    hasStarted: false,
    scrubbing: false,
    scrubWasPlaying: false,
    lastPlayingState: false,
    autoHideTimer: null,
    toastTimer: null,
    loadingCount: 0,
    lastTelemetryAt: 0,
    lastFrame: performance.now(),
    ambientTime: 0,
    dragDepth: 0,
    endedOnce: false,
    endedAt: 0
  };

  S.audio.onEnded = function () {
    S.hasStarted = true;
    S.endedOnce = true;
    S.endedAt = performance.now();
    S.time = S.audio.duration;
    S.sceneAlpha = 0;
    S.director.clear();
    S.sceneActive = false;
    updateCenterTitle(true);
    updateTransportUI();
    updateTelemetry(true);
    updateProgress(true);
    showToast("FIN DE PISTA // la pista terminó");
  };

  function resizeCanvas() {
    const baseDpr = Math.min(window.devicePixelRatio || 1, MAX_BASE_DPR);
    const level = QUALITY_LEVELS[S.perf.level] || QUALITY_LEVELS[0];
    S.dpr = Math.max(0.4, baseDpr * level.scale);
    S.quality = level.quality;
    S.w = Math.max(1, window.innerWidth);
    S.h = Math.max(1, window.innerHeight);
    S.cx = S.w * 0.5;
    S.cy = S.h * 0.5;
    els.canvas.width = Math.max(1, Math.round(S.w * S.dpr));
    els.canvas.height = Math.max(1, Math.round(S.h * S.dpr));
    els.canvas.style.width = S.w + "px";
    els.canvas.style.height = S.h + "px";
    S.ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    S.ctx.imageSmoothingEnabled = true;
    refreshMarkers();
  }

  function applyQualityLevel(nextLevel) {
    const clamped = V.clamp(nextLevel, 0, QUALITY_LEVELS.length - 1);
    if (clamped === S.perf.level) return;
    S.perf.level = clamped;
    S.perf.samples.length = 0;
    S.perf.lastCheckAt = performance.now();
    resizeCanvas();
  }

  function setQualityMode(mode) {
    const nextMode = mode === "high" || mode === "performance" ? mode : "auto";
    S.qualityMode = nextMode;
    S.perf.samples.length = 0;
    S.perf.highSince = 0;
    S.perf.recoveryLocked = false;
    S.perf.lastUpgradeAt = 0;
    S.perf.lastCheckAt = performance.now();
    if (nextMode === "high") {
      applyQualityLevel(0);
    } else if (nextMode === "performance") {
      applyQualityLevel(4);
    }
    if (els.qualitySelect) els.qualitySelect.value = nextMode;
  }

  function hasChartTiming() {
    const chart = S.media.activeChart;
    return !!(
      S.media.timeline &&
      chart &&
      chart.firstNoteBeat !== null &&
      chart.lastNoteBeat !== null &&
      Number.isFinite(chart.firstNoteBeat) &&
      Number.isFinite(chart.lastNoteBeat)
    );
  }

  function currentPalette() {
    if (S.director.currentScene) return S.director.palette;
    return S.idlePalette;
  }

  function freePhaseInfo(bpm) {
    const duration = S.audio.duration || 0;
    const safeBpm = bpm > 0 ? bpm : 124;
    const beatSeconds = 60 / safeBpm;
    const totalBeats = duration / beatSeconds;
    const leadSeconds = 12 * beatSeconds;
    return {
      introBeat: 12,
      outroBeat: totalBeats - 12,
      introTime: leadSeconds,
      outroStart: Math.max(0, duration - leadSeconds)
    };
  }

  function evaluateTiming(playing) {
    const duration = S.audio.duration || 0;
    if (!S.audio.buffer || duration <= 0) {
      return {
        phase: "IDLE",
        beat: 0,
        bpm: 124,
        chart: false,
        firstTime: null,
        lastTime: null,
        anchorBeat: 0,
        outroStart: null
      };
    }

    const time = S.time;

    if (hasChartTiming()) {
      const timeline = S.media.timeline;
      const chart = S.media.activeChart;
      const firstTime = timeline.timeAtBeat(chart.firstNoteBeat, S.manualOffsetMs);
      const lastTime = timeline.timeAtBeat(chart.lastNoteBeat, S.manualOffsetMs);
      const beat = timeline.beatAtTime(time, S.manualOffsetMs);
      let phase;
      if (time < firstTime - 0.001) phase = "INTRO";
      else if (time <= lastTime + 0.001) phase = "ACTIVE";
      else phase = "OUTRO";

      return {
        phase: phase,
        beat: beat,
        bpm: timeline.bpmAtBeat(beat),
        chart: true,
        firstTime: firstTime,
        lastTime: lastTime,
        anchorBeat: chart.firstNoteBeat,
        outroStart: lastTime
      };
    }

    const beat = S.freeClock.update(time, S.audio.features, playing);
    const limits = freePhaseInfo(S.freeClock.bpm);
    let phase;
    if (beat < limits.introBeat) phase = "INTRO";
    else if (beat < limits.outroBeat) phase = "ACTIVE";
    else phase = "OUTRO";

    return {
      phase: phase,
      beat: beat,
      bpm: S.freeClock.bpm,
      chart: false,
      firstTime: limits.introTime,
      lastTime: limits.outroStart,
      anchorBeat: limits.introBeat,
      outroStart: limits.outroStart
    };
  }

  function sceneBar(beat, anchorBeat) {
    // VisualEX rotates its BGA every 2 measures of 4/4 = 8 quarter notes.
    return Math.floor((beat - anchorBeat) / 8 + 1e-7);
  }

  function updateCenterTitle(force) {
    let opacity = 0;
    if (S.audio.buffer) {
      const time = S.time;
      const first = Number.isFinite(S.timing.firstTime) ? S.timing.firstTime : null;
      const last = Number.isFinite(S.timing.lastTime) ? S.timing.lastTime : null;

      // Fade out as the first scene appears (slight overlap with its fade-in).
      if (first !== null) {
        if (time < first + 0.65) {
          opacity = Math.max(opacity, 1 - V.smoothstep(first - 0.9, first + 0.65, time));
        }
      } else if (S.phase === "INTRO") {
        opacity = 1;
      }

      // Fade back in while the last scene is fading out.
      if (last !== null) {
        if (time >= last) {
          opacity = Math.max(opacity, V.smoothstep(last, last + 1.8, time));
        }
      } else if (S.phase === "OUTRO") {
        opacity = 1;
      }

      // If the final note is right against the end of the file, keep a short
      // wall-clock post-roll so the credits still have time to appear.
      if (S.endedOnce) {
        const postRoll = V.smoothstep(0, 1.4, (performance.now() - S.endedAt) / 1000);
        opacity = Math.max(opacity, postRoll);
      }

      if (S.phase === "IDLE") opacity = 0;
      opacity = V.clamp(opacity, 0, 1);
    }

    if (force || Math.abs(opacity - S.titleOpacity) > 0.002) {
      S.titleOpacity = opacity;
      els.centerTitle.style.opacity = opacity.toFixed(3);
      els.centerTitle.setAttribute("aria-hidden", opacity > 0.05 ? "false" : "true");
    }
  }

  function update(dt, now) {
    const playing = S.audio.playing;
    S.audio.update();
    S.time = S.audio.getTime();

    const timing = evaluateTiming(playing);
    S.timing.firstTime = timing.firstTime;
    S.timing.lastTime = timing.lastTime;
    const previousPhase = S.phase;
    S.phase = timing.phase;
    S.currentBeat = timing.beat;
    S.currentBpm = timing.bpm;

    const phaseChanged = previousPhase !== timing.phase;

    if (timing.phase === "ACTIVE") {
      S.sceneTime = S.time;
      S.sceneBeat = timing.beat;
      const bar = sceneBar(timing.beat, timing.anchorBeat);
      if (!S.sceneActive || phaseChanged) {
        S.sceneActive = true;
        S.sceneAlpha = 1;
        S.director.change({ palette: S.director.palette });
        S.sceneIndex = S.director.currentIndex;
        S.lastBar = bar;
        updateTelemetry(true);
      } else if (S.lastBar === null) {
        S.lastBar = bar;
      } else if (bar !== S.lastBar) {
        S.director.change({ palette: S.director.palette });
        S.sceneIndex = S.director.currentIndex;
        S.lastBar = bar;
        updateTelemetry(true);
      }
    } else if (timing.phase === "OUTRO") {
      if (S.sceneActive && timing.outroStart !== null) {
        const fade = V.clamp(1 - (S.time - timing.outroStart) / 3.1, 0, 1);
        S.sceneAlpha = fade;
      } else {
        S.sceneAlpha = 0;
      }
    } else {
      if (S.director.currentScene) {
        S.director.clear();
      }
      S.sceneActive = false;
      S.sceneAlpha = 0;
      S.lastBar = null;
    }

    S.director.update(Math.min(0.08, dt));

    const beatInt = Math.floor(timing.beat + 1e-7);
    if (S.lastBeatInt === null) {
      S.lastBeatInt = beatInt;
    } else if (beatInt !== S.lastBeatInt) {
      S.lastBeatInt = beatInt;
      if (S.phase === "ACTIVE") S.pulse = 1;
      else if (S.phase === "INTRO") S.pulse = Math.max(S.pulse, 0.42);
    }

    if (S.phase === "ACTIVE" && S.audio.features.kick) {
      S.pulse = Math.max(S.pulse, S.audio.features.kickStrength * 0.32);
    }
    S.pulse = Math.max(0, S.pulse - dt * (S.phase === "INTRO" ? 3.2 : 4.6));
    updateCenterTitle();

    if (playing !== S.lastPlayingState) {
      S.lastPlayingState = playing;
      updateTransportUI();
    }

    if (now - S.lastTelemetryAt > 75) {
      S.lastTelemetryAt = now;
      updateTelemetry();
      updateProgress();
    }
  }

  function buildView(dt) {
    const f = S.audio.features;
    const outro = S.phase === "OUTRO";
    const reactive = outro ? V.clamp(S.sceneAlpha, 0, 1) : 1;
    const sceneBeat = outro ? S.sceneBeat : S.currentBeat;
    const beatInt = Math.floor(sceneBeat + 1e-7);
    return {
      w: S.w,
      h: S.h,
      cx: S.cx,
      cy: S.cy,
      dpr: S.dpr,
      time: outro ? S.sceneTime : S.time,
      dt: S.audio.playing && !outro ? Math.min(0.055, dt) : 0,
      ambientTime: S.ambientTime,
      beat: sceneBeat,
      beatInt: beatInt,
      beatFrac: V.fract(sceneBeat + 1e-7),
      bpm: S.currentBpm,
      pulse: outro ? 0 : S.pulse,
      quality: S.quality,
      bass: f.bass * reactive,
      lowMid: f.lowMid * reactive,
      mid: f.mid * reactive,
      high: f.high * reactive,
      air: f.air * reactive,
      energy: f.energy * reactive,
      brightness: f.brightness * reactive,
      kick: f.kick && reactive > 0.08,
      kickStrength: f.kickStrength * reactive,
      spectrum: S.audio.frequencyData,
      waveform: S.audio.waveformData,
      palette: currentPalette(),
      phase: S.phase,
      reactive: reactive,
      sceneIndex: S.sceneIndex,
      sceneAlpha: S.sceneAlpha
    };
  }

  function recordFramePerformance(now) {
    const perf = S.perf;
    if (perf.lastSampledAt) {
      const delta = now - perf.lastSampledAt;
      if (delta > 8 && delta < 250) {
        perf.samples.push(delta);
        if (perf.samples.length > 54) perf.samples.shift();
      }
    }
    perf.lastSampledAt = now;

    const monitoring =
      S.qualityMode === "auto" &&
      S.phase === "ACTIVE" &&
      S.audio.playing &&
      !S.scrubbing;
    if (!monitoring) {
      perf.samples.length = 0;
      perf.highSince = 0;
      perf.lastCheckAt = now;
      return;
    }

    if (now - perf.lastCheckAt < 550 || perf.samples.length < 14) return;

    let total = 0;
    for (let i = 0; i < perf.samples.length; i++) total += perf.samples[i];
    const averageMs = total / perf.samples.length;
    perf.fps = 1000 / averageMs;
    perf.lastCheckAt = now;

    if (
      perf.fps < TARGET_MIN_FPS &&
      perf.level < QUALITY_LEVELS.length - 1 &&
      now - perf.lastQualityChange > 650
    ) {
      const drop = perf.fps < 46 ? 4 : perf.fps < 52 ? 3 : perf.fps < 56 ? 2 : 1;
      perf.lastQualityChange = now;
      perf.highSince = 0;
      if (perf.lastUpgradeAt && now - perf.lastUpgradeAt < 20000) {
        perf.recoveryLocked = true;
      }
      applyQualityLevel(perf.level + drop);
      return;
    }

    if (perf.fps >= 59.2 && perf.level > 0 && !perf.recoveryLocked) {
      if (!perf.highSince) perf.highSince = now;
      if (now - perf.highSince > 9000 && now - perf.lastQualityChange > 10000) {
        perf.lastUpgradeAt = now;
        perf.lastQualityChange = now;
        perf.highSince = 0;
        applyQualityLevel(perf.level - 1);
      }
    } else {
      perf.highSince = 0;
    }
  }

  function render(dt) {
    const ctx = S.ctx;
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    ctx.clearRect(0, 0, S.w, S.h);

    const view = buildView(dt);
    S.ambient.draw(ctx, view);

    if (S.director.currentScene && S.sceneAlpha > 0.002) {
      const punch = 1 + S.pulse * 0.014 + (S.phase === "ACTIVE" ? view.bass * 0.0045 : 0);
      ctx.save();
      ctx.translate(S.cx, S.cy);
      ctx.scale(punch, punch);
      ctx.translate(-S.cx, -S.cy);
      S.director.draw(ctx, view, S.sceneAlpha);
      ctx.restore();

      // Beat shock-ring shared by every scene.
      if (S.phase === "ACTIVE" && S.pulse > 0.015) {
        const palette = currentPalette();
        const base = Math.min(S.w, S.h);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = S.pulse * 0.18;
        ctx.strokeStyle = palette.c1;
        ctx.lineWidth = 1.2 + S.pulse * 1.5;
        ctx.shadowColor = palette.c1;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(S.cx, S.cy, base * (0.08 + (1 - S.pulse) * 0.27), 0, V.TAU);
        ctx.stroke();
        ctx.globalAlpha = S.pulse * 0.035;
        ctx.fillStyle = palette.glow;
        ctx.fillRect(0, 0, S.w, S.h);
        ctx.restore();
      }

      // Scene switch flash.
      if (S.director.flash > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = S.director.flash * 0.065;
        ctx.fillStyle = currentPalette().c2;
        ctx.fillRect(0, 0, S.w, S.h);
        ctx.restore();
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    // On very high-refresh displays this keeps the effective working rate
    // above 60 fps without ever dropping below it (9 ms is shorter than a
    // 100 Hz interval, so 75/90/100 Hz panels keep rendering every frame).
    if (S.perf.lastRenderedAt && now - S.perf.lastRenderedAt < 9) {
      return;
    }
    const dt = Math.min(0.06, Math.max(0, (now - S.lastFrame) / 1000));
    S.lastFrame = now;
    S.perf.lastRenderedAt = now;
    S.ambientTime += dt;
    recordFramePerformance(now);
    if (!S.scrubbing) {
      update(dt, now);
    } else {
      S.audio.update();
      if (now - S.lastTelemetryAt > 75) {
        S.lastTelemetryAt = now;
        updateTelemetry();
        updateProgress();
      }
    }
    render(dt);
  }

  /* ---------------- transport / playback ---------------- */

  async function startPlayback() {
    if (!S.audio.buffer) {
      els.audioInput.click();
      return;
    }
    try {
      await S.audio.unlock();
    } catch (error) {
      // Audio unlock is best-effort; play() will report a blocked context.
    }
    if (S.audio.playing) return;
    if (S.audio.getTime() >= S.audio.duration - 0.05) {
      S.audio.seek(0);
      S.freeClock.seek(0);
      S.lastBeatInt = null;
      S.endedOnce = false;
      S.endedAt = 0;
    }
    try {
      await S.audio.play();
      S.hasStarted = true;
      S.lastBeatInt = null;
      S.endedOnce = false;
      S.endedAt = 0;
      updateTransportUI();
      updateTelemetry(true);
    } catch (error) {
      updateTransportUI();
      showToast(
        "El navegador bloqueó la reproducción. Pulsa PLAY para iniciar el audio.",
        true
      );
    }
  }

  function pausePlayback() {
    S.audio.pause();
    updateTransportUI();
    updateProgress(true);
    scheduleAutoHide();
  }

  function togglePlayback() {
    if (!S.audio.buffer) {
      els.audioInput.click();
      return;
    }
    if (S.audio.playing) pausePlayback();
    else startPlayback();
  }

  function seekTo(seconds) {
    if (!S.audio.buffer) return;
    const target = V.clamp(seconds, 0, S.audio.duration);
    S.audio.seek(target);
    S.time = S.audio.getTime();
    if (S.endedOnce && target < S.audio.duration - 0.05) {
      S.endedOnce = false;
      S.endedAt = 0;
    }
    if (!hasChartTiming()) {
      S.freeClock.seek(S.time);
    }
    S.lastBeatInt = null;
    S.pulse = 0;
    updateCenterTitle(true);
    updateProgress(true);
    updateTelemetry(true);
    updateTransportUI();
  }

  function updateTransportUI() {
    const loaded = !!S.audio.buffer;
    const playing = S.audio.playing;
    const ended = loaded && S.time >= S.audio.duration - 0.06 && !playing;

    els.playBtn.disabled = !loaded;
    els.seek.disabled = !loaded;
    els.playBtn.classList.toggle("is-playing", playing);
    els.playBtn.setAttribute("aria-label", playing ? "Pausar" : "Reproducir");
    els.playIcon.textContent = playing ? "❚❚" : "▶";
    document.body.classList.toggle("is-playing", playing);

    const showOverlay = loaded && !playing && !S.scrubbing;
    els.transportOverlay.classList.toggle("is-visible", showOverlay);
    if (showOverlay) {
      els.transportLabel.textContent = ended ? "REPLAY" : S.hasStarted ? "REANUDAR" : "PLAY";
      els.transportIcon.textContent = ended ? "↻" : "▶";
    }

    updateControlAvailability();
  }

  function updateControlAvailability() {
    const loaded = !!S.audio.buffer;
    const chartReady = hasChartTiming() || (S.media.activeChart && S.media.timeline);
    els.seek.disabled = !loaded;
    els.playBtn.disabled = !loaded;
    els.offsetButtons.forEach(function (button) {
      button.disabled = !chartReady;
    });
    els.offsetReset.disabled = !chartReady;
    els.difficultySelect.disabled = !(S.media.sm && S.media.sm.charts.length > 1);
  }

  function updateProgress(force) {
    const duration = S.audio.duration || 0;
    const time = S.audio.getTime();
    if (force || !S.scrubbing) {
      const pct = duration > 0 ? V.clamp((time / duration) * 100, 0, 100) : 0;
      els.seek.value = String(pct * 10);
      els.seek.style.setProperty("--progress", pct.toFixed(3) + "%");
    }
    els.timeNow.textContent = V.fmtTime(time);
    els.timeTotal.textContent = V.fmtTime(duration);
  }

  /* ---------------- telemetry / metadata ---------------- */

  function updateTelemetry(force) {
    const idle = S.phase === "IDLE" || !S.audio.buffer;
    const chart = hasChartTiming();
    const phase = idle ? "IDLE" : S.phase;

    els.telBpm.textContent = idle ? "---" : V.formatBpm(S.currentBpm);
    els.hudBpmMini.textContent = idle ? "-- BPM" : V.formatBpm(S.currentBpm) + " BPM";

    if (idle) {
      els.telBeat.textContent = "--.--";
      els.telBar.textContent = "--";
    } else {
      const beat = S.currentBeat;
      els.telBeat.textContent = (beat < 0 ? "-" : "") + Math.abs(beat).toFixed(2);
      const barBeat = V.mod(Math.floor(beat + 1e-7), 4) + 1;
      els.telBar.textContent = barBeat + "/4";
    }

    els.telState.textContent = phase;
    els.telState.className =
      phase === "ACTIVE"
        ? "state-active"
        : phase === "INTRO"
          ? "state-intro"
          : phase === "OUTRO"
            ? "state-outro"
            : "state-idle";

    let sceneText = "[--/16] Standby";
    if (S.director.currentScene && (S.phase === "ACTIVE" || S.phase === "OUTRO") && S.sceneAlpha > 0.01) {
      sceneText =
        "[" +
        String(S.director.currentIndex + 1).padStart(2, "0") +
        "/16] " +
        S.director.currentScene.name;
    } else if (S.phase === "INTRO") {
      sceneText = "[--/16] Ambient Intro";
    } else if (S.phase === "OUTRO") {
      sceneText = "[--/16] Ambient Outro";
    }
    els.telScene.textContent = sceneText;

    const energy = idle ? 0 : S.audio.features.energy;
    els.energyFill.style.width = (V.clamp(energy, 0, 1) * 100).toFixed(1) + "%";
    els.telFps.textContent =
      !idle && S.phase === "ACTIVE" && S.audio.playing
        ? Math.round(S.perf.fps) + " FPS"
        : "-- FPS";

    if (chart) {
      els.hudDifficulty.textContent =
        "CHART · " +
        (S.media.activeChart.difficulty || "UNKNOWN") +
        (S.media.activeChart.meter ? " " + S.media.activeChart.meter : "");
    } else if (S.audio.buffer) {
      els.hudDifficulty.textContent = "AUDIO REACTIVE";
    }
    void force;
  }

  function refreshMetadata() {
    const sm = S.media.sm;
    const chart = S.media.activeChart;
    const title =
      (sm && sm.title) ||
      S.media.audioTitle ||
      V.titleFromFilename(S.media.audioName) ||
      "VisualEX Player";
    const artist =
      (sm && sm.artist) ||
      S.media.audioArtist ||
      (S.media.audioName ? "ARTISTA DESCONOCIDO" : "Rhythm-Synced Visual Engine");

    els.hudTitle.textContent = title;
    els.hudArtist.textContent = artist;
    els.centerTitleText.textContent = title;
    els.centerTitleArtist.textContent = artist;
    if ("mediaSession" in navigator && "MediaMetadata" in window) {
      try {
        navigator.mediaSession.metadata = new window.MediaMetadata({
          title: title,
          artist: artist
        });
      } catch (error) {
        // Media Session is optional.
      }
    }
    document.title =
      title === "VisualEX Player"
        ? "VisualEX Player — Rhythm-Synced Visual Engine"
        : title + " — VisualEX Player";

    const isDemo = !!S.media.isDemo;
    document.title =
      title === "VisualEX Player"
        ? "VisualEX Player — Rhythm-Synced Visual Engine"
        : title + " — VisualEX Player";

    if (hasChartTiming()) {
      els.hudSource.textContent =
        (isDemo ? "DEMO · " : "") +
        (chart.type || "dance-single").toUpperCase() +
        " / " +
        (chart.difficulty || "CHART");
    } else if (S.audio.buffer) {
      els.hudSource.textContent = "FFT / AUTO BPM";
    } else {
      els.hudSource.textContent = "NO SIGNAL";
    }

    els.audioFileLabel.textContent = isDemo
      ? "Demo integrada"
      : S.media.audioName || "Cargar pista";
    els.chartFileLabel.textContent = isDemo
      ? "Chart demo"
      : S.media.chartName || "Opcional";

    if (hasChartTiming()) {
      const offset = sm ? sm.offset : 0;
      els.deckStatusMode.textContent = isDemo ? "DEMO · CHART SYNC" : "CHART SYNC · 4/4";
      els.deckStatusChart.textContent =
        (isDemo ? "SYSTEM RAVE · " : "") +
        (chart.difficulty || "Chart") +
        (chart.meter ? " " + chart.meter : "") +
        " · " +
        chart.noteCount +
        " NOTAS · SM OFFSET " +
        (offset >= 0 ? "+" : "") +
        offset.toFixed(3) +
        "s" +
        (sm && sm.stops && sm.stops.length ? " · " + sm.stops.length + " STOPS" : "");
      els.hudDifficulty.textContent =
        (isDemo ? "DEMO · " : "CHART · ") +
        (chart.difficulty || "UNKNOWN") +
        (chart.meter ? " " + chart.meter : "");
    } else if (sm && chart) {
      els.deckStatusMode.textContent = "CHART SIN NOTAS";
      els.deckStatusChart.textContent = "Modo audio reactivo forzado";
      els.hudDifficulty.textContent = "AUDIO REACTIVE";
    } else {
      els.deckStatusMode.textContent = "AUDIO REACTIVO LIBRE";
      els.deckStatusChart.textContent = "FFT + energía · intro/outro 12 beats · escenas cada 8 beats";
      els.hudDifficulty.textContent = "AUDIO REACTIVE";
    }

    els.hudMode.textContent = S.audio.buffer
      ? hasChartTiming()
        ? isDemo
          ? "DEMO MODE"
          : "CHART SYNC"
        : "FREE REACTIVE"
      : sm
        ? "CHART READY"
        : "STANDBY";

    updateControlAvailability();
    updateTelemetry(true);
  }

  function refreshMarkers() {
    const duration = S.audio.duration || 0;
    const chart = S.media.activeChart;
    const visible = hasChartTiming() && duration > 0;
    els.markStart.classList.toggle("is-visible", visible);
    els.markEnd.classList.toggle("is-visible", visible);
    if (!visible) {
      els.markStart.style.left = "0%";
      els.markEnd.style.left = "0%";
      return;
    }
    const first = S.media.timeline.timeAtBeat(chart.firstNoteBeat, S.manualOffsetMs);
    const last = S.media.timeline.timeAtBeat(chart.lastNoteBeat, S.manualOffsetMs);
    const startPct = V.clamp((first / duration) * 100, 0, 100);
    const endPct = V.clamp((last / duration) * 100, 0, 100);
    els.markStart.style.left = startPct.toFixed(3) + "%";
    els.markEnd.style.left = endPct.toFixed(3) + "%";
    els.markStart.title = "Inicio de pasos · " + V.fmtTime(first);
    els.markEnd.title = "Fin de pasos · " + V.fmtTime(last);
  }

  /* ---------------- file loading ---------------- */

  function showLoading(label) {
    S.loadingCount++;
    els.loadingLabel.textContent = label || "CARGANDO";
    els.loadingScreen.classList.add("is-active");
    els.loadingScreen.setAttribute("aria-hidden", "false");
  }

  function hideLoading() {
    S.loadingCount = Math.max(0, S.loadingCount - 1);
    if (S.loadingCount === 0) {
      els.loadingScreen.classList.remove("is-active");
      els.loadingScreen.setAttribute("aria-hidden", "true");
    }
  }

  async function loadAudioFile(file, options) {
    if (!file) return;
    const opts = options || {};
    showLoading("DECODIFICANDO AUDIO");
    S.audio.pause();
    S.hasStarted = false;
    S.endedOnce = false;
    S.endedAt = 0;
    let autoPlay = false;
    try {
      const metadataPromise = V.AudioMetadata
        ? V.AudioMetadata.parseFile(file)
        : Promise.resolve({});
      const [buffer, metadata] = await Promise.all([
        S.audio.loadFile(file),
        metadataPromise
      ]);
      S.media.audioFile = file;
      S.media.audioName = file.name;
      S.media.audioTitle = opts.title || (metadata && metadata.title) || "";
      S.media.audioArtist = opts.artist || (metadata && metadata.artist) || "";
      S.media.isDemo = !!opts.demo;
      S.freeClock.reset(0);
      S.time = 0;
      S.timing.firstTime = null;
      S.timing.lastTime = null;
      S.titleOpacity = -1;
      S.lastBeatInt = null;
      S.lastBar = null;
      S.sceneActive = false;
      S.sceneAlpha = 0;
      S.director.clear();
      S.pulse = 0;
      document.body.classList.add("has-media");
      revealUI();
      refreshMetadata();
      refreshMarkers();
      updateProgress(true);
      updateTransportUI();
      if (!opts.silent) {
        showToast(
          "AUDIO LISTO // " + file.name + " · " + V.fmtTime(buffer.duration),
          false
        );
      }
      autoPlay = true;
    } catch (error) {
      S.media.audioFile = null;
      S.media.audioName = "";
      S.media.audioTitle = "";
      S.media.audioArtist = "";
      S.media.isDemo = false;
      document.body.classList.remove("has-media");
      refreshMetadata();
      updateTransportUI();
      showToast(
        "No se pudo decodificar el audio. Prueba con MP3, OGG o WAV compatible.",
        true
      );
      console.error(error);
    } finally {
      hideLoading();
    }
    if (autoPlay) {
      try {
        await startPlayback();
      } catch (error) {
        // startPlayback already reports blocked autoplay to the user.
      }
    }
  }

  async function startDemo() {
    if (S.demoLoading) return;
    if (!V.DemoTrack) {
      showToast("El generador de demo no está disponible.", true);
      return;
    }
    S.demoLoading = true;
    els.idleDemoBtn.disabled = true;
    try {
      await S.audio.unlock();
    } catch (error) {
      // The playback prompt remains available if the browser blocks audio.
    }
    showLoading("GENERANDO PISTA DEMO");
    await new Promise(function (resolve) {
      let settled = false;
      const finish = function () {
        if (settled) return;
        settled = true;
        resolve();
      };
      requestAnimationFrame(finish);
      setTimeout(finish, 120);
    });
    try {
      if (!S.demoFiles) S.demoFiles = V.DemoTrack.createFiles();
      const demo = S.demoFiles;
      await loadChartFile(demo.chartFile, { silent: true, demo: true });
      await loadAudioFile(demo.audioFile, {
        silent: true,
        demo: true,
        title: demo.title,
        artist: demo.artist
      });
      showToast(
        "DEMO // " + demo.title + " · " + demo.artist + " · pista y chart generados",
        false
      );
    } catch (error) {
      showToast("No se pudo iniciar la demo.", true);
      console.error(error);
    } finally {
      hideLoading();
      S.demoLoading = false;
      els.idleDemoBtn.disabled = false;
    }
  }

  async function decodeSmFile(file) {
    const buffer = await file.arrayBuffer();
    let text = new TextDecoder("utf-8", { fatal: false }).decode(buffer);
    if (text.indexOf("\uFFFD") !== -1) {
      try {
        const fallback = new TextDecoder("shift_jis", { fatal: false }).decode(buffer);
        if (fallback && fallback.indexOf("\uFFFD") < text.indexOf("\uFFFD")) text = fallback;
      } catch (error) {
        // Shift-JIS is optional in the browser; UTF-8 text is still usable.
      }
    }
    return text;
  }

  async function loadChartFile(file, options) {
    if (!file) return;
    const opts = options || {};
    showLoading("LEYENDO CHART .SM");
    try {
      const text = await decodeSmFile(file);
      const sm = V.SMParser.parse(text);
      const timeline = new V.SMParser.Timeline(sm);

      S.media.chartFile = file;
      S.media.chartName = file.name;
      S.media.sm = sm;
      S.media.timeline = timeline;
      S.media.chartIndex = 0;
      S.media.isDemo = !!opts.demo;

      populateDifficultySelect();
      const initialIndex = Math.max(
        0,
        sm.charts.findIndex(function (chart) {
          return chart.firstNoteBeat !== null;
        })
      );
      selectChart(initialIndex, false);
      S.lastBeatInt = null;
      S.lastBar = null;
      S.sceneActive = false;
      S.sceneAlpha = 0;
      S.director.clear();
      refreshMetadata();
      refreshMarkers();
      if (!opts.silent) {
        showToast(
          "CHART CARGADO // " +
            sm.charts.length +
            " dificultad" +
            (sm.charts.length === 1 ? "" : "es") +
            " · " +
            (sm.title || file.name),
          false
        );
      }
    } catch (error) {
      showToast(error && error.message ? error.message : "El archivo .sm no es válido.", true);
      console.error(error);
    } finally {
      hideLoading();
    }
  }

  function populateDifficultySelect() {
    const select = els.difficultySelect;
    select.innerHTML = "";
    const sm = S.media.sm;
    if (!sm) {
      const option = document.createElement("option");
      option.textContent = "Sin chart";
      select.appendChild(option);
      select.disabled = true;
      return;
    }
    sm.charts.forEach(function (chart, index) {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent =
        (chart.difficulty || "Unknown") +
        (chart.meter ? " " + chart.meter : "") +
        " · " +
        (chart.type || "dance-single") +
        (chart.noteCount ? " · " + chart.noteCount + "n" : "");
      select.appendChild(option);
    });
    select.disabled = sm.charts.length <= 1;
    select.value = "0";
  }

  function selectChart(index, announce) {
    const sm = S.media.sm;
    if (!sm) return;
    const safeIndex = V.clamp(Number(index) || 0, 0, sm.charts.length - 1);
    S.media.chartIndex = safeIndex;
    S.media.activeChart = sm.charts[safeIndex] || null;
    els.difficultySelect.value = String(safeIndex);
    S.lastBar = null;
    S.sceneActive = false;
    S.sceneAlpha = 0;
    S.director.clear();
    refreshMetadata();
    refreshMarkers();
    if (announce) {
      const chart = S.media.activeChart;
      if (chart && chart.firstNoteBeat === null) {
        showToast("Este chart no contiene notas válidas; se usará el modo audio reactivo.", true);
      } else if (chart) {
        showToast(
          "DIFICULTAD // " +
            (chart.difficulty || "Unknown") +
            (chart.meter ? " " + chart.meter : "") +
            " · " +
            chart.noteCount +
            " notas",
          false
        );
      }
    }
  }

  function handleFiles(fileList) {
    const files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;
    let audio = null;
    let chart = null;
    const unsupported = [];

    files.forEach(function (file) {
      const ext = (file.name.split(".").pop() || "").toLowerCase();
      const isAudio =
        file.type.indexOf("audio/") === 0 ||
        ext === "mp3" ||
        ext === "ogg" ||
        ext === "wav";
      if (isAudio) {
        if (!audio) audio = file;
      } else if (ext === "sm") {
        if (!chart) chart = file;
      } else {
        unsupported.push(file.name);
      }
    });

    if (unsupported.length) {
      showToast("Archivo no soportado: " + unsupported.join(", "), true);
    }
    if (chart) loadChartFile(chart);
    if (audio) loadAudioFile(audio);
  }

  /* ---------------- UI helpers ---------------- */

  function showToast(message, isError) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.toggle("is-error", !!isError);
    els.toast.classList.add("is-visible");
    if (S.toastTimer) clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(function () {
      els.toast.classList.remove("is-visible");
    }, 3600);
  }

  function scheduleAutoHide() {
    if (S.autoHideTimer) clearTimeout(S.autoHideTimer);
    S.autoHideTimer = setTimeout(function () {
      if (S.scrubbing || S.loadingCount > 0) {
        scheduleAutoHide();
        return;
      }
      if (
        els.controlDeck.matches(":hover") ||
        els.controlDeck.contains(document.activeElement)
      ) {
        scheduleAutoHide();
        return;
      }
      document.body.classList.add("ui-hidden");
    }, 4400);
  }

  function revealUI() {
    document.body.classList.remove("ui-hidden");
    scheduleAutoHide();
  }

  function setOffset(value) {
    S.manualOffsetMs = V.clamp(Math.round(value), -500, 500);
    els.offsetValue.textContent =
      (S.manualOffsetMs >= 0 ? "+" : "") + S.manualOffsetMs + " ms";
    S.lastBeatInt = null;
    S.lastBar = null;
    S.pulse = 0;
    refreshMarkers();
    updateTelemetry(true);
    updateControlAvailability();
  }

  function finishScrub() {
    if (!S.scrubbing) return;
    S.scrubbing = false;
    const resume = S.scrubWasPlaying;
    S.scrubWasPlaying = false;
    if (resume && S.audio.buffer && S.audio.getTime() < S.audio.duration - 0.06) {
      startPlayback();
    } else {
      updateTransportUI();
    }
    scheduleAutoHide();
  }

  /* ---------------- events ---------------- */

  function bindEvents() {
    [els.idleAudioBtn, els.loadAudioBtn].forEach(function (button) {
      button.addEventListener("click", function () {
        els.audioInput.click();
      });
    });
    [els.idleChartBtn, els.loadChartBtn].forEach(function (button) {
      button.addEventListener("click", function () {
        els.chartInput.click();
      });
    });
    els.idleDemoBtn.addEventListener("click", startDemo);

    els.audioInput.addEventListener("change", function () {
      const file = els.audioInput.files && els.audioInput.files[0];
      if (file) loadAudioFile(file);
      els.audioInput.value = "";
    });

    els.chartInput.addEventListener("change", function () {
      const file = els.chartInput.files && els.chartInput.files[0];
      if (file) loadChartFile(file);
      els.chartInput.value = "";
    });

    els.playBtn.addEventListener("click", togglePlayback);
    els.transportOverlay.addEventListener("click", togglePlayback);

    els.seek.addEventListener("pointerdown", function () {
      S.scrubbing = true;
      S.scrubWasPlaying = S.audio.playing;
      if (S.audio.playing) S.audio.pause();
      updateTransportUI();
    });
    els.seek.addEventListener("input", function () {
      if (!S.audio.buffer) return;
      const pct = Number(els.seek.value) / 1000;
      seekTo(pct * S.audio.duration);
    });
    window.addEventListener("pointerup", finishScrub);
    window.addEventListener("pointercancel", finishScrub);

    els.difficultySelect.addEventListener("change", function () {
      selectChart(Number(els.difficultySelect.value), true);
    });

    els.qualitySelect.addEventListener("change", function () {
      setQualityMode(els.qualitySelect.value);
    });

    els.offsetButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        const delta = Number(button.getAttribute("data-offset")) || 0;
        setOffset(S.manualOffsetMs + delta);
      });
    });
    els.offsetReset.addEventListener("click", function () {
      setOffset(0);
    });

    document.addEventListener("pointermove", revealUI, { passive: true });
    document.addEventListener("pointerdown", revealUI, { passive: true });

    const unlockAudio = function () {
      S.audio.unlock().catch(function () {
        // Audio unlock is best-effort and retried on Play.
      });
    };
    document.addEventListener("pointerdown", unlockAudio, { once: true, passive: true });
    document.addEventListener("touchstart", unlockAudio, { once: true, passive: true });
    document.addEventListener("click", unlockAudio, { once: true });
    document.addEventListener("keydown", unlockAudio, { once: true });

    document.addEventListener("keydown", function (event) {
      const target = event.target;
      const tag = target && target.tagName ? target.tagName.toUpperCase() : "";
      const textEntry =
        tag === "INPUT" ||
        tag === "SELECT" ||
        tag === "TEXTAREA" ||
        (target && target.isContentEditable);
      const interactive = textEntry || tag === "BUTTON";

      if (event.code === "KeyH" && !(target && target.isContentEditable)) {
        event.preventDefault();
        const hidden = document.body.classList.toggle("ui-hidden");
        if (!hidden) scheduleAutoHide();
        else if (S.autoHideTimer) clearTimeout(S.autoHideTimer);
        return;
      }

      if (event.code === "Space" && !interactive) {
        event.preventDefault();
        togglePlayback();
        return;
      }

      if (!S.audio.buffer) return;

      if (event.code === "ArrowLeft" && !interactive) {
        event.preventDefault();
        seekTo(S.audio.getTime() - 5);
        revealUI();
      } else if (event.code === "ArrowRight" && !interactive) {
        event.preventDefault();
        seekTo(S.audio.getTime() + 5);
        revealUI();
      } else if (event.code === "Home" && !interactive) {
        event.preventDefault();
        seekTo(0);
        revealUI();
      } else if (event.code === "End" && !interactive) {
        event.preventDefault();
        seekTo(S.audio.duration);
        revealUI();
      }
    });

    // Full-screen file drop.
    window.addEventListener("dragenter", function (event) {
      if (!event.dataTransfer || Array.prototype.indexOf.call(event.dataTransfer.types || [], "Files") === -1) {
        return;
      }
      event.preventDefault();
      S.dragDepth++;
      els.dropOverlay.classList.add("is-active");
      els.dropOverlay.setAttribute("aria-hidden", "false");
    });
    window.addEventListener("dragover", function (event) {
      if (event.dataTransfer && Array.prototype.indexOf.call(event.dataTransfer.types || [], "Files") !== -1) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }
    });
    window.addEventListener("dragleave", function (event) {
      if (!event.dataTransfer) return;
      S.dragDepth = Math.max(0, S.dragDepth - 1);
      if (S.dragDepth === 0) {
        els.dropOverlay.classList.remove("is-active");
        els.dropOverlay.setAttribute("aria-hidden", "true");
      }
    });
    window.addEventListener("drop", function (event) {
      event.preventDefault();
      S.dragDepth = 0;
      els.dropOverlay.classList.remove("is-active");
      els.dropOverlay.setAttribute("aria-hidden", "true");
      if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length) {
        handleFiles(event.dataTransfer.files);
        revealUI();
      }
    });

    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("orientationchange", function () {
      setTimeout(resizeCanvas, 180);
    });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") {
        S.lastFrame = performance.now();
        S.perf.lastRenderedAt = 0;
        S.perf.lastSampledAt = 0;
        S.perf.samples.length = 0;
        S.perf.lastCheckAt = performance.now();
        updateTransportUI();
      }
    });

    els.controlDeck.addEventListener("pointerenter", function () {
      if (S.autoHideTimer) clearTimeout(S.autoHideTimer);
    });
    els.controlDeck.addEventListener("pointerleave", function () {
      scheduleAutoHide();
    });
    els.controlDeck.addEventListener("focusin", function () {
      if (S.autoHideTimer) clearTimeout(S.autoHideTimer);
    });
    els.controlDeck.addEventListener("focusout", scheduleAutoHide);
  }

  /* ---------------- boot ---------------- */

  function boot() {
    resizeCanvas();
    bindEvents();
    setQualityMode("auto");
    if (new URLSearchParams(window.location.search).has("debug")) {
      window.__VEX__ = S;
      window.__VEX_UPDATE__ = function (dt) {
        update(dt || 1 / 60, performance.now());
      };
      window.__VEX_RENDER__ = function (dt) {
        render(dt || 1 / 60);
      };
      window.__VEX_SET_QUALITY__ = applyQualityLevel;
    }
    updateTransportUI();
    updateProgress(true);
    setOffset(0);
    updateTelemetry(true);
    refreshMetadata();
    elapsedBoot();
    requestAnimationFrame(frame);
  }

  function elapsedBoot() {
    // A quiet first-run auto-hide keeps the stage clean while the logo is showing.
    scheduleAutoHide();
  }

  boot();
})();
