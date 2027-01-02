// 柚子短剧模块 for 小果影视
// 永久域名 youzidj.com，发布页 yzdju.online 自动抓取最新线路；分类全：三大栏目+题材分类+全部标签（动态收割）
var UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";
var SEED_LINES = ["https://youzidj.com", "https://yzdju.cc", "https://yzdju1.lol", "https://yzdju2.lol", "https://yzdju3.lol"];
var PUBLISH_PAGES = ["https://yzdju.online", "https://yzdju1.online", "https://yzdju2.online", "https://yzdju3.online", "https://youzidj.github.io", "https://youziduanju.pages.dev"];
var BASE_TTL = 6 * 60 * 60 * 1000;
var PAGE_TTL = 5 * 60 * 1000;
var CAT_TTL = 12 * 60 * 60 * 1000;

var FALLBACK_CATS = [
  ["dramas", "AI短剧·最新", "/dramas/"],
  ["dramas-popular", "AI短剧·热播", "/dramas/?sort=popular"],
  ["cat-cultivation", "修仙", "/dramas/category/cultivation/"],
  ["cat-wealthy-family", "豪门", "/dramas/category/wealthy-family/"],
  ["cat-urban", "都市", "/dramas/category/urban/"],
  ["cat-costume", "古装", "/dramas/category/costume/"],
  ["cat-family-ethics", "家庭伦理", "/dramas/category/family-ethics/"],
  ["cat-martial-arts", "武侠", "/dramas/category/martial-arts/"],
  ["cat-campus", "校园", "/dramas/category/campus/"],
  ["face", "AI换脸", "/ai-face-swap/"],
  ["adult", "AI成人视频", "/ai-adult/"],
  ["adult-real", "AI真人", "/ai-adult/real/"],
  ["adult-anime", "AI动漫", "/ai-adult/anime/"],
  ["adult-remix", "AI魔改", "/ai-adult/remix/"]
];
var FALLBACK_TAGS = [
  ["hou-gong", "后宫"], ["jie-di", "姐弟"], ["mu-zi", "母子"], ["shu-nu", "熟女"], ["yu-jie", "御姐"],
  ["lu-mao", "绿帽"], ["ren-qi", "人妻"], ["romance", "情感"], ["tiao-jiao", "调教"], ["qun-jiao", "群交"],
  ["kou-jiao", "口交"], ["fu-chou", "复仇"], ["tou-qing", "偷情"], ["qiang-jian", "强奸"], ["xuan-yi", "悬疑"],
  ["qi-huan", "奇幻"], ["yi-neng", "异能"], ["hou-ru", "后入"], ["xiong-mei", "兄妹"], ["xi-tong", "系统"],
  ["fu-nu", "父女"], ["chuan-yue", "穿越"], ["kong-jie", "空姐"], ["ju-ru", "巨乳"], ["yan-she", "颜射"],
  ["bai-hu", "白虎"], ["hu-shi", "护士"], ["feng-man", "丰满"], ["ru-jiao", "乳交"], ["mei-hei", "媚黑"],
  ["zu-jiao", "足交"], ["ming-xing", "明星"], ["nu-pu", "女仆"], ["wang-hong", "网红"], ["gang-jiao", "肛交"],
  ["jiao-shi", "教师"], ["luo-li", "萝莉"], ["ni-xi", "逆袭"], ["chong-sheng", "重生"], ["xiang-cun", "乡村"],
  ["zi-wei", "自慰"], ["meng-chong", "萌宠"], ["mi-shu", "秘书"], ["shi-sheng", "师生"]
];

