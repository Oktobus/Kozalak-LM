/*
 * Kozalak — Yerel Dil Modeli Stüdyosu
 * Copyright (C) 2026 Oktobus
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Bu program özgür yazılımdır: GNU Genel Kamu Lisansı (GPL) sürüm 3 veya
 * (tercihinize göre) daha sonraki bir sürümünün koşulları altında yeniden
 * dağıtabilir ve/veya değiştirebilirsiniz. Program hiçbir garanti olmaksızın
 * dağıtılır. Ayrıntılar için LICENSE dosyasına bakın.
 */
'use strict';
/* =====================================================================
   YEREL YZ - UYGULAMA
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtNum = (n) => Math.round(n).toLocaleString('tr-TR');
const fmtParams = (n) => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' milyon' : Math.round(n / 1e3) + ' bin';
const fmtBytes = (n) => n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const fmtDur = (sec) => {
  if (!isFinite(sec)) return '∞';
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
};
const fmtDate = (t) => new Date(t).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const ico = (n, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

function toast(msg, kind = '') {
  const d = document.createElement('div');
  d.className = 'toast ' + kind;
  d.textContent = msg;
  $('#toasts').appendChild(d);
  setTimeout(() => d.remove(), kind === 'err' ? 9000 : 4500);
}

/* ---------------- Model boyutları ---------------- */
const PRESETS = {
  hizli:   { label: 'Hızlı',   C: 128, L: 4, NH: 4, T: 128, vmax: 3000, B: 2, lr: 2e-3 },
  dengeli: { label: 'Dengeli', C: 192, L: 5, NH: 6, T: 192, vmax: 4096, B: 2, lr: 1.5e-3 },
  guclu:   { label: 'Güçlü',   C: 256, L: 6, NH: 8, T: 256, vmax: 6000, B: 2, lr: 1e-3 },
};

/* =====================================================================
   YEREL DEPO (IndexedDB)
   ===================================================================== */
const DB = {
  db: null, ok: true, memMeta: new Map(), memData: new Map(),
  async open() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('yerel-yz', 1);
        r.onupgradeneeded = () => {
          r.result.createObjectStore('meta', { keyPath: 'id' });
          r.result.createObjectStore('data', { keyPath: 'id' });
        };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    } catch (e) {
      this.ok = false;
      console.warn('IndexedDB kullanılamıyor', e);
    }
  },
  _req(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  _store(name, mode) { return this.db.transaction(name, mode).objectStore(name); },
  async save(rec) {
    const { meta, data } = splitRecord(rec);
    if (!this.ok) { this.memMeta.set(meta.id, meta); this.memData.set(meta.id, data); return; }
    await new Promise((res, rej) => {
      const tx = this.db.transaction(['meta', 'data'], 'readwrite');
      tx.objectStore('meta').put(meta);
      tx.objectStore('data').put(data);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('Kayıt iptal edildi (disk dolu olabilir)'));
    });
  },
  async saveMeta(meta) {
    if (!this.ok) { this.memMeta.set(meta.id, meta); return; }
    await this._req(this._store('meta', 'readwrite').put(meta));
  },
  async listMeta() {
    if (!this.ok) return Array.from(this.memMeta.values());
    return await this._req(this._store('meta', 'readonly').getAll());
  },
  async getMeta(id) {
    if (!this.ok) return this.memMeta.get(id);
    return await this._req(this._store('meta', 'readonly').get(id));
  },
  async getFull(id) {
    const meta = await this.getMeta(id);
    if (!meta) return null;
    const data = this.ok ? await this._req(this._store('data', 'readonly').get(id)) : this.memData.get(id);
    return Object.assign({}, data, meta);
  },
  async del(id) {
    if (!this.ok) { this.memMeta.delete(id); this.memData.delete(id); return; }
    await new Promise((res, rej) => {
      const tx = this.db.transaction(['meta', 'data'], 'readwrite');
      tx.objectStore('meta').delete(id); tx.objectStore('data').delete(id);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
  },
};

const DATA_KEYS = ['params', 'merges', 'docTokens', 'qaTokens', 'qaStarts', 'qa', 'chunks'];
function splitRecord(rec) {
  const data = { id: rec.id }, meta = {};
  for (const k of Object.keys(rec)) (DATA_KEYS.includes(k) ? data : meta)[k] = rec[k];
  meta.nParams = rec.params.length;
  meta.nQA = rec.qa.length;
  meta.nChunks = rec.chunks.length;
  meta.bytes = rec.params.byteLength + rec.docTokens.byteLength + rec.qaTokens.byteLength + rec.qaStarts.byteLength;
  return { meta, data };
}

/* =====================================================================
   WORKER (paralel hesaplama)
   ===================================================================== */
const ENGINE_URL = URL.createObjectURL(new Blob([$('#engine-src').textContent], { type: 'text/javascript' }));
class EngineWorker {
  constructor() {
    this.w = new Worker(ENGINE_URL);
    this.pending = new Map();
    this.next = 1;
    this.w.onmessage = (e) => {
      const m = e.data, p = this.pending.get(m.rid);
      if (!p) return;
      if (m.progress) { if (p.onProgress) p.onProgress(m); return; }
      this.pending.delete(m.rid);
      if (m.error) p.reject(new Error(m.error)); else p.resolve(m);
    };
    this.w.onerror = (e) => {
      const err = new Error((e && e.message) || 'Hesaplama işçisi (worker) hatası');
      for (const p of this.pending.values()) p.reject(err);
      this.pending.clear();
    };
  }
  call(msg, transfer, onProgress) {
    const rid = this.next++;
    msg.rid = rid;
    const promise = new Promise((resolve, reject) => {
      this.pending.set(rid, { resolve, reject, onProgress });
      this.w.postMessage(msg, transfer || []);
    });
    return { rid, promise };
  }
  run(msg, transfer, onProgress) { return this.call(msg, transfer, onProgress).promise; }
  post(msg) { this.w.postMessage(msg); }
  terminate() { this.w.terminate(); for (const p of this.pending.values()) p.reject(new Error('Durduruldu')); this.pending.clear(); }
}

/* =====================================================================
   DOSYA OKUMA / AYRIŞTIRMA
   ===================================================================== */
const BIN_EXT = new Set(('png jpg jpeg gif bmp webp ico tif tiff psd svg heic mp3 wav ogg flac m4a aac opus mp4 avi mkv mov webm wmv ' +
  'zip rar 7z gz tgz bz2 xz tar exe msi dll so dylib bin iso img dmg apk woff woff2 ttf otf eot doc ppt xls ' +
  'db sqlite sqlite3 class jar pyc o a lib obj kzm yzm pkl pt pth onnx safetensors gguf npy npz h5 ds_store lnk').split(' '));

function decodeText(buf) {
  let u8 = new Uint8Array(buf);
  if (u8[0] === 0xFF && u8[1] === 0xFE) return new TextDecoder('utf-16le').decode(u8.subarray(2));
  if (u8[0] === 0xFE && u8[1] === 0xFF) return new TextDecoder('utf-16be').decode(u8.subarray(2));
  if (u8[0] === 0xEF && u8[1] === 0xBB && u8[2] === 0xBF) u8 = u8.subarray(3);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); }
  catch (e) { return new TextDecoder('windows-1254').decode(u8); }
}
function looksBinary(buf) {
  const u8 = new Uint8Array(buf, 0, Math.min(buf.byteLength, 8000));
  let nul = 0;
  for (let i = 0; i < u8.length; i++) if (u8[i] === 0) nul++;
  return nul > 2;
}
function cleanText(t) {
  return t.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim();
}
function textQuality(t) {
  if (t.length < 20) return 0;
  const s = t.slice(0, 30000);
  const good = (s.match(/[\p{L}\p{N}\s.,;:!?'"()\-–—%/&+*=#@€$₺]/gu) || []).length;
  return good / s.length;
}
function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (m, e) => {
    const k = e.toLowerCase();
    if (k[0] === '#') return String.fromCodePoint(k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10));
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[k];
  });
}

// --- ZIP (docx/odt/pptx) ---
async function inflate(data, format) {
  const ds = new DecompressionStream(format);
  const stream = new Blob([data]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function unzip(buf, wanted) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65600); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('ZIP yapısı okunamadı');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const out = new Map(), td = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
    const lho = dv.getUint32(p + 42, true);
    const name = td.decode(u8.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + elen + clen;
    if (!wanted(name)) continue;
    const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
    const raw = u8.subarray(start, start + csize);
    out.set(name, method === 0 ? raw : await inflate(raw, 'deflate-raw'));
  }
  return out;
}
function xmlToText(xml, paraClose) {
  return decodeEntities(xml.replace(/<w:tab\/>|<text:tab\/>/g, '\t').replace(/<w:br[^>]*\/>|<text:line-break\/>|<a:br\/>/g, '\n')
    .replace(paraClose, '\n').replace(/<[^>]+>/g, '')).replace(/\n{3,}/g, '\n\n');
}
async function officeText(buf, ext) {
  const td = new TextDecoder();
  if (ext === 'docx') {
    const f = await unzip(buf, (n) => n === 'word/document.xml');
    return xmlToText(td.decode(f.get('word/document.xml')), /<\/w:p>/g);
  }
  if (ext === 'odt' || ext === 'odp') {
    const f = await unzip(buf, (n) => n === 'content.xml');
    return xmlToText(td.decode(f.get('content.xml')), /<\/text:(p|h)>/g);
  }
  if (ext === 'pptx') {
    const f = await unzip(buf, (n) => /^ppt\/slides\/slide\d+\.xml$/.test(n));
    const names = Array.from(f.keys()).sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));
    return names.map((n) => xmlToText(td.decode(f.get(n)), /<\/a:p>/g)).join('\n\n');
  }
  return '';
}

