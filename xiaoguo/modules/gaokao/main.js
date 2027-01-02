// 高考模拟 — 小果影视站源模块（模块 API 1）
// 由 TVBox Python 写源（Butterfly，2026-12-03）转写。
// 域名发现：DOMAIN_API 返回 data/blackdomain，过滤 cloudfront 与 lld 前缀，
// 8 个 BACKUP_DOMAINS 兜底，/api/setapp.php 校验线路。
// 游客 token：仅详情需要（列表/搜索/封面不注册，避免限流）；token 与
// channel/线路/域名缓存全部 saveState 落盘，模块重载复用，不重复注册。
// 分类：原 52 个只保留 23 个成年自愿向，未成年暗示/非自愿/乱伦/霸凌/
// 网暴/重口猎奇及拿不准的（探花大神、小马）全部排除。
// 封面：cloudfront 明文图（实测 jpeg、okhttp UA 200），coverAddress 按
// GetAV 成功写法预抓+格式嗅探（含 avif）转 data URI，失败回退原 URL。
// 更新日期：列表/详情均有 vod_time_add（秒级时间戳，入库时间），详情简介顶部显示。
// 播放：详情 vod_play_url 明文 m3u8（cloudfront，分片同域相对路径），
// resolveMedia 直给 hls 对象，失败兜底原地址。

const SOURCE_NAME = "高考模拟";
const UA =
  "Mozilla/5.0 (Linux; Android 11; Pixel 4 Build/QQ3A.200805.001; wv) " +
  "AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 " +
  "Chrome/131.0.6778.100 Mobile Safari/537.36 uni-app Html5Plus/1.0 (Immersed/24.0)";
const DOMAIN_API = "https://lwncnss3api.cc/api/getapi.php";
const CHANNEL_CODES = ["", "default", "test", "vbtqg9d8"];
const DEAD_PATTERNS = ["cloudfront.net"];
const DEAD_PREFIXES = ["lld"];
const BACKUP_DOMAINS = [
  "ldngksapi.cc",
  "lagh23ksapi.cc",
  "ldagwhdgpi.cc",
  "lwetasdf3api.cc",
  "lwasga289api.cc",
  "lw2wthchhaapi.cc",
  "lwncnss3api.cc",
  "lw23412gaapi.cc",
];
const REG_GAP_MS = 1200;
const REG_TRY = 5;
const DOMAIN_CACHE_MS = 3600 * 1000;

// 保留 23 个（顺序：热点类在前）
const CATEGORIES = [
  "最新热点", "独家精选", "热门大瓜", "明星黑幕", "领导干部",
  "主播大秀", "原创自拍", "反差母狗", "反差母犬", "勾引搭讪",
  "绿帽抓奸", "换妻Club", "车震野战", "户外露出", "淫荡孕妇",
  "人妖伪娘", "百合", "自慰", "丝袜", "足交", "内射",
  "SM捆绑", "Cospaly",
].map((name) => ({ id: name, name }));

function validCategory(category) {
  if (category == null || category === "" || category === "all") return true;
  return CATEGORIES.some((c) => c.id === String(category));
}

function truncate(text, limit) {
  const s = String(text == null ? "" : text).trim();
  const chars = Array.from(s);
  return chars.length <= limit ? s : chars.slice(0, limit).join("") + "…";
}

// ---------- 持久状态（token/线路/域名，模块重载复用） ----------

let stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  let s = {};
  try {
    const raw = host.loadState("state");
    if (raw) s = JSON.parse(raw) || {};
  } catch (e) { /* 忽略 */ }
  stateCache = {
    token: s.token || "",
    channelIdx: s.channelIdx || 0,
    lastReg: s.lastReg || 0,
    base: s.base || "",
    domains: Array.isArray(s.domains) ? s.domains : [],
    domainsAt: s.domainsAt || 0,
  };
  return stateCache;
}
function saveState() {
  try { host.saveState("state", JSON.stringify(stateCache)); } catch (e) { /* 忽略 */ }
}

// ---------- 请求 ----------

function httpReq(method, url, formData, timeoutMs) {
  const headers = { "User-Agent": UA, Connection: "Keep-Alive" };
  let body;
  if (formData) {
    headers["Content-Type"] = "application/x-www-form-urlencoded; charset=UTF-8";
    body = Object.keys(formData)
      .map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(formData[k] == null ? "" : formData[k]))
      .join("&");
  }
  const res = host.fetch({
    method,
    url,
    headers,
    body,
    followRedirects: true,
    timeoutMs: timeoutMs || 8000,
  });
  const status = res && typeof res.status === "number" ? res.status : 0;
  if (res && res.blocked) throw new Error("请求被拦截（域名未声明？）");
  if (status && (status < 200 || status >= 300)) throw new Error("HTTP " + status);
  return res && res.body != null ? String(res.body) : "";
}

