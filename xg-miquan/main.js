// 秘圈 MIQUAN — 小果影视站源模块（模块 API 1）
// Vue SSR 站（miquan8.com，备用 miquan8.site），接口 api-v1.getmiquan.com
// /app/advance/* + /app/page/detail + /app/play/url，请求 HMAC-SHA256 签名
// （sign/timestamp/nonce 头，密钥在前端包内），游客 token 落盘复用、401 重注册一次。
// 分类：最新/热门（top-nav）+ AI短剧/国产/日本有码/日本无码/欧美/动漫/
// 三级片/女同/主播自拍（advance/type 按 type 名）；直播/短视频流未纳入。
// 敏感标题/标签（学生/校园/少女/偷拍/探花/乱伦/迷奸等）在列表和搜索阶段过滤，
// 详情拒绝兜底。封面 webp 直链笔盒写法 cover/coverUrl 同一 http 地址；
// 图床 hvs.djenbage.site 无 Referer 返回 403，故声明 cover 能力，
// coverAddress 带 Referer 现抓回 data URI（列表不预抓）；二改不回调时可能空白。
// 播放 m3u8 同域分片+enc.key 相对密钥，resolveMedia 带 Referer/UA 现取 play/url。
// 详情简介显示更新日期。API 全挂时抓站点首页/入口 JS 解析新 api 域名自动换线。

const SOURCE_NAME = "秘圈";
const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const SITE = "https://miquan8.com";
const SITE_HOSTS = ["https://miquan8.com", "https://miquan8.site"];
const DEFAULT_API = "https://api-v1.getmiquan.com";
const APP_SECRET = "s2_x8y2z9w4v7u1t3r6";
const CATEGORIES = [
  ["latest", "最新"], ["hot", "热门"], ["精彩短剧", "AI短剧"],
  ["国产", "国产"], ["日本有码", "日本有码"], ["日本无码", "日本无码"],
  ["欧美", "欧美"], ["动漫", "动漫"], ["三级片", "三级片"],
  ["女同", "女同"], ["主播自拍", "主播自拍"],
].map(([id, name]) => ({ id, name }));
const TITLE_BLOCK = /偷拍|探花|学生|校园|校花|萝莉|乱伦|迷奸|强奸|下药|破处|未成年|私拍|泄密|处女|少女|幼女|初中|高中|小学|母子|父女|兄妹|姐弟|师生|猎奇|重口|人兽|厕拍|青少年/;

function truncate(t, n) { const s = String(t == null ? "" : t).trim(); const c = Array.from(s); return c.length <= n ? s : c.slice(0, n).join("") + "…"; }
function clean(s) {
  return String(s == null ? "" : s).replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (m, d) => String.fromCharCode(Number(d)))
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim();
}
function fmtDate(v) {
  if (v == null || v === "") return "";
  if (typeof v === "number" || /^\d{10,13}$/.test(String(v))) {
    const d = new Date(Number(v) < 1e12 ? Number(v) * 1000 : Number(v));
    if (!isNaN(d.getTime())) return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  const m = /(\d{4}-\d{2}-\d{2})/.exec(String(v));
  return m ? m[1] : "";
}
function utf8Bytes(str){const s=unescape(encodeURIComponent(String(str)));const o=[];for(let i=0;i<s.length;i++)o.push(s.charCodeAt(i)&255);return o;}
function hexOf(bytes){return bytes.map(b=>(b<16?"0":"")+b.toString(16)).join("");}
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
    let [a,b,c,d,e,f,g,h] = H;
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


let stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  let s = {};
  try { const raw = host.loadState("state"); if (raw) s = JSON.parse(raw) || {}; } catch (e) {}
  stateCache = {
    api: typeof s.api === "string" && /^https:\/\//.test(s.api) ? s.api : DEFAULT_API,
    token: typeof s.token === "string" ? s.token : "",
    cards: s.cards && typeof s.cards === "object" ? s.cards : {},
  };
  return stateCache;
}
function saveState() { try { host.saveState("state", JSON.stringify(stateCache)); } catch (e) {} }

