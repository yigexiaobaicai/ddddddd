// 秘圈 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 miquan.js（单文件直导入）；
// mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果秘圈 v1.0.0 转写：Vue SSR 站（miquan8.com，备用 miquan8.site），
// 接口 api-v1.getmiquan.com /app/advance/* + /app/page/detail +
// /app/play/url，请求 HMAC-SHA256 签名（sign/timestamp/nonce 头，
// 密钥在前端包内），游客 token hg.storage 落盘复用、401 重注册一次。
// 最新/热门 + AI短剧/国产/日本有码/日本无码/欧美/动漫/三级片/女同/
// 主播自拍共 11 分类；直播/短视频流未纳入。敏感标题/标签在列表和
// 搜索阶段过滤，详情拒绝兜底。
// 封面 webp 明文图，图床 hvs.djenbage.site 无 Referer 返回 403：
// ImageRef 对象带 UA/Referer 由宿主直取，不预抓、不回 data URI。
// 播放 play/url 现取 m3u8（同域分片+enc.key），带 Referer/UA；
// 多集用 episodes 表达。publishedAt 取 updateTime/createTime，
// 详情简介带更新日期。API 全挂抓站点入口 JS 解析新 api 域名换线。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const SITE = "https://miquan8.com";
const SITE_HOSTS = ["https://miquan8.com", "https://miquan8.site"];
const DEFAULT_API = "https://api-v1.getmiquan.com";
const APP_SECRET = "s2_x8y2z9w4v7u1t3r6";
// id 用 ASCII，apiName 是接口 advance/type 的 type 名
const CATEGORIES = [
  { id: "latest", label: "最新", apiName: "latest" },
  { id: "hot", label: "热门", apiName: "hot" },
  { id: "ai-drama", label: "AI短剧", apiName: "精彩短剧" },
  { id: "domestic", label: "国产", apiName: "国产" },
  { id: "jp-censored", label: "日本有码", apiName: "日本有码" },
  { id: "jp-uncensored", label: "日本无码", apiName: "日本无码" },
  { id: "western", label: "欧美", apiName: "欧美" },
  { id: "anime", label: "动漫", apiName: "动漫" },
  { id: "cat3", label: "三级片", apiName: "三级片" },
  { id: "lesbian", label: "女同", apiName: "女同" },
  { id: "anchor", label: "主播自拍", apiName: "主播自拍" },
];
const TITLE_BLOCK = /偷拍|探花|学生|校园|校花|萝莉|乱伦|迷奸|强奸|下药|破处|未成年|私拍|泄密|处女|少女|幼女|初中|高中|小学|母子|父女|兄妹|姐弟|师生|猎奇|重口|人兽|厕拍|青少年/;

export const meta = {
  id: "miquan",
  name: "秘圈",
  version: "1.0.0",
  protocol: 1,
  description: "秘圈 · 最新/热门+9 分类 · 搜索 · 签名接口+游客 token 落盘 · 封面带 Referer 直链 · 详情更新日期",
  kind: "source",
  mature: true,
  linkDomains: ["miquan8.com", "miquan8.site", "api-v1.getmiquan.com"],
  defaultHeaders: { "User-Agent": UA, Referer: SITE + "/" },
  timeouts: { read: 25, playback: 30 },
};

// ---------- 编码/签名工具（不用 atob/unescape 等浏览器全局） ----------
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
function hexOf(bytes){return bytes.map(b=>(b<16?"0":"")+b.toString(16)).join("");}

