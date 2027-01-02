// 主播视频 — 小果影视站源模块（模块 API 1）
// 由 TVBox Python 写源（主播视频 FongMi 爬虫 v1.1.0）转写。
// 接口：TIP 发布页域名组 /zbtip.txt 发现 API 域名池，POST
// {base}fast-endecode/main/request，body 为 AES-128-ECB 加密的
// {method,uri,params/body}（密钥 API_KEYS[time%10]，响应同封套）。
// 鉴权：app/jwt-token 取 jwt + user/register/free 游客注册取 accessToken。
// 封面：picBaseUrl + vodPic，newH5ImageSecret=1 时图片首字节为 XOR 密钥、
// 其余字节逐字节异或（实测 2026-12-21），coverAddress 预抓解密转 data URI。
// 播放：详情 vodFullPlayUrl[0].addr 拼 config 的 h5_play_line 线路域名
// （国线优先），m3u8 分片/密钥在线路同根域子域名下。
// 模块函数同步返回，无 fetch/URL/Buffer。

const SOURCE_NAME = "主播视频";
const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 " +
  "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const SITE = "https://xx9.com";
const TIP_HOSTS = [
  "k5p0vw2fgfvc.xyz", "p9nwmo3jdquv.xyz", "93l9cunfmoc1.xyz",
  "y9ao7140l9ui.xyz", "ak8ib5fyxtww.xyz", "agnuprlu6fhz.xyz",
  "5idytkrilig6.xyz", "6rl8a5qg0y7m.xyz", "mr5qvcc0k438.xyz",
  "1cjvr80fr3f7.xyz",
];
const SITE_HOSTS = ["eiqzho18ahbp.xyz", "6nkc.xyz"];
const API_FALLBACK = "https://api.my1ffbvkv8mjf6q9.top/";
const API_KEYS = [
  "6eIZ4cxM5pqzUXcF", "84UZNK33cSVylz6Y", "jeSWRcTwHyAKwJDB",
  "i1hvJx9vuRt5zEBS", "1Yy1KOa75R7cnmkg", "4MVTQQAJlMpUIAiL",
  "T0RVp7KIPamrtQ33", "8HbPxhX6fjhhhwok", "ugvseZc5Kkj8ecmV",
  "G7i3OPcfNhBnAYpc",
];
const CONFIG_KEYS =
  "picBaseUrl,newPicBaseUrl,newH5ImageSecret,playLines,chatDomain,heartBeatTime," +
  "registerVerify,goldProductTipTitle,goldProductTip,withdrawalGameNeedSms,uploadUrl," +
  "pc_play_line,h5_play_line,mp4Domain,maxVideoSize,maxImgSize,userUploadRule," +
  "reportReason,collectionTip,collection,invitation_reward_message,play_ads_show_times," +
  "chatUploadUrl,chatUrlPrefix,user_level_logo,actpoint_groups,actpoint_intro," +
  "uploadLogBaseUrl,officialUrl";
const PAGE_SIZE = 30;

// 分类（原写源 CLASSES 41 个，排除偷拍/强奸迷奸/街拍类 7 个后 34 个 + 最新）
// 排除：7国产街拍街顶 12国产偷拍自拍 8国产强奸迷奸 14日韩强奸迷奸
//       17日韩偷拍街拍 33欧美偷拍街拍 50欧美强奸野战
// 另：3国产JK萝莉不在原分类表内，列表/搜索里出现时一并过滤
const EXCLUDE_GROUPS = { 3: 1, 7: 1, 8: 1, 12: 1, 14: 1, 17: 1, 33: 1, 50: 1 };
const CATEGORIES = [
  { id: "latest", name: "最新", gid: "" },
  { id: "41", name: "绿帽偷情", gid: 41 },
  { id: "2", name: "国产原创大厂", gid: 2 },
  { id: "9", name: "国产OL丝袜", gid: 9 },
  { id: "5", name: "国产网红主播", gid: 5 },
  { id: "10", name: "国产乱伦人妻", gid: 10 },
  { id: "4", name: "国产sm女王", gid: 4 },
  { id: "6", name: "国产女同男同", gid: 6 },
  { id: "11", name: "国产其他分类", gid: 11 },
  { id: "40", name: "日韩女优大厂", gid: 40 },
  { id: "16", name: "日韩群交喷射", gid: 16 },
  { id: "13", name: "日韩OL人妻", gid: 13 },
  { id: "22", name: "日韩肛交sm", gid: 22 },
  { id: "20", name: "日韩网红主播", gid: 20 },
  { id: "19", name: "日韩同性乐园", gid: 19 },
  { id: "18", name: "日韩其他分类", gid: 18 },
  { id: "23", name: "日韩无码经典", gid: 23 },
  { id: "24", name: "日韩中文字幕", gid: 24 },
  { id: "29", name: "欧美大厂剧情", gid: 29 },
  { id: "42", name: "欧美素人网红", gid: 42 },
  { id: "28", name: "欧美sm虐待", gid: 28 },
  { id: "30", name: "欧美巨乳熟女", gid: 30 },
  { id: "43", name: "欧美肛交口交", gid: 43 },
  { id: "27", name: "欧美群交混战", gid: 27 },
  { id: "44", name: "欧美绿帽偷情", gid: 44 },
  { id: "32", name: "欧美同性乐园", gid: 32 },
  { id: "45", name: "欧美黑屌爆操", gid: 45 },
  { id: "37", name: "动漫3D", gid: 37 },
  { id: "35", name: "动漫无码", gid: 35 },
  { id: "34", name: "动漫有码", gid: 34 },
  { id: "36", name: "动漫字幕", gid: 36 },
  { id: "25", name: "经典三级片", gid: 25 },
  { id: "38", name: "天堂东南亚", gid: 38 },
  { id: "39", name: "印巴裔阿拉伯斯拉夫", gid: 39 },
  { id: "52", name: "ai短剧", gid: 52 },
];