function signHeaders(params) {
  const ts = String(Date.now());
  const nonce = Math.random().toString(36).substring(2, 15);
  const sorted = Object.keys(params || {})
    .filter((k) => ["sign", "timestamp", "nonce", "X-App-Id"].indexOf(k) < 0)
    .sort().map((k) => k + "=" + params[k]).join("&");
  const msg = ts + nonce + sorted + APP_SECRET;
  return { sign: hexOf(hmacSha256(utf8Bytes(APP_SECRET), utf8Bytes(msg))), timestamp: ts, nonce };
}
function rawGet(url, headers, timeoutMs, binary) {
  const res = host.fetch({ method: "GET", url, headers, followRedirects: true, timeoutMs: timeoutMs || 7000, binary: !!binary });
  return res || {};
}
function apiGetOnce(apiBase, path, params) {
  const qs = Object.keys(params || {}).map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(params[k])).join("&");
  const st = loadState();
  const headers = Object.assign({
    "User-Agent": UA, "Content-Type": "application/json;charset=utf-8",
    "X-App-Id": "1002", "X-Client-Type": "H5", Referer: SITE + "/",
  }, signHeaders(params || {}));
  if (st.token) headers["Authorization-app"] = "Bearer " + st.token;
  const res = rawGet(apiBase + path + (qs ? "?" + qs : ""), headers, 7000);
  const body = res.body != null ? String(res.body) : "";
  if (res.blocked || res.status < 200 || res.status >= 300 || !body) throw new Error("http " + (res.blocked ? "blocked" : res.status));
  const json = JSON.parse(body);
  return json;
}
function ensureToken(force) {
  const st = loadState();
  if (st.token && !force) return st.token;
  const json = apiGetOnce(st.api, "/app/auth/init", { cliType: "h5", referrer: "" });
  const token = json && json.data && json.data.token;
  if (!token) throw new Error(SOURCE_NAME + "游客注册失败，请稍后再试");
  st.token = String(token); saveState();
  return st.token;
}
// API 全挂时抓站点首页与入口 JS，解析新的 api-*.getmiquan.com 域名
function discoverApi(deadline) {
  for (const site of SITE_HOSTS) {
    if (Date.now() > deadline) break;
    try {
      const home = rawGet(site + "/", { "User-Agent": UA }, 5000);
      const html = home.body != null ? String(home.body) : "";
      let m = /https:\/\/(api[a-z0-9-]*\.getmiquan\.com)/.exec(html);
      if (m) return "https://" + m[1];
      const entry = /\/assets\/entries\/[A-Za-z0-9_.-]+\.js/.exec(html);
      if (!entry) continue;
      const js1 = rawGet(site + entry[0], { "User-Agent": UA, Referer: site + "/" }, 5000);
      const entryJs = js1.body != null ? String(js1.body) : "";
      m = /https:\/\/(api[a-z0-9-]*\.getmiquan\.com)/.exec(entryJs);
      if (m) return "https://" + m[1];
      const chunks = entryJs.match(/assets\/chunks\/[A-Za-z0-9_.-]+\.js/g) || [];
      for (const c of chunks.slice(0, 8)) {
        if (Date.now() > deadline) break;
        try {
          const r = rawGet(site + "/" + c, { "User-Agent": UA, Referer: site + "/" }, 4000);
          m = /https:\/\/(api[a-z0-9-]*\.getmiquan\.com)/.exec(r.body != null ? String(r.body) : "");
          if (m) return "https://" + m[1];
        } catch (e) {}
      }
    } catch (e) {}
  }
  return "";
}
// 总预算约 14 秒：当前 API 排最前，401 重注册一次，全挂抓站解析新 API 再试
function api(path, params) {
  const st = loadState();
  const deadline = Date.now() + 14000;
  let lastErr = null;
  const attempt = (apiBase) => {
    let json = apiGetOnce(apiBase, path, params);
    if (json && (json.code === 401 || (json.code === 500 && json.msg === "用户不存在"))) {
      st.token = ""; saveState();
      const old = st.api; st.api = apiBase;
      try { ensureToken(true); } finally { st.api = old; }
      json = apiGetOnce(apiBase, path, params);
    }
    return json;
  };
  try {
    if (!st.token) ensureToken(false);
    const json = attempt(st.api);
    if (json && json.code === 200) return json;
    lastErr = new Error((json && json.msg) || ("code " + (json && json.code)));
  } catch (e) { lastErr = e; }
  if (Date.now() < deadline) {
    const fresh = discoverApi(deadline);
    if (fresh && fresh !== st.api) {
      try {
        const json = attempt(fresh);
        if (json && json.code === 200) { st.api = fresh; saveState(); return json; }
      } catch (e) { lastErr = e; }
    }
  }
  throw new Error(SOURCE_NAME + "接口打不开：" + String(lastErr && lastErr.message || lastErr).slice(0, 60));
}

