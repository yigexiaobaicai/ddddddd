// 黑料资源站 — guoapp 原生精简插件（API 1，纯 ES5，零外部依赖）
// 采集协议：标准 MacCMS V10（JSON / XML）与 SeaCMS XML 自动回退
// 严格排除 20–26 小说分类（来自 /api.php/provide/art/）。
// 说明：站点公告提示图片域名每日更换。v1.0.1 起封面统一改写到当前图片域名
// hltp.heiliaozyimg.com（旧域名 www.jkuntupiaxxzz.com 已失效，同一 /upload/vod/
// 路径在新域名下可取到图，2026-12-20 实测），并把图片/播放域名加入 hosts 白名单。

var SOURCE_ID = "heiliaozy";
var SOURCE_NAME = "黑料资源站";
var UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

var JSON_API_PATH = "/api.php/provide/vod";
var XML_API_PATH = "/api.php/provide/vod/at/xml";
var SEAXML_API_PATH = "/api.php/seaxml/vod/at/xml";
var PARSER_PREFIX = "https://www.heiliaozyjx.com/?url=";
var PIC_ORIGIN = "https://www.heiliaozyimg.com";

var PRIMARY_ORIGIN = "https://heiliaozyapi.com";
var BACKUP_ORIGINS = [
  "https://heiliaozy.cc",
  "https://heiliaozy.com",
  "https://heiliaozy.vip",
  "https://heiliaozy.live",
  "https://heiliaozy.top"
];

var EXCLUDED_CATEGORY_IDS = {
  "20": true,
  "21": true,
  "22": true,
  "23": true,
  "24": true,
  "25": true,
  "26": true
};

// 17 个视频分类（严格排除小说分类 20–26）
var CATEGORIES = [
  { id: "1", name: "中文字幕" },
  { id: "2", name: "日本有码" },
  { id: "3", name: "日本无码" },
  { id: "4", name: "AV解说" },
  { id: "5", name: "cosplay" },
  { id: "27", name: "黑丝诱惑" },
  { id: "28", name: "SWAG" },
  { id: "29", name: "自拍偷拍" },
  { id: "30", name: "激情动漫" },
  { id: "31", name: "网红主播" },
  { id: "32", name: "探花系列" },
  { id: "33", name: "三级伦理" },
  { id: "34", name: "VR视角" },
  { id: "35", name: "国产传媒" },
  { id: "36", name: "素人搭讪" },
  { id: "37", name: "门事件" },
  { id: "38", name: "抖阴视频" }
];

var CATEGORY_MAP = {};
(function () {
  for (var i = 0; i < CATEGORIES.length; i++) {
    CATEGORY_MAP[CATEGORIES[i].id] = CATEGORIES[i].name;
  }
})();

// 回退顺序：
// 1. heiliaozyapi.com MacCMS JSON
// 2. heiliaozyapi.com MacCMS XML
// 3. heiliaozyapi.com SeaCMS XML
// 4. 备用域名按同样顺序回退
var ROUTES = (function () {
  var list = [
    { origin: PRIMARY_ORIGIN, mode: "json", path: JSON_API_PATH },
    { origin: PRIMARY_ORIGIN, mode: "xml", path: XML_API_PATH },
    { origin: PRIMARY_ORIGIN, mode: "seaxml", path: SEAXML_API_PATH }
  ];
  for (var i = 0; i < BACKUP_ORIGINS.length; i++) {
    list.push({ origin: BACKUP_ORIGINS[i], mode: "json", path: JSON_API_PATH });
    list.push({ origin: BACKUP_ORIGINS[i], mode: "xml", path: XML_API_PATH });
    list.push({ origin: BACKUP_ORIGINS[i], mode: "seaxml", path: SEAXML_API_PATH });
  }
  return list;
})();

var ROUTE_STATE_KEY = "heiliaozy_last_route";
var memLastRoute = null;

var NAMED_ENTITIES = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
  "&#39;": "'",
  "&nbsp;": " "
};

function trim(s) {
  return String(s == null ? "" : s).replace(/^\s+|\s+$/g, "");
}

function truncate(text, limit) {
  var s = trim(text);
  if (s.length <= limit) return s;
  return s.slice(0, limit) + "…";
}

