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
   YEREL YZ - MOTOR
   Sıfırdan yazılmış: BPE tokenizer + GPT (Transformer) eğitimi ve çıkarımı.
   Hiçbir hazır model veya kütüphane kullanılmaz. Bu dosya hem ana sayfada
   hem de Web Worker içinde (paralel eğitim için) çalışır.
   ===================================================================== */

// ---------- Özel tokenlar ----------
const TOK_SON = 256;   // metin / cevap sonu
const TOK_KUL = 257;   // kullanıcı (soru) başlangıcı
const TOK_ASI = 258;   // asistan (cevap) başlangıcı
const TOK_BEL = 259;   // belge (bağlam) başlangıcı
const TOK_BASE = 260;  // BPE birleşimleri buradan başlar

// ---------- Rastgele sayı üreteci (tekrarlanabilir) ----------
function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const rnd = function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let spare = null;
  rnd.normal = function () {
    if (spare !== null) { const s = spare; spare = null; return s; }
    let u = 0, v = 0;
    while (u === 0) u = rnd();
    v = rnd();
    const r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  };
  return rnd;
}

/* =====================================================================
   TOKENIZER (byte seviyesinde BPE)
   ===================================================================== */
const PRETOK = /\s?\p{L}+|\s?\p{N}{1,3}|\s?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu;
const _te = new TextEncoder();

function trainBPE(texts, vocabSize, onProgress) {
  const counts = new Map();
  for (const text of texts) {
    PRETOK.lastIndex = 0;
    for (const m of text.matchAll(PRETOK)) {
      const w = m[0];
      counts.set(w, (counts.get(w) || 0) + 1);
    }
  }
  let entries = Array.from(counts.entries());
  if (entries.length > 250000) { entries.sort((a, b) => b[1] - a[1]); entries.length = 250000; }
  const words = entries.map(([w]) => Array.from(_te.encode(w)));
  const freq = entries.map(([, c]) => c);
  entries = null;

  const pairCount = new Map();
  const pairWords = new Map();
  const addPairs = (i, sign) => {
    const w = words[i], f = freq[i] * sign;
    for (let j = 0; j < w.length - 1; j++) {
      const k = w[j] * 65536 + w[j + 1];
      const c = (pairCount.get(k) || 0) + f;
      if (c <= 0) pairCount.delete(k); else pairCount.set(k, c);
      if (sign > 0) {
        let s = pairWords.get(k);
        if (!s) { s = new Set(); pairWords.set(k, s); }
        s.add(i);
      }
    }
  };
  for (let i = 0; i < words.length; i++) addPairs(i, 1);

  const merges = [];
  const nMerges = Math.max(0, vocabSize - TOK_BASE);
  let lastReport = 0;
  for (let m = 0; m < nMerges; m++) {
    let best = -1, bestC = 1;
    for (const [k, c] of pairCount) if (c > bestC) { bestC = c; best = k; }
    if (best < 0) break;
    const a = Math.floor(best / 65536), b = best % 65536, nid = TOK_BASE + m;
    merges.push(a, b);
    const ws = pairWords.get(best);
    pairWords.delete(best);
    if (ws) for (const i of ws) {
      const w = words[i];
      let has = false;
      for (let j = 0; j < w.length - 1; j++) if (w[j] === a && w[j + 1] === b) { has = true; break; }
      if (!has) continue;
      addPairs(i, -1);
      const nw = [];
      for (let j = 0; j < w.length; j++) {
        if (j < w.length - 1 && w[j] === a && w[j + 1] === b) { nw.push(nid); j++; }
        else nw.push(w[j]);
      }
      words[i] = nw;
      addPairs(i, 1);
    }
    pairCount.delete(best);
    if (onProgress && m - lastReport >= 50) { lastReport = m; onProgress(m / nMerges); }
  }
  return merges; // düz dizi: [a0,b0,a1,b1,...]
}

class Tokenizer {
  constructor(merges) {
    this.merges = merges;
    this.nMerges = merges.length / 2;
    this.vocabSize = TOK_BASE + this.nMerges;
    this.rank = new Map();
    for (let i = 0; i < this.nMerges; i++) this.rank.set(merges[2 * i] * 65536 + merges[2 * i + 1], i);
    // her token id'si için byte dizisi
    this.bytes = new Array(this.vocabSize);
    for (let i = 0; i < 256; i++) this.bytes[i] = [i];
    this.bytes[TOK_SON] = []; this.bytes[TOK_KUL] = []; this.bytes[TOK_ASI] = []; this.bytes[TOK_BEL] = [];
    for (let i = 0; i < this.nMerges; i++) {
      this.bytes[TOK_BASE + i] = this.bytes[merges[2 * i]].concat(this.bytes[merges[2 * i + 1]]);
    }
    this.cache = new Map();
    this.dec = new TextDecoder('utf-8', { fatal: false });
  }
  encodeWord(w) {
    let ids = this.cache.get(w);
    if (ids) return ids;
    ids = Array.from(_te.encode(w));
    while (ids.length > 1) {
      let bestR = Infinity, bestJ = -1;
      for (let j = 0; j < ids.length - 1; j++) {
        const r = this.rank.get(ids[j] * 65536 + ids[j + 1]);
        if (r !== undefined && r < bestR) { bestR = r; bestJ = j; }
      }
      if (bestJ < 0) break;
      const a = this.merges[2 * bestR], b = this.merges[2 * bestR + 1], nid = TOK_BASE + bestR;
      const nw = [];
      for (let j = 0; j < ids.length; j++) {
        if (j < ids.length - 1 && ids[j] === a && ids[j + 1] === b) { nw.push(nid); j++; }
        else nw.push(ids[j]);
      }
      ids = nw;
    }
    if (this.cache.size > 200000) this.cache.clear();
    this.cache.set(w, ids);
    return ids;
  }
  encode(text) {
    const out = [];
    PRETOK.lastIndex = 0;
    for (const m of text.matchAll(PRETOK)) {
      const ids = this.encodeWord(m[0]);
      for (let i = 0; i < ids.length; i++) out.push(ids[i]);
    }
    return out;
  }
  decode(ids) {
    const bytes = [];
    for (const id of ids) {
      const b = this.bytes[id];
      if (b) for (let i = 0; i < b.length; i++) bytes.push(b[i]);
    }
    return this.dec.decode(new Uint8Array(bytes));
  }
}

/* =====================================================================
   GPT MODELİ - parametre düzeni (llm.c ile aynı mantık)
   ===================================================================== */
function paramShapes(cfg) {
  const { V, T, C, L } = cfg;
  return [
    ['wte', V * C], ['wpe', T * C],
    ['ln1w', L * C], ['ln1b', L * C],
    ['qkvw', L * 3 * C * C], ['qkvb', L * 3 * C],
    ['attprojw', L * C * C], ['attprojb', L * C],
    ['ln2w', L * C], ['ln2b', L * C],
    ['fcw', L * 4 * C * C], ['fcb', L * 4 * C],
    ['fcprojw', L * C * 4 * C], ['fcprojb', L * C],
    ['lnfw', C], ['lnfb', C],
  ];
}
function countParams(cfg) { return paramShapes(cfg).reduce((s, x) => s + x[1], 0); }

function makeViews(buf, cfg) {
  const { C, L } = cfg;
  const v = {}; let off = 0;
  for (const [name, n] of paramShapes(cfg)) { v[name] = buf.subarray(off, off + n); off += n; }
  v.layers = [];
  for (let l = 0; l < L; l++) {
    v.layers.push({
      ln1w: v.ln1w.subarray(l * C, (l + 1) * C), ln1b: v.ln1b.subarray(l * C, (l + 1) * C),
      qkvw: v.qkvw.subarray(l * 3 * C * C, (l + 1) * 3 * C * C), qkvb: v.qkvb.subarray(l * 3 * C, (l + 1) * 3 * C),
      attprojw: v.attprojw.subarray(l * C * C, (l + 1) * C * C), attprojb: v.attprojb.subarray(l * C, (l + 1) * C),
      ln2w: v.ln2w.subarray(l * C, (l + 1) * C), ln2b: v.ln2b.subarray(l * C, (l + 1) * C),
      fcw: v.fcw.subarray(l * 4 * C * C, (l + 1) * 4 * C * C), fcb: v.fcb.subarray(l * 4 * C, (l + 1) * 4 * C),
      fcprojw: v.fcprojw.subarray(l * 4 * C * C, (l + 1) * 4 * C * C), fcprojb: v.fcprojb.subarray(l * C, (l + 1) * C),
    });
  }
  return v;
}

// Ağırlık bozunumu (weight decay) uygulanacak aralıklar: yalnızca matrisler
function decayRanges(cfg) {
  const out = []; let off = 0;
  const decay = new Set(['wte', 'wpe', 'qkvw', 'attprojw', 'fcw', 'fcprojw']);
  for (const [name, n] of paramShapes(cfg)) { out.push([off, off + n, decay.has(name) ? 1 : 0]); off += n; }
  return out;
}

function initParams(cfg, seed) {
  const p = new Float32Array(countParams(cfg));
  const v = makeViews(p, cfg);
  const rng = makeRng(seed || 1234);
  const fill = (a, std) => { for (let i = 0; i < a.length; i++) a[i] = rng.normal() * std; };
  const projStd = 0.02 / Math.sqrt(2 * cfg.L);
  fill(v.wte, 0.02); fill(v.wpe, 0.01);
  fill(v.qkvw, 0.02); fill(v.fcw, 0.02);
  fill(v.attprojw, projStd); fill(v.fcprojw, projStd);
  v.ln1w.fill(1); v.ln2w.fill(1); v.lnfw.fill(1);
  return p;
}

