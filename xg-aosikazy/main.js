// 奥斯卡资源网 — guoapp 原生站源模块（api: 1）
// 基于站点首页公开的标准 MacCMS V10 采集接口（JSON / XML）。
// 纯 ES5 语法、零外部依赖、同步返回；兼容无 fetch/URL/Buffer 的受限 JS 宿主。

var SOURCE_NAME = "奥斯卡资源网";
var UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

var ENDPOINTS = [
  { key: "aosikazy1:json", base: "https://aosikazy1.com", url: "https://aosikazy1.com/api.php/provide/vod/", type: "json" },
  { key: "aosikazy1:xml",  base: "https://aosikazy1.com", url: "https://aosikazy1.com/api.php/provide/vod/at/xml", type: "xml" },
  { key: "aosikazy3:json", base: "https://aosikazy3.com", url: "https://aosikazy3.com/api.php/provide/vod/", type: "json" },
  { key: "aosikazy3:xml",  base: "https://aosikazy3.com", url: "https://aosikazy3.com/api.php/provide/vod/at/xml", type: "xml" },
  { key: "aosikazy:json",  base: "https://aosikazy.com",  url: "https://aosikazy.com/api.php/provide/vod/", type: "json" },
  { key: "aosikazy:xml",   base: "https://aosikazy.com",  url: "https://aosikazy.com/api.php/provide/vod/at/xml", type: "xml" }
];

// 仅在拿不到 .m3u8 直链时回退使用解析前缀
var PARSER_PREFIXES = [
  "https://jxmaxa.com/play.html?url=",
  "https://jxmaxa.com/?url="
];

// 站点公告老图片域名替换规则
var IMAGE_HOST_TARGET = "fxfexwiudsx.com";
var OLD_IMAGE_HOSTS = [
  "imgaosika.com",
  "pic.youkuimg.com",
  "wdeab01.com",
  "imgaskzy.com"
];

// 大区父分类 ID（允许通过 validCategory 与 API 查询）
var PARENT_CATEGORY_IDS = {
  "33": "视频一区",
  "34": "视频二区",
  "36": "视频三区",
  "44": "视频四区"
};

// 24 个子分类 + 最新（按四区顺序）
var BASE_CATEGORIES = [
  { id: "latest", name: "最新", tid: "" },
  // 一区 (33)
  { id: "21", name: "中文字幕", tid: "21", pid: "33" },
  { id: "22", name: "国产传媒", tid: "22", pid: "33" },
  { id: "23", name: "日本有码", tid: "23", pid: "33" },
  { id: "24", name: "日本无码", tid: "24", pid: "33" },
  { id: "25", name: "欧美无码", tid: "25", pid: "33" },
  { id: "26", name: "强奸乱伦", tid: "26", pid: "33" },
  { id: "27", name: "制服诱惑", tid: "27", pid: "33" },
  // 二区 (34)
  { id: "20", name: "国产视频", tid: "20", pid: "34" },
  { id: "29", name: "激情动漫", tid: "29", pid: "34" },
  { id: "30", name: "明星换脸", tid: "30", pid: "34" },
  { id: "31", name: "抖阴视频", tid: "31", pid: "34" },
  { id: "32", name: "女优明星", tid: "32", pid: "34" },
  { id: "35", name: "网曝黑料", tid: "35", pid: "34" },
  { id: "45", name: "人妖系列", tid: "45", pid: "34" },
  // 三区 (36)
  { id: "37", name: "伦理三级", tid: "37", pid: "36" },
  { id: "38", name: "AV解说",   tid: "38", pid: "36" },
  { id: "39", name: "SM调教",   tid: "39", pid: "36" },
  { id: "40", name: "萝莉少女", tid: "40", pid: "36" },
  { id: "41", name: "极品媚黑", tid: "41", pid: "36" },
  { id: "42", name: "女同性恋", tid: "42", pid: "36" },
  { id: "43", name: "网红头条", tid: "43", pid: "36" },
  // 四区 (44)
  { id: "28", name: "国产主播", tid: "28", pid: "44" },
  { id: "46", name: "韩国主播", tid: "46", pid: "44" },
  { id: "47", name: "VR视角",   tid: "47", pid: "44" }
];

var NAMED_ENTITIES = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
  "&#39;": "'",
  "&nbsp;": " "
};

