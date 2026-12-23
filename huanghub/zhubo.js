// 主播视频 — HGhub 插件（HPP protocol 1，单文件 ES 模块）
// 由小果主播视频 v1.0.8（播放真机确认、封面空白）转写：
// TIP 发布页域名组 /zbtip.txt 发现 API 域名池，POST
// {base}fast-endecode/main/request，body 为 AES-128-ECB 加密的
// {method,uri,params/body}（密钥 API_KEYS[time%10]，响应同封套）。
// 鉴权 app/jwt-token + user/register/free 游客注册；jwt/guestToken/
// sign/siteConfig/API 域名全部 hg.storage 落盘复用，模块重载不
// 反复注册（防限流 1033/1034 刷 jwt、1032/1019 只清 guest token
// 保留 sign）。config/query 取 picBaseUrl/newH5ImageSecret/
// h5_play_line（国线优先，排除海线1），多线路用 servers 表达，
// resolvePlayback 现取详情刷新带时效 addr。
// 封面 picBaseUrl+vodPic 为首字节密钥逐字节 XOR 加密图（小果
// 宿主解不了故空白）；HGhub 用 ImageRef transform
// {type:"plugin",name:"xor-first-byte"} + 顶层 transformResource
// 纯计算解密，宿主原生出图（待真机确认该回调形状）。
// 分类最新+34（原 41 排除偷拍/强奸迷奸/街拍 7 类；3国产JK萝莉
// 不在分类表，列表/搜索按 groups 过滤、详情拒绝兜底）。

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

export const meta = {
  id: "zhubo",
  name: "主播视频",
  version: "1.0.0",
  protocol: 1,
  description: "主播视频 · 最新+34 分类 · 搜索 · 发布页自动发现接口 · 国线优先多线路 · 封面宿主解密",
  kind: "source",
  mature: true,
  allowInsecureHttp: true,
  linkDomains: ["xx9.com"].concat(TIP_HOSTS),
  defaultHeaders: { "User-Agent": UA, Referer: SITE + "/" },
  timeouts: { read: 25, playback: 30, transform: 10 },
};

// 分类（原 CLASSES 41 个，排除 7国产街拍街顶 12国产偷拍自拍
// 8国产强奸迷奸 14日韩强奸迷奸 17日韩偷拍街拍 33欧美偷拍街拍
// 50欧美强奸野战 后 34 个 + 最新；3国产JK萝莉一并过滤）
const EXCLUDE_GROUPS = { 3: 1, 7: 1, 8: 1, 12: 1, 14: 1, 17: 1, 33: 1, 50: 1 };
const CATEGORIES = [
  ["latest", "最新", ""], ["41", "绿帽偷情", 41], ["2", "国产原创大厂", 2],
  ["9", "国产OL丝袜", 9], ["5", "国产网红主播", 5], ["10", "国产乱伦人妻", 10],
  ["4", "国产sm女王", 4], ["6", "国产女同男同", 6], ["11", "国产其他分类", 11],
  ["40", "日韩女优大厂", 40], ["16", "日韩群交喷射", 16], ["13", "日韩OL人妻", 13],
  ["22", "日韩肛交sm", 22], ["20", "日韩网红主播", 20], ["19", "日韩同性乐园", 19],
  ["18", "日韩其他分类", 18], ["23", "日韩无码经典", 23], ["24", "日韩中文字幕", 24],
  ["29", "欧美大厂剧情", 29], ["42", "欧美素人网红", 42], ["28", "欧美sm虐待", 28],
  ["30", "欧美巨乳熟女", 30], ["43", "欧美肛交口交", 43], ["27", "欧美群交混战", 27],
  ["44", "欧美绿帽偷情", 44], ["32", "欧美同性乐园", 32], ["45", "欧美黑屌爆操", 45],
  ["37", "动漫3D", 37], ["35", "动漫无码", 35], ["34", "动漫有码", 34],
  ["36", "动漫字幕", 36], ["25", "经典三级片", 25], ["38", "天堂东南亚", 38],
  ["39", "印巴裔阿拉伯斯拉夫", 39], ["52", "ai短剧", 52],
].map(([id, label, gid]) => ({ id, label, gid }));