function adamw(params, grads, m, v, lr, step, ranges, wd) {
  const b1 = 0.9, b2 = 0.95, eps = 1e-8;
  const bc1 = 1 - Math.pow(b1, step), bc2 = 1 - Math.pow(b2, step);
  for (const [s, e, dec] of ranges) {
    const w = dec ? wd : 0;
    for (let i = s; i < e; i++) {
      const g = grads[i];
      const mi = m[i] = b1 * m[i] + (1 - b1) * g;
      const vi = v[i] = b2 * v[i] + (1 - b2) * g * g;
      params[i] -= lr * ((mi / bc1) / (Math.sqrt(vi / bc2) + eps) + w * params[i]);
    }
  }
}

/* ---------------- Katman işlemleri (ileri / geri) ---------------- */

// out[bt,oc] = bias[oc] + sum_c inp[bt,c] * w[oc,c]   (4x4 blok)
function matmulFwd(out, inp, w, bias, BT, C, OC) {
  let bt = 0;
  for (; bt + 4 <= BT; bt += 4) {
    const i0 = bt * C, i1 = i0 + C, i2 = i1 + C, i3 = i2 + C;
    const o0 = bt * OC, o1 = o0 + OC, o2 = o1 + OC, o3 = o2 + OC;
    let oc = 0;
    for (; oc + 4 <= OC; oc += 4) {
      const w0 = oc * C, w1 = w0 + C, w2 = w1 + C, w3 = w2 + C;
      let s00 = 0, s01 = 0, s02 = 0, s03 = 0, s10 = 0, s11 = 0, s12 = 0, s13 = 0;
      let s20 = 0, s21 = 0, s22 = 0, s23 = 0, s30 = 0, s31 = 0, s32 = 0, s33 = 0;
      for (let c = 0; c < C; c++) {
        const a0 = inp[i0 + c], a1 = inp[i1 + c], a2 = inp[i2 + c], a3 = inp[i3 + c];
        const x0 = w[w0 + c], x1 = w[w1 + c], x2 = w[w2 + c], x3 = w[w3 + c];
        s00 += a0 * x0; s01 += a0 * x1; s02 += a0 * x2; s03 += a0 * x3;
        s10 += a1 * x0; s11 += a1 * x1; s12 += a1 * x2; s13 += a1 * x3;
        s20 += a2 * x0; s21 += a2 * x1; s22 += a2 * x2; s23 += a2 * x3;
        s30 += a3 * x0; s31 += a3 * x1; s32 += a3 * x2; s33 += a3 * x3;
      }
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0;
      if (bias) { b0 = bias[oc]; b1 = bias[oc + 1]; b2 = bias[oc + 2]; b3 = bias[oc + 3]; }
      out[o0 + oc] = s00 + b0; out[o0 + oc + 1] = s01 + b1; out[o0 + oc + 2] = s02 + b2; out[o0 + oc + 3] = s03 + b3;
      out[o1 + oc] = s10 + b0; out[o1 + oc + 1] = s11 + b1; out[o1 + oc + 2] = s12 + b2; out[o1 + oc + 3] = s13 + b3;
      out[o2 + oc] = s20 + b0; out[o2 + oc + 1] = s21 + b1; out[o2 + oc + 2] = s22 + b2; out[o2 + oc + 3] = s23 + b3;
      out[o3 + oc] = s30 + b0; out[o3 + oc + 1] = s31 + b1; out[o3 + oc + 2] = s32 + b2; out[o3 + oc + 3] = s33 + b3;
    }
    for (; oc < OC; oc++) {
      const w0 = oc * C;
      let s0 = 0, s1 = 0, s2 = 0, s3 = 0;
      for (let c = 0; c < C; c++) {
        const x = w[w0 + c];
        s0 += inp[i0 + c] * x; s1 += inp[i1 + c] * x; s2 += inp[i2 + c] * x; s3 += inp[i3 + c] * x;
      }
      const b = bias ? bias[oc] : 0;
      out[o0 + oc] = s0 + b; out[o1 + oc] = s1 + b; out[o2 + oc] = s2 + b; out[o3 + oc] = s3 + b;
    }
  }
  for (; bt < BT; bt++) {
    const i0 = bt * C, o0 = bt * OC;
    for (let oc = 0; oc < OC; oc++) {
      const w0 = oc * C;
      let s = bias ? bias[oc] : 0;
      for (let c = 0; c < C; c++) s += inp[i0 + c] * w[w0 + c];
      out[o0 + oc] = s;
    }
  }
}

function matmulBwd(dinp, dw, db, dout, inp, w, BT, C, OC) {
  // dinp[bt,c] += sum_oc dout[bt,oc] * w[oc,c]
  for (let bt = 0; bt < BT; bt++) {
    const di = bt * C, dob = bt * OC;
    let oc = 0;
    for (; oc + 4 <= OC; oc += 4) {
      const d0 = dout[dob + oc], d1 = dout[dob + oc + 1], d2 = dout[dob + oc + 2], d3 = dout[dob + oc + 3];
      const w0 = oc * C, w1 = w0 + C, w2 = w1 + C, w3 = w2 + C;
      for (let c = 0; c < C; c++) dinp[di + c] += d0 * w[w0 + c] + d1 * w[w1 + c] + d2 * w[w2 + c] + d3 * w[w3 + c];
    }
    for (; oc < OC; oc++) {
      const d = dout[dob + oc], w0 = oc * C;
      for (let c = 0; c < C; c++) dinp[di + c] += d * w[w0 + c];
    }
  }
  // dw[oc,c] += sum_bt dout[bt,oc] * inp[bt,c] ; db[oc] += sum_bt dout[bt,oc]
  for (let oc = 0; oc < OC; oc++) {
    const wo = oc * C;
    let bsum = 0, bt = 0;
    for (; bt + 4 <= BT; bt += 4) {
      const d0 = dout[bt * OC + oc], d1 = dout[(bt + 1) * OC + oc], d2 = dout[(bt + 2) * OC + oc], d3 = dout[(bt + 3) * OC + oc];
      bsum += d0 + d1 + d2 + d3;
      const i0 = bt * C, i1 = i0 + C, i2 = i1 + C, i3 = i2 + C;
      for (let c = 0; c < C; c++) dw[wo + c] += d0 * inp[i0 + c] + d1 * inp[i1 + c] + d2 * inp[i2 + c] + d3 * inp[i3 + c];
    }
    for (; bt < BT; bt++) {
      const d = dout[bt * OC + oc], i0 = bt * C;
      bsum += d;
      for (let c = 0; c < C; c++) dw[wo + c] += d * inp[i0 + c];
    }
    if (db) db[oc] += bsum;
  }
}

function lnFwd(out, mean, rstd, inp, w, b, N, C) {
  for (let n = 0; n < N; n++) {
    const o = n * C;
    let m = 0;
    for (let i = 0; i < C; i++) m += inp[o + i];
    m /= C;
    let v = 0;
    for (let i = 0; i < C; i++) { const d = inp[o + i] - m; v += d * d; }
    v /= C;
    const s = 1 / Math.sqrt(v + 1e-5);
    for (let i = 0; i < C; i++) out[o + i] = (inp[o + i] - m) * s * w[i] + b[i];
    mean[n] = m; rstd[n] = s;
  }
}

function lnBwd(dinp, dw, db, dout, inp, w, mean, rstd, N, C) {
  for (let n = 0; n < N; n++) {
    const o = n * C, m = mean[n], s = rstd[n];
    let dmean = 0, dnm = 0;
    for (let i = 0; i < C; i++) {
      const norm = (inp[o + i] - m) * s;
      const dn = w[i] * dout[o + i];
      dmean += dn; dnm += dn * norm;
    }
    dmean /= C; dnm /= C;
    for (let i = 0; i < C; i++) {
      const norm = (inp[o + i] - m) * s;
      const dn = w[i] * dout[o + i];
      db[i] += dout[o + i];
      dw[i] += norm * dout[o + i];
      dinp[o + i] += (dn - dmean - norm * dnm) * s;
    }
  }
}

function attFwd(out, att, qkv, B, T, C, NH) {
  const C3 = 3 * C, hs = C / NH, scale = 1 / Math.sqrt(hs);
  for (let b = 0; b < B; b++) for (let t = 0; t < T; t++) for (let h = 0; h < NH; h++) {
    const qo = b * T * C3 + t * C3 + h * hs;
    const ao = ((b * NH + h) * T + t) * T;
    let max = -Infinity;
    for (let t2 = 0; t2 <= t; t2++) {
      const ko = b * T * C3 + t2 * C3 + h * hs + C;
      let d = 0;
      for (let i = 0; i < hs; i++) d += qkv[qo + i] * qkv[ko + i];
      d *= scale;
      att[ao + t2] = d;
      if (d > max) max = d;
    }
    let sum = 0;
    for (let t2 = 0; t2 <= t; t2++) { const e = Math.exp(att[ao + t2] - max); att[ao + t2] = e; sum += e; }
    const inv = 1 / sum;
    for (let t2 = 0; t2 <= t; t2++) att[ao + t2] *= inv;
    const oo = b * T * C + t * C + h * hs;
    for (let i = 0; i < hs; i++) out[oo + i] = 0;
    for (let t2 = 0; t2 <= t; t2++) {
      const vo = b * T * C3 + t2 * C3 + h * hs + 2 * C, a = att[ao + t2];
      for (let i = 0; i < hs; i++) out[oo + i] += a * qkv[vo + i];
    }
  }
}

