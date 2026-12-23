// 笔盒 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 beabox.js（单文件直导入）。
// 本插件 mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果笔盒 v1.0.1 转写：接口 /api/vod/latest|search|detail/{id}
// 与 /api/configs，响应 data 为 AES-128-CBC 加密 hex（key 硬编码、
// IV=密文前 16 字节），纯 JS 解密。线路 bh4066.top 优先，全挂去
// 发布页 beabox.cc / beabox.live 解 __ENC_DOMAINS 抓新线路
// （bh*.top），成功线路落盘。分类为 configs home_tags 动态标签
// +最新，敏感标签（乱伦/萝莉/偷拍/偷窥/人兽/迷奸/强奸/少女/
// 探花/性虐调教等）剔除，列表/搜索按标题与标签过滤、详情拒绝。
// 封面 *.sfsssi.com 的 .txt 是前 4096 字节 XOR 0x12 的加密图
// （解密后是 data:image base64 文本），用 ImageRef plugin
// transform 声明、宿主回调 transformResource 纯计算解密出图。

const BASE = "https://bh4066.top";
const PUBLISH = ["https://beabox.cc", "https://beabox.live"];
const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
const CIPHER_KEY_HEX = "f6322fa1c064370ea40c8cdc20649f8e";
const PAGE_SIZE = 20;
const BLOCK = /乱伦|萝莉|偷拍|偷窥|人兽|兽交|迷奸|强奸|少女|探花|学生|校园|未成年|性虐|调教|母子|父女|兄妹|姐弟|幼女|童颜|下药|迷药|捡尸|针孔/;

