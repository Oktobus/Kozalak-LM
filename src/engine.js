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
    let loss = 0;
    for (let bt = 0; bt < BT; bt++) {
      const o = bt * V;
      let max = -Infinity;
      for (let i = 0; i < V; i++) if (probs[o + i] > max) max = probs[o + i];
      let sum = 0;
      for (let i = 0; i < V; i++) { const e = Math.exp(probs[o + i] - max); probs[o + i] = e; sum += e; }
      const inv = 1 / sum;
      for (let i = 0; i < V; i++) probs[o + i] *= inv;
      loss -= Math.log(probs[o + this.targets[bt]] + 1e-12);
    }
    return loss / BT;
  }

  backward() {
    const { V, T, C, L, NH } = this.cfg, B = this.B, BT = B * T, P = this.P, G = this.G;
    this.grads.fill(0);
    const dlog = this.probs; // olasılıklar yerinde gradyana çevrilir
    const inv = 1 / BT;
    for (let bt = 0; bt < BT; bt++) {
      const o = bt * V;
      for (let i = 0; i < V; i++) dlog[o + i] *= inv;
      dlog[o + this.targets[bt]] -= inv;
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

  function sampleBatch() {
    const { T } = trainer.cfg, B = trainer.B;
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
      for (let t = 0; t < T; t++) {
        trainer.inputs[b * T + t] = stream[s + t];
        trainer.targets[b * T + t] = stream[s + t + 1];
      }
    }
  }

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
          trainer = new GPTTrainer(m.cfg, m.B);
          rng = makeRng(m.seed);
          const T = m.cfg.T, minLen = (T + 2) * 2;
          const d = tile(m.docTokens && m.docTokens.length ? m.docTokens : null, null, minLen);
          const q = tile(m.qaTokens && m.qaTokens.length ? m.qaTokens : null, m.qaStarts, minLen);
          data = { doc: d.s, qa: q.s, qaStarts: q.st, pQA: d.s && q.s ? 0.6 : 1 };
          tok = new Tokenizer(m.merges);
          reply(m.rid, { done: true });
          break;
        }
        case 'step': {
          trainer.params.set(m.params);
          sampleBatch();
          const loss = trainer.forward();
          trainer.backward();
          const grads = trainer.grads.slice();
          reply(m.rid, { done: true, loss, grads }, [grads.buffer]);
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
