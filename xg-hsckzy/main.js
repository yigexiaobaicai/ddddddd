var SOURCE_ID = "hsckzy";
var SOURCE_NAME = "黄色仓库资源站";
var PRIMARY_ORIGIN = "https://hsckzy888.com";
var PARSER_PREFIX = "https://jx.bfhsck.com/m3u8/?url=";
var PREFERRED_PLAYER = "hsckm3u8";
var OLD_IMAGE_HOSTS = [];
var NEW_IMAGE_HOST = "";
var OLD_PLAY_HOSTS = ["hsm3.fhu3hh.com"];
var NEW_PLAY_HOST = "hsm3.hwzcfz.com";
var EXCLUDED_CATEGORY_MAP = {};
var PARENT_CATEGORY_IDS = ["1", "2", "3", "5", "30"];
var ALLOW_SEARCH_DISABLED = true;
var DEFAULT_CATEGORIES = [
  { id: "6", name: "网红主播" }, { id: "7", name: "国产传媒" }, { id: "8", name: "探花系列" }, { id: "9", name: "国产自拍" },
  { id: "10", name: "人妻熟女" }, { id: "11", name: "日本无码" }, { id: "12", name: "美乳巨乳" }, { id: "13", name: "强制侵犯" },
  { id: "14", name: "制服诱惑" }, { id: "15", name: "口交视频" }, { id: "16", name: "自慰系列" }, { id: "17", name: "教师学生" },
  { id: "18", name: "欧美精品" }, { id: "19", name: "中文字幕" }, { id: "20", name: "伦理三级" }, { id: "21", name: "日韩精品" },
  { id: "22", name: "动漫精品" }, { id: "23", name: "黑丝诱惑" }, { id: "24", name: "AV明星" }, { id: "25", name: "SM重口" },
  { id: "26", name: "AV解说" }, { id: "27", name: "明星换脸" }, { id: "28", name: "少女萝莉" }, { id: "29", name: "男同女同" },
  { id: "31", name: "网曝门" },
  { id: "32", name: "国产精华" }, { id: "33", name: "日本有码" }, { id: "34", name: "无码中文" }, { id: "35", name: "有码中文" },
  { id: "36", name: "欧美无码" }, { id: "37", name: "日韩综合" }, { id: "38", name: "自拍偷拍" }, { id: "39", name: "人妖系列" },
  { id: "40", name: "剧情伦理" }, { id: "41", name: "网红头条" },
  { id: "42", name: "OnlyFans" },
  { id: "43", name: "AI短剧" }, { id: "44", name: "糖心Vlog" }
];
var ROUTES = [
  { origin: "https://hsckzy888.com", path: "/api.php/provide/vod/at/json/", mode: "json" },
  { origin: "https://hsckzy888.com", path: "/api.php/provide/vod/at/xml/", mode: "xml" },
  { origin: "https://hsckzyapi.com", path: "/api.php/provide/vod/at/json/", mode: "json" },
  { origin: "https://hsckzyapi.com", path: "/api.php/provide/vod/at/xml/", mode: "xml" },
  { origin: "https://hsckzy.com", path: "/api.php/provide/vod/at/json/", mode: "json" },
  { origin: "https://hsckzy.com", path: "/api.php/provide/vod/at/xml/", mode: "xml" },
  { origin: "https://hsckzy.vip", path: "/api.php/provide/vod/at/json/", mode: "json" },
  { origin: "https://hsckzy.vip", path: "/api.php/provide/vod/at/xml/", mode: "xml" },
  { origin: "https://hsckzy.xyz", path: "/api.php/provide/vod/at/json/", mode: "json" },
  { origin: "https://hsckzy.xyz", path: "/api.php/provide/vod/at/xml/", mode: "xml" },
  { origin: "https://hsckzy001.com", path: "/api.php/provide/vod/at/json/", mode: "json" },
  { origin: "https://hsckzy001.com", path: "/api.php/provide/vod/at/xml/", mode: "xml" },
  { origin: "https://hsckzy.net", path: "/api.php/provide/vod/at/json/", mode: "json" },
  { origin: "https://hsckzy.net", path: "/api.php/provide/vod/at/xml/", mode: "xml" },
  { origin: "https://hszyckapi.vip", path: "/api.php/provide/vod/at/json/", mode: "json" },
  { origin: "https://hszyckapi.vip", path: "/api.php/provide/vod/at/xml/", mode: "xml" }
];
var FALLBACK_M3U8_ROUTES = [
  { origin: "https://hsckzy888.com", path: "/api.php/provide/vod/from/hsckm3u8/at/json/", mode: "json" },
  { origin: "https://hsckzy888.com", path: "/api.php/provide/vod/from/hsckm3u8/at/xml/", mode: "xml" },
  { origin: "https://hsckzyapi.com", path: "/api.php/provide/vod/from/hsckm3u8/at/xml/", mode: "xml" }
];

