// 噜噜视频 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 lulu.js（单文件直导入）；
// mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果噜噜视频 v1.0.5 转写（封面解密取 v1.0.3 机制）：Vue SPA 站
// （0z5.0z54a6l.com:50000，渠道 lldydh），接口 /api/v2/* 与
// /api-user/v2/*，响应 data 为 base64url + XOR(key) 加密 JSON，
// 插件内手动解码（不用 atob/unescape 等浏览器全局，宿主引擎没有）。
// 列表/分类/搜索/详情免登录；播放需游客 token（login/fingerprint
// 指纹注册，hg.storage 落盘复用，401 重注册一次）。
// 最新/热门 + 吃瓜/国产/麻豆/传媒/欧美/AV无码/AV中字/三级/动漫共
// 11 分类；AI换脸、探花分类不放，敏感标题/标签在列表和搜索阶段
// 过滤，详情拒绝兜底。AI短剧/直播/短视频/小说漫画未纳入。
// 封面 .enc 为 AES-256-CBC 加密图（固定 key，IV 在文件头 16 字节），
// IV 每图不同、列表时未知，无法用 aes-cbc transform 预先声明；用
// ImageRef transform {type:"plugin"} 由宿主取图后回调
// transformResource 纯计算解密（不预抓、不回 data URI）。
// 播放 play/url 现取签名 m3u8 路径拼视频 CDN，须带站点 Referer+Origin
// （2026-12-23 实测只带 Referer 清单 403，加 Origin 才 200）；
// 自动/720p/480p/720p线路2 用 servers 表达，默认 720p（设置可改）。
// publishedAt 取 createdAt，详情简介带更新日期。自动换线：接口域名
// 逐个试，全挂抓备用入口页解析 __API_URLS__ 新接口域名，成功线路与
// 渠道视频 CDN 落盘记住。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const CHANNEL = "lldydh";
const SITE = "https://0z5.0z54a6l.com:50000";
const COVER_KEY = "H0Z%7n#k$H8*M7xSE^N@8xXZPG*RZ&wY";
const DEFAULT_APIS = [
  "https://920xs.xn--xlq56d.xn--fiqs8s",
  "https://owq.owq7o8l.com:51000",
  "https://v1v.v1vzt7k.com:51000",
  "https://hbb.hbbu8bm.com:51000",
  "https://oql.oqlgw7z.com:51111",
  "https://wdu.wdu1d53.com:51111",
  "https://5xm.5xmgcp0.com:51111",
];
const DEFAULT_VIDEO_CDNS = [
  "https://dnxs2.xn--xlq56d.xn--fiqs8s",
  "https://17p.17p3dy4.com:51888",
  "https://y82.y82q2r6.com:51888",
  "https://bi9.bi9tnv7.com:51888",
  "https://kdu.kdu8maa.com:51666",
  "https://3xd.3xdmjzc.com:51666",
  "https://4aa.4aadvez.com:51666",
];
const IMAGE_CDNS = [
  "https://poxmsbt.xn--zwwa014be7a.xn--fiqs8s",
  "https://bmxsh.xn--qbyw43d.cn",
];
const BOOKMARKS = [
  "https://rbo.rbotgl.com:52000",
  "https://3is.3isl0n.com:51111",
  "https://e50.e50szr.com:51000",
  "https://0z5.0z54a6l.com:50000",
];
const CATEGORIES = [
  { id: "latest", label: "最新" }, { id: "hot", label: "热门" },
  { id: "cate-1", label: "吃瓜", typeId: "1" },
  { id: "cate-2", label: "国产", typeId: "2" },
  { id: "cate-11", label: "麻豆", typeId: "11" },
  { id: "cate-4", label: "传媒", typeId: "4" },
  { id: "cate-5", label: "欧美", typeId: "5" },
  { id: "cate-3", label: "AV无码", typeId: "3" },
  { id: "cate-9", label: "AV中字", typeId: "9" },
  { id: "cate-8", label: "三级", typeId: "8" },
  { id: "cate-7", label: "动漫", typeId: "7" },
];
const BLOCK_LABELS = { "6": 1, "10": 1 }; // AI换脸、探花
const TITLE_BLOCK = /偷拍|探花|学生|校园|校花|萝莉|乱伦|迷奸|强奸|下药|破处|未成年|私拍|泄密|流出|处女|少女|幼女|初中|高中|小学|母子|父女|兄妹|姐弟|师生|猎奇|重口|人兽|AI换脸|换脸|厕拍|约炮|外围|空降|青少年/;
const VARIANTS = [
  { id: "720p", label: "720p 线路1", height: 720 },
  { id: "master", label: "自动 线路1" },
  { id: "720p2", label: "720p 线路2", height: 720 },
  { id: "480p", label: "480p 线路1", height: 480 },
];