export const meta = {
  id: "beabox",
  name: "笔盒",
  version: "1.0.0",
  protocol: 1,
  description: "笔盒 · 最新+标签分类 · 搜索 · 发布页自动换线",
  kind: "source",
  mature: true,
  linkDomains: ["beabox.cc", "beabox.live", "bh4066.top"],
  defaultHeaders: { "User-Agent": UA, Referer: BASE + "/" },
  timeouts: { read: 25, playback: 30 },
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
  const cipherKey = hexDecode(CIPHER_KEY_HEX);
  function pageOf(cursor) { const p = parseInt(cursor, 10); return isFinite(p) && p > 0 ? p : 1; }
  function cleanText(v) {
    return String(v == null ? "" : v)
      .replace(/<\/?em\b[^>]*>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  function isRecord(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }

  async function httpText(url, opts, ctx) {
    return hg.http.fetch({
      url,
      method: (opts && opts.method) || "GET",
      headers: (opts && opts.headers) || {},
      body: opts && opts.body,
      responseType: "text",
      timeoutMs: Math.max(3000, Math.min(12000, (opts && opts.timeoutMs) || 10000)),
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
  }

  // ---------- 线路 ----------
  let poolMem = null; // {sites, ts}
  function validSite(u) {
    return typeof u === "string" && /^https:\/\/bh[a-z0-9-]*\.top$/.test(u);
  }
  async function readSites() {
    let sites = [BASE];
    try {
      const saved = await hg.storage.get("sites");
      if (Array.isArray(saved)) {
        const clean = saved.filter(validSite);
        if (clean.length) sites = clean;
      }
    } catch (e) { /* 用内置 */ }
    const current = hg.endpoint && hg.endpoint.current;
    if (current && validSite(current.url) && sites.indexOf(current.url) >= 0) {
      sites = [current.url].concat(sites.filter((s) => s !== current.url));
    }
    return sites;
  }
  async function writeSites(sites) {
    try { await hg.storage.set("sites", sites.filter(validSite).slice(0, 8)); } catch (e) { /* 忽略 */ }
  }

  function parsePublish(body) {
    const enc = /__ENC_DOMAINS\s*=\s*["']([A-Za-z0-9+/=_-]+)["']/.exec(body);
    const key = /__KEY\s*=\s*["']([^"']+)["']/.exec(body);
    if (!enc || !key || !key[1] || key[1].length > 64) return [];
    const raw = b64Decode(enc[1]);
    const secret = utf8Encode(key[1]);
    const plain = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) plain[i] = raw[i] ^ secret[i % secret.length];
    let hosts;
    try { hosts = JSON.parse(utf8Decode(plain)); } catch (e) { return []; }
    if (!Array.isArray(hosts)) return [];
    const sites = [];
    for (const h of hosts) {
      const site = "https://" + String(h).trim().toLowerCase();
      if (validSite(site) && sites.indexOf(site) < 0) sites.push(site);
    }
    return sites;
  }

  async function discoverSites(ctx, force) {
    if (!force && poolMem && Date.now() - poolMem.ts < 30 * 60 * 1000) return poolMem.sites;
    for (const seed of PUBLISH) {
      try {
        const res = await httpText(seed + "/", {
          headers: { "User-Agent": UA, "Accept-Language": "zh-CN,zh;q=0.9", Referer: seed + "/" },
          timeoutMs: 9000,
        }, ctx);
        if (!res.ok) continue;
        const sites = parsePublish(String(res.data || ""));
        if (sites.length) {
          poolMem = { sites, ts: Date.now() };
          await writeSites(sites.concat((await readSites()).filter((s) => sites.indexOf(s) < 0)));
          return sites;
        }
      } catch (e) { if (e && e.code === "CANCELLED") throw e; }
    }
    poolMem = { sites: [], ts: Date.now() - 29 * 60 * 1000 }; // 失败 1 分钟后可重试
    return [];
  }

  // ---------- 接口 ----------
  function decodeData(encoded) {
    const raw = hexDecode(encoded);
    if (raw.length < 32 || (raw.length - 16) % 16 !== 0) {
      throw new hg.PluginError("UPSTREAM_CHANGED", "笔盒接口数据解码失败");
    }
    const plain = pkcs7UnpadBytes(aesCbc(cipherKey, raw.subarray(0, 16), raw.subarray(16), true));
    if (!plain) throw new hg.PluginError("UPSTREAM_CHANGED", "笔盒接口数据解码失败");
    try { return JSON.parse(utf8Decode(plain)); }
    catch (e) { throw new hg.PluginError("UPSTREAM_CHANGED", "笔盒接口数据解码失败"); }
  }

  function envelopeValue(body) {
    let value;
    try { value = JSON.parse(body); } catch (e) { return null; }
    if (!isRecord(value) || value.code === undefined || value.code === null) return null;
    if (Number(value.code) !== 200) {
      throw new hg.PluginError("UPSTREAM_ERROR",
        "笔盒请求未完成：" + (cleanText(value.msg).slice(0, 80) || "请稍后重试"));
    }
    const data = value.data;
    if (typeof data === "string" && data.length >= 64 && data.length % 2 === 0 &&
        /^[0-9a-fA-F]+$/.test(data)) {
      return decodeData(data);
    }
    return data === undefined ? null : data;
  }

  async function boxCall(route, query, payload, ctx) {
    let path = "/api" + route;
    if (query && Object.keys(query).length) {
      path += "?" + Object.keys(query).sort()
        .map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(String(query[k])).replace(/%20/g, "+"))
        .join("&");
    }
    const tried = {};
    let lastError = null;
    async function attempt(sites) {
      for (const site of sites) {
        if (tried[site]) continue;
        tried[site] = 1;
        try {
          const headers = { "User-Agent": UA, "Accept-Language": "zh-CN,zh;q=0.9", Referer: site + "/home" };
          const opts = { headers, timeoutMs: 11000 };
          if (payload !== null && payload !== undefined) {
            opts.method = "POST";
            opts.body = JSON.stringify(payload);
            headers["Content-Type"] = "application/json";
            headers.Accept = "application/json";
          }
          const res = await httpText(site + path, opts, ctx);
          const value = envelopeValue(String(res.data || ""));
          if (value === null) {
            lastError = new hg.PluginError("UPSTREAM_ERROR",
              "笔盒线路 " + site.slice(8) + " 不可用（HTTP " + res.status + "）");
            continue;
          }
          return { value, site };
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          lastError = e;
        }
      }
      return null;
    }
    let found = await attempt(await readSites());
    if (!found) found = await attempt(await discoverSites(ctx, false));
    if (!found) {
      throw lastError && lastError.code ? lastError
        : new hg.PluginError("NETWORK", "笔盒线路暂不可用，请稍后重试");
    }
    const sites = await readSites();
    if (sites[0] !== found.site) {
      await writeSites([found.site].concat(sites.filter((s) => s !== found.site)));
    }
    return found;
  }

  // ---------- 数据转换 ----------
  function tagsOf(row) {
    const raw = row && row.vodClass;
    const parts = typeof raw === "string" ? raw.split(/[,\/，、]/) : [];
    const tags = [];
    for (const p of parts) {
      const t = cleanText(p);
      if (t && t.length <= 48 && tags.indexOf(t) < 0) tags.push(t);
      if (tags.length >= 16) break;
    }
    return tags;
  }
  function isBlockedRow(row, title, tags) {
    return BLOCK.test(title) || tags.some((t) => BLOCK.test(t));
  }
  function coverRef(row, site) {
    let url = row && typeof row.vodPic === "string" ? row.vodPic.trim() : "";
    if (!url) return undefined;
    if (url.indexOf("//") === 0) url = "https:" + url;
    else if (url.charAt(0) === "/") url = site + url;
    if (!/^https?:\/\//i.test(url)) return undefined;
    const ref = { url, headers: { "User-Agent": UA, Referer: site + "/" } };
    // sfsssi .txt 加密图走 plugin transform；明文图直链
    if (/\.sfsssi\.com\//i.test(url) || /\.txt(\?|$)/i.test(url)) {
      ref.transform = { type: "plugin", name: "beabox-cover" };
    }
    return ref;
  }
  function itemOf(row, site) {
    if (!isRecord(row)) return null;
    const id = String(row.vodId == null ? "" : row.vodId).trim();
    const title = cleanText(row.vodName).slice(0, 200);
    if (!/^[A-Za-z0-9]{1,64}$/.test(id) || !title) return null;
    const tags = tagsOf(row);
    if (isBlockedRow(row, title, tags)) return null;
    const sec = parseInt(row.vodTime, 10);
    const publishedAt = sec >= 946684800 && sec <= 4102444800 ? sec * 1000 : undefined;
    const heat = parseInt(row.heatValue, 10);
    const item = {
      id, title, type: "movie",
      cover: coverRef(row, site),
      backdrop: coverRef(row, site),
      tags: tags.slice(0, 12),
      publishedAt,
      updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      entryEpisodeId: undefined,
    };
    if (heat > 0) item.stats = { hot: heat };
    return item;
  }

  async function listPage(route, values, page, ctx) {
    const { value, site } = await boxCall(route, values, null, ctx);
    if (!isRecord(value)) throw new hg.PluginError("UPSTREAM_CHANGED", "笔盒目录格式无效");
    const rows = Array.isArray(value.data) ? value.data : [];
    const items = [];
    const seen = {};
    for (const row of rows) {
      const item = itemOf(row, site);
      if (item && !seen[item.id]) { seen[item.id] = 1; items.push(item); }
    }
    const totalPages = parseInt(value.totalPages, 10);
    const hasMore = isFinite(totalPages) && totalPages > 0 ? page < totalPages : rows.length >= PAGE_SIZE;
    return { items, next: hasMore && rows.length ? String(page + 1) : null };
  }

  let catsCache = null;
  async function loadCategories(ctx) {
    if (catsCache && Date.now() - catsCache.t < 30 * 60 * 1000) return catsCache.v;
    const { value } = await boxCall("/configs", { platformType: "h5" }, null, ctx);
    if (!isRecord(value)) throw new hg.PluginError("UPSTREAM_CHANGED", "笔盒分类数据格式无效");
    const cats = [{ id: "latest", label: "最新" }];
    const seen = {};
    for (let name of String(value.home_tags || "").split(",")) {
      name = name.trim();
      if (!name || name.length > 24 || seen[name] || BLOCK.test(name)) continue;
      seen[name] = 1;
      cats.push({ id: "tag:" + name, label: name });
      if (cats.length >= 65) break;
    }
    catsCache = { t: Date.now(), v: cats };
    return cats;
  }

  // ---------- 详情与播放 ----------
  function playGroups(row) {
    const value = row.vodPlaySource || row.vodPlay;
    const groups = [];
    const entriesOf = (v) => (Array.isArray(v) ? v.filter(isRecord) : []);
    if (isRecord(value)) {
      for (const name of Object.keys(value).sort()) {
        const entries = entriesOf(value[name]);
        if (entries.length) groups.push({ name, entries });
      }
    } else if (Array.isArray(value)) {
      const entries = entriesOf(value);
      if (entries.length) groups.push({ name: "", entries });
    } else if (typeof value === "string" && value.trim()) {
      groups.push({ name: "", entries: [{ url: value.trim() }] });
    }
    return groups.filter((g) => g.entries.some((e) => entryUrl(e)));
  }
  function entryUrl(e) {
    return String((e && (e.url || e.playUrl)) || "").trim();
  }
  function flag(v) { return v === true || v === 1 || v === "1" || String(v).toLowerCase() === "true"; }

  async function detailRow(id, ctx) {
    const { value, site } = await boxCall("/vod/detail/" + encodeURIComponent(id), null, null, ctx);
    if (!isRecord(value) || String(value.vodId == null ? "" : value.vodId).trim() !== id) {
      throw new hg.PluginError("NOT_FOUND", "笔盒没有这个视频");
    }
    return { row: value, site };
  }

  async function detailOf(id, ctx) {
    const { row, site } = await detailRow(id, ctx);
    const item = itemOf(row, site);
    if (!item) throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    const groups = playGroups(row);
    if (!groups.length) throw new hg.PluginError("CONTENT_LOCKED", "笔盒该视频暂无可播放线路");
    const playlists = groups.map((g) => ({
      id: g.name || "main",
      label: g.name || "正片",
      kind: "main",
      episodes: g.entries
        .map((e, i) => ({ e, i }))
        .filter((x) => entryUrl(x.e))
        .map((x, n) => ({
          id: encodeURIComponent(g.name) + ":" + x.i,
          index: n + 1,
          label: cleanText(x.e.flag).slice(0, 60) || "第" + (n + 1) + "集",
          title: cleanText(x.e.flag).slice(0, 120) || "第" + (n + 1) + "集",
          thumbnail: item.cover,
          airDate: item.publishedAt,
        })),
    })).filter((p) => p.episodes.length);
    const first = playlists[0];
    return Object.assign({}, item, {
      description: cleanText(row.vodContent || row.vodBlurb || "").slice(0, 3000) || undefined,
      episodeCount: first ? first.episodes.length : undefined,
      entryEpisodeId: first && first.episodes[0] ? first.episodes[0].id : undefined,
      playlists,
    });
  }

  async function resolveOf(params, ctx) {
    const id = String(params.mediaId || "").trim();
    if (!/^[A-Za-z0-9]{1,64}$/.test(id)) {
      throw new hg.PluginError("INVALID_ARGUMENT", "笔盒播放参数无效，请刷新详情");
    }
    const { row, site } = await detailRow(id, ctx);
    const item = itemOf(row, site);
    if (!item) throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    const groups = playGroups(row);
    if (!groups.length) throw new hg.PluginError("CONTENT_LOCKED", "笔盒该视频暂无可播放线路");
    // episodeId = encodeURIComponent(group) + ":" + index；playlistId 亦可指定组
    let groupName = params.playlistId ? String(params.playlistId) : "";
    let index = 0;
    const ep = String(params.episodeId || "");
    const cut = ep.lastIndexOf(":");
    if (cut >= 0) {
      try { groupName = decodeURIComponent(ep.slice(0, cut)); } catch (e) { groupName = ep.slice(0, cut); }
      index = parseInt(ep.slice(cut + 1), 10) || 0;
    }
    let group = groups.filter((g) => g.name === groupName)[0];
    if (!group) {
      // 默认组：可播条目最多，beabox-app 优先（沿用原插件 bestGroup）
      group = groups.slice().sort((a, b) => {
        const sa = a.entries.filter((e) => entryUrl(e)).length;
        const sb = b.entries.filter((e) => entryUrl(e)).length;
        if (sb !== sa) return sb - sa;
        return (b.name === "beabox-app" ? 1 : 0) - (a.name === "beabox-app" ? 1 : 0);
      })[0];
      if (!ep) index = 0;
    }
    const entry = group.entries[index] || group.entries.filter((e) => entryUrl(e))[0];
    if (!entry) throw new hg.PluginError("CONTENT_LOCKED", "笔盒分集已变化，请刷新详情");
    let address = entryUrl(entry);
    if (flag(entry.needParse) || flag(row.playNeedParse)) {
      const parsed = (await boxCall("/vod/parse-url", null, {
        playUrl: String(entry.playUrl || "").trim(),
        playerFrom: String(entry.from || "").trim(),
      }, ctx)).value;
      address = isRecord(parsed) ? String(parsed.url || "").trim() : "";
    }
    // 站方地址带 #preview$s3://... 后缀，播放清单在 # 前
    address = address.split("#")[0];
    if (!/^https?:\/\//i.test(address)) {
      throw new hg.PluginError("CONTENT_LOCKED", "笔盒未返回有效播放地址，请刷新详情后重试");
    }
    const format = /\.m3u8(\?|$)/i.test(address) ? "hls" : "progressive";
    return {
      streams: [{
        url: address, kind: "media", format,
        label: group.name || "正片",
        serverId: group.name || "main",
        headers: { "User-Agent": UA, Referer: site + "/" },
      }],
      servers: groups.map((g) => ({ id: g.name || "main", label: g.name || "正片" })),
    };
  }

  return {
    home: {
      async getSections(params, ctx) {
        const latest = await listPage("/vod/latest", { page: "1", limit: String(PAGE_SIZE) }, 1, ctx);
        return {
          items: [{
            id: "latest", title: "最新", layout: "row", imageAspect: "landscape",
            items: latest.items.slice(0, 20), more: true,
          }],
          next: null,
        };
      },
      async listSection(params, ctx) {
        const page = pageOf(params.cursor);
        return listPage("/vod/latest", { page: String(page), limit: String(PAGE_SIZE) }, page, ctx);
      },
    },

    catalog: {
      async getCategories(params, ctx) {
        return loadCategories(ctx);
      },
      async list(params, ctx) {
        const catId = String(params.categoryId || "latest");
        const page = pageOf(params.cursor);
        if (catId === "latest" || catId === "") {
          return listPage("/vod/latest", { page: String(page), limit: String(PAGE_SIZE) }, page, ctx);
        }
        if (catId.indexOf("tag:") === 0) {
          const tag = catId.slice(4).trim();
          if (!tag || BLOCK.test(tag)) {
            throw new hg.PluginError("CONTENT_LOCKED", "该分类不在本插件提供范围内");
          }
          return listPage("/vod/search",
            { keyword: tag, page: String(page), limit: String(PAGE_SIZE), sort: "latest" }, page, ctx);
        }
        throw new hg.PluginError("INVALID_ARGUMENT", "笔盒没有分类 " + catId);
      },
    },

    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw || BLOCK.test(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        return listPage("/vod/search",
          { keyword: kw, page: String(page), limit: String(PAGE_SIZE), sort: "latest" }, page, ctx);
      },
    },

    media: {
      async getDetail(params, ctx) {
        const id = String(params.id || "").trim();
        if (!/^[A-Za-z0-9]{1,64}$/.test(id)) {
          throw new hg.PluginError("INVALID_ARGUMENT", "笔盒视频 ID 无效");
        }
        return detailOf(id, ctx);
      },
      async resolvePlayback(params, ctx) {
        return resolveOf(params, ctx);
      },
      async matchUrl(params) {
        const m = /\/vods\/([A-Za-z0-9]{1,64})/.exec(String(params.url || ""));
        return m ? { mediaId: m[1] } : null;
      },
    },

    endpoints: {
      async list(params, ctx) {
        let sites = await readSites();
        if (params && params.refresh) {
          try {
            const found = await discoverSites(ctx, true);
            if (found.length) sites = await readSites();
          } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        }
        return sites.map((url) => ({ id: url.slice(8), label: url.slice(8), url }));
      },
    },

    // 封面解密：前 4096 字节 XOR 0x12 后是 data:image/...;base64 文本
    async transformResource(params) {
      const data = params && params.data;
      if (!data || typeof data.length !== "number" || data.length < 2) {
        return { data, contentType: params && params.contentType };
      }
      const isPlain = (b) =>
        (b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x89 && b[1] === 0x50) ||
        (b[0] === 0x47 && b[1] === 0x49) ||
        (b.length > 12 && b[8] === 0x57 && b[9] === 0x45) ||
        (b.length > 12 && b[4] === 0x66 && b[5] === 0x74);
      if (isPlain(data)) return { data, contentType: params.contentType };
      const plain = new Uint8Array(data.length);
      const n = Math.min(4096, data.length);
      for (let i = 0; i < data.length; i++) plain[i] = i < n ? data[i] ^ 0x12 : data[i];
      if (isPlain(plain)) {
        let ct = "image/jpeg";
        if (plain[0] === 0x89) ct = "image/png";
        else if (plain[0] === 0x47) ct = "image/gif";
        else if (plain.length > 12 && plain[8] === 0x57) ct = "image/webp";
        else if (plain.length > 12 && plain[4] === 0x66) ct = "image/avif";
        return { data: plain, contentType: ct };
      }
      const text = utf8Decode(plain).trim();
      const m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/.exec(text);
      if (m) return { data: b64Decode(m[2]), contentType: m[1] };
      return { data: plain, contentType: params.contentType };
    },
  };
}