var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
var ROUTE_CACHE_KEY = SOURCE_ID + ":last_route";
var LAST_ROUTE_MEM = null;
var CATEGORY_CACHE = null;

function trim(s) {
  return String(s == null ? "" : s).replace(/^\s+|\s+$/g, "");
}

function truncate(s, maxLen) {
  var str = String(s == null ? "" : s);
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}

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

function decodeHtmlEntities(str) {
  var s = String(str == null ? "" : str);
  var named = {
    amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " "
  };
  s = s.replace(/&#x([0-9a-fA-F]+);/g, function (_, hex) {
    var code = parseInt(hex, 16);
    return isNaN(code) ? _ : String.fromCharCode(code);
  });
  s = s.replace(/&#(\d+);/g, function (_, dec) {
    var code = parseInt(dec, 10);
    return isNaN(code) ? _ : String.fromCharCode(code);
  });
  s = s.replace(/&([a-zA-Z]+);/g, function (_, name) {
    var lower = name.toLowerCase();
    return named.hasOwnProperty(lower) ? named[lower] : _;
  });
  return s;
}

function unwrapCdata(raw) {
  var s = String(raw == null ? "" : raw);
  var out = "";
  var idx = 0;
  while (idx < s.length) {
    var start = s.indexOf("<![CDATA[", idx);
    if (start === -1) {
      out += s.slice(idx);
      break;
    }
    out += s.slice(idx, start);
    var end = s.indexOf("]]>", start + 9);
    if (end === -1) {
      out += s.slice(start + 9);
      break;
    }
    out += s.slice(start + 9, end);
    idx = end + 3;
  }
  return out;
}

function stripHtml(s) {
  var str = String(s == null ? "" : s);
  str = str.replace(/<script[\s\S]*?<\/script>/gi, " ");
  str = str.replace(/<style[\s\S]*?<\/style>/gi, " ");
  str = str.replace(/<br\s*\/?>/gi, "\n");
  str = str.replace(/<\/p>/gi, "\n");
  str = str.replace(/<[^>]+>/g, " ");
  str = decodeHtmlEntities(str);
  str = str.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n");
  return trim(str);
}

function cleanText(s) {
  return trim(decodeHtmlEntities(unwrapCdata(s)).replace(/<[^>]+>/g, " ").replace(/\s+/g, " "));
}

function replaceHostsInUrl(url, oldHosts, newHost) {
  var u = trim(url);
  if (!u || !oldHosts || !oldHosts.length || !newHost) return u;
  for (var i = 0; i < oldHosts.length; i++) {
    var oldH = oldHosts[i].replace(/\./g, "\\.");
    var re = new RegExp("^(https?:\\/\\/|\\/\\/)(?:[a-z0-9-]+\\.)?" + oldH + "(?=[\\/:?#]|$)", "i");
    if (re.test(u)) {
      u = u.replace(re, "$1" + newHost);
      break;
    }
  }
  return u;
}