function fromCodePointSafe(code) {
  if (isNaN(code) || code < 0 || code > 0x10ffff) return "";
  if (code <= 0xffff) {
    return String.fromCharCode(code);
  }
  code -= 0x10000;
  return String.fromCharCode((code >> 10) + 0xd800, (code & 0x3ff) + 0xdc00);
}

function decodeEntities(text) {
  var out = String(text == null ? "" : text);
  for (var round = 0; round < 3; round++) {
    var next = out
      .replace(/&(?:amp|lt|gt|quot|apos|#39|nbsp);/g, function (e) {
        return NAMED_ENTITIES[e] || e;
      })
      .replace(/&#x([0-9a-fA-F]+);/g, function (_, hex) {
        return fromCodePointSafe(parseInt(hex, 16));
      })
      .replace(/&#(\d+);/g, function (_, dec) {
        return fromCodePointSafe(parseInt(dec, 10));
      });
    if (next === out) break;
    out = next;
  }
  return out;
}

function unwrapCdata(text) {
  var s = String(text == null ? "" : text);
  var m = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(s);
  if (m) return m[1];
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
}

function cleanText(raw) {
  var s = unwrapCdata(raw);
  s = s.replace(/<script[\s\S]*?<\/script>/gi, " ");
  s = s.replace(/<style[\s\S]*?<\/style>/gi, " ");
  s = s.replace(/<[^>]+>/g, " ");
  s = decodeEntities(s);
  return trim(s.replace(/\s+/g, " "));
}