function isBlocked(it) {
  if (!it) return true;
  const text = [it.title, it.tag, Array.isArray(it.tags) ? it.tags.join("#") : "", it.type].join(" ");
  return TITLE_BLOCK.test(clean(text));
}
function coverUrlOf(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  let resolved;
  try { resolved = host.resolveUrl(SITE + "/", value.trim()); } catch (e) { return ""; }
  return /^https?:\/\//i.test(resolved) ? resolved : "";
}
function itemToDrama(it, categoryName) {
  const vid = String(it.id);
  const cover = coverUrlOf(it.coverImage || it.cover || "");
  const date = fmtDate(it.updateTime || it.createTime);
  const title = truncate(clean(it.title), 512);
  const drama = {
    id: host.dramaId(vid), source: host.source, sourceId: vid,
    title, name: title, desc: "", intro: "",
    cover, coverUrl: cover,
    channelName: SOURCE_NAME, categoryName: categoryName || clean(it.type || ""),
    remark: date, totalEpisode: Number(it.totalEpisodes) || 1,
  };
  const st = loadState();
  st.cards[vid] = { title, cover, date, type: clean(it.type || ""), episodic: Number(it.isEpisodic) || 0, total: Number(it.totalEpisodes) || 1 };
  const keys = Object.keys(st.cards);
  if (keys.length > 120) delete st.cards[keys[0]];
  saveState();
  return drama;
}
function rowsOf(json) { return json && Array.isArray(json.rows) ? json.rows : []; }
function categoryOf(category) {
  let key = category;
  if (key && typeof key === "object") key = key.id || key.name || "";
  key = String(key == null ? "" : key).trim();
  return CATEGORIES.filter((c) => c.id === key || c.name === key)[0] || CATEGORIES[0];
}
function validCategory(category) {
  if (category == null || category === "") return true;
  const key = String(category).trim();
  return CATEGORIES.some((c) => c.id === key || c.name === key);
}
// 封面图床无 Referer 403：coverAddress 带 Referer 现抓回 data URI，缓存 7 天
function coverDataUri(coverUrl) {
  const url = String(coverUrl || "");
  if (!/^https?:\/\//i.test(url)) return "";
  const key = "coverdata:" + url.replace(/^https?:\/\/[^/]+/, "");
  try { const hit = host.cacheGet(key); if (hit && hit.indexOf("data:") === 0) return hit; } catch (e) {}
  const res = rawGet(url, { "User-Agent": UA, Referer: SITE + "/" }, 8000, true);
  const body = res && res.body;
  if (!body || typeof body.length !== "number" || body.length < 100) return "";
  const bytes = Array.prototype.slice.call(body);
  let mime = "";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) mime = "image/jpeg";
  else if (bytes[0] === 0x89 && bytes[1] === 0x50) mime = "image/png";
  else if (String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === "RIFF") mime = "image/webp";
  else if (String.fromCharCode(bytes[0], bytes[1], bytes[2]) === "GIF") mime = "image/gif";
  if (!mime) return "";
  const dataUri = "data:" + mime + ";base64," + host.base64Encode(bytes);
  try { host.cacheSet(key, dataUri, 7 * 24 * 3600 * 1000); } catch (e) {}
  return dataUri;
}