export const meta = {
  id: "lulu",
  name: "噜噜视频",
  version: "1.0.0",
  protocol: 1,
  description: "噜噜视频 · 最新/热门+9 分类 · 搜索 · XOR 接口+游客 token 落盘 · 封面宿主解密 · 自动换线",
  kind: "source",
  mature: true,
  linkDomains: ["0z5.0z54a6l.com", "rbotgl.com", "3isl0n.com", "e50szr.com"],
  defaultHeaders: { "User-Agent": UA, Referer: SITE + "/" },
  timeouts: { read: 25, playback: 30, transform: 10 },
  settings: [
    {
      key: "quality",
      type: "select",
      label: "默认播放清晰度",
      default: "720p",
      options: [
        { value: "720p", label: "720p 线路1（默认）" },
        { value: "master", label: "自动 线路1" },
        { value: "720p2", label: "720p 线路2" },
        { value: "480p", label: "480p 线路1（省流量）" },
      ],
    },
  ],
};

// ---------- 编码/AES 工具（不用 atob/unescape 等浏览器全局） ----------
function utf8Bytes(str) {
  const s = String(str);
  const out = [];
  for (let i = 0; i < s.length; i++) {
    let cp = s.charCodeAt(i);
    if (cp >= 0xd800 && cp < 0xdc00 && i + 1 < s.length) {
      const lo = s.charCodeAt(i + 1);
      if (lo >= 0xdc00 && lo < 0xe000) { cp = 0x10000 + ((cp - 0xd800) << 10) + (lo - 0xdc00); i++; }
    }
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
  }
  return out;
}
function utf8String(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i] & 255;
    if (b < 0x80) { out += String.fromCharCode(b); i += 1; }
    else if (b >= 0xc2 && b < 0xe0 && i + 1 < bytes.length) {
      out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f)); i += 2;
    } else if (b >= 0xe0 && b < 0xf0 && i + 2 < bytes.length) {
      out += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f)); i += 3;
    } else if (b >= 0xf0 && b < 0xf5 && i + 3 < bytes.length) {
      let cp = ((b & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f);
      cp -= 0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff)); i += 4;
    } else { out += String.fromCharCode(b); i += 1; }
  }
  return out;
}