// --- PDF (sınırlı destek: sıkıştırılmış metin akışları) ---
async function pdfText(buf) {
  const u8 = new Uint8Array(buf);
  const s = new TextDecoder('latin1').decode(u8);
  let out = '';
  const re = /stream\r?\n/g;
  let m;
  while ((m = re.exec(s))) {
    const start = m.index + m[0].length;
    const end = s.indexOf('endstream', start);
    if (end < 0) break;
    const dict = s.slice(Math.max(0, m.index - 400), m.index);
    const dstart = dict.lastIndexOf('<<');
    const d = dstart >= 0 ? dict.slice(dstart) : dict;
    re.lastIndex = end;
    if (/\/Subtype\s*\/Image|\/Type\s*\/XObject|\/Length1|\/FontFile|\/Type\s*\/XRef|\/Type\s*\/ObjStm/.test(d)) continue;
    let content;
    try {
      if (/\/FlateDecode/.test(d)) content = new TextDecoder('latin1').decode(await inflate(u8.subarray(start, end), 'deflate'));
      else if (!/\/Filter/.test(d)) content = s.slice(start, end);
      else continue;
    } catch (e) { continue; }
    if (!/\bBT\b/.test(content)) continue;
    out += pdfContentText(content) + '\n';
  }
  return out.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n');
}
function pdfContentText(c) {
  let out = '', i = 0, lastNums = [];
  const n = c.length;
  while (i < n) {
    const ch = c[i];
    if (ch === '(') {
      let depth = 1, j = i + 1, str = '';
      while (j < n && depth > 0) {
        const d = c[j];
        if (d === '\\') {
          const e = c[j + 1];
          if (e === 'n') str += '\n'; else if (e === 't') str += ' '; else if (e === 'r' || e === '\n') { /* yok say */ }
          else if (e >= '0' && e <= '7') {
            let k = j + 1, oct = '';
            while (k < n && oct.length < 3 && c[k] >= '0' && c[k] <= '7') oct += c[k++];
            str += String.fromCharCode(parseInt(oct, 8)); j = k; continue;
          } else str += e;
          j += 2; continue;
        }
        if (d === '(') depth++;
        else if (d === ')') { depth--; if (!depth) break; }
        str += d; j++;
      }
      out += str; i = j + 1; continue;
    }
    if (ch === '<' && c[i + 1] !== '<') { const j = c.indexOf('>', i); i = j < 0 ? n : j + 1; continue; }
    if (/[-\d.]/.test(ch)) {
      let j = i; while (j < n && /[-\d.]/.test(c[j])) j++;
      const v = parseFloat(c.slice(i, j));
      lastNums.push(v); if (lastNums.length > 6) lastNums.shift();
      if (v < -180 && c.lastIndexOf('[', i) > c.lastIndexOf(']', i)) out += ' ';
      i = j; continue;
    }
    if (/[A-Za-z'"*]/.test(ch)) {
      let j = i; while (j < n && /[A-Za-z'"*]/.test(c[j])) j++;
      const op = c.slice(i, j);
      if (op === 'T*' || op === "'" || op === '"' || op === 'ET') out += '\n';
      else if (op === 'Td' || op === 'TD') out += (lastNums.length >= 2 && Math.abs(lastNums[lastNums.length - 1]) > 0.1) ? '\n' : ' ';
      else if (op === 'Tm') out += ' ';
      lastNums = [];
      i = j; continue;
    }
    i++;
  }
  return out;
}

// --- Soru-cevap tanıma ---
const Q_RE = /^\s*(?:[-*•>]\s*)?(?:\*\*)?(soru|s|q|question|kullan[ıi]c[ıi]|user|human|insan|m[üu][şs]teri|ben)(?:\s*\d+)?(?:\*\*)?\s*[:：](?!\\)\s*(?:\*\*)?\s*(.*)$/i;
const A_RE = /^\s*(?:[-*•>]\s*)?(?:\*\*)?(cevap|yan[ıi]t|c|y|a|answer|asistan|assistant|bot|ai|yz|yapay zeka|model|sen)(?:\s*\d+)?(?:\*\*)?\s*[:：](?!\\)\s*(?:\*\*)?\s*(.*)$/i;

function extractQA(text) {
  const lines = text.split('\n');
  const pairs = [], rest = [];
  let q = null, a = null, mode = null, blank = 0;
  const flush = () => {
    if (q !== null && a !== null && q.trim() && a.trim()) pairs.push({ q: q.trim(), a: a.trim() });
    else { if (q !== null) rest.push(q); if (a !== null) rest.push(a); }
    q = null; a = null; mode = null;
  };
  for (const line of lines) {
    let m;
    if ((m = line.match(Q_RE))) { flush(); q = m[2]; mode = 'q'; blank = 0; continue; }
    if (mode === 'q' && (m = line.match(A_RE))) { a = m[2]; mode = 'a'; blank = 0; continue; }
    if (!line.trim()) {
      blank++;
      if (mode === 'a' && blank >= 2) flush();
      else if (mode) (mode === 'q' ? (q += '\n') : (a += '\n'));
      else rest.push(line);
      continue;
    }
    blank = 0;
    if (mode === 'q') q += '\n' + line;
    else if (mode === 'a') a += '\n' + line;
    else rest.push(line);
  }
  flush();
  return { pairs, rest: rest.join('\n').trim() };
}

const QA_KEYS = [['soru', 'cevap'], ['soru', 'yanit'], ['soru', 'yanıt'], ['question', 'answer'], ['prompt', 'response'], ['prompt', 'completion'],
  ['instruction', 'output'], ['input', 'output'], ['q', 'a'], ['user', 'assistant'], ['girdi', 'cikti'], ['girdi', 'çıktı'], ['query', 'answer'], ['kullanici', 'asistan']];
function qaFromObj(o, out) {
  const msgs = o.messages || o.conversations || o.mesajlar || o.conversation;
  if (Array.isArray(msgs)) {
    let q = null, any = false;
    for (const mm of msgs) {
      if (!mm || typeof mm !== 'object') continue;
      const role = String(mm.role || mm.from || mm.rol || mm.speaker || '').toLowerCase();
      const c = mm.content ?? mm.value ?? mm.text ?? mm.icerik ?? mm.mesaj;
      if (typeof c !== 'string') continue;
      if (/^(user|human|kullan|insan|ben|müşteri|musteri)/.test(role)) q = c;
      else if (/^(assistant|gpt|bot|model|asistan|ai|yz)/.test(role) && q) { out.push({ q, a: c }); q = null; any = true; }
    }
    return any;
  }
  const lower = new Map(Object.keys(o).map((k) => [k.toLowerCase(), k]));
  for (const [qk, ak] of QA_KEYS) {
    if (!lower.has(qk) || !lower.has(ak)) continue;
    let q = o[lower.get(qk)]; const a = o[lower.get(ak)];
    if (typeof q !== 'string' || typeof a !== 'string') continue;
    if (qk === 'instruction' && lower.has('input') && typeof o[lower.get('input')] === 'string' && o[lower.get('input')].trim()) q += '\n' + o[lower.get('input')];
    out.push({ q, a });
    return true;
  }
  return false;
}
function parseJSONish(text) {
  let data;
  try { data = JSON.parse(text); }
  catch (e) {
    data = [];
    for (const line of text.split('\n')) { const l = line.trim(); if (!l) continue; try { data.push(JSON.parse(l)); } catch (e2) { return null; } }
  }
  const pairs = [], strings = [];
  const walk = (x, depth) => {
    if (depth > 12 || x == null) return;
    if (typeof x === 'string') { if (x.trim().length > 1) strings.push(x); return; }
    if (Array.isArray(x)) { for (const y of x) walk(y, depth + 1); return; }
    if (typeof x === 'object') { if (qaFromObj(x, pairs)) return; for (const v of Object.values(x)) walk(v, depth + 1); }
  };
  walk(data, 0);
  return { pairs, rest: strings.join('\n') };
}
function parseCSV(text) {
  const first = text.split('\n', 1)[0];
  const cnt = (ch) => first.split(ch).length - 1;
  const delim = [',', ';', '\t'].sort((a, b) => cnt(b) - cnt(a))[0];
  const rows = []; let row = [], cell = '', inq = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inq) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else inq = false; }
      else cell += c;
    } else if (c === '"') inq = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  if (rows.length < 2) return { pairs: [], rest: text };
  const head = rows[0].map((h) => normTr(h.trim()));
  const qi = head.findIndex((h) => ['soru', 'question', 'q', 'prompt', 'girdi', 'input', 'instruction', 'user', 'kullanici', 'sorular'].includes(h));
  const ai = head.findIndex((h) => ['cevap', 'yanit', 'answer', 'a', 'response', 'cikti', 'output', 'completion', 'assistant', 'asistan', 'cevaplar'].includes(h));
  if (qi >= 0 && ai >= 0) {
    const pairs = [];
    for (const r of rows.slice(1)) if (r[qi] && r[ai] && r[qi].trim() && r[ai].trim()) pairs.push({ q: r[qi].trim(), a: r[ai].trim() });
    return { pairs, rest: '' };
  }
  const lines = rows.slice(1).filter((r) => r.some((x) => x.trim())).map((r) => r.map((v, i) => (rows[0][i] ? rows[0][i].trim() + ': ' : '') + v.trim()).filter((x) => x.trim()).join(', ') + '.');
  return { pairs: [], rest: lines.join('\n') };
}
function htmlToText(html) {
  const pre = html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h[1-6]|li|tr|section|article|blockquote|pre|table)>/gi, '$&\n');
  const doc = new DOMParser().parseFromString(pre, 'text/html');
  doc.querySelectorAll('script,style,noscript,svg,head').forEach((e) => e.remove());
  return (doc.body ? doc.body.textContent : doc.documentElement.textContent) || '';
}
function rtfToText(rtf) {
  return rtf.replace(/\{\\\*[^{}]*\}/g, '').replace(/\\par[d]?/g, '\n').replace(/\\'([0-9a-f]{2})/gi, (m, h) => new TextDecoder('windows-1254').decode(new Uint8Array([parseInt(h, 16)])))
    .replace(/\\u(-?\d+)\??/g, (m, d) => String.fromCharCode((+d + 65536) % 65536)).replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '');
}

async function parseFile(file) {
  const name = file.webkitRelativePath || file.name;
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const info = { name, size: file.size, status: 'ok', kind: 'Metin', chars: 0, nQA: 0, note: '' };
  const res = { info, docs: [], qa: [] };
  if (name.split('/').some((p) => p.startsWith('.') && p.length > 1)) { info.status = 'skip'; info.note = 'Gizli dosya'; return res; }
  if (BIN_EXT.has(ext)) { info.status = 'skip'; info.note = 'Metin dosyası değil'; return res; }
  if (ext === 'xlsx') { info.status = 'skip'; info.note = 'Excel: CSV olarak kaydedin'; return res; }
  if (file.size > 60 * 1048576) { info.status = 'skip'; info.note = 'Çok büyük (60 MB üstü)'; return res; }
  if (file.size === 0) { info.status = 'skip'; info.note = 'Boş dosya'; return res; }
  const buf = await file.arrayBuffer();
  let text = '', pairs = [];
  try {
    if (['docx', 'odt', 'odp', 'pptx'].includes(ext)) { info.kind = ext.toUpperCase(); text = await officeText(buf, ext); }
    else if (ext === 'pdf') { info.kind = 'PDF'; text = await pdfText(buf); }
    else {
      if (looksBinary(buf)) { info.status = 'skip'; info.note = 'İkili (binary) dosya'; return res; }
      text = decodeText(buf);
      if (['html', 'htm', 'xhtml'].includes(ext)) { info.kind = 'HTML'; text = htmlToText(text); }
      else if (ext === 'xml') { info.kind = 'XML'; text = decodeEntities(text.replace(/<[^>]+>/g, ' ')); }
      else if (ext === 'rtf') { info.kind = 'RTF'; text = rtfToText(text); }
      else if (ext === 'json' || ext === 'jsonl' || ext === 'ndjson') {
        const r = parseJSONish(text);
        if (r) { info.kind = 'JSON'; pairs = r.pairs; text = r.rest; }
      } else if (ext === 'csv' || ext === 'tsv') { info.kind = 'CSV'; const r = parseCSV(text); pairs = r.pairs; text = r.rest; }
    }
  } catch (e) {
    info.status = 'skip'; info.note = 'Okunamadı: ' + e.message; return res;
  }
  text = cleanText(text);
  if (text) {
    const r = extractQA(text);
    if (r.pairs.length) { pairs = pairs.concat(r.pairs); text = r.rest; }
  }
  pairs = pairs.map((p) => ({ q: cleanText(p.q), a: cleanText(p.a), src: name })).filter((p) => p.q && p.a);
  if (text) {
    const qual = textQuality(text);
    if (qual < 0.8) {
      if (!pairs.length) { info.status = 'skip'; info.note = info.kind === 'PDF' ? 'PDF metni çıkarılamadı (taranmış/şifreli olabilir) — .txt olarak kaydedin' : 'Metin bozuk görünüyor'; return res; }
      text = '';
    } else if (info.kind === 'PDF' && qual < 0.93) info.note = 'PDF kısmen okundu, bazı karakterler bozuk olabilir';
  }
  if (text.length >= 20) res.docs.push({ name, text });
  res.qa = pairs;
  info.chars = text.length + pairs.reduce((s, p) => s + p.q.length + p.a.length, 0);
  info.nQA = pairs.length;
  if (pairs.length) info.kind += ' · soru-cevap';
  if (!info.chars) { info.status = 'skip'; info.note = info.note || 'İçerik bulunamadı'; }
  return res;
}

async function readFiles(files, onProgress) {
  const out = { files: [], docs: [], qa: [] };
  const seen = new Set();
  let i = 0;
  for (const f of files) {
    i++;
    if (onProgress && (i % 5 === 0 || i === files.length)) onProgress(i, files.length);
    const r = await parseFile(f);
    out.files.push(r.info);
    out.docs.push(...r.docs);
    for (const p of r.qa) {
      const k = p.q + '\u0000' + p.a;
      if (!seen.has(k)) { seen.add(k); out.qa.push(p); }
    }
  }
  out.chars = out.docs.reduce((s, d) => s + d.text.length, 0) + out.qa.reduce((s, p) => s + p.q.length + p.a.length, 0);
  return out;
}