function fixUrl(raw, baseOrigin) {
  var s = trim(decodeHtmlEntities(unwrapCdata(raw)));
  if (!s) return "";
  if (s.indexOf("//") === 0) return "https:" + s;
  if (/^https?:\/\//i.test(s)) return s;
  if (s.charAt(0) === "/") return (baseOrigin || PRIMARY_ORIGIN) + s;
  return (baseOrigin || PRIMARY_ORIGIN) + "/" + s;
}

function fixCoverUrl(raw, baseOrigin) {
  var u = fixUrl(raw, baseOrigin);
  if (!u) return "";
  return replaceHostsInUrl(u, OLD_IMAGE_HOSTS, NEW_IMAGE_HOST);
}

function fixPlayUrl(raw, baseOrigin) {
  var u = fixUrl(raw, baseOrigin);
  if (!u) return "";
  return replaceHostsInUrl(u, OLD_PLAY_HOSTS, NEW_PLAY_HOST);
}

function isM3u8Url(url) {
  var u = trim(url);
  if (!u) return false;
  if (/^https?:\/\//i.test(u) && /\.m3u8(\?|#|$)/i.test(u)) {
    return u.indexOf("?url=") === -1;
  }
  return false;
}

function buildCategoryMap(list) {
  var map = {};
  for (var i = 0; i < list.length; i++) {
    map[String(list[i].id)] = list[i].name;
  }
  return map;
}

var DEFAULT_CATEGORY_MAP = buildCategoryMap(DEFAULT_CATEGORIES);

function getActiveCategories() {
  return CATEGORY_CACHE && CATEGORY_CACHE.length ? CATEGORY_CACHE : DEFAULT_CATEGORIES;
}

function isParentCategory(key) {
  for (var i = 0; i < PARENT_CATEGORY_IDS.length; i++) {
    if (String(PARENT_CATEGORY_IDS[i]) === key) return true;
  }
  return false;
}

function mergeCategoriesFromApi(classList) {
  if (!classList || !classList.length) return;
  var seen = {};
  var merged = [];
  for (var i = 0; i < classList.length; i++) {
    var c = classList[i];
    if (!c) continue;
    var cid = trim(c.type_id != null ? c.type_id : c.id);
    var cname = cleanText(c.type_name != null ? c.type_name : c.name);
    if (!cid || !cname || seen[cid]) continue;
    if (EXCLUDED_CATEGORY_MAP[cid]) continue;
    seen[cid] = true;
    merged.push({ id: cid, name: cname });
  }
  if (merged.length > 0) {
    CATEGORY_CACHE = merged;
  }
}

function routeKey(route) {
  return route.origin + "|" + route.mode;
}

function loadLastRoute() {
  if (LAST_ROUTE_MEM) return LAST_ROUTE_MEM;
  try {
    if (typeof host !== "undefined" && host) {
      var val = null;
      if (typeof host.cacheGet === "function") val = host.cacheGet(ROUTE_CACHE_KEY);
      if (!val && typeof host.loadState === "function") {
        var st = host.loadState();
        if (st && st[ROUTE_CACHE_KEY]) val = st[ROUTE_CACHE_KEY];
      }
      if (val) {
        LAST_ROUTE_MEM = String(val);
        return LAST_ROUTE_MEM;
      }
    }
  } catch (e) {}
  return "";
}

function saveLastRoute(route) {
  var key = routeKey(route);
  LAST_ROUTE_MEM = key;
  try {
    if (typeof host !== "undefined" && host) {
      if (typeof host.cacheSet === "function") host.cacheSet(ROUTE_CACHE_KEY, key, 3600);
      if (typeof host.saveState === "function") {
        var st = {};
        if (typeof host.loadState === "function") {
          var prev = host.loadState();
          if (prev && typeof prev === "object") {
            for (var k in prev) {
              if (Object.prototype.hasOwnProperty.call(prev, k)) st[k] = prev[k];
            }
          }
        }
        st[ROUTE_CACHE_KEY] = key;
        host.saveState(st);
      }
    }
  } catch (e) {}
}

function getOrderedRoutes(overrideRoutes) {
  var base = overrideRoutes || ROUTES;
  var lastKey = loadLastRoute();
  if (!lastKey) return base;
  var ordered = [];
  for (var i = 0; i < base.length; i++) {
    if (routeKey(base[i]) === lastKey) ordered.push(base[i]);
  }
  for (var j = 0; j < base.length; j++) {
    if (routeKey(base[j]) !== lastKey) ordered.push(base[j]);
  }
  return ordered;
}

function buildQuery(params) {
  var parts = [];
  for (var k in params) {
    if (!Object.prototype.hasOwnProperty.call(params, k)) continue;
    var v = params[k];
    if (v == null || v === "") continue;
    parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(v)));
  }
  return parts.join("&");
}