function fixUrl(raw, base) {
  var u = decodeEntities(unwrapCdata(raw));
  u = trim(u);
  if (!u) return "";
  if (u.indexOf("//") === 0) {
    u = "https:" + u;
  } else if (u.charAt(0) === "/") {
    u = (base || PRIMARY_ORIGIN) + u;
  }
  if (!/^https?:\/\//i.test(u)) return "";
  return u;
}

// 封面域名轮换/失效时，/upload/vod/ 路径不变，只换 host 到当前图片域名
function normalizeCover(url) {
  if (!url) return "";
  var m = /^https?:\/\/[^\/]+(\/upload\/vod\/.*)$/i.exec(url);
  if (m) return PIC_ORIGIN + m[1];
  return url;
}

function isM3u8Url(url) {
  if (!url) return false;
  return /\.m3u8(?:$|[?#&])/i.test(String(url));
}

function isExcludedCategory(tid) {
  var key = trim(tid);
  return EXCLUDED_CATEGORY_IDS[key] === true;
}

function validCategory(category) {
  if (category == null || category === "" || category === "all") return true;
  var key = trim(category);
  if (isExcludedCategory(key)) return false;
  return CATEGORY_MAP.hasOwnProperty(key);
}

function routeKey(route) {
  return route.origin + "|" + route.mode;
}

function parseRouteKey(key) {
  if (!key || typeof key !== "string") return null;
  var idx = key.indexOf("|");
  if (idx <= 0) return null;
  var origin = key.slice(0, idx);
  var mode = key.slice(idx + 1);
  for (var i = 0; i < ROUTES.length; i++) {
    if (ROUTES[i].origin === origin && ROUTES[i].mode === mode) {
      return ROUTES[i];
    }
  }
  return null;
}

function readLastRoute() {
  if (memLastRoute) return memLastRoute;
  try {
    if (typeof host !== "undefined" && host && typeof host.cacheGet === "function") {
      var c = host.cacheGet(ROUTE_STATE_KEY);
      var parsed = parseRouteKey(c);
      if (parsed) {
        memLastRoute = parsed;
        return parsed;
      }
    }
  } catch (e) { /* ignore */ }
  try {
    if (typeof host !== "undefined" && host && typeof host.loadState === "function") {
      var s = host.loadState(ROUTE_STATE_KEY);
      var parsedState = parseRouteKey(s);
      if (parsedState) {
        memLastRoute = parsedState;
        return parsedState;
      }
    }
  } catch (e) { /* ignore */ }
  return null;
}

function saveLastRoute(route) {
  if (!route) return;
  memLastRoute = route;
  var key = routeKey(route);
  try {
    if (typeof host !== "undefined" && host && typeof host.cacheSet === "function") {
      host.cacheSet(ROUTE_STATE_KEY, key, 0);
    }
  } catch (e) { /* ignore */ }
  try {
    if (typeof host !== "undefined" && host && typeof host.saveState === "function") {
      host.saveState(ROUTE_STATE_KEY, key);
    }
  } catch (e) { /* ignore */ }
}

function getOrderedRoutes() {
  var ordered = [];
  var seen = {};
  var cached = readLastRoute();
  if (cached) {
    var ck = routeKey(cached);
    ordered.push(cached);
    seen[ck] = true;
  }
  for (var i = 0; i < ROUTES.length; i++) {
    var k = routeKey(ROUTES[i]);
    if (!seen[k]) {
      ordered.push(ROUTES[i]);
      seen[k] = true;
    }
  }
  return ordered;
}

function buildQuery(params) {
  var parts = [];
  for (var k in params) {
    if (!params.hasOwnProperty(k)) continue;
    var v = params[k];
    if (v == null || v === "") continue;
    parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(v)));
  }
  return parts.length ? "?" + parts.join("&") : "";
}

function isXmlMode(mode) {
  return mode === "xml" || mode === "seaxml";
}

function buildApiUrl(route, params) {
  var reqParams = {};
  for (var k in params) {
    if (params.hasOwnProperty(k)) reqParams[k] = params[k];
  }
  if (isXmlMode(route.mode) && reqParams.ac === "detail") {
    reqParams.ac = "videolist";
  }
  return route.origin + route.path + buildQuery(reqParams);
}

// ---------- 轻量 ES5 XML 解析（兼容 MacCMS XML 与 SeaCMS XML） ----------

function getAttr(attrStr, name) {
  var re = new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')", "i");
  var m = re.exec(attrStr || "");
  if (!m) return "";
  return decodeEntities(m[1] != null ? m[1] : m[2]);
}

function extractTagValue(xmlBlock, tagName) {
  var re = new RegExp("<" + tagName + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tagName + ">", "i");
  var m = re.exec(xmlBlock || "");
  if (!m) return "";
  return m[1];
}

function parseXmlPlaySources(block) {
  var playFromList = [];
  var playUrlList = [];
  var dlContent = extractTagValue(block, "dl");
  var searchScope = dlContent || block;
  var fallbackFlag = trim(cleanText(extractTagValue(block, "dt")));

  var ddRe = /<dd\b([^>]*)>([\s\S]*?)<\/dd>/gi;
  var dm;
  while ((dm = ddRe.exec(searchScope)) !== null) {
    var flag = trim(getAttr(dm[1], "flag"));
    var rawUrls = decodeEntities(unwrapCdata(dm[2]));
    var lineName = flag || fallbackFlag || ("线路" + (playFromList.length + 1));
    playFromList.push(lineName);
    playUrlList.push(trim(rawUrls));
  }

  return {
    playFrom: playFromList.join("$$$"),
    playUrl: playUrlList.join("$$$")
  };
}

function parseXmlResponse(body) {
  var text = String(body == null ? "" : body);
  if (text.indexOf("<rss") < 0 && text.indexOf("<list") < 0 && text.indexOf("<video") < 0) {
    throw new Error("XML 响应结构无效");
  }

  var listMatch = /<list\b([^>]*)>/i.exec(text);
  var page = 1;
  var pagecount = 1;
  var total = 0;
  if (listMatch) {
    page = parseInt(getAttr(listMatch[1], "page"), 10) || 1;
    pagecount = parseInt(getAttr(listMatch[1], "pagecount"), 10) || 1;
    total = parseInt(getAttr(listMatch[1], "recordcount"), 10) || 0;
  }

  var items = [];
  var videoRe = /<video\b[^>]*>([\s\S]*?)<\/video>/gi;
  var m;
  while ((m = videoRe.exec(text)) !== null) {
    var block = m[1];
    var id = trim(cleanText(extractTagValue(block, "id")));
    var tid = trim(cleanText(extractTagValue(block, "tid")));
    var name = unwrapCdata(extractTagValue(block, "name"));
    var typeName = unwrapCdata(extractTagValue(block, "type"));
    var pic = unwrapCdata(extractTagValue(block, "pic"));
    var note = unwrapCdata(extractTagValue(block, "note") || extractTagValue(block, "state"));
    var last = unwrapCdata(extractTagValue(block, "last") || extractTagValue(block, "time"));
    var des = unwrapCdata(extractTagValue(block, "des"));
    var actor = cleanText(extractTagValue(block, "actor"));
    var director = cleanText(extractTagValue(block, "director"));
    var area = cleanText(extractTagValue(block, "area"));
    var year = cleanText(extractTagValue(block, "year"));
    var lang = cleanText(extractTagValue(block, "lang"));
    var play = parseXmlPlaySources(block);

    items.push({
      vod_id: id,
      type_id: tid,
      type_name: typeName,
      vod_name: name,
      vod_pic: pic,
      vod_remarks: note,
      vod_time: last,
      vod_content: des,
      vod_actor: actor,
      vod_director: director,
      vod_area: area,
      vod_year: year,
      vod_lang: lang,
      vod_play_from: play.playFrom,
      vod_play_url: play.playUrl
    });
  }

  return {
    code: 1,
    page: page,
    pagecount: pagecount,
    total: total,
    list: items
  };
}

function parseJsonResponse(body) {
  var data;
  try {
    data = JSON.parse(String(body == null ? "" : body));
  } catch (e) {
    throw new Error("JSON 解析失败");
  }
  if (!data || typeof data !== "object" || !(data.list instanceof Array)) {
    throw new Error("JSON 响应结构无效");
  }
  return {
    code: data.code != null ? Number(data.code) : 1,
    page: parseInt(data.page, 10) || 1,
    pagecount: parseInt(data.pagecount, 10) || 1,
    total: parseInt(data.total, 10) || data.list.length,
    list: data.list
  };
}

function performRequest(req) {
  if (typeof host !== "undefined" && host) {
    if (typeof host.fetch === "function") return host.fetch(req);
    if (typeof host.http === "function") return host.http(req);
  }
  throw new Error("宿主 HTTP 客户端不可用");
}

function requestApi(params) {
  var routes = getOrderedRoutes();
  var lastError = null;
  for (var i = 0; i < routes.length; i++) {
    var route = routes[i];
    var url = buildApiUrl(route, params);
    try {
      var res = performRequest({
        method: "GET",
        url: url,
        headers: {
          "User-Agent": UA,
          Referer: route.origin + "/"
        },
        followRedirects: true,
        timeoutMs: 15000
      });
      var status = res && typeof res.status === "number" ? res.status : 0;
      if (res && res.blocked) throw new Error("线路被拦截");
      if (status && (status < 200 || status >= 300)) {
        throw new Error("HTTP " + status);
      }
      var body = res && res.body != null ? String(res.body) : "";
      if (!trim(body)) throw new Error("响应为空");
      var parsed = isXmlMode(route.mode)
        ? parseXmlResponse(body)
        : parseJsonResponse(body);
      saveLastRoute(route);
      return { route: route, data: parsed };
    } catch (e) {
      lastError = e;
    }
  }
  throw new Error(
    SOURCE_NAME + "接口不可用，请稍后重试" +
      (lastError && lastError.message ? "（" + lastError.message + "）" : "")
  );
}

// ---------- 数据映射 ----------

function getSourceId() {
  if (typeof host !== "undefined" && host && host.source) return host.source;
  return SOURCE_ID;
}

function makeDramaId(cid) {
  if (typeof host !== "undefined" && host && typeof host.dramaId === "function") {
    return host.dramaId(cid);
  }
  return getSourceId() + ":" + cid;
}

function makeChapterId(cid, epKey) {
  if (typeof host !== "undefined" && host && typeof host.chapterId === "function") {
    return host.chapterId(cid, epKey);
  }
  return getSourceId() + ":" + cid + ":" + epKey;
}

function parsePlaySources(playFromStr, playUrlStr, baseOrigin) {
  var fromArr = trim(playFromStr) ? String(playFromStr).split("$$$") : [];
  var urlArr = trim(playUrlStr) ? String(playUrlStr).split("$$$") : [];
  var sources = [];

  for (var i = 0; i < urlArr.length; i++) {
    var rawSource = trim(urlArr[i]);
    if (!rawSource) continue;
    var sourceName = trim(fromArr[i]) || ("线路" + (i + 1));
    var epParts = rawSource.split("#");
    var episodes = [];
    var m3u8Count = 0;

    for (var j = 0; j < epParts.length; j++) {
      var seg = trim(epParts[j]);
      if (!seg) continue;
      var dollarIdx = seg.indexOf("$");
      var epTitle = "";
      var epUrl = "";
      if (dollarIdx >= 0) {
        epTitle = cleanText(seg.slice(0, dollarIdx));
        epUrl = fixUrl(seg.slice(dollarIdx + 1), baseOrigin);
      } else {
        epUrl = fixUrl(seg, baseOrigin);
      }
      if (!epUrl) continue;
      if (!epTitle) epTitle = epParts.length > 1 ? ("第" + (episodes.length + 1) + "集") : "正片";
      var directM3u8 = isM3u8Url(epUrl);
      if (directM3u8) m3u8Count++;
      episodes.push({
        title: epTitle,
        url: epUrl,
        isM3u8: directM3u8
      });
    }

    if (episodes.length > 0) {
      sources.push({
        name: sourceName,
        episodes: episodes,
        m3u8Count: m3u8Count
      });
    }
  }
  return sources;
}

function pickBestSource(sources) {
  if (!sources || !sources.length) return null;
  var best = sources[0];
  for (var i = 1; i < sources.length; i++) {
    var cur = sources[i];
    if (cur.m3u8Count > best.m3u8Count) {
      best = cur;
    } else if (cur.m3u8Count === best.m3u8Count && cur.episodes.length > best.episodes.length) {
      best = cur;
    }
  }
  return best;
}

function mapDramaItem(item, baseOrigin, fallbackCatName) {
  if (!item || typeof item !== "object") return null;
  var cid = trim(item.vod_id);
  if (!cid) return null;
  var tid = trim(item.type_id);
  if (isExcludedCategory(tid)) return null;

  var title = cleanText(item.vod_name) || ("视频 " + cid);
  // vod_pic 域名会轮换且旧域名已失效，统一改写 host 到当前图片域名
  var cover = normalizeCover(fixUrl(item.vod_pic, baseOrigin));
  var catName = cleanText(item.type_name) || CATEGORY_MAP[tid] || fallbackCatName || "";
  var remark = cleanText(item.vod_remarks);
  var date = trim(cleanText(item.vod_time)).slice(0, 10);
  var desc = cleanText(item.vod_content || item.vod_blurb);

  return {
    id: makeDramaId(cid),
    source: getSourceId(),
    sourceId: cid,
    title: truncate(title, 512),
    name: truncate(title, 512),
    desc: truncate(desc, 4000),
    intro: truncate(desc, 4000),
    cover: cover,
    coverUrl: cover,
    channelName: SOURCE_NAME,
    categoryName: catName,
    remark: remark || date,
    onlineDate: date,
    totalEpisode: 1
  };
}

function mapListResponse(result, page, fallbackCatName) {
  var data = result.data;
  var origin = result.route.origin;
  var items = [];
  var rawList = data.list || [];
  for (var i = 0; i < rawList.length; i++) {
    var drama = mapDramaItem(rawList[i], origin, fallbackCatName);
    if (drama) items.push(drama);
  }
  var hasMore = data.page < data.pagecount;
  if (!hasMore && data.pagecount <= 1 && rawList.length >= 20 && page === 1 && !data.total) {
    hasMore = true;
  }
  return {
    items: items,
    hasMore: hasMore
  };
}

function extractDramaCid(task) {
  var raw = String((task && task.dramaId) || "");
  var prefix = getSourceId() + ":";
  if (raw.indexOf(prefix) === 0) return raw.slice(prefix.length);
  return raw;
}

function buildMediaResponse(rawUrl, referer) {
  var url = fixUrl(rawUrl, referer);
  if (!url) throw new Error(SOURCE_NAME + "播放地址无效");

  if (isM3u8Url(url)) {
    var media = { url: url, referer: referer || (PRIMARY_ORIGIN + "/") };
    if (typeof host !== "undefined" && host && typeof host.prepareWebMedia === "function") {
      return host.prepareWebMedia(media, SOURCE_NAME);
    }
    return media;
  }

  // 非 .m3u8 直链时才回退到解析接口前缀；避免重复拼接
  var parserUrl = url.indexOf(PARSER_PREFIX) === 0
    ? url
    : PARSER_PREFIX + encodeURIComponent(url);
  return {
    url: parserUrl,
    referer: referer || (PRIMARY_ORIGIN + "/")
  };
}

// ---------- 模块导出（全部同步函数） ----------

function categories(force) {
  var out = [];
  for (var i = 0; i < CATEGORIES.length; i++) {
    if (isExcludedCategory(CATEGORIES[i].id)) continue;
    out.push({ id: CATEGORIES[i].id, name: CATEGORIES[i].name });
  }
  return out;
}

function catalogPage(page, category) {
  var p = Math.max(1, parseInt(page, 10) || 1);
  if (!validCategory(category)) {
    throw new Error(SOURCE_NAME + "不支持分类 " + category);
  }
  var key = category == null || category === "all" ? "" : trim(category);
  var params = { ac: "detail", pg: p };
  if (key) params.t = key;
  var result = requestApi(params);
  return mapListResponse(result, p, key ? (CATEGORY_MAP[key] || "") : "");
}

function search(page, query) {
  var p = Math.max(1, parseInt(page, 10) || 1);
  var kw = trim(query);
  if (!kw) return { items: [], hasMore: false };
  var result = requestApi({ ac: "detail", wd: kw, pg: p });
  return mapListResponse(result, p, "搜索");
}

function detail(sourceId) {
  var cid = trim(sourceId);
  if (!/^\d+$/.test(cid)) {
    throw new Error(SOURCE_NAME + "视频 ID 无效");
  }
  var result = requestApi({ ac: "detail", ids: cid });
  var list = result.data.list || [];
  var item = list[0];
  if (!item) {
    throw new Error(SOURCE_NAME + "未找到视频 " + cid);
  }
  if (isExcludedCategory(item.type_id)) {
    throw new Error(SOURCE_NAME + "已过滤小说分类内容");
  }

  var origin = result.route.origin;
  var drama = mapDramaItem(item, origin, "");
  if (!drama) {
    throw new Error(SOURCE_NAME + "视频详情解析失败");
  }

  var sources = parsePlaySources(item.vod_play_from, item.vod_play_url, origin);
  var best = pickBestSource(sources);
  var chapters = [];
  var referer = origin + "/";

  if (best && best.episodes.length > 0) {
    for (var i = 0; i < best.episodes.length; i++) {
      var ep = best.episodes[i];
      chapters.push({
        id: makeChapterId(cid, String(i)),
        source: getSourceId(),
        title: ep.title,
        currentEpisode: i + 1,
        videoUrl: ep.url,
        pageUrl: referer,
        referer: referer
      });
    }
  }

  var tags = [];
  if (drama.categoryName) tags.push(drama.categoryName);
  if (item.vod_year) tags.push(cleanText(item.vod_year));
  if (item.vod_area) tags.push(cleanText(item.vod_area));
  drama.tags = tags;
  drama.totalEpisode = chapters.length || 1;
  drama.episodeCount = chapters.length || 1;
  if (best && best.name && !drama.remark) {
    drama.remark = best.name;
  }

  return {
    drama: drama,
    chapters: chapters
  };
}

function resolveMedia(task) {
  var chapter = (task && task.chapter) || {};
  var referer = chapter.referer || chapter.pageUrl || (PRIMARY_ORIGIN + "/");
  var candidate = trim(chapter.videoUrl);

  if (candidate && /^https?:\/\//i.test(candidate)) {
    return buildMediaResponse(candidate, referer);
  }

  var cid = extractDramaCid(task);
  if (!/^\d+$/.test(cid)) {
    throw new Error(SOURCE_NAME + "播放信息无效，请刷新详情");
  }

  var info = detail(cid);
  var chapters = info.chapters || [];
  if (!chapters.length) {
    throw new Error(SOURCE_NAME + "暂无可用播放线路");
  }

  var target = chapters[0];
  var targetId = trim(chapter.id);
  var targetEp = typeof chapter.currentEpisode === "number" ? chapter.currentEpisode : 0;
  for (var i = 0; i < chapters.length; i++) {
    if (targetId && chapters[i].id === targetId) {
      target = chapters[i];
      break;
    }
    if (targetEp > 0 && chapters[i].currentEpisode === targetEp) {
      target = chapters[i];
      break;
    }
  }
  return buildMediaResponse(target.videoUrl, target.referer || referer);
}

module.exports = {
  validCategory: validCategory,
  categories: categories,
  catalogPage: catalogPage,
  search: search,
  detail: detail,
  resolveMedia: resolveMedia
};