/* =====================================================================
   ARAMA (TF-IDF) - verinde ilgili bilgiyi bulmak için
   ===================================================================== */
const TR_MAP = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
function normTr(s) { return s.toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (c) => TR_MAP[c]); }
const STOP = new Set(('ve veya ile bir bu şu o da de mi mı mu mü ne için gibi daha en çok ama ki ya ise hem olan olarak her ben sen biz siz ' +
  'onlar bunu şunu onu bana sana ona beni seni nedir nasıl neden niye nerede nereye kim kime kaç hangi midir mıdır mudur müdür misin mısın ' +
  'musun müsün miyim acaba lütfen söyle söyler anlat anlatır verir misiniz mısınız var yok mi demek demektir anlamı anlamına gelir ' +
  'istiyorum istiyoruz the a an is are was were of to and in on for ' +
  'what how why who which do does did can you me i it this that').split(' ').map(normTr));

// soru ekleri: mi, misin, musunuz, midir, miyiz ... (normTr sonrası ı→i, ü→u)
const Q_PARTICLE = /^m[iu](s[iu]n([iu]z)?|y[iu]m|y[iu]z|d[iu]r)?$/;
function terms(text) {
  const out = [];
  for (const w of normTr(text).split(/[^\p{L}\p{N}]+/u)) {
    if (!w || (w.length < 2 && !/\d/.test(w)) || STOP.has(w) || Q_PARTICLE.test(w)) continue;
    out.push(w);
    // Türkçe ekler için kök yaklaşımı (ilk 5 ve ilk 4 harf): kurucusu ~ kuruldu, fırının ~ fırın
    if (w.length >= 5) { out.push('#' + w.slice(0, 5)); out.push('~' + w.slice(0, 4)); }
    else if (w.length === 4 && !/\d/.test(w)) out.push('~' + w);
  }
  return out;
}
class TextIndex {
  constructor(texts) {
    this.N = texts.length;
    this.df = new Map();
    const tfs = texts.map((t) => {
      const tf = new Map();
      for (const w of terms(t)) tf.set(w, (tf.get(w) || 0) + 1);
      for (const w of tf.keys()) this.df.set(w, (this.df.get(w) || 0) + 1);
      return tf;
    });
    this.inv = new Map();
    tfs.forEach((tf, i) => {
      const v = this._weigh(tf);
      for (const [w, x] of v) { let l = this.inv.get(w); if (!l) { l = []; this.inv.set(w, l); } l.push(i, x); }
    });
  }
  idf(w) { return Math.log(1 + this.N / (this.df.get(w) || 0.5)); }
  _weigh(tf) {
    const v = new Map(); let norm = 0;
    for (const [w, c] of tf) { const x = (1 + Math.log(c)) * this.idf(w); v.set(w, x); norm += x * x; }
    norm = Math.sqrt(norm) || 1;
    for (const [w, x] of v) v.set(w, x / norm);
    return v;
  }
  vec(text) { const tf = new Map(); for (const w of terms(text)) tf.set(w, (tf.get(w) || 0) + 1); return this._weigh(tf); }
  search(text, k = 5) {
    const q = this.vec(text), sc = new Map();
    for (const [w, x] of q) {
      const l = this.inv.get(w); if (!l) continue;
      for (let j = 0; j < l.length; j += 2) sc.set(l[j], (sc.get(l[j]) || 0) + x * l[j + 1]);
    }
    return Array.from(sc, ([i, s]) => ({ i, s })).sort((a, b) => b.s - a.s).slice(0, k);
  }
  sim(qv, text) { const v = this.vec(text); let s = 0; for (const [w, x] of qv) { const y = v.get(w); if (y) s += x * y; } return s; }
}