// ---------- SHA-256 / HMAC（纯 JS，签名用） ----------
const SHA_K = [
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function sha256(bytes) {
  const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const msg = bytes.slice();
  const bitLen = msg.length * 8;
  msg.push(0x80);
  while (msg.length % 64 !== 56) msg.push(0);
  for (let i = 7; i >= 0; i--) msg.push(Math.floor(bitLen / Math.pow(2, i * 8)) & 255);
  const rotr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;
  for (let off = 0; off < msg.length; off += 64) {
    const w = new Array(64);
    for (let i = 0; i < 16; i++) {
      w[i] = ((msg[off + i * 4] << 24) | (msg[off + i * 4 + 1] << 16) |
        (msg[off + i * 4 + 2] << 8) | msg[off + i * 4 + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = (rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)) >>> 0;
      const s1 = (rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)) >>> 0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = (rotr(e,6) ^ rotr(e,11) ^ rotr(e,25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const t1 = (h + S1 + ch + SHA_K[i] + w[i]) >>> 0;
      const S0 = (rotr(a,2) ^ rotr(a,13) ^ rotr(a,22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const t2 = (S0 + maj) >>> 0;
      h=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0;
    }
    H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
    H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
  }
  const out = [];
  for (const x of H) out.push((x>>>24)&255,(x>>>16)&255,(x>>>8)&255,x&255);
  return out;
}
function hmacSha256(keyBytes, msgBytes) {
  let key = keyBytes.slice();
  if (key.length > 64) key = sha256(key);
  while (key.length < 64) key.push(0);
  const ipad = key.map((b) => b ^ 0x36), opad = key.map((b) => b ^ 0x5c);
  return sha256(opad.concat(sha256(ipad.concat(msgBytes))));
}



export default function (hg) {
  // ---------- 状态（hg.storage 落盘：api 线路/token/卡片） ----------
  let state = null;
  let statePromise = null;
  function validApi(u) {
    return typeof u === "string" && /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(u);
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
        state = {
          api: validApi(s.api) ? s.api : DEFAULT_API,
          token: typeof s.token === "string" ? s.token : "",
          cards: s.cards && typeof s.cards === "object" ? s.cards : {},
        };
        const current = hg.endpoint && hg.endpoint.current;
        if (current && validApi(current.url) && /getmiquan\.com$/.test(current.url)) {
          state.api = current.url;
        }
        return state;
      })();
    }
    return statePromise;
  }
  async function saveState() {
    try { await hg.storage.set("state", state); } catch (e) { /* 忽略 */ }
  }

  // ---------- 接口请求 ----------
  async function fetchRaw(url, headers, ctx, timeoutMs) {
    const res = await hg.http.fetch({
      url,
      method: "GET",
      headers,
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(9000, timeoutMs || 7000)),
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
  function signHeaders(params) {
    const ts = String(Date.now());
    const nonce = Math.random().toString(36).substring(2, 15);
    const sorted = Object.keys(params || {})
      .filter((k) => ["sign", "timestamp", "nonce", "X-App-Id"].indexOf(k) < 0)
      .sort().map((k) => k + "=" + params[k]).join("&");
    const msg = ts + nonce + sorted + APP_SECRET;
    return {
      sign: hexOf(hmacSha256(utf8Bytes(APP_SECRET), utf8Bytes(msg))),
      timestamp: ts, nonce,
    };
  }
  async function apiGetOnce(apiBase, path, params, ctx, timeoutMs) {
    const st = await loadState();
    const qs = Object.keys(params || {})
      .map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(params[k])).join("&");
    const headers = Object.assign({
      "User-Agent": UA, "Content-Type": "application/json;charset=utf-8",
      "X-App-Id": "1002", "X-Client-Type": "H5", Referer: SITE + "/",
    }, signHeaders(params || {}));
    if (st.token) headers["Authorization-app"] = "Bearer " + st.token;
    const res = await fetchRaw(apiBase + path + (qs ? "?" + qs : ""), headers, ctx, timeoutMs);
    if (!res.ok || !res.text) throw new Error("http " + res.status);
    return JSON.parse(res.text);
  }
  async function ensureToken(apiBase, force, ctx, timeoutMs) {
    const st = await loadState();
    if (st.token && !force) return st.token;
    const json = await apiGetOnce(apiBase, "/app/auth/init",
      { cliType: "h5", referrer: "" }, ctx, timeoutMs);
    const token = json && json.data && json.data.token;
    if (!token) throw new hg.PluginError("UPSTREAM_ERROR", "秘圈游客注册失败，请稍后再试");
    st.token = String(token);
    await saveState();
    return st.token;
  }
  // API 全挂时抓站点首页与入口 JS，解析新的 api-*.getmiquan.com 域名
  async function discoverApi(ctx, deadline) {
    for (const site of SITE_HOSTS) {
      if (Date.now() > deadline - 2000) break;
      try {
        const home = await fetchRaw(site + "/", { "User-Agent": UA }, ctx, 5000);
        let m = /https:\/\/(api[a-z0-9-]*\.getmiquan\.com)/.exec(home.text);
        if (m) return "https://" + m[1];
        const entry = /\/assets\/entries\/[A-Za-z0-9_.-]+\.js/.exec(home.text);
        if (!entry) continue;
        const js1 = await fetchRaw(site + entry[0],
          { "User-Agent": UA, Referer: site + "/" }, ctx, 5000);
        m = /https:\/\/(api[a-z0-9-]*\.getmiquan\.com)/.exec(js1.text);
        if (m) return "https://" + m[1];
        const chunks = js1.text.match(/assets\/chunks\/[A-Za-z0-9_.-]+\.js/g) || [];
        for (const c of chunks.slice(0, 8)) {
          if (Date.now() > deadline - 2000) break;
          try {
            const r = await fetchRaw(site + "/" + c,
              { "User-Agent": UA, Referer: site + "/" }, ctx, 4000);
            m = /https:\/\/(api[a-z0-9-]*\.getmiquan\.com)/.exec(r.text);
            if (m) return "https://" + m[1];
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
          }
        }
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }
    return "";
  }
  // 当前 API 排最前，401 重注册一次，全挂抓站解析新 API 再试；总预算收在 deadline 内
  async function api(path, params, ctx, budgetMs) {
    const st = await loadState();
    const startedAt = Date.now();
    const budget = budgetMs || 22000;
    const deadline = ctx && typeof ctx.deadline === "number"
      ? Math.min(ctx.deadline, startedAt + budget) : startedAt + budget;
    const remain = () => Math.max(2000, Math.min(8000, deadline - Date.now() - 500));
    let lastErr = null;
    async function attempt(apiBase) {
      if (!st.token) await ensureToken(apiBase, false, ctx, remain());
      let json = await apiGetOnce(apiBase, path, params, ctx, remain());
      if (json && (json.code === 401 || (json.code === 500 && json.msg === "用户不存在"))) {
        st.token = "";
        await ensureToken(apiBase, true, ctx, remain());
        json = await apiGetOnce(apiBase, path, params, ctx, remain());
      }
      return json;
    }
    try {
      const json = await attempt(st.api);
      if (json && json.code === 200) return json;
      lastErr = new Error((json && json.msg) || ("code " + (json && json.code)));
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
      lastErr = e;
    }
    if (Date.now() < deadline - 4000) {
      const fresh = await discoverApi(ctx, deadline - 2000);
      if (fresh && fresh !== st.api) {
        try {
          const json = await attempt(fresh);
          if (json && json.code === 200) {
            st.api = fresh;
            await saveState();
            return json;
          }
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          lastErr = e;
        }
      }
    }
    throw new hg.PluginError("NETWORK",
      "秘圈接口打不开，请稍后重试" +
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
    const text = [it.title, it.tag,
      Array.isArray(it.tags) ? it.tags.join("#") : "", it.type].join(" ");
    return TITLE_BLOCK.test(clean(text));
  }
  function coverUrlOf(value) {
    const u = String(value || "").trim();
    if (!u) return "";
    if (/^https:\/\//i.test(u)) return u;
    if (/^http:\/\//i.test(u)) return "https://" + u.slice(7);
    if (u.indexOf("//") === 0) return "https:" + u;
    if (u.charAt(0) === "/") return SITE + u;
    return "";
  }
  // 封面 ImageRef：明文 webp，图床无 Referer 403，带头由宿主直取
  function coverRef(value) {
    const url = coverUrlOf(value);
    if (!url) return undefined;
    return { url, headers: { "User-Agent": UA, Referer: SITE + "/" } };
  }
  async function toItems(rawItems, categoryLabel) {
    const st = await loadState();
    const items = [];
    for (const it of rawItems) {
      const vid = String(it.id);
      const cover = coverRef(it.coverImage || it.cover || "");
      const publishedAt = parseTime(it.updateTime || it.createTime);
      const title = (clean(it.title) || vid).slice(0, 200);
      const total = Math.max(1, Number(it.totalEpisodes) || 1);
      const item = {
        id: vid,
        title,
        type: total > 1 ? "series" : "movie",
        cover,
        backdrop: cover,
        episodeCount: total,
        entryEpisodeId: "ep-1",
        publishedAt,
        updatedAt: publishedAt,
        year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      };
      const tag = categoryLabel || clean(it.type || "");
      if (tag) item.tags = [tag];
      items.push(item);
      st.cards[vid] = {
        title, cover: coverUrlOf(it.coverImage || it.cover || ""),
        date: dateText(publishedAt), type: clean(it.type || ""),
        episodic: Number(it.isEpisodic) || 0, total,
      };
    }
    const keys = Object.keys(st.cards);
    while (keys.length > 120) delete st.cards[keys.shift()];
    await saveState();
    return items;
  }
  function rowsOf(json) { return json && Array.isArray(json.rows) ? json.rows : []; }
  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }
  async function catalogList(catId, page, ctx) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    if (!cat) throw new hg.PluginError("INVALID_ARGUMENT", "秘圈没有分类 " + catId);
    let json;
    if (cat.id === "latest" || cat.id === "hot") {
      json = await api("/app/advance/top-nav", { name: cat.apiName, page, size: 24 }, ctx);
    } else {
      json = await api("/app/advance/type", { name: cat.apiName, page, size: 24 }, ctx);
    }
    const raw = rowsOf(json).filter((it) => it && it.id && !isBlocked(it));
    const items = await toItems(raw, cat.label);
    const hasMore = Number(json && json.total) > page * 24 || raw.length >= 12;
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
    const json = await api("/app/page/detail", { id: sid }, ctx, 24000);
    const data = json && json.data;
    const info = data && data.detail;
    if (!info) throw new hg.PluginError("UPSTREAM_CHANGED", "秘圈详情加载失败，请刷新重试");
    if (isBlocked(info)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    const out = { data, info, saved };
    detailCache.set(sid, { t: Date.now(), v: out });
    return out;
  }

  async function mediaDetail(sid, ctx) {
    const { data, info, saved } = await fetchDetail(sid, ctx, false);
    const st = await loadState();
    const title = (clean(info.title) || saved.title || sid).slice(0, 200);
    // detail 本身无日期，从相关推荐里同 id 条目或列表卡片取更新日期
    let publishedAt = parseTime(saved.date ? saved.date + "T00:00:00+08:00" : "");
    if (!publishedAt && Array.isArray(data.items)) {
      for (const sec of data.items) {
        const hit = (sec.data || []).filter((x) => String(x.id) === sid)[0];
        if (hit) { publishedAt = parseTime(hit.updateTime || hit.createTime); break; }
      }
    }
    const coverRaw = coverUrlOf(info.coverImage || "") || saved.cover || "";
    const total = Math.max(1, Number(info.totalEpisodes) || saved.total || 1);
    const episodic = Number(info.isEpisodic) || saved.episodic || 0;
    st.cards[sid] = {
      title, cover: coverRaw, date: dateText(publishedAt),
      type: clean(info.type || ""), episodic, total,
    };
    await saveState();
    const tags = (Array.isArray(info.tags) ? info.tags : []).map(clean).filter(Boolean);
    const descParts = [];
    if (publishedAt) descParts.push("更新：" + dateText(publishedAt));
    if (clean(info.desction || info.description)) {
      descParts.push(clean(info.desction || info.description));
    }
    if (tags.length) descParts.push("标签：" + tags.join("、"));
    const cover = coverRef(coverRaw);
    const episodes = [];
    for (let i = 0; i < total; i++) {
      episodes.push({
        id: "ep-" + (i + 1),
        index: i + 1,
        label: total > 1 ? "第" + (i + 1) + "集" : "正片",
        title,
        airDate: publishedAt,
        thumbnail: cover,
      });
    }
    return {
      id: sid,
      title,
      type: total > 1 ? "series" : "movie",
      cover,
      backdrop: cover,
      description: descParts.join("\n").slice(0, 5000) || undefined,
      tags: tags.slice(0, 8),
      episodeCount: total,
      publishedAt,
      updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      playlists: [{ id: "main", label: "正片", kind: "main", episodes }],
    };
  }

  async function resolvePlayback(params, ctx) {
    const sid = String((params && params.mediaId) || "").trim();
    if (!/^\d+$/.test(sid)) throw new hg.PluginError("INVALID_ARGUMENT", "秘圈影片 ID 无效");
    const epM = /^ep-(\d+)$/.exec(String((params && params.episodeId) || ""));
    const epIndex = epM ? Math.max(0, parseInt(epM[1], 10) - 1) : 0;
    const st = await loadState();
    const saved = st.cards[sid] || {};
    const json = await api("/app/play/url",
      { id: sid, is_episodic: Number(saved.episodic) || 0 }, ctx, 26000);
    const data = json && json.data;
    let url = "";
    if (typeof data === "string") url = data;
    else if (Array.isArray(data)) {
      const hit = data[epIndex] || data[0];
      url = typeof hit === "string" ? hit : String((hit && (hit.url || hit.playUrl)) || "");
    } else if (data && typeof data === "object") {
      url = String(data.url || data.playUrl || "");
    }
    if (!/^https?:\/\//i.test(url)) {
      throw new hg.PluginError("CONTENT_LOCKED", "秘圈未取到播放地址，请刷新详情重试");
    }
    let expiresAt;
    const expM = /[?&](?:auth_key|expires|expire|exp)=(\d{10})/.exec(url);
    if (expM) {
      const t = parseInt(expM[1], 10) * 1000;
      if (t > Date.now() && t < Date.now() + 7 * 24 * 3600 * 1000) expiresAt = t;
    }
    return {
      streams: [
        {
          url,
          kind: "media",
          format: /\.m3u8(?:$|[?#&])/i.test(url) ? "hls" : "progressive",
          label: "正片",
          serverId: "main",
          headers: { "User-Agent": UA, Referer: SITE + "/" },
        },
      ],
      servers: [{ id: "main", label: "线路1" }],
      expiresAt,
    };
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
        const json = await api("/app/advance/search",
          { keyword: kw, page, size: 24 }, ctx);
        const raw = rowsOf(json).filter((it) => it && it.id && !isBlocked(it));
        const items = await toItems(raw, "");
        const hasMore = Number(json && json.total) > page * 24 || raw.length >= 12;
        return { items, next: hasMore ? String(page + 1) : null };
      },
    },

    media: {
      async getDetail(params, ctx) {
        const sid = String((params && params.id) || "").trim();
        if (!/^\d+$/.test(sid)) throw new hg.PluginError("INVALID_ARGUMENT", "秘圈影片 ID 无效");
        return mediaDetail(sid, ctx);
      },
      resolvePlayback,
      async matchUrl(params) {
        const m = /[?&]id=(\d+)/.exec(String((params && params.url) || ""));
        return m ? { mediaId: m[1], episodeId: "ep-1" } : null;
      },
    },

    endpoints: {
      async list(params, ctx) {
        const st = await loadState();
        if (params && params.refresh) {
          try {
            const fresh = await discoverApi(ctx, Date.now() + 12000);
            if (fresh && fresh !== st.api) {
              st.api = fresh;
              await saveState();
            }
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
          }
        }
        const urls = [st.api];
        if (DEFAULT_API !== st.api) urls.push(DEFAULT_API);
        return urls.map((url) => ({
          id: url.replace("https://", ""),
          label: url.replace("https://", ""),
          url,
        }));
      },
    },
  };
}