function validCategory(category) {
  if (category == null || category === "" || category === "all") return true;
  return CATEGORIES.some((c) => c.id === String(category));
}
function categoryOf(category) {
  const id = !category || category === "all" ? "latest" : String(category);
  return CATEGORIES.filter((c) => c.id === id)[0] || CATEGORIES[0];
}
function truncate(text, limit) {
  const s = String(text == null ? "" : text).replace(/\s+/g, " ").trim();
  const chars = Array.from(s);
  return chars.length <= limit ? s : chars.slice(0, limit).join("") + "…";
}
function fmtDur(sec) {
  sec = parseInt(sec, 10) || 0;
  if (sec <= 0) return "";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n) => (n < 10 ? "0" + n : "" + n);
  return h ? h + ":" + pad(m) + ":" + pad(s) : pad(m) + ":" + pad(s);
}
function fmtViews(n) {
  n = parseInt(n, 10) || 0;
  if (n >= 10000) return (Math.round(n / 100) / 100) + "万次播放";
  return n ? n + "次播放" : "";
}

// ---------- 编码工具（纯 JS，不依赖宿主） ----------

function utf8Encode(str) {
  const out = [];
  const s = String(str);
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
      const c2 = s.charCodeAt(++i);
      c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
      out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f),
        0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    } else {
      out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
  }
  return out;
}
function utf8Decode(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i];
    let c, n;
    if (b < 0x80) { c = b; n = 1; }
    else if ((b & 0xe0) === 0xc0) { c = b & 0x1f; n = 2; }
    else if ((b & 0xf0) === 0xe0) { c = b & 0x0f; n = 3; }
    else { c = b & 0x07; n = 4; }
    for (let j = 1; j < n; j++) c = (c << 6) | (bytes[i + j] & 0x3f);
    i += n;
    if (c > 0xffff) {
      c -= 0x10000;
      out += String.fromCharCode(0xd800 + (c >> 10), 0xdc00 + (c & 0x3ff));
    } else out += String.fromCharCode(c);
  }
  return out;
}
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function b64Encode(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
    out += B64[a >> 2] + B64[((a & 3) << 4) | ((b || 0) >> 4)] +
      (b == null ? "=" : B64[((b & 15) << 2) | ((c || 0) >> 6)]) +
      (c == null ? "=" : B64[c & 63]);
  }
  return out;
}
function b64Decode(str) {
  const clean = String(str).replace(/[^A-Za-z0-9+/=]/g, "");
  const out = [];
  for (let i = 0; i < clean.length; i += 4) {
    const a = B64.indexOf(clean[i]), b = B64.indexOf(clean[i + 1]);
    const c = clean[i + 2] === "=" ? -1 : B64.indexOf(clean[i + 2]);
    const d = clean[i + 3] === "=" ? -1 : B64.indexOf(clean[i + 3]);
    out.push((a << 2) | (b >> 4));
    if (c >= 0) out.push(((b & 15) << 4) | (c >> 2));
    if (d >= 0) out.push(((c & 3) << 6) | d);
  }
  return out;
}

// ---------- AES-128-ECB（纯 JS，移植原写源实现） ----------

const SBOX = [];
const INV_SBOX = new Array(256);
(function () {
  // S 盒算法生成：GF(2^8) 暴力求逆 + 仿射变换，避免手抄表出错
  const inv = new Array(256).fill(0);
  for (let i = 1; i < 256; i++) {
    for (let j = 1; j < 256; j++) {
      if (gmul(i, j) === 1) { inv[i] = j; break; }
    }
  }
  for (let i = 0; i < 256; i++) {
    let x = inv[i], y = x;
    for (let j = 0; j < 4; j++) { y = ((y << 1) | (y >> 7)) & 0xff; x ^= y; }
    SBOX[i] = (x ^ 0x63) & 0xff;
    INV_SBOX[SBOX[i]] = i;
  }
})();
const RCON = [1, 2, 4, 8, 16, 32, 64, 128, 27, 54];
function xtime(a) { return (a & 0x80) ? (((a << 1) ^ 0x1b) & 0xff) : (a << 1); }
function gmul(a, b) {
  let p = 0;
  while (b) { if (b & 1) p ^= a; a = xtime(a); b >>= 1; }
  return p;
}
const MUL = {};
[2, 3, 9, 11, 13, 14].forEach((m) => {
  MUL[m] = [];
  for (let i = 0; i < 256; i++) MUL[m][i] = gmul(i, m);
});
const SHIFT = [0, 5, 10, 15, 4, 9, 14, 3, 8, 13, 2, 7, 12, 1, 6, 11];
const INV_SHIFT = [0, 13, 10, 7, 4, 1, 14, 11, 8, 5, 2, 15, 12, 9, 6, 3];

