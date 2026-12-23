// 牛牛视频 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 niuniu.js（单文件直导入）。
// 本插件 mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果牛牛视频 v1.1.1 转写：接口 nn.123xiangshang.com:35620
// /list、/detail，响应为 AES-128-ECB 加密 base64（key=请求相对
// 路径前 16 字符补 0），纯 JS 解密。原 14 分类只保留电影/剧集/
// 综艺/动漫/短剧/AI短剧 6 类；直播/热舞/传媒/吃瓜/福利/午夜/
// 滴滴/嗒嗒 8 类敏感分类全部排除，列表/搜索按 type_id 与标题
// 标签过滤被排除分类条目，详情拒绝兜底。播放：直链线路优先，
// 无直链时走各资源站解析接口（http IP 解析器，allowInsecureHttp），
// 多线路用 servers 表达。封面直链 ImageRef。

const BASE = "https://nn.123xiangshang.com:35620";
const UA = "okhttp/4.9.3";
const PAGE_SIZE = 12;
// 保留分类（type_id -> 名称）；其余原分类一律排除
const CATEGORIES = [
  { id: "1", label: "电影" },
  { id: "2", label: "剧集" },
  { id: "3", label: "综艺" },
  { id: "4", label: "动漫" },
  { id: "5", label: "短剧" },
  { id: "12", label: "AI短剧" },
];
const KEEP_TYPE = { "1": 1, "2": 1, "3": 1, "4": 1, "5": 1, "12": 1 };
const BLOCK = /偷拍|偷窥|学生|校园|萝莉|乱伦|迷奸|强奸|未成年|探花|热舞|直播|午夜|福利|传媒|吃瓜|滴滴|嗒嗒|母子|父女|兄妹|姐弟|幼女|童颜|下药|捡尸/;
const LINE_NAMES = {
  bfzy: "暴风资源", tkzy: "天空资源", lzzy: "量子资源", kkzy: "豪华资源",
  ffzy: "菲菲资源", jszy: "极速资源", jyzy: "金鹰资源", snzy: "索尼资源",
  xj: "香蕉资源", "91gc": "午夜资源", thzy: "传媒资源", meiju: "热舞资源",
  djzy: "牛牛短剧", paopao: "AI短剧", madou: "牛牛吃瓜", nnzy10: "牛牛吃瓜",
  nnzy9: "黄果短剧", leidian: "滴滴资源", dle: "牛牛视频", zbjx: "牛牛直播",
};
// 敏感线路（午夜/传媒/热舞/吃瓜/滴滴/直播）不提供
const BLOCK_LINE = { "91gc": 1, thzy: 1, meiju: 1, madou: 1, nnzy10: 1, leidian: 1, zbjx: 1 };
const PARSERS = {
  xj: { base: "http://82.156.24.206:12345", path: "/jx/xj22.php?id=" },
  djzy: { base: "http://82.156.24.206:12345", path: "/jx/dj.php?url=" },
  paopao: { base: "http://116.211.150.40:856", path: "/duanju/dj.php?id=" },
  nnzy9: { base: "http://116.211.150.40:856", path: "/duanju/dj.php?id=" },
  dle: { base: "http://91.110.167.179:856", path: "/jx/dlejx.php?id=" },
};

export const meta = {
  id: "niuniu",
  name: "牛牛视频",
  version: "1.0.0",
  protocol: 1,
  description: "牛牛视频 · 电影/剧集/综艺/动漫/短剧/AI短剧 · 搜索 · 多线路",
  kind: "source",
  mature: true,
  allowInsecureHttp: true,
  linkDomains: ["nn.123xiangshang.com"],
  defaultHeaders: { "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/126 Mobile Safari/537.36" },
  timeouts: { read: 30, playback: 45 },
};

