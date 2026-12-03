/* ============================================================
   VisualEX Player — lightweight local audio metadata reader
   Reads title/artist from ID3v2 (MP3), Ogg Vorbis/Opus comments
   and RIFF LIST/INFO (WAV) without third-party libraries.
   ============================================================ */
(function () {
  "use strict";

  const V = (window.VisualEX = window.VisualEX || {});
  const READ_LIMIT = 4 * 1024 * 1024;

  function ascii(bytes, offset, length) {
    let out = "";
    const end = Math.min(bytes.length, offset + length);
    for (let i = offset; i < end; i++) out += String.fromCharCode(bytes[i]);
    return out;
  }

  function u16le(bytes, offset) {
    return bytes[offset] | (bytes[offset + 1] << 8);
  }

  function u32le(bytes, offset) {
    return (
      (bytes[offset] |
        (bytes[offset + 1] << 8) |
        (bytes[offset + 2] << 16) |
        (bytes[offset + 3] << 24)) >>>
      0
    );
  }

  function u24be(bytes, offset) {
    return (bytes[offset] << 16) | (bytes[offset + 1] << 8) | bytes[offset + 2];
  }

  function u32be(bytes, offset) {
    return (
      ((bytes[offset] << 24) |
        (bytes[offset + 1] << 16) |
        (bytes[offset + 2] << 8) |
        bytes[offset + 3]) >>>
      0
    );
  }

  function synchsafe(bytes, offset) {
    return (
      ((bytes[offset] & 0x7f) << 21) |
      ((bytes[offset + 1] & 0x7f) << 14) |
      ((bytes[offset + 2] & 0x7f) << 7) |
      (bytes[offset + 3] & 0x7f)
    );
  }

  function clean(value) {
    return String(value || "")
      .replace(/^\uFEFF/, "")
      .replace(/\u0000+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function decodeUtf8(bytes) {
    try {
      return clean(new TextDecoder("utf-8", { fatal: false }).decode(bytes));
    } catch (error) {
      return clean(ascii(bytes, 0, bytes.length));
    }
  }

  function decodeId3Text(bytes) {
    if (!bytes || bytes.length === 0) return "";
    const encoding = bytes[0];
    const body = bytes.subarray(1);
    let label = "windows-1252";
    if (encoding === 1) label = "utf-16le";
    else if (encoding === 2) label = "utf-16be";
    else if (encoding === 3) label = "utf-8";
    try {
      return clean(new TextDecoder(label, { fatal: false }).decode(body));
    } catch (error) {
      return clean(ascii(body, 0, body.length));
    }
  }

  function findBytes(bytes, needle, from) {
    const start = from || 0;
    outer: for (let i = start; i <= bytes.length - needle.length; i++) {
      for (let j = 0; j < needle.length; j++) {
        if (bytes[i + j] !== needle[j]) continue outer;
      }
      return i;
    }
    return -1;
  }

  function parseId3(bytes) {
    if (ascii(bytes, 0, 3) !== "ID3") return {};
    const version = bytes[3];
    if (version < 2 || version > 4) return {};
    const flags = bytes[5];
    const tagSize = synchsafe(bytes, 6);
    const end = Math.min(bytes.length, 10 + tagSize);
    let pos = 10;
    const result = {};

    if (flags & 0x40) {
      if (version === 3) {
        const extended = u32be(bytes, pos);
        pos += 4 + extended;
      } else if (version === 4) {
        const extended = synchsafe(bytes, pos);
        pos += extended;
      }
    }

    const headerSize = version === 2 ? 6 : 10;
    while (pos + headerSize <= end) {
      const id = version === 2 ? ascii(bytes, pos, 3) : ascii(bytes, pos, 4);
      if (!id || /^\u0000+$/.test(id) || !/^[A-Z0-9]+$/.test(id)) break;
      let size;
      if (version === 2) {
        size = u24be(bytes, pos + 3);
      } else if (version === 4) {
        size = synchsafe(bytes, pos + 4);
      } else {
        size = u32be(bytes, pos + 4);
      }
      if (!Number.isFinite(size) || size <= 0) break;
      const dataStart = pos + headerSize;
      const dataEnd = Math.min(end, dataStart + size);
      if (dataEnd <= dataStart) break;

      if (id === "TIT2" || id === "TT2") {
        result.title = decodeId3Text(bytes.subarray(dataStart, dataEnd));
      } else if (id === "TPE1" || id === "TP1") {
        result.artist = decodeId3Text(bytes.subarray(dataStart, dataEnd));
      }
      pos = dataStart + size;
    }

    return result;
  }

  function parseCommentBlock(bytes, offset, result) {
    let pos = offset;
    if (pos + 4 > bytes.length) return;
    const vendorLength = u32le(bytes, pos);
    pos += 4;
    if (vendorLength > bytes.length || pos + vendorLength + 4 > bytes.length) return;
    pos += vendorLength;
    const count = u32le(bytes, pos);
    pos += 4;
    if (count > 512) return;

    for (let i = 0; i < count; i++) {
      if (pos + 4 > bytes.length) break;
      const length = u32le(bytes, pos);
      pos += 4;
      if (length > 65535 || pos + length > bytes.length) break;
      const line = decodeUtf8(bytes.subarray(pos, pos + length));
      pos += length;
      const equal = line.indexOf("=");
      if (equal === -1) continue;
      const key = line.slice(0, equal).trim().toUpperCase();
      const value = clean(line.slice(equal + 1));
      if (!value) continue;
      if (key === "TITLE" && !result.title) result.title = value;
      else if (key === "ARTIST" && !result.artist) result.artist = value;
    }
  }

  function parseOgg(bytes) {
    if (ascii(bytes, 0, 4) !== "OggS") return {};
    const result = {};
    const vorbisMarker = [0x03, 0x76, 0x6f, 0x72, 0x62, 0x69, 0x73]; // 0x03 + "vorbis"
    const vorbisIndex = findBytes(bytes, vorbisMarker, 0);
    if (vorbisIndex !== -1) {
      parseCommentBlock(bytes, vorbisIndex + vorbisMarker.length, result);
    }
    if (!result.title || !result.artist) {
      const opusIndex = findBytes(bytes, [0x4f, 0x70, 0x75, 0x73, 0x54, 0x61, 0x67, 0x73], 0); // OpusTags
      if (opusIndex !== -1) parseCommentBlock(bytes, opusIndex + 8, result);
    }
    return result;
  }

  function parseRiffInfo(bytes) {
    if (ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 4) !== "WAVE") return {};
    const result = {};
    let pos = 12;
    const limit = bytes.length;
    while (pos + 8 <= limit) {
      const id = ascii(bytes, pos, 4);
      const size = u32le(bytes, pos + 4);
      const dataStart = pos + 8;
      const dataEnd = Math.min(limit, dataStart + size);
      if (id === "LIST" && ascii(bytes, dataStart, 4) === "INFO") {
        let sub = dataStart + 4;
        while (sub + 8 <= dataEnd) {
          const subId = ascii(bytes, sub, 4);
          const subSize = u32le(bytes, sub + 4);
          const subStart = sub + 8;
          const subEnd = Math.min(dataEnd, subStart + subSize);
          if (subId === "INAM") result.title = decodeUtf8(bytes.subarray(subStart, subEnd));
          else if (subId === "IART") result.artist = decodeUtf8(bytes.subarray(subStart, subEnd));
          sub = subStart + subSize + (subSize & 1);
          if (subSize === 0 && subId === "\u0000\u0000\u0000\u0000") break;
        }
      }
      if (size === 0) break;
      pos = dataStart + size + (size & 1);
    }
    return result;
  }

  function parseArrayBuffer(buffer) {
    const bytes = new Uint8Array(buffer);
    if (!bytes.length) return {};
    let result = {};
    try {
      if (ascii(bytes, 0, 3) === "ID3") result = parseId3(bytes);
      else if (ascii(bytes, 0, 4) === "OggS") result = parseOgg(bytes);
      else if (ascii(bytes, 0, 4) === "RIFF") result = parseRiffInfo(bytes);
    } catch (error) {
      return {};
    }
    result.title = clean(result.title);
    result.artist = clean(result.artist);
    return result;
  }

  async function parseFile(file) {
    if (!file) return {};
    try {
      const slice = file.slice(0, Math.min(file.size || READ_LIMIT, READ_LIMIT));
      const buffer = await slice.arrayBuffer();
      return parseArrayBuffer(buffer);
    } catch (error) {
      return {};
    }
  }

  V.AudioMetadata = {
    parseFile: parseFile,
    parseArrayBuffer: parseArrayBuffer
  };
})();