function attBwd(dqkv, dout, qkv, att, B, T, C, NH, datt) {
  const C3 = 3 * C, hs = C / NH, scale = 1 / Math.sqrt(hs);
  for (let b = 0; b < B; b++) for (let t = 0; t < T; t++) for (let h = 0; h < NH; h++) {
    const qo = b * T * C3 + t * C3 + h * hs;
    const ao = ((b * NH + h) * T + t) * T;
    const doo = b * T * C + t * C + h * hs;
    // değer (value) toplamının geri yayılımı
    for (let t2 = 0; t2 <= t; t2++) {
      const vo = b * T * C3 + t2 * C3 + h * hs + 2 * C, a = att[ao + t2];
      let s = 0;
      for (let i = 0; i < hs; i++) { const g = dout[doo + i]; s += qkv[vo + i] * g; dqkv[vo + i] += a * g; }
      datt[t2] = s;
    }
    // softmax geri: dpre = a * (datt - sum(a*datt))
    let dot = 0;
    for (let t2 = 0; t2 <= t; t2++) dot += att[ao + t2] * datt[t2];
    for (let t2 = 0; t2 <= t; t2++) {
      const dp = att[ao + t2] * (datt[t2] - dot) * scale;
      if (dp === 0) continue;
      const ko = b * T * C3 + t2 * C3 + h * hs + C;
      for (let i = 0; i < hs; i++) {
        dqkv[qo + i] += qkv[ko + i] * dp;
        dqkv[ko + i] += qkv[qo + i] * dp;
      }
    }
  }
}

const GELU_S = Math.sqrt(2 / Math.PI);
function geluFwd(out, inp, N) {
  for (let i = 0; i < N; i++) {
    const x = inp[i];
    out[i] = 0.5 * x * (1 + Math.tanh(GELU_S * (x + 0.044715 * x * x * x)));
  }
}
function geluBwd(dinp, inp, dout, N) {
  for (let i = 0; i < N; i++) {
    const x = inp[i];
    const th = Math.tanh(GELU_S * (x + 0.044715 * x * x * x));
    const sech2 = 1 - th * th;
    const g = 0.5 * (1 + th) + x * 0.5 * sech2 * GELU_S * (1 + 3 * 0.044715 * x * x);
    dinp[i] += g * dout[i];
  }
}

/* ---------------- Eğitim için GPT ---------------- */
class GPTTrainer {
  constructor(cfg, B) {
    this.cfg = cfg; this.B = B;
    const { V, T, C, L, NH } = cfg;
    const BT = B * T;
    this.n = countParams(cfg);
    this.params = new Float32Array(this.n);
    this.grads = new Float32Array(this.n);
    this.P = makeViews(this.params, cfg);
    this.G = makeViews(this.grads, cfg);
    const F = (n) => new Float32Array(n);
    const per = (n) => { const a = []; for (let l = 0; l < L; l++) a.push(F(n)); return a; };
    this.inputs = new Int32Array(BT); this.targets = new Int32Array(BT);
    // her hedef tokenın kayıptaki ağırlığı (cevap odaklı öğrenme için)
    this.wts = new Float32Array(BT).fill(1); this.wsum = BT;
    this.encoded = F(BT * C);
    this.ln1 = per(BT * C); this.ln1m = per(BT); this.ln1r = per(BT);
    this.qkv = per(BT * 3 * C); this.atty = per(BT * C); this.att = per(B * NH * T * T);
    this.res2 = per(BT * C);
    this.ln2 = per(BT * C); this.ln2m = per(BT); this.ln2r = per(BT);
    this.fch = per(BT * 4 * C); this.fchg = per(BT * 4 * C);
    this.res3 = per(BT * C);
    this.tmp = F(BT * C);
    this.lnf = F(BT * C); this.lnfm = F(BT); this.lnfr = F(BT);
    this.probs = F(BT * V);
    // geri yayılım geçici tamponları (katmanlar arasında yeniden kullanılır)
    this.dX = F(BT * C); this.dtmp = F(BT * C); this.datty = F(BT * C);
    this.dqkv = F(BT * 3 * C); this.dfch = F(BT * 4 * C); this.dfchg = F(BT * 4 * C);
    this.dlnf = F(BT * C); this.dattRow = F(T);
  }

  forward() {
    const { V, T, C, L, NH } = this.cfg, B = this.B, BT = B * T, P = this.P;
    const enc = this.encoded, inp = this.inputs;
    for (let b = 0; b < B; b++) for (let t = 0; t < T; t++) {
      const bt = b * T + t, ix = inp[bt], o = bt * C, wo = ix * C, po = t * C;
      for (let i = 0; i < C; i++) enc[o + i] = P.wte[wo + i] + P.wpe[po + i];
    }
    let resid = enc;
    for (let l = 0; l < L; l++) {
      const lw = P.layers[l];
      lnFwd(this.ln1[l], this.ln1m[l], this.ln1r[l], resid, lw.ln1w, lw.ln1b, BT, C);
      matmulFwd(this.qkv[l], this.ln1[l], lw.qkvw, lw.qkvb, BT, C, 3 * C);
      attFwd(this.atty[l], this.att[l], this.qkv[l], B, T, C, NH);
      matmulFwd(this.tmp, this.atty[l], lw.attprojw, lw.attprojb, BT, C, C);
      const r2 = this.res2[l];
      for (let i = 0; i < BT * C; i++) r2[i] = resid[i] + this.tmp[i];
      lnFwd(this.ln2[l], this.ln2m[l], this.ln2r[l], r2, lw.ln2w, lw.ln2b, BT, C);
      matmulFwd(this.fch[l], this.ln2[l], lw.fcw, lw.fcb, BT, C, 4 * C);
      geluFwd(this.fchg[l], this.fch[l], BT * 4 * C);
      matmulFwd(this.tmp, this.fchg[l], lw.fcprojw, lw.fcprojb, BT, 4 * C, C);
      const r3 = this.res3[l];
      for (let i = 0; i < BT * C; i++) r3[i] = r2[i] + this.tmp[i];
      resid = r3;
    }
    lnFwd(this.lnf, this.lnfm, this.lnfr, resid, P.lnfw, P.lnfb, BT, C);
    const probs = this.probs;
    matmulFwd(probs, this.lnf, P.wte, null, BT, C, V);
    let loss = 0, wsum = 0;
    const wts = this.wts;
    for (let bt = 0; bt < BT; bt++) {
      const o = bt * V;
      let max = -Infinity;
      for (let i = 0; i < V; i++) if (probs[o + i] > max) max = probs[o + i];
      let sum = 0;
      for (let i = 0; i < V; i++) { const e = Math.exp(probs[o + i] - max); probs[o + i] = e; sum += e; }
      const inv = 1 / sum;
      for (let i = 0; i < V; i++) probs[o + i] *= inv;
      loss -= wts[bt] * Math.log(probs[o + this.targets[bt]] + 1e-12);
      wsum += wts[bt];
    }
    this.wsum = wsum;
    return loss / Math.max(1e-6, wsum);
  }

  backward() {
    const { V, T, C, L, NH } = this.cfg, B = this.B, BT = B * T, P = this.P, G = this.G;
    this.grads.fill(0);
    const dlog = this.probs; // olasılıklar yerinde gradyana çevrilir
    const inv = 1 / Math.max(1e-6, this.wsum);
    for (let bt = 0; bt < BT; bt++) {
      const o = bt * V, s = this.wts[bt] * inv;
      for (let i = 0; i < V; i++) dlog[o + i] *= s;
      dlog[o + this.targets[bt]] -= s;
    }
    this.dlnf.fill(0);
    matmulBwd(this.dlnf, G.wte, null, dlog, this.lnf, P.wte, BT, C, V);
    const dX = this.dX;
    dX.fill(0);
    lnBwd(dX, G.lnfw, G.lnfb, this.dlnf, this.res3[L - 1], P.lnfw, this.lnfm, this.lnfr, BT, C);
    for (let l = L - 1; l >= 0; l--) {
      const lw = P.layers[l], gl = G.layers[l];
      const resid = l === 0 ? this.encoded : this.res3[l - 1];
      this.dfchg.fill(0);
      matmulBwd(this.dfchg, gl.fcprojw, gl.fcprojb, dX, this.fchg[l], lw.fcprojw, BT, 4 * C, C);
      this.dfch.fill(0);
      geluBwd(this.dfch, this.fch[l], this.dfchg, BT * 4 * C);
      this.dtmp.fill(0);
      matmulBwd(this.dtmp, gl.fcw, gl.fcb, this.dfch, this.ln2[l], lw.fcw, BT, C, 4 * C);
      lnBwd(dX, gl.ln2w, gl.ln2b, this.dtmp, this.res2[l], lw.ln2w, this.ln2m[l], this.ln2r[l], BT, C);
      this.datty.fill(0);
      matmulBwd(this.datty, gl.attprojw, gl.attprojb, dX, this.atty[l], lw.attprojw, BT, C, C);
      this.dqkv.fill(0);
      attBwd(this.dqkv, this.datty, this.qkv[l], this.att[l], B, T, C, NH, this.dattRow);
      this.dtmp.fill(0);
      matmulBwd(this.dtmp, gl.qkvw, gl.qkvb, this.dqkv, this.ln1[l], lw.qkvw, BT, C, 3 * C);
      lnBwd(dX, gl.ln1w, gl.ln1b, this.dtmp, resid, lw.ln1w, this.ln1m[l], this.ln1r[l], BT, C);
    }
    for (let b = 0; b < B; b++) for (let t = 0; t < T; t++) {
      const bt = b * T + t, ix = this.inputs[bt], o = bt * C, wo = ix * C, po = t * C;
      for (let i = 0; i < C; i++) { const g = dX[o + i]; G.wte[wo + i] += g; G.wpe[po + i] += g; }
    }
  }
}