// ---- 纯 JS 基础编码与 AES-128 / MD5（不依赖宿主 crypto 形状）----
function utf8Encode(s) {
  const str = String(s); const out = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.codePointAt(i); if (c > 0xffff) i++;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return new Uint8Array(out);
}
function utf8Decode(bytes) {
  let out = ""; let i = 0; const b = bytes;
  while (i < b.length) {
    const c = b[i];
    if (c < 0x80) { out += String.fromCharCode(c); i += 1; }
    else if ((c & 0xe0) === 0xc0 && i + 1 < b.length) { out += String.fromCharCode(((c & 31) << 6) | (b[i + 1] & 63)); i += 2; }
    else if ((c & 0xf0) === 0xe0 && i + 2 < b.length) { out += String.fromCharCode(((c & 15) << 12) | ((b[i + 1] & 63) << 6) | (b[i + 2] & 63)); i += 3; }
    else if ((c & 0xf8) === 0xf0 && i + 3 < b.length) { out += String.fromCodePoint(((c & 7) << 18) | ((b[i + 1] & 63) << 12) | ((b[i + 2] & 63) << 6) | (b[i + 3] & 63)); i += 4; }
    else { out += "\ufffd"; i += 1; }
  }
  return out;
}
const B64C = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function b64Encode(bytes) {
  let out = ""; const b = bytes;
  for (let i = 0; i < b.length; i += 3) {
    const a = b[i], c = i + 1 < b.length ? b[i + 1] : 0, d = i + 2 < b.length ? b[i + 2] : 0;
    out += B64C[a >> 2] + B64C[((a & 3) << 4) | (c >> 4)] +
      (i + 1 < b.length ? B64C[((c & 15) << 2) | (d >> 6)] : "=") +
      (i + 2 < b.length ? B64C[d & 63] : "=");
  }
  return out;
}
function b64Decode(text) {
  const s = String(text).replace(/-/g, "+").replace(/_/g, "/").replace(/[^A-Za-z0-9+/=]/g, "");
  const out = [];
  for (let i = 0; i < s.length; i += 4) {
    const a = B64C.indexOf(s[i]), b = B64C.indexOf(s[i + 1] || "A");
    const c = s[i + 2] === "=" || s[i + 2] === undefined ? -1 : B64C.indexOf(s[i + 2]);
    const d = s[i + 3] === "=" || s[i + 3] === undefined ? -1 : B64C.indexOf(s[i + 3]);
    if (a < 0 || b < 0) break;
    out.push(((a << 2) | (b >> 4)) & 255);
    if (c >= 0) out.push((((b & 15) << 4) | (c >> 2)) & 255);
    if (d >= 0) out.push((((c & 3) << 6) | d) & 255);
  }
  return new Uint8Array(out);
}
function hexEncode(bytes) { let o = ""; for (let i = 0; i < bytes.length; i++) o += (bytes[i] & 255).toString(16).padStart(2, "0"); return o; }
function hexDecode(hex) {
  const s = String(hex).replace(/[^0-9a-fA-F]/g, ""); const out = new Uint8Array(Math.floor(s.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
}
function randBytes(n) { const o = new Uint8Array(n); for (let i = 0; i < n; i++) o[i] = Math.floor(Math.random() * 256); return o; }
const AES_SBOX = (() => {
  const p = new Uint8Array(256), q = new Uint8Array(256), s = new Uint8Array(256);
  let x = 1, y = 1;
  do { x = x ^ ((x << 1) & 255) ^ (x & 0x80 ? 0x1b : 0); y ^= (y << 1) & 255; y ^= (y << 2) & 255; y ^= (y << 4) & 255; y &= 255; if (y & 0x80) y ^= 0x09; p[x] = y; q[y] = x; } while (x !== 1);
  p[0] = 0; q[0] = 0;
  for (let i = 0; i < 256; i++) { const v = q[i]; let r = v; r ^= ((v << 1) | (v >> 7)) & 255; r ^= ((v << 2) | (v >> 6)) & 255; r ^= ((v << 3) | (v >> 5)) & 255; r ^= ((v << 4) | (v >> 4)) & 255; s[i] = (r ^ 0x63) & 255; }
  return s;
})();
const AES_INV = (() => { const inv = new Uint8Array(256); for (let i = 0; i < 256; i++) inv[AES_SBOX[i]] = i; return inv; })();
function aesRoundKeys(key) {
  const w = new Uint8Array(176); w.set(key.subarray(0, 16));
  const rcon = [1, 2, 4, 8, 16, 32, 64, 128, 27, 54];
  for (let i = 4; i < 44; i++) {
    let t0 = w[(i - 1) * 4], t1 = w[(i - 1) * 4 + 1], t2 = w[(i - 1) * 4 + 2], t3 = w[(i - 1) * 4 + 3];
    if (i % 4 === 0) { const u = t0; t0 = AES_SBOX[t1] ^ rcon[i / 4 - 1]; t1 = AES_SBOX[t2]; t2 = AES_SBOX[t3]; t3 = AES_SBOX[u]; }
    w[i * 4] = w[(i - 4) * 4] ^ t0; w[i * 4 + 1] = w[(i - 4) * 4 + 1] ^ t1;
    w[i * 4 + 2] = w[(i - 4) * 4 + 2] ^ t2; w[i * 4 + 3] = w[(i - 4) * 4 + 3] ^ t3;
  }
  return w;
}
function gfMul(a, b) { let r = 0; while (b) { if (b & 1) r ^= a; a = ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 255; b >>= 1; } return r; }
function aesBlock(block, w, decrypt) {
  const s = new Uint8Array(block);
  const add = (round) => { for (let i = 0; i < 16; i++) s[i] ^= w[round * 16 + i]; };
  const shift = (inv) => { const t = new Uint8Array(s); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const src = inv ? (c - r + 4) % 4 : (c + r) % 4; s[c * 4 + r] = t[src * 4 + r]; } };
  const mix = (inv) => {
    for (let c = 0; c < 4; c++) {
      const a = [s[c * 4], s[c * 4 + 1], s[c * 4 + 2], s[c * 4 + 3]];
      if (!inv) { s[c * 4] = gfMul(a[0], 2) ^ gfMul(a[1], 3) ^ a[2] ^ a[3]; s[c * 4 + 1] = a[0] ^ gfMul(a[1], 2) ^ gfMul(a[2], 3) ^ a[3]; s[c * 4 + 2] = a[0] ^ a[1] ^ gfMul(a[2], 2) ^ gfMul(a[3], 3); s[c * 4 + 3] = gfMul(a[0], 3) ^ a[1] ^ a[2] ^ gfMul(a[3], 2); }
      else { s[c * 4] = gfMul(a[0], 14) ^ gfMul(a[1], 11) ^ gfMul(a[2], 13) ^ gfMul(a[3], 9); s[c * 4 + 1] = gfMul(a[0], 9) ^ gfMul(a[1], 14) ^ gfMul(a[2], 11) ^ gfMul(a[3], 13); s[c * 4 + 2] = gfMul(a[0], 13) ^ gfMul(a[1], 9) ^ gfMul(a[2], 14) ^ gfMul(a[3], 11); s[c * 4 + 3] = gfMul(a[0], 11) ^ gfMul(a[1], 13) ^ gfMul(a[2], 9) ^ gfMul(a[3], 14); }
    }
  };
  if (!decrypt) {
    add(0);
    for (let round = 1; round < 10; round++) { for (let i = 0; i < 16; i++) s[i] = AES_SBOX[s[i]]; shift(false); mix(false); add(round); }
    for (let i = 0; i < 16; i++) s[i] = AES_SBOX[s[i]]; shift(false); add(10);
  } else {
    add(10);
    for (let round = 9; round >= 1; round--) { shift(true); for (let i = 0; i < 16; i++) s[i] = AES_INV[s[i]]; add(round); mix(true); }
    shift(true); for (let i = 0; i < 16; i++) s[i] = AES_INV[s[i]]; add(0);
  }
  return s;
}
function aesCbc(key, iv, data, decrypt) {
  const w = aesRoundKeys(key); const out = new Uint8Array(data.length); let prev = new Uint8Array(iv.subarray(0, 16));
  for (let off = 0; off < data.length; off += 16) {
    const block = data.subarray(off, off + 16);
    if (!decrypt) { const x = new Uint8Array(16); for (let i = 0; i < 16; i++) x[i] = block[i] ^ prev[i]; const enc = aesBlock(x, w, false); out.set(enc, off); prev = enc; }
    else { const dec = aesBlock(block, w, true); for (let i = 0; i < 16; i++) out[off + i] = dec[i] ^ prev[i]; prev = new Uint8Array(block); }
  }
  return out;
}
function aesEcbDecrypt(key, data) {
  const w = aesRoundKeys(key); const out = new Uint8Array(data.length);
  for (let off = 0; off < data.length; off += 16) out.set(aesBlock(data.subarray(off, off + 16), w, true), off);
  return out;
}
function pkcs7PadBytes(bytes) { const pad = 16 - (bytes.length % 16); const out = new Uint8Array(bytes.length + pad); out.set(bytes); for (let i = bytes.length; i < out.length; i++) out[i] = pad; return out; }
function pkcs7UnpadBytes(bytes) {
  if (!bytes || !bytes.length || bytes.length % 16) return null;
  const pad = bytes[bytes.length - 1]; if (pad < 1 || pad > 16) return null;
  for (let i = bytes.length - pad; i < bytes.length; i++) if (bytes[i] !== pad) return null;
  return bytes.subarray(0, bytes.length - pad);
}
function md5HexUpper(text) {
  const msg = utf8Encode(text); const origLen = msg.length;
  const paddedLen = (((origLen + 9 + 63) >> 6) << 6); const buf = new Uint8Array(paddedLen);
  buf.set(msg); buf[origLen] = 0x80;
  const bits = origLen * 8; for (let i = 0; i < 4; i++) buf[paddedLen - 8 + i] = (bits >>> (i * 8)) & 255;
  const S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  const K = []; for (let i = 0; i < 64; i++) K.push(Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296));
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const rot = (x, c) => ((x << c) | (x >>> (32 - c)));
  for (let off = 0; off < paddedLen; off += 64) {
    const M = []; for (let i = 0; i < 16; i++) M.push(buf[off + i * 4] | (buf[off + i * 4 + 1] << 8) | (buf[off + i * 4 + 2] << 16) | (buf[off + i * 4 + 3] << 24));
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + M[g]) | 0; A = D; D = C; C = B; B = (B + rot(F, S[i])) | 0;
    }
    a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
  }
  const out = new Uint8Array(16); [a0, b0, c0, d0].forEach((v, i) => { for (let j = 0; j < 4; j++) out[i * 4 + j] = (v >>> (j * 8)) & 255; });
  return hexEncode(out).toUpperCase();
}