// ---------- AES-CBC 加解密（纯 JS：请求体加密、响应/封面解密） ----------
const AES_SBOX = (() => {
  const gfMul = (a, b) => {
    let r = 0;
    while (b) { if (b & 1) r ^= a; a = (a << 1) ^ ((a & 128) ? 0x11b : 0); a &= 255; b >>= 1; }
    return r;
  };
  const sbox = new Array(256);
  for (let i = 0; i < 256; i++) {
    let inv = 0;
    if (i) { inv = 1; for (let n = 0; n < 254; n++) inv = gfMul(inv, i); }
    let s = inv;
    for (let n = 1; n <= 4; n++) s ^= ((inv << n) | (inv >> (8 - n))) & 255;
    sbox[i] = (s ^ 0x63) & 255;
  }
  return sbox;
})();
const AES_INV_SBOX = (() => {
  const inv = new Array(256);
  for (let i = 0; i < 256; i++) inv[AES_SBOX[i]] = i;
  return inv;
})();
function aesRoundKeys(keyBytes) {
  const Nk = keyBytes.length / 4, Nr = Nk + 6;
  const w = keyBytes.slice();
  const rcon = [1,2,4,8,16,32,64,128,27,54];
  for (let i = Nk; i < 4 * (Nr + 1); i++) {
    let t = w.slice((i - 1) * 4, i * 4);
    if (i % Nk === 0) {
      t = [AES_SBOX[t[1]] ^ rcon[i / Nk - 1], AES_SBOX[t[2]], AES_SBOX[t[3]], AES_SBOX[t[0]]];
    } else if (Nk > 6 && i % Nk === 4) {
      t = t.map((b) => AES_SBOX[b]);
    }
    for (let j = 0; j < 4; j++) w.push(w[(i - Nk) * 4 + j] ^ t[j]);
  }
  return { w, Nr };
}
function aesEncryptBlock(block, rk) {
  const s = block.slice();
  const xtime = (a) => ((a << 1) ^ ((a & 128) ? 0x1b : 0)) & 255;
  const addKey = (round) => { for (let i = 0; i < 16; i++) s[i] ^= rk.w[round * 16 + i]; };
  addKey(0);
  for (let round = 1; round <= rk.Nr; round++) {
    for (let i = 0; i < 16; i++) s[i] = AES_SBOX[s[i]];
    const t = s.slice();
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) s[c * 4 + r] = t[((c + r) % 4) * 4 + r];
    if (round < rk.Nr) {
      for (let c = 0; c < 4; c++) {
        const a0=s[c*4],a1=s[c*4+1],a2=s[c*4+2],a3=s[c*4+3];
        s[c*4]   = xtime(a0) ^ (xtime(a1)^a1) ^ a2 ^ a3;
        s[c*4+1] = a0 ^ xtime(a1) ^ (xtime(a2)^a2) ^ a3;
        s[c*4+2] = a0 ^ a1 ^ xtime(a2) ^ (xtime(a3)^a3);
        s[c*4+3] = (xtime(a0)^a0) ^ a1 ^ a2 ^ xtime(a3);
      }
    }
    addKey(round);
  }
  return s;
}
function aesDecryptBlock(block, rk) {
  const s = block.slice();
  const gfMul = (a, b) => {
    let r = 0;
    while (b) { if (b & 1) r ^= a; a = ((a << 1) ^ ((a & 128) ? 0x11b : 0)) & 255; b >>= 1; }
    return r;
  };
  const addKey = (round) => { for (let i = 0; i < 16; i++) s[i] ^= rk.w[round * 16 + i]; };
  addKey(rk.Nr);
  for (let round = rk.Nr; round >= 1; round--) {
    const t = s.slice();
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) s[c * 4 + r] = t[(((c - r) % 4) + 4) % 4 * 4 + r];
    for (let i = 0; i < 16; i++) s[i] = AES_INV_SBOX[s[i]];
    addKey(round - 1);
    if (round > 1) {
      for (let c = 0; c < 4; c++) {
        const a0=s[c*4],a1=s[c*4+1],a2=s[c*4+2],a3=s[c*4+3];
        s[c*4]   = gfMul(a0,14) ^ gfMul(a1,11) ^ gfMul(a2,13) ^ gfMul(a3,9);
        s[c*4+1] = gfMul(a0,9) ^ gfMul(a1,14) ^ gfMul(a2,11) ^ gfMul(a3,13);
        s[c*4+2] = gfMul(a0,13) ^ gfMul(a1,9) ^ gfMul(a2,14) ^ gfMul(a3,11);
        s[c*4+3] = gfMul(a0,11) ^ gfMul(a1,13) ^ gfMul(a2,9) ^ gfMul(a3,14);
      }
    }
  }
  return s;
}
function aesCbcEncrypt(keyBytes, ivBytes, plainBytes) {
  const rk = aesRoundKeys(keyBytes);
  const pad = 16 - (plainBytes.length % 16);
  const data = plainBytes.concat(new Array(pad).fill(pad));
  const out = [];
  let prev = ivBytes.slice();
  for (let off = 0; off < data.length; off += 16) {
    const block = data.slice(off, off + 16).map((b, i) => b ^ prev[i]);
    prev = aesEncryptBlock(block, rk);
    for (const b of prev) out.push(b);
  }
  return out;
}
function aesCbcDecrypt(keyBytes, ivBytes, cipherBytes) {
  if (!cipherBytes || !cipherBytes.length || cipherBytes.length % 16) return null;
  const rk = aesRoundKeys(keyBytes);
  const out = [];
  let prev = ivBytes.slice();
  for (let off = 0; off < cipherBytes.length; off += 16) {
    const block = cipherBytes.slice(off, off + 16);
    const plain = aesDecryptBlock(block, rk);
    for (let i = 0; i < 16; i++) out.push(plain[i] ^ prev[i]);
    prev = block;
  }
  const pad = out[out.length - 1];
  if (pad >= 1 && pad <= 16 && pad <= out.length) {
    let ok = true;
    for (let i = out.length - pad; i < out.length; i++) if (out[i] !== pad) { ok = false; break; }
    if (ok) return out.slice(0, out.length - pad);
  }
  return out;
}