function buildApiUrl(route, params) {
  var q = buildQuery(params);
  var url = route.origin + route.path;
  if (!q) return url;
  return url + (url.indexOf("?") === -1 ? "?" : "&") + q;
}

function performRequest(req) {
  if (typeof host !== "undefined" && host) {
    if (typeof host.fetch === "function") return host.fetch(req);
    if (typeof host.http === "function") return host.http(req);
  }
  throw new Error("宿主 HTTP 客户端不可用");
}

function isXmlMode(mode) {
  return mode === "xml" || mode === "xmlsea";
}

function extractXmlTag(block, tag) {
  var re = new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + tag + ">", "i");
  var m = block.match(re);
  return m ? m[1] : "";
}

function extractXmlAttr(tagText, attr) {
  var re = new RegExp(attr + "\\s*=\\s*[\"']([^\"']*)[\"']", "i");
  var m = tagText.match(re);
  return m ? decodeHtmlEntities(m[1]) : "";
}

function parseJsonResponse(body) {
  var data;
  try {
    data = JSON.parse(body);
  } catch (e) {
    throw new Error("JSON 解析失败: " + e.message);
  }
  if (!data || typeof data !== "object") throw new Error("JSON 响应为空");
  if (data.code != null && Number(data.code) !== 1 && data.msg) {
    throw new Error(String(data.msg));
  }
  if (data["class"] && data["class"].length) {
    mergeCategoriesFromApi(data["class"]);
  }
  return {
    page: parseInt(data.page, 10) || 1,
    pagecount: parseInt(data.pagecount, 10) || 1,
    total: parseInt(data.total, 10) || 0,
    list: data.list && data.list.length ? data.list : []
  };
}

function parseXmlResponse(body) {
  if (!/<rss|<list|<video|<rss\b/i.test(body)) {
    var msg = cleanText(extractXmlTag(body, "msg") || body).slice(0, 120);
    throw new Error("XML 响应格式无效" + (msg ? ": " + msg : ""));
  }
  var listOpenMatch = body.match(/<list\b([^>]*)>/i);
  var listAttrs = listOpenMatch ? listOpenMatch[1] : "";
  var page = parseInt(extractXmlAttr(listAttrs, "page"), 10) || 1;
  var pagecount = parseInt(extractXmlAttr(listAttrs, "pagecount"), 10) || 1;
  var total = parseInt(extractXmlAttr(listAttrs, "recordcount"), 10) || 0;

  // Parse <class><ty id="...">name</ty></class>
  var classBlock = extractXmlTag(body, "class");
  if (classBlock) {
    var tyRe = /<ty\b([^>]*)>([\s\S]*?)<\/ty>/gi;
    var tyMatch;
    var classes = [];
    while ((tyMatch = tyRe.exec(classBlock)) !== null) {
      classes.push({
        type_id: extractXmlAttr(tyMatch[1], "id"),
        type_name: cleanText(tyMatch[2])
      });
    }
    if (classes.length) mergeCategoriesFromApi(classes);
  }

  var items = [];
  var vidRe = /<video\b[^>]*>([\s\S]*?)<\/video>/gi;
  var vm;
  while ((vm = vidRe.exec(body)) !== null) {
    var vb = vm[1];
    var dlBlock = extractXmlTag(vb, "dl");
    var froms = [];
    var urls = [];
    if (dlBlock) {
      var ddRe = /<dd\b([^>]*)>([\s\S]*?)<\/dd>/gi;
      var dm;
      while ((dm = ddRe.exec(dlBlock)) !== null) {
        var flag = trim(extractXmlAttr(dm[1], "flag"));
        var val = trim(unwrapCdata(dm[2]));
        if (val) {
          froms.push(flag || "default");
          urls.push(val);
        }
      }
    }
    items.push({
      vod_id: cleanText(extractXmlTag(vb, "id")),
      type_id: cleanText(extractXmlTag(vb, "tid")),
      type_name: cleanText(extractXmlTag(vb, "type")),
      vod_name: cleanText(extractXmlTag(vb, "name")),
      vod_pic: trim(decodeHtmlEntities(unwrapCdata(extractXmlTag(vb, "pic")))),
      vod_remarks: cleanText(extractXmlTag(vb, "note") || extractXmlTag(vb, "state")),
      vod_time: cleanText(extractXmlTag(vb, "last")),
      vod_year: cleanText(extractXmlTag(vb, "year")),
      vod_area: cleanText(extractXmlTag(vb, "area")),
      vod_lang: cleanText(extractXmlTag(vb, "lang")),
      vod_actor: cleanText(extractXmlTag(vb, "actor")),
      vod_director: cleanText(extractXmlTag(vb, "director")),
      vod_content: stripHtml(unwrapCdata(extractXmlTag(vb, "des"))),
      vod_play_from: froms.length ? froms.join("$$$") : cleanText(extractXmlTag(vb, "dt")),
      vod_play_url: urls.join("$$$")
    });
  }

  return {
    page: page,
    pagecount: pagecount,
    total: total,
    list: items
  };
}