function splitSentences(t) {
  return t.split(/(?<=[.!?…])\s+(?=[\p{Lu}\d"'“(])|\n+/u).map((s) => s.trim()).filter((s) => s.length > 1);
}
function chunkDocs(docs) {
  const chunks = [];
  const MAX = 600, MIN = 250;
  for (const d of docs) {
    const paras = d.text.split(/\n\s*\n/).map((p) => p.replace(/[ \t]+/g, ' ').trim()).filter(Boolean);
    let cur = '';
    const push = () => { if (cur.trim()) chunks.push({ t: cur.trim(), s: d.name }); cur = ''; };
    for (const p of paras) {
      if (p.length > MAX) {
        push();
        for (const s of splitSentences(p)) {
          if (cur.length + s.length > MAX && cur.length > 0) push();
          cur += (cur ? ' ' : '') + s;
        }
        push();
      } else {
        if (cur.length + p.length > MAX) push();
        cur += (cur ? '\n' : '') + p;
        if (cur.length >= MIN) push();
      }
    }
    push();
  }
  return chunks;
}
function extractiveAnswer(idx, chunks, query, hits) {
  const qv = idx.vec(query);
  const cands = [];
  hits.slice(0, 3).forEach((h, rank) => {
    const sents = splitSentences(chunks[h.i].t);
    sents.forEach((s, pos) => {
      const sc = idx.sim(qv, s) * (1 - 0.12 * rank) + h.s * 0.15;
      cands.push({ s, sc, rank, pos, src: chunks[h.i].s, sents });
    });
  });
  if (!cands.length) return null;
  cands.sort((a, b) => b.sc - a.sc);
  const best = cands[0];
  let picked = cands.filter((c) => c.sc >= best.sc * 0.6).slice(0, 3);
  // en iyi cümle çok kısaysa (ör. başlık) devamını da ekle
  if (best.s.length < 70 && best.sents[best.pos + 1] && !picked.some((c) => c.rank === best.rank && c.pos === best.pos + 1)) {
    picked.push({ s: best.sents[best.pos + 1], rank: best.rank, pos: best.pos + 1, src: best.src });
  }
  picked.sort((a, b) => a.rank - b.rank || a.pos - b.pos);
  return { text: picked.map((c) => c.s).join(' '), sources: Array.from(new Set(picked.map((c) => c.src))) };
}

/* =====================================================================
   EĞİTİM
   ===================================================================== */
const KOZALAK_SURUM = '__SURUM__';

const Train = { running: false, stopReq: false, pool: [], parsed: null, hist: [], wake: null, lastRecId: null };

function qualityLabel(loss) {
  if (loss == null || !isFinite(loss)) return '–';
  if (loss > 5) return 'Başlangıç';
  if (loss > 3.5) return 'Harfleri/kelimeleri öğreniyor';
  if (loss > 2.5) return 'Kelime kuruyor';
  if (loss > 1.6) return 'Cümle kuruyor';
  if (loss > 0.8) return 'İyi öğrendi';
  return 'Çok iyi (veriyi ezberliyor)';
}
function autoVocab(chars, preset) {
  return Math.max(400, Math.min(preset.vmax, Math.round(Math.sqrt(chars) * 3.5)));
}
function samplePrompt(rec) {
  if (rec.qa.length) {
    const p = rec.qa[Math.floor(Math.random() * rec.qa.length)];
    return { label: 'Soru: ' + p.q, parts: [{ special: TOK_KUL }, { text: p.q, max: 40 }, { special: TOK_ASI }], stop: [TOK_SON, TOK_KUL] };
  }
  const c = rec.chunks[Math.floor(Math.random() * rec.chunks.length)];
  const start = c ? c.t.split(/\s+/).slice(0, 4).join(' ') : '';
  return { label: 'Başlangıç: "' + start + '…"', parts: [{ text: start }], stop: [TOK_SON], prefix: start };
}

function setPhase(t) { $('#tr-phase').textContent = t; $('#sb-text').textContent = t; }
function setBar(f) { $('#tr-bar').style.width = Math.max(0, Math.min(100, f * 100)).toFixed(1) + '%'; }

function drawChart() {
  const cv = $('#loss-chart');
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w) return;
  const dpr = window.devicePixelRatio || 1;
  cv.width = w * dpr; cv.height = h * dpr;
  const g = cv.getContext('2d');
  g.scale(dpr, dpr);
  g.clearRect(0, 0, w, h);
  const H = Train.hist;
  const css = getComputedStyle(document.documentElement), c = (n) => css.getPropertyValue(n).trim();
  g.fillStyle = c('--muted'); g.font = '12px "Segoe UI", "Noto Sans", sans-serif';
  if (H.length < 2) { g.fillText('Kayıp grafiği eğitim başlayınca çizilir', 14, 24); return; }
  // yumuşatılmış seri
  const sm = []; let e = H[0];
  for (const x of H) { e = 0.9 * e + 0.1 * x; sm.push(e); }
  const maxV = Math.max(...sm.slice(Math.min(3, sm.length - 1))) * 1.05, minV = Math.max(0, Math.min(...sm) * 0.9);
  const pad = 34, X = (i) => pad + (i / (sm.length - 1)) * (w - pad - 10), Y = (v) => 10 + (1 - (v - minV) / (maxV - minV || 1)) * (h - 30);
  g.strokeStyle = c('--chart-grid'); g.lineWidth = 1;
  for (let k = 0; k <= 4; k++) {
    const v = minV + (maxV - minV) * k / 4, y = Y(v);
    g.beginPath(); g.moveTo(pad, y); g.lineTo(w - 10, y); g.stroke();
    g.fillText(v.toFixed(1), 4, y + 4);
  }
  g.strokeStyle = c('--chart-raw'); g.beginPath();
  H.forEach((v, i) => { const y = Y(Math.min(maxV, v)); i ? g.lineTo(X(i), y) : g.moveTo(X(i), y); }); g.stroke();
  g.beginPath(); sm.forEach((v, i) => { const y = Y(v); i ? g.lineTo(X(i), y) : g.moveTo(X(i), y); });
  g.lineTo(X(sm.length - 1), h - 20); g.lineTo(X(0), h - 20); g.closePath(); g.fillStyle = c('--chart-fill'); g.fill();
  g.strokeStyle = c('--accent-d'); g.lineWidth = 2; g.beginPath();
  sm.forEach((v, i) => { const y = Y(v); i ? g.lineTo(X(i), y) : g.moveTo(X(i), y); }); g.stroke();
  g.fillStyle = c('--muted'); g.fillText('adım ' + fmtNum(H.length), w - 90, h - 6);
}

/* =====================================================================
   HESAPLAMA KAYNAKLARI (işlemci / ekran kartı / hibrit)
   Seçim eğitim sırasında değiştirilebilir; zamanlayıcı her adımın başında
   işçileri (worker) yeni seçime göre ekler, kapatır veya ekran kartını açar.
   ===================================================================== */
const RES_KEY = 'kozalak-kaynak';
const GPUInfo = { checked: false, ok: false, name: '', why: '' };
const MODE_LABEL = { cpu: 'İşlemci', gpu: 'Ekran kartı', hibrit: 'Hibrit' };
const GPU_MICRO = { hizli: 8, dengeli: 8, guclu: 4 };   // ekran kartı mikro-yığın boyu (dizi)
const GPU_ONLY_SEQS = 16;                               // yalnız ekran kartında adım başına dizi

function maxCores() { return navigator.hardwareConcurrency || 4; }
function defaultCores() { return Math.max(1, Math.min(maxCores() - 1, 8)); }

function loadRes() {
  let r = null;
  try { r = JSON.parse(localStorage.getItem(RES_KEY) || 'null'); } catch (e) { /* yok */ }
  r = r && typeof r === 'object' ? r : {};
  return {
    mode: ['cpu', 'gpu', 'hibrit'].includes(r.mode) ? r.mode : 'cpu',
    cores: Math.max(1, Math.min(maxCores(), parseInt(r.cores, 10) || defaultCores())),
    gpuPct: Math.max(10, Math.min(100, parseInt(r.gpuPct, 10) || 100)),
  };
}
Train.res = loadRes();
Train.resDirty = false;

async function probeGPU() {
  try {
    if (!navigator.gpu) throw new Error('Bu tarayıcıda WebGPU desteği yok veya kapalı.');
    const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!a) throw new Error('Tarayıcı kullanılabilir bir ekran kartı bulamadı.');
    const i = a.info || {};
    GPUInfo.ok = true;
    GPUInfo.name = [i.description, i.vendor].filter(Boolean).join(' · ') || 'WebGPU';
  } catch (e) {
    GPUInfo.ok = false; GPUInfo.why = e.message;
  }
  GPUInfo.checked = true;
  if (!GPUInfo.ok && Train.res.mode !== 'cpu') Train.res.mode = 'cpu';
  $('#sb-cores').textContent = `${maxCores()} çekirdek · ekran kartı ${GPUInfo.ok ? 'var' : 'yok'}`;
  refreshRes();
}

function setRes(patch) {
  Object.assign(Train.res, patch);
  try { localStorage.setItem(RES_KEY, JSON.stringify(Train.res)); } catch (e) { /* yok */ }
  if (Train.running) Train.resDirty = true;
  refreshRes();
}

function buildResBox(el) {
  el.innerHTML = `
    <div class="seg" role="radiogroup" aria-label="Hesaplama birimi">
      <button type="button" role="radio" data-mode="cpu">${ico('cpu')}İşlemci</button>
      <button type="button" role="radio" data-mode="gpu">${ico('gpu')}Ekran kartı</button>
      <button type="button" role="radio" data-mode="hibrit">${ico('mix')}Hibrit</button>
    </div>
    <div class="res-sliders">
      <label class="rs" data-k="cores"><span>İşlemci çekirdeği</span><input type="range" min="1" max="${maxCores()}" step="1"><b></b></label>
      <label class="rs" data-k="gpuPct"><span>Ekran kartı gücü</span><input type="range" min="10" max="100" step="10"><b></b></label>
    </div>
    <p class="muted small res-note"></p>`;
  $$('.seg button', el).forEach((b) => (b.onclick = () => setRes({ mode: b.dataset.mode })));
  $$('.rs', el).forEach((l) => {
    const k = l.dataset.k, inp = $('input', l);
    inp.oninput = () => setRes({ [k]: parseInt(inp.value, 10) });
  });
}

function refreshRes() {
  const r = Train.res;
  for (const el of $$('.res-box')) {
    $$('.seg button', el).forEach((b) => {
      const gpuNeeded = b.dataset.mode !== 'cpu';
      b.disabled = gpuNeeded && !GPUInfo.ok;
      b.title = b.disabled ? 'Ekran kartı kullanılamıyor: ' + GPUInfo.why : '';
      b.setAttribute('aria-checked', String(b.dataset.mode === r.mode));
    });
    const c = $('.rs[data-k=cores]', el), g = $('.rs[data-k=gpuPct]', el);
    $('input', c).value = r.cores; $('b', c).textContent = r.cores + ' / ' + maxCores();
    $('input', g).value = r.gpuPct; $('b', g).textContent = '%' + r.gpuPct;
    c.classList.toggle('off', r.mode === 'gpu'); $('input', c).disabled = r.mode === 'gpu';
    g.classList.toggle('off', r.mode === 'cpu' || !GPUInfo.ok); $('input', g).disabled = r.mode === 'cpu' || !GPUInfo.ok;
    let note;
    if (!GPUInfo.checked) note = 'Ekran kartı denetleniyor...';
    else if (!GPUInfo.ok) note = ico('info') + esc('Ekran kartı kullanılamıyor: ' + GPUInfo.why + ' Eğitim işlemcide yapılır. WebGPU desteği tarayıcıya, sürüme ve işletim sistemine göre değişir; Firefox\'ta about:config sayfasındaki dom.webgpu.enabled ayarıyla açılabilir.');
    else note = ico('gpu') + esc((GPUInfo.name && GPUInfo.name !== 'WebGPU' ? 'Ekran kartı: ' + GPUInfo.name + '. ' : 'Ekran kartı WebGPU ile kullanılabilir. ')) + esc({
      cpu: 'Hesaplama yalnızca işlemci çekirdeklerinde yapılır.',
      gpu: 'Hesaplama ekran kartında yapılır; işlemci büyük ölçüde boşta kalır.',
      hibrit: 'İşlemci ve ekran kartı aynı anda çalışır. Ekran kartının her adımdaki iş miktarı, ikisi aynı anda bitecek şekilde otomatik ayarlanır.',
    }[r.mode]);
    $('.res-note', el).innerHTML = note;
  }
}

function resSummary(cpuTok, gpuTok, cores) {
  if (cpuTok && gpuTok) return 'hibrit';
  if (gpuTok) return 'gpu';
  return 'cpu';
}

/* =====================================================================
   EĞİTİM ZAMANLAYICISI
   Her adımda etkin birimler (işlemci işçileri ve/veya ekran kartı işçisi)
   aynı parametrelerle kendi yığınlarının gradyanını hesaplar. Gradyanlar
   kayıp ağırlıklarına göre birleştirilir ve AdamW tek kez uygulanır.
   ===================================================================== */
async function trainModel(rec, preset, minutes, isContinue) {
  const cfg = rec.cfg, T = cfg.T;
  const tset = rec.train || { qw: 1, pQA: 0.6 };
  const gpuB = GPU_MICRO[rec.preset] || 8;
  const U = Train.units = { cpu: [], gpu: null, gpuK: 1, gpuFail: null };
  Train.curRec = rec; Train.ema = rec.stats.loss;
  $('#btn-mr').disabled = false;
  const mix = { cpu: 0, gpu: 0, cpuRate: 0, gpuRate: 0 };
  let seedN = 0;
  const initMsg = (gpu) => ({
    type: 'initTrain', cfg, B: gpu ? gpuB : preset.B, gpu, docTokens: rec.docTokens, qaTokens: rec.qaTokens, qaStarts: rec.qaStarts,
    merges: rec.merges, seed: (Date.now() + (++seedN) * 7919) & 0x7fffffff, qw: tset.qw, pQA: tset.pQA,
  });
  const dropGPU = (e) => {
    if (U.gpu) U.gpu.terminate();
    U.gpu = null;
    U.gpuFail = (e && e.message ? e.message : String(e)).split('\n')[0];
    toast('Ekran kartı kullanılamadı, eğitim işlemciyle sürüyor: ' + U.gpuFail, 'err');
    if (Train.res.mode === 'gpu') setRes({ mode: 'cpu' });
    Train.resDirty = true;
  };
  async function sync() {
    const r = Train.res;
    const wantGpu = r.mode !== 'cpu' && GPUInfo.ok && !U.gpuFail;
    if (wantGpu && !U.gpu) {
      setPhase('Ekran kartı hazırlanıyor...');
      const w = new EngineWorker();
      try { await w.run(initMsg(true)); U.gpu = w; U.gpuK = 1; }
      catch (e) { w.terminate(); dropGPU(e); }
    } else if (!wantGpu && U.gpu) { U.gpu.terminate(); U.gpu = null; }
    if (!U.gpu) mix.gpuRate = 0;
    const wantCpu = r.mode === 'gpu' && U.gpu ? 0 : r.cores;
    while (U.cpu.length > wantCpu) U.cpu.pop().terminate();
    if (!wantCpu) mix.cpuRate = 0;
    if (U.cpu.length < wantCpu) {
      setPhase(`${wantCpu} işlemci çekirdeği hazırlanıyor...`);
      const add = [];
      for (let i = U.cpu.length; i < wantCpu; i++) add.push(new EngineWorker());
      await Promise.all(add.map((w) => w.run(initMsg(false))));
      U.cpu.push(...add);
    }
    Train.pool = U.cpu.concat(U.gpu ? [U.gpu] : []);
    setPhase('Eğitiliyor... Model metindeki bir sonraki parçayı tahmin etmeyi öğreniyor.');
  }
  await sync();

  const n = rec.params.length;
  const m = new Float32Array(n), v = new Float32Array(n), gsum = new Float32Array(n), ranges = decayRanges(cfg);
  const budget = minutes > 0 ? minutes * 60000 : Infinity;
  const peak = isContinue ? preset.lr * 0.5 : preset.lr, minLr = peak * 0.1;
  const warm = isContinue ? 10 : 40;
  let step = 0, ema = null;
  const t0 = performance.now();
  let lastUi = 0, lastSample = t0, lastSave = t0;
  const sess = { t: Date.now(), from: rec.stats.loss, steps0: rec.stats.steps };
  rec.stats.samples = rec.stats.samples || [];
  rec.stats.sessions = rec.stats.sessions || [];
  Train.hist = rec.stats.lossHist ? rec.stats.lossHist.slice() : [];

  const doSample = async () => {
    const w = U.cpu[0] || U.gpu;
    if (!w) return;
    const sp = samplePrompt(rec);
    try {
      const r = await w.run({ type: 'sample', cfg, params: rec.params, parts: sp.parts, stop: sp.stop, maxNew: 50, temperature: 0.5 });
      const outText = (sp.prefix ? sp.prefix : '') + r.text;
      $('#tr-sample').textContent = sp.label + '\n→ ' + outText;
      const S = rec.stats.samples;
      S.push({ s: rec.stats.steps, l: ema != null ? +ema.toFixed(3) : null, p: sp.label.slice(0, 160), o: outText.slice(0, 300), t: Date.now() });
      // günlük büyüdükçe eski örnekler seyreltilir (ilk ve son örnekler korunur)
      if (S.length > 60) rec.stats.samples = S.filter((_, i) => i === 0 || i >= S.length - 20 || i % 2 === 0);
    } catch (e) { /* örnek üretimi hatası eğitimi durdurmaz */ }
  };

  while (!Train.stopReq) {
    if (Train.resDirty) { Train.resDirty = false; await sync(); continue; }
    const el = performance.now() - t0;
    if (step > 0 && el >= budget) break;
    let lr;
    if (step < warm) lr = peak * (step + 1) / warm;
    else if (budget === Infinity) lr = peak;
    else { const p = Math.min(1, el / budget); lr = minLr + 0.5 * (peak - minLr) * (1 + Math.cos(Math.PI * p)); }

    const r = Train.res, jobs = [];
    for (const w of U.cpu) jobs.push(w.run({ type: 'step', params: rec.params }).then((x) => Object.assign(x, { dev: 'cpu' })));
    let k = 0;
    if (U.gpu) {
      k = U.cpu.length ? U.gpuK : Math.max(1, Math.round(GPU_ONLY_SEQS / gpuB));
      const g = U.gpu;
      jobs.push(g.run({ type: 'step', params: rec.params, mb: k, pct: r.gpuPct })
        .then((x) => Object.assign(x, { dev: 'gpu' }))
        .catch((e) => { if (U.gpu === g) dropGPU(e); return null; }));
    }
    if (!jobs.length) { Train.resDirty = true; continue; }
    const res = (await Promise.all(jobs)).filter(Boolean);
    if (!res.length) continue;

    let W = 0;
    for (const x of res) W += x.wsum;
    W = Math.max(1e-6, W);
    gsum.fill(0);
    let loss = 0;
    for (const x of res) {
      const f = x.wsum / W, g = x.grads;
      for (let i = 0; i < n; i++) gsum[i] += g[i] * f;
      loss += x.loss * f;
    }
    if (!isFinite(loss)) throw new Error('Eğitim kararsızlaştı (kayıp sonsuz). Daha küçük bir model seçmeyi deneyin.');
    let norm = 0;
    for (let i = 0; i < n; i++) norm += gsum[i] * gsum[i];
    norm = Math.sqrt(norm);
    if (norm > 1) { const s = 1 / norm; for (let i = 0; i < n; i++) gsum[i] *= s; }
    adamw(rec.params, gsum, m, v, lr, step + 1, ranges, 0.1);
    step++;
    rec.stats.steps++;

    // katkı ve hız; hibritte ekran kartının iş miktarı işlemcinin süresine göre dengelenir
    let cpuMs = 0, cpuTok = 0, gpuTok = 0, gpuMs = 0;
    for (const x of res) {
      if (x.dev === 'cpu') { cpuTok += x.seqs * T; cpuMs = Math.max(cpuMs, x.ms); }
      else { gpuTok += x.seqs * T; gpuMs = x.ms; }
    }
    mix.cpu += cpuTok; mix.gpu += gpuTok;
    if (cpuMs) mix.cpuRate = mix.cpuRate ? 0.8 * mix.cpuRate + 0.2 * (cpuTok / cpuMs * 1000) : cpuTok / cpuMs * 1000;
    if (gpuMs) mix.gpuRate = mix.gpuRate ? 0.8 * mix.gpuRate + 0.2 * (gpuTok / gpuMs * 1000) : gpuTok / gpuMs * 1000;
    if (U.gpu && U.cpu.length && gpuMs && cpuMs && k) {
      const target = Math.max(1, Math.min(24, Math.round(cpuMs / (gpuMs / k))));
      U.gpuK = Math.max(1, Math.round(0.5 * U.gpuK + 0.5 * target));
    }
    rec.stats.tokensSeen += cpuTok + gpuTok;
    ema = ema === null ? loss : 0.92 * ema + 0.08 * loss;
    Train.ema = ema;
    Train.hist.push(+loss.toFixed(4));
    if (Train.hist.length > 4000) Train.hist = Train.hist.filter((_, i) => i % 2 === 0);

    const now = performance.now();
    if (now - lastUi > 400) {
      lastUi = now;
      const elapsed = (now - t0) / 1000;
      $('#st-step').textContent = fmtNum(rec.stats.steps);
      $('#st-loss').textContent = ema.toFixed(3);
      $('#st-qual').textContent = qualityLabel(ema);
      $('#st-speed').textContent = fmtNum((mix.cpu + mix.gpu) / elapsed) + ' tok/sn';
      $('#st-elapsed').textContent = fmtDur(elapsed);
      if (budget !== Infinity) {
        $('#st-eta').textContent = fmtDur((budget - (now - t0)) / 1000);
        setBar((now - t0) / budget);
      } else { $('#st-eta').textContent = 'siz durdurana kadar'; setBar(0); }
      renderMix(mix, U, k, gpuB);
      drawChart();
    }
    if (now - lastSample > 40000 || step === 30) { lastSample = now; await doSample(); }
    if (now - lastSave > 300000) {
      lastSave = now;
      rec.stats.loss = ema; rec.stats.lossHist = Train.hist.slice(-1500); rec.updated = Date.now();
      try { await DB.save(rec); } catch (e) { console.warn(e); }
    }
  }
  const secs = (performance.now() - t0) / 1000;
  rec.stats.seconds += secs;
  rec.stats.loss = ema;
  rec.stats.lossHist = Train.hist.slice(-1500);
  setBar(1);
  drawChart();
  if (step > 0) {
    await doSample();
    rec.stats.sessions.push({
      t: sess.t, sec: Math.round(secs), steps: rec.stats.steps - sess.steps0, from: sess.from != null ? +sess.from.toFixed(3) : null,
      to: ema != null ? +ema.toFixed(3) : null, cpuTok: mix.cpu, gpuTok: mix.gpu, dev: resSummary(mix.cpu, mix.gpu),
    });
  }
}

function renderMix(mix, U, k, gpuB) {
  const tot = mix.cpu + mix.gpu || 1;
  const pc = Math.round(mix.cpu / tot * 100), pg = 100 - pc;
  $('#mx-bcpu').style.width = (mix.cpu / tot * 100) + '%';
  $('#mx-bgpu').style.width = (mix.gpu / tot * 100) + '%';
  // çalışıyorsa son hız, kapalıysa "kapalı"; yüzde bu oturumdaki toplam paydır
  const lab = (on, rate, share, tok) => (on ? (rate ? fmtNum(rate) + ' tok/sn' : 'başlıyor') : 'kapalı') + (tok ? ` · pay %${share}` : '');
  $('#mx-cpu').textContent = lab(U.cpu.length > 0, mix.cpuRate, pc, mix.cpu);
  $('#mx-gpu').textContent = lab(!!U.gpu, mix.gpuRate, pg, mix.gpu);
  let bal = '';
  if (U.gpu && U.cpu.length) bal = `Dengeleyici: ekran kartı her adımda ${k} mikro-yığın (${k * gpuB} dizi) işliyor, ${U.cpu.length} çekirdek ${U.cpu.length * 2} dizi.`;
  else if (U.gpu) bal = `Ekran kartı her adımda ${k} mikro-yığın işliyor.`;
  else if (U.gpuFail) bal = 'Ekran kartı devre dışı: ' + U.gpuFail;
  $('#mx-bal').textContent = bal;
}

async function runTraining(job) {
  if (Train.running) return;
  Train.running = true; Train.stopReq = false; Train.hist = [];
  $('#create-form').classList.add('hidden');
  $('#train-panel').classList.remove('hidden');
  $('#tr-done').classList.add('hidden');
  $('#tr-done-msg').textContent = 'Model kaydedildi.';
  $('#tr-done').classList.remove('fail');
  $('#btn-done-chat').classList.remove('hidden');
  $('#btn-stop').classList.remove('hidden');
  $('#btn-stop').disabled = false;
  $('#btn-mr').disabled = true; Train.curRec = null;
  $('#tr-sample').textContent = 'Henüz örnek yok...';
  ['#st-step', '#st-loss', '#st-qual', '#st-speed', '#st-eta'].forEach((s) => ($(s).textContent = '–'));
  setBar(0); drawChart();
  try { if (navigator.wakeLock) Train.wake = await navigator.wakeLock.request('screen'); } catch (e) { /* desteklenmiyor */ }
  let rec = null;
  try {
    const preset = PRESETS[job.preset];
    if (job.continueId) {
      rec = await DB.getFull(job.continueId);
      if (!rec) throw new Error('Model bulunamadı');
      $('#tr-title').textContent = 'Eğitime devam: ' + rec.name;
    } else {
      const parsed = job.parsed;
      $('#tr-title').textContent = 'Eğitim: ' + job.name;
      setPhase('Belgeler parçalara ayrılıyor ve arama dizini kuruluyor...');
      await new Promise((r) => setTimeout(r, 30));
      const chunks = chunkDocs(parsed.docs);
      const cidx = chunks.length ? new TextIndex(chunks.map((c) => c.t)) : null;
      const qa = parsed.qa.map((p) => {
        let ctx = null;
        if (cidx) { const h = cidx.search(p.q, 1)[0]; if (h && h.s >= 0.2) ctx = chunks[h.i].t; }
        return { q: p.q, a: p.a, src: p.src, ctx };
      });
      const vocab = autoVocab(parsed.chars, preset);
      const w0 = new EngineWorker();
      Train.pool = [w0];
      const prep = await w0.run({ type: 'prep', docs: parsed.docs.map((d) => d.text), qa, vocabSize: vocab, T: preset.T }, null, (pm) => { setPhase(pm.phase); setBar(pm.frac); });
      w0.terminate();
      if (Train.stopReq) throw new Error('İptal edildi');
      const cfg = { V: TOK_BASE + prep.merges.length / 2, T: preset.T, C: preset.C, L: preset.L, NH: preset.NH };
      rec = {
        id: uid(), name: job.name, created: Date.now(), updated: Date.now(), preset: job.preset, cfg,
        merges: prep.merges, params: initParams(cfg, (Date.now() & 0xffff) + 1),
        docTokens: prep.docTokens, qaTokens: prep.qaTokens, qaStarts: prep.qaStarts,
        qa: qa.map(({ q, a, src }) => ({ q, a, src })), chunks, train: job.train,
        stats: { files: parsed.files.filter((f) => f.status === 'ok').length, chars: parsed.chars, tokens: prep.docTokens.length + prep.qaTokens.length, steps: 0, tokensSeen: 0, seconds: 0, loss: null, lossHist: [] },
      };
      setPhase(`Sözlük hazır: ${fmtNum(cfg.V)} token · Veri: ${fmtNum(rec.stats.tokens)} token · Model: ${fmtParams(countParams(cfg))} parametre`);
    }
    await trainModel(rec, PRESETS[rec.preset] || preset, job.minutes, !!job.continueId);
    setPhase('Kaydediliyor...');
    rec.updated = Date.now();
    await DB.save(rec);
    Train.lastRecId = rec.id;
    setPhase(`Tamamlandı. ${fmtNum(rec.stats.steps)} adım, son kayıp ${rec.stats.loss != null ? rec.stats.loss.toFixed(3) : '–'} (${qualityLabel(rec.stats.loss)})`);
    $('#tr-done').classList.remove('hidden');
    toast('Model kaydedildi: ' + rec.name, 'ok');
  } catch (e) {
    console.error(e);
    if (rec && rec.stats && rec.stats.steps > 0) {
      try { await DB.save(rec); Train.lastRecId = rec.id; $('#tr-done').classList.remove('hidden'); } catch (e2) { /* yok */ }
    }
    setPhase('Hata: ' + e.message.split('\n')[0]);
    toast('Eğitim hatası: ' + e.message.split('\n')[0], 'err');
    if (!rec || !rec.stats || !rec.stats.steps) {
      $('#tr-done-msg').textContent = 'Eğitim tamamlanamadı, model kaydedilmedi.';
      $('#tr-done').classList.add('fail');
      $('#btn-done-chat').classList.add('hidden');
      $('#tr-done').classList.remove('hidden');
    }
  } finally {
    for (const w of Train.pool) w.terminate();
    Train.pool = []; Train.units = null; Train.resDirty = false;
    // MR açıksa son ağırlıkları gönder ve canlı güncellemeyi bitir
    if (MR.live && rec && rec.stats && rec.stats.steps) mrLiveSnapshot('kozalak-mr-guncelle', true);
    mrStopLive();
    Train.curRec = null;
    $('#btn-mr').disabled = true;
    Train.running = false;
    $('#btn-stop').classList.add('hidden');
    if (Train.wake) { Train.wake.release().catch(() => {}); Train.wake = null; }
  }
}

/* =====================================================================
   İÇE / DIŞA AKTARMA (.kzm dosya biçimi)
   [ 'KZM1' | uint32 başlık uzunluğu | JSON başlık | dolgu | ikili diziler ]
   Eski sürümlerin ürettiği .yzm dosyaları ('YZM1') da içe aktarılabilir.
   ===================================================================== */
function kzmBlob(rec) {
  const arrays = [['params', rec.params], ['docTokens', rec.docTokens], ['qaTokens', rec.qaTokens], ['qaStarts', rec.qaStarts]];
  const meta = {};
  for (const k of Object.keys(rec)) if (!DATA_KEYS.includes(k)) meta[k] = rec[k];
  // version: .kzm biçiminin sürümü; app: dosyayı yazan Kozalak sürümü (bilgi amaçlı)
  const header = { format: 'kozalak-model', version: 1, app: KOZALAK_SURUM, meta, merges: rec.merges, qa: rec.qa, chunks: rec.chunks, arrays: [] };
  let off = 0;
  for (const [name, arr] of arrays) {
    const type = arr instanceof Float32Array ? 'f32' : arr instanceof Uint16Array ? 'u16' : 'i32';
    header.arrays.push({ name, type, length: arr.length, offset: off });
    off += arr.byteLength; off += (4 - (off % 4)) % 4;
  }
  const hb = new TextEncoder().encode(JSON.stringify(header));
  const pre = new Uint8Array(8);
  pre.set([0x4B, 0x5A, 0x4D, 0x31]); // KZM1
  new DataView(pre.buffer).setUint32(4, hb.length, true);
  const pad = (4 - ((8 + hb.length) % 4)) % 4;
  const parts = [pre, hb, new Uint8Array(pad)];
  for (const [, arr] of arrays) {
    parts.push(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength));
    const p = (4 - (arr.byteLength % 4)) % 4; if (p) parts.push(new Uint8Array(p));
  }
  return new Blob(parts, { type: 'application/octet-stream' });
}