function b64UrlDecode(text) {
  // 手动 base64 解码，不依赖 atob（宿主引擎没有）
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const t = String(text || "").replace(/[\r\n\s]+/g, "")
    .replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  const out = [];
  let buf = 0, bits = 0;
  for (let i = 0; i < t.length; i++) {
    const v = chars.indexOf(t.charAt(i));
    if (v < 0) continue;
    buf = (buf << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); }
  }
  return out;
}
// 响应 data/key XOR 解码（可嵌套）
function xorDecode(obj, depth) {
  if (depth > 8 || obj == null) return obj;
  if (typeof obj === "object" && !Array.isArray(obj) &&
      typeof obj.key === "string" && obj.key && typeof obj.data === "string") {
    const raw = b64UrlDecode(obj.data);
    const key = utf8Bytes(obj.key);
    const plain = raw.map((b, i) => b ^ key[i % key.length]);
    let inner;
    try { inner = JSON.parse(utf8String(plain)); } catch (e) { inner = utf8String(plain); }
    inner = xorDecode(inner, depth + 1);
    if (Object.prototype.hasOwnProperty.call(obj, "code")) {
      return Object.assign({}, obj, { data: inner });
    }
    return inner;
  }
  if (Array.isArray(obj)) return obj.map((x) => xorDecode(x, depth + 1));
  if (typeof obj === "object") {
    const out = {};
    for (const k of Object.keys(obj)) out[k] = xorDecode(obj[k], depth + 1);
    return out;
  }
  return obj;
}