function nowMs() { return new Date().getTime(); }
function cacheGet(k) { try { return host.cacheGet(k); } catch (e) { return null; } }
function cacheSet(k, v, ttl) { try { host.cacheSet(k, v, ttl); } catch (e) {} }
function decodeEntities(s) {
  return String(s || "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ").trim();
}
function cleanText(s) { return decodeEntities(String(s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")); }

function rawFetch(url, options) {
  options = options || {};
  var headers = { "User-Agent": UA, Accept: options.accept || "text/html,application/xhtml+xml", "Accept-Language": "zh-CN,zh;q=0.9" };
  if (options.referer) headers.Referer = options.referer;
  if (options.origin) headers.Origin = options.origin;
  if (options.cookie) headers.Cookie = options.cookie;
  if (options.json) headers["Content-Type"] = "application/json";
  var res = host.fetch({
    method: options.method || "GET",
    url: url,
    headers: headers,
    body: options.body || undefined,
    followRedirects: true,
    anyStatus: true,
    limit: options.limit || 3 * 1024 * 1024,
    timeoutMs: options.timeoutMs || 15000
  });
  if (!res) throw new Error("站点没有响应");
  return {
    status: typeof res.status === "number" ? res.status : 0,
    body: typeof res.body === "string" ? res.body : String(res.body || ""),
    headers: res.headers || null,
    url: typeof res.url === "string" ? res.url : url
  };
}
function originOf(url) {
  var m = String(url || "").match(/^(https?:\/\/[^\/]+)/i);
  return m ? m[1] : "";
}
function cookieFromHeaders(headers) {
  var out = [];
  if (!headers) return "";
  function take(v) {
    var parts = Array.isArray(v) ? v : [v];
    for (var i = 0; i < parts.length; i++) {
      var pair = String(parts[i] || "").split(";")[0].trim();
      if (pair.indexOf("=") > 0) out.push(pair);
    }
  }
  if (Array.isArray(headers)) {
    for (var i = 0; i < headers.length; i++) {
      var h = headers[i];
      if (h && String(h.name || h.key || "").toLowerCase() === "set-cookie") take(h.value);
    }
  } else {
    for (var k in headers) {
      if (String(k).toLowerCase() === "set-cookie") take(headers[k]);
    }
  }
  return out.join("; ");
}
function mergeCookie(oldCookie, add) {
  var map = {};
  var order = [];
  [oldCookie, add].forEach(function (c) {
    String(c || "").split(";").forEach(function (p) {
      var pair = p.trim();
      var eq = pair.indexOf("=");
      if (eq <= 0) return;
      var name = pair.slice(0, eq);
      if (!map[name]) order.push(name);
      map[name] = pair;
    });
  });
  return order.map(function (n) { return map[n]; }).join("; ");
}

// —— 线路：发布页优先 + 已学域名 + 种子，候选必须过剧集页验证 ——
var ALLOWED_TLDS = ["cc", "com", "net", "cn", "top", "vip", "xyz", "icu", "online", "site", "club", "tv", "io", "org", "me", "ai", "lol", "live", "store", "app", "pro", "fun", "best", "world", "life", "ink", "run", "link", "today", "dev"];
var PUBLISH_HOSTS = ["yzdju.online", "yzdju1.online", "yzdju2.online", "yzdju3.online", "youzidj.github.io", "youziduanju.pages.dev"];
var baseMemo = null;
var probeBodyMemo = null;
var failedLines = {};

function cacheGetJson(key) {
  var raw = cacheGet(key);
  if (!raw) return null;
  if (typeof raw === "string") {
    try { return JSON.parse(raw); } catch (e) { return null; }
  }
  return typeof raw === "object" ? raw : null;
}
function cacheSetJson(key, value, ttl) {
  cacheSet(key, JSON.stringify(value), ttl);
}
function hostnameOf(raw) {
  var value = String(raw || "").trim().replace(/\\\//g, "/");
  if (!value) return "";
  if (value.indexOf("//") === 0) value = "https:" + value;
  if (!/^https?:\/\//i.test(value)) value = "https://" + value.replace(/^\/+/, "");
  var match = value.match(/^https?:\/\/([a-z0-9.-]+)/i);
  var hostname = match ? match[1].toLowerCase().replace(/\.$/, "") : "";
  var labels = hostname.split(".");
  if (labels.length < 2 || hostname.length > 80 || ALLOWED_TLDS.indexOf(labels[labels.length - 1]) < 0) return "";
  for (var i = 0; i < labels.length; i++) {
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(labels[i])) return "";
  }
  return hostname;
}
function candidateLine(raw) {
  var hostname = hostnameOf(raw);
  if (!hostname || (hostname.indexOf("youzidj") < 0 && hostname.indexOf("yzdju") < 0)) return "";
  if (PUBLISH_HOSTS.indexOf(hostname) >= 0) return "";
  var first = hostname.split(".")[0];
  if (["cdn", "img", "image", "static", "api", "hls", "hls-pilot"].indexOf(first) >= 0) return "";
  return "https://" + hostname;
}
function learnedLines() {
  var cached = cacheGetJson("lines:v105");
  var list = cached && cached.list;
  if (!list) {
    var old = cacheGet("lines:v1");
    list = old && old.list;
  }
  if (!list) return [];
  var values = Array.isArray(list) ? list : Object.keys(list).map(function (key) { return list[key]; });
  var out = [];
  values.forEach(function (value) {
    var line = candidateLine(value);
    if (line && out.indexOf(line) < 0) out.push(line);
  });
  return out;
}
function learnLines(values) {
  var found = [];
  (values || []).forEach(function (value) {
    var line = candidateLine(value);
    if (line && found.indexOf(line) < 0) found.push(line);
  });
  if (!found.length) return;
  var merged = found.concat(learnedLines()).filter(function (line, index, list) {
    return list.indexOf(line) === index;
  }).slice(0, 12);
  cacheSetJson("lines:v105", { list: merged, at: nowMs() }, 30 * 24 * 60 * 60 * 1000);
}
function harvestHosts(text, finalUrl) {
  var values = [];
  if (finalUrl) values.push(finalUrl);
  var body = String(text || "").replace(/\\\//g, "/");
  var re = /https?:\/\/[a-z0-9.-]+\.[a-z]{2,24}/gi;
  var match;
  while ((match = re.exec(body)) !== null) values.push(match[0]);
  learnLines(values);
}
function probeLine(origin) {
  try {
    var r = rawFetch(origin + "/dramas/", { timeoutMs: 5000 });
    harvestHosts(r.body, r.url);
    if (r.status === 200 && r.body.indexOf("drama-card") >= 0) {
      probeBodyMemo = { body: r.body, at: nowMs(), origin: originOf(r.url) || origin };
      return true;
    }
    return false;
  } catch (e) { return false; }
}
function harvestLines() {
  var found = [];
  var pagesWithLines = 0;
  for (var i = 0; i < PUBLISH_PAGES.length; i++) {
    try {
      var r = rawFetch(PUBLISH_PAGES[i] + "/", { timeoutMs: 8000 });
      if (r.status !== 200) continue;
      var before = found.length;
      var re = /https?:\/\/[a-z0-9.-]+\.[a-z]{2,24}/gi;
      var m;
      while ((m = re.exec(String(r.body || "").replace(/\\\//g, "/"))) !== null) {
        var line = candidateLine(m[0]);
        if (line && found.indexOf(line) < 0) found.push(line);
      }
      if (found.length > 0) pagesWithLines++;
      if (pagesWithLines >= 2 || found.length >= 8) break;
    } catch (e) {}
  }
  if (found.length) learnLines(found);
  return found;
}
function rememberBase(origin) {
  baseMemo = { origin: origin, at: nowMs() };
  cacheSetJson("base:v105", { origin: origin, at: nowMs() }, 7 * 24 * 60 * 60 * 1000);
  learnLines([origin]);
  return origin;
}
function resolveBase(force, exclude) {
  if (!force && baseMemo && nowMs() - baseMemo.at < BASE_TTL) return baseMemo.origin;
  var cached = cacheGetJson("base:v105");
  if (!cached || !cached.origin) {
    var old = cacheGet("base:v1");
    if (old && old.origin) cached = old;
  }
  var cachedOrigin = cached && cached.origin ? candidateLine(cached.origin) : "";
  if (!force && cachedOrigin && !failedLines[cachedOrigin]) {
    if (nowMs() - (cached.at || 0) < BASE_TTL) {
      baseMemo = { origin: cachedOrigin, at: cached.at };
      return cachedOrigin;
    }
    if (probeLine(cachedOrigin)) return rememberBase(cachedOrigin);
    failedLines[cachedOrigin] = nowMs();
  }
  var candidates = [];
  function addCandidates(list) {
    (list || []).forEach(function (origin) {
      var line = candidateLine(origin);
      if (line && line !== exclude && !failedLines[line] && candidates.indexOf(line) < 0) candidates.push(line);
    });
  }
  // 选新线时先看发布页最新公布，再看已学域名，最后种子。
  addCandidates(harvestLines());
  addCandidates(learnedLines());
  addCandidates(SEED_LINES);
  for (var i = 0; i < candidates.length; i++) {
    if (probeLine(candidates[i])) return rememberBase(candidates[i]);
    failedLines[candidates[i]] = nowMs();
  }
  var fallback = candidates[0] || SEED_LINES[0];
  baseMemo = { origin: fallback, at: nowMs() };
  cacheSetJson("base:v105", { origin: fallback, at: nowMs() }, 60 * 1000);
  return fallback;
}
function invalidateBase() {
  if (baseMemo && baseMemo.origin) failedLines[baseMemo.origin] = nowMs();
  var failed = baseMemo && baseMemo.origin;
  baseMemo = null;
  probeBodyMemo = null;
  cacheSet("base:v105", "", 1);
  return failed;
}

var cookieMemo = "";
function fetchPage(path, cacheKey) {
  if (cacheKey) {
    var cached = cacheGet(cacheKey);
    if (typeof cached === "string" && cached) return cached;
  }
  var base = resolveBase(false);
  if (path === "/dramas/" && probeBodyMemo && probeBodyMemo.origin === base && nowMs() - probeBodyMemo.at < 60000) {
    var probeBody = probeBodyMemo.body;
    probeBodyMemo = null;
    if (cacheKey) cacheSet(cacheKey, probeBody, PAGE_TTL);
    return probeBody;
  }
  var body = null;
  try {
    var r = rawFetch(base + path, { referer: base + "/", cookie: cookieMemo });
    harvestHosts(r.body, r.url);
    if (r.status === 200 && r.body.length > 1000) body = r.body;
  } catch (e) {}
  if (body === null) {
    var failed = invalidateBase();
    base = resolveBase(true, failed);
    var r2 = rawFetch(base + path, { referer: base + "/", cookie: cookieMemo });
    harvestHosts(r2.body, r2.url);
    if (r2.status !== 200) throw new Error("站点返回 HTTP " + r2.status);
    body = r2.body;
  }
  if (cacheKey) cacheSet(cacheKey, body, PAGE_TTL);
  return body;
}

// —— 分类：固定栏目 + 题材/标签动态收割 ——
function dynamicCats() {
  var cached = cacheGetJson("cats:v105");
  if (cached && Array.isArray(cached.list) && cached.list.length && nowMs() - (cached.at || 0) < CAT_TTL) {
    return cached.list;
  }
  var cats = FALLBACK_CATS.slice(0);
  var seen = {};
  cats.forEach(function (cat) { seen[cat[0]] = true; });
  var tagMap = {};
  FALLBACK_TAGS.forEach(function (tag) { tagMap[tag[0]] = tag[1]; });
  ["/", "/dramas/", "/ai-adult/", "/ai-face-swap/"].forEach(function (path) {
    try {
      var html = fetchPage(path, "page:" + path);
      var tagRe = /href="[^"]*\/tags\/([a-z0-9-]+)\/"[^>]*>([\s\S]*?)<\/a>/g;
      var match;
      while ((match = tagRe.exec(html)) !== null) {
        var tagName = cleanText(match[2]);
        if (tagName && tagName.length <= 8) tagMap[match[1]] = tagName;
      }
      var catRe = /href="[^"]*\/dramas\/category\/([a-z0-9-]+)\/"[^>]*>([\s\S]*?)<\/a>/g;
      while ((match = catRe.exec(html)) !== null) {
        var catName = cleanText(match[2]);
        var catId = "cat-" + match[1];
        if (catName && catName.length <= 12 && !seen[catId]) {
          seen[catId] = true;
          cats.push([catId, catName, "/dramas/category/" + match[1] + "/"]);
        }
      }
    } catch (e) {}
  });
  Object.keys(tagMap).forEach(function (slug) {
    var id = "tag-" + slug;
    if (!seen[id]) {
      seen[id] = true;
      cats.push([id, tagMap[slug], "/tags/" + slug + "/"]);
    }
  });
  cacheSetJson("cats:v105", { list: cats, at: nowMs() }, CAT_TTL);
  return cats;
}
function allCats() { return dynamicCats(); }
function catOf(id) {
  var key = String(id || "");
  var cats = FALLBACK_CATS;
  for (var i = 0; i < cats.length; i++) if (cats[i][0] === key) return cats[i];
  var cached = cacheGetJson("cats:v105");
  if (cached && Array.isArray(cached.list)) {
    for (var j = 0; j < cached.list.length; j++) if (cached.list[j][0] === key) return cached.list[j];
  }
  var tag = key.match(/^tag-([a-z0-9][a-z0-9-]{0,40})$/);
  if (tag) return [key, tag[1], "/tags/" + tag[1] + "/"];
  var cat = key.match(/^cat-([a-z0-9][a-z0-9-]{0,40})$/);
  if (cat) return [key, cat[1], "/dramas/category/" + cat[1] + "/"];
  return null;
}

function parseCards(html, base) {
  var results = [];
  var seen = {};
  var chunks = String(html || "").split(/<article[^>]+class="[^"]*drama-card[^"]*"/);
  for (var i = 1; i < chunks.length; i++) {
    var block = chunks[i];
    var link = block.match(/href="[^"]*\/(dramas|ai-adult|ai-face-swap)\/([a-z0-9][a-z0-9-]*)\/"/i);
    if (!link) continue;
    var type = link[1] === "dramas" ? "dramas" : (link[1] === "ai-adult" ? "adult" : "face");
    var slug = link[2];
    if (slug === "category" || slug === "page" || slug === "real" || slug === "anime" || slug === "remix") continue;
    var sourceId = type + ":" + slug;
    if (seen[sourceId]) continue;
    seen[sourceId] = true;
    var title = "";
    var aria = block.match(/aria-label="查看详情：([^"]+)"/);
    if (aria) title = decodeEntities(aria[1]);
    if (!title) {
      var alt = block.match(/alt="([^"]+?)(?:海报)?"/);
      if (alt) title = decodeEntities(alt[1]);
    }
    if (!title) title = slug;
    var cover = "";
    var img = block.match(/<img[^>]+src="([^"]+)"/);
    if (img) { cover = img[1].indexOf("http") === 0 ? img[1] : base + img[1]; cover = cover.replace(/-960\.webp$/, "-480.webp"); }
    var eps = block.match(/(更新至\d+集|全\d+集|\d+集可看)/);
    var drama = {
      id: host.dramaId(sourceId),
      source: host.source,
      sourceId: sourceId,
      title: title,
      name: title,
      cover: cover,
      coverUrl: cover,
      tags: [],
      categoryName: type === "dramas" ? "AI短剧" : (type === "adult" ? "AI成人视频" : "AI换脸"),
      channelName: "柚子短剧",
      releaseStatus: "finished"
    };
    if (eps) drama.remark = eps[1];
    results.push(drama);
  }
  return results;
}
function hasNext(html, page) {
  return html.indexOf("/page/" + (page + 1) + "/") >= 0 || html.indexOf("page=" + (page + 1)) >= 0;
}
function pagePath(basePath, page) {
  if (page <= 1) return basePath;
  if (basePath.indexOf("?") >= 0) {
    var parts = basePath.split("?");
    return parts[0] + "page/" + page + "/?" + parts[1];
  }
  return basePath + "page/" + page + "/";
}

function detailOf(sourceId) {
  var parts = String(sourceId || "").split(":");
  var type = parts[0];
  var slug = parts[1] || "";
  if (!slug || ["dramas", "adult", "face"].indexOf(type) < 0) throw new Error("片源标识无效");
  var base = resolveBase(false);
  var path = type === "dramas" ? "/dramas/" + slug + "/" : (type === "adult" ? "/ai-adult/" + slug + "/" : "/ai-face-swap/" + slug + "/");
  var html = fetchPage(path, "detail:" + sourceId);
  var title = cleanText((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || slug);
  var cover = (html.match(/property="og:image"[^>]*content="([^"]+)"/) || [])[1] || "";
  if (cover && cover.indexOf("http") !== 0) cover = base + cover;
  var intro = decodeEntities((html.match(/property="og:description"[^>]*content="([^"]+)"/) || [])[1] || "");
  var drama = {
    id: host.dramaId(sourceId),
    source: host.source,
    sourceId: sourceId,
    title: title,
    name: title,
    cover: cover,
    coverUrl: cover,
    desc: intro,
    intro: intro,
    tags: [],
    categoryName: type === "dramas" ? "AI短剧" : (type === "adult" ? "AI成人视频" : "AI换脸"),
    channelName: "柚子短剧",
    releaseStatus: "finished"
  };
  var chapters = [];
  if (type === "dramas") {
    // 多季剧详情页只有每季第一集，选集在 /season-N/ 分季页里，必须逐季抓全
    var seasonPages = [];
    var sre = /href="[^"]*\/dramas\/[a-z0-9-]+\/season-(\d+)\/"/g;
    var sm;
    while ((sm = sre.exec(html)) !== null) {
      if (seasonPages.indexOf(sm[1]) < 0) seasonPages.push(sm[1]);
    }
    var pagesHtml = [html];
    if (seasonPages.length > 0) {
      pagesHtml = [];
      seasonPages.sort(function (a, b) { return parseInt(a, 10) - parseInt(b, 10); });
      for (var si = 0; si < seasonPages.length; si++) {
        try {
          pagesHtml.push(fetchPage("/dramas/" + slug + "/season-" + seasonPages[si] + "/", "season:" + slug + ":" + seasonPages[si]));
        } catch (e) {}
      }
      if (pagesHtml.length === 0) pagesHtml = [html];
    }
    var multiSeason = seasonPages.length > 1;
    var seenEp = {};
    var rawChapters = [];
    pagesHtml.forEach(function (pageHtml) {
      var re = /href="[^"]*\/dramas\/[a-z0-9-]+\/season-(\d+)\/episode-(\d+)\/"[^>]*>([\s\S]*?)<\/a>/g;
      var m;
      while ((m = re.exec(pageHtml)) !== null) {
        var key = m[1] + "-" + m[2];
        if (seenEp[key]) continue;
        seenEp[key] = true;
        rawChapters.push({ season: parseInt(m[1], 10), ep: parseInt(m[2], 10), key: key, epTitle: cleanText(m[3]) });
      }
    });
    rawChapters.sort(function (a, b) { return a.season - b.season || a.ep - b.ep; });
    rawChapters.forEach(function (c, idx) {
      var label = multiSeason ? ("第" + c.season + "季第" + c.ep + "集") : ("第" + c.ep + "集");
      var epTitle = c.epTitle.replace(/^\d+\s*/, "").replace(/^立即观看\s*/, "");
      chapters.push({
        id: host.chapterId(drama.id, c.key),
        source: host.source,
        title: epTitle && epTitle !== "立即观看" ? (label + " " + epTitle) : label,
        videoUrl: "youzi:" + type + ":" + slug + ":" + c.season + ":" + c.ep,
        currentEpisode: idx + 1,
        mediaType: "video"
      });
    });
  }
  if (chapters.length === 0) {
    chapters.push({
      id: host.chapterId(drama.id, "1"),
      source: host.source,
      title: "正片",
      videoUrl: "youzi:" + type + ":" + slug + ":0:1",
      currentEpisode: 1,
      mediaType: "video"
    });
  }
  drama.totalEpisode = String(chapters.length);
  drama.episodeCount = chapters.length;
  return { drama: drama, chapters: chapters };
}

// —— 播放：访客会话 + 官方授权接口 ——
function ensureCookie(base, referer) {
  if (cookieMemo.indexOf("eden_account=") >= 0) return cookieMemo;
  var cached = cacheGet("cookie:v1");
  if (cached && cached.cookie && cached.base === base && nowMs() - (cached.at || 0) < 12 * 60 * 60 * 1000) {
    cookieMemo = cached.cookie;
    return cookieMemo;
  }
  var r = rawFetch(base + "/api/account/bootstrap", {
    method: "POST", json: true, body: "{}", referer: referer, origin: base, cookie: cookieMemo, accept: "application/json"
  });
  cookieMemo = mergeCookie(cookieMemo, cookieFromHeaders(r.headers));
  if (cookieMemo) cacheSet("cookie:v1", { cookie: cookieMemo, base: base, at: nowMs() }, 12 * 60 * 60 * 1000);
  return cookieMemo;
}
function resolveMedia(task) {
  task = task || {};
  var chapter = task.chapter || {};
  var videoUrl = String(chapter.videoUrl || "");
  var m = videoUrl.match(/^youzi:(dramas|adult|face):([a-z0-9-]+):(\d+):(\d+)$/);
  if (!m) throw new Error("片源标识无效，请刷新后重试");
  var type = m[1], slug = m[2], season = m[3], ep = m[4];
  var base = resolveBase(false);
  var path = type === "dramas"
    ? "/dramas/" + slug + "/season-" + season + "/episode-" + ep + "/"
    : (type === "adult" ? "/ai-adult/" + slug + "/" : "/ai-face-swap/" + slug + "/");
  var pageUrl = base + path;
  var vidKey = "vid:" + type + ":" + slug + ":" + season + ":" + ep;
  var vid = cacheGet(vidKey);
  if (typeof vid !== "string" || !vid) {
    var html = fetchPage(path, null);
    vid = (html.match(/data-video="([A-Za-z0-9-]{8,64})"/) || [])[1] || "";
    if (!vid) throw new Error("这一集没有返回播放标识");
    cacheSet(vidKey, vid, 7 * 24 * 60 * 60 * 1000);
  }
  var cookie = ensureCookie(base, pageUrl);
  var grant = null;
  for (var attempt = 0; attempt < 2; attempt++) {
    var r = rawFetch(base + "/api/playback/" + vid + "?mode=native&startup=1", {
      method: "POST", json: true, body: "{}", referer: pageUrl, origin: base, cookie: cookie, accept: "application/json"
    });
    cookie = mergeCookie(cookie, cookieFromHeaders(r.headers));
    if (r.status === 200) {
      try { grant = JSON.parse(r.body); } catch (e) {}
      if (grant && grant.url) break;
    }
    // 会话失效就重新建访客会话再试一次
    cookieMemo = "";
    cacheSet("cookie:v1", "", 1);
    cookie = ensureCookie(base, pageUrl);
  }
  if (!grant || !grant.url) throw new Error("播放授权失败，请稍后重试");
  var url = grant.url.indexOf("http") === 0 ? grant.url : base + grant.url;
  var media = {
    url: url,
    referer: pageUrl,
    headers: { "User-Agent": UA, Referer: pageUrl, Cookie: cookie },
    credentials: { cookie: cookie, referer: pageUrl, origin: base, userAgent: UA, omitFetchMetadata: true }
  };
  // 播放列表和分片都验 cookie，宿主直接拉 master 会 403。
  // 授权响应里带启动播放列表文本：用子列表文本内嵌给播放器，
  // 分片经应用代理带 credentials 拉取，不再二次请求 master。
  if (grant.startup && grant.startup.length > 0) {
    var chosen = null;
    for (var i = 0; i < grant.startup.length; i++) {
      var entry = grant.startup[i];
      if (entry && entry.text && entry.text.indexOf("#EXTINF") >= 0) { chosen = entry; break; }
    }
    if (!chosen) chosen = grant.startup[grant.startup.length - 1];
    if (chosen && chosen.text && chosen.url) {
      media.url = chosen.url.indexOf("http") === 0 ? chosen.url : base + chosen.url;
      media.playlist = chosen.text;
    }
  }
  if (typeof host.prepareWebMedia === "function") {
    try {
      var prepared = host.prepareWebMedia(media, "柚子短剧");
      // prepareWebMedia 可能重拉并覆盖 playlist，拉不到时把内嵌列表补回去
      if (prepared && media.playlist && !prepared.playlist) {
        prepared.playlist = media.playlist;
        prepared.url = media.url;
      }
      if (prepared) return prepared;
    } catch (e) {}
    return media;
  }
  if (typeof host.finishMedia === "function") return host.finishMedia(media);
  return media;
}

module.exports = {
  categories: function () {
    return allCats().map(function (c) { return { id: c[0], name: c[1] }; });
  },
  validCategory: function (id) {
    if (!id) return true;
    return !!catOf(String(id));
  },
  catalogPage: function (page, category) {
    var pageNumber = typeof page === "number" && page > 0 ? Math.floor(page) : 1;
    var cat = catOf(String(category || "dramas")) || FALLBACK_CATS[0];
    var path = pagePath(cat[2], pageNumber);
    var html = fetchPage(path, "page:" + path);
    var items = parseCards(html, resolveBase(false));
    return { items: items, hasMore: items.length > 0 && hasNext(html, pageNumber) };
  },
  search: function (page, query) {
    var keyword = "";
    if (typeof query === "string") keyword = query.trim();
    else if (query && typeof query === "object") keyword = String(query.keyword || query.text || query.query || "").trim();
    if (!keyword) return { items: [], hasMore: false };
    var pageNumber = typeof page === "number" && page > 0 ? Math.floor(page) : 1;
    var path = "/search/?q=" + encodeURIComponent(keyword) + (pageNumber > 1 ? "&page=" + pageNumber : "");
    var html = fetchPage(path, "search:" + keyword + ":" + pageNumber);
    var items = parseCards(html, resolveBase(false));
    return { items: items, hasMore: items.length > 0 && hasNext(html, pageNumber) };
  },
  detail: function (sourceId) { return detailOf(sourceId); },
  resolveMedia: resolveMedia
};