async function exportModel(id) {
  const rec = await DB.getFull(id);
  const blob = kzmBlob(rec);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = rec.name.replace(/[\\/:*?"<>|]+/g, '_') + '.kzm';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast(`Dışa aktarıldı: ${a.download} (${fmtBytes(blob.size)})`, 'ok');
}

async function importModelFile(file) {
  const buf = await file.arrayBuffer();
  const u8 = new Uint8Array(buf);
  const magic = String.fromCharCode(u8[0], u8[1], u8[2], u8[3]);
  if (magic !== 'KZM1' && magic !== 'YZM1') throw new Error(file.name + ': geçerli bir .kzm model dosyası değil');
  const hlen = new DataView(buf).getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + hlen)));
  if (header.format !== 'kozalak-model' && header.format !== 'yerel-yz-model') throw new Error('Bilinmeyen model biçimi');
  const base = 8 + hlen + ((4 - ((8 + hlen) % 4)) % 4);
  const rec = Object.assign({}, header.meta, { merges: header.merges, qa: header.qa, chunks: header.chunks });
  for (const a of header.arrays) {
    const C = a.type === 'f32' ? Float32Array : a.type === 'u16' ? Uint16Array : Int32Array;
    rec[a.name] = new C(buf.slice(base + a.offset, base + a.offset + a.length * C.BYTES_PER_ELEMENT));
  }
  if (rec.params.length !== countParams(rec.cfg)) throw new Error('Model dosyası bozuk (parametre sayısı uyuşmuyor)');
  const existing = await DB.listMeta();
  if (existing.some((m) => m.id === rec.id)) rec.id = uid();
  if (existing.some((m) => m.name === rec.name)) rec.name += ' (içe aktarıldı)';
  await DB.save(rec);
  return rec;
}

