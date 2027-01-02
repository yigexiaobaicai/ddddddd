// 两条官方线路（发布页 daohang.pro 公布：永久 tangxinvlog.app、
// 科学 tangxin01.xyz），同为 Cloudflare，手机直连时慢时通，逐条轮换。
const LINES = ["https://tangxinvlog.app", "https://tangxin01.xyz"];
let siteBaseUrl = LINES[0];
const sourceName = "糖心Vlog";
const userAgent =
  "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36";

// 精选走 /featured/<页>，其余为标签页 /tag/<标签>/<页>。
const categories = [
  { id: "featured", name: "精选" },
  { id: "中文字幕", name: "中文字幕" },
  { id: "剧情", name: "剧情" },
  { id: "人妻", name: "人妻" },
  { id: "制服", name: "制服" },
  { id: "丝袜", name: "丝袜" },
  { id: "主播", name: "主播" },
  { id: "偷情", name: "偷情" },
  { id: "国产", name: "国产" },
];

// 疑似未成年向标题一律过滤，不进列表/搜索。
const blockedTitle = /未成年|萝莉|幼女|少女|高中生|初中生|学生|学妹|校园|偷拍|探花|乱伦|强奸|迷奸|泄密|换脸|\bJK\b/i;
const blockedTags = ["萝莉","少女","jk","学生","学妹","乱伦","偷拍","强奸"];

function findCategory(id) {
  if (id && typeof id === "object") id = id.id || id.name || id.value;
  if (id == null || id === "" || id === "全部" || id === "all" || id === "ALL") return categories[0];
  return categories.find((entry) => entry.id === id || entry.name === id);
}

function checkPage(page) {
  if (!Number.isInteger(page) || page < 1 || page > 100000) {
    throw new Error("糖心Vlog页码无效");
  }
}

function getOnce(base, path, timeoutMs) {
  const headers = { "User-Agent": userAgent, Accept: "*/*", "Accept-Encoding": "identity", Referer: base + "/" };
  const res = host.fetch({ method: "GET", url: base + path, headers, followRedirects: true, timeoutMs });
  const body = res && res.body != null ? String(res.body) : "";
  if (!body || (res && res.status >= 400)) throw new Error(base + " 状态" + (res && res.status));
  return body;
}

// 多线路轮换：上次通的线路排最前，每条限时试，总预算内必返回或报错；
// validate 认内容标记，Cloudflare 验证页/空壳当失败换下一条。
function get(path, opts) {
  opts = opts || {};
  const deadline = Date.now() + (opts.budgetMs || 11000);
  const st = readState();
  const order = LINES.slice().sort((a, b) => (b === st.goodLine) - (a === st.goodLine));
  const errors = [];
  for (const base of order) {
    const remain = deadline - Date.now();
    if (remain < 1500) break;
    try {
      const body = getOnce(base, path, Math.min(opts.perMs || 5000, remain));
      if (opts.validate && !opts.validate(body)) throw new Error(base + " 内容异常");
      siteBaseUrl = base;
      if (st.goodLine !== base) { st.goodLine = base; saveState(); }
      return body;
    } catch (e) { errors.push(String(e && e.message || e)); }
  }
  throw new Error("糖心Vlog两条线路都没通（" + errors.join("；") + "），关代理直连可能被墙，换流量或开代理再试");
}

// 黑名单来自 2MB 搜索索引，首开串行拉它会超宿主时限（v1.0.1 真机
// context deadline exceeded）。改为：列表先拉，黑名单只在总预算内限时
// 尝试，超时/失败先用标题过滤出列表，缓存靠后续页面与搜索增量补齐。
const DENY_FRESH_MS = 86400000;
const DENY_RETRY_MS = 300000;
let denyCache = null;
let denyState = null;
function readState() {
  if (denyState) return denyState;
  let st = {};
  try { st = JSON.parse(host.loadState("state") || "{}") || {}; } catch (e) {}
  denyState = {
    deny: Array.isArray(st.deny) ? st.deny : [],
    denyAt: st.denyAt || 0,
    denyTryAt: st.denyTryAt || 0,
    goodLine: LINES.includes(st.goodLine) ? st.goodLine : "",
  };
  denyCache = new Set(denyState.deny);
  return denyState;
}
function saveState() {
  try { host.saveState("state", JSON.stringify(denyState)); } catch (e) {}
}
function buildDeny(index) {
  const deny = [];
  for (const row of index) {
    if (!Array.isArray(row)) continue;
    const tags = Array.isArray(row[3]) ? row[3].map((t) => String(t).toLowerCase()) : [];
    if (blockedTitle.test(row[1] || "") || tags.some((t) => blockedTags.includes(t))) deny.push(row[0]);
  }
  const st = readState();
  st.deny = deny; st.denyAt = Date.now(); st.denyTryAt = Date.now();
  denyCache = new Set(deny);
  saveState();
  return denyCache;
}
function rememberDeny(sourceId) {
  const st = readState();
  if (!denyCache.has(sourceId)) { denyCache.add(sourceId); st.deny.push(sourceId); saveState(); }
}

