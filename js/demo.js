/* ============================================================
   VisualEX Player — built-in demo track + chart
   Generates a self-contained 36 second hyper-techno loop and a
   matching StepMania chart, entirely in the browser.
   ============================================================ */
(function () {
  "use strict";

  const V = (window.VisualEX = window.VisualEX || {});
  const TAU = Math.PI * 2;
  const SAMPLE_RATE = 44100;
  const DURATION = 36;
  const BPM = 150;
  const BEAT = 60 / BPM;
  const OFFSET = 0.4;
  const TITLE = "SYSTEM RAVE";
  const ARTIST = "ALBERT TRUJILLO MUSIC ENGINEERING";
  const SUBTITLE = "VisualEX Demo";

  const CHORDS = [
    { root: 45, notes: [45, 48, 52] }, // A minor
    { root: 41, notes: [41, 45, 48] }, // F major
    { root: 48, notes: [48, 52, 55] }, // C major
    { root: 43, notes: [43, 47, 50] }  // G major
  ];
  const ARP = [0, 1, 2, 1, 0, 2, 1, 2, 2, 1, 0, 1, 2, 0, 1, 0];

  function midiToHz(note) {
    return 440 * Math.pow(2, (note - 69) / 12);
  }

  function mod(value, divisor) {
    return ((value % divisor) + divisor) % divisor;
  }

  function fract(value) {
    return value - Math.floor(value);
  }

  function smoothstep(edge0, edge1, value) {
    const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function buildChartText() {
    const measures = [];
    const rowsPerMeasure = 8;
    for (let m = 0; m <= 20; m++) {
      const rows = [];
      for (let r = 0; r < rowsPerMeasure; r++) {
        const beat = m * 4 + r * 0.5;
        const row = ["0", "0", "0", "0"];
        if (m >= 2 && m <= 19) {
          if (r % 2 === 0) {
            const col = (m * 3 + r * 2) % 4;
            row[col] = "1";
            if (m % 4 === 2 && r === 4) row[(col + 2) % 4] = "1";
          } else if (m % 4 === 1 && r % 4 === 1) {
            row[(m + r) % 4] = "1";
          }
        } else if (m === 20 && r === 0) {
          row[0] = "1";
        }
        rows.push(row.join(""));
        void beat;
      }
      measures.push(rows.join("\n"));
    }

    return (
      "#TITLE:" + TITLE + ";\n" +
      "#SUBTITLE:" + SUBTITLE + ";\n" +
      "#ARTIST:" + ARTIST + ";\n" +
      "#GENRE:Hyper Techno;\n" +
      "#OFFSET:-0.400;\n" +
      "#BPMS:0.000=150.000;\n" +
      "#STOPS:;\n" +
      "#NOTES:\n" +
      "     dance-single:\n" +
      "     VisualEX Demo:\n" +
      "     Challenge:\n" +
      "     9:\n" +
      "     0.0,0.0,0.0,0.0,0.0:\n" +
      measures.join(",\n") +
      "\n;\n"
    );
  }

  function generatePcm() {
    const sampleRate = SAMPLE_RATE;
    const total = Math.ceil(DURATION * sampleRate);
    const pcm = new Int16Array(total);
    const beatDur = BEAT;
    const chordCache = CHORDS.map(function (chord) {
      return {
        root: midiToHz(chord.root),
        pad: chord.notes.map(function (note) {
          return midiToHz(note + 12);
        }),
        arp: chord.notes.map(function (note) {
          return midiToHz(note + 24);
        })
      };
    });

    let noiseState = 0x1a2b3c4d;
    function noise() {
      noiseState = (Math.imul(noiseState, 1664525) + 1013904223) >>> 0;
      return (noiseState / 4294967296) * 2 - 1;
    }

    for (let i = 0; i < total; i++) {
      const t = i / sampleRate;
      const beatPos = (t - OFFSET) / beatDur;
      const bar = Math.floor(beatPos / 4);
      const barPhase = fract(beatPos / 4);
      const beatPhase = fract(beatPos);
      const beatInBar = mod(Math.floor(beatPos), 4);
      const chord = chordCache[mod(bar, 4)];
      const inIntro = beatPos < 8;
      const inMain = beatPos >= 8 && beatPos < 80;
      const inOutro = beatPos >= 80;
      const masterFade = Math.min(1, t / 0.5) * Math.min(1, (DURATION - t) / 1.8);

      let v = 0;
      let kickEnv = 0;

      // Atmospheric chord pad. Its envelope closes at bar boundaries,
      // so changing chord does not create clicks.
      const padGain = inIntro ? 0.055 : inMain ? 0.032 : 0.065;
      const padEnv = Math.pow(Math.sin(Math.PI * barPhase), 0.72);
      for (let p = 0; p < chord.pad.length; p++) {
        const detune = 1 + (p - 1) * 0.0018;
        v += Math.sin(TAU * chord.pad[p] * detune * t + p * 0.9) * padGain * padEnv;
      }

      // Soft sub root during the main section.
      if (inMain) {
        v += Math.sin(TAU * chord.root * 0.5 * t) * 0.045;
      }

      // Kick: soft in the intro, four-on-the-floor in the main section.
      if (beatPos >= 4 && beatPos < 80.1) {
        const local = beatPhase * beatDur;
        const amp = inMain ? 0.58 : 0.22;
        kickEnv = Math.exp(-local * 19);
        v += Math.sin(TAU * 52 * local) * kickEnv * amp;
        v += Math.sin(TAU * 148 * local) * Math.exp(-local * 55) * amp * 0.14;
      }

      const duck = 1 - kickEnv * 0.3;

      // Plucked bass on eighth notes.
      if (inMain) {
        const stepPos = beatPos * 2;
        const stepPhase = fract(stepPos);
        const stepIndex = Math.floor(stepPos);
        const bassHz = chord.root * (stepIndex % 4 === 3 ? 2 : 1);
        const gate = Math.min(1, stepPhase / 0.055) * Math.exp(-stepPhase * 3.6);
        v += Math.sin(TAU * bassHz * t) * gate * 0.2 * duck;
        v += Math.sin(TAU * bassHz * 2 * t) * gate * 0.045 * duck;
      }

      // Bright arpeggio.
      if (inMain) {
        const arpPos = beatPos * 4;
        const arpPhase = fract(arpPos);
        const arpStep = Math.floor(arpPos);
        const note = chord.arp[ARP[mod(arpStep, ARP.length)]];
        const gate = Math.min(1, arpPhase / 0.04) * Math.exp(-arpPhase * 5.1);
        v += Math.sin(TAU * note * t) * gate * 0.055;
      }

      // Hi-hats.
      if (inMain || (inIntro && beatPos > 4)) {
        const hatPos = beatPos * 2;
        const hatPhase = fract(hatPos);
        const openHat = mod(Math.floor(hatPos), 2) === 1;
        const hatLocal = hatPhase * (beatDur / 2);
        v += noise() * Math.exp(-hatLocal * (openHat ? 35 : 95)) * (openHat ? 0.038 : 0.022);
      }

      // Snare / clap on 2 and 4.
      if (inMain && (beatInBar === 1 || beatInBar === 3)) {
        const clapLocal = beatPhase * beatDur;
        v += noise() * Math.exp(-clapLocal * 26) * 0.085;
        v += Math.sin(TAU * 180 * clapLocal) * Math.exp(-clapLocal * 35) * 0.035;
      }

      // Crash on phrase boundaries.
      if (inMain && beatPhase < 0.28 && mod(Math.floor(beatPos), 8) === 0) {
        v += noise() * Math.exp(-beatPhase * beatDur * 6) * 0.055;
      }

      // Final impact at the last chart note.
      if (beatPos >= 80 && beatPos < 80.28) {
        const local = (beatPos - 80) * beatDur;
        v += Math.sin(TAU * 48 * local) * Math.exp(-local * 12) * 0.4;
        v += noise() * Math.exp(-local * 9) * 0.06;
      }

      // Riser into the main section.
      if (beatPos >= 4 && beatPos < 8) {
        const rise = smoothstep(4, 8, beatPos);
        v += noise() * Math.pow(rise, 2) * 0.045;
        v += Math.sin(TAU * (180 + rise * 380) * t) * Math.pow(rise, 2) * 0.018;
      }

      v *= masterFade * 0.9;
      v = Math.tanh(v * 1.25);
      pcm[i] = Math.max(-32767, Math.min(32767, Math.round(v * 32767)));
      void inOutro;
    }

    return pcm;
  }

  function encodeWav(pcm, sampleRate) {
    const buffer = new ArrayBuffer(44 + pcm.length * 2);
    const view = new DataView(buffer);
    function writeString(offset, value) {
      for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
    }
    writeString(0, "RIFF");
    view.setUint32(4, 36 + pcm.length * 2, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, "data");
    view.setUint32(40, pcm.length * 2, true);
    new Int16Array(buffer, 44, pcm.length).set(pcm);
    return buffer;
  }

  function createFiles() {
    const pcm = generatePcm();
    const wav = encodeWav(pcm, SAMPLE_RATE);
    const audioFile = new File(
      [wav],
      "visualex_demo_system_rave.wav",
      { type: "audio/wav", lastModified: Date.now() }
    );
    const chartFile = new File(
      [buildChartText()],
      "visualex_demo_system_rave.sm",
      { type: "text/plain", lastModified: Date.now() }
    );
    return {
      audioFile: audioFile,
      chartFile: chartFile,
      title: TITLE,
      artist: ARTIST,
      subtitle: SUBTITLE,
      bpm: BPM,
      duration: DURATION
    };
  }

  V.DemoTrack = {
    createFiles: createFiles,
    title: TITLE,
    artist: ARTIST,
    subtitle: SUBTITLE,
    bpm: BPM,
    duration: DURATION
  };
})();