/* ---------------- Çıkarım (sohbet) için GPT - KV önbellekli ---------------- */
class GPTInfer {
  constructor(cfg, params) {
    this.cfg = cfg;
    this.P = makeViews(params, cfg);
    const { V, T, C, L } = cfg;
    this.kc = new Float32Array(L * T * C); this.vc = new Float32Array(L * T * C);
    this.x = new Float32Array(C); this.xn = new Float32Array(C); this.qkv = new Float32Array(3 * C);
    this.y = new Float32Array(C); this.tmp = new Float32Array(C); this.h = new Float32Array(4 * C);
    this.att = new Float32Array(T); this.logits = new Float32Array(V);
    this.mean = new Float32Array(1); this.rstd = new Float32Array(1);
    this.pos = 0;
  }
  static matvec(out, w, b, x, C, OC) {
    for (let o = 0; o < OC; o++) {
      const wo = o * C;
      let s0 = 0, s1 = 0, c = 0;
      for (; c + 1 < C; c += 2) { s0 += w[wo + c] * x[c]; s1 += w[wo + c + 1] * x[c + 1]; }
      for (; c < C; c++) s0 += w[wo + c] * x[c];
      out[o] = s0 + s1 + (b ? b[o] : 0);
    }
  }
  step(tok) {
    const { T, C, L, NH, V } = this.cfg, P = this.P;
    const pos = this.pos, hs = C / NH, scale = 1 / Math.sqrt(hs);
    const x = this.x, xn = this.xn, qkv = this.qkv, y = this.y, tmp = this.tmp, h = this.h, att = this.att;
    for (let i = 0; i < C; i++) x[i] = P.wte[tok * C + i] + P.wpe[pos * C + i];
    for (let l = 0; l < L; l++) {
      const lw = P.layers[l];
      lnFwd(xn, this.mean, this.rstd, x, lw.ln1w, lw.ln1b, 1, C);
      GPTInfer.matvec(qkv, lw.qkvw, lw.qkvb, xn, C, 3 * C);
      const base = l * T * C;
      this.kc.set(qkv.subarray(C, 2 * C), base + pos * C);
      this.vc.set(qkv.subarray(2 * C, 3 * C), base + pos * C);
      for (let hd = 0; hd < NH; hd++) {
        const qo = hd * hs;
        let max = -Infinity;
        for (let t2 = 0; t2 <= pos; t2++) {
          const ko = base + t2 * C + qo;
          let d = 0;
          for (let i = 0; i < hs; i++) d += qkv[qo + i] * this.kc[ko + i];
          d *= scale; att[t2] = d; if (d > max) max = d;
        }
        let sum = 0;
        for (let t2 = 0; t2 <= pos; t2++) { const e = Math.exp(att[t2] - max); att[t2] = e; sum += e; }
        for (let i = 0; i < hs; i++) y[qo + i] = 0;
        for (let t2 = 0; t2 <= pos; t2++) {
          const a = att[t2] / sum, vo = base + t2 * C + qo;
          for (let i = 0; i < hs; i++) y[qo + i] += a * this.vc[vo + i];
        }
      }
      GPTInfer.matvec(tmp, lw.attprojw, lw.attprojb, y, C, C);
      for (let i = 0; i < C; i++) x[i] += tmp[i];
      lnFwd(xn, this.mean, this.rstd, x, lw.ln2w, lw.ln2b, 1, C);
      GPTInfer.matvec(h, lw.fcw, lw.fcb, xn, C, 4 * C);
      geluFwd(h, h, 4 * C);
      GPTInfer.matvec(tmp, lw.fcprojw, lw.fcprojb, h, 4 * C, C);
      for (let i = 0; i < C; i++) x[i] += tmp[i];
    }
    lnFwd(xn, this.mean, this.rstd, x, P.lnfw, P.lnfb, 1, C);
    GPTInfer.matvec(this.logits, P.wte, null, xn, C, V);
    this.pos++;
    return this.logits;
  }
}

function sampleLogits(logits, opts, rng, recent) {
  const V = logits.length;
  const l = Float32Array.from(logits);
  const pen = opts.repPenalty || 1;
  if (pen !== 1 && recent) for (const id of recent) l[id] = l[id] > 0 ? l[id] / pen : l[id] * pen;
  if (opts.ban) for (const id of opts.ban) l[id] = -Infinity;
  const temp = opts.temperature;
  if (!temp || temp <= 0.01) {
    let best = 0;
    for (let i = 1; i < V; i++) if (l[i] > l[best]) best = i;
    return best;
  }
  const k = Math.min(opts.topK || 40, V);
  const idx = new Int32Array(V);
  for (let i = 0; i < V; i++) idx[i] = i;
  const top = Array.from(idx).sort((a, b) => l[b] - l[a]).slice(0, k);
  const max = l[top[0]];
  let probs = top.map((i) => Math.exp((l[i] - max) / temp));
  let sum = probs.reduce((a, b) => a + b, 0);
  probs = probs.map((p) => p / sum);
  const topP = opts.topP || 0.92;
  let cum = 0, cut = probs.length;
  for (let i = 0; i < probs.length; i++) { cum += probs[i]; if (cum >= topP) { cut = i + 1; break; } }
  sum = 0; for (let i = 0; i < cut; i++) sum += probs[i];
  let r = rng() * sum;
  for (let i = 0; i < cut; i++) { r -= probs[i]; if (r <= 0) return top[i]; }
  return top[cut - 1];
}

/* =====================================================================
   EKRAN KARTI (WebGPU) İLE EĞİTİM
   İşlemci sürümüyle (GPTTrainer) aynı hesabı WGSL çekirdekleriyle yapar.
   Ağırlıklar ve ara sonuçlar ekran kartı belleğinde tutulur; her adımda
   yalnızca parametreler yüklenir, gradyanlar geri okunur.
   ===================================================================== */
const WGSL_HEAD = `
struct D { a: u32, b: u32, c: u32, d: u32, e: u32, f: u32, g: u32, h: u32, x: f32, y: f32, z: f32, w: f32 };
@group(0) @binding(0) var<uniform> U: D;
fn gi(g: vec3u, n: vec3u) -> u32 { return g.x + g.y * n.x * 256u; }
`;
// Tek boyutlu (öğe başına bir iş parçacığı) çekirdekler için ortak gövde
const wgsl1 = (binds, body) => WGSL_HEAD + binds + `
@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(num_workgroups) nwg: vec3u) {
  let i = gi(gid, nwg);
  if (i >= U.a) { return; }
${body}
}`;
const RO = (n, name, t = 'f32') => `@group(0) @binding(${n}) var<storage, read> ${name}: array<${t}>;\n`;
const RW = (n, name) => `@group(0) @binding(${n}) var<storage, read_write> ${name}: array<f32>;\n`;

// Matris çarpımı: out[m,n] (=|+=) sum_k A(m,k) * B(k,n)  (64x64 blok, iş parçacığı başına 4x4)
// aK/bK: A'da k ardışık mı (true) yoksa m ardışık mı; B'de k ardışık mı yoksa n ardışık mı.
// split: K ekseni wid.z'ye göre U.d uzunluğunda parçalara bölünür (kısmi sonuçlar ayrı katmanlara yazılır)
function wgslMatmul(loadA, aK, loadB, bK, epi, bias, split) {
  const map = (contK) => contK
    ? 'let kk = e % 16u; let mm = e / 16u;'
    : 'let kk = e / 64u; let mm = e % 64u;';
  return WGSL_HEAD + RW(1, 'O') + RO(2, 'A') + RO(3, 'B') + (bias ? RO(4, 'S') : '') + `
var<workgroup> As: array<f32, 1024>;
var<workgroup> Bs: array<f32, 1024>;
@compute @workgroup_size(16, 16)
fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u) {
  let M = U.a; let N = U.b; let K = U.c;
  let m0 = wid.y * 64u; let n0 = wid.x * 64u;
  let tid = lid.y * 16u + lid.x;
  var acc: array<f32, 16>;
  ${split ? 'let kB = wid.z * U.d; let kE = min(K, kB + U.d);' : 'let kB = 0u; let kE = K;'}
  for (var k0 = kB; k0 < kE; k0 += 16u) {
    for (var r = 0u; r < 4u; r++) {
      let e = tid + r * 256u;
      {
        ${map(aK)}
        let gm = m0 + mm; let gk = k0 + kk;
        var v = 0.0;
        if (gm < M && gk < kE) { v = ${loadA}; }
        As[kk * 64u + mm] = v;
      }
      {
        ${map(bK)}
        let gn = n0 + mm; let gk = k0 + kk;
        var v = 0.0;
        if (gn < N && gk < kE) { v = ${loadB}; }
        Bs[kk * 64u + mm] = v;
      }
    }
    workgroupBarrier();
    for (var kk = 0u; kk < 16u; kk++) {
      let a = vec4f(As[kk * 64u + lid.y * 4u], As[kk * 64u + lid.y * 4u + 1u], As[kk * 64u + lid.y * 4u + 2u], As[kk * 64u + lid.y * 4u + 3u]);
      let b = vec4f(Bs[kk * 64u + lid.x * 4u], Bs[kk * 64u + lid.x * 4u + 1u], Bs[kk * 64u + lid.x * 4u + 2u], Bs[kk * 64u + lid.x * 4u + 3u]);
      for (var i = 0u; i < 4u; i++) {
        acc[i * 4u] += a[i] * b.x; acc[i * 4u + 1u] += a[i] * b.y;
        acc[i * 4u + 2u] += a[i] * b.z; acc[i * 4u + 3u] += a[i] * b.w;
      }
    }
    workgroupBarrier();
  }
  for (var i = 0u; i < 4u; i++) {
    for (var j = 0u; j < 4u; j++) {
      let gm = m0 + lid.y * 4u + i; let gn = n0 + lid.x * 4u + j;
      if (gm < M && gn < N) { let v = acc[i * 4u + j]; ${epi} }
    }
  }
}`;
}