module.exports = {
  validCategory,
  categories() { return CATEGORIES.map((c) => ({ id: c.id, name: c.name })); },

  catalogPage(page, category) {
    const p = Math.max(1, Number(page) || 1);
    const cat = categoryOf(category || "latest");
    let json;
    if (cat.id === "latest" || cat.id === "hot") {
      json = api("/app/advance/top-nav", { name: cat.id, page: p, size: 24 });
    } else {
      json = api("/app/advance/type", { name: cat.id, page: p, size: 24 });
    }
    const items = rowsOf(json).filter((it) => it && it.id && !isBlocked(it));
    return {
      items: items.map((it) => itemToDrama(it, cat.name)),
      hasMore: Number(json && json.total) > p * 24 || items.length >= 12,
    };
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    const p = Math.max(1, Number(page) || 1);
    const json = api("/app/advance/search", { keyword: kw, page: p, size: 24 });
    const items = rowsOf(json).filter((it) => it && it.id && !isBlocked(it));
    return {
      items: items.map((it) => itemToDrama(it, "")),
      hasMore: Number(json && json.total) > p * 24 || items.length >= 12,
    };
  },

  detail(sourceId) {
    const sid = String(sourceId || "").trim();
    if (!/^\d+$/.test(sid)) throw new Error(SOURCE_NAME + "影片 ID 无效，请返回列表刷新");
    const saved = loadState().cards[sid] || {};
    if (TITLE_BLOCK.test(String(saved.title || ""))) throw new Error("该内容属于不提供的分类，请换一篇");
    const json = api("/app/page/detail", { id: sid });
    const data = json && json.data;
    const info = data && data.detail;
    if (!info) throw new Error(SOURCE_NAME + "详情加载失败，请刷新重试");
    if (isBlocked(info)) throw new Error("该内容属于不提供的分类，请换一篇");
    const title = truncate(clean(info.title) || saved.title || sid, 512);
    // detail 本身无日期，从相关推荐里同 id 条目或列表卡片取更新日期
    let date = saved.date || "";
    if (!date && Array.isArray(data.items)) {
      for (const sec of data.items) {
        const hit = (sec.data || []).filter((x) => String(x.id) === sid)[0];
        if (hit) { date = fmtDate(hit.updateTime || hit.createTime); break; }
      }
    }
    const cover = coverUrlOf(info.coverImage || "") || saved.cover || "";
    const total = Math.max(1, Number(info.totalEpisodes) || saved.total || 1);
    const episodic = Number(info.isEpisodic) || saved.episodic || 0;
    const st = loadState();
    st.cards[sid] = { title, cover, date, type: clean(info.type || ""), episodic, total };
    saveState();
    const tags = (Array.isArray(info.tags) ? info.tags : []).map(clean).filter(Boolean);
    const descParts = [];
    if (date) descParts.push("更新：" + date);
    if (clean(info.desction || info.description)) descParts.push(clean(info.desction || info.description));
    if (tags.length) descParts.push("标签：" + tags.join("、"));
    const desc = descParts.join("\n");
    const drama = {
      id: host.dramaId(sid), source: host.source, sourceId: sid,
      title, name: title, desc, intro: desc, cover, coverUrl: cover,
      channelName: SOURCE_NAME, categoryName: clean(info.type || ""),
      remark: date, totalEpisode: total, episodeCount: total,
    };
    const chapters = [];
    for (let i = 0; i < total; i++) {
      chapters.push({
        id: host.chapterId(sid, String(i + 1)), source: host.source,
        title: total > 1 ? "第" + (i + 1) + "集" : "正片",
        currentEpisode: i + 1,
        videoUrl: "miquan:" + sid + ":" + episodic + ":" + i,
        pageUrl: SITE + "/play?id=" + sid, referer: SITE + "/",
      });
    }
    return { drama, chapters };
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    const url0 = String(chapter.videoUrl || "");
    let url = url0;
    if (url0.indexOf("miquan:") === 0) {
      const parts = url0.split(":");
      const json = api("/app/play/url", { id: parts[1], is_episodic: Number(parts[2]) || 0 });
      const data = json && json.data;
      if (typeof data === "string") url = data;
      else if (Array.isArray(data)) {
        const hit = data[Number(parts[3]) || 0] || data[0];
        url = typeof hit === "string" ? hit : String((hit && (hit.url || hit.playUrl)) || "");
      } else if (data && typeof data === "object") url = String(data.url || data.playUrl || "");
    }
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "未取到播放地址，请刷新详情重试");
    return {
      url,
      type: /\.m3u8(?:$|[?#&])/i.test(url) ? "hls" : undefined,
      referer: SITE + "/",
      headers: { "User-Agent": UA, Referer: SITE + "/" },
      parser: false,
    };
  },

  coverAddress(drama, sourceId) {
    let cover = "";
    if (typeof drama === "string") cover = drama;
    else if (drama) cover = drama.cover || drama.coverUrl || "";
    if (!cover && sourceId) {
      const saved = loadState().cards[String(sourceId)];
      if (saved) cover = saved.cover || "";
    }
    if (!cover) return "";
    if (String(cover).indexOf("data:") === 0) return String(cover);
    try { return coverDataUri(cover) || cover; } catch (e) { return cover; }
  },
};