function validDomain(d) {
  if (!d || typeof d !== "string" || d.indexOf(".") < 0) return false;
  const low = d.toLowerCase();
  for (const p of DEAD_PATTERNS) if (low.indexOf(p) > -1) return false;
  for (const p of DEAD_PREFIXES) if (low.indexOf(p) === 0) return false;
  return true;
}

// 域名发现：缓存 1 小时（落盘），失败用 BACKUP_DOMAINS
function discoverDomains(force) {
  const st = loadState();
  if (!force && st.domains.length && Date.now() - st.domainsAt < DOMAIN_CACHE_MS) {
    return st.domains;
  }
  try {
    const body = httpReq("GET", DOMAIN_API, null, 8000);
    const data = JSON.parse(body);
    if (data && data.code === 200) {
      let domains = data.data || [];
      if (typeof domains === "string") {
        try { domains = JSON.parse(domains); } catch (e) { domains = [domains]; }
      }
      if (!Array.isArray(domains)) domains = [String(domains)];
      const blacklist = Array.isArray(data.blackdomain) ? data.blackdomain : [];
      const priority = domains.filter(validDomain);
      const rest = domains.concat(blacklist).filter(
        (d) => validDomain(d) && priority.indexOf(d) < 0
      );
      const merged = [];
      priority.concat(rest).forEach((d) => { if (merged.indexOf(d) < 0) merged.push(d); });
      if (merged.length) {
        st.domains = merged;
        st.domainsAt = Date.now();
        saveState();
        return merged;
      }
    }
  } catch (e) { /* 走兜底 */ }
  const fallback = BACKUP_DOMAINS.slice();
  if (!st.domains.length) {
    st.domains = fallback;
    st.domainsAt = Date.now();
    saveState();
  }
  return st.domains.length ? st.domains : fallback;
}

// 候选线路：上次成功 base 优先，其次发现域名+备用域名（https 优先）
function candidateBases() {
  const st = loadState();
  const domains = [];
  discoverDomains(false).concat(BACKUP_DOMAINS).forEach((d) => {
    if (validDomain(d) && domains.indexOf(d) < 0) domains.push(d);
  });
  const bases = [];
  if (st.base) bases.push(st.base);
  domains.forEach((d) => {
    const b = "https://" + d;
    if (bases.indexOf(b) < 0) bases.push(b);
  });
  return bases.slice(0, 6);
}

// 接口请求：逐线路试，成功记 base；全部失败刷新域名发现再试一轮。
// opts.single=true 时只试当前 base（注册用，避免多线路重复注册）。
function apiRequest(path, formData, opts) {
  const st = loadState();
  let lastError = null;
  for (let round = 0; round < 2; round++) {
    const bases = opts && opts.single && st.base ? [st.base] : candidateBases();
    for (const base of bases) {
      try {
        const body = httpReq("POST", base + path, formData, 8000);
        const json = JSON.parse(body);
        if (!json || typeof json !== "object") throw new Error("接口返回异常");
        if (st.base !== base) { st.base = base; saveState(); }
        return json;
      } catch (e) {
        lastError = e;
        if (st.base === base) { st.base = ""; saveState(); }
      }
    }
    if (round === 0 && !(opts && opts.single)) discoverDomains(true);
    else break;
  }
  throw new Error(
    SOURCE_NAME + "线路不可用，请稍后重试" +
      (lastError && lastError.message ? "（" + lastError.message + "）" : "")
  );
}

// ---------- 游客 token（仅详情；落盘复用，限流退避） ----------

function findFirst(obj, key) {
  if (!obj || typeof obj !== "object") return null;
  if (!Array.isArray(obj) && obj[key] != null && obj[key] !== "") return String(obj[key]);
  const vals = Array.isArray(obj) ? obj : Object.keys(obj).map((k) => obj[k]);
  for (const v of vals) {
    const r = findFirst(v, key);
    if (r != null) return r;
  }
  return null;
}

function rateLimited(body) {
  const msg = body && body.msg ? String(body.msg) : "";
  return msg.indexOf("频繁") > -1 || msg.indexOf("太快") > -1 || msg.indexOf("频率") > -1;
}