/* =====================================================================
   KOZALAK MR
   3B görüntüleyici (src/mr.html) ayrı bir belgedir; tam ekran bir iframe'de
   açılır, böylece biçimleri ve betikleri uygulamayla karışmaz. Model ona
   .kzm biçiminde postMessage ile gönderilir. Eğitim sırasında açılırsa
   ağırlıklar belirli aralıklarla yeniden gönderilir.
   ===================================================================== */
const MR = { wrap: null, frame: null, url: null, ready: false, queue: null, live: false, timer: null };
const MR_LIVE_MS = 30000;

function mrOpen(first) {
  if (!MR.wrap) {
    const w = document.createElement('div');
    w.className = 'mr-wrap'; w.hidden = true;
    w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Kozalak MR');
    document.body.appendChild(w);
    MR.wrap = w;
  }
  MR.url = MR.url || URL.createObjectURL(new Blob([MR_HTML], { type: 'text/html' }));
  const f = document.createElement('iframe');
  f.title = 'Kozalak MR';
  f.src = MR.url;
  f.onload = () => { try { f.contentWindow.focus(); } catch (e) { /* yok */ } };
  MR.frame = f; MR.ready = false; MR.queue = first;
  MR.wrap.replaceChildren(f);
  MR.wrap.hidden = false;
  document.body.classList.add('mr-open');
}

function mrSend(msg) {
  if (!MR.frame) return;
  if (!MR.ready) { MR.queue = msg; return; }
  MR.frame.contentWindow.postMessage(msg, '*', [msg.buf]);
}

function mrClose() {
  if (!MR.wrap) return;
  MR.wrap.replaceChildren();   // iframe kaldırılınca WebGL ve bellek serbest kalır
  MR.wrap.hidden = true;
  MR.frame = null; MR.ready = false; MR.queue = null;
  mrStopLive();
  document.body.classList.remove('mr-open');
}

window.addEventListener('message', (e) => {
  if (!MR.frame || e.source !== MR.frame.contentWindow) return;
  const d = e.data || {};
  if (d.type === 'kozalak-mr-hazir') {
    MR.ready = true;
    if (MR.queue) { const q = MR.queue; MR.queue = null; mrSend(q); }
  } else if (d.type === 'kozalak-mr-kapat') mrClose();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && MR.frame) mrClose(); });

async function openModelMR(id) {
  const rec = await DB.getFull(id);
  if (!rec) return;
  const buf = await kzmBlob(rec).arrayBuffer();
  mrOpen({ type: 'kozalak-mr-ac', buf, name: rec.name, live: null });
}

// Eğitim sürerken: o anki ağırlıkların anlık kopyası (Blob oluşturulurken veriler kopyalanır)
async function mrLiveSnapshot(type, done) {
  const rec = Train.curRec;
  if (!rec || !MR.frame) return;
  const live = { step: rec.stats.steps, loss: Train.ema, done: !!done };
  const buf = await kzmBlob(rec).arrayBuffer();
  mrSend({ type, buf, name: rec.name, live });
}
function mrWatchTraining() {
  if (!Train.curRec) return;
  mrOpen(null);
  MR.live = true;
  mrLiveSnapshot('kozalak-mr-ac');
  clearInterval(MR.timer);
  MR.timer = setInterval(() => { if (MR.live && Train.running) mrLiveSnapshot('kozalak-mr-guncelle'); }, MR_LIVE_MS);
}
function mrStopLive() { MR.live = false; clearInterval(MR.timer); MR.timer = null; }

/* =====================================================================
   MODELLERİM EKRANI
   ===================================================================== */
async function renderModels() {
  const list = (await DB.listMeta()).sort((a, b) => b.updated - a.updated);
  const el = $('#model-list');
  if (!DB.ok) $('#storage-note').innerHTML = '<span class="warn">' + ico('warn') + 'Tarayıcı yerel depoya izin vermiyor. Modeller sayfa kapanınca silinir; lütfen dışa aktararak kaydedin.</span>';
  if (!list.length) {
    el.innerHTML = '<div class="empty">Kitaplıkta henüz model yok.<br><br><button class="btn primary" data-go="create">' + ico('create') + 'İlk Modeli Oluştur</button><br><br>veya bir .kzm dosyasını içe aktarın.</div>';
    return;
  }
  el.innerHTML = list.map((m) => `
    <div class="mcard" data-id="${esc(m.id)}">
      <span class="m-ico"><span class="logo"></span></span>
      <div>
      <h3>${esc(m.name)}</h3>
      <div class="mmeta">
        <span>Boyut: <b>${esc((PRESETS[m.preset] || {}).label || '?')} · ${fmtParams(m.nParams)} parametre</b></span>
        <span>Eğitim: <b>${fmtDur(m.stats.seconds)}</b> (${fmtNum(m.stats.steps)} adım)</span>
        <span>Kayıp: <b>${m.stats.loss != null ? m.stats.loss.toFixed(3) : '–'}</b> · ${esc(qualityLabel(m.stats.loss))}</span>
        <span>Veri: <b>${fmtNum(m.stats.files)} dosya, ${fmtNum(m.stats.chars)} karakter</b></span>
        <span>Soru-cevap: <b>${fmtNum(m.nQA)}</b> · Belge parçası: <b>${fmtNum(m.nChunks)}</b></span>
        <span>Dosya boyutu: <b>~${fmtBytes(m.bytes)}</b></span>
        <span>Güncellendi: <b>${fmtDate(m.updated)}</b></span>
      </div>
      <div class="mbtns">
        <button class="btn primary sm" data-act="chat">${ico('chat')}Sohbet Et</button>
        <button class="btn sm" data-act="mr" title="Modelin içini 3B olarak incele">${ico('mr')}MR'da Aç</button>
        <button class="btn sm" data-act="export">${ico('download')}Dışa Aktar</button>
        <button class="btn sm" data-act="continue">${ico('forward')}Eğitime Devam Et</button>
        <button class="btn sm" data-act="log">${ico('rings')}Günlük</button>
        <button class="btn sm" data-act="rename">${ico('edit')}Yeniden Adlandır</button>
        <button class="btn danger sm" data-act="delete">${ico('trash')}Sil</button>
      </div>
      </div>
    </div>`).join('');
}

/* =====================================================================
   MODEL GÜNLÜĞÜ
   Büyüme halkaları: her eğitim oturumu, ağaç halkası gibi dışa doğru bir
   halka ekler. Halkanın kalınlığı oturumdaki adım sayısıyla, rengi
   kullanılan kaynakla (işlemci / ekran kartı / hibrit) belirlenir.
   Gelişim günlüğü: eğitim boyunca üretilen örnek çıktılar.
   ===================================================================== */
const DEV_COLOR = { cpu: 'var(--accent)', gpu: 'var(--copper)' };

function logSessions(meta) {
  const st = meta.stats, list = (st.sessions || []).slice();
  const known = list.reduce((s, x) => s + x.steps, 0);
  // bu sürümden önceki eğitimler ayrıntı tutmadığından tek halka olarak gösterilir
  if (st.steps > known) list.unshift({ legacy: true, steps: st.steps - known, sec: Math.max(0, Math.round(st.seconds - list.reduce((s, x) => s + x.sec, 0))), dev: 'cpu' });
  return list;
}

function ringsSVG(list) {
  const cx = 100, core = 9, room = 88 - core;
  const shown = list.slice(-40);
  // kalınlık adım sayısının logaritmasıyla artar; halkalar sığmazsa hepsi orantılı inceltilir
  const ws = shown.map((x) => 4 + 6 * Math.log10(Math.max(1, x.steps)));
  const k = Math.min(1, room / (ws.reduce((a, b) => a + b, 0) || 1));
  let r = core, rings = '';
  const circ = (rr, w, color, extra) => `<circle cx="${cx}" cy="${cx}" r="${rr.toFixed(2)}" style="stroke:${color}${extra || ''}" stroke-width="${w.toFixed(2)}"/>`;
  shown.forEach((x, i) => {
    const w = ws[i] * k, gap = Math.min(1.2, w * 0.15);
    const tip = `${i + 1}. halka · ${x.legacy ? 'önceki eğitimler' : fmtDate(x.t)} · ${fmtNum(x.steps)} adım · ${MODE_LABEL[x.dev] || ''}`;
    let body;
    if (x.dev === 'hibrit') {
      // iç yarı işlemci, dış yarı ekran kartı; bölünme oranı ekran kartının payıdır
      const share = x.gpuTok / Math.max(1, x.gpuTok + x.cpuTok), wc = (w - gap) * (1 - share), wg = (w - gap) * share;
      body = circ(r + wc / 2, wc, DEV_COLOR.cpu) + circ(r + wc + wg / 2, wg, DEV_COLOR.gpu);
    } else body = circ(r + (w - gap) / 2, w - gap, DEV_COLOR[x.dev] || DEV_COLOR.cpu, x.legacy ? ';opacity:.45' : '');
    rings += `<g><title>${esc(tip)}</title>${body}</g>`;
    r += w;
  });
  return `<svg class="rings" viewBox="0 0 200 200" role="img" aria-label="Büyüme halkaları: ${shown.length} eğitim oturumu">` +
    `<circle cx="${cx}" cy="${cx}" r="${(r + 1).toFixed(2)}" class="bark"/><circle cx="${cx}" cy="${cx}" r="${core - 2}" class="core"/>${rings}</svg>`;
}

