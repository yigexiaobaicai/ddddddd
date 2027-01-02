// 香奶儿 — guoapp 原生精简插件（API 1，纯 ES5，零外部依赖）
// 纯接口采集站：https://www.gdlsp.com/api/xml.php（无网页版官网，根目录为空响应）
// 2026-12-20 实测：ac=videolist 返回带 pic/dl 的 RSS XML；ac=detail&ids= 取详情；
// t=tid 过滤分类（有效 tid 20–32，共 13 类，合计 24999 条）；wd= 搜索可用；pg= 分页。
// 接口 <class> 为空、不返回分类名，分类暂以「分类+tid」命名（32 采样均为动漫，命名动漫）。
// 封面域名 *.xiangerwa.com，播放域名 *.balecao.com（m3u8 直链，flag=ckplayer）。

var SOURCE_ID = "xiangnaier";
var SOURCE_NAME = "香奶儿";
var UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
var ORIGIN = "https://www.gdlsp.com";
var API_PATH = "/api/xml.php";

var CATEGORIES = [
  { id: "20", name: "分类20" },
  { id: "21", name: "分类21" },
  { id: "22", name: "分类22" },
  { id: "23", name: "分类23" },
  { id: "24", name: "分类24" },
  { id: "25", name: "分类25" },
  { id: "26", name: "分类26" },
  { id: "27", name: "分类27" },
  { id: "28", name: "分类28" },
  { id: "29", name: "分类29" },
  { id: "30", name: "分类30" },
  { id: "31", name: "分类31" },
  { id: "32", name: "动漫" }
];

var CATEGORY_MAP = {};
(function () {
  for (var i = 0; i < CATEGORIES.length; i++) {
    CATEGORY_MAP[CATEGORIES[i].id] = CATEGORIES[i].name;
  }
})();

var NAMED_ENTITIES = {
  "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"',
  "&apos;": "'", "&#39;": "'", "&nbsp;": " "
};

function trim(s) {
  return String(s == null ? "" : s).replace(/^\s+|\s+$/g, "");
}

function truncate(text, limit) {
  var s = trim(text);
  return s.length <= limit ? s : s.slice(0, limit) + "…";
}