var MEM_ENDPOINT_KEY = "";
var MEM_CATEGORIES = null;
var MEM_CATEGORIES_AT = 0;
var CATEGORY_CACHE_TTL_MS = 60 * 60 * 1000;

// ---------- 通用工具（纯 ES5） ----------

function trimStr(val) {
  return String(val == null ? "" : val).replace(/^\s+|\s+$/g, "");
}

function truncate(text, limit) {
  var s = trimStr(text);
  if (s.length <= limit) return s;
  return s.substring(0, limit) + "…";
}

function codePointToStr(cp) {
  if (isNaN(cp) || cp < 0 || cp > 0x10ffff) return "";
  if (cp <= 0xffff) return String.fromCharCode(cp);
  var u = cp - 0x10000;
  return String.fromCharCode(0xd800 + (u >> 10), 0xdc00 + (u & 0x3ff));
}

function decodeEntities(text) {
  var out = String(text == null ? "" : text);
  var round, next;
  for (round = 0; round < 3; round++) {
    next = out
      .replace(/&(?:amp|lt|gt|quot|apos|#39|nbsp);/g, function (e) {
        return NAMED_ENTITIES[e] || e;
      })
      .replace(/&#x([0-9a-fA-F]+);/g, function (_, hex) {
        return codePointToStr(parseInt(hex, 16));
      })
      .replace(/&#(\d+);/g, function (_, dec) {
        return codePointToStr(parseInt(dec, 10));
      });
    if (next === out) break;
    out = next;
  }
  return out;
}

function stripCdata(text) {
  var s = String(text == null ? "" : text);
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
}

function cleanText(raw) {
  var s = stripCdata(raw);
  s = s
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  return trimStr(decodeEntities(s).replace(/\s+/g, " "));
}