async function showLog(id) {
  const meta = await DB.getMeta(id);
  if (!meta) return;
  const st = meta.stats, list = logSessions(meta), samples = st.samples || [];
  $('#dlg-log-title').textContent = 'Model günlüğü — ' + meta.name;
  const rows = list.map((x) => `<tr><td>${x.legacy ? 'Önceki eğitimler' : esc(fmtDate(x.t))}</td><td>${fmtDur(x.sec)}</td><td>${fmtNum(x.steps)}</td>` +
    `<td>${x.legacy ? '–' : (x.from != null ? x.from.toFixed(2) : 'başlangıç') + ' → ' + (x.to != null ? x.to.toFixed(2) : '–')}</td>` +
    `<td>${x.legacy ? 'İşlemci' : esc(MODE_LABEL[x.dev] || '–')}${x.gpuTok && x.cpuTok ? ` <span class="muted">(ekran kartı payı %${Math.round(x.gpuTok / (x.gpuTok + x.cpuTok) * 100)})</span>` : ''}</td></tr>`).join('');
  const tl = samples.length
    ? samples.map((x) => `<div class="tl-item"><div class="tl-meta">Adım <b>${fmtNum(x.s)}</b>${x.l != null ? ` · kayıp <b>${x.l.toFixed(2)}</b> · ${esc(qualityLabel(x.l))}` : ''} · ${esc(fmtDate(x.t))}</div>` +
      `<div class="tl-p">${esc(x.p)}</div><div class="tl-o">→ ${esc(x.o)}</div></div>`).join('')
    : '<p class="muted small">Bu model için kayıtlı örnek yok. Örnekler eğitim sırasında yaklaşık 40 saniyede bir kaydedilir.</p>';
  $('#log-body').innerHTML = `
    <div class="log-top">
      <div>${ringsSVG(list)}<p class="rings-cap">İçten dışa: ilk eğitimden son eğitime</p></div>
      <div>
        <div class="sumgrid">
          <div><span>Toplam eğitim</span><b>${fmtDur(st.seconds)}</b></div>
          <div><span>Adım</span><b>${fmtNum(st.steps)}</b></div>
          <div><span>Görülen token</span><b>${fmtNum(st.tokensSeen || 0)}</b></div>
          <div><span>Son kayıp</span><b>${st.loss != null ? st.loss.toFixed(3) : '–'}</b></div>
        </div>
        <div class="log-legend"><span><i class="sw cpu"></i>İşlemci</span><span><i class="sw gpu"></i>Ekran kartı</span><span><i class="sw hib"></i>Hibrit</span><span class="muted">Halka kalınlığı adım sayısıyla artar.</span></div>
        <div class="log-h">Eğitim oturumları</div>
        <div class="ftable"><table><thead><tr><th>Tarih</th><th>Süre</th><th>Adım</th><th>Kayıp</th><th>Kaynak</th></tr></thead><tbody>${rows || '<tr><td colspan="5">Henüz eğitim yok</td></tr>'}</tbody></table></div>
      </div>
    </div>
    <div class="log-h">Gelişim günlüğü · modelin eğitim boyunca ürettiği örnekler</div>
    <div class="tl">${tl}</div>`;
  $('#dlg-log').showModal();
}

/* =====================================================================
   SOHBET
   ===================================================================== */
const Chat = { worker: null, id: null, rec: null, qaIdx: null, chunkIdx: null, busy: false, curRid: null, loading: null };

async function refreshChatModels(selectId) {
  const list = (await DB.listMeta()).sort((a, b) => b.updated - a.updated);
  const sel = $('#chat-model');
  sel.innerHTML = list.length ? list.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('') : '<option value="">(model yok)</option>';
  const want = selectId || Chat.id || (list[0] && list[0].id);
  if (want && list.some((m) => m.id === want)) sel.value = want;
  if (!list.length) {
    $('#chat-log').innerHTML = '';
    addSys('Henüz bir model yok. "Model Oluştur" sekmesinden bir model eğitin veya "Model Kitaplığı" sekmesinden bir .kzm dosyası içe aktarın.');
    Chat.id = null; Chat.rec = null;
    return;
  }
  if (sel.value !== Chat.id) await loadChatModel(sel.value);
}

function loadChatModel(id) {
  Chat.id = id; Chat.rec = null;
  Chat.loading = _loadChatModel(id);
  return Chat.loading;
}
async function _loadChatModel(id) {
  $('#chat-log').innerHTML = '';
  const sys = addSys('Model yükleniyor...');
  try {
    const rec = await DB.getFull(id);
    if (!Chat.worker) Chat.worker = new EngineWorker();
    await Chat.worker.run({ type: 'loadModel', cfg: rec.cfg, params: rec.params, merges: rec.merges });
    Chat.qaIdx = rec.qa.length ? new TextIndex(rec.qa.map((p) => p.q)) : null;
    Chat.chunkIdx = rec.chunks.length ? new TextIndex(rec.chunks.map((c) => c.t)) : null;
    if (Chat.id !== id) return; // bu arada başka model seçildi
    Chat.rec = rec;
    sys.textContent = `"${rec.name}" hazır. ${fmtParams(rec.params.length)} parametre, ${fmtNum(rec.qa.length)} soru-cevap, ${fmtNum(rec.chunks.length)} belge parçası. ` +
      `Eğitim kaybı: ${rec.stats.loss != null ? rec.stats.loss.toFixed(2) : '–'} (${qualityLabel(rec.stats.loss)}).` +
      (rec.qa.length ? '' : '\nİpucu: Bu model yalnızca belgelerle eğitildi. Sorulara verinizdeki ilgili cümlelerle cevap verir. Sohbet tarzı cevaplar için eğitim verisine soru-cevap örnekleri ekleyin.');
  } catch (e) {
    sys.textContent = 'Model yüklenemedi: ' + e.message;
  }
}

function addSys(text) {
  const d = document.createElement('div');
  d.className = 'msg sys'; d.textContent = text;
  $('#chat-log').appendChild(d);
  scrollChat();
  return d;
}
function addMsg(role, text) {
  const d = document.createElement('div');
  d.className = 'msg ' + role;
  d.innerHTML = role === 'bot' ? '<div class="badge"></div><div class="body"></div><div class="src"></div><div class="act"></div>' : '<div class="body"></div>';
  $('.body', d).textContent = text;
  $('#chat-log').appendChild(d);
  scrollChat();
  return d;
}
function scrollChat() { const l = $('#chat-log'); l.scrollTop = l.scrollHeight; }
function setBadge(d, cls, text, icon) { const b = $('.badge', d); b.className = 'badge ' + cls; b.innerHTML = (icon ? ico(icon) : '') + '<span></span>'; $('span', b).textContent = text; }

function tidyGenerated(t) {
  t = t.trim();
  if (!/[.!?…)"'»]$/.test(t)) {
    const m = t.match(/^[\s\S]*[.!?…](?=\s|$)/);
    if (m && m[0].length > t.length * 0.4) t = m[0];
  }
  return t;
}

async function generateInto(d, question, docHits, lowConf) {
  const rec = Chat.rec, T = rec.cfg.T;
  const temp = parseFloat($('#chat-temp').value), maxNew = parseInt($('#chat-len').value, 10);
  const ctxHit = docHits[0] && docHits[0].s >= 0.2 ? rec.chunks[docHits[0].i] : null;
  let parts, stop;
  if (rec.qa.length) {
    parts = [];
    if (ctxHit) parts.push({ special: TOK_BEL }, { text: ctxHit.t, max: Math.floor(T * 0.4) });
    parts.push({ special: TOK_KUL }, { text: question, max: Math.floor(T * 0.25), keepEnd: true }, { special: TOK_ASI });
    stop = [TOK_SON, TOK_KUL];
  } else {
    parts = [];
    if (ctxHit) parts.push({ text: ctxHit.t, max: Math.floor(T * 0.45) }, { special: TOK_SON });
    parts.push({ text: question.trim() + '\n', max: Math.floor(T * 0.3), keepEnd: true });
    stop = [TOK_SON];
  }
  setBadge(d, lowConf ? 'low' : 'gen', lowConf ? 'Model üretti · düşük güven (verinizde bu konu az geçiyor)' : 'Model üretti', 'spark');
  const body = $('.body', d);
  body.classList.add('typing');
  body.textContent = '';
  const { rid, promise } = Chat.worker.call({ type: 'gen', parts, stop, temperature: temp, maxNew, repPenalty: 1.15, topK: 40, topP: 0.92 }, null,
    (m) => { body.textContent = m.text; scrollChat(); });
  Chat.curRid = rid;
  try {
    const r = await promise;
    const t = tidyGenerated(r.text);
    body.textContent = t || '(Model bir cevap üretemedi. Daha uzun eğitim veya daha fazla veri gerekebilir.)';
    if (ctxHit) $('.src', d).textContent = 'Kullanılan bağlam: ' + ctxHit.s;
  } finally {
    body.classList.remove('typing');
    Chat.curRid = null;
  }
}

async function sendChat() {
  const ta = $('#chat-text');
  const text = ta.value.trim();
  if (!text || Chat.busy) return;
  if (!Chat.rec && Chat.loading) await Chat.loading;
  if (!Chat.rec) { toast('Önce bir model seçin veya oluşturun.', 'err'); return; }
  ta.value = ''; autoGrow();
  addMsg('user', text);
  const d = addMsg('bot', '');
  Chat.busy = true;
  $('#chat-send').classList.add('hidden'); $('#chat-stop').classList.remove('hidden');
  try {
    await answer(d, text, $('#chat-mode').value);
  } catch (e) {
    $('.body', d).textContent = 'Hata: ' + e.message;
  } finally {
    Chat.busy = false;
    $('#chat-send').classList.remove('hidden'); $('#chat-stop').classList.add('hidden');
    scrollChat();
  }
}

async function answer(d, text, mode) {
  const rec = Chat.rec;
  const qaHit = Chat.qaIdx ? Chat.qaIdx.search(text, 1)[0] : null;
  const qaScore = qaHit ? qaHit.s : 0;
  const docHits = Chat.chunkIdx ? Chat.chunkIdx.search(text, 3) : [];
  const docScore = docHits[0] ? docHits[0].s : 0;
  const showQA = () => {
    const p = rec.qa[qaHit.i];
    setBadge(d, 'exact', qaScore > 0.97 ? 'Eğitim verisinden (birebir eşleşme)' : `Eğitim verisinden (benzer soru, %${Math.round(qaScore * 100)} eşleşme)`, 'book');
    $('.body', d).textContent = p.a;
    $('.src', d).textContent = (qaScore > 0.97 ? '' : 'Eşleşen soru: "' + p.q + '" · ') + 'Kaynak: ' + p.src;
    addRegenButton(d, text, docHits);
  };
  const showDocs = (unsure) => {
    const ans = extractiveAnswer(Chat.chunkIdx, rec.chunks, text, docHits);
    if (!ans || !ans.text) return false;
    if (unsure) setBadge(d, 'low', 'Tam emin değilim, verinizdeki en yakın bilgi', 'search');
    else setBadge(d, 'exact', 'Belgelerinizden bulundu', 'search');
    $('.body', d).textContent = ans.text;
    $('.src', d).textContent = 'Kaynak: ' + ans.sources.join(', ');
    addRegenButton(d, text, docHits);
    return true;
  };
  if (mode === 'gen') return generateInto(d, text, docHits, false);
  if (mode === 'search') {
    if (qaScore >= 0.3 && qaScore >= docScore) return showQA();
    if (docScore >= 0.08 && showDocs()) return;
    setBadge(d, 'low', 'Bulunamadı', 'search');
    $('.body', d).textContent = 'Verilerinizde bu soruyla ilgili bir bilgi bulamadım.';
    return;
  }
  // Akıllı (hibrit) mod: en güvenilir kaynağı seç
  if (qaScore >= 0.35 && qaScore >= docScore * 0.9) return showQA();
  if (docScore >= 0.12 && showDocs()) return;
  if (qaScore >= 0.2) return generateInto(d, text, docHits, true);
  if (docScore >= 0.05 && showDocs(true)) return;
  // verinde ilgili hiçbir şey yok: uydurmak yerine dürüstçe söyle
  setBadge(d, 'low', 'Verinizde bulunamadı', 'question');
  $('.body', d).textContent = 'Eğitim verilerinde bu konuyla ilgili bir bilgi bulamadım. Yalnızca bana verdiğiniz verilerden öğrendiklerimi bilebilirim.';
  const act = $('.act', d);
  act.innerHTML = '<button class="btn sm">' + ico('spark') + 'Yine de model bir cevap üretsin</button>';
  $('button', act).onclick = async () => {
    if (Chat.busy) return;
    act.innerHTML = '';
    const nd = addMsg('bot', '');
    Chat.busy = true;
    try { await generateInto(nd, text, docHits, true); } catch (e) { $('.body', nd).textContent = 'Hata: ' + e.message; } finally { Chat.busy = false; }
  };
}