export default function (hg) {
  // ---------- 状态（hg.storage 落盘：接口线路/CDN/token/卡片） ----------
  let state = null;
  let statePromise = null;
  function validBase(u) {
    return typeof u === "string" &&
      /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(:\d{2,5})?$/.test(u);
  }
  async function loadState() {
    if (state) return state;
    if (!statePromise) {
      statePromise = (async () => {
        let s = {};
        try {
          const saved = await hg.storage.get("state");
          if (saved && typeof saved === "object") s = saved;
        } catch (e) { /* 存储不可用用默认 */ }
        let apis = Array.isArray(s.apis) ? s.apis.filter(validBase) : [];
        if (!apis.length) apis = DEFAULT_APIS.slice();
        else apis = apis.concat(DEFAULT_APIS.filter((a) => apis.indexOf(a) < 0));
        // 443 接口域名排最前（小果 v1.0.1 真机教训：带端口线路易被拦）
        const i443 = apis.indexOf(DEFAULT_APIS[0]);
        if (i443 > 0) { apis.splice(i443, 1); apis.unshift(DEFAULT_APIS[0]); }
        const cdns = Array.isArray(s.videoCdns) ? s.videoCdns.filter(validBase) : [];
        state = {
          apis,
          videoCdns: cdns.length ? cdns : DEFAULT_VIDEO_CDNS.slice(),
          token: typeof s.token === "string" ? s.token : "",
          refreshToken: typeof s.refreshToken === "string" ? s.refreshToken : "",
          fingerprint: typeof s.fingerprint === "string" && s.fingerprint ? s.fingerprint : "",
          cards: s.cards && typeof s.cards === "object" ? s.cards : {},
        };
        const current = hg.endpoint && hg.endpoint.current;
        if (current && validBase(current.url) && state.apis.indexOf(current.url) >= 0) {
          state.apis = [current.url].concat(state.apis.filter((a) => a !== current.url));
        }
        return state;
      })();
    }
    return statePromise;
  }
  async function saveState() {
    try { await hg.storage.set("state", state); } catch (e) { /* 忽略 */ }
  }
  async function fingerprint() {
    const st = await loadState();
    if (!st.fingerprint) {
      let h = "";
      for (let i = 0; i < 64; i++) h += "0123456789abcdef"[Math.floor(Math.random() * 16)];
      st.fingerprint = h;
      await saveState();
    }
    return st.fingerprint;
  }

  // ---------- 接口请求 ----------
  async function fetchRaw(method, url, headers, body, ctx, timeoutMs) {
    const res = await hg.http.fetch({
      url,
      method,
      headers,
      body: body == null ? undefined : body,
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(9000, timeoutMs || 6000)),
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
    const data = res && res.data != null ? res.data
      : res && res.body != null ? res.body : "";
    return {
      ok: res && (typeof res.ok === "boolean" ? res.ok : res.status >= 200 && res.status < 300),
      status: res && res.status,
      text: String(data),
    };
  }
  async function apiOnce(base, method, path, params, body, token, ctx, timeoutMs) {
    const qs = Object.assign({ channel: CHANNEL }, params || {});
    const query = Object.keys(qs)
      .map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(qs[k])).join("&");
    const headers = { "User-Agent": UA, Accept: "application/json", Referer: SITE + "/" };
    if (token) headers.Authorization = "Bearer " + token;
    let payload;
    if (method === "POST") {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body || {});
    }
    const res = await fetchRaw(method, base + path + "?" + query,
      headers, payload, ctx, timeoutMs);
    if (!res.ok || !res.text) throw new Error("http " + res.status);
    return xorDecode(JSON.parse(res.text), 0);
  }
  async function login(base, ctx, timeoutMs) {
    const json = await apiOnce(base, "POST", "/api-user/v2/login/fingerprint", null,
      { channel: CHANNEL, fingerPrint: await fingerprint() }, "", ctx, timeoutMs || 8000);
    const data = json && json.data;
    if (!data || !data.accessToken) {
      throw new hg.PluginError("UPSTREAM_ERROR", "噜噜视频游客注册失败，请稍后再试");
    }
    const st = await loadState();
    st.token = String(data.accessToken);
    st.refreshToken = String(data.refreshToken || "");
    await saveState();
    return st.token;
  }
  // 备用入口页解析 __API_URLS__（base64+XOR 内嵌接口域名表）
  async function discoverApis(ctx, deadline) {
    for (const site of BOOKMARKS) {
      if (Date.now() > deadline - 2000) break;
      try {
        const res = await fetchRaw("GET", site + "/home?fulionelu",
          { "User-Agent": UA }, null, ctx, 5000);
        const m = /atob\("([A-Za-z0-9+/=]+)"\)[\s\S]{0,200}?encode\("([^"]+)"\)/.exec(res.text);
        if (!m) continue;
        const raw = b64UrlDecode(m[1]);
        const key = utf8Bytes(m[2]);
        const urls = JSON.parse(utf8String(raw.map((b, i) => b ^ key[i % key.length])));
        if (Array.isArray(urls) && urls.length) {
          return urls.map(String).filter(validBase);
        }
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }
    return [];
  }
  // 接口域名逐个试（单域名 ≤4.5 秒），成功排最前落盘；全挂抓入口页
  // 换新域名再试并刷新渠道视频 CDN。总预算收在 deadline 内。
  async function api(method, path, params, body, needAuth, ctx, budgetMs) {
    const st = await loadState();
    const startedAt = Date.now();
    const budget = budgetMs || 22000;
    const deadline = ctx && typeof ctx.deadline === "number"
      ? Math.min(ctx.deadline, startedAt + budget) : startedAt + budget;
    const slice = () => Math.max(2500, Math.min(4500, deadline - Date.now() - 500));
    let lastErr = null;
    async function attempt(base) {
      let token = needAuth ? st.token : "";
      if (needAuth && !token) token = await login(base, ctx, slice());
      let json = await apiOnce(base, method, path, params, body, token, ctx, slice());
      if (needAuth && json && (json.code === 401 || json.code === 403)) {
        st.token = "";
        await saveState();
        token = await login(base, ctx, slice());
        json = await apiOnce(base, method, path, params, body, token, ctx, slice());
      }
      return json;
    }
    const bases = st.apis.slice();
    for (const base of bases) {
      if (Date.now() > deadline - 2000) break;
      try {
        const json = await attempt(base);
        if (json && json.code === 200) {
          if (st.apis[0] !== base) {
            st.apis = [base].concat(st.apis.filter((x) => x !== base));
            await saveState();
          }
          return json.data;
        }
        lastErr = new Error((json && json.message) || ("code " + (json && json.code)));
        if (json && json.code !== 404 && json.code !== 51) break;
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        lastErr = e;
      }
    }
    if (Date.now() < deadline - 4000) {
      const fresh = (await discoverApis(ctx, deadline - 2000))
        .filter((u) => bases.indexOf(u) < 0);
      for (const base of fresh.slice(0, 3)) {
        if (Date.now() > deadline - 2000) break;
        try {
          const json = await attempt(base);
          if (json && json.code === 200) {
            st.apis = [base].concat(st.apis.filter((x) => x !== base));
            await saveState();
            try {
              const cfg = await apiOnce(base, "GET",
                "/api/v2/home/public/aed/site/channel", null, null, "", ctx, 5000);
              const cdns = cfg && cfg.data && cfg.data.videoUrlCdns;
              if (Array.isArray(cdns) && cdns.length) {
                st.videoCdns = cdns.map(String).filter(validBase);
                await saveState();
              }
            } catch (e) {
              if (e && e.code === "CANCELLED") throw e;
            }
            return json.data;
          }
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          lastErr = e;
        }
      }
    }
    throw new hg.PluginError("NETWORK",
      "噜噜视频接口打不开，请稍后重试" +
      (lastErr ? "（" + String(lastErr.message || lastErr).slice(0, 40) + "）" : ""));
  }

  // ---------- 条目 ----------
  function clean(s) {
    return String(s == null ? "" : s).replace(/<[^>]+>/g, " ")
      .replace(/&#(\d+);/g, (m, d) => String.fromCharCode(Number(d)))
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  function parseTime(v) {
    if (v == null || v === "") return undefined;
    if (typeof v === "number" || /^\d{10,13}$/.test(String(v))) {
      const n = Number(v) < 1e12 ? Number(v) * 1000 : Number(v);
      return n > 0 ? n : undefined;
    }
    const t = Date.parse(String(v).replace(" ", "T") + "+08:00");
    if (isFinite(t) && t > 0) return t;
    const m = /(\d{4}-\d{2}-\d{2})/.exec(String(v));
    if (m) {
      const t2 = Date.parse(m[1] + "T00:00:00+08:00");
      if (isFinite(t2)) return t2;
    }
    return undefined;
  }
  function dateText(ms) {
    if (!ms) return "";
    return new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10);
  }
  function isBlocked(it) {
    if (!it) return true;
    const labels = String(it.label || "").split(",");
    if (labels.some((x) => BLOCK_LABELS[x.trim()])) return true;
    const text = [it.title, it.labelTitles, it.classifyTitles].join(" ");
    return TITLE_BLOCK.test(clean(text));
  }
  function coverUrlOf(thumb) {
    const t = String(thumb || "").trim();
    if (!t) return "";
    if (/^https:\/\//i.test(t)) return t;
    if (/^http:\/\//i.test(t)) return "https://" + t.slice(7);
    return IMAGE_CDNS[0] + "/bucket-01" + (t.charAt(0) === "/" ? t : "/" + t);
  }
  // 封面 ImageRef：.enc 加密图走 plugin transform 宿主回调解密，
  // 明文图（非 .enc）只带头直链，不声明 transform 免得解坏
  function coverRef(value) {
    const url = coverUrlOf(value);
    if (!url) return undefined;
    const ref = { url, headers: { "User-Agent": UA, Referer: SITE + "/" } };
    if (/\.enc(?:$|[?#])/i.test(url)) {
      ref.transform = { type: "plugin", name: "lulu-cover", state: { v: 1 } };
    }
    return ref;
  }
  async function toItems(rawItems, categoryLabel) {
    const st = await loadState();
    const items = [];
    for (const it of rawItems) {
      const vid = String(it.id);
      const cover = coverRef(it.thumb);
      const publishedAt = parseTime(it.createdAt);
      const title = (clean(it.title) || vid).slice(0, 200);
      const item = {
        id: vid,
        title,
        type: "movie",
        cover,
        backdrop: cover,
        episodeCount: 1,
        entryEpisodeId: "ep-1",
        publishedAt,
        updatedAt: publishedAt,
        year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      };
      const tag = categoryLabel || clean(it.labelTitles || "");
      if (tag) item.tags = [tag];
      items.push(item);
      st.cards[vid] = {
        title, cover: coverUrlOf(it.thumb), date: dateText(publishedAt),
        label: clean(it.labelTitles || ""),
      };
    }
    const keys = Object.keys(st.cards);
    while (keys.length > 120) delete st.cards[keys.shift()];
    await saveState();
    return items;
  }
  function listOf(data) { return data && Array.isArray(data.list) ? data.list : []; }
  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }
  async function catalogList(catId, page, ctx) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    if (!cat) throw new hg.PluginError("INVALID_ARGUMENT", "噜噜视频没有分类 " + catId);
    const params = { page, limit: 24, videoType: "long" };
    if (cat.id === "latest") params.type = "last";
    else if (cat.id === "hot") { params.type = "hot"; params.typeId = 0; }
    else { params.type = "cate"; params.typeId = cat.typeId; }
    const data = await api("GET", "/api/v2/home/public/video/list", params, null, false, ctx);
    const raw = listOf(data).filter((it) => it && it.id && !isBlocked(it));
    const items = await toItems(raw, cat.label);
    const hasMore = Number(data && data.total) > page * 24 || raw.length >= 12;
    return { items, next: hasMore ? String(page + 1) : null };
  }

  // ---------- 详情与播放 ----------
  const detailCache = new Map();
  async function fetchDetail(sid, ctx, fresh) {
    const hit = detailCache.get(sid);
    if (!fresh && hit && Date.now() - hit.t < 120000) return hit.v;
    const st = await loadState();
    const saved = st.cards[sid] || {};
    if (TITLE_BLOCK.test(String(saved.title || ""))) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    const info = await api("GET", "/api/v2/home/public/video/long/detail",
      { id: sid }, null, false, ctx, 24000);
    if (!info || !info.id) {
      throw new hg.PluginError("UPSTREAM_CHANGED", "噜噜视频详情加载失败，请刷新重试");
    }
    if (isBlocked(info)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    const out = { info, saved };
    detailCache.set(sid, { t: Date.now(), v: out });
    return out;
  }

  async function mediaDetail(sid, ctx) {
    const { info, saved } = await fetchDetail(sid, ctx, false);
    const st = await loadState();
    const title = (clean(info.title) || saved.title || sid).slice(0, 200);
    const publishedAt = parseTime(info.createdAt) ||
      parseTime(saved.date ? saved.date + "T00:00:00+08:00" : "");
    const coverRaw = coverUrlOf(info.thumb) || saved.cover || "";
    st.cards[sid] = {
      title, cover: coverRaw, date: dateText(publishedAt),
      label: clean(info.labelTitles || ""),
    };
    await saveState();
    const tags = clean(info.classifyTitles || "").split(",").map(clean).filter(Boolean);
    const descParts = [];
    if (publishedAt) descParts.push("更新：" + dateText(publishedAt));
    if (clean(info.content)) descParts.push(clean(info.content));
    if (tags.length) descParts.push("标签：" + tags.join("、"));
    const cover = coverRef(coverRaw);
    return {
      id: sid,
      title,
      type: "movie",
      cover,
      backdrop: cover,
      description: descParts.join("\n").slice(0, 5000) || undefined,
      tags: tags.slice(0, 8),
      episodeCount: 1,
      publishedAt,
      updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      playlists: [
        {
          id: "main",
          label: "正片",
          kind: "main",
          episodes: [
            { id: "ep-1", index: 1, label: "正片", title, airDate: publishedAt, thumbnail: cover },
          ],
        },
      ],
    };
  }

  async function resolvePlayback(params, ctx) {
    const sid = String((params && params.mediaId) || "").trim();
    if (!/^\d+$/.test(sid)) throw new hg.PluginError("INVALID_ARGUMENT", "噜噜视频影片 ID 无效");
    let variantId = params && params.serverId ? String(params.serverId) : "";
    if (!VARIANTS.some((v) => v.id === variantId)) {
      try { variantId = String(hg.settings.get("quality") || "720p"); } catch (e) { variantId = "720p"; }
    }
    if (!VARIANTS.some((v) => v.id === variantId)) variantId = "720p";
    const variant = VARIANTS.filter((v) => v.id === variantId)[0];
    const data = await api("GET", "/api/v2/home/user/video/play/url",
      { id: sid }, null, true, ctx, 26000);
    const rel = variantId === "master" ? data && data.masterUrl
      : variantId === "480p" ? data && data.p480Url
      : data && data.p720Url;
    if (!rel) {
      throw new hg.PluginError("CONTENT_LOCKED", "噜噜视频未取到播放地址，请刷新详情重试");
    }
    const st = await loadState();
    const cdns = st.videoCdns;
    const cdn = variantId === "720p2" && cdns[1] ? cdns[1] : cdns[0];
    const url = /^https?:\/\//i.test(rel) ? String(rel) : cdn + rel;
    let expiresAt;
    const expM = /[?&](?:auth_key|expires|expire|exp|t)=(\d{10})/.exec(url);
    if (expM) {
      const t = parseInt(expM[1], 10) * 1000;
      if (t > Date.now() && t < Date.now() + 7 * 24 * 3600 * 1000) expiresAt = t;
    }
    return {
      streams: [
        {
          url,
          kind: "media",
          format: "hls",
          label: variant.label,
          height: variant.height,
          serverId: variant.id,
          headers: { "User-Agent": UA, Referer: SITE + "/", Origin: SITE },
        },
      ],
      servers: VARIANTS.map((v) => ({ id: v.id, label: v.label })),
      expiresAt,
    };
  }

  // ---------- 封面 transform（宿主取图后回调，纯计算不联网） ----------
  // 格式：IV(16) + AES-256-CBC 密文，固定 key；明文图原样返回。
  async function transformResource(params) {
    const data = params && params.data;
    if (!data || typeof data.length !== "number" || data.length <= 32) {
      return { data, contentType: (params && params.contentType) || "image/jpeg" };
    }
    const bytes = Array.prototype.slice.call(data);
    if (bytes[0] === 0xff && bytes[1] === 0xd8) {
      return { data, contentType: "image/jpeg" };
    }
    const plain = aesCbcDecrypt(utf8Bytes(COVER_KEY), bytes.slice(0, 16), bytes.slice(16));
    if (!plain || plain.length < 100) {
      return { data, contentType: (params && params.contentType) || "image/jpeg" };
    }
    let mime = "";
    if (plain[0] === 0xff && plain[1] === 0xd8) mime = "image/jpeg";
    else if (plain[0] === 0x89 && plain[1] === 0x50) mime = "image/png";
    else if (String.fromCharCode(plain[0], plain[1], plain[2], plain[3]) === "RIFF") mime = "image/webp";
    else if (String.fromCharCode(plain[0], plain[1], plain[2]) === "GIF") mime = "image/gif";
    if (!mime) return { data, contentType: (params && params.contentType) || "image/jpeg" };
    return { data: new Uint8Array(plain), contentType: mime };
  }

  // ---------- 能力 ----------
  return {
    home: {
      async getSections(params, ctx) {
        const latest = await catalogList("latest", 1, ctx);
        const sections = [
          {
            id: "latest", title: "最新", layout: "row",
            imageAspect: "landscape", items: latest.items.slice(0, 20), more: true,
          },
        ];
        try {
          const hot = await catalogList("hot", 1, ctx);
          if (hot.items.length) {
            sections.push({
              id: "hot", title: "热门", layout: "row",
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
        if (!kw || TITLE_BLOCK.test(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        const data = await api("GET", "/api/v2/home/public/video/search",
          { keyword: kw, page, limit: 24, videoType: "long" }, null, false, ctx);
        const raw = listOf(data).filter((it) => it && it.id && !isBlocked(it));
        const items = await toItems(raw, "");
        const hasMore = Number(data && data.total) > page * 24 || raw.length >= 12;
        return { items, next: hasMore ? String(page + 1) : null };
      },
    },

    media: {
      async getDetail(params, ctx) {
        const sid = String((params && params.id) || "").trim();
        if (!/^\d+$/.test(sid)) throw new hg.PluginError("INVALID_ARGUMENT", "噜噜视频影片 ID 无效");
        return mediaDetail(sid, ctx);
      },
      resolvePlayback,
      async matchUrl(params) {
        const m = /\/video\/(\d+)(?:\/|$|\?)/.exec(String((params && params.url) || ""));
        return m ? { mediaId: m[1], episodeId: "ep-1" } : null;
      },
    },

    endpoints: {
      async list(params, ctx) {
        const st = await loadState();
        if (params && params.refresh) {
          try {
            const fresh = await discoverApis(ctx, Date.now() + 14000);
            if (fresh.length) {
              st.apis = fresh.concat(st.apis.filter((a) => fresh.indexOf(a) < 0));
              await saveState();
            }
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
          }
        }
        return st.apis.map((url) => ({
          id: url.replace("https://", ""),
          label: url.replace("https://", ""),
          url,
        }));
      },
    },

    transformResource,
  };
}