function busyWait(ms) {
  // 同步模块无 sleep；注册间隔靠 lastReg 落盘控制，短等待忙等封顶
  const end = Date.now() + Math.min(ms, 3000);
  while (Date.now() < end) { /* 等待注册间隔 */ }
}

function refreshToken() {
  const st = loadState();
  let lastMsg = "";
  for (let i = 0; i < REG_TRY; i++) {
    const gap = REG_GAP_MS - (Date.now() - (st.lastReg || 0));
    if (gap > 0) busyWait(gap);
    const code = CHANNEL_CODES[st.channelIdx % CHANNEL_CODES.length];
    let body = null;
    try {
      body = apiRequest("/api/newreg.php", {
        device: "android",
        ntoken: "",
        channel_code: code,
      }, { single: !!st.base });
    } catch (e) {
      lastMsg = e && e.message ? e.message : "";
    }
    st.lastReg = Date.now();
    saveState();
    if (body) {
      const msg = body.msg ? String(body.msg) : "";
      if (msg.indexOf("暂停注册") > -1 || msg.indexOf("渠道") > -1) {
        st.channelIdx = (st.channelIdx + 1) % CHANNEL_CODES.length;
        st.token = "";
        saveState();
        lastMsg = msg;
        continue;
      }
      if (rateLimited(body)) {
        lastMsg = msg || "注册频繁";
        // 限流：不要连环重试，等待后只再试有限次（REG_TRY 封顶）
        busyWait(Math.min(3000, 1000 * (i + 1)));
        continue;
      }
      let t = "";
      if (body.user && body.user.token) t = String(body.user.token);
      if (!t) t = findFirst(body, "token") || "";
      if (t) {
        st.token = t;
        saveState();
        return t;
      }
      lastMsg = msg || "未返回 token";
    }
  }
  throw new Error(SOURCE_NAME + "游客注册失败" + (lastMsg ? "（" + lastMsg + "）" : "") + "，请稍后再试，不要反复重试");
}

function getToken(force) {
  const st = loadState();
  if (!force && st.token) return st.token;
  return refreshToken();
}

// ---------- 数据 ----------

