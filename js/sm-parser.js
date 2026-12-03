/* ============================================================
   VisualEX Player — StepMania .sm parser + millisecond timeline
   Supports fixed/variable BPM, stops, .sm TIMING offset and 4/4 measures.
   ============================================================ */
(function () {
  "use strict";

  const V = (window.VisualEX = window.VisualEX || {});

  const HEAD_NOTE = /[124]/;
  const ANY_NOTE = /[1234]/;

  function cleanTagValue(value) {
    return String(value || "")
      .replace(/\r/g, "")
      .replace(/\n+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function parseBpms(raw) {
    const events = [];
    if (!raw) return events;
    const chunks = String(raw).replace(/\/\/[^\n]*/g, "").split(",");
    chunks.forEach(function (chunk) {
      const pair = chunk.trim().split("=");
      if (pair.length < 2) return;
      const beat = Number.parseFloat(pair[0]);
      const bpm = Number.parseFloat(pair[1]);
      if (Number.isFinite(beat) && Number.isFinite(bpm) && bpm > 0) {
        events.push({ beat: beat, bpm: bpm });
      }
    });
    events.sort(function (a, b) {
      return a.beat - b.beat;
    });
    // Keep the last value if the file declares duplicate beats.
    const deduped = [];
    events.forEach(function (event) {
      const last = deduped[deduped.length - 1];
      if (last && Math.abs(last.beat - event.beat) < 1e-9) {
        last.bpm = event.bpm;
      } else {
        deduped.push({ beat: event.beat, bpm: event.bpm });
      }
    });
    return deduped;
  }

  function parseStops(raw) {
    const events = [];
    if (!raw) return events;
    const chunks = String(raw).replace(/\/\/[^\n]*/g, "").split(",");
    chunks.forEach(function (chunk) {
      const pair = chunk.trim().split("=");
      if (pair.length < 2) return;
      const beat = Number.parseFloat(pair[0]);
      const seconds = Number.parseFloat(pair[1]);
      if (Number.isFinite(beat) && Number.isFinite(seconds) && Math.abs(seconds) > 1e-9) {
        events.push({ beat: beat, seconds: seconds });
      }
    });
    events.sort(function (a, b) {
      return a.beat - b.beat;
    });
    // Multiple stop declarations on the same beat are additive.
    const byBeat = new Map();
    events.forEach(function (event) {
      const key = Math.round(event.beat * 1e7) / 1e7;
      byBeat.set(key, (byBeat.get(key) || 0) + event.seconds);
    });
    return Array.from(byBeat.entries())
      .map(function (entry) {
        return { beat: entry[0], seconds: entry[1] };
      })
      .filter(function (event) {
        return Math.abs(event.seconds) > 1e-9;
      })
      .sort(function (a, b) {
        return a.beat - b.beat;
      });
  }

  function normalizeBpmSegments(events) {
    let bpmAtZero = 120;
    if (events.length) {
      bpmAtZero = events[0].bpm;
      for (let i = 0; i < events.length; i++) {
        if (events[i].beat <= 0) bpmAtZero = events[i].bpm;
        else break;
      }
    }
    const byBeat = new Map();
    byBeat.set(0, bpmAtZero);
    events.forEach(function (event) {
      if (event.beat > 0) byBeat.set(event.beat, event.bpm);
    });
    const normalized = Array.from(byBeat.entries())
      .map(function (entry) {
        return { beat: entry[0], bpm: entry[1] };
      })
      .sort(function (a, b) {
        return a.beat - b.beat;
      });
    return normalized;
  }

  function parseChartBody(body) {
    const fields = [];
    let rest = String(body).replace(/^\s+/, "");
    for (let i = 0; i < 5; i++) {
      const colon = rest.indexOf(":");
      if (colon === -1) return null;
      fields.push(rest.slice(0, colon).trim());
      rest = rest.slice(colon + 1);
    }

    const noteData = rest;
    const measures = noteData.split(",");
    let firstNoteBeat = null;
    let lastNoteBeat = null;
    let noteCount = 0;
    let holdCount = 0;
    let rowCount = 0;
    let measureCount = 0;

    measures.forEach(function (measure, measureIndex) {
      const rows = String(measure)
        .split(/\r?\n/)
        .map(function (line) {
          return line.replace(/\/\/.*$/, "").trim();
        })
        .filter(function (line) {
          return line.length > 0;
        });

      if (rows.length === 0) return;
      measureCount++;

      rows.forEach(function (row, rowIndex) {
        const beat = measureIndex * 4 + (rowIndex / rows.length) * 4;
        rowCount++;

        if (HEAD_NOTE.test(row)) {
          let matches = 0;
          for (let c = 0; c < row.length; c++) {
            if (row[c] === "1" || row[c] === "2" || row[c] === "4") matches++;
          }
          noteCount += matches;
          if (matches > 0 && firstNoteBeat === null) {
            firstNoteBeat = beat;
          }
          for (let h = 0; h < row.length; h++) {
            if (row[h] === "2" || row[h] === "4") holdCount++;
          }
        }

        if (ANY_NOTE.test(row)) {
          lastNoteBeat = beat;
        }
      });
    });

    const difficulty = fields[2] || "Unknown";
    const meter = Number.parseInt(fields[3], 10);

    return {
      type: fields[0] || "dance-single",
      description: fields[1] || "",
      difficulty: difficulty,
      meter: Number.isFinite(meter) ? meter : null,
      radar: fields[4] || "",
      firstNoteBeat: firstNoteBeat,
      lastNoteBeat: lastNoteBeat,
      noteCount: noteCount,
      holdCount: holdCount,
      rowCount: rowCount,
      measureCount: measureCount
    };
  }

  /**
   * Parse a StepMania .sm file.
   * @param {string} text
   * @returns {object}
   */
  function parseSM(text) {
    if (typeof text !== "string") {
      throw new Error("El archivo .sm no contiene texto válido.");
    }

    const source = text.replace(/^\uFEFF/, "");
    const notesBodies = [];
    const notesRe = /#NOTES\s*:([\s\S]*?);/gi;
    let notesMatch;
    while ((notesMatch = notesRe.exec(source)) !== null) {
      notesBodies.push(notesMatch[1]);
    }

    // Remove chart bodies before scanning header tags so multiple #NOTES
    // blocks never overwrite each other in the tag map.
    const headerSource = source.replace(/#NOTES\s*:[\s\S]*?;/gi, "");
    const tags = {};
    const tagRe = /#([A-Za-z0-9_]+)\s*:([\s\S]*?);/g;
    let tagMatch;
    while ((tagMatch = tagRe.exec(headerSource)) !== null) {
      tags[tagMatch[1].toUpperCase()] = tagMatch[2];
    }

    const bpmsRaw = parseBpms(tags.BPMS || "");
    const bpms = normalizeBpmSegments(bpmsRaw);
    const stops = parseStops(tags.STOPS || "");
    const offset = Number.parseFloat(tags.OFFSET);
    const charts = [];

    notesBodies.forEach(function (body) {
      const chart = parseChartBody(body);
      if (chart) charts.push(chart);
    });

    if (charts.length === 0) {
      throw new Error("No se encontraron bloques #NOTES válidos en el archivo .sm.");
    }

    return {
      title: cleanTagValue(tags.TITLE),
      subtitle: cleanTagValue(tags.SUBTITLE),
      artist: cleanTagValue(tags.ARTIST),
      genre: cleanTagValue(tags.GENRE),
      offset: Number.isFinite(offset) ? offset : 0,
      bpms: bpms,
      bpmsRaw: bpmsRaw,
      stops: stops,
      stopsRaw: tags.STOPS || "",
      charts: charts,
      hasBpmChanges: bpms.length > 1,
      hasStops: stops.length > 0
    };
  }

  /**
   * High precision converter between song seconds and chart beats.
   *
   * StepMania's #OFFSET is the distance between the audio start and chart
   * beat zero. Beat zero therefore lands at (-OFFSET) seconds. The manual
   * offset is applied afterwards: +10 ms moves the chart 10 ms later.
   */
  class Timeline {
    constructor(sm) {
      this.offset = Number.isFinite(sm.offset) ? sm.offset : 0;
      this.events = normalizeBpmSegments(
        (sm.bpms || []).map(function (entry) {
          return { beat: entry.beat, bpm: entry.bpm };
        })
      );
      this.stops = (sm.stops || [])
        .map(function (entry) {
          return { beat: entry.beat, seconds: entry.seconds };
        })
        .sort(function (a, b) {
          return a.beat - b.beat;
        });
      this.stopEvents = [];
      this.segments = [];
      this._build();
    }

    _build() {
      const baseTime = -this.offset;
      let elapsed = baseTime;
      for (let i = 0; i < this.events.length; i++) {
        const event = this.events[i];
        if (i > 0) {
          const previous = this.events[i - 1];
          elapsed += ((event.beat - previous.beat) * 60) / previous.bpm;
        }
        this.segments.push({
          beat: event.beat,
          bpm: event.bpm,
          time: elapsed
        });
      }
      if (this.segments.length === 0) {
        this.segments.push({ beat: 0, bpm: 120, time: baseTime });
      }

      // Precompute the absolute start time of every stop after prior stops.
      let cumulative = 0;
      this.stopEvents = this.stops.map(
        function (stop) {
          const start = this._rawTimeAtBeat(stop.beat) + cumulative;
          const event = {
            beat: stop.beat,
            seconds: stop.seconds,
            start: start
          };
          cumulative += stop.seconds;
          return event;
        }.bind(this)
      );
    }

    _rawTimeAtBeat(beat) {
      const b = Number(beat);
      if (!Number.isFinite(b)) return 0;
      let segment = this.segments[0];
      for (let i = 0; i < this.segments.length; i++) {
        if (this.segments[i].beat <= b + 1e-9) segment = this.segments[i];
        else break;
      }
      return segment.time + ((b - segment.beat) * 60) / segment.bpm;
    }

    _rawBeatAtTime(seconds) {
      const t = Number(seconds);
      if (!Number.isFinite(t)) return 0;
      let segment = this.segments[0];
      for (let i = 0; i < this.segments.length; i++) {
        if (this.segments[i].time <= t + 1e-9) segment = this.segments[i];
        else break;
      }
      return segment.beat + ((t - segment.time) * segment.bpm) / 60;
    }

    timeAtBeat(beat, manualOffsetMs) {
      const b = Number(beat);
      if (!Number.isFinite(b)) return 0;
      const manual = (manualOffsetMs || 0) / 1000;
      let time = this._rawTimeAtBeat(b) + manual;
      for (let i = 0; i < this.stops.length; i++) {
        if (this.stops[i].beat < b - 1e-9) time += this.stops[i].seconds;
      }
      return time;
    }

    beatAtTime(seconds, manualOffsetMs) {
      const t = Number(seconds) - (manualOffsetMs || 0) / 1000;
      if (!Number.isFinite(t)) return 0;
      let offset = 0;
      for (let i = 0; i < this.stopEvents.length; i++) {
        const stop = this.stopEvents[i];
        if (t < stop.start - 1e-9) break;
        if (stop.seconds > 0 && t < stop.start + stop.seconds - 1e-9) {
          return stop.beat;
        }
        offset += stop.seconds;
      }
      return this._rawBeatAtTime(t - offset);
    }

    bpmAtBeat(beat) {
      let segment = this.segments[0];
      for (let i = 0; i < this.segments.length; i++) {
        if (this.segments[i].beat <= beat + 1e-9) segment = this.segments[i];
        else break;
      }
      return segment.bpm;
    }

    bpmAtTime(seconds, manualOffsetMs) {
      return this.bpmAtBeat(this.beatAtTime(seconds, manualOffsetMs));
    }

    noteTimes(chart, manualOffsetMs) {
      if (!chart || chart.firstNoteBeat === null) {
        return { first: null, last: null };
      }
      return {
        first: this.timeAtBeat(chart.firstNoteBeat, manualOffsetMs),
        last: this.timeAtBeat(chart.lastNoteBeat, manualOffsetMs)
      };
    }

    bpmRange() {
      if (!this.segments.length) return { min: 120, max: 120 };
      let min = Infinity;
      let max = -Infinity;
      this.segments.forEach(function (segment) {
        min = Math.min(min, segment.bpm);
        max = Math.max(max, segment.bpm);
      });
      return { min: min, max: max };
    }
  }

  V.SMParser = {
    parse: parseSM,
    Timeline: Timeline,
    HEAD_NOTE: HEAD_NOTE,
    ANY_NOTE: ANY_NOTE
  };
})();