function expandKey(key) {
  const ek = key.slice();
  for (let i = 0; i < 10; i++) {
    let t = ek.slice(-4);
    t = [SBOX[t[1]] ^ RCON[i], SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]];
    for (let j = 0; j < 4; j++) {
      t = t.map((v, k) => v ^ ek[ek.length - 16 + k]);
      ek.push(t[0], t[1], t[2], t[3]);
    }
  }
  const rk = [];
  for (let i = 0; i < 176; i += 16) rk.push(ek.slice(i, i + 16));
  return rk;
}
function encryptBlock(blk, rk) {
  let s = blk.map((v, i) => v ^ rk[0][i]);
  for (let r = 1; r < 10; r++) {
    s = SHIFT.map((idx) => SBOX[s[idx]]);
    const o = new Array(16);
    for (let c = 0; c < 4; c++) {
      const a0 = s[c * 4], a1 = s[c * 4 + 1], a2 = s[c * 4 + 2], a3 = s[c * 4 + 3];
      o[c * 4] = MUL[2][a0] ^ MUL[3][a1] ^ a2 ^ a3;
      o[c * 4 + 1] = a0 ^ MUL[2][a1] ^ MUL[3][a2] ^ a3;
      o[c * 4 + 2] = a0 ^ a1 ^ MUL[2][a2] ^ MUL[3][a3];
      o[c * 4 + 3] = MUL[3][a0] ^ a1 ^ a2 ^ MUL[2][a3];
    }
    s = o.map((v, i) => v ^ rk[r][i]);
  }
  s = SHIFT.map((idx) => SBOX[s[idx]]);
  return s.map((v, i) => v ^ rk[10][i]);
}
function decryptBlock(blk, rk) {
  let s = blk.map((v, i) => v ^ rk[10][i]);
  for (let r = 9; r >= 1; r--) {
    s = INV_SHIFT.map((idx) => INV_SBOX[s[idx]]);
    s = s.map((v, i) => v ^ rk[r][i]);
    const o = new Array(16);
    for (let c = 0; c < 4; c++) {
      const a0 = s[c * 4], a1 = s[c * 4 + 1], a2 = s[c * 4 + 2], a3 = s[c * 4 + 3];
      o[c * 4] = MUL[14][a0] ^ MUL[11][a1] ^ MUL[13][a2] ^ MUL[9][a3];
      o[c * 4 + 1] = MUL[9][a0] ^ MUL[14][a1] ^ MUL[11][a2] ^ MUL[13][a3];
      o[c * 4 + 2] = MUL[13][a0] ^ MUL[9][a1] ^ MUL[14][a2] ^ MUL[11][a3];
      o[c * 4 + 3] = MUL[11][a0] ^ MUL[13][a1] ^ MUL[9][a2] ^ MUL[14][a3];
    }
    s = o;
  }
  s = INV_SHIFT.map((idx) => INV_SBOX[s[idx]]);
  return s.map((v, i) => v ^ rk[0][i]);
}
function aesEcbEncrypt(keyStr, plainBytes) {
  const rk = expandKey(utf8Encode(keyStr));
  const pad = 16 - (plainBytes.length % 16);
  const data = plainBytes.concat(new Array(pad).fill(pad));
  const out = [];
  for (let i = 0; i < data.length; i += 16) {
    encryptBlock(data.slice(i, i + 16), rk).forEach((v) => out.push(v));
  }
  return out;
}
function aesEcbDecrypt(keyStr, cipherBytes) {
  if (!cipherBytes.length || cipherBytes.length % 16) throw new Error("密文长度异常");
  const rk = expandKey(utf8Encode(keyStr));
  const out = [];
  for (let i = 0; i < cipherBytes.length; i += 16) {
    decryptBlock(cipherBytes.slice(i, i + 16), rk).forEach((v) => out.push(v));
  }
  const pad = out[out.length - 1];
  if (pad < 1 || pad > 16) throw new Error("解密填充异常");
  return out.slice(0, out.length - pad);
}

// ---------- 接口发现与请求 ----------

let apiBases = null;
let apiIdx = 0;
let jwtCache = null;
let guestCache = null;
let configCache = null;
const listCache = {};
const detailCache = {};