function fixPic(pic, base) {
  let u = String(pic == null ? "" : pic).trim();
  if (!u) return "";
  if (u.indexOf("//") === 0) return "https:" + u;
  if (/^https?:\/\//i.test(u)) return u;
  if (u.charAt(0) === "/" && base) return base + u;
  return u;
}

function collectItems(obj, out) {
  out = out || [];
  if (!obj || typeof obj !== "object") return out;
  if (Array.isArray(obj)) {
    obj.forEach((x) => collectItems(x, out));
    return out;
  }
  if (obj.vod_id != null && obj.vod_id !== "") {
    const base = loadState().base;
    const pic = obj.vod_pic || obj.vod_img || obj.pic || obj.cover || obj.image || "";
    out.push({
      vod_id: String(obj.vod_id),
      vod_name: String(obj.vod_name || obj.name || ""),
      vod_pic: fixPic(pic, base),
      vod_remarks: String(obj.vod_total_time || obj.vod_remarks || obj.remarks || ""),
      vod_class: String(obj.vod_class || ""),
      vod_time_add: String(obj.vod_time_add || ""),
    });
    return out;
  }
  Object.keys(obj).forEach((k) => collectItems(obj[k], out));
  return out;
}

const listCache = {};
function vlist(vodclass, offset) {
  const ck = vodclass + "@" + offset;
  const hit = listCache[ck];
  if (hit && Date.now() - hit.t < 180000) return hit.v;
  const body = apiRequest("/api/vlist.php", {
    num: String(offset),
    pid: "4",
    area: "全部",
    vodclass,
    vodyear: "全部",
    sort: "1",
    type: "undefined",
  });
  const items = collectItems(body);
  listCache[ck] = { t: Date.now(), v: items };
  return items;
}

function itemToDrama(it, categoryName) {
  const cover = it.vod_pic || "";
  const drama = {
    id: host.dramaId(it.vod_id),
    source: host.source,
    sourceId: it.vod_id,
    title: truncate(it.vod_name || it.vod_id, 512),
    name: truncate(it.vod_name || it.vod_id, 512),
    desc: "",
    intro: "",
    cover,
    coverUrl: cover,
    channelName: SOURCE_NAME,
    categoryName: categoryName || it.vod_class || "",
    remark: it.vod_remarks || "",
    totalEpisode: 1,
  };
  try {
    host.cacheSet("card:" + it.vod_id, JSON.stringify({ title: drama.title, cover, timeAdd: it.vod_time_add || "" }), 30 * 60 * 1000);
  } catch (e) { /* 忽略 */ }
  return drama;
}

function extractPlayUrls(raw) {
  const out = [];
  String(raw == null ? "" : raw).split("#").forEach((part) => {
    let p = part.trim();
    if (p.indexOf("$") > -1) p = p.split("$").pop().trim();
    if (/^https?:\/\//i.test(p) && out.indexOf(p) < 0) out.push(p);
  });
  return out;
}

function findAll(obj, key, out) {
  out = out || [];
  if (!obj || typeof obj !== "object") return out;
  if (Array.isArray(obj)) {
    obj.forEach((x) => findAll(x, key, out));
    return out;
  }
  if (obj[key] != null && obj[key] !== "") out.push(String(obj[key]));
  Object.keys(obj).forEach((k) => findAll(obj[k], key, out));
  return out;
}

const detailCache = {};
function fetchDetail(vid) {
  const hit = detailCache[vid];
  if (hit && Date.now() - hit.t < 300000) return hit.v;
  let body = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const tok = getToken(attempt > 0);
    body = apiRequest("/api/Get_vod_list.php", { id: vid, token: tok, channel: "" });
    const urls = [];
    findAll(body, "vod_play_url").forEach((raw) => {
      extractPlayUrls(raw).forEach((u) => { if (urls.indexOf(u) < 0) urls.push(u); });
    });
    if (urls.length) {
      const data = (body && body.data) || {};
      const out = { body, data, urls };
      detailCache[vid] = { t: Date.now(), v: out };
      return out;
    }
    // 无播放地址可能是 token 失效：清 token 只重试一次
    const st = loadState();
    st.token = "";
    saveState();
  }
  throw new Error(SOURCE_NAME + "未找到该影片或暂无播放地址");
}

// ---------- 封面（GetAV 写法：预抓+嗅探，失败回退原 URL；不触发注册） ----------

function coverMime(bytes) {
  if (bytes.length > 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (brand.indexOf("avif") === 0 || brand.indexOf("avis") === 0) return "image/avif";
  }
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes.length > 4 && bytes[0] === 0x89 && bytes[1] === 0x50) return "image/png";
  if (bytes.length > 12 && bytes[8] === 0x57 && bytes[9] === 0x45) return "image/webp";
  if (bytes.length > 3 && bytes[0] === 0x47 && bytes[1] === 0x49) return "image/gif";
  return "";
}

const coverCache = {};
const coverCacheKeys = [];
function coverDataUri(url) {
  if (coverCache[url]) return coverCache[url];
  try {
    const res = host.fetch({
      method: "GET",
      url,
      headers: { "User-Agent": UA, Accept: "image/*" },
      followRedirects: true,
      timeoutMs: 8000,
      binary: true,
    });
    const body = res && res.body;
    if (!body || typeof body.length !== "number" || body.length < 100 || body.length > 1500000) return "";
    let mime = coverMime(body);
    if (!mime) {
      if (body[0] === 0x3c) return "";
      mime = "image/jpeg";
    }
    const uri = "data:" + mime + ";base64," + host.base64Encode(body);
    coverCache[url] = uri;
    coverCacheKeys.push(url);
    if (coverCacheKeys.length > 60) delete coverCache[coverCacheKeys.shift()];
    return uri;
  } catch (e) {
    return "";
  }
}

// vod_time_add 秒级时间戳 -> 「更新：YYYY-MM-DD HH:mm」（设备本地时区）
function formatUpdateDate(raw) {
  const n = Number(raw);
  if (!n || !isFinite(n) || n <= 0) return "";
  const ms = n > 1e12 ? n : n * 1000;
  const dt = new Date(ms);
  if (isNaN(dt.getTime())) return "";
  const pad = (x) => (x < 10 ? "0" : "") + x;
  return "更新：" + dt.getFullYear() + "-" + pad(dt.getMonth() + 1) + "-" + pad(dt.getDate()) +
    " " + pad(dt.getHours()) + ":" + pad(dt.getMinutes());
}

// ---------- 模块导出 ----------

