// 瓜子视频 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 guazi.js（单文件直导入）。
// 由小果瓜子视频 v1.2.0 转写：RSA 加密会话参数 + AES-CBC 加密
// 请求/响应 + MD5 签名，纯 JS 实现（BigInt RSA / AES / MD5）。
// 设备身份与登录 token 落盘缓存；三 API 域名逐个尝试登录
// （原插件只用第一个可达域名，登录超时即失败，这里逐域名回退）。
// 分类电影/电视剧/综艺/动漫，搜索、详情多集、播放按清晰度
// servers 表达（默认 1080），CDN 地址过期时换域名重试。
// mature=false。敏感标题词列表/搜索过滤、详情拒绝兜底。
// 封面直链 ImageRef（带 UA）。

const BASE_DOMAINS = [
  "https://api.p76mu6jj.com",
  "https://api.anctjd.com",
  "https://sdapi.r4u3kw.com",
];
const CATEGORIES = [
  { id: "1", label: "电影" },
  { id: "2", label: "电视剧" },
  { id: "3", label: "综艺" },
  { id: "4", label: "动漫" },
];
const UA = "okhttp/3.12.0";
const PHONE_MODEL = "oneplus-oneplusa6000";
const SIGN_SALT = "*&zvdvdvddbfikkkumtmdwqppp?|4Y!s!2br";
const BLOCK = /偷拍|偷窥|学生|校园|萝莉|乱伦|迷奸|强奸|未成年|探花|母子|父女|兄妹|姐弟|幼女|童颜|下药|捡尸/;
const PUB_N = BigInt("0xd4339fbfcbcb0fb1691dd7f4504bae17db9f44530c455c51391e503ae4caabc673ecd09aa8491a23483cb9421c2f44e95a0fa4f04501ca318d8e019e929d079426c0a14c414847da94930aecdff31550cc63b2fe894ba39efe3b9c9722464e05660e1079e4469f5ec0f44906158ff4175ecc51e9ec11e44da42f9db20000f8c9");
const PUB_E = BigInt(65537);
const PRIV_N = BigInt("0x7ba84aad62e2d734268d34f5a336c4e1074578918dc6e6f195de86ac51b18a6c5f32c301e81a49869713a2e02acb0005a6988a7ad50105b5f062c614d7036beb8f175663e608c0b2e2b63cbdd9621676cc523d3ce8353a67efe85c1756537fdbd46d0337713dc142d14b070a653df08ff702235bec0a6de08f64794aa900f58d");
const PRIV_D = BigInt("0x247fb80b1574ff305570b881087bd200d9b497b1deb726d387f8f6a74635b135eba3800bc006824d47aa7418d688b4a8f653700c7172abccd7f74fa03716bb73912a71657d1669555ebf1585f073719a359d778d757153eed436c9a87fa1db5d731faf44c48625dd6dff99396c377dc00bd87480db94c020fb088a299e4a71d");
const RSA_BYTES = 128;

export const meta = {
  id: "guazi",
  name: "瓜子视频",
  version: "1.0.0",
  protocol: 1,
  description: "瓜子视频（瓜子TV）· 电影/电视剧/综艺/动漫 · 搜索 · 多集播放",
  kind: "source",
  mature: false,
  linkDomains: ["api.p76mu6jj.com", "api.anctjd.com", "sdapi.r4u3kw.com"],
  defaultHeaders: { "User-Agent": UA },
  timeouts: { read: 30, playback: 40 },
};