function requestApi(params, overrideRoutes) {
  var routes = getOrderedRoutes(overrideRoutes);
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
      if (!overrideRoutes) saveLastRoute(route);
      return { data: parsed, route: route };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error(SOURCE_NAME + "所有接口均不可用");
}

function parsePlaySources(playFrom, playUrl, baseOrigin) {
  var fromArr = String(playFrom == null ? "" : playFrom).split("$$$");
  var urlArr = String(playUrl == null ? "" : playUrl).split("$$$");
  var sources = [];
  for (var i = 0; i < urlArr.length; i++) {
    var rawGroup = trim(unwrapCdata(urlArr[i]));
    if (!rawGroup) continue;
    var name = cleanText(fromArr[i] || ("线路" + (i + 1)));
    var epParts = rawGroup.split("#");
    var episodes = [];
    var m3u8Count = 0;
    for (var j = 0; j < epParts.length; j++) {
      var epStr = trim(epParts[j]);
      if (!epStr) continue;
      var dollarIdx = epStr.indexOf("$");
      var epTitle = "第" + (episodes.length + 1) + "集";
      var rawLink = epStr;
      if (dollarIdx !== -1) {
        var left = trim(epStr.slice(0, dollarIdx));
        var right = trim(epStr.slice(dollarIdx + 1));
        if (left) epTitle = cleanText(left);
        rawLink = right;
      }
      var fixedLink = fixPlayUrl(rawLink, baseOrigin);
      if (!fixedLink) continue;
      if (isM3u8Url(fixedLink)) m3u8Count++;
      episodes.push({ title: epTitle, url: fixedLink });
    }
    if (episodes.length > 0) {
      sources.push({
        name: name,
        m3u8Count: m3u8Count,
        episodes: episodes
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
    } else if (cur.m3u8Count === best.m3u8Count) {
      var curPreferred = PREFERRED_PLAYER && cur.name.toLowerCase().indexOf(PREFERRED_PLAYER) !== -1;
      var bestPreferred = PREFERRED_PLAYER && best.name.toLowerCase().indexOf(PREFERRED_PLAYER) !== -1;
      if (curPreferred && !bestPreferred) {
        best = cur;
      } else if (curPreferred === bestPreferred && cur.episodes.length > best.episodes.length) {
        best = cur;
      }
    }
  }
  return best;
}

function mapDramaItem(item, baseOrigin, fallbackCatName) {
  if (!item || typeof item !== "object") return null;
  var cid = trim(item.vod_id);
  if (!cid) return null;
  var tid = trim(item.type_id);
  if (EXCLUDED_CATEGORY_MAP[tid]) return null;

  var title = cleanText(item.vod_name) || ("视频 " + cid);
  var cover = fixCoverUrl(item.vod_pic, baseOrigin);
  var activeMap = buildCategoryMap(getActiveCategories());
  var catName = cleanText(item.type_name) || activeMap[tid] || DEFAULT_CATEGORY_MAP[tid] || fallbackCatName || "";
  var remark = cleanText(item.vod_remarks);
  var date = trim(cleanText(item.vod_time)).slice(0, 10);
  var desc = stripHtml(item.vod_content || item.vod_blurb);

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
  var raw = String((task && (task.dramaId || task.sourceId || task.id)) || "");
  var prefix = getSourceId() + ":";
  if (raw.indexOf(prefix) === 0) return raw.slice(prefix.length);
  return raw;
}

function buildMediaResponse(rawUrl, referer) {
  var url = fixPlayUrl(rawUrl, referer);
  if (!url) throw new Error(SOURCE_NAME + "播放地址无效");

  if (isM3u8Url(url)) {
    var media = { url: url, referer: referer || (PRIMARY_ORIGIN + "/") };
    if (typeof host !== "undefined" && host && typeof host.prepareWebMedia === "function") {
      return host.prepareWebMedia(media, SOURCE_NAME);
    }
    return media;
  }

  var parserUrl = url.indexOf(PARSER_PREFIX) === 0
    ? url
    : PARSER_PREFIX + encodeURIComponent(url);
  return {
    url: parserUrl,
    referer: referer || (PRIMARY_ORIGIN + "/")
  };
}

function validCategory(category) {
  if (category == null || category === "" || category === "all" || category === "latest" || category === "0") {
    return true;
  }
  var key = trim(category);
  if (EXCLUDED_CATEGORY_MAP[key]) return false;
  if (isParentCategory(key)) return true;
  var active = getActiveCategories();
  for (var i = 0; i < active.length; i++) {
    if (String(active[i].id) === key) return true;
  }
  return DEFAULT_CATEGORY_MAP.hasOwnProperty(key);
}

function categories(force) {
  if (force || !CATEGORY_CACHE) {
    try {
      requestApi({ ac: "list", pg: 1 });
    } catch (e) {}
  }
  var list = getActiveCategories();
  var out = [];
  for (var i = 0; i < list.length; i++) {
    if (EXCLUDED_CATEGORY_MAP[String(list[i].id)]) continue;
    out.push({ id: String(list[i].id), name: list[i].name });
  }
  return out;
}

function catalogPage(page, category) {
  var p = Math.max(1, parseInt(page, 10) || 1);
  if (!validCategory(category)) {
    throw new Error(SOURCE_NAME + "不支持分类 " + category);
  }
  var key = (category == null || category === "all" || category === "latest" || category === "0") ? "" : trim(category);
  var params = { ac: "detail", pg: p };
  if (key) params.t = key;
  var activeMap = buildCategoryMap(getActiveCategories());
  var result = requestApi(params);
  return mapListResponse(result, p, activeMap[key] || "");
}

function search(page, query) {
  var p = Math.max(1, parseInt(page, 10) || 1);
  var kw = trim(query);
  if (!kw) return { items: [], hasMore: false };
  try {
    var result = requestApi({ ac: "detail", wd: kw, pg: p });
    return mapListResponse(result, p, "搜索");
  } catch (err) {
    if (ALLOW_SEARCH_DISABLED && /搜索|暂不支持|关闭|disabled/i.test(String(err && err.message || ""))) {
      return { items: [], hasMore: false };
    }
    throw err;
  }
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
  var origin = result.route.origin;
  var drama = mapDramaItem(item, origin, "");
  if (!drama) {
    throw new Error(SOURCE_NAME + "视频详情解析失败");
  }

  var sources = parsePlaySources(item.vod_play_from, item.vod_play_url, origin);
  var best = pickBestSource(sources);

  if (typeof FALLBACK_M3U8_ROUTES !== "undefined" && FALLBACK_M3U8_ROUTES && (!best || best.m3u8Count === 0)) {
    try {
      var m3u8Res = requestApi({ ac: "detail", ids: cid }, FALLBACK_M3U8_ROUTES);
      var m3u8Item = m3u8Res.data.list && m3u8Res.data.list[0];
      if (m3u8Item) {
        var extraSources = parsePlaySources(m3u8Item.vod_play_from, m3u8Item.vod_play_url, m3u8Res.route.origin);
        var extraBest = pickBestSource(extraSources);
        if (extraBest && extraBest.m3u8Count > 0) {
          best = extraBest;
        }
      }
    } catch (e) {}
  }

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
  var candidate = trim(chapter.videoUrl || (task && (task.url || task.playUrl)) || "");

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
  var idx = parseInt(task && task.episodeIndex, 10);
  if (isNaN(idx) || idx < 0 || idx >= chapters.length) idx = 0;
  return buildMediaResponse(chapters[idx].videoUrl, chapters[idx].referer || referer);
}

module.exports = {
  validCategory: validCategory,
  categories: categories,
  catalogPage: catalogPage,
  search: search,
  detail: detail,
  resolveMedia: resolveMedia
};
