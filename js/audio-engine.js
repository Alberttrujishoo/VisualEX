/* ============================================================
   VisualEX Player — Web Audio transport + FFT analysis
   ============================================================ */
(function () {
  "use strict";

  const V = (window.VisualEX = window.VisualEX || {});

  function averageBand(data, sampleRate, fftSize, lowHz, highHz) {
    const binHz = sampleRate / fftSize;
    const start = Math.max(0, Math.floor(lowHz / binHz));
    const end = Math.min(data.length - 1, Math.ceil(highHz / binHz));
    if (end < start) return 0;
    let sum = 0;
    let count = 0;
    for (let i = start; i <= end; i++) {
      sum += data[i];
      count++;
    }
    return count ? sum / count / 255 : 0;
  }

  function isIOS() {
    return (
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    );
  }

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.gain = null;
      this.analyser = null;
      this.frequencyData = null;
      this.waveformData = null;
      this.buffer = null;
      this.source = null;
      this.duration = 0;
      this.playing = false;
      this.startOffset = 0;
      this.startedAt = 0;
      this.onEnded = null;
      this._token = 0;
      this._lastKickAt = -1;
      this._bassAverage = 0;
      this._previousBass = 0;
      this._unlocked = false;
      this.mediaMode = isIOS();
      this.mediaElement = null;
      this.mediaUrl = null;
      this.mediaFailed = false;
      this._mediaEndedHandler = null;

      this.features = {
        bass: 0,
        lowMid: 0,
        mid: 0,
        high: 0,
        air: 0,
        energy: 0,
        brightness: 0,
        kick: false,
        kickStrength: 0
      };
    }

    async ensureContext() {
      if (!this.ctx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) {
          throw new Error("Este navegador no soporta Web Audio API.");
        }
        this.ctx = new AudioContextClass({ latencyHint: "interactive" });
        this.gain = this.ctx.createGain();
        this.gain.gain.value = this.mediaMode ? 0 : 0.92;
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 2048;
        this.analyser.smoothingTimeConstant = 0.72;
        this.analyser.minDecibels = -92;
        this.analyser.maxDecibels = -18;
        this.frequencyData = new Uint8Array(this.analyser.frequencyBinCount);
        this.waveformData = new Uint8Array(this.analyser.fftSize);
        this.analyser.connect(this.gain);
        this.gain.connect(this.ctx.destination);

        // iOS Safari/Chrome use WebKit. Declaring a playback audio session
        // prevents Web Audio from being treated as ambient sound and muted
        // by the hardware ring/silent switch when the API is available.
        if (navigator.audioSession) {
          try {
            navigator.audioSession.type = "playback";
          } catch (error) {
            // Audio Session API is optional.
          }
        }
      }
      if (this.ctx.state === "suspended") {
        await this.ctx.resume();
      }
      return this.ctx;
    }

    async unlock() {
      await this.ensureContext();
      if (!this._unlocked && this.ctx.state === "running") {
        try {
          const buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
          const source = this.ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(this.ctx.destination);
          source.start(0);
        } catch (error) {
          // Silent unlock is best-effort.
        }
        this._unlocked = true;
      }
      return this.ctx.state === "running";
    }

    _releaseMediaElement() {
      if (this.mediaElement) {
        this.mediaElement.onended = null;
        this.mediaElement.onerror = null;
        try {
          this.mediaElement.pause();
        } catch (error) {
          // Media element may not have started.
        }
        try {
          this.mediaElement.removeAttribute("src");
          this.mediaElement.load();
          this.mediaElement.remove();
        } catch (error) {
          // Already detached.
        }
      }
      if (this.mediaUrl) {
        try {
          URL.revokeObjectURL(this.mediaUrl);
        } catch (error) {
          // URL may already be gone.
        }
      }
      this.mediaElement = null;
      this.mediaUrl = null;
      this.mediaFailed = false;
    }

    _prepareMediaElement(file) {
      this._releaseMediaElement();
      if (!this.mediaMode || !file || !window.URL || typeof Audio === "undefined") {
        return;
      }
      try {
        const url = URL.createObjectURL(file);
        const element = new Audio();
        element.preload = "auto";
        element.playsInline = true;
        element.setAttribute("playsinline", "");
        element.volume = 0.92;
        element.style.display = "none";
        const self = this;
        element.addEventListener("ended", function () {
          if (!self.playing) return;
          self.playing = false;
          self.startOffset = self.duration;
          self._stopSource();
          self._resetFeatures();
          if (typeof self.onEnded === "function") self.onEnded();
        });
        element.addEventListener("error", function () {
          self.mediaFailed = true;
          if (self.gain) self.gain.gain.value = 0.92;
        });
        element.src = url;
        document.body.appendChild(element);
        element.load();
        this.mediaElement = element;
        this.mediaUrl = url;
        if (this.ctx) this.gain.gain.value = 0;
      } catch (error) {
        this.mediaFailed = true;
        this.mediaElement = null;
        this.mediaUrl = null;
        if (this.gain) this.gain.gain.value = 0.92;
      }
    }

    async loadFile(file) {
      await this.ensureContext();
      const arrayBuffer = await file.arrayBuffer();
      this._stopSource();
      this._releaseMediaElement();
      this.playing = false;
      this.startOffset = 0;
      this.buffer = null;
      this.duration = 0;
      this._resetFeatures();

      const self = this;
      const decoded = await new Promise(function (resolve, reject) {
        let settled = false;
        const onSuccess = function (buffer) {
          if (settled) return;
          settled = true;
          resolve(buffer);
        };
        const onError = function (error) {
          if (settled) return;
          settled = true;
          reject(error || new Error("No se pudo decodificar el audio."));
        };
        try {
          const maybePromise = self.ctx.decodeAudioData(arrayBuffer, onSuccess, onError);
          if (maybePromise && typeof maybePromise.then === "function") {
            maybePromise.then(onSuccess).catch(onError);
          }
        } catch (error) {
          onError(error);
        }
      });

      this.buffer = decoded;
      this.duration = decoded.duration;
      this.startOffset = 0;
      this._prepareMediaElement(file);
      return decoded;
    }

    _resetFeatures() {
      const features = this.features;
      Object.keys(features).forEach(function (key) {
        features[key] = typeof features[key] === "boolean" ? false : 0;
      });
      this._lastKickAt = -1;
      this._bassAverage = 0;
      this._previousBass = 0;
      if (this.frequencyData) this.frequencyData.fill(0);
      if (this.waveformData) this.waveformData.fill(128);
    }

    async play() {
      if (!this.buffer) throw new Error("Todavía no hay audio cargado.");
      await this.ensureContext();
      if (this.ctx.state !== "running") {
        try {
          await this.ctx.resume();
        } catch (error) {
          // The caller will show a user-facing play prompt.
        }
      }
      if (this.ctx.state !== "running") {
        throw new Error("El navegador bloqueó el contexto de audio. Pulsa PLAY para continuar.");
      }
      if (this.playing) return true;

      let offset = Number.isFinite(this.startOffset) ? this.startOffset : 0;
      if (offset >= this.duration - 0.03) offset = 0;

      // iOS/WebKit: use a real HTMLAudioElement for output. Unlike pure
      // Web Audio, HTML media playback is not muted by the ring/silent switch.
      // The decoded buffer is still played through a zero-gain analyser chain
      // so the visualizer keeps real FFT data.
      if (this.mediaMode && this.mediaElement && !this.mediaFailed) {
        try {
          this.mediaElement.currentTime = offset;
          this.mediaElement.volume = 0.92;
          if (this.gain) this.gain.gain.value = 0;
          this.playing = true;
          this.startOffset = offset;
          this.startedAt = this.ctx.currentTime;
          await this.mediaElement.play();
          this._startSource(this.mediaElement.currentTime);
          return true;
        } catch (error) {
          this.playing = false;
          this._stopSource();
          if (this.gain) this.gain.gain.value = 0.92;
          if (error && error.name === "NotAllowedError") {
            throw error;
          }
          this.mediaFailed = true;
          // Fall back to the decoded-buffer transport.
        }
      }

      this.playing = true;
      this._startSource(offset);
      return true;
    }

    _startSource(offset) {
      if (!this.buffer) return;
      this._stopSource();
      const source = this.ctx.createBufferSource();
      source.buffer = this.buffer;
      source.connect(this.analyser);
      const token = ++this._token;
      const self = this;

      source.onended = function () {
        if (token !== self._token || self.source !== source) return;
        if (self.mediaMode && self.mediaElement) {
          self.source = null;
          return;
        }
        if (!self.playing) return;
        self.playing = false;
        self.source = null;
        self.startOffset = self.duration;
        self._resetFeatures();
        if (typeof self.onEnded === "function") self.onEnded();
      };

      this.source = source;
      this.startOffset = V.clamp(offset, 0, Math.max(0, this.duration - 0.01));
      this.startedAt = this.ctx.currentTime;
      try {
        source.start(0, this.startOffset);
      } catch (error) {
        this.playing = false;
        this.source = null;
        throw error;
      }
    }

    _stopSource() {
      if (this.source) {
        this.source.onended = null;
        try {
          this.source.stop();
        } catch (error) {
          // Source may not have started yet.
        }
        try {
          this.source.disconnect();
        } catch (error) {
          // Already disconnected.
        }
        this.source = null;
      }
    }

    pause() {
      if (!this.playing) return;
      const now = this.getTime();
      this.playing = false;
      this.startOffset = now;
      if (this.mediaMode && this.mediaElement) {
        try {
          this.mediaElement.pause();
        } catch (error) {
          // Media element may already be paused.
        }
      }
      this._stopSource();
      this.features.kick = false;
      this.features.kickStrength = 0;
    }

    seek(seconds) {
      if (!this.buffer) return 0;
      const target = V.clamp(Number(seconds) || 0, 0, Math.max(0, this.duration - 0.01));
      if (this.mediaMode && this.mediaElement && !this.mediaFailed) {
        try {
          this.mediaElement.currentTime = target;
        } catch (error) {
          // Ignore invalid seek while metadata is loading.
        }
        this.startOffset = target;
        if (this.playing) {
          this._startSource(target);
        }
        return target;
      }
      if (this.playing) {
        this._startSource(target);
      } else {
        this.startOffset = target;
      }
      return target;
    }

    stop() {
      this.playing = false;
      this.startOffset = 0;
      if (this.mediaMode && this.mediaElement) {
        try {
          this.mediaElement.pause();
          this.mediaElement.currentTime = 0;
        } catch (error) {
          // Media element may not be ready.
        }
      }
      this._stopSource();
      this._resetFeatures();
    }

    getTime() {
      if (!this.buffer) return 0;
      if (this.mediaMode && this.mediaElement && !this.mediaFailed) {
        if (this.playing) {
          return V.clamp(this.mediaElement.currentTime, 0, this.duration);
        }
        return V.clamp(this.startOffset, 0, this.duration);
      }
      if (!this.playing) return this.startOffset;
      return V.clamp(
        this.startOffset + Math.max(0, this.ctx.currentTime - this.startedAt),
        0,
        this.duration
      );
    }

    getProgress() {
      return this.duration > 0 ? this.getTime() / this.duration : 0;
    }

    update() {
      if (!this.analyser || !this.frequencyData || !this.waveformData) return this.features;

      if (!this.playing) {
        const f = this.features;
        f.kick = false;
        f.kickStrength = 0;
        return f;
      }

      this.analyser.getByteFrequencyData(this.frequencyData);
      this.analyser.getByteTimeDomainData(this.waveformData);

      const rate = this.ctx.sampleRate;
      const size = this.analyser.fftSize;
      const rawBass = averageBand(this.frequencyData, rate, size, 24, 150);
      const rawLowMid = averageBand(this.frequencyData, rate, size, 150, 420);
      const rawMid = averageBand(this.frequencyData, rate, size, 420, 2200);
      const rawHigh = averageBand(this.frequencyData, rate, size, 2200, 7200);
      const rawAir = averageBand(this.frequencyData, rate, size, 7200, 15000);

      const f = this.features;
      f.bass += (Math.pow(rawBass, 0.95) - f.bass) * 0.42;
      f.lowMid += (rawLowMid - f.lowMid) * 0.3;
      f.mid += (rawMid - f.mid) * 0.34;
      f.high += (rawHigh - f.high) * 0.36;
      f.air += (rawAir - f.air) * 0.32;
      f.energy += (
        Math.min(1, rawBass * 0.5 + rawLowMid * 0.24 + rawMid * 0.18 + rawHigh * 0.08) - f.energy
      ) * 0.28;
      f.brightness = V.clamp(f.high * 1.8 + f.air * 1.1, 0, 1);

      const now = this.ctx.currentTime;
      const flux = rawBass - this._previousBass;
      const threshold = Math.max(0.055, this._bassAverage * 0.36);
      const isKick =
        rawBass > 0.1 &&
        flux > threshold &&
        now - this._lastKickAt > 0.145;

      f.kick = isKick;
      f.kickStrength = isKick ? V.clamp(flux * 3.6 + rawBass * 0.55, 0, 1) : f.kickStrength * 0.72;

      if (isKick) this._lastKickAt = now;
      this._previousBass = rawBass;
      this._bassAverage += (rawBass - this._bassAverage) * 0.04;

      return f;
    }
  }

  /**
   * Lightweight beat estimator used when no .sm chart is loaded.
   * It follows low-band kicks, estimates BPM from kick intervals and
   * exposes a continuous fractional beat clock.
   */
  class FreeBeatClock {
    constructor() {
      this.bpm = 124;
      this.beat = 0;
      this.anchorBeat = 0;
      this.anchorTime = 0;
      this.lastTime = null;
      this.lastOnset = null;
      this.intervals = [];
    }

    reset(time) {
      this.bpm = 124;
      this.anchorBeat = 0;
      this.anchorTime = Number(time) || 0;
      this.beat = 0;
      this.lastTime = this.anchorTime;
      this.lastOnset = null;
      this.intervals = [];
    }

    seek(time) {
      const t = Number(time) || 0;
      this.anchorTime = t;
      this.anchorBeat = (t * this.bpm) / 60;
      this.beat = this.anchorBeat;
      this.lastTime = t;
      this.lastOnset = null;
    }

    update(time, features, playing) {
      const t = Number(time) || 0;
      if (this.lastTime === null) {
        this.lastTime = t;
        this.anchorTime = t;
      }
      if (!playing) {
        this.lastTime = t;
        return this.beat;
      }
      if (Math.abs(t - this.lastTime) > 0.32) {
        this.seek(t);
      }

      let beatNow = this.anchorBeat + ((t - this.anchorTime) * this.bpm) / 60;
      let onset = !!(features && features.kick);

      if (onset) {
        if (this.lastOnset !== null) {
          const interval = t - this.lastOnset;
          if (interval > 0.27 && interval < 1.45) {
            let candidate = 60 / interval;
            while (candidate < 88) candidate *= 2;
            while (candidate > 196) candidate /= 2;
            if (candidate >= 70 && candidate <= 200) {
              this.intervals.push(candidate);
              if (this.intervals.length > 8) this.intervals.shift();
              const sorted = this.intervals.slice().sort(function (a, b) {
                return a - b;
              });
              const median = sorted[Math.floor(sorted.length / 2)];
              const nextBpm = V.clamp(this.bpm + (median - this.bpm) * 0.12, 70, 200);
              if (Math.abs(nextBpm - this.bpm) > 0.01) {
                this.anchorBeat = beatNow;
                this.anchorTime = t;
                this.bpm = nextBpm;
                beatNow = this.anchorBeat;
              }
            }
          }
        }
        this.lastOnset = t;
      }

      this.beat = beatNow;

      // Pull the clock towards the nearest beat on a confident kick. The
      // correction is intentionally subtle so the visuals never snap.
      if (onset) {
        const nearest = Math.round(this.beat);
        if (Math.abs(this.beat - nearest) < 0.16) {
          this.anchorBeat = nearest;
          this.anchorTime = t;
          this.beat = nearest;
        }
      }

      this.lastTime = t;
      return this.beat;
    }
  }

  V.AudioEngine = AudioEngine;
  V.FreeBeatClock = FreeBeatClock;
})();