const GPU_KERNELS = {
  // ileri: out = inp · Wᵀ (+ bias)
  mmFwdB: () => wgslMatmul('A[gm * K + gk]', true, 'B[gn * K + gk]', true, 'O[gm * N + gn] = v + S[gn];', true),
  mmFwd: () => wgslMatmul('A[gm * K + gk]', true, 'B[gn * K + gk]', true, 'O[gm * N + gn] = v;', false),
  // geri: dinp = dout · W
  mmDinp: () => wgslMatmul('A[gm * K + gk]', true, 'B[gk * N + gn]', false, 'O[gm * N + gn] = v;', false),
  // geri: dW += doutᵀ · inp  (K = BT uzun olduğundan parçalara bölünür, sonra splitAdd ile toplanır)
  mmDw: () => wgslMatmul('A[gk * M + gm]', false, 'B[gk * N + gn]', false, 'O[wid.z * M * N + gm * N + gn] = v;', false, true),
  splitAdd: () => wgsl1(RW(1, 'G') + RO(2, 'SP'), `
  var s = 0.0;
  for (var z = 0u; z < U.b; z++) { s += SP[z * U.a + i]; }
  G[i] += s;`),
  encoder: () => wgsl1(RW(1, 'O') + RO(2, 'IX', 'u32') + RO(3, 'WTE') + RO(4, 'WPE'), `
  let C = U.b; let bt = i / C; let c = i % C; let t = bt % U.c;
  O[i] = WTE[IX[bt] * C + c] + WPE[t * C + c];`),
  // a = satır sayısı, b = C
  lnFwd: () => wgsl1(RW(1, 'O') + RW(2, 'MEAN') + RW(3, 'RSTD') + RO(4, 'X') + RO(5, 'W') + RO(6, 'B'), `
  let C = U.b; let o = i * C;
  var m = 0.0;
  for (var k = 0u; k < C; k++) { m += X[o + k]; }
  m = m / f32(C);
  var v = 0.0;
  for (var k = 0u; k < C; k++) { let d = X[o + k] - m; v += d * d; }
  v = v / f32(C);
  let s = 1.0 / sqrt(v + 1e-5);
  for (var k = 0u; k < C; k++) { O[o + k] = (X[o + k] - m) * s * W[k] + B[k]; }
  MEAN[i] = m; RSTD[i] = s;`),
  add: () => wgsl1(RW(1, 'O') + RO(2, 'X') + RO(3, 'Y'), `  O[i] = X[i] + Y[i];`),
  gelu: () => wgsl1(RW(1, 'O') + RO(2, 'X'), `
  let x = X[i];
  O[i] = 0.5 * x * (1.0 + tanh(clamp(0.7978845608 * (x + 0.044715 * x * x * x), -15.0, 15.0)));`),
  geluBwd: () => wgsl1(RW(1, 'O') + RO(2, 'X') + RO(3, 'DO'), `
  let x = X[i];
  let th = tanh(clamp(0.7978845608 * (x + 0.044715 * x * x * x), -15.0, 15.0));
  let g = 0.5 * (1.0 + th) + x * 0.5 * (1.0 - th * th) * 0.7978845608 * (1.0 + 3.0 * 0.044715 * x * x);
  O[i] = g * DO[i];`),
  // a = B*NH*T satır; b = T, c = C, d = NH, x = ölçek
  attFwd: () => wgsl1(RW(1, 'O') + RW(2, 'ATT') + RO(3, 'QKV'), `
  let T = U.b; let C = U.c; let NH = U.d; let hs = C / NH; let C3 = 3u * C;
  let t = i % T; let bh = i / T; let h = bh % NH; let b = bh / NH;
  let base = b * T * C3 + h * hs; let ao = (bh * T + t) * T;
  var q: array<f32, 64>;
  for (var k = 0u; k < hs; k++) { q[k] = QKV[base + t * C3 + k] * U.x; }
  var mx = -1e30;
  for (var t2 = 0u; t2 <= t; t2++) {
    let ko = base + t2 * C3 + C;
    var d = 0.0;
    for (var k = 0u; k < hs; k++) { d += q[k] * QKV[ko + k]; }
    ATT[ao + t2] = d; mx = max(mx, d);
  }
  var sum = 0.0;
  for (var t2 = 0u; t2 <= t; t2++) { let e = exp(ATT[ao + t2] - mx); ATT[ao + t2] = e; sum += e; }
  let inv = 1.0 / sum;
  var acc: array<f32, 64>;
  for (var t2 = 0u; t2 <= t; t2++) {
    let a = ATT[ao + t2] * inv; ATT[ao + t2] = a;
    let vo = base + t2 * C3 + 2u * C;
    for (var k = 0u; k < hs; k++) { acc[k] += a * QKV[vo + k]; }
  }
  let oo = b * T * C + t * C + h * hs;
  for (var k = 0u; k < hs; k++) { O[oo + k] = acc[k]; }`),
  // satır başına: dpre = att * (datt - Σ att·datt) * ölçek
  attBwd1: () => wgsl1(RW(1, 'DP') + RO(2, 'ATT') + RO(3, 'QKV') + RO(4, 'DO'), `
  let T = U.b; let C = U.c; let NH = U.d; let hs = C / NH; let C3 = 3u * C;
  let t = i % T; let bh = i / T; let h = bh % NH; let b = bh / NH;
  let ao = (bh * T + t) * T; let doo = b * T * C + t * C + h * hs;
  var g: array<f32, 64>;
  for (var k = 0u; k < hs; k++) { g[k] = DO[doo + k]; }
  var dot = 0.0;
  for (var t2 = 0u; t2 <= t; t2++) {
    let vo = b * T * C3 + t2 * C3 + h * hs + 2u * C;
    var s = 0.0;
    for (var k = 0u; k < hs; k++) { s += g[k] * QKV[vo + k]; }
    DP[ao + t2] = s; dot += ATT[ao + t2] * s;
  }
  for (var t2 = 0u; t2 <= t; t2++) { DP[ao + t2] = ATT[ao + t2] * (DP[ao + t2] - dot) * U.x; }`),
  // öğe başına (b,h,t,k): dq, dk, dv
  attBwd2: () => wgsl1(RW(1, 'DQKV') + RO(2, 'QKV') + RO(3, 'ATT') + RO(4, 'DP') + RO(5, 'DO'), `
  let T = U.b; let C = U.c; let NH = U.d; let hs = C / NH; let C3 = 3u * C;
  let k = i % hs; let r = i / hs; let t = r % T; let bh = r / T; let h = bh % NH; let b = bh / NH;
  let base = b * T * C3 + h * hs + k;
  var dq = 0.0;
  for (var t2 = 0u; t2 <= t; t2++) { dq += DP[(bh * T + t) * T + t2] * QKV[base + t2 * C3 + C]; }
  var dk = 0.0; var dv = 0.0;
  for (var t1 = t; t1 < T; t1++) {
    let a = (bh * T + t1) * T + t;
    dk += DP[a] * QKV[base + t1 * C3];
    dv += ATT[a] * DO[b * T * C + t1 * C + h * hs + k];
  }
  let qo = base + t * C3;
  DQKV[qo] = dq; DQKV[qo + C] = dk; DQKV[qo + 2u * C] = dv;`),
  // satır başına softmax + ağırlıklı çapraz entropi (çalışma grubu başına bir satır);
  // logitler yerinde gradyana çevrilir. a = BT, b = V, x = 1/Σağırlık
  ce: () => WGSL_HEAD + RW(1, 'L') + RO(2, 'TG', 'u32') + RO(3, 'WT') + RW(4, 'LOSS') + `
var<workgroup> red: array<f32, 256>;
@compute @workgroup_size(256)
fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(num_workgroups) nwg: vec3u) {
  let row = wid.x + wid.y * nwg.x;
  let V = U.b; let o = row * V; let tid = lid.x;
  let live = row < U.a;
  var m = -1e30;
  if (live) { for (var k = tid; k < V; k += 256u) { m = max(m, L[o + k]); } }
  red[tid] = m;
  workgroupBarrier();
  for (var st = 128u; st > 0u; st = st >> 1u) { if (tid < st) { red[tid] = max(red[tid], red[tid + st]); } workgroupBarrier(); }
  let mx = red[0];
  workgroupBarrier();
  var s = 0.0;
  if (live) { for (var k = tid; k < V; k += 256u) { s += exp(L[o + k] - mx); } }
  red[tid] = s;
  workgroupBarrier();
  for (var st = 128u; st > 0u; st = st >> 1u) { if (tid < st) { red[tid] = red[tid] + red[tid + st]; } workgroupBarrier(); }
  let lse = mx + log(red[0]);
  var tg = 0u; var w = 0.0;
  if (live) {
    tg = TG[row]; w = WT[row];
    if (tid == 0u) { LOSS[row] = w * (lse - L[o + tg]); }
  }
  workgroupBarrier();
  if (live) {
    let sc = w * U.x;
    for (var k = tid; k < V; k += 256u) {
      var g = exp(L[o + k] - lse) * sc;
      if (k == tg) { g = g - sc; }
      L[o + k] = g;
    }
  }
}`,
  // token yerleştirme gradyanı: her benzersiz token için konumları toplanır (çakışma olmaz)
  // a = benzersiz*C, b = C
  embBwd: () => wgsl1(RW(1, 'G') + RO(2, 'DX') + RO(3, 'UQ', 'u32') + RO(4, 'OF', 'u32') + RO(5, 'PS', 'u32'), `
  let C = U.b; let u = i / C; let c = i % C;
  var s = 0.0;
  for (var j = OF[u]; j < OF[u + 1u]; j++) { s += DX[PS[j] * C + c]; }
  G[UQ[u] * C + c] += s;`),
  // konum yerleştirme gradyanı; a = T*C, b = C, c = B, d = V
  posBwd: () => wgsl1(RW(1, 'G') + RO(2, 'DX'), `
  let C = U.b; let T = U.a / C; let t = i / C; let c = i % C;
  var s = 0.0;
  for (var b = 0u; b < U.c; b++) { s += DX[(b * T + t) * C + c]; }
  G[(U.d + t) * C + c] += s;`),
  // sapma (bias) gradyanı: db[oc] += Σ_bt dout[bt,oc]; a = OC, b = BT (16 sütun x 16 satır grubu)
  colsum: () => WGSL_HEAD + RW(1, 'DB') + RO(2, 'DO') + `
var<workgroup> red: array<f32, 256>;
@compute @workgroup_size(16, 16)
fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u) {
  let OC = U.a; let col = wid.x * 16u + lid.x;
  var s = 0.0;
  if (col < OC) { for (var bt = lid.y; bt < U.b; bt += 16u) { s += DO[bt * OC + col]; } }
  red[lid.y * 16u + lid.x] = s;
  workgroupBarrier();
  if (lid.y == 0u && col < OC) {
    var t = 0.0;
    for (var r = 0u; r < 16u; r++) { t += red[r * 16u + lid.x]; }
    DB[col] += t;
  }
}`,
  // LayerNorm geri (satır başına); a = N, b = C, c = 1 ise toplanır
  lnBwd: () => wgsl1(RW(1, 'DX') + RO(2, 'DO') + RO(3, 'X') + RO(4, 'W') + RO(5, 'MEAN') + RO(6, 'RSTD'), `
  let C = U.b; let o = i * C; let m = MEAN[i]; let s = RSTD[i];
  var dmean = 0.0; var dnm = 0.0;
  for (var k = 0u; k < C; k++) { let dn = W[k] * DO[o + k]; dmean += dn; dnm += dn * (X[o + k] - m) * s; }
  dmean = dmean / f32(C); dnm = dnm / f32(C);
  for (var k = 0u; k < C; k++) {
    let nrm = (X[o + k] - m) * s;
    let g = (W[k] * DO[o + k] - dmean - nrm * dnm) * s;
    if (U.c == 1u) { DX[o + k] += g; } else { DX[o + k] = g; }
  }`),
  // LayerNorm ağırlık gradyanları; a = C, b = N (16 kanal x 16 satır grubu)
  lnBwdW: () => WGSL_HEAD + RW(1, 'DW') + RW(2, 'DB') + RO(3, 'DO') + RO(4, 'X') + RO(5, 'MEAN') + RO(6, 'RSTD') + `
var<workgroup> rw: array<f32, 256>;
var<workgroup> rb: array<f32, 256>;
@compute @workgroup_size(16, 16)
fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u) {
  let C = U.a; let col = wid.x * 16u + lid.x;
  var sw = 0.0; var sb = 0.0;
  if (col < C) {
    for (var n = lid.y; n < U.b; n += 16u) {
      let d = DO[n * C + col];
      sw += (X[n * C + col] - MEAN[n]) * RSTD[n] * d; sb += d;
    }
  }
  rw[lid.y * 16u + lid.x] = sw; rb[lid.y * 16u + lid.x] = sb;
  workgroupBarrier();
  if (lid.y == 0u && col < C) {
    var a = 0.0; var c = 0.0;
    for (var r = 0u; r < 16u; r++) { a += rw[r * 16u + lid.x]; c += rb[r * 16u + lid.x]; }
    DW[col] += a; DB[col] += c;
  }
}`,
};