// ---------- 编码与 AES-128-ECB（纯 JS，照小果版） ----------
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

export default function (hg) {
  // ---------- 状态落盘（hg.storage） ----------

  async function stateGet(key) {
    try { return await hg.storage.get(key); } catch (e) { return null; }
  }
  async function stateSet(key, value) {
    try { await hg.storage.set(key, value); } catch (e) { /* 忽略 */ }
  }

  let apiBases = null;
  let apiIdx = 0;
  let jwtCache = null;
  let guestCache = null;
  let configCache = null;
  const listCache = new Map();
  const detailCache = new Map();

  async function httpText(method, url, bodyText, headers, ctx, timeoutMs) {
    const h = { "User-Agent": UA };
    if (headers) for (const k of Object.keys(headers)) h[k] = headers[k];
    const res = await hg.http.fetch({
      url,
      method,
      headers: h,
      body: bodyText == null ? undefined : bodyText,
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(9000, timeoutMs || 8000)),
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
    if (!res.ok) {
      throw new hg.PluginError("UPSTREAM_ERROR", "主播视频接口返回 HTTP " + res.status);
    }
    return String(res.data || "");
  }

  function validBase(u) {
    return typeof u === "string" && /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+\/$/.test(u);
  }

  async function saveBases(bases) {
    apiBases = bases;
    apiIdx = 0;
    await stateSet("apiBases", { bases, t: Date.now() });
  }

  async function discoverApi(ctx, force) {
    if (!force && apiBases && apiBases.length) return apiBases;
    if (!force) {
      const saved = await stateGet("apiBases");
      if (saved && Array.isArray(saved.bases) && saved.bases.length &&
          Date.now() - (saved.t || 0) < 12 * 3600 * 1000) {
        const clean = saved.bases.filter(validBase);
        if (clean.length) { apiBases = clean; return clean; }
      }
    }
    // TIP 域名组并行探 /zbtip.txt，第一个成功即用（串行 10 个太慢）
    const probeTip = async (tip) => {
      const body = await httpText("GET", "https://" + tip + "/zbtip.txt", null, null, ctx, 5000);
      const j = JSON.parse(body);
      if (!j || j.status !== "success" || !j.result) throw new Error("zbtip 无结果");
      const bases = [String(j.result)];
      String(j.pool || "").split(",").forEach((p) => {
        p = p.trim();
        if (p && bases.indexOf(p) < 0) bases.push(p);
      });
      return bases.filter((b, i) => validBase(b) && bases.indexOf(b) === i);
    };
    // 顺序探 TIP：并行 10 个会被限速到全超时（2026-12-23 实测），
    // 活 TIP 通常排在前面，第一个成功即停
    const raceTips = async (tips) => {
      let last = null;
      for (const tip of tips) {
        try {
          const bases = await probeTip(tip);
          if (bases.length) return bases;
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          last = e;
        }
      }
      throw last || new Error("TIP 全失败");
    };
    try {
      const bases = await raceTips(TIP_HOSTS);
      await saveBases(bases);
      return bases;
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
    }
    // 兜底：从站域名脚本抓最新 TIP 域名再试
    for (const site of SITE_HOSTS) {
      try {
        const js = await httpText(
          "GET", "https://" + site + "/static/js/collect_301.js", null, null, ctx, 5000
        );
        const tips = [];
        const re = /https:\/\/([a-z0-9]+\.xyz)\//g;
        let m;
        while ((m = re.exec(js)) && tips.length < 12) {
          if (TIP_HOSTS.indexOf(m[1]) < 0 && tips.indexOf(m[1]) < 0) tips.push(m[1]);
        }
        if (tips.length) {
          const bases = await raceTips(tips);
          await saveBases(bases);
          return bases;
        }
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }
    const bases = [API_FALLBACK];
    await saveBases(bases);
    return bases;
  }

  async function apiCallRaw(method, uri, key, payload, headers, ctx, onlyIdx) {
    const bases = await discoverApi(ctx, false);
    let lastError = null;
    const attempts = onlyIdx != null && onlyIdx >= 0 ? 1 : Math.min(bases.length, 4);
    for (let attempt = 0; attempt < attempts; attempt++) {
      const idx = onlyIdx != null && onlyIdx >= 0
        ? onlyIdx % bases.length
        : (apiIdx + attempt) % bases.length;
      const base = bases[idx];
      const now = Date.now();
      const inner = { method: method === "get" ? 1 : 2, uri };
      inner[key] = payload == null ? null : payload;
      const enc = b64Encode(
        aesEcbEncrypt(API_KEYS[now % 10], utf8Encode(JSON.stringify(inner)))
      );
      const bodyText = JSON.stringify({ data: enc, time: now });
      const h = { "Content-Type": "application/json" };
      if (headers) for (const k of Object.keys(headers)) h[k] = headers[k];
      try {
        const text = await httpText(
          "POST", base + "fast-endecode/main/request", bodyText, h, ctx, 9000
        );
        const env = JSON.parse(text);
        if (!env || !env.data || typeof env.time !== "number") {
          throw new Error("接口返回异常");
        }
        const plain = aesEcbDecrypt(API_KEYS[env.time % 10], b64Decode(env.data));
        apiIdx = idx;
        return JSON.parse(utf8Decode(plain));
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        lastError = e;
      }
    }
    if (onlyIdx != null && onlyIdx >= 0) throw lastError || new Error("接口请求失败");
    // 全部失败：清掉接口域名缓存，下次重新从发布页发现
    apiBases = null;
    await stateSet("apiBases", null);
    throw new hg.PluginError(
      "NETWORK",
      "主播视频接口请求失败，请稍后重试" +
        (lastError && lastError.message ? "（" + lastError.message + "）" : "")
    );
  }

  function jwtExpMs(token) {
    try {
      const part = String(token).split(".")[1];
      if (!part) return 0;
      const obj = JSON.parse(
        utf8Decode(b64Decode(part.replace(/-/g, "+").replace(/_/g, "/")))
      );
      return (parseInt(obj.exp, 10) || 0) * 1000;
    } catch (e) { return 0; }
  }

  function randSign() {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let s = "";
    for (let i = 0; i < 32; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  function respCodeMsg(res) {
    if (!res) return "无返回";
    const code = res.code != null ? String(res.code) : "?";
    const msg = res.message || res.msg || "";
    return "code=" + code + (msg ? " " + String(msg).slice(0, 60) : "");
  }

  async function fetchJwt(ctx) {
    const bases = await discoverApi(ctx, false);
    let last = null;
    for (let i = 0; i < Math.min(bases.length, 3); i++) {
      try {
        const res = await apiCallRaw(
          "get", "app/jwt-token", "params", null, null, ctx, (apiIdx + i) % bases.length
        );
        if (res && res.code === "0000" && typeof res.result === "string") {
          jwtCache = { token: res.result, expMs: jwtExpMs(res.result) };
          await stateSet("jwtToken", jwtCache);
          return jwtCache;
        }
        last = new Error(respCodeMsg(res));
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        last = e;
      }
    }
    throw new hg.PluginError(
      "UPSTREAM_ERROR",
      "获取 JwtToken 失败（" + ((last && last.message) || "未知") + "），请稍后重试"
    );
  }

  async function ensureJwt(ctx) {
    const now = Date.now();
    if (jwtCache && jwtCache.token &&
        !(jwtCache.expMs && now > jwtCache.expMs - 60000)) return jwtCache;
    const saved = await stateGet("jwtToken");
    if (saved && saved.token && !(saved.expMs && now > saved.expMs - 60000)) {
      jwtCache = saved;
      return jwtCache;
    }
    return fetchJwt(ctx);
  }

  async function guestSign() {
    let sign = await stateGet("guestSign");
    if (!sign || typeof sign !== "string") {
      sign = randSign();
      await stateSet("guestSign", sign);
    }
    return sign;
  }

  async function registerGuest(ctx) {
    const sign = await guestSign();
    const bases = await discoverApi(ctx, false);
    let last = null;
    const tries = Math.min(bases.length, 3);
    for (let i = 0; i < tries; i++) {
      const jwt = await ensureJwt(ctx);
      try {
        const reg = await apiCallRaw("post", "user/register/free", "body", {
          channelCode: "", key: "", osType: "h5", sign,
          machineCode: "safari", version: "xx9.com", domain: "",
          verifyCode: "", uuid: "",
        }, { jwtToken: jwt.token }, ctx, (apiIdx + i) % bases.length);
        if (reg && reg.code === "0000" && reg.result && reg.result.accessToken) {
          guestCache = { accessToken: reg.result.accessToken, t: Date.now() };
          await stateSet("guestToken", guestCache);
          return guestCache;
        }
        last = new Error(respCodeMsg(reg));
        if (reg && (reg.code === "1033" || reg.code === "1034")) {
          jwtCache = null;
          await stateSet("jwtToken", null);
        }
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        last = e;
      }
    }
    const rateLimited = last && /1062/.test(last.message || "");
    throw new hg.PluginError(
      rateLimited ? "RATE_LIMITED" : "UPSTREAM_ERROR",
      "游客注册失败（" + ((last && last.message) || "未知") + "，已试 " + tries +
        " 条线路），请稍后重试",
      rateLimited ? { retryAfterSec: 300 } : undefined
    );
  }

  async function ensureAuth(ctx) {
    const jwt = await ensureJwt(ctx);
    if (!guestCache || !guestCache.accessToken) {
      const saved = await stateGet("guestToken");
      if (saved && saved.accessToken) guestCache = saved;
    }
    if (!guestCache || !guestCache.accessToken) await registerGuest(ctx);
    return { jwtToken: jwt.token, accessToken: guestCache.accessToken };
  }

  async function apiCall(method, uri, key, payload, ctx) {
    let auth = await ensureAuth(ctx);
    let res = await apiCallRaw(method, uri, key, payload, auth, ctx, -1);
    if (res && (res.code === "1033" || res.code === "1034")) {
      jwtCache = null;
      await stateSet("jwtToken", null);
      auth = await ensureAuth(ctx);
      res = await apiCallRaw(method, uri, key, payload, auth, ctx, -1);
    } else if (res && (res.code === "1032" || res.code === "1019")) {
      guestCache = null;
      await stateSet("guestToken", null); // 只清 token，sign 保留不换身份
      auth = await ensureAuth(ctx);
      res = await apiCallRaw(method, uri, key, payload, auth, ctx, -1);
    }
    return res;
  }

  async function getConfig(ctx) {
    if (configCache && Date.now() - configCache.t < 6 * 3600 * 1000) {
      return configCache.v;
    }
    const saved = await stateGet("siteConfig");
    if (saved && saved.v && saved.v.picBaseUrl &&
        Date.now() - saved.t < 6 * 3600 * 1000) {
      configCache = saved;
      return saved.v;
    }
    try {
      const res = await apiCall(
        "get", "config/query", "params", { groupKey: "APP", key: CONFIG_KEYS }, ctx
      );
      if (!res || res.code !== "0000" || !res.result) {
        throw new hg.PluginError(
          "UPSTREAM_ERROR", "获取站点配置失败（" + respCodeMsg(res) + "）"
        );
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
      if (!cfg.picBaseUrl || !cfg.playLines.length) {
        throw new hg.PluginError("UPSTREAM_CHANGED", "站点配置不完整，请稍后重试");
      }
      configCache = { t: Date.now(), v: cfg };
      await stateSet("siteConfig", configCache);
      return cfg;
    } catch (e) {
      if (saved && saved.v && saved.v.picBaseUrl) {
        configCache = saved;
        return saved.v;
      }
      throw e;
    }
  }

  // ---------- 数据转换 ----------

  function coverRef(vodPic, picBase, imageSecret) {
    const pic = String(vodPic || "").trim();
    if (!pic) return undefined;
    let url;
    if (/^https?:\/\//i.test(pic)) url = pic;
    else if (pic.indexOf("//") === 0) url = "https:" + pic;
    else url = picBase + (pic.charAt(0) === "/" ? pic : "/" + pic);
    if (url.indexOf("http://") === 0) url = "https://" + url.slice(7);
    const ref = {
      url,
      headers: { "User-Agent": UA, Referer: SITE + "/" },
    };
    // 首字节 XOR 加密图：声明 plugin transform，宿主回调
    // transformResource 纯计算解密（明文图在回调里原样放行）
    if (String(imageSecret) === "1") {
      ref.transform = { type: "plugin", name: "xor-first-byte" };
    }
    return ref;
  }

  function isExcluded(card) {
    const groups = card && card.groups;
    if (!Array.isArray(groups)) return false;
    return groups.some((g) => EXCLUDE_GROUPS[g]);
  }

  function parseTime(v) {
    if (!v) return undefined;
    if (typeof v === "number") {
      const t = v > 1e12 ? v : v * 1000;
      return t > 0 ? t : undefined;
    }
    const t = Date.parse(String(v).replace(/-/g, "/"));
    return isFinite(t) && t > 0 ? t : undefined;
  }

  function cardDate(card) {
    return parseTime(
      card.createTime || card.createdAt || card.updateTime ||
      card.updatedAt || card.vodTime || card.time
    );
  }

  function toItem(card, cfg, categoryLabel) {
    const vid = String(card.id || "");
    const cover = coverRef(card.vodPic, cfg.picBaseUrl, cfg.imageSecret);
    const publishedAt = cardDate(card);
    const durationSec = parseInt(card.vodDuration, 10) || undefined;
    const plays = parseInt(card.readNumber, 10) || undefined;
    return {
      id: vid,
      title: String(card.title || vid).replace(/\s+/g, " ").trim().slice(0, 200),
      type: "movie",
      cover,
      backdrop: cover,
      tags: categoryLabel ? [categoryLabel] : undefined,
      episodeCount: 1,
      entryEpisodeId: "ep-0",
      durationSec,
      stats: plays ? { plays } : undefined,
      publishedAt,
      updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
    };
  }

  async function searchPage(params, page, categoryLabel, ctx) {
    const ck = JSON.stringify(params);
    const hit = listCache.get(ck);
    if (hit && Date.now() - hit.t < 180000) return hit.v;
    const cfg = await getConfig(ctx);
    const res = await apiCall("post", "cms/vod/search", "params", params, ctx);
    if (!res || res.code !== "0000") {
      throw new hg.PluginError(
        "UPSTREAM_ERROR",
        (res && res.message) || "主播视频列表加载失败，请稍后重试"
      );
    }
    const data = Array.isArray(res.data) ? res.data : [];
    const total = typeof res.total === "number" ? res.total : data.length;
    const items = data
      .filter((c) => c && c.id && !isExcluded(c))
      .map((c) => toItem(c, cfg, categoryLabel));
    const v = {
      items,
      next: page * PAGE_SIZE < total ? String(page + 1) : null,
      total: total || undefined,
    };
    listCache.set(ck, { t: Date.now(), v });
    return v;
  }

  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }

  async function catalogList(catId, page, ctx) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    if (!cat) {
      throw new hg.PluginError("INVALID_ARGUMENT", "主播视频没有分类 " + catId);
    }
    return searchPage({
      groupId: 1,
      groupIds: cat.gid,
      keyword: "",
      keywordType: 1,
      page,
      pageSize: PAGE_SIZE,
      sortType: 2,
      explore: false,
    }, page, cat.label, ctx);
  }

  async function fetchDetail(vid, ctx, fresh) {
    const hit = detailCache.get(vid);
    if (!fresh && hit && Date.now() - hit.t < 120000) return hit.v;
    const res = await apiCall(
      "get", "cms/vod/detail/" + vid, "params", { needCdnAuth: true }, ctx
    );
    if (!res) throw new hg.PluginError("UPSTREAM_ERROR", "详情请求失败，请稍后重试");
    if (res.code === "FAT20001") {
      throw new hg.PluginError("NOT_FOUND", "未找到该影片");
    }
    if (res.code !== "0000") {
      throw new hg.PluginError("UPSTREAM_ERROR", res.message || "服务器开小差了");
    }
    const vod = res.result && res.result.vod;
    if (!vod || !vod.title) {
      throw new hg.PluginError("NOT_FOUND", "未找到该影片");
    }
    if (isExcluded(vod)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一个");
    }
    detailCache.set(vid, { t: Date.now(), v: vod });
    return vod;
  }

  function playAddr(vod) {
    const full = vod && vod.vodFullPlayUrl;
    if (Array.isArray(full) && full[0] && full[0].addr) return String(full[0].addr);
    return "";
  }

  async function mediaDetail(vid, ctx) {
    const cfg = await getConfig(ctx);
    const vod = await fetchDetail(vid, ctx, false);
    const cover = coverRef(vod.vodPic, cfg.picBaseUrl, cfg.imageSecret);
    const groupNames = (vod.group_names || [])
      .filter((g) => g && g.groupName && !EXCLUDE_GROUPS[g.id])
      .map((g) => g.groupName);
    const tags = Array.isArray(vod.tags)
      ? vod.tags.filter((t) => typeof t === "string" && t)
      : [];
    const publishedAt = cardDate(vod);
    const parts = [];
    if (publishedAt) {
      parts.push(
        "更新：" +
          new Date(publishedAt + 8 * 3600 * 1000).toISOString().slice(0, 10)
      );
    }
    if (groupNames.length) parts.push("分类：" + groupNames.join("、"));
    if (tags.length) parts.push("标签：" + tags.join("、"));
    if (!playAddr(vod)) {
      throw new hg.PluginError("CONTENT_LOCKED", "主播视频该影片暂无播放源");
    }
    const title = String(vod.title || vid).replace(/\s+/g, " ").trim().slice(0, 200);
    return {
      id: vid,
      title,
      type: "movie",
      cover,
      backdrop: cover,
      description: parts.join("\n").slice(0, 5000) || undefined,
      tags: tags.length ? tags.slice(0, 20) : undefined,
      episodeCount: 1,
      durationSec: parseInt(vod.vodDuration, 10) || undefined,
      stats: parseInt(vod.readNumber, 10)
        ? { plays: parseInt(vod.readNumber, 10) }
        : undefined,
      publishedAt,
      updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      playlists: [
        {
          id: "main",
          label: "正片",
          kind: "main",
          episodes: [{
            id: "ep-0",
            index: 1,
            label: "正片",
            title,
            airDate: publishedAt,
            thumbnail: cover,
          }],
        },
      ],
    };
  }

  async function resolvePlayback(params, ctx) {
    const vid = String((params && params.mediaId) || "").trim();
    if (!/^\d+$/.test(vid)) {
      throw new hg.PluginError("INVALID_ARGUMENT", "主播视频影片 ID 无效");
    }
    const cfg = await getConfig(ctx);
    // addr 带时效路径，播放前现取详情刷新（refresh 强制，普通走短缓存）
    const vod = await fetchDetail(vid, ctx, params && params.reason === "refresh");
    const addr = playAddr(vod);
    if (!addr) {
      throw new hg.PluginError("CONTENT_LOCKED", "主播视频该影片暂无播放源");
    }
    let lineIndex = 0;
    if (params && params.serverId) {
      const sm = /^line-(\d+)$/.exec(String(params.serverId));
      if (sm && cfg.playLines[parseInt(sm[1], 10)]) {
        lineIndex = parseInt(sm[1], 10);
      }
    }
    const line = cfg.playLines[lineIndex];
    const url = /^https?:\/\//i.test(addr) ? addr : String(line.line) + addr;
    const servers = cfg.playLines.map((l, i) => ({
      id: "line-" + i,
      label: String(l.name || "线路" + (i + 1)),
    }));
    return {
      streams: [{
        url,
        kind: "media",
        format: /\.m3u8(?:$|[?#&])/i.test(url) ? "hls" : "progressive",
        label: servers[lineIndex].label,
        serverId: "line-" + lineIndex,
        headers: { "User-Agent": UA, Referer: SITE + "/" },
      }],
      servers: servers.length > 1 ? servers : undefined,
      durationSec: parseInt(vod.vodDuration, 10) || undefined,
    };
  }

  // ---------- 能力 ----------

  return {
    home: {
      async getSections(params, ctx) {
        const latest = await catalogList("latest", 1, ctx);
        const sections = [{
          id: "latest", title: "最新", layout: "row",
          imageAspect: "landscape", items: latest.items.slice(0, 20), more: true,
        }];
        try {
          const hot = await catalogList("5", 1, ctx);
          if (hot.items.length) {
            sections.push({
              id: "5", title: "国产网红主播", layout: "row",
              imageAspect: "landscape", items: hot.items.slice(0, 20), more: true,
            });
          }
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
        }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        return catalogList(String(params.sectionId || "latest"), pageOf(params.cursor), ctx);
      },
    },

    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        return catalogList(String(params.categoryId || "latest"), pageOf(params.cursor), ctx);
      },
    },

    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw) return { items: [], next: null };
        const page = pageOf(params.cursor);
        return searchPage({
          groupId: 1,
          keyword: kw,
          keywordType: 0,
          page,
          pageSize: PAGE_SIZE,
          sortType: 2,
          explore: false,
        }, page, "", ctx);
      },
    },

    media: {
      async getDetail(params, ctx) {
        const vid = String((params && params.id) || "").trim();
        if (!/^\d+$/.test(vid)) {
          throw new hg.PluginError("INVALID_ARGUMENT", "主播视频影片 ID 无效");
        }
        return mediaDetail(vid, ctx);
      },
      resolvePlayback,
      async matchUrl(params) {
        const m = /(?:detail|vod|play)[/\-_](\d+)/i.exec(
          String((params && params.url) || "")
        );
        return m ? { mediaId: m[1], episodeId: "ep-0" } : null;
      },
    },

    endpoints: {
      async list(params, ctx) {
        let bases;
        try {
          bases = await discoverApi(ctx, !!(params && params.refresh));
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          bases = apiBases && apiBases.length ? apiBases : [API_FALLBACK];
        }
        return bases.map((base) => {
          const url = base.replace(/\/$/, "");
          return { id: url.replace("https://", ""), label: url.replace("https://", ""), url };
        });
      },
    },

    // 封面 XOR 解密：首字节为密钥、其余逐字节异或；明文图原样放行。
    // 纯计算不联网，完整资源为单位。
    async transformResource(params) {
      const data = params && params.data;
      if (!data || typeof data.length !== "number" || data.length < 2) {
        return { data, contentType: params && params.contentType };
      }
      const isPlainImage = (b) =>
        (b[0] === 0xff && b[1] === 0xd8) || // jpeg
        (b[0] === 0x89 && b[1] === 0x50) || // png
        (b[0] === 0x47 && b[1] === 0x49) || // gif
        (b.length > 12 && b[8] === 0x57 && b[9] === 0x45) || // webp
        (b.length > 12 && b[4] === 0x66 && b[5] === 0x74); // avif/ftyp
      if (isPlainImage(data)) {
        return { data, contentType: params.contentType };
      }
      const key = data[0];
      const plain = new Uint8Array(data.length - 1);
      for (let i = 1; i < data.length; i++) plain[i - 1] = data[i] ^ key;
      let contentType = "image/jpeg";
      if (plain[0] === 0x89 && plain[1] === 0x50) contentType = "image/png";
      else if (plain[0] === 0x47 && plain[1] === 0x49) contentType = "image/gif";
      else if (plain.length > 12 && plain[8] === 0x57 && plain[9] === 0x45) {
        contentType = "image/webp";
      } else if (plain.length > 12 && plain[4] === 0x66 && plain[5] === 0x74) {
        contentType = "image/avif";
      }
      return { data: plain, contentType };
    },
  };
}