const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function clean(text) {
  return String(text || "").replace(/<[^>]*>/g, "")
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#x[0-9a-fA-F]+|#\d+);/g, (raw, key) => {
      if (key[0] !== "#") return entities[key];
      const code = key[1] === "x" ? parseInt(key.slice(2), 16) : Number(key.slice(1));
      return code <= 0x10ffff ? String.fromCodePoint(code) : raw;
    })
    .replace(/\s+/g, " ").trim();
}

function extract(body, pattern) {
  const match = body.match(pattern);
  return match ? clean(match[1]) : "";
}

function listedDrama(sourceId, title, cover, remark, categoryName) {
  if (!/^https:\/\/t\.5gcdn\.xyz\//.test(cover)) {
    cover = "https://t.5gcdn.xyz/videos/" + sourceId + "/cover.jpg";
  }
  return {
    id: host.dramaId(sourceId),
    source: host.source,
    sourceId,
    title,
    name: title,
    channelName: sourceName,
    categoryName: categoryName || "精选",
    cover,
    coverUrl: cover,
    remark: remark || "",
  };
}

function parseListItems(body, categoryName, deny) {
  const items = [];
  const seen = new Set();
  const cards = /<article class="card"[^>]*>([\s\S]*?)<\/article>/g;
  for (const [, card] of body.matchAll(cards)) {
    const idMatch = card.match(/href="\/v\/([A-Za-z0-9]+)\/"/);
    if (!idMatch || seen.has(idMatch[1])) continue;
    const title = extract(card, /<h3 class="title"[^>]*>\s*<a[^>]*>([\s\S]*?)<\/a>/)
      || extract(card, /<img[^>]*\balt="([^"]*)"/);
    if (!title || blockedTitle.test(title) || (deny && deny.has(idMatch[1]))) continue;
    const cover = extract(card, /<img[^>]*\bsrc="([^"]+)"/);
    const author = extract(card, /<a class="nickname"[^>]*>([\s\S]*?)<\/a>/).replace(/^@/, "");
    const duration = extract(card, /<span class="duration"[^>]*>([\s\S]*?)<\/span>/);
    const remark = [author, duration].filter(Boolean).join(" · ");
    items.push(listedDrama(idMatch[1], title, cover, remark, categoryName));
    seen.add(idMatch[1]);
  }
  return items;
}