export default function (hg) {
  function pageOf(cursor) { const p = parseInt(cursor, 10); return isFinite(p) && p > 0 ? p : 1; }
  function cleanText(v) {
    if (typeof v === "number") return String(v);
    return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
  }
  function parseTime(v) {
    const s = cleanText(v);
    if (!s) return undefined;
    const m = /(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(s);
    if (m) {
      const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
      return t > 0 ? t : undefined;
    }
    const sec = parseInt(s, 10);
    if (sec >= 946684800 && sec <= 4102444800) return sec * 1000;
    const t = Date.parse(s);
    return isFinite(t) && t > 0 ? t : undefined;
  }

  async function httpText(url, opts, ctx) {
    return hg.http.fetch({
      url,
      method: (opts && opts.method) || "GET",
      headers: (opts && opts.headers) || {},
      body: opts && opts.body,
      responseType: "text",
      timeoutMs: Math.max(3000, Math.min(15000, (opts && opts.timeoutMs) || 12000)),
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
  }

  function decodeBody(relative, body) {
    const text = String(body || "").trim();
    if (!text) throw new hg.PluginError("UPSTREAM_CHANGED", "牛牛视频接口返回空数据");
    if (text[0] === "{" || text[0] === "[") return text;
    const keyText = relative.slice(0, 16).padEnd(16, "0");
    const cipher = b64Decode(text);
    if (cipher.length < 16 || cipher.length % 16 !== 0) {
      throw new hg.PluginError("UPSTREAM_CHANGED", "牛牛视频接口返回了无法识别的内容");
    }
    const plain = pkcs7UnpadBytes(aesEcbDecrypt(utf8Encode(keyText), cipher));
    if (!plain) throw new hg.PluginError("UPSTREAM_CHANGED", "牛牛视频接口数据解码失败");
    return utf8Decode(plain);
  }

  async function apiGet(path, params, ctx) {
    const query = params && params.length
      ? params.map((p) => encodeURIComponent(p[0]) + "=" + encodeURIComponent(String(p[1]))).join("&")
      : "";
    const relative = "/" + path + (query ? "?" + query : "");
    let lastError = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await httpText(BASE + relative, {
          headers: { "User-Agent": UA }, timeoutMs: 14000,
        }, ctx);
        const text = decodeBody(relative, res.data);
        let payload;
        try { payload = JSON.parse(text); }
        catch (e) { throw new hg.PluginError("UPSTREAM_CHANGED", "牛牛视频接口返回内容无法解析"); }
        if (!payload || typeof payload !== "object") {
          throw new hg.PluginError("UPSTREAM_CHANGED", "牛牛视频接口返回内容无效");
        }
        if (Number(payload.status) !== 0) {
          throw new hg.PluginError("UPSTREAM_ERROR",
            "牛牛视频接口返回：" + (cleanText(payload.msg) || "请求未完成"));
        }
        return payload.data;
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        lastError = e;
        if (e && e.code && e.code !== "NETWORK") throw e;
      }
    }
    throw lastError && lastError.code ? lastError
      : new hg.PluginError("NETWORK", "牛牛视频请求失败，请检查网络后重试");
  }

  function tagsOf(v) {
    const out = [];
    for (const p of cleanText(v).split(/[,\/，、]/)) {
      const t = p.trim();
      if (t && out.indexOf(t) < 0 && out.length < 16) out.push(t);
    }
    return out;
  }
  function catName(typeId) {
    const c = CATEGORIES.filter((x) => x.id === String(typeId))[0];
    return c ? c.label : "";
  }
  function isBlockedRow(row, title, tags) {
    const typeId = String(row.type_id == null ? "" : row.type_id).trim();
    if (typeId && !KEEP_TYPE[typeId]) return true;
    return BLOCK.test(title) || tags.some((t) => BLOCK.test(t));
  }
  function coverRef(row) {
    let url = cleanText(row.vod_pic);
    if (!url) return undefined;
    if (url.indexOf("//") === 0) url = "https:" + url;
    if (!/^https?:\/\//i.test(url)) return undefined;
    return { url, headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/126 Mobile Safari/537.36" } };
  }
  function itemOf(row) {
    if (!row || typeof row !== "object") return null;
    const id = String(row.vod_id == null ? "" : row.vod_id).trim();
    const title = cleanText(row.vod_name).slice(0, 200);
    if (!/^\d+$/.test(id) || !title) return null;
    const tags = tagsOf(row.vod_class);
    if (isBlockedRow(row, title, tags)) return null;
    let total = parseInt(row.vod_total, 10) || 0;
    if (!total) {
      const m = /(\d+)\s*[集期]/.exec(cleanText(row.vod_remarks));
      if (m) total = parseInt(m[1], 10) || 0;
    }
    const score = parseFloat(row.vod_score || row.vod_douban_score);
    const publishedAt = parseTime(row.vod_pubdate || row.vod_time || row.vod_addtime);
    const item = {
      id, title,
      type: total > 1 ? "series" : "movie",
      cover: coverRef(row),
      backdrop: coverRef(row),
      description: cleanText(row.vod_blurb || row.vod_content).slice(0, 3000) || undefined,
      tags: tags.slice(0, 12),
      episodeCount: total || undefined,
      publishedAt,
      updatedAt: parseTime(row.vod_time) || publishedAt,
      year: parseInt(row.vod_year, 10) || (publishedAt ? new Date(publishedAt).getFullYear() : undefined),
      badge: cleanText(row.vod_remarks).slice(0, 8) || undefined,
    };
    if (isFinite(score) && score > 0 && score <= 10) item.score = score;
    const cn = catName(row.type_id);
    if (cn && item.tags.indexOf(cn) < 0) item.tags = [cn].concat(item.tags).slice(0, 12);
    return item;
  }

  async function listPage(page, typeId, keyword, ctx) {
    const params = [["page", page]];
    if (keyword) params.push(["wd", keyword]);
    if (typeId) params.push(["type_id", typeId]);
    const rows = await apiGet("list", params, ctx);
    if (!Array.isArray(rows)) throw new hg.PluginError("UPSTREAM_CHANGED", "牛牛视频列表数据格式无效");
    const items = [];
    const seen = {};
    for (const row of rows) {
      const item = itemOf(row);
      if (item && !seen[item.id]) { seen[item.id] = 1; items.push(item); }
    }
    return { items, next: rows.length >= PAGE_SIZE ? String(page + 1) : null };
  }

  // ---------- 详情与线路 ----------
  const detailCache = new Map();
  async function detailData(id, ctx) {
    const hit = detailCache.get(id);
    if (hit && Date.now() - hit.t < 5 * 60 * 1000) return hit.v;
    const data = await apiGet("detail", [["vod_id", id]], ctx);
    if (!data || typeof data !== "object") {
      throw new hg.PluginError("UPSTREAM_CHANGED", "牛牛视频详情数据格式无效");
    }
    detailCache.set(id, { t: Date.now(), v: data });
    return data;
  }

  function allLines(data) {
    const lines = [];
    for (const source of Array.isArray(data.sources) ? data.sources : []) {
      if (!source || typeof source !== "object") continue;
      const playerId = cleanText(source.player_id);
      if (BLOCK_LINE[playerId]) continue;
      const episodes = (Array.isArray(source.episodes) ? source.episodes : [])
        .filter((e) => e && typeof e === "object" && typeof e.url === "string" && e.url.trim());
      if (!episodes.length) continue;
      const direct = /^https?:\/\//i.test(episodes[0].url.trim());
      lines.push({
        playerId,
        name: LINE_NAMES[playerId] || playerId || "线路",
        direct,
        supported: direct || !!PARSERS[playerId],
        episodes,
      });
    }
    return lines;
  }
  function playableLines(data) {
    const lines = allLines(data).filter((l) => l.supported);
    const direct = lines.filter((l) => l.direct);
    return direct.length ? direct : lines;
  }
  function chooseLine(lines) {
    let chosen = lines[0];
    for (const l of lines) if (l.episodes.length > chosen.episodes.length) chosen = l;
    return chosen;
  }

  async function detailOf(id, ctx) {
    const data = await detailData(id, ctx);
    const item = itemOf(data);
    if (!item) throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    const lines = playableLines(data);
    if (!lines.length) throw new hg.PluginError("CONTENT_LOCKED", "牛牛视频该视频暂无可播放线路");
    const chosen = chooseLine(lines);
    const episodes = chosen.episodes.map((e, i) => {
      const title = cleanText(e.name) || "第" + (i + 1) + "集";
      const m = /第\s*(\d+)\s*集/.exec(title);
      return {
        id: String(i + 1),
        index: m ? parseInt(m[1], 10) : i + 1,
        label: title.slice(0, 60),
        title: title.slice(0, 120),
        thumbnail: item.cover,
        airDate: item.publishedAt,
      };
    });
    const people = [];
    for (const name of cleanText(data.vod_actor).split(/[,\/，、]/)) {
      const n = name.trim();
      if (n && people.length < 12) people.push({ name: n.slice(0, 40), role: "演员" });
    }
    if (cleanText(data.vod_director)) {
      people.push({ name: cleanText(data.vod_director).slice(0, 40), role: "导演" });
    }
    return Object.assign({}, item, {
      episodeCount: episodes.length,
      entryEpisodeId: "1",
      people: people.length ? people : undefined,
      playlists: [{ id: "main", label: chosen.name, kind: "main", episodes }],
    });
  }

  function looksPlayable(url) {
    const t = String(url || "").trim().toLowerCase();
    return /^https?:\/\//.test(t) &&
      (t.indexOf(".m3u8") >= 0 || t.indexOf(".mp4") >= 0 || t.indexOf(".flv") >= 0);
  }
  function pickPlayUrl(node, depth) {
    const level = depth || 0;
    if (level > 6) return "";
    if (typeof node === "string") return looksPlayable(node) ? node.trim() : "";
    if (Array.isArray(node)) {
      for (const r of node) { const f = pickPlayUrl(r, level + 1); if (f) return f; }
      return "";
    }
    if (!node || typeof node !== "object") return "";
    if (node.streams && typeof node.streams === "object") {
      for (const k of ["main", "hevc", "preview"]) {
        const f = pickPlayUrl(node.streams[k], level + 1);
        if (f) return f;
      }
    }
    for (const k of ["url", "play_url", "playUrl"]) {
      const f = pickPlayUrl(node[k], level + 1);
      if (f) return f;
    }
    for (const k of Object.keys(node)) {
      const v = node[k];
      if (v && typeof v === "object") { const f = pickPlayUrl(v, level + 1); if (f) return f; }
    }
    return "";
  }
  function parseHeaderText(text) {
    const out = {};
    for (const raw of String(text || "").split(/\r?\n/)) {
      const cut = raw.indexOf(":");
      if (cut > 0) {
        const k = raw.slice(0, cut).trim();
        const v = raw.slice(cut + 1).trim();
        if (k && v) out[k] = v;
      }
    }
    return out;
  }

  async function requestText(method, url, body, headers, ctx) {
    let last = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await httpText(url, { method, body, headers, timeoutMs: 14000 }, ctx);
        const text = String(res.data || "").trim();
        if (text) return text;
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        last = e;
      }
    }
    if (last) throw last;
    return "";
  }

  async function parseTokenLine(playerId, token, ctx) {
    const def = PARSERS[playerId];
    if (!def) throw new hg.PluginError("CONTENT_LOCKED", "牛牛视频暂不支持该播放线路");
    const relative = def.path + token;
    const raw = (await requestText("GET", def.base + relative, undefined,
      { "User-Agent": "Mozilla/5.0" }, ctx)).trim();
    if (!raw) throw new hg.PluginError("UPSTREAM_ERROR", "牛牛视频解析线路返回空数据");
    let text = raw;
    if (raw[0] !== "{" && raw[0] !== "[") {
      text = decodeBody(relative, raw);
    }
    let payload;
    try { payload = JSON.parse(text); }
    catch (e) { throw new hg.PluginError("UPSTREAM_CHANGED", "牛牛视频解析线路返回内容无法解析"); }
    if (!payload || typeof payload !== "object" || cleanText(payload.code) !== "200") {
      throw new hg.PluginError("UPSTREAM_ERROR",
        "牛牛视频解析线路返回：" + (cleanText(payload && payload.msg) || "解析未完成"));
    }
    let address = cleanText(payload.url);
    let headers = parseHeaderText(payload.headers || payload.header || "");
    const needsSecond = payload.get !== undefined || payload.body ||
      payload.headers || payload.header;
    if (!looksPlayable(address) && needsSecond && /^https?:\/\//i.test(address)) {
      // 二跳：payload.url 是上游接口，请求后从 JSON 里挑播放地址
      // （无二跳字段时 url 本身就是播放地址，如 keymp4 的无扩展名 CDN）
      const hdrs = parseHeaderText(payload.headers || payload.header || "");
      const body = typeof payload.body === "string" ? payload.body : "";
      const useGet = cleanText(payload.get) === "1" || !body.trim();
      let second = "";
      try {
        const raw2 = await requestText(useGet ? "GET" : "POST", address,
          useGet ? undefined : body, hdrs, ctx);
        if (raw2 && (raw2[0] === "{" || raw2[0] === "[")) {
          second = pickPlayUrl(JSON.parse(raw2), 0);
        }
      } catch (e) { if (e && e.code === "CANCELLED") throw e; }
      if (!second) throw new hg.PluginError("UPSTREAM_ERROR", "牛牛视频解析线路未返回可播放地址");
      address = second;
      headers = {};
    }
    if (!/^https?:\/\//i.test(address)) {
      throw new hg.PluginError("UPSTREAM_ERROR", "牛牛视频解析线路未返回有效播放地址");
    }
    return { url: address, headers };
  }

  async function resolveOf(params, ctx) {
    const id = String(params.mediaId || "").trim();
    const index = parseInt(params.episodeId, 10) || 1;
    if (!/^\d+$/.test(id) || index < 1) {
      throw new hg.PluginError("INVALID_ARGUMENT", "牛牛视频播放参数无效，请刷新详情");
    }
    const data = await detailData(id, ctx);
    if (!itemOf(data)) throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    const lines = playableLines(data).filter((l) => l.episodes[index - 1]);
    if (!lines.length) throw new hg.PluginError("CONTENT_LOCKED", "牛牛视频该集暂无可播放线路");
    const servers = lines.map((l) => ({ id: l.playerId || l.name, label: l.name }));
    let ordered = lines;
    if (params.serverId) {
      const hit = lines.filter((l) => (l.playerId || l.name) === String(params.serverId));
      if (hit.length) ordered = hit.concat(lines.filter((l) => l !== hit[0]));
    } else {
      const chosen = chooseLine(lines);
      ordered = [chosen].concat(lines.filter((l) => l !== chosen));
    }
    // 直链线路逐个探活清单（原插件靠 variants 逐个试），
    // 选第一条能拉到 m3u8 的；全探不通仍返回第一条交宿主
    if (!params.serverId) {
      const directLines = ordered.filter((l) => l.direct);
      if (directLines.length > 1) {
        for (const line of directLines) {
          const u = line.episodes[index - 1].url.trim();
          if (u.toLowerCase().indexOf(".m3u8") < 0) continue;
          try {
            const res = await httpText(u, {
              headers: { "User-Agent": "Mozilla/5.0" }, timeoutMs: 6000,
            }, ctx);
            if (res.ok && String(res.data || "").indexOf("#EXTM3U") >= 0) {
              ordered = [line].concat(ordered.filter((l) => l !== line));
              break;
            }
          } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        }
      }
    }
    let lastError = null;
    for (const line of ordered) {
      const episode = line.episodes[index - 1];
      try {
        let url, headers = {};
        if (line.direct) {
          url = episode.url.trim();
        } else {
          const parsed = await parseTokenLine(line.playerId, episode.url.trim(), ctx);
          url = parsed.url;
          headers = parsed.headers;
        }
        if (!/^https?:\/\//i.test(url)) continue;
        const format = url.toLowerCase().indexOf(".m3u8") >= 0 ? "hls" : "progressive";
        const stream = {
          url, kind: "media", format, label: line.name,
          serverId: line.playerId || line.name,
        };
        if (Object.keys(headers).length) stream.headers = headers;
        return { streams: [stream], servers };
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        lastError = e;
        if (params.serverId) break; // 用户指定线路失败不偷偷换线
      }
    }
    throw lastError && lastError.code ? lastError
      : new hg.PluginError("CONTENT_LOCKED", "牛牛视频该集暂无可播放线路，请刷新详情");
  }

  return {
    home: {
      async getSections(params, ctx) {
        const movie = await listPage(1, "1", "", ctx);
        const sections = [{
          id: "1", title: "电影", layout: "row", imageAspect: "portrait",
          items: movie.items.slice(0, 20), more: true,
        }];
        try {
          const drama = await listPage(1, "5", "", ctx);
          if (drama.items.length) sections.push({
            id: "5", title: "短剧", layout: "row", imageAspect: "portrait",
            items: drama.items.slice(0, 20), more: true,
          });
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        const typeId = KEEP_TYPE[String(params.sectionId)] ? String(params.sectionId) : "1";
        return listPage(pageOf(params.cursor), typeId, "", ctx);
      },
    },

    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        const catId = String(params.categoryId || "1");
        if (!KEEP_TYPE[catId]) {
          throw new hg.PluginError("INVALID_ARGUMENT", "牛牛视频没有分类 " + catId);
        }
        return listPage(pageOf(params.cursor), catId, "", ctx);
      },
    },

    search: {
      async search(params, ctx) {
        const kw = cleanText(params.query);
        if (!kw || BLOCK.test(kw)) return { items: [], next: null };
        const page = await listPage(pageOf(params.cursor), "", kw, ctx);
        // 搜索列表行不带 type_id，逐个查详情核对分类，
        // 被排除分类（直播/热舞/午夜等）的结果在搜索阶段就滤掉
        const checked = await Promise.all(page.items.map(async (item) => {
          try {
            const data = await detailData(item.id, ctx);
            return itemOf(data) ? item : null;
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
            return item; // 详情暂时查不到时保留，详情页仍有拒绝兜底
          }
        }));
        return { items: checked.filter(Boolean), next: page.next };
      },
    },

    media: {
      async getDetail(params, ctx) {
        const id = String(params.id || "").trim();
        if (!/^\d+$/.test(id)) throw new hg.PluginError("INVALID_ARGUMENT", "牛牛视频 ID 无效");
        return detailOf(id, ctx);
      },
      async resolvePlayback(params, ctx) {
        return resolveOf(params, ctx);
      },
      async matchUrl() { return null; },
    },

    endpoints: {
      async list() {
        return [{ id: "nn.123xiangshang.com", label: "牛牛视频", url: BASE }];
      },
    },
  };
}