function fromCodePointSafe(code) {
  if (isNaN(code) || code < 0 || code > 0x10ffff) return "";
  if (code <= 0xffff) return String.fromCharCode(code);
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

function fixUrl(raw) {
  var u = trim(decodeEntities(unwrapCdata(raw)));
  if (!u) return "";
  if (u.indexOf("//") === 0) u = "https:" + u;
  else if (u.charAt(0) === "/") u = ORIGIN + u;
  if (!/^https?:\/\//i.test(u)) return "";
  return u;
}

function isM3u8Url(url) {
  return !!url && /\.m3u8(?:$|[?#&])/i.test(String(url));
}

function validCategory(category) {
  if (category == null || category === "" || category === "all") return true;
  return CATEGORY_MAP.hasOwnProperty(trim(category));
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

// ---------- 轻量 ES5 XML 解析（RSS 采集格式） ----------

function getAttr(attrStr, name) {
  var re = new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')", "i");
  var m = re.exec(attrStr || "");
  if (!m) return "";
  return decodeEntities(m[1] != null ? m[1] : m[2]);
}

function extractTagValue(xmlBlock, tagName) {
  var re = new RegExp("<" + tagName + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tagName + ">", "i");
  var m = re.exec(xmlBlock || "");
  return m ? m[1] : "";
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
    playFromList.push(flag || fallbackFlag || ("线路" + (playFromList.length + 1)));
    playUrlList.push(trim(decodeEntities(unwrapCdata(dm[2]))));
  }
  return { playFrom: playFromList.join("$$$"), playUrl: playUrlList.join("$$$") };
}

function parseXmlResponse(body) {
  var text = String(body == null ? "" : body);
  if (text.indexOf("<rss") < 0 && text.indexOf("<list") < 0) {
    throw new Error("XML 响应结构无效");
  }
  var page = 1, pagecount = 1, total = 0;
  var listMatch = /<list\b([^>]*)>/i.exec(text);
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
    var play = parseXmlPlaySources(block);
    items.push({
      vod_id: trim(cleanText(extractTagValue(block, "id"))),
      type_id: trim(cleanText(extractTagValue(block, "tid"))),
      type_name: unwrapCdata(extractTagValue(block, "type")),
      vod_name: unwrapCdata(extractTagValue(block, "name")),
      vod_pic: unwrapCdata(extractTagValue(block, "pic")),
      vod_remarks: unwrapCdata(extractTagValue(block, "note") || extractTagValue(block, "state")),
      vod_time: unwrapCdata(extractTagValue(block, "last") || extractTagValue(block, "time")),
      vod_content: unwrapCdata(extractTagValue(block, "des")),
      vod_actor: cleanText(extractTagValue(block, "actor")),
      vod_director: cleanText(extractTagValue(block, "director")),
      vod_area: cleanText(extractTagValue(block, "area")),
      vod_year: cleanText(extractTagValue(block, "year")),
      vod_lang: cleanText(extractTagValue(block, "lang")),
      vod_play_from: play.playFrom,
      vod_play_url: play.playUrl
    });
  }
  return { code: 1, page: page, pagecount: pagecount, total: total, list: items };
}

function performRequest(req) {
  if (typeof host !== "undefined" && host) {
    if (typeof host.fetch === "function") return host.fetch(req);
    if (typeof host.http === "function") return host.http(req);
  }
  throw new Error("宿主 HTTP 客户端不可用");
}

function requestApi(params) {
  var url = ORIGIN + API_PATH + buildQuery(params);
  var res;
  try {
    res = performRequest({
      method: "GET",
      url: url,
      headers: { "User-Agent": UA, Referer: ORIGIN + "/" },
      followRedirects: true,
      timeoutMs: 15000
    });
  } catch (e) {
    throw new Error(SOURCE_NAME + "接口不可用，请稍后重试" +
      (e && e.message ? "（" + e.message + "）" : ""));
  }
  var status = res && typeof res.status === "number" ? res.status : 0;
  if (res && res.blocked) throw new Error(SOURCE_NAME + "线路被拦截");
  if (status && (status < 200 || status >= 300)) {
    throw new Error(SOURCE_NAME + "接口 HTTP " + status);
  }
  var body = res && res.body != null ? String(res.body) : "";
  if (!trim(body)) throw new Error(SOURCE_NAME + "接口响应为空");
  return parseXmlResponse(body);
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

function parsePlaySources(playFromStr, playUrlStr) {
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
      var epTitle = "", epUrl = "";
      if (dollarIdx >= 0) {
        epTitle = cleanText(seg.slice(0, dollarIdx));
        epUrl = fixUrl(seg.slice(dollarIdx + 1));
      } else {
        epUrl = fixUrl(seg);
      }
      if (!epUrl) continue;
      if (!epTitle) epTitle = epParts.length > 1 ? ("第" + (episodes.length + 1) + "集") : "正片";
      var directM3u8 = isM3u8Url(epUrl);
      if (directM3u8) m3u8Count++;
      episodes.push({ title: epTitle, url: epUrl, isM3u8: directM3u8 });
    }
    if (episodes.length > 0) {
      sources.push({ name: sourceName, episodes: episodes, m3u8Count: m3u8Count });
    }
  }
  return sources;
}

function pickBestSource(sources) {
  if (!sources || !sources.length) return null;
  var best = sources[0];
  for (var i = 1; i < sources.length; i++) {
    var cur = sources[i];
    if (cur.m3u8Count > best.m3u8Count ||
        (cur.m3u8Count === best.m3u8Count && cur.episodes.length > best.episodes.length)) {
      best = cur;
    }
  }
  return best;
}

function mapDramaItem(item, fallbackCatName) {
  if (!item || typeof item !== "object") return null;
  var cid = trim(item.vod_id);
  if (!cid) return null;
  var tid = trim(item.type_id);
  var title = cleanText(item.vod_name) || ("视频 " + cid);
  var cover = fixUrl(item.vod_pic);
  var catName = cleanText(item.type_name) || CATEGORY_MAP[tid] || fallbackCatName || "";
  var remark = cleanText(item.vod_remarks);
  var date = trim(cleanText(item.vod_time)).slice(0, 10);
  var desc = cleanText(item.vod_content);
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

function mapListResponse(data, fallbackCatName) {
  var items = [];
  var rawList = data.list || [];
  for (var i = 0; i < rawList.length; i++) {
    var drama = mapDramaItem(rawList[i], fallbackCatName);
    if (drama) items.push(drama);
  }
  return { items: items, hasMore: data.page < data.pagecount };
}

function extractDramaCid(task) {
  var raw = String((task && task.dramaId) || "");
  var prefix = getSourceId() + ":";
  if (raw.indexOf(prefix) === 0) return raw.slice(prefix.length);
  return raw;
}

function buildMediaResponse(rawUrl, referer) {
  var url = fixUrl(rawUrl);
  if (!url) throw new Error(SOURCE_NAME + "播放地址无效");
  var media = { url: url, referer: referer || (ORIGIN + "/") };
  if (isM3u8Url(url) && typeof host !== "undefined" && host &&
      typeof host.prepareWebMedia === "function") {
    return host.prepareWebMedia(media, SOURCE_NAME);
  }
  return media;
}

// ---------- 模块导出（全部同步函数） ----------

function categories(force) {
  var out = [];
  for (var i = 0; i < CATEGORIES.length; i++) {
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
  var params = { ac: "videolist", pg: p };
  if (key) params.t = key;
  return mapListResponse(requestApi(params), key ? (CATEGORY_MAP[key] || "") : "");
}

function search(page, query) {
  var p = Math.max(1, parseInt(page, 10) || 1);
  var kw = trim(query);
  if (!kw) return { items: [], hasMore: false };
  return mapListResponse(requestApi({ ac: "videolist", wd: kw, pg: p }), "搜索");
}

function detail(sourceId) {
  var cid = trim(sourceId);
  if (!/^\d+$/.test(cid)) throw new Error(SOURCE_NAME + "视频 ID 无效");
  var data = requestApi({ ac: "detail", ids: cid });
  var item = (data.list || [])[0];
  if (!item) throw new Error(SOURCE_NAME + "未找到视频 " + cid);
  var drama = mapDramaItem(item, "");
  if (!drama) throw new Error(SOURCE_NAME + "视频详情解析失败");

  var sources = parsePlaySources(item.vod_play_from, item.vod_play_url);
  var best = pickBestSource(sources);
  var chapters = [];
  var referer = ORIGIN + "/";
  if (best && best.episodes.length > 0) {
    for (var i = 0; i < best.episodes.length; i++) {
      chapters.push({
        id: makeChapterId(cid, String(i)),
        source: getSourceId(),
        title: best.episodes[i].title,
        currentEpisode: i + 1,
        videoUrl: best.episodes[i].url,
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
  return { drama: drama, chapters: chapters };
}

function resolveMedia(task) {
  var chapter = (task && task.chapter) || {};
  var referer = chapter.referer || chapter.pageUrl || (ORIGIN + "/");
  var candidate = trim(chapter.videoUrl);
  if (candidate && /^https?:\/\//i.test(candidate)) {
    return buildMediaResponse(candidate, referer);
  }
  var cid = extractDramaCid(task);
  if (!/^\d+$/.test(cid)) {
    throw new Error(SOURCE_NAME + "播放信息无效，请刷新详情");
  }
  var chapters = detail(cid).chapters || [];
  if (!chapters.length) throw new Error(SOURCE_NAME + "暂无可用播放线路");
  var target = chapters[0];
  var targetId = trim(chapter.id);
  var targetEp = typeof chapter.currentEpisode === "number" ? chapter.currentEpisode : 0;
  for (var i = 0; i < chapters.length; i++) {
    if (targetId && chapters[i].id === targetId) { target = chapters[i]; break; }
    if (targetEp > 0 && chapters[i].currentEpisode === targetEp) { target = chapters[i]; break; }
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