module.exports = {
  validCategory(category) {
    return Boolean(findCategory(category));
  },

  categories() {
    return categories;
  },

  catalogPage(page, category) {
    checkPage(page);
    const entry = findCategory(category);
    if (!entry) throw new Error("糖心Vlog内容分类无效");
    let path;
    if (entry.id === "featured") {
      path = page > 1 ? "/featured/" + page : "/featured/";
    } else {
      path = "/tag/" + encodeURIComponent(entry.id) + "/" + (page > 1 ? page : "");
    }
    // 列表只发一个请求（多线路轮换），黑名单绝不堵列表：
    // 只用已落盘的名单+标题过滤，名单靠搜索/详情增量补。
    const body = get(path, { budgetMs: 11000, perMs: 5500, validate: (b) => b.includes('class="card"') });
    const items = parseListItems(body, entry.name, readState() && denyCache);
    return { items, hasMore: items.length >= 20 };
  },

  search(page, query) {
    checkPage(page);
    query = String(query || "").trim();
    if (!query || query.length > 256) throw new Error("糖心Vlog搜索关键词无效");
    // 站内搜索走静态索引：[id, 标题, 作者, [标签], 时长, 简介]
    let index;
    try {
      index = JSON.parse(get("/search-index.json", { budgetMs: 12000, perMs: 9000, validate: (b) => b.trimStart().startsWith("[") }));
    } catch (failure) {
      throw new Error("糖心Vlog搜索索引请求或解析失败");
    }
    if (!Array.isArray(index)) throw new Error("糖心Vlog搜索索引格式异常");
    buildDeny(index); // 搜索已拉到索引，顺带把黑名单缓存补齐
    const needle = query.toLowerCase();
    const hits = [];
    for (const row of index) {
      if (!Array.isArray(row) || typeof row[0] !== "string" || typeof row[1] !== "string") continue;
      const rowTags = Array.isArray(row[3]) ? row[3].map((t) => String(t).toLowerCase()) : [];
      if (blockedTitle.test(row[1]) || rowTags.some((t) => blockedTags.includes(t))) continue;
      const tags = Array.isArray(row[3]) ? row[3] : [];
      const haystack = (row[1] + " " + (row[2] || "") + " " + tags.join(" ")).toLowerCase();
      if (!haystack.includes(needle)) continue;
      const remark = [row[2], row[4]].filter(Boolean).join(" · ");
      hits.push(listedDrama(row[0], clean(row[1]), "", remark, "搜索"));
    }
    const pageSize = 30;
    const start = (page - 1) * pageSize;
    return {
      items: hits.slice(start, start + pageSize),
      hasMore: start + pageSize < hits.length,
    };
  },

  detail(sourceId) {
    if (typeof sourceId !== "string" || !/^[A-Za-z0-9]+$/.test(sourceId)) {
      throw new Error("糖心Vlog视频 ID 无效");
    }
    const path = "/v/" + sourceId + "/";
    const body = get(path, { budgetMs: 11000, perMs: 6000, validate: (b) => /<h1[\s>]/.test(b) });
    const title = extract(body, /<h1\b[^>]*>([\s\S]*?)<\/h1>/);
    if (!title) throw new Error("糖心Vlog详情缺少视频名称");
    if (blockedTitle.test(title)) throw new Error("糖心Vlog该内容不收录");
    const cover = extract(body, /<meta\s[^>]*property="og:image"[^>]*content="([^"]*)"/);
    const date = extract(body, /datetime="(\d{4}-\d{2}-\d{2})"/);
    let desc = extract(body, /<meta\s[^>]*property="og:description"[^>]*content="([^"]*)"/) || title;
    if (date) desc = "更新：" + date + "\n" + desc;
    const author = extract(body, /<a class="nickname"[^>]*>([\s\S]*?)<\/a>/).replace(/^@/, "");
    const tags = [];
    for (const [, raw] of body.matchAll(/href="\/tag\/([^"/]+)\/"/g)) {
      let tag = raw;
      try { tag = decodeURIComponent(raw); } catch (failure) { /* keep raw */ }
      if (tag && !tags.includes(tag)) tags.push(tag);
    }
    if (tags.some((t) => blockedTags.includes(String(t).toLowerCase()))) {
      rememberDeny(sourceId);
      throw new Error("糖心Vlog该内容不收录");
    }
    const chapters = [{
      id: host.chapterId(sourceId, "1"),
      source: host.source,
      title: "播放",
      currentEpisode: 1,
      videoUrl: "tangxin-play://" + sourceId,
      pageUrl: siteBaseUrl + path,
      referer: siteBaseUrl + path,
    }];
    const drama = Object.assign(listedDrama(sourceId, title, cover, author), {
      desc,
      intro: desc,
      tags,
      totalEpisode: 1,
      episodeCount: 1,
    });
    return { drama, chapters };
  },

  resolveMedia(task) {
    const videoUrl = task && task.chapter && task.chapter.videoUrl;
    const key = /^tangxin-play:\/\/([A-Za-z0-9]+)$/.exec(videoUrl || "");
    if (!key) throw new Error("糖心Vlog播放信息无效，请刷新详情");
    const referer = siteBaseUrl + "/v/" + key[1] + "/";
    const url = "https://t.5gcdn.xyz/videos/" + key[1] + "/index.m3u8";
    // CDN 校验站内 Referer，播放头必须经 credentials 传（headers 宿主不读）。
    const headers = { "User-Agent": userAgent, Referer: referer };
    return { url, type: "hls", referer, headers, credentials: { userAgent, referer }, parser: false };
  },
};