class GPUTrainer {
  static async create(cfg, B) {
    if (typeof navigator === 'undefined' || !navigator.gpu) throw new Error('Bu tarayıcıda WebGPU yok');
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) throw new Error('Uygun ekran kartı bulunamadı');
    const L = adapter.limits;
    const device = await adapter.requestDevice({
      requiredLimits: { maxStorageBufferBindingSize: L.maxStorageBufferBindingSize, maxBufferSize: L.maxBufferSize },
    });
    const info = adapter.info || {};
    return new GPUTrainer(device, cfg, B, [info.description, info.vendor, info.architecture].filter(Boolean).join(' · '));
  }

  constructor(device, cfg, B, name) {
    this.isGPU = true; this.dev = device; this.cfg = cfg; this.B = B; this.name = name || 'WebGPU';
    this.lost = null;
    device.lost.then((i) => { this.lost = i.message || 'Ekran kartı bağlantısı koptu'; });
    device.onuncapturederror = (e) => { if (!this.err) this.err = e.error.message; };
    const { V, T, C, L, NH } = cfg;
    if (C % 64 !== 0 || C % NH !== 0 || C / NH > 64) throw new Error('Model boyutu ekran kartı için uygun değil');
    const BT = B * T, n = countParams(cfg);
    this.n = n; this.BT = BT;
    const SU = GPUBufferUsage;
    const buf = (floats, usage = SU.STORAGE | SU.COPY_SRC | SU.COPY_DST) => device.createBuffer({ size: Math.max(16, floats * 4), usage });
    this.params = buf(n); this.grads = buf(n);
    this.inputs = buf(BT); this.targets = buf(BT); this.wts = buf(BT);
    const per = (k) => { const a = []; for (let l = 0; l < L; l++) a.push(buf(k)); return a; };
    this.encoded = buf(BT * C);
    this.ln1 = per(BT * C); this.ln1m = per(BT); this.ln1r = per(BT);
    this.qkv = per(BT * 3 * C); this.atty = per(BT * C); this.att = per(B * NH * T * T);
    this.res2 = per(BT * C); this.ln2 = per(BT * C); this.ln2m = per(BT); this.ln2r = per(BT);
    this.fch = per(BT * 4 * C); this.fchg = per(BT * 4 * C); this.res3 = per(BT * C);
    this.tmp = buf(BT * C); this.lnf = buf(BT * C); this.lnfm = buf(BT); this.lnfr = buf(BT);
    this.logits = buf(BT * V); this.losses = buf(BT);
    this.dX = buf(BT * C); this.dtmp = buf(BT * C); this.datty = buf(BT * C); this.dqkv = buf(BT * 3 * C);
    this.dfch = buf(BT * 4 * C); this.dfchg = buf(BT * 4 * C); this.dlnf = buf(BT * C); this.dpre = buf(B * NH * T * T);
    this.uniq = buf(BT); this.offs = buf(BT + 1); this.pos = buf(BT);
    this.nSplit = Math.max(1, Math.min(16, Math.round(BT / 256)));
    this.split = buf(this.nSplit * Math.max(V * C, 4 * C * C));
    this.maxMB = 32;
    this.stageLoss = device.createBuffer({ size: this.maxMB * BT * 4, usage: SU.MAP_READ | SU.COPY_DST });
    this.stageGrads = device.createBuffer({ size: n * 4, usage: SU.MAP_READ | SU.COPY_DST });
    // parametre görünümleri (bayt kaymaları 256'nın katıdır, çünkü C 64'ün katı)
    this.off = {}; let o = 0;
    for (const [name, k] of paramShapes(cfg)) { this.off[name] = [o, k]; o += k; }
    const pipes = {};
    this.pipe = (k) => pipes[k] || (pipes[k] = device.createComputePipeline({
      layout: 'auto', compute: { module: device.createShaderModule({ code: GPU_KERNELS[k]() }), entryPoint: 'main' },
    }));
    this.ceU = null;
    this.ops = this.buildOps();
  }

  view(b, name, l) {
    const [o, k] = this.off[name];
    const per = l === undefined ? k : k / this.cfg.L;
    return { buffer: b, offset: (o + (l === undefined ? 0 : l * per)) * 4, size: per * 4 };
  }
  pv(name, l) { return this.view(this.params, name, l); }
  gv(name, l) { return this.view(this.grads, name, l); }

  // Bir çekirdek çağrısını önceden hazırlar: düzgün (uniform) değerler + bağlamalar
  op(kernel, binds, u, threads, mm, wgs) {
    const dev = this.dev;
    const ub = dev.createBuffer({ size: 48, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const ab = new ArrayBuffer(48), u32 = new Uint32Array(ab), f32 = new Float32Array(ab);
    (u.i || []).forEach((v, k) => (u32[k] = v));
    (u.f || []).forEach((v, k) => (f32[8 + k] = v));
    dev.queue.writeBuffer(ub, 0, ab);
    const pipe = this.pipe(kernel);
    const entries = [{ binding: 0, resource: { buffer: ub } }];
    binds.forEach((b, k) => entries.push({ binding: k + 1, resource: b.buffer ? b : { buffer: b } }));
    const bg = dev.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries });
    let wg;
    if (wgs) wg = wgs;
    else if (mm) wg = [Math.ceil(mm[1] / 64), Math.ceil(mm[0] / 64), mm[2] || 1];
    else { const n = Math.ceil(threads / 256), x = Math.min(n, 65535); wg = [x, Math.ceil(n / x), 1]; }
    return { pipe, bg, wg, ub, k: kernel };
  }

  buildOps() {
    const { V, T, C, L, NH } = this.cfg, B = this.B, BT = this.BT;
    const ops = [], P = (n, l) => this.pv(n, l), G = (n, l) => this.gv(n, l);
    const mm = (k, out, a, b, M, N, K, bias) => ops.push(this.op(k, bias ? [out, a, b, bias] : [out, a, b], { i: [M, N, K] }, 0, [M, N]));
    // ağırlık gradyanı: K = BT, SPLIT parçaya bölünür; kısmi sonuçlar this.split'te toplanır
    const SPLIT = this.nSplit, chunk = Math.ceil(BT / SPLIT / 16) * 16;
    const mmDw = (gout, a, b, M, N) => {
      ops.push(this.op('mmDw', [this.split, a, b], { i: [M, N, BT, chunk] }, 0, [M, N, SPLIT]));
      ops.push(this.op('splitAdd', [gout, this.split], { i: [M * N, SPLIT] }, M * N));
    };
    const ln = (out, m, r, x, w, b) => ops.push(this.op('lnFwd', [out, m, r, x, w, b], { i: [BT, C] }, BT));
    const ew = (k, binds, n) => ops.push(this.op(k, binds, { i: [n] }, n));
    const scale = 1 / Math.sqrt(C / NH);
    const att = (k, binds, n) => ops.push(this.op(k, binds, { i: [n, T, C, NH], f: [scale] }, n));
    // ---- ileri
    ops.push(this.op('encoder', [this.encoded, this.inputs, P('wte'), P('wpe')], { i: [BT * C, C, T] }, BT * C));
    let resid = this.encoded;
    for (let l = 0; l < L; l++) {
      ln(this.ln1[l], this.ln1m[l], this.ln1r[l], resid, P('ln1w', l), P('ln1b', l));
      mm('mmFwdB', this.qkv[l], this.ln1[l], P('qkvw', l), BT, 3 * C, C, P('qkvb', l));
      att('attFwd', [this.atty[l], this.att[l], this.qkv[l]], B * NH * T);
      mm('mmFwdB', this.tmp, this.atty[l], P('attprojw', l), BT, C, C, P('attprojb', l));
      ew('add', [this.res2[l], resid, this.tmp], BT * C);
      ln(this.ln2[l], this.ln2m[l], this.ln2r[l], this.res2[l], P('ln2w', l), P('ln2b', l));
      mm('mmFwdB', this.fch[l], this.ln2[l], P('fcw', l), BT, 4 * C, C, P('fcb', l));
      ew('gelu', [this.fchg[l], this.fch[l]], BT * 4 * C);
      mm('mmFwdB', this.tmp, this.fchg[l], P('fcprojw', l), BT, C, 4 * C, P('fcprojb', l));
      ew('add', [this.res3[l], this.res2[l], this.tmp], BT * C);
      resid = this.res3[l];
    }
    ln(this.lnf, this.lnfm, this.lnfr, resid, P('lnfw'), P('lnfb'));
    mm('mmFwd', this.logits, this.lnf, P('wte'), BT, V, C);
    const ce = this.op('ce', [this.logits, this.targets, this.wts, this.losses], { i: [BT, V], f: [1] }, 0, null, [Math.min(BT, 65535), Math.ceil(BT / 65535), 1]);
    this.ceU = ce.ub; ops.push(ce);
    // ---- geri
    const lnb = (dx, dout, x, w, m, r, acc, gw, gb) => {
      ops.push(this.op('lnBwd', [dx, dout, x, w, m, r], { i: [BT, C, acc ? 1 : 0] }, BT));
      ops.push(this.op('lnBwdW', [gw, gb, dout, x, m, r], { i: [C, BT] }, 0, null, [Math.ceil(C / 16), 1, 1]));
    };
    const cs = (gb, dout, OC) => ops.push(this.op('colsum', [gb, dout], { i: [OC, BT] }, 0, null, [Math.ceil(OC / 16), 1, 1]));
    mm('mmDinp', this.dlnf, this.logits, P('wte'), BT, C, V);
    mmDw(G('wte'), this.logits, this.lnf, V, C);
    lnb(this.dX, this.dlnf, resid, P('lnfw'), this.lnfm, this.lnfr, false, G('lnfw'), G('lnfb'));
    for (let l = L - 1; l >= 0; l--) {
      const rin = l === 0 ? this.encoded : this.res3[l - 1];
      mm('mmDinp', this.dfchg, this.dX, P('fcprojw', l), BT, 4 * C, C);
      mmDw(G('fcprojw', l), this.dX, this.fchg[l], C, 4 * C);
      cs(G('fcprojb', l), this.dX, C);
      ew('geluBwd', [this.dfch, this.fch[l], this.dfchg], BT * 4 * C);
      mm('mmDinp', this.dtmp, this.dfch, P('fcw', l), BT, C, 4 * C);
      mmDw(G('fcw', l), this.dfch, this.ln2[l], 4 * C, C);
      cs(G('fcb', l), this.dfch, 4 * C);
      lnb(this.dX, this.dtmp, this.res2[l], P('ln2w', l), this.ln2m[l], this.ln2r[l], true, G('ln2w', l), G('ln2b', l));
      mm('mmDinp', this.datty, this.dX, P('attprojw', l), BT, C, C);
      mmDw(G('attprojw', l), this.dX, this.atty[l], C, C);
      cs(G('attprojb', l), this.dX, C);
      att('attBwd1', [this.dpre, this.att[l], this.qkv[l], this.datty], B * NH * T);
      att('attBwd2', [this.dqkv, this.qkv[l], this.att[l], this.dpre, this.datty], B * NH * T * (C / NH));
      mm('mmDinp', this.dtmp, this.dqkv, P('qkvw', l), BT, C, 3 * C);
      mmDw(G('qkvw', l), this.dqkv, this.ln1[l], 3 * C, C);
      cs(G('qkvb', l), this.dqkv, 3 * C);
      lnb(this.dX, this.dtmp, rin, P('ln1w', l), this.ln1m[l], this.ln1r[l], true, G('ln1w', l), G('ln1b', l));
    }
    const emb = { buffer: this.grads, offset: 0, size: (V + T) * C * 4 };
    const eo = this.op('embBwd', [emb, this.dX, this.uniq, this.offs, this.pos], { i: [BT * C, C] }, BT * C);
    this.embU = eo.ub; ops.push(eo);
    ops.push(this.op('posBwd', [emb, this.dX], { i: [T * C, C, B, V] }, T * C));
    return ops;
  }

  check() {
    if (this.lost) throw new Error('Ekran kartı: ' + this.lost);
    if (this.err) throw new Error('Ekran kartı hatası: ' + this.err);
  }

  // batches: [{ inputs:Int32Array, targets:Int32Array, wts:Float32Array }], hepsi B*T uzunluğunda.
  // Dönen gradyan, tüm mikro-yığınlardaki ağırlıklı ortalama kaybın gradyanıdır.
  // Mikro-yığınlar art arda kuyruğa verilir; işlemciyle yalnızca adım sonunda eşitlenir.
  async step(params, batches, pace) {
    this.check();
    const dev = this.dev, q = dev.queue, { C } = this.cfg, BT = this.BT;
    if (batches.length > this.maxMB) batches = batches.slice(0, this.maxMB);
    let wTotal = 0;
    for (const b of batches) for (let i = 0; i < BT; i++) wTotal += b.wts[i];
    wTotal = Math.max(1e-6, wTotal);
    q.writeBuffer(this.params, 0, params);
    q.writeBuffer(this.ceU, 32, new Float32Array([1 / wTotal]));
    let enc = dev.createCommandEncoder();
    enc.clearBuffer(this.grads);
    q.submit([enc.finish()]);
    for (let k = 0; k < batches.length; k++) {
      const b = batches[k], t0 = performance.now();
      // aynı tokenın konumları gruplanır: [benzersiz tokenlar], [başlangıçlar], [konumlar]
      const order = Array.from({ length: BT }, (_, i) => i).sort((x, y) => b.inputs[x] - b.inputs[y]);
      const uq = [], of = [], ps = new Uint32Array(BT);
      for (let j = 0; j < BT; j++) {
        const pos = order[j];
        ps[j] = pos;
        if (j === 0 || b.inputs[pos] !== b.inputs[order[j - 1]]) { uq.push(b.inputs[pos]); of.push(j); }
      }
      of.push(BT);
      q.writeBuffer(this.inputs, 0, Uint32Array.from(b.inputs));
      q.writeBuffer(this.targets, 0, Uint32Array.from(b.targets));
      q.writeBuffer(this.wts, 0, b.wts);
      q.writeBuffer(this.uniq, 0, Uint32Array.from(uq));
      q.writeBuffer(this.offs, 0, Uint32Array.from(of));
      q.writeBuffer(this.pos, 0, ps);
      q.writeBuffer(this.embU, 0, new Uint32Array([uq.length * C, C]));
      enc = dev.createCommandEncoder();
      const pass = enc.beginComputePass();
      for (const o of this.ops) { pass.setPipeline(o.pipe); pass.setBindGroup(0, o.bg); pass.dispatchWorkgroups(o.wg[0], o.wg[1], o.wg[2]); }
      pass.end();
      enc.copyBufferToBuffer(this.losses, 0, this.stageLoss, k * BT * 4, BT * 4);
      q.submit([enc.finish()]);
      // güç sınırı: mikro-yığın bitince süresiyle orantılı bekle
      if (pace) { await q.onSubmittedWorkDone(); this.check(); await pace(performance.now() - t0); }
    }
    enc = dev.createCommandEncoder();
    enc.copyBufferToBuffer(this.grads, 0, this.stageGrads, 0, this.n * 4);
    q.submit([enc.finish()]);
    await Promise.all([this.stageGrads.mapAsync(GPUMapMode.READ), this.stageLoss.mapAsync(GPUMapMode.READ, 0, batches.length * BT * 4)]);
    const grads = new Float32Array(this.n);
    grads.set(new Float32Array(this.stageGrads.getMappedRange()));
    this.stageGrads.unmap();
    const lv = new Float32Array(this.stageLoss.getMappedRange(0, batches.length * BT * 4));
    let loss = 0;
    for (let i = 0; i < lv.length; i++) loss += lv[i];
    this.stageLoss.unmap();
    this.check();
    return { loss: loss / wTotal, grads, wsum: wTotal };
  }

  destroy() { try { this.dev.destroy(); } catch (e) { /* yok */ } }
}