function httpReq(method, url, bodyText, headers, timeoutMs) {
  const h = { "User-Agent": UA };
  if (headers) Object.keys(headers).forEach((k) => { h[k] = headers[k]; });
  const res = host.fetch({
    method,
    url,
    headers: h,
    body: bodyText == null ? undefined : bodyText,
    followRedirects: true,
    timeoutMs: timeoutMs || 8000,
  });
  const status = res && typeof res.status === "number" ? res.status : 0;
  if (res && res.blocked) throw new Error("请求被拦截");
  if (status && (status < 200 || status >= 300)) throw new Error("HTTP " + status);
  return res && res.body != null ? String(res.body) : "";
}

function discoverApi() {
  if (apiBases && apiBases.length) return apiBases;
  try {
    const cached = host.cacheGet("zb-api-bases");
    if (cached) {
      const arr = JSON.parse(cached);
      if (Array.isArray(arr) && arr.length) { apiBases = arr; return arr; }
    }
  } catch (e) { /* 忽略 */ }
  try {
    const saved = host.loadState("apiBases");
    if (saved) {
      const arr = JSON.parse(saved);
      if (Array.isArray(arr) && arr.length) { apiBases = arr; return arr; }
    }
  } catch (e) { /* 忽略 */ }
  let bases = null;
  for (const tip of TIP_HOSTS) {
    try {
      const body = httpReq("GET", "https://" + tip + "/zbtip.txt", null, null, 5000);
      const j = JSON.parse(body);
      if (j && j.status === "success" && j.result) {
        bases = [String(j.result)];
        String(j.pool || "").split(",").forEach((p) => {
          p = p.trim();
          if (p && bases.indexOf(p) < 0) bases.push(p);
        });
        break;
      }
    } catch (e) { /* 试下一个发布页域名 */ }
  }
  if (!bases) {
    // 兜底：从当前站域名脚本里抓最新 TIP 域名再试 zbtip
    for (const site of SITE_HOSTS) {
      try {
        const js = httpReq("GET", "https://" + site + "/static/js/collect_301.js", null, null, 5000);
        const tips = [];
        const re = /https:\/\/([a-z0-9]+\.xyz)\//g;
        let m;
        while ((m = re.exec(js)) && tips.length < 12) {
          if (TIP_HOSTS.indexOf(m[1]) < 0 && tips.indexOf(m[1]) < 0) tips.push(m[1]);
        }
        for (const tip of tips) {
          try {
            const body = httpReq("GET", "https://" + tip + "/zbtip.txt", null, null, 5000);
            const j = JSON.parse(body);
            if (j && j.status === "success" && j.result) {
              bases = [String(j.result)];
              String(j.pool || "").split(",").forEach((p) => {
                p = p.trim();
                if (p && bases.indexOf(p) < 0) bases.push(p);
              });
              break;
            }
          } catch (e) { /* 下一个 */ }
        }
        if (bases) break;
      } catch (e) { /* 下一个站域名 */ }
    }
  }
  if (!bases) bases = [API_FALLBACK];
  apiBases = bases;
  apiIdx = 0;
  try { host.cacheSet("zb-api-bases", JSON.stringify(bases), 12 * 3600 * 1000); } catch (e) { /* 忽略 */ }
  try { host.saveState("apiBases", JSON.stringify(bases)); } catch (e) { /* 忽略 */ }
  return bases;
}

function apiCallRaw(method, uri, key, payload, headers, opts) {
  const bases = discoverApi();
  let lastError = null;
  const onlyIdx = opts && typeof opts.onlyIdx === "number" ? opts.onlyIdx : -1;
  const attempts = onlyIdx >= 0 ? 1 : bases.length;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const base = onlyIdx >= 0 ? bases[onlyIdx % bases.length]
      : bases[(apiIdx + attempt) % bases.length];
    const now = Date.now();
    const inner = { method: method === "get" ? 1 : 2, uri };
    inner[key] = payload == null ? null : payload;
    const enc = b64Encode(aesEcbEncrypt(API_KEYS[now % 10], utf8Encode(JSON.stringify(inner))));
    const bodyText = JSON.stringify({ data: enc, time: now });
    const h = { "Content-Type": "application/json" };
    if (headers) Object.keys(headers).forEach((k) => { h[k] = headers[k]; });
    try {
      const text = httpReq("POST", base + "fast-endecode/main/request", bodyText, h, 8000);
      const env = JSON.parse(text);
      if (!env || !env.data || typeof env.time !== "number") throw new Error("接口返回异常");
      const plain = aesEcbDecrypt(API_KEYS[env.time % 10], b64Decode(env.data));
      if (onlyIdx >= 0) apiIdx = onlyIdx % bases.length;
      else if (attempt > 0) apiIdx = (apiIdx + attempt) % bases.length;
      return JSON.parse(utf8Decode(plain));
    } catch (e) {
      lastError = e;
    }
  }
  if (onlyIdx >= 0) throw lastError || new Error("接口请求失败");
  // 全部失败：清掉缓存的接口域名，下次重新从发布页发现
  apiBases = null;
  try { host.cacheSet("zb-api-bases", "", 1); } catch (e) { /* 忽略 */ }
  try { host.saveState("apiBases", ""); } catch (e) { /* 忽略 */ }
  throw new Error(SOURCE_NAME + "接口请求失败，请稍后重试" +
    (lastError && lastError.message ? "（" + lastError.message + "）" : ""));
}