function replaceOldImageHost(url) {
  var u = trimStr(decodeEntities(url));
  if (!u) return "";
  if (u.indexOf("//") === 0) {
    u = "https:" + u;
  }
  var m = /^(https?:\/\/)([^\/?#]+)([\s\S]*)$/i.exec(u);
  if (!m) return u;
  var scheme = m[1].toLowerCase();
  var hostPart = m[2];
  var rest = m[3];
  var port = "";
  var portIdx = hostPart.indexOf(":");
  if (portIdx > -1) {
    port = hostPart.slice(portIdx);
    hostPart = hostPart.slice(0, portIdx);
  }
  var lowerHost = hostPart.toLowerCase();
  var i, oldHost;
  for (i = 0; i < OLD_IMAGE_HOSTS.length; i++) {
    oldHost = OLD_IMAGE_HOSTS[i];
    if (
      lowerHost === oldHost ||
      lowerHost.slice(-(oldHost.length + 1)) === "." + oldHost
    ) {
      return scheme + IMAGE_HOST_TARGET + port + rest;
    }
  }
  return scheme + hostPart + port + rest;
}

function normalizeImageUrl(raw, base) {
  var u = trimStr(decodeEntities(raw));
  if (!u) return "";
  if (u.indexOf("//") === 0) {
    u = "https:" + u;
  } else if (u.charAt(0) === "/") {
    u = (base || ENDPOINTS[0].base) + u;
  } else if (!/^https?:\/\//i.test(u)) {
    return "";
  }
  return replaceOldImageHost(u);
}

function isM3u8Url(url) {
  if (!url) return false;
  var clean = String(url).split("#")[0].split("?")[0].toLowerCase();
  if (clean.slice(-5) === ".m3u8") return true;
  return String(url).toLowerCase().indexOf(".m3u8") > -1;
}

function urlOrigin(url) {
  var m = /^(https?:\/\/[^\/?#]+)/i.exec(String(url || ""));
  return m ? m[1] : ENDPOINTS[0].base;
}

function safeCacheGet(key) {
  try {
    if (typeof host !== "undefined" && host.cacheGet) {
      return host.cacheGet(key);
    }
  } catch (e) { /* 忽略 */ }
  return null;
}

function safeCacheSet(key, value, ttlMs) {
  try {
    if (typeof host !== "undefined" && host.cacheSet) {
      host.cacheSet(key, value, ttlMs || 0);
    }
  } catch (e) { /* 忽略 */ }
}

function safeLoadState(key) {
  try {
    if (typeof host !== "undefined" && host.loadState) {
      return host.loadState(key);
    }
  } catch (e) { /* 忽略 */ }
  return null;
}

function safeSaveState(key, value) {
  try {
    if (typeof host !== "undefined" && host.saveState) {
      host.saveState(key, value);
    }
  } catch (e) { /* 忽略 */ }
}

// ---------- 线路缓存与回退 ----------

function getCachedEndpointKey() {
  if (MEM_ENDPOINT_KEY) return MEM_ENDPOINT_KEY;
  var cached = safeCacheGet("lastEndpoint");
  if (cached) {
    MEM_ENDPOINT_KEY = String(cached);
    return MEM_ENDPOINT_KEY;
  }
  var saved = safeLoadState("lastEndpoint");
  if (saved) {
    MEM_ENDPOINT_KEY = String(saved);
    return MEM_ENDPOINT_KEY;
  }
  return "";
}

function setCachedEndpointKey(key) {
  if (!key) return;
  MEM_ENDPOINT_KEY = key;
  safeCacheSet("lastEndpoint", key, 0);
  safeSaveState("lastEndpoint", key);
}

function orderedEndpoints() {
  var preferred = getCachedEndpointKey();
  var out = [];
  var i;
  if (preferred) {
    for (i = 0; i < ENDPOINTS.length; i++) {
      if (ENDPOINTS[i].key === preferred) {
        out.push(ENDPOINTS[i]);
        break;
      }
    }
  }
  for (i = 0; i < ENDPOINTS.length; i++) {
    if (ENDPOINTS[i].key !== preferred) {
      out.push(ENDPOINTS[i]);
    }
  }
  return out;
}

function buildQueryUrl(endpoint, params) {
  var pairs = [];
  var k;
  for (k in params) {
    if (Object.prototype.hasOwnProperty.call(params, k)) {
      if (params[k] !== "" && params[k] != null) {
        pairs.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(params[k])));
      }
    }
  }
  var qs = pairs.join("&");
  if (!qs) return endpoint.url;
  return endpoint.url + (endpoint.url.indexOf("?") > -1 ? "&" : "?") + qs;
}

// ---------- 轻量 XML 解析（MacCMS V10） ----------

function getXmlAttr(attrText, name) {
  var re = new RegExp("\\b" + name + "\\s*=\\s*[\"']([^\"']*)[\"']", "i");
  var m = re.exec(attrText || "");
  return m ? decodeEntities(m[1]) : "";
}

function getXmlTagText(block, tagName) {
  var re = new RegExp("<" + tagName + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + tagName + ">", "i");
  var m = re.exec(block || "");
  if (!m) return "";
  return decodeEntities(stripCdata(m[1]));
}

function parseXmlClasses(xml) {
  var classes = [];
  var classMatch = /<class\b[^>]*>([\s\S]*?)<\/class>/i.exec(xml || "");
  if (!classMatch) return classes;
  var re = /<ty\b([^>]*)>([\s\S]*?)<\/ty>/gi;
  var m, id, name;
  while ((m = re.exec(classMatch[1])) !== null) {
    id = trimStr(getXmlAttr(m[1], "id"));
    name = cleanText(m[2]);
    if (id && name) {
      classes.push({ type_id: id, type_name: name });
    }
  }
  return classes;
}

function parseXmlVideos(xml) {
  var list = [];
  var listMatch = /<list\b([^>]*)>([\s\S]*?)<\/list>/i.exec(xml || "");
  var attrs = listMatch ? listMatch[1] : "";
  var body = listMatch ? listMatch[2] : (xml || "");
  var page = parseInt(getXmlAttr(attrs, "page"), 10) || 1;
  var pagecount = parseInt(getXmlAttr(attrs, "pagecount"), 10) || 1;
  var total = parseInt(getXmlAttr(attrs, "recordcount"), 10) || 0;

  var videoRe = /<video\b[^>]*>([\s\S]*?)<\/video>/gi;
  var vm, vblock, dlMatch, ddRe, dm, fromArr, urlArr, flag, ddVal;
  while ((vm = videoRe.exec(body)) !== null) {
    vblock = vm[1];
    fromArr = [];
    urlArr = [];
    dlMatch = /<dl\b[^>]*>([\s\S]*?)<\/dl>/i.exec(vblock);
    if (dlMatch) {
      ddRe = /<dd\b([^>]*)>([\s\S]*?)<\/dd>/gi;
      while ((dm = ddRe.exec(dlMatch[1])) !== null) {
        flag = trimStr(getXmlAttr(dm[1], "flag"));
        ddVal = trimStr(decodeEntities(stripCdata(dm[2])));
        if (ddVal) {
          fromArr.push(flag || ("line" + (fromArr.length + 1)));
          urlArr.push(ddVal);
        }
      }
    }
    list.push({
      vod_id: trimStr(getXmlTagText(vblock, "id")),
      type_id: trimStr(getXmlTagText(vblock, "tid")),
      type_name: cleanText(getXmlTagText(vblock, "type")),
      vod_name: cleanText(getXmlTagText(vblock, "name")),
      vod_pic: trimStr(getXmlTagText(vblock, "pic")),
      vod_remarks: cleanText(getXmlTagText(vblock, "note")),
      vod_time: trimStr(getXmlTagText(vblock, "last")),
      vod_lang: cleanText(getXmlTagText(vblock, "lang")),
      vod_area: cleanText(getXmlTagText(vblock, "area")),
      vod_year: cleanText(getXmlTagText(vblock, "year")),
      vod_actor: cleanText(getXmlTagText(vblock, "actor")),
      vod_director: cleanText(getXmlTagText(vblock, "director")),
      vod_content: cleanText(getXmlTagText(vblock, "des")),
      vod_play_from: fromArr.join("$$$"),
      vod_play_url: urlArr.join("$$$")
    });
  }

  return {
    page: page,
    pagecount: pagecount,
    total: total,
    list: list,
    "class": parseXmlClasses(xml)
  };
}

function parseApiResponse(endpoint, body) {
  var text = trimStr(body);
  if (!text) throw new Error("接口返回为空");
  if (endpoint.type === "json") {
    var data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error("JSON 解析失败");
    }
    if (!data || typeof data !== "object") {
      throw new Error("JSON 结构异常");
    }
    if (typeof data.code !== "undefined" && Number(data.code) !== 1 && Number(data.code) !== 0) {
      throw new Error(data.msg ? String(data.msg) : "接口返回错误码 " + data.code);
    }
    if (!data.list && !data["class"]) {
      throw new Error("JSON 缺少 list/class 字段");
    }
    return {
      page: parseInt(data.page, 10) || 1,
      pagecount: parseInt(data.pagecount, 10) || 1,
      total: parseInt(data.total, 10) || 0,
      list: Object.prototype.toString.call(data.list) === "[object Array]" ? data.list : [],
      "class": Object.prototype.toString.call(data["class"]) === "[object Array]" ? data["class"] : []
    };
  }

  // XML
  if (text.indexOf("<rss") < 0 && text.indexOf("<list") < 0 && text.indexOf("<class") < 0) {
    throw new Error("XML 结构异常");
  }
  return parseXmlVideos(text);
}

function requestApi(params) {
  var list = orderedEndpoints();
  var lastError = null;
  var i, ep, url, res, status, body, parsed;
  for (i = 0; i < list.length; i++) {
    ep = list[i];
    try {
      url = buildQueryUrl(ep, params);
      res = host.fetch({
        method: "GET",
        url: url,
        headers: {
          "User-Agent": UA,
          "Referer": ep.base + "/"
        },
        followRedirects: true,
        timeoutMs: 15000
      });
      if (res && res.blocked) {
        throw new Error("线路被拦截");
      }
      status = res && typeof res.status === "number" ? res.status : 0;
      if (status && (status < 200 || status >= 300)) {
        throw new Error("HTTP " + status);
      }
      body = res && res.body != null ? String(res.body) : "";
      parsed = parseApiResponse(ep, body);
      setCachedEndpointKey(ep.key);
      return { endpoint: ep, data: parsed };
    } catch (e) {
      lastError = e;
    }
  }
  throw new Error(
    SOURCE_NAME +
      "全部接口均不可用，请稍后重试" +
      (lastError && lastError.message ? "（" + lastError.message + "）" : "")
  );
}

// ---------- 播放线路解析 ----------

function parsePlaySources(playFrom, playUrl) {
  var fromRaw = String(playFrom == null ? "" : playFrom);
  var urlRaw = String(playUrl == null ? "" : playUrl);
  if (!trimStr(urlRaw)) return [];

  var fromParts = fromRaw ? fromRaw.split("$$$") : [];
  var urlParts = urlRaw.split("$$$");
  var sources = [];
  var i, flag, groupStr, epParts, j, entry, dollarIdx, label, rawLink, episodes, m3u8Count;

  for (i = 0; i < urlParts.length; i++) {
    groupStr = trimStr(urlParts[i]);
    if (!groupStr) continue;
    flag = trimStr(fromParts[i] || ("线路" + (i + 1)));
    epParts = groupStr.split("#");
    episodes = [];
    m3u8Count = 0;
    for (j = 0; j < epParts.length; j++) {
      entry = trimStr(epParts[j]);
      if (!entry) continue;
      dollarIdx = entry.indexOf("$");
      if (dollarIdx > -1) {
        label = trimStr(entry.slice(0, dollarIdx));
        rawLink = trimStr(entry.slice(dollarIdx + 1));
      } else {
        label = "";
        rawLink = entry;
      }
      if (!rawLink) continue;
      rawLink = decodeEntities(rawLink);
      if (rawLink.indexOf("//") === 0) rawLink = "https:" + rawLink;
      if (isM3u8Url(rawLink)) m3u8Count++;
      episodes.push({
        label: label || (epParts.length > 1 ? "第" + (episodes.length + 1) + "集" : "正片"),
        url: rawLink,
        isM3u8: isM3u8Url(rawLink)
      });
    }
    if (episodes.length > 0) {
      sources.push({
        flag: flag,
        episodes: episodes,
        m3u8Count: m3u8Count,
        flagIsM3u8: flag.toLowerCase().indexOf("m3u8") > -1
      });
    }
  }
  return sources;
}

function selectBestPlaySource(playFrom, playUrl) {
  var sources = parsePlaySources(playFrom, playUrl);
  if (!sources.length) return null;
  var best = sources[0];
  var bestScore = (best.m3u8Count > 0 ? 1000 : 0) + (best.flagIsM3u8 ? 100 : 0) + best.m3u8Count * 10 + best.episodes.length;
  var i, s, score;
  for (i = 1; i < sources.length; i++) {
    s = sources[i];
    score = (s.m3u8Count > 0 ? 1000 : 0) + (s.flagIsM3u8 ? 100 : 0) + s.m3u8Count * 10 + s.episodes.length;
    if (score > bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best;
}

// ---------- 分类辅助 ----------

function findKnownCategory(id) {
  var key = String(id == null ? "" : id);
  var i;
  for (i = 0; i < BASE_CATEGORIES.length; i++) {
    if (BASE_CATEGORIES[i].id === key) return BASE_CATEGORIES[i];
  }
  if (PARENT_CATEGORY_IDS[key]) {
    return { id: key, name: PARENT_CATEGORY_IDS[key], tid: key };
  }
  if (MEM_CATEGORIES) {
    for (i = 0; i < MEM_CATEGORIES.length; i++) {
      if (MEM_CATEGORIES[i].id === key) return MEM_CATEGORIES[i];
    }
  }
  return null;
}

function mergeCategories(apiClasses) {
  var out = [];
  var seen = {};
  var i, c, id, name;
  for (i = 0; i < BASE_CATEGORIES.length; i++) {
    c = BASE_CATEGORIES[i];
    out.push({ id: c.id, name: c.name });
    seen[c.id] = 1;
  }
  if (apiClasses && apiClasses.length) {
    for (i = 0; i < apiClasses.length; i++) {
      c = apiClasses[i];
      id = trimStr(c && c.type_id != null ? c.type_id : "");
      name = cleanText(c && c.type_name != null ? c.type_name : "");
      if (!id || !name || seen[id]) continue;
      if (PARENT_CATEGORY_IDS[id]) continue;
      out.push({ id: id, name: name });
      seen[id] = 1;
    }
  }
  return out;
}

function validCategory(category) {
  if (category === "" || category == null) return true;
  var key = String(category);
  if (key === "latest") return true;
  if (PARENT_CATEGORY_IDS[key]) return true;
  var i;
  for (i = 0; i < BASE_CATEGORIES.length; i++) {
    if (BASE_CATEGORIES[i].id === key) return true;
  }
  if (MEM_CATEGORIES) {
    for (i = 0; i < MEM_CATEGORIES.length; i++) {
      if (MEM_CATEGORIES[i].id === key) return true;
    }
  }
  return false;
}

function categories(force) {
  var now = Date.now();
  if (!force && MEM_CATEGORIES && now - MEM_CATEGORIES_AT < CATEGORY_CACHE_TTL_MS) {
    return MEM_CATEGORIES.slice();
  }
  if (!force) {
    var cached = safeCacheGet("categories");
    if (cached) {
      try {
        var parsed = JSON.parse(cached);
        if (parsed && parsed.length) {
          MEM_CATEGORIES = parsed;
          MEM_CATEGORIES_AT = now;
          return parsed.slice();
        }
      } catch (e) { /* 忽略 */ }
    }
  }
  var merged = mergeCategories([]);
  try {
    var res = requestApi({ ac: "list" });
    if (res && res.data && res.data["class"] && res.data["class"].length) {
      merged = mergeCategories(res.data["class"]);
    }
  } catch (e) {
    // 离线或接口异常时回退到内置 24 分类 + 最新
  }
  MEM_CATEGORIES = merged;
  MEM_CATEGORIES_AT = now;
  safeCacheSet("categories", JSON.stringify(merged), CATEGORY_CACHE_TTL_MS);
  return merged.slice();
}

// ---------- 数据映射 ----------

function mapDramaItem(item, endpointBase, fallbackCategoryName) {
  var cid = trimStr(item && item.vod_id != null ? item.vod_id : "");
  if (!cid) return null;
  var title = cleanText(item.vod_name || ("视频 " + cid));
  var cover = normalizeImageUrl(item.vod_pic, endpointBase);
  var remarks = cleanText(item.vod_remarks || "");
  var date = trimStr(item.vod_time || "").slice(0, 10);
  var desc = cleanText(item.vod_content || item.vod_blurb || "");
  var catName = cleanText(item.type_name || fallbackCategoryName || "");
  var tags = [];
  if (catName) tags.push(catName);
  if (item.vod_area) tags.push(cleanText(item.vod_area));
  if (item.vod_year) tags.push(cleanText(item.vod_year));

  return {
    id: host.dramaId(cid),
    source: host.source,
    sourceId: cid,
    title: truncate(title, 512),
    name: truncate(title, 512),
    desc: truncate(desc, 4000),
    intro: truncate(desc, 4000),
    cover: cover,
    coverUrl: cover,
    channelName: SOURCE_NAME,
    categoryName: catName,
    remark: remarks || date,
    onlineDate: date,
    tags: tags,
    totalEpisode: 1
  };
}

function catalogPage(page, category) {
  var p = Math.max(1, parseInt(page, 10) || 1);
  if (!validCategory(category)) {
    throw new Error(SOURCE_NAME + "没有分类 " + category);
  }
  var cat = category ? findKnownCategory(category) : BASE_CATEGORIES[0];
  var tid = cat && cat.tid ? cat.tid : "";
  var catName = cat && cat.name ? cat.name : "";

  var params = { ac: "videolist", pg: p };
  if (tid) params.t = tid;

  var res = requestApi(params);
  var rawList = res.data.list || [];
  var items = [];
  var i, d;
  for (i = 0; i < rawList.length; i++) {
    d = mapDramaItem(rawList[i], res.endpoint.base, catName);
    if (d) items.push(d);
  }
  var hasMore = p < (res.data.pagecount || 1) && items.length > 0;
  return { items: items, hasMore: hasMore };
}

function search(page, query) {
  var p = Math.max(1, parseInt(page, 10) || 1);
  var kw = trimStr(query);
  if (!kw) return { items: [], hasMore: false };

  var res = requestApi({ ac: "videolist", pg: p, wd: kw });
  var rawList = res.data.list || [];
  var items = [];
  var i, d;
  for (i = 0; i < rawList.length; i++) {
    d = mapDramaItem(rawList[i], res.endpoint.base, "搜索");
    if (d) items.push(d);
  }
  var hasMore = p < (res.data.pagecount || 1) && items.length > 0;
  return { items: items, hasMore: hasMore };
}

function detail(sourceId) {
  var cid = trimStr(sourceId);
  if (!/^\d+$/.test(cid)) {
    throw new Error(SOURCE_NAME + "视频 ID 无效");
  }
  var res = requestApi({ ac: "videolist", ids: cid });
  var rawList = res.data.list || [];
  if (!rawList.length) {
    throw new Error(SOURCE_NAME + "未找到视频 " + cid);
  }
  var item = rawList[0];
  var base = res.endpoint.base;
  var drama = mapDramaItem(item, base, "");
  var pageUrl = base + "/index.php/vod/detail/id/" + cid + ".html";

  var bestSource = selectBestPlaySource(item.vod_play_from, item.vod_play_url);
  var chapters = [];
  var i, ep;
  if (bestSource && bestSource.episodes.length) {
    for (i = 0; i < bestSource.episodes.length; i++) {
      ep = bestSource.episodes[i];
      chapters.push({
        id: host.chapterId(cid, String(i)),
        source: host.source,
        title: ep.label,
        currentEpisode: i + 1,
        videoUrl: ep.url,
        pageUrl: pageUrl,
        referer: base + "/"
      });
    }
  } else {
    chapters.push({
      id: host.chapterId(cid, "0"),
      source: host.source,
      title: "正片（暂无直链）",
      currentEpisode: 1,
      videoUrl: "aosikazy-play://" + cid + "/0",
      pageUrl: pageUrl,
      referer: base + "/"
    });
  }

  drama.totalEpisode = chapters.length;
  drama.episodeCount = chapters.length;
  if (bestSource && bestSource.flag) {
    drama.remark = drama.remark || bestSource.flag;
  }
  return { drama: drama, chapters: chapters };
}

function extractMediaFromUrl(rawUrl, referer) {
  var u = trimStr(decodeEntities(rawUrl));
  if (!u || u.indexOf("aosikazy-play://") === 0) return null;
  if (u.indexOf("//") === 0) u = "https:" + u;
  if (!/^https?:\/\//i.test(u)) return null;

  var ref = referer || (urlOrigin(u) + "/");
  if (isM3u8Url(u)) {
    var media = { url: u, referer: ref };
    if (typeof host !== "undefined" && host.prepareWebMedia) {
      return host.prepareWebMedia(media, SOURCE_NAME);
    }
    return media;
  }

  // 非 .m3u8 直链时回退到站点公告 M3U8 解析前缀
  return {
    url: PARSER_PREFIXES[0] + encodeURIComponent(u),
    referer: urlOrigin(PARSER_PREFIXES[0]) + "/"
  };
}

function resolveMedia(task) {
  var t = task || {};
  var chapter = t.chapter || {};
  var direct = extractMediaFromUrl(chapter.videoUrl, chapter.referer);
  if (direct) return direct;

  var dramaId = String(t.dramaId || "");
  var prefix = host.source + ":";
  var cid = dramaId.indexOf(prefix) === 0 ? dramaId.slice(prefix.length) : dramaId;
  if (!/^\d+$/.test(cid)) {
    throw new Error(SOURCE_NAME + "播放参数无效，请刷新详情");
  }

  var idx = 0;
  if (typeof chapter.currentEpisode === "number" && chapter.currentEpisode > 0) {
    idx = chapter.currentEpisode - 1;
  }
  var chapterId = String(chapter.id || "");
  var chapterPrefix = host.chapterId(cid, "");
  if (chapterId.indexOf(chapterPrefix) === 0) {
    var parsedIdx = parseInt(chapterId.slice(chapterPrefix.length), 10);
    if (!isNaN(parsedIdx) && parsedIdx >= 0) idx = parsedIdx;
  }

  var info = detail(cid);
  var chs = info && info.chapters ? info.chapters : [];
  var target = chs[idx] || chs[0];
  if (target) {
    var resolved = extractMediaFromUrl(target.videoUrl, target.referer);
    if (resolved) return resolved;
  }
  throw new Error(SOURCE_NAME + "未获取到可用播放地址，请稍后重试");
}

module.exports = {
  validCategory: validCategory,
  categories: categories,
  catalogPage: catalogPage,
  search: search,
  detail: detail,
  resolveMedia: resolveMedia
};