function modPow(base, exp, mod) {
  let result = BigInt(1);
  let b = base % mod;
  let e = exp;
  while (e > BigInt(0)) {
    if ((e & BigInt(1)) === BigInt(1)) result = (result * b) % mod;
    e = e >> BigInt(1);
    b = (b * b) % mod;
  }
  return result;
}
function bytesToBigInt(bytes) {
  let hex = "";
  for (let i = 0; i < bytes.length; i++) hex += (bytes[i] & 255).toString(16).padStart(2, "0");
  return BigInt("0x" + (hex || "0"));
}
function bigIntToBytes(value, length) {
  let hex = value.toString(16);
  if (hex.length > length * 2) throw new Error("RSA 数值溢出");
  hex = hex.padStart(length * 2, "0");
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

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
  function cleanText(v) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim(); }
  function parseTime(v) {
    const s = cleanText(v);
    if (!s) return undefined;
    const sec = parseInt(s, 10);
    if (/^\d{13}$/.test(s) && sec >= 946684800000 && sec <= 4102444800000) return sec;
    if (/^\d{10}$/.test(s) && sec >= 946684800 && sec <= 4102444800) return sec * 1000;
    const m = /(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(s);
    if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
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

  // ---------- RSA / AES / 签名 ----------
  function rsaEncrypt(text) {
    const msg = utf8Encode(text);
    const psLen = RSA_BYTES - 3 - msg.length;
    const block = new Uint8Array(RSA_BYTES);
    block[0] = 0; block[1] = 2;
    let filled = 0;
    while (filled < psLen) {
      const random = randBytes(psLen - filled + 8);
      for (let i = 0; i < random.length && filled < psLen; i++) {
        if (random[i] !== 0) { block[2 + filled] = random[i]; filled++; }
      }
    }
    block[2 + psLen] = 0;
    block.set(msg, 3 + psLen);
    const encrypted = modPow(bytesToBigInt(block), PUB_E, PUB_N);
    return b64Encode(bigIntToBytes(encrypted, RSA_BYTES)).replace(/=+$/, "");
  }
  function rsaDecryptToString(base64Text) {
    const raw = b64Decode(String(base64Text || "").trim());
    if (raw.length !== RSA_BYTES) throw new Error("RSA 密文长度异常");
    const block = bigIntToBytes(modPow(bytesToBigInt(raw), PRIV_D, PRIV_N), RSA_BYTES);
    if (block[0] !== 0 || block[1] !== 2) throw new Error("RSA 解密失败");
    let index = 2;
    while (index < block.length && block[index] !== 0) index++;
    if (index >= block.length) throw new Error("RSA 填充无效");
    return utf8Decode(block.subarray(index + 1));
  }
  function aesEncHex(text, key, iv) {
    return hexEncode(aesCbc(utf8Encode(key), utf8Encode(iv), pkcs7PadBytes(utf8Encode(text)), false));
  }
  function aesDecHex(hexText, key, iv) {
    const bytes = hexDecode(String(hexText || ""));
    const plain = pkcs7UnpadBytes(aesCbc(utf8Encode(key), utf8Encode(iv), bytes, true));
    if (!plain) throw new Error("AES 解密失败");
    return utf8Decode(plain);
  }
  function randomFromAlphabet(length, alphabet) {
    const out = [];
    while (out.length < length) {
      const bytes = randBytes(length - out.length + 8);
      for (let i = 0; i < bytes.length && out.length < length; i++) {
        if (bytes[i] >= 256 - (256 % alphabet.length)) continue;
        out.push(alphabet[bytes[i] % alphabet.length]);
      }
    }
    return out.join("");
  }
  function randomKey() { return randomFromAlphabet(16, "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"); }

  function decryptEnvelope(bodyText) {
    let json;
    try { json = JSON.parse(String(bodyText || "")); }
    catch (e) { throw new hg.PluginError("UPSTREAM_CHANGED", "瓜子接口返回内容无法解析"); }
    const dataField = json && json.data;
    let data = {};
    if (dataField && dataField.keys && dataField.response_key) {
      try {
        const keyInfo = JSON.parse(rsaDecryptToString(dataField.keys));
        const plain = aesDecHex(String(dataField.response_key || "").replace(/\\/g, ""), keyInfo.key, keyInfo.iv);
        data = plain ? JSON.parse(plain) : {};
      } catch (e) { data = {}; }
    }
    return { code: Number(json && json.code), msg: String((json && json.msg) || ""), data: data || {} };
  }

  async function requestToken(base, path, payload, token, ctx) {
    const key = randomKey();
    const iv = randomKey();
    const encryptedKeys = rsaEncrypt("{\"iv\":\"" + iv + "\",\"key\":\"" + key + "\"}");
    const requestKey = aesEncHex(payload, key, iv).toUpperCase();
    const time = String(Math.floor(Date.now() / 1000));
    const signText = "token_id=,token=" + (token || "") + ",phone_type=1,request_key=" + requestKey +
      ",app_id=1,time=" + time + ",keys=" + encryptedKeys + SIGN_SALT;
    const form = [
      ["token", token || ""], ["token_id", ""], ["phone_type", "1"], ["time", time],
      ["phone_model", PHONE_MODEL], ["keys", encryptedKeys], ["request_key", requestKey],
      ["signature", md5HexUpper(signText)], ["app_id", "1"], ["ad_version", "1"],
    ].map((p) => encodeURIComponent(p[0]) + "=" + encodeURIComponent(p[1])).join("&");
    const res = await httpText(base + path, {
      method: "POST",
      body: form,
      headers: {
        "User-Agent": UA,
        "Content-Type": "application/x-www-form-urlencoded",
        code: "GZ0007",
        PackageName: "com.kf66ad5d22.i7afec1e3f.e79b5f0c0720261215",
        Ver: "3.0.6.5",
        lang: "zh_cn",
        Referer: base + "/",
      },
      timeoutMs: 14000,
    }, ctx);
    if (res.status !== 200) {
      throw new hg.PluginError("UPSTREAM_ERROR", "瓜子接口 HTTP " + res.status);
    }
    return decryptEnvelope(res.data);
  }

  // ---------- 设备与会话（落盘） ----------
  let deviceMem = null;
  let sessionMem = null;
  async function deviceInfo() {
    if (deviceMem) return deviceMem;
    try {
      const saved = await hg.storage.get("device");
      if (saved && saved.old_key && saved.new_key) { deviceMem = saved; return saved; }
    } catch (e) { /* 忽略 */ }
    const info = {
      old_key: randomFromAlphabet(24, "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"),
      new_key: hexEncode(randBytes(20)).toUpperCase(),
    };
    deviceMem = info;
    try { await hg.storage.set("device", info); } catch (e) { /* 忽略 */ }
    return info;
  }
  async function saveSession(session) {
    sessionMem = session;
    try { await hg.storage.set("session", session, { ttlSec: 1800 }); } catch (e) { /* 忽略 */ }
  }
  async function clearSession() {
    sessionMem = null;
    try { await hg.storage.delete("session"); } catch (e) { /* 忽略 */ }
  }

  async function loginOnBase(base, ctx) {
    const device = await deviceInfo();
    try {
      const signedIn = await requestToken(base, "/App/Authentication/Device/signIn",
        JSON.stringify({ new_key: device.new_key, old_key: device.old_key }), "", ctx);
      if (signedIn.code === 200 && signedIn.data && signedIn.data.token) {
        return String(signedIn.data.token);
      }
    } catch (e) { if (e && e.code === "CANCELLED") throw e; }
    const registered = await requestToken(base, "/App/Authentication/Device/signUp",
      JSON.stringify({ new_key: device.new_key, phone_type: "1", code: "", old_key: device.old_key }), "", ctx);
    if (registered.code === 200 && registered.data && registered.data.token) {
      return String(registered.data.token);
    }
    throw new hg.PluginError("UPSTREAM_ERROR", "瓜子设备登录失败：" + (registered.msg || "未知错误"));
  }

  async function apiSession(ctx) {
    if (sessionMem && sessionMem.token && sessionMem.base) return sessionMem;
    try {
      const saved = await hg.storage.get("session");
      if (saved && saved.token && BASE_DOMAINS.indexOf(saved.base) >= 0) {
        sessionMem = saved;
        return saved;
      }
    } catch (e) { /* 忽略 */ }
    const current = hg.endpoint && hg.endpoint.current;
    const order = current && BASE_DOMAINS.indexOf(current.url) >= 0
      ? [current.url].concat(BASE_DOMAINS.filter((b) => b !== current.url))
      : BASE_DOMAINS.slice();
    let lastError = null;
    for (const base of order) {
      try {
        // 先探活域名（原插件 pickBase 逻辑），不通直接换下一个
        const check = await httpText(base + "/domain/check", {
          headers: { "User-Agent": UA }, timeoutMs: 7000,
        }, ctx);
        if (check.status !== 200) continue;
        const token = await loginOnBase(base, ctx);
        const session = { base, token };
        await saveSession(session);
        return session;
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        lastError = e;
      }
    }
    throw lastError && lastError.code ? lastError
      : new hg.PluginError("NETWORK", "瓜子接口域名均无法访问，请检查网络或稍后再试");
  }

  async function apiPost(path, payload, ctx, retried) {
    const session = await apiSession(ctx);
    let result;
    try {
      result = await requestToken(session.base, path, JSON.stringify(payload || {}), session.token, ctx);
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
      if (!retried) { await clearSession(); return apiPost(path, payload, ctx, true); }
      throw e;
    }
    if (result.code === 200) return result.data || {};
    const message = result.msg || "未知错误";
    if (!retried && (result.code === 401 || /登录|token|过期|失效/i.test(message))) {
      await clearSession();
      return apiPost(path, payload, ctx, true);
    }
    throw new hg.PluginError("UPSTREAM_ERROR", "瓜子接口错误（" + result.code + "）：" + message);
  }

  // ---------- 数据转换 ----------
  function normalizeTags(list, fallbackText) {
    const tags = [];
    const add = (v) => {
      const t = cleanText(v);
      if (t && tags.indexOf(t) < 0 && tags.length < 12) tags.push(t);
    };
    if (Array.isArray(list)) list.forEach(add);
    else if (fallbackText) String(fallbackText).split(/[,，/|\s]+/).forEach(add);
    return tags;
  }
  const CAT_BY_TID = { "1": "电影", "2": "电视剧", "3": "综艺", "4": "动漫" };
  function categoryLabel(item) {
    const tid = String(item.t_id != null && item.t_id !== "" ? item.t_id : (item.tid != null ? item.tid : "")).trim();
    if (CAT_BY_TID[tid]) return CAT_BY_TID[tid];
    const raw = item.tags || item.videoTag || item.vod_class || item.vod_category || "";
    const text = Array.isArray(raw) ? raw.join(",") : String(raw);
    for (const name of ["电影", "电视剧", "综艺", "动漫"]) {
      if (text.indexOf(name) >= 0) return name;
    }
    return "";
  }
  function coverRef(item) {
    let url = cleanText(item.vod_pic);
    if (!url) return undefined;
    if (url.indexOf("//") === 0) url = "https:" + url;
    if (!/^https?:\/\//i.test(url)) return undefined;
    return { url, headers: { "User-Agent": UA } };
  }
  function itemOf(item) {
    if (!item || item.vod_id === undefined || item.vod_id === null) return null;
    const id = String(item.vod_id).trim();
    const title = (cleanText(item.vod_name || item.vod_title) || ("瓜子视频 " + id)).slice(0, 200);
    if (!id || BLOCK.test(title)) return null;
    const tags = normalizeTags(item.tags, item.vod_class);
    if (tags.some((t) => BLOCK.test(t))) return null;
    const total = parseInt(item.d_total || item.vod_total, 10) || 0;
    const score = parseFloat(item.vod_scroe);
    const publishedAt = parseTime(item.vod_time || item.d_time || item.vod_addtime || item.update_time);
    const out = {
      id, title,
      type: total > 1 ? "series" : "movie",
      cover: coverRef(item),
      backdrop: coverRef(item),
      tags,
      episodeCount: total || undefined,
      publishedAt,
      updatedAt: publishedAt,
      year: parseInt(String(item.vod_year || "").slice(0, 4), 10) ||
        (publishedAt ? new Date(publishedAt).getFullYear() : undefined),
      badge: cleanText(item.new_continue).slice(0, 8) || undefined,
    };
    const cn = categoryLabel(item);
    if (cn && out.tags.indexOf(cn) < 0) out.tags = [cn].concat(out.tags).slice(0, 12);
    if (isFinite(score) && score > 0 && score <= 10) out.score = score;
    return out;
  }

  async function catalogList(tid, page, ctx) {
    const data = await apiPost("/App/IndexList/indexList", {
      tid, page: String(page), pageSize: 30, sort: "d_id",
    }, ctx);
    const list = Array.isArray(data.list) ? data.list : [];
    const items = [];
    const seen = {};
    for (const row of list) {
      const item = itemOf(row);
      if (item && !seen[item.id]) { seen[item.id] = 1; items.push(item); }
    }
    const total = parseInt(data.total, 10) || 0;
    return {
      items,
      next: total > page * 30 && list.length ? String(page + 1) : null,
      total: total || undefined,
    };
  }

  // ---------- 详情与播放 ----------
  function resolutionsOf(item) {
    const out = [];
    const zone = item && item.play;
    if (zone && typeof zone === "object") {
      for (const res of Object.keys(zone)) {
        const cell = zone[res];
        if (cell && String(cell.show_type) === "0" && cell.param) out.push(String(res));
      }
    }
    out.sort((a, b) => (parseInt(b, 10) || 0) - (parseInt(a, 10) || 0));
    return out;
  }
  function pickPlayParam(item, wantRes) {
    const prefer = wantRes || String(item.default_resolution || "1080");
    const resolutions = [prefer, "1080", "720", "480"];
    const zone = item.play;
    if (zone && typeof zone === "object") {
      for (const res of resolutions) {
        const cell = zone[res];
        if (cell && String(cell.show_type) === "0" && cell.param) {
          return { param: String(cell.param), resolution: String(res) };
        }
      }
      for (const res of Object.keys(zone)) {
        const cell = zone[res];
        if (cell && String(cell.show_type) === "0" && cell.param) {
          return { param: String(cell.param), resolution: String(res) };
        }
      }
    }
    const fallback = String(item.default_param || "").replace(/type=board/i, "type=play");
    return fallback ? { param: fallback, resolution: prefer } : null;
  }
  function parseQuery(text) {
    const out = {};
    for (const part of String(text || "").split("&")) {
      if (!part) continue;
      const i = part.indexOf("=");
      const k = i >= 0 ? part.slice(0, i) : part;
      const v = i >= 0 ? part.slice(i + 1) : "";
      try { out[decodeURIComponent(k)] = decodeURIComponent(v); } catch (e) { out[k] = v; }
    }
    return out;
  }

  const detailCache = new Map();
  async function detailRaw(id, ctx) {
    const hit = detailCache.get(id);
    if (hit && Date.now() - hit.t < 5 * 60 * 1000) return hit.v;
    const session = await apiSession(ctx);
    const info = await apiPost("/App/IndexPlay/playInfo", {
      token_id: "", vod_id: id,
      mobile_time: String(Math.floor(Date.now() / 1000)),
      token: session.token,
    }, ctx);
    const vod = info.vodInfo;
    if (!vod || typeof vod !== "object") {
      throw new hg.PluginError("NOT_FOUND", "瓜子未返回剧集详情");
    }
    const vurl = await apiPost("/App/Resource/Vurl/show",
      { vurl_cloud_id: "2", vod_d_id: id }, ctx);
    const rawList = (Array.isArray(vurl.list) ? vurl.list : [])
      .filter((it) => it && pickPlayParam(it));
    const out = { vod, rawList };
    detailCache.set(id, { t: Date.now(), v: out });
    return out;
  }

  async function detailOf(id, ctx) {
    const { vod, rawList } = await detailRaw(id, ctx);
    const item = itemOf(Object.assign({}, vod, { vod_id: id }));
    if (!item) throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    if (!rawList.length) throw new hg.PluginError("CONTENT_LOCKED", "瓜子暂无可用播放线路");
    const desc = cleanText(vod.vod_use_content).slice(0, 5000);
    if (desc && BLOCK.test(desc)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    }
    const tags = normalizeTags(vod.videoTag, "");
    for (const extra of [vod.vod_area, vod.vod_year ? String(vod.vod_year).slice(0, 4) : ""]) {
      const t = cleanText(extra);
      if (t && tags.indexOf(t) < 0 && tags.length < 12) tags.push(t);
    }
    const episodes = rawList.map((it, i) => ({
      id: String(i + 1),
      index: i + 1,
      label: (cleanText(it.title) || "第" + (i + 1) + "集").slice(0, 60),
      title: (cleanText(it.title) || "第" + (i + 1) + "集").slice(0, 120),
      thumbnail: item.cover,
      airDate: item.publishedAt,
    }));
    const people = [];
    for (const name of cleanText(vod.vod_actor).split(/[,\/，、]/)) {
      const n = name.trim();
      if (n && people.length < 12) people.push({ name: n.slice(0, 40), role: "演员" });
    }
    if (cleanText(vod.vod_director)) {
      people.push({ name: cleanText(vod.vod_director).slice(0, 40), role: "导演" });
    }
    return Object.assign({}, item, {
      description: desc || undefined,
      tags: tags.length ? tags : item.tags,
      episodeCount: Math.max(episodes.length, parseInt(vod.vod_total, 10) || 0) || episodes.length,
      entryEpisodeId: "1",
      people: people.length ? people : undefined,
      playlists: [{ id: "main", label: "正片", kind: "main", episodes }],
    });
  }

  function isFreshMediaUrl(address) {
    const m = /\/(\d{14})\//.exec(String(address || ""));
    if (!m) return true;
    const s = m[1];
    const issued = Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8),
      +s.slice(8, 10), +s.slice(10, 12), +s.slice(12, 14)) - 8 * 3600 * 1000;
    return issued > Date.now() - 120000;
  }

  async function resolveOf(params, ctx) {
    const id = String(params.mediaId || "").trim();
    const index = parseInt(params.episodeId, 10) || 1;
    if (!/^\d+$/.test(id) || index < 1) {
      throw new hg.PluginError("INVALID_ARGUMENT", "瓜子播放参数无效，请刷新详情");
    }
    const { vod, rawList } = await detailRaw(id, ctx);
    if (!itemOf(Object.assign({}, vod, { vod_id: id }))) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    }
    const epItem = rawList[index - 1];
    if (!epItem) throw new hg.PluginError("CONTENT_LOCKED", "瓜子分集已变化，请刷新详情");
    const wantRes = params.serverId ? String(params.serverId)
      : (params.maxHeight ? String(params.maxHeight) : "");
    const picked = pickPlayParam(epItem, wantRes);
    if (!picked) throw new hg.PluginError("CONTENT_LOCKED", "瓜子暂无可用播放线路");
    const q = parseQuery(picked.param);
    if (!q.vurl_id || !q.vod_d_id) {
      throw new hg.PluginError("CONTENT_LOCKED", "瓜子播放参数无效，请刷新详情后重试");
    }
    const payload = {
      domain_type: q.domain_type || "8",
      vod_id: q.vod_d_id || id,
      vurl_id: q.vurl_id,
      resolution: q.resolution || picked.resolution || "1080",
      type: q.type || "play",
    };
    const session = await apiSession(ctx);
    let data = await apiPost("/App/Resource/VurlDetail/showOne", payload, ctx);
    let address = cleanText(data.url);
    if (address.indexOf("//") === 0) address = "https:" + address;
    if (address && !isFreshMediaUrl(address)) {
      // CDN 地址已过期（节点时钟偏差），轮询其他域名重试
      const order = BASE_DOMAINS.filter((b) => b !== session.base);
      for (const base of order) {
        if (isFreshMediaUrl(address)) break;
        try {
          let token = session.token;
          let result = await requestToken(base, "/App/Resource/VurlDetail/showOne",
            JSON.stringify(payload), token, ctx);
          if (result.code !== 200 && (result.code === 401 || /登录|token|过期|失效/i.test(result.msg || ""))) {
            token = await loginOnBase(base, ctx);
            result = await requestToken(base, "/App/Resource/VurlDetail/showOne",
              JSON.stringify(payload), token, ctx);
          }
          if (result.code === 200 && result.data && result.data.url) {
            let candidate = cleanText(result.data.url);
            if (candidate.indexOf("//") === 0) candidate = "https:" + candidate;
            if (!address || isFreshMediaUrl(candidate)) {
              data = result.data;
              address = candidate;
              if (token && token !== session.token) await saveSession({ base, token });
            }
          }
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
      }
    }
    if (!/^https?:\/\//i.test(address)) {
      throw new hg.PluginError("CONTENT_LOCKED",
        "瓜子未返回可播放地址" + (data && data.state ? "（" + data.state + "）" : ""));
    }
    const resList = resolutionsOf(epItem);
    const format = address.toLowerCase().indexOf(".m3u8") >= 0 ? "hls" : "progressive";
    return {
      streams: [{
        url: address, kind: "media", format,
        label: (payload.resolution || "") + "P",
        height: parseInt(payload.resolution, 10) || undefined,
        serverId: String(payload.resolution || ""),
        // 播放 CDN 带 Referer/Origin 会 302/403，仅保留 UA
        headers: { "User-Agent": UA },
      }],
      servers: resList.length
        ? resList.map((r) => ({ id: r, label: r + "P" }))
        : [{ id: String(payload.resolution || "1080"), label: (payload.resolution || "1080") + "P" }],
    };
  }

  return {
    home: {
      async getSections(params, ctx) {
        const movie = await catalogList("1", 1, ctx);
        const sections = [{
          id: "1", title: "电影", layout: "row", imageAspect: "portrait",
          items: movie.items.slice(0, 20), more: true,
        }];
        try {
          const tv = await catalogList("2", 1, ctx);
          if (tv.items.length) sections.push({
            id: "2", title: "电视剧", layout: "row", imageAspect: "portrait",
            items: tv.items.slice(0, 20), more: true,
          });
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        const tid = CAT_BY_TID[String(params.sectionId)] ? String(params.sectionId) : "1";
        return catalogList(tid, pageOf(params.cursor), ctx);
      },
    },

    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        const tid = String(params.categoryId || "1");
        if (!CAT_BY_TID[tid]) throw new hg.PluginError("INVALID_ARGUMENT", "瓜子没有分类 " + tid);
        return catalogList(tid, pageOf(params.cursor), ctx);
      },
    },

    search: {
      async search(params, ctx) {
        const kw = cleanText(params.query);
        if (!kw || BLOCK.test(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        const data = await apiPost("/App/Index/findMoreVod",
          { keywords: kw, order_val: "1" }, ctx);
        const all = Array.isArray(data.list) ? data.list : [];
        const size = 30;
        const slice = all.slice((page - 1) * size, page * size);
        const items = [];
        const seen = {};
        for (const row of slice) {
          const item = itemOf(row);
          if (item && !seen[item.id]) { seen[item.id] = 1; items.push(item); }
        }
        return { items, next: page * size < all.length ? String(page + 1) : null, total: all.length || undefined };
      },
    },

    media: {
      async getDetail(params, ctx) {
        const id = String(params.id || "").trim();
        if (!/^\d+$/.test(id)) throw new hg.PluginError("INVALID_ARGUMENT", "瓜子剧集 ID 无效");
        return detailOf(id, ctx);
      },
      async resolvePlayback(params, ctx) {
        return resolveOf(params, ctx);
      },
      async matchUrl() { return null; },
    },

    endpoints: {
      async list(params, ctx) {
        let order = BASE_DOMAINS.slice();
        try {
          const saved = await hg.storage.get("session");
          if (saved && BASE_DOMAINS.indexOf(saved.base) >= 0) {
            order = [saved.base].concat(order.filter((b) => b !== saved.base));
          }
        } catch (e) { /* 忽略 */ }
        if (params && params.refresh) {
          const alive = [];
          for (const base of order) {
            try {
              const check = await httpText(base + "/domain/check", {
                headers: { "User-Agent": UA }, timeoutMs: 7000,
              }, ctx);
              if (check.status === 200) alive.push(base);
            } catch (e) { if (e && e.code === "CANCELLED") throw e; }
          }
          if (alive.length) order = alive.concat(order.filter((b) => alive.indexOf(b) < 0));
        }
        return order.map((url) => ({ id: url.slice(8), label: url.slice(8), url }));
      },
    },
  };
}