function jwtExpMs(token) {
  try {
    const part = String(token).split(".")[1];
    if (!part) return 0;
    const obj = JSON.parse(utf8Decode(b64Decode(part.replace(/-/g, "+").replace(/_/g, "/"))));
    return (parseInt(obj.exp, 10) || 0) * 1000;
  } catch (e) { return 0; }
}
function randSign() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let s = "";
  for (let i = 0; i < 32; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

// 鉴权状态必须落盘复用：小果可能每次调用重载模块，只存内存会导致
// 列表/每张封面/详情反复游客注册，触发限流（原 py guest 缓存 30 天）。
function stateGet(k) { try { return String(host.loadState(k) || ""); } catch (e) { return ""; } }
function stateSet(k, v) { try { host.saveState(k, v); } catch (e) { /* 忽略 */ } }
function stateJsonGet(k) {
  try { const t = stateGet(k); return t ? JSON.parse(t) : null; } catch (e) { return null; }
}
function respCodeMsg(res) {
  if (!res) return "无返回";
  const code = res.code != null ? String(res.code) : "?";
  const msg = res.message || res.msg || "";
  return "code=" + code + (msg ? " " + truncate(msg, 60) : "");
}
function fetchJwt() {
  const bases = discoverApi();
  let last = null;
  for (let i = 0; i < Math.min(bases.length, 3); i++) {
    try {
      const res = apiCallRaw("get", "app/jwt-token", "params", null, null,
        { onlyIdx: (apiIdx + i) % bases.length });
      if (res && res.code === "0000" && typeof res.result === "string") {
        jwtCache = { token: res.result, expMs: jwtExpMs(res.result) };
        stateSet("jwtToken", JSON.stringify(jwtCache));
        return jwtCache;
      }
      last = new Error(respCodeMsg(res));
    } catch (e) { last = e; }
  }
  throw new Error("获取 JwtToken 失败（" + (last && last.message || "未知") + "），请稍后重试");
}
function ensureJwt() {
  const now = Date.now();
  if (jwtCache && jwtCache.token && !(jwtCache.expMs && now > jwtCache.expMs - 60000)) return jwtCache;
  const saved = stateJsonGet("jwtToken");
  if (saved && saved.token && !(saved.expMs && now > saved.expMs - 60000)) {
    jwtCache = saved;
    return jwtCache;
  }
  return fetchJwt();
}
function guestSign() {
  let sign = stateGet("guestSign");
  if (!sign) {
    sign = randSign();
    stateSet("guestSign", sign);
  }
  return sign;
}
function registerGuest() {
  const sign = guestSign();
  const bases = discoverApi();
  let last = null;
  const tries = Math.min(bases.length, 3);
  for (let i = 0; i < tries; i++) {
    const jwt = ensureJwt();
    try {
      const reg = apiCallRaw("post", "user/register/free", "body", {
        channelCode: "", key: "", osType: "h5", sign,
        machineCode: "safari", version: "xx9.com", domain: "",
        verifyCode: "", uuid: "",
      }, { jwtToken: jwt.token }, { onlyIdx: (apiIdx + i) % bases.length });
      if (reg && reg.code === "0000" && reg.result && reg.result.accessToken) {
        guestCache = { accessToken: reg.result.accessToken, t: Date.now() };
        stateSet("guestToken", JSON.stringify(guestCache));
        return guestCache;
      }
      last = new Error(respCodeMsg(reg));
      // jwt 失效类错误：清掉落盘 jwt，下一条线路用新 jwt 再试
      if (reg && (reg.code === "1033" || reg.code === "1034")) {
        jwtCache = null;
        stateSet("jwtToken", "");
      }
    } catch (e) { last = e; }
  }
  throw new Error("游客注册失败（" + (last && last.message || "未知") +
    "，已试 " + tries + " 条线路），请稍后重试");
}
function ensureAuth() {
  const jwt = ensureJwt();
  if (!guestCache || !guestCache.accessToken) {
    const saved = stateJsonGet("guestToken");
    if (saved && saved.accessToken) guestCache = saved;
  }
  if (!guestCache || !guestCache.accessToken) registerGuest();
  return { jwtToken: jwt.token, accessToken: guestCache.accessToken };
}

function apiCall(method, uri, key, payload) {
  let auth = ensureAuth();
  let res = apiCallRaw(method, uri, key, payload, auth);
  if (res && (res.code === "1033" || res.code === "1034")) {
    jwtCache = null;
    stateSet("jwtToken", "");
    auth = ensureAuth();
    res = apiCallRaw(method, uri, key, payload, auth);
  } else if (res && (res.code === "1032" || res.code === "1019")) {
    guestCache = null;
    stateSet("guestToken", ""); // 只清 token，sign 保留不换身份
    auth = ensureAuth();
    res = apiCallRaw(method, uri, key, payload, auth);
  }
  return res;
}

function getConfig() {
  if (configCache && Date.now() - configCache.t < 6 * 3600 * 1000) return configCache.v;
  const saved = stateJsonGet("siteConfig");
  if (saved && saved.v && saved.v.picBaseUrl && Date.now() - saved.t < 6 * 3600 * 1000) {
    configCache = saved;
    return saved.v;
  }
  try {
    const res = apiCall("get", "config/query", "params", { groupKey: "APP", key: CONFIG_KEYS });
    if (!res || res.code !== "0000" || !res.result) {
      throw new Error("获取站点配置失败（" + respCodeMsg(res) + "）");
    }
    const r = res.result;
    let lines = [];
    try { lines = JSON.parse(r.h5_play_line || "[]"); } catch (e) { lines = []; }
    if (!Array.isArray(lines)) lines = [];
    lines = lines.filter((x) => x && x.line && x.name !== "海线1");
    lines.sort((a, b) => {
      const rank = (n) => (String(n).indexOf("国线") === 0 ? 0 : 1);
      return rank(a.name) - rank(b.name);
    });
    const cfg = {
      picBaseUrl: r.picBaseUrl || r.newPicBaseUrl || "",
      altPicBaseUrl: r.newPicBaseUrl || r.picBaseUrl || "",
      imageSecret: String(r.newH5ImageSecret || "0"),
      playLines: lines,
    };
    if (!cfg.picBaseUrl || !cfg.playLines.length) throw new Error("站点配置不完整，请稍后重试");
    configCache = { t: Date.now(), v: cfg };
    stateSet("siteConfig", JSON.stringify(configCache));
    return cfg;
  } catch (e) {
    if (saved && saved.v && saved.v.picBaseUrl) { configCache = saved; return saved.v; }
    throw e;
  }
}

// ---------- 数据转换 ----------

// 封面地址加版本标记：宿主此前把失败的空图按原地址缓存了（v1.0.4 诊断
// coverCalls=0，宿主根本没再调 coverAddress）。换个地址让宿主当新封面
// 重新调用 coverAddress；抓图前在 stripCoverBust 里剥掉，不影响抓图/解密。
const COVER_BUST = "zbv=107";
function coverUrl(vodPic, picBase) {
  const pic = String(vodPic || "").trim();
  if (!pic) return "";
  let url;
  if (/^https?:\/\//i.test(pic)) url = pic;
  else if (pic.indexOf("//") === 0) url = "https:" + pic;
  else url = picBase + (pic.charAt(0) === "/" ? pic : "/" + pic);
  if (url.indexOf(COVER_BUST) >= 0) return url;
  return url + (url.indexOf("?") >= 0 ? "&" : "?") + COVER_BUST;
}
function stripCoverBust(url) {
  return String(url || "")
    .replace(new RegExp("([?&])" + COVER_BUST + "(&|$)"), (m, pre, post) =>
      post === "&" ? pre : "")
    .replace(/\?$/, "");
}
function isExcluded(card) {
  const groups = card && card.groups;
  if (!Array.isArray(groups)) return false;
  return groups.some((g) => EXCLUDE_GROUPS[g]);
}
function cardItem(card, picBase, categoryName) {
  const vid = String(card.id || "");
  const cover = coverUrl(card.vodPic, picBase);
  const remark = [fmtDur(card.vodDuration), fmtViews(card.readNumber)]
    .filter(Boolean).join(" · ");
  const drama = {
    id: host.dramaId(vid),
    source: host.source,
    sourceId: vid,
    title: truncate(card.title || vid, 512),
    name: truncate(card.title || vid, 512),
    desc: "",
    intro: "",
    cover,
    coverUrl: cover,
    channelName: SOURCE_NAME,
    categoryName: categoryName || "",
    remark,
    totalEpisode: 1,
  };
  try {
    host.cacheSet("card:" + vid, JSON.stringify({ title: drama.title, cover }), 30 * 60 * 1000);
  } catch (e) { /* 忽略 */ }
  return drama;
}

function searchPage(params, page, categoryName) {
  const ck = JSON.stringify(params);
  const hit = listCache[ck];
  if (hit && Date.now() - hit.t < 180000) return hit.v;
  const cfg = getConfig();
  const res = apiCall("post", "cms/vod/search", "params", params);
  if (!res || res.code !== "0000") {
    throw new Error((res && res.message) || SOURCE_NAME + "列表加载失败，请稍后重试");
  }
  const data = Array.isArray(res.data) ? res.data : [];
  const total = typeof res.total === "number" ? res.total : data.length;
  const items = data
    .filter((c) => c && c.id && !isExcluded(c))
    .map((c) => cardItem(c, cfg.picBaseUrl, categoryName));
  const out = { items, hasMore: page * PAGE_SIZE < total };
  listCache[ck] = { t: Date.now(), v: out };
  return out;
}

function fetchDetail(vid) {
  const hit = detailCache[vid];
  if (hit && Date.now() - hit.t < 300000) return hit.v;
  const res = apiCall("get", "cms/vod/detail/" + vid, "params", { needCdnAuth: true });
  if (!res) throw new Error("详情请求失败，请稍后重试");
  if (res.code === "FAT20001") return null;
  if (res.code !== "0000") throw new Error(res.message || "服务器开小差了");
  const vod = res.result && res.result.vod;
  if (!vod || !vod.title) return null;
  detailCache[vid] = { t: Date.now(), v: vod };
  return vod;
}
function playAddr(vod) {
  const full = vod && vod.vodFullPlayUrl;
  if (Array.isArray(full) && full[0] && full[0].addr) return String(full[0].addr);
  return "";
}

// ---------- 封面解密 ----------

function coverMime(bytes) {
  if (bytes.length > 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (brand.indexOf("avif") === 0 || brand.indexOf("avis") === 0) return "image/avif";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50) return "image/png";
  if (bytes.length >= 12 && bytes[8] === 0x57 && bytes[9] === 0x45) return "image/webp";
  if (bytes.length >= 3 && bytes[0] === 0x47 && bytes[1] === 0x49) return "image/gif";
  return "";
}
const coverCache = {};
const coverCacheKeys = [];
let coverDiag = { calls: 0, last: "-" };
function saveCoverDiag() {
  try { host.cacheSet("coverDiag", JSON.stringify(coverDiag), 30 * 60 * 1000); } catch (e) {}
}
const B64CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
// 纯 JS base64：不依赖 host.base64Encode 对字节类型的要求（手动拼的普通数组
// 传给宿主编码疑似被误处理，v1.0.3 封面抓取成功却空白）
function bytesToBase64(bytes) {
  let out = "";
  const n = bytes.length;
  for (let i = 0; i < n; i += 3) {
    const a = bytes[i];
    const b = i + 1 < n ? bytes[i + 1] : 0;
    const c = i + 2 < n ? bytes[i + 2] : 0;
    out += B64CHARS[a >> 2];
    out += B64CHARS[((a & 3) << 4) | (b >> 4)];
    out += i + 1 < n ? B64CHARS[((b & 15) << 2) | (c >> 6)] : "=";
    out += i + 2 < n ? B64CHARS[c & 63] : "=";
  }
  return out;
}
function tryFetchCover(url, referer) {
  const headers = { "User-Agent": UA, Accept: "image/*" };
  if (referer) headers.Referer = referer;
  const res = host.fetch({ method: "GET", url, headers, followRedirects: true, timeoutMs: 8000, binary: true });
  const status = res && (res.status || res.statusCode || "?");
  let body = res && res.body;
  if (!body || typeof body.length !== "number" || body.length < 100) {
    coverDiag.last = "small status=" + status + " bytes=" + (body ? body.length : 0);
    return "";
  }
  if (body.length > 3000000) { coverDiag.last = "big bytes=" + body.length; return ""; }
  let mime = coverMime(body);
  if (!mime) {
    // 封面不依赖鉴权/config：明文图上面已认出，认不出就按 XOR 加密图试解
    if (body.length > 4) {
      const key = body[0];
      const plain = new Uint8Array(body.length - 1);
      for (let i = 1; i < body.length; i++) plain[i - 1] = body[i] ^ key;
      mime = coverMime(plain);
      if (!mime && plain[0] !== 0x3c) mime = "image/jpeg";
      if (mime) body = plain;
    }
  }
  if (!mime) {
    coverDiag.last = "nomime status=" + status + " bytes=" + body.length +
      " head=" + [body[0], body[1], body[2], body[3]].join(",");
    return "";
  }
  const b64 = bytesToBase64(body);
  coverDiag.last = "ok status=" + status + " bytes=" + body.length + " mime=" + mime +
    " head=" + [body[0], body[1], body[2], body[3]].join(",") + " b64len=" + b64.length;
  return "data:" + mime + ";base64," + b64;
}
function coverDataUri(rawUrl) {
  const url = stripCoverBust(rawUrl);
  if (coverCache[url]) return coverCache[url];
  coverDiag.calls++;
  const urls = [url];
  // 备用图片域名只读落盘 config，绝不在封面通道里触发鉴权/注册
  const savedCfg = (configCache && configCache.v) ||
    (stateJsonGet("siteConfig") || {}).v || null;
  if (savedCfg && savedCfg.altPicBaseUrl && savedCfg.picBaseUrl &&
      savedCfg.altPicBaseUrl !== savedCfg.picBaseUrl &&
      url.indexOf(savedCfg.picBaseUrl) === 0) {
    urls.push(savedCfg.altPicBaseUrl + url.slice(savedCfg.picBaseUrl.length));
  }
  const attempts = [[urls[0], SITE + "/"]];
  if (urls[1]) attempts.push([urls[1], SITE + "/"]);
  attempts.push([urls[0], ""]);
  for (let i = 0; i < attempts.length; i++) {
    try {
      const uri = tryFetchCover(attempts[i][0], attempts[i][1]);
      if (uri) {
        coverCache[url] = uri;
        coverCacheKeys.push(url);
        if (coverCacheKeys.length > 60) delete coverCache[coverCacheKeys.shift()];
        saveCoverDiag();
        return uri;
      }
    } catch (e) { coverDiag.last = "err " + String(e && e.message || e).slice(0, 80); }
  }
  saveCoverDiag();
  return "";
}

// ---------- 模块导出 ----------

module.exports = {
  validCategory,

  categories() {
    return CATEGORIES.map((c) => ({ id: c.id, name: c.name }));
  },

  catalogPage(page, category) {
    const p = Math.max(1, Number(page) || 1);
    if (!validCategory(category)) throw new Error(SOURCE_NAME + "没有分类 " + category);
    const cat = categoryOf(category);
    return searchPage({
      groupId: 1,
      groupIds: cat.gid,
      keyword: "",
      keywordType: 1,
      page: p,
      pageSize: PAGE_SIZE,
      sortType: 2,
      explore: false,
    }, p, cat.name);
  },

  search(page, query) {
    const p = Math.max(1, Number(page) || 1);
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    return searchPage({
      groupId: 1,
      keyword: kw,
      keywordType: 0,
      page: p,
      pageSize: PAGE_SIZE,
      sortType: 2,
      explore: false,
    }, p, "搜索");
  },

  detail(sourceId) {
    const vid = String(sourceId || "").trim();
    if (!/^\d+$/.test(vid)) throw new Error(SOURCE_NAME + "影片 ID 无效");
    const cfg = getConfig();
    const vod = fetchDetail(vid);
    if (!vod) throw new Error("未找到该影片");
    const cover = coverUrl(vod.vodPic, cfg.picBaseUrl);
    const groupNames = (vod.group_names || [])
      .filter((g) => g && g.groupName && !EXCLUDE_GROUPS[g.id])
      .map((g) => g.groupName);
    const tags = Array.isArray(vod.tags) ? vod.tags.filter((t) => typeof t === "string" && t) : [];
    const parts = [];
    if (groupNames.length) parts.push("分类：" + groupNames.join("、"));
    if (tags.length) parts.push("标签：" + tags.join("、"));
    const remark = [fmtDur(vod.vodDuration), fmtViews(vod.readNumber)].filter(Boolean).join(" · ");
    if (remark) parts.push(remark);
    const desc = parts.join("\n");
    const addr = playAddr(vod);
    if (!addr) throw new Error(SOURCE_NAME + "该影片暂无播放源");
    const chapters = cfg.playLines.map((line, i) => ({
      id: host.chapterId(vid, String(i)),
      source: host.source,
      title: String(line.name || "线路" + (i + 1)),
      currentEpisode: i + 1,
      videoUrl: String(line.line) + addr,
      pageUrl: SITE + "/",
      referer: SITE + "/",
    }));
    const drama = {
      id: host.dramaId(vid),
      source: host.source,
      sourceId: vid,
      title: truncate(vod.title || vid, 512),
      name: truncate(vod.title || vid, 512),
      desc,
      intro: desc,
      cover,
      coverUrl: cover,
      channelName: SOURCE_NAME,
      categoryName: groupNames.join("、"),
      remark,
      tags,
      totalEpisode: chapters.length,
      episodeCount: chapters.length,
    };
    return { drama, chapters };
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    let url = String(chapter.videoUrl || "");
    // addr 带时效路径，播放前现取详情刷新地址（线路按选集标题匹配）
    try {
      const dramaId = String((task && task.dramaId) || "");
      const prefix = host.source + ":";
      const vid = dramaId.indexOf(prefix) === 0 ? dramaId.slice(prefix.length) : "";
      if (/^\d+$/.test(vid)) {
        delete detailCache[vid];
        const cfg = getConfig();
        const vod = fetchDetail(vid);
        const addr = playAddr(vod);
        if (addr) {
          const line = cfg.playLines.filter((l) => String(l.name) === String(chapter.title))[0] ||
            cfg.playLines[0];
          url = String(line.line) + addr;
        }
      }
    } catch (e) { /* 刷新失败用详情里的地址兜底 */ }
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "播放地址无效，请刷新详情");
    return {
      url,
      type: /\.m3u8(?:$|[?#&])/i.test(url) ? "hls" : undefined,
      referer: SITE + "/",
      headers: { "User-Agent": UA, Referer: SITE + "/" },
      parser: false,
    };
  },

  // cover 能力：预抓 XOR 加密封面解密转 data URI
  coverAddress(drama, sourceId) {
    let cover = (drama && (drama.coverUrl || drama.cover)) || "";
    if (!cover && sourceId) {
      try {
        const cached = host.cacheGet("card:" + String(sourceId));
        if (cached) cover = JSON.parse(cached).cover || "";
      } catch (e) { /* 忽略 */ }
    }
    if (!cover) return "";
    // 宿主封面通道只认 http(s) 地址，data URI 会被判无效（guoapp 源码
    // ValidNativeCoverURL）；封面解密赌宿主下载后自带首字节 XOR 解码（api1 无 coverDecrypt 声明）
    // （首字节单字节 XOR 通用解码）。返回带不同标记的地址，
    // 避免与原封面地址相同被宿主当作修复失败。
    const plain = stripCoverBust(cover);
    return plain + (plain.indexOf("?") >= 0 ? "&" : "?") + "zbv=107r";
  },
};