/* =====================================================================
   WORKER MESAJ İŞLEYİCİ
   ===================================================================== */
const _isWorker = typeof WorkerGlobalScope !== 'undefined' && typeof self !== 'undefined' && self instanceof WorkerGlobalScope;

if (_isWorker) {
  let trainer = null, data = null, tok = null, rng = makeRng(Date.now() & 0xffffffff);
  let infer = null, inferCfg = null, inferTok = null;
  const aborted = new Set();

  const reply = (rid, payload, transfer) => self.postMessage(Object.assign({ rid }, payload), transfer || []);
  const yieldNow = () => new Promise((r) => setTimeout(r, 0));

  function tile(stream, starts, minLen) {
    if (!stream || stream.length === 0) return { s: null, st: null };
    if (stream.length >= minLen) return { s: stream, st: starts };
    const reps = Math.ceil(minLen / stream.length) + 1;
    const s = new Uint16Array(stream.length * reps);
    const st = [];
    for (let r = 0; r < reps; r++) {
      s.set(stream, r * stream.length);
      if (starts) for (const x of starts) st.push(x + r * stream.length);
    }
    return { s, st: starts ? Int32Array.from(st) : null };
  }

  // Soru-cevap akışındaki her tokenın kayıp ağırlığı: cevap içi 1, soru/bağlam qw.
  function answerWeights(s, qw) {
    const w = new Float32Array(s.length);
    let inAns = false;
    for (let j = 0; j < s.length; j++) {
      const t = s[j];
      if (t === TOK_ASI) { w[j] = qw; inAns = true; }
      else if (t === TOK_KUL || t === TOK_BEL) { w[j] = qw; inAns = false; }
      else if (t === TOK_SON) { w[j] = inAns ? 1 : qw; inAns = false; }
      else w[j] = inAns ? 1 : qw;
    }
    return w;
  }

  function sampleInto(inp, tgt, wts, B, T) {
    for (let b = 0; b < B; b++) {
      const useQA = data.qa && (!data.doc || rng() < data.pQA);
      let stream, s;
      if (useQA) {
        stream = data.qa;
        s = data.qaStarts[Math.floor(rng() * data.qaStarts.length)];
        if (s + T + 1 > stream.length) s = stream.length - T - 1;
      } else {
        stream = data.doc;
        s = Math.floor(rng() * (stream.length - T - 1));
      }
      const qw = useQA ? data.qaW : null;
      for (let t = 0; t < T; t++) {
        inp[b * T + t] = stream[s + t];
        tgt[b * T + t] = stream[s + t + 1];
        wts[b * T + t] = qw ? qw[s + t + 1] : 1;
      }
    }
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function buildPrompt(t, parts, T) {
    const ids = [];
    for (const p of parts) {
      if (p.special !== undefined) ids.push(p.special);
      else if (p.text) {
        let e = t.encode(p.text);
        if (p.max && e.length > p.max) e = p.keepEnd ? e.slice(e.length - p.max) : e.slice(0, p.max);
        for (const x of e) ids.push(x);
      }
    }
    const maxPrompt = Math.floor(T * 0.8);
    return ids.length > maxPrompt ? ids.slice(ids.length - maxPrompt) : ids;
  }

  async function runGenerate(model, t, cfg, m, onText) {
    const T = cfg.T;
    const all = buildPrompt(t, m.parts, T);
    if (all.length === 0) all.push(TOK_SON);
    model.pos = 0;
    let logits;
    for (const id of all) logits = model.step(id);
    const gen = [];
    const stops = new Set(m.stop || [TOK_SON]);
    const ban = [TOK_KUL, TOK_ASI, TOK_BEL].filter((x) => !stops.has(x));
    const opts = { temperature: m.temperature, topK: m.topK || 40, topP: m.topP || 0.92, repPenalty: m.repPenalty || 1.15, ban };
    let lastSent = 0;
    for (let n = 0; n < (m.maxNew || 150); n++) {
      if (m.rid !== undefined && aborted.has(m.rid)) break;
      const recent = gen.slice(-48);
      const next = sampleLogits(logits, opts, rng, recent);
      if (stops.has(next)) break;
      gen.push(next); all.push(next);
      if (model.pos >= T) {
        const keep = all.slice(all.length - Math.floor(T / 2));
        model.pos = 0;
        for (const id of keep) logits = model.step(id);
      } else {
        logits = model.step(next);
      }
      if (onText && gen.length - lastSent >= 3) {
        lastSent = gen.length;
        onText(t.decode(gen).replace(/�+$/, ''));
        await yieldNow();
      }
    }
    return t.decode(gen).replace(/�+$/, '');
  }

  self.onmessage = async (e) => {
    const m = e.data;
    try {
      switch (m.type) {
        case 'prep': {
          const texts = [];
          for (const d of m.docs) texts.push(d);
          for (const p of m.qa) { texts.push(p.q); texts.push(p.a); }
          reply(m.rid, { progress: true, phase: 'Sözlük (tokenizer) öğreniliyor...', frac: 0 });
          let lastT = 0;
          const merges = trainBPE(texts, m.vocabSize, (f) => {
            const now = Date.now();
            if (now - lastT > 250) { lastT = now; reply(m.rid, { progress: true, phase: 'Sözlük (tokenizer) öğreniliyor...', frac: f }); }
          });
          const t = new Tokenizer(merges);
          reply(m.rid, { progress: true, phase: 'Metinler tokenlara çevriliyor...', frac: 0 });
          const doc = [];
          for (let i = 0; i < m.docs.length; i++) {
            const ids = t.encode(m.docs[i]);
            for (const x of ids) doc.push(x);
            doc.push(TOK_SON);
            if (i % 20 === 0) reply(m.rid, { progress: true, phase: 'Metinler tokenlara çevriliyor...', frac: i / Math.max(1, m.docs.length) });
          }
          const qa = [], starts = [];
          const T = m.T;
          const maxCtx = Math.floor(T * 0.4), maxQ = Math.floor(T * 0.25);
          const enc = (s, mx) => { const e2 = t.encode(s); return e2.length > mx ? e2.slice(0, mx) : e2; };
          for (const p of m.qa) {
            const q = enc(p.q, maxQ), a = t.encode(p.a);
            starts.push(qa.length);
            qa.push(TOK_KUL, ...q, TOK_ASI, ...a, TOK_SON);
            if (p.ctx) {
              starts.push(qa.length);
              qa.push(TOK_BEL, ...enc(p.ctx, maxCtx), TOK_KUL, ...q, TOK_ASI, ...a, TOK_SON);
            }
          }
          const docTokens = Uint16Array.from(doc), qaTokens = Uint16Array.from(qa), qaStarts = Int32Array.from(starts);
          reply(m.rid, { done: true, merges, docTokens, qaTokens, qaStarts }, [docTokens.buffer, qaTokens.buffer, qaStarts.buffer]);
          break;
        }
        case 'initTrain': {
          if (trainer && trainer.isGPU) trainer.destroy();
          trainer = null;
          trainer = m.gpu ? await GPUTrainer.create(m.cfg, m.B) : new GPTTrainer(m.cfg, m.B);
          rng = makeRng(m.seed);
          const T = m.cfg.T, minLen = (T + 2) * 2;
          const d = tile(m.docTokens && m.docTokens.length ? m.docTokens : null, null, minLen);
          const q = tile(m.qaTokens && m.qaTokens.length ? m.qaTokens : null, m.qaStarts, minLen);
          const pQA = m.pQA != null ? m.pQA : 0.6;
          data = { doc: d.s, qa: q.s, qaStarts: q.st, pQA: d.s && q.s ? pQA : 1, qaW: q.s && m.qw != null && m.qw !== 1 ? answerWeights(q.s, m.qw) : null };
          tok = new Tokenizer(m.merges);
          reply(m.rid, { done: true, name: trainer.isGPU ? trainer.name : 'CPU' });
          break;
        }
        case 'step': {
          const t0 = performance.now();
          if (trainer.isGPU) {
            const BT = trainer.B * trainer.cfg.T, batches = [];
            for (let k = 0; k < (m.mb || 1); k++) {
              const b = { inputs: new Int32Array(BT), targets: new Int32Array(BT), wts: new Float32Array(BT) };
              sampleInto(b.inputs, b.targets, b.wts, trainer.B, trainer.cfg.T);
              batches.push(b);
            }
            const pct = m.pct || 100;
            const pace = pct < 100 ? (ms) => sleep(ms * (100 / pct - 1)) : null;
            const r = await trainer.step(m.params, batches, pace);
            reply(m.rid, { done: true, loss: r.loss, grads: r.grads, wsum: r.wsum, seqs: batches.length * trainer.B, ms: performance.now() - t0 }, [r.grads.buffer]);
            break;
          }
          trainer.params.set(m.params);
          sampleInto(trainer.inputs, trainer.targets, trainer.wts, trainer.B, trainer.cfg.T);
          const loss = trainer.forward();
          trainer.backward();
          const grads = trainer.grads.slice();
          reply(m.rid, { done: true, loss, grads, wsum: trainer.wsum, seqs: trainer.B, ms: performance.now() - t0 }, [grads.buffer]);
          break;
        }
        case 'sample': {
          const model = new GPTInfer(m.cfg, m.params);
          const text = await runGenerate(model, tok, m.cfg, m, null);
          reply(m.rid, { done: true, text });
          break;
        }
        case 'loadModel': {
          inferCfg = m.cfg;
          infer = new GPTInfer(m.cfg, m.params);
          inferTok = new Tokenizer(m.merges);
          reply(m.rid, { done: true });
          break;
        }
        case 'gen': {
          const text = await runGenerate(infer, inferTok, inferCfg, m, (partial) => reply(m.rid, { progress: true, text: partial }));
          aborted.delete(m.rid);
          reply(m.rid, { done: true, text });
          break;
        }
        case 'abort': {
          aborted.add(m.target);
          break;
        }
        case 'tokenize': {
          const t = new Tokenizer(m.merges);
          reply(m.rid, { done: true, ids: t.encode(m.text) });
          break;
        }
        default: reply(m.rid, { error: 'Bilinmeyen mesaj: ' + m.type });
      }
    } catch (err) {
      reply(m.rid, { error: (err && err.stack) || String(err) });
    }
  };
}