function addRegenButton(d, text, docHits) {
  const act = $('.act', d);
  act.innerHTML = '<button class="btn sm">' + ico('spark') + 'Bunu modelin kendisi üretsin</button>';
  $('button', act).onclick = async () => {
    if (Chat.busy) return;
    act.innerHTML = '';
    const nd = addMsg('bot', '');
    Chat.busy = true;
    $('#chat-send').classList.add('hidden'); $('#chat-stop').classList.remove('hidden');
    try { await generateInto(nd, text, docHits, false); }
    catch (e) { $('.body', nd).textContent = 'Hata: ' + e.message; }
    finally { Chat.busy = false; $('#chat-send').classList.remove('hidden'); $('#chat-stop').classList.add('hidden'); }
  };
}

function autoGrow() { const ta = $('#chat-text'); ta.style.height = 'auto'; ta.style.height = Math.min(180, ta.scrollHeight) + 'px'; }

/* =====================================================================
   OLUŞTUR EKRANI - klasör seçimi
   ===================================================================== */
async function onFilesChosen(fileList, label) {
  const files = Array.from(fileList);
  if (!files.length) return;
  const sum = $('#file-summary');
  sum.innerHTML = '<p class="muted">Dosyalar okunuyor...</p>';
  $('#btn-start').disabled = true;
  const parsed = await readFiles(files, (i, n) => { sum.innerHTML = `<p class="muted">Dosyalar okunuyor... ${i}/${n}</p>`; });
  Train.parsed = parsed;
  $('#folder-label').textContent = label;
  if (!$('#in-name').value.trim()) $('#in-name').value = label.replace(/\s*\(.*$/, '');
  const okFiles = parsed.files.filter((f) => f.status === 'ok');
  const rows = parsed.files.slice().sort((a, b) => (a.status === 'ok' ? 0 : 1) - (b.status === 'ok' ? 0 : 1)).slice(0, 1000).map((f) => `
    <tr><td>${esc(f.name)}</td><td>${esc(f.kind)}</td><td>${f.status === 'ok' ? fmtNum(f.chars) : ''}</td><td>${f.nQA ? fmtNum(f.nQA) : ''}</td>
    <td class="${f.status === 'ok' ? (f.note ? 'warn' : 'ok') : 'bad'}">${f.status === 'ok' ? (f.note ? ico('warn') + esc(f.note) : ico('check') + 'Kullanılacak') : ico('x') + esc(f.note)}</td></tr>`).join('');
  let notice = '';
  if (!parsed.chars) notice = '<div class="notice">Kullanılabilir metin bulunamadı. Lütfen .txt, .md, .docx gibi metin dosyaları içeren bir klasör seçin.</div>';
  else if (parsed.chars < 5000) notice = '<div class="notice">Veri çok az (5.000 karakterden az). Model çalışır ama dil yeteneği sınırlı kalır. Daha fazla metin veya soru-cevap eklemeniz önerilir.</div>';
  else if (!parsed.qa.length) notice = '<div class="notice">Soru-cevap verisi bulunamadı. Model belgelerinizden dil öğrenir ve sorulara belgelerinizdeki ilgili cümlelerle cevap verir. Sohbet tarzı cevaplar için "Soru: / Cevap:" biçiminde bir dosya eklemeniz önerilir.</div>';
  sum.innerHTML = `
    <div class="sumgrid">
      <div><span>Kullanılacak dosya</span><b>${fmtNum(okFiles.length)} / ${fmtNum(parsed.files.length)}</b></div>
      <div><span>Toplam metin</span><b>${fmtNum(parsed.chars)} karakter</b></div>
      <div><span>Soru-cevap çifti</span><b>${fmtNum(parsed.qa.length)}</b></div>
      <div><span>Belge</span><b>${fmtNum(parsed.docs.length)}</b></div>
    </div>
    <div class="ftable"><table><thead><tr><th>Dosya</th><th>Tür</th><th>Karakter</th><th>S-C</th><th>Durum</th></tr></thead><tbody>${rows}</tbody></table></div>${notice}`;
  $('#btn-start').disabled = !parsed.chars;
  updatePresetInfo();
}

function updatePresetInfo() {
  const chars = Train.parsed ? Train.parsed.chars : 200000;
  for (const el of $$('.pinfo')) {
    const p = PRESETS[el.dataset.p];
    const V = autoVocab(chars, p);
    el.textContent = `${fmtParams(countParams({ V, T: p.T, C: p.C, L: p.L, NH: p.NH }))} parametre · ${p.L} katman · bağlam ${p.T} token`;
  }
}


/* =====================================================================
   OLAYLAR / BAŞLANGIÇ
   ===================================================================== */
function show(name) {
  $$('.screen').forEach((s) => s.classList.toggle('active', s.id === 'scr-' + name));
  $$('nav button').forEach((b) => b.classList.toggle('active', b.dataset.go === name));
  if (name === 'models') renderModels();
  if (name === 'chat') refreshChatModels().then(() => $('#chat-text').focus());
}

document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]');
  if (go) { show(go.dataset.go); return; }
  const act = e.target.closest('[data-act]');
  if (act) modelAction(act.closest('.mcard').dataset.id, act.dataset.act);
});

async function modelAction(id, act) {
  const meta = await DB.getMeta(id);
  if (!meta) return;
  try {
    if (act === 'chat') { show('chat'); await refreshChatModels(id); if (Chat.id !== id) { $('#chat-model').value = id; await loadChatModel(id); } }
    else if (act === 'export') await exportModel(id);
    else if (act === 'mr') await openModelMR(id);
    else if (act === 'log') await showLog(id);
    else if (act === 'rename') {
      const n = prompt('Yeni model adı:', meta.name);
      if (n && n.trim()) { meta.name = n.trim().slice(0, 60); await DB.saveMeta(meta); renderModels(); if (Chat.id === id) Chat.id = null; }
    } else if (act === 'delete') {
      if (confirm(`"${meta.name}" modeli kalıcı olarak silinsin mi?\nDışa aktarmadıysanız bu işlem geri alınamaz.`)) {
        await DB.del(id); if (Chat.id === id) { Chat.id = null; Chat.rec = null; } renderModels(); toast('Model silindi');
      }
    } else if (act === 'continue') {
      if (Train.running) { toast('Zaten bir eğitim sürüyor.', 'err'); return; }
      const dlg = $('#dlg-continue');
      $('#dlg-cont-name').textContent = `"${meta.name}" — şimdiye kadar ${fmtDur(meta.stats.seconds)} eğitildi, kayıp ${meta.stats.loss != null ? meta.stats.loss.toFixed(3) : '–'}. Aynı veriyle eğitime devam edilir.`;
      dlg.returnValue = '';
      dlg.showModal();
      dlg.onclose = () => {
        if (dlg.returnValue !== 'ok') return;
        show('create');
        runTraining({ continueId: id, preset: meta.preset, minutes: parseInt($('#dlg-cont-min').value, 10) });
      };
    }
  } catch (e) { toast('Hata: ' + e.message, 'err'); }
}

/* =====================================================================
   TEMA (açık / koyu)
   Seçim tarayıcıda saklanır; hiç seçilmediyse sistem ayarı izlenir.
   ===================================================================== */
const THEME_KEY = 'kozalak-tema';
function storedTheme() { try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; } }
function applyTheme(t, animate) {
  if (animate) {
    document.body.classList.add('theme-anim');
    clearTimeout(applyTheme.timer);
    applyTheme.timer = setTimeout(() => document.body.classList.remove('theme-anim'), 300);
  }
  document.documentElement.setAttribute('data-theme', t);
  const dark = t === 'dark', b = $('#btn-theme');
  b.innerHTML = ico(dark ? 'sun' : 'moon') + `<span>${dark ? 'Açık tema' : 'Koyu tema'}</span>`;
  b.title = dark ? 'Açık temaya geç' : 'Koyu temaya geç';
  b.setAttribute('aria-label', b.title);
  if (!$('#train-panel').classList.contains('hidden')) drawChart();
}
function initTheme() {
  const mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  $('#btn-theme').onclick = () => {
    const t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
    applyTheme(t, true);
  };
  if (mq && mq.addEventListener) mq.addEventListener('change', (e) => { if (!storedTheme()) applyTheme(e.matches ? 'dark' : 'light', true); });
}

function init() {
  initTheme();
  // hesaplama kaynakları
  $$('.res-box').forEach(buildResBox);
  refreshRes();
  $('#sb-cores').textContent = maxCores() + ' çekirdek';
  probeGPU();
  $('#in-mix').oninput = (e) => { $('#in-mix-v').textContent = '%' + e.target.value; };
  updatePresetInfo();

  $('#btn-folder').onclick = () => $('#in-folder').click();
  $('#btn-files').onclick = () => $('#in-files').click();
  $('#in-folder').onchange = (e) => {
    const f = e.target.files;
    if (!f.length) return;
    const root = (f[0].webkitRelativePath || '').split('/')[0] || 'Klasör';
    onFilesChosen(f, root + ` (${f.length} dosya)`);
    e.target.value = '';
  };
  $('#in-files').onchange = (e) => {
    const f = e.target.files;
    if (!f.length) return;
    onFilesChosen(f, f.length === 1 ? f[0].name.replace(/\.[^.]+$/, '') : `${f.length} dosya`);
    e.target.value = '';
  };
  $('#btn-start').onclick = () => {
    if (!Train.parsed || !Train.parsed.chars) return;
    const name = $('#in-name').value.trim() || 'Modelim';
    runTraining({
      name, parsed: Train.parsed, preset: $('input[name=preset]:checked').value,
      minutes: parseInt($('#in-minutes').value, 10),
      train: { qw: $('#in-focus').checked ? 0.1 : 1, pQA: parseInt($('#in-mix').value, 10) / 100 },
    });
  };
  $('#btn-stop').onclick = () => {
    Train.stopReq = true;
    $('#btn-stop').disabled = true;
    setPhase('Durduruluyor... mevcut adım bitince kaydedilecek.');
  };
  $('#btn-done-chat').onclick = () => { show('chat'); refreshChatModels(Train.lastRecId).then(() => { if (Chat.id !== Train.lastRecId && Train.lastRecId) { $('#chat-model').value = Train.lastRecId; loadChatModel(Train.lastRecId); } }); };
  $('#btn-done-models').onclick = () => show('models');
  $('#btn-mr').onclick = mrWatchTraining;
  $('#btn-done-mr').onclick = () => { if (Train.lastRecId) openModelMR(Train.lastRecId); };
  $('#btn-done-new').onclick = () => { $('#train-panel').classList.add('hidden'); $('#create-form').classList.remove('hidden'); };

  $('#btn-import').onclick = () => $('#in-import').click();
  $('#in-import').onchange = async (e) => {
    for (const f of Array.from(e.target.files)) {
      try { const rec = await importModelFile(f); toast('İçe aktarıldı: ' + rec.name, 'ok'); }
      catch (err) { toast(err.message, 'err'); }
    }
    e.target.value = '';
    renderModels();
  };

  $('#chat-model').onchange = (e) => { if (e.target.value) loadChatModel(e.target.value); };
  $('#chat-send').onclick = sendChat;
  $('#chat-stop').onclick = () => { if (Chat.curRid) Chat.worker.post({ type: 'abort', target: Chat.curRid }); };
  $('#chat-clear').onclick = () => { if (Chat.id) loadChatModel(Chat.id); };
  $('#chat-temp').oninput = (e) => { $('#chat-temp-v').textContent = (+e.target.value).toFixed(2); };
  $('#chat-text').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); } });
  $('#chat-text').addEventListener('input', autoGrow);
  $$('input[name=preset]').forEach((r) => r.addEventListener('change', updatePresetInfo));
  window.addEventListener('resize', () => { if (!$('#train-panel').classList.contains('hidden')) drawChart(); });
  window.addEventListener('beforeunload', (e) => { if (Train.running) { e.preventDefault(); e.returnValue = ''; } });
  show('home');
}

DB.open().then(init);