module.exports = {
  validCategory,

  categories() {
    return CATEGORIES.map((c) => ({ id: c.id, name: c.name }));
  },

  catalogPage(page, category) {
    const p = Math.max(1, Number(page) || 1);
    const cat = !category || category === "all" ? "最新热点" : String(category);
    if (!validCategory(cat)) throw new Error(SOURCE_NAME + "没有分类 " + category);
    const items = vlist(cat, (p - 1) * 40);
    return {
      items: items.map((it) => itemToDrama(it, cat)),
      hasMore: items.length >= 40,
    };
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    // 照原写源：逐分类拉第一页按标题匹配（只扫保留分类，命中 30 条停）
    const results = [];
    const seen = {};
    for (const cat of CATEGORIES) {
      let items = [];
      try { items = vlist(cat.id, 0); } catch (e) { continue; }
      for (const it of items) {
        if (seen[it.vod_id]) continue;
        if (it.vod_name.toLowerCase().indexOf(kw.toLowerCase()) > -1) {
          seen[it.vod_id] = 1;
          results.push(itemToDrama(it, cat.name));
          if (results.length >= 30) break;
        }
      }
      if (results.length >= 30) break;
    }
    return { items: results, hasMore: false };
  },

  detail(sourceId) {
    const vid = String(sourceId || "").trim();
    if (!vid) throw new Error(SOURCE_NAME + "影片 ID 无效");
    const got = fetchDetail(vid);
    const d = got.data || {};
    let cover = fixPic(d.vod_pic || d.vod_img || d.pic || d.cover || d.image || "", loadState().base);
    let title = String(d.vod_name || d.name || "");
    let timeAdd = String(d.vod_time_add || "");
    if (!cover || !title || !timeAdd) {
      try {
        const cached = host.cacheGet("card:" + vid);
        if (cached) {
          const card = JSON.parse(cached);
          if (!cover) cover = card.cover || "";
          if (!title) title = card.title || "";
          if (!timeAdd) timeAdd = card.timeAdd || "";
        }
      } catch (e) { /* 忽略 */ }
    }
    const updateLine = formatUpdateDate(timeAdd);
    const bodyDesc = String(d.vod_blurb || d.vod_content || d.description || d.desc || "").slice(0, 2000);
    const desc = updateLine ? updateLine + (bodyDesc ? "\n" + bodyDesc : "") : bodyDesc;
    const chapters = got.urls.map((url, i) => ({
      id: host.chapterId(vid, String(i)),
      source: host.source,
      title: got.urls.length > 1 ? "第" + (i + 1) + "集" : "正片",
      currentEpisode: i + 1,
      videoUrl: url,
      pageUrl: loadState().base || "",
      referer: loadState().base || "",
    }));
    const drama = {
      id: host.dramaId(vid),
      source: host.source,
      sourceId: vid,
      title: truncate(title || vid, 512),
      name: truncate(title || vid, 512),
      desc,
      intro: desc,
      cover,
      coverUrl: cover,
      channelName: SOURCE_NAME,
      categoryName: String(d.vod_class || ""),
      remark: String(d.vod_total_time || ""),
      totalEpisode: chapters.length,
      episodeCount: chapters.length,
    };
    return { drama, chapters };
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    let url = String(chapter.videoUrl || "");
    if (!/^https?:\/\//i.test(url)) {
      // 兜底：按 dramaId 现取详情第一条播放地址
      const dramaId = String((task && task.dramaId) || "");
      const prefix = host.source + ":";
      const vid = dramaId.indexOf(prefix) === 0 ? dramaId.slice(prefix.length) : dramaId;
      if (vid) {
        try { url = fetchDetail(vid).urls[0] || ""; } catch (e) { /* 下面统一报错 */ }
      }
    }
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "播放地址无效，请刷新详情");
    const isHls = /\.m3u8(?:$|[?#&])/i.test(url);
    return {
      url,
      type: isHls ? "hls" : undefined,
      referer: loadState().base || undefined,
      headers: { "User-Agent": UA },
      parser: false,
    };
  },

  coverAddress(drama, sourceId) {
    let cover = (drama && (drama.coverUrl || drama.cover)) || "";
    if (!cover && sourceId) {
      try {
        const cached = host.cacheGet("card:" + String(sourceId));
        if (cached) cover = JSON.parse(cached).cover || "";
      } catch (e) { /* 忽略 */ }
    }
    if (!cover) return "";
    if (cover.indexOf("data:") === 0) return cover;
    try {
      return coverDataUri(cover) || cover;
    } catch (e) {
      return cover;
    }
  },
};
