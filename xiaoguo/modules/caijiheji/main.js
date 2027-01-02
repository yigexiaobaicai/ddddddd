// 采集站合集 — guoapp 原生精简插件（API 1，纯 ES5，零外部依赖）
// 25 个 MacCMS 采集站合一：categories 返回站名，catalogPage 按站取最新列表（无子分类）；
// 列表项 sourceId 编码为 "站key:vodId"，detail 据此路由到对应站；
// search 逐站 wd= 聚合（同步顺序请求，单站失败跳过）。
// 接口清单来自 TVBox采集站接口.json，2026-12-20 实测 25 站全部活着；
// hosts 白名单为逐站采样 vod_pic / vod_play_url 域名 + 接口域名（根域名通配）。

var SOURCE_ID = "caijiheji";
var SOURCE_NAME = "采集站合集";
var UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

var SITES = [
  {
    "key": "didi",
    "name": "滴滴资源站",
    "api": "https://api.ddapi.cc/api.php/provide/vod/",
    "apis": ["https://api.ddapi.cc/api.php/provide/vod/"]
  },
  {
    "key": "fanhao",
    "name": "番号资源站",
    "api": "http://fhapi9.com/api.php/provide/vod/",
    "apis": ["http://fhapi9.com/api.php/provide/vod/", "http://fhapiby.com/api.php/provide/vod/"]
  },
  {
    "key": "aosika",
    "name": "奥斯卡资源网",
    "api": "https://aosikazy.com/api.php/provide/vod/",
    "apis": ["https://aosikazy.com/api.php/provide/vod/", "https://aosikazy1.com/api.php/provide/vod/", "https://aosikazy3.com/api.php/provide/vod/"]
  },
  {
    "key": "doudou",
    "name": "豆豆资源网",
    "api": "https://api.douapi.cc/api.php/provide/vod/",
    "apis": ["https://api.douapi.cc/api.php/provide/vod/"]
  },
  {
    "key": "fanqie",
    "name": "番茄资源",
    "api": "https://fqzy.me/api.php/provide/vod/",
    "apis": ["https://fqzy.me/api.php/provide/vod/"]
  },
  {
    "key": "heihei",
    "name": "嘿嘿资源站",
    "api": "https://api.heiapi.cc/api.php/provide/vod/",
    "apis": ["https://api.heiapi.cc/api.php/provide/vod/"]
  },
  {
    "key": "danaizi",
    "name": "大奶子资源",
    "api": "https://apidanaizi.com/api.php/provide/vod/at/json/",
    "apis": ["https://apidanaizi.com/api.php/provide/vod/at/json/", "https://apidanaizi.com/api.php/provide/vod/"]
  },
  {
    "key": "yutu",
    "name": "玉兔资源",
    "api": "https://apiyutu.com/api.php/provide/vod/",
    "apis": ["https://apiyutu.com/api.php/provide/vod/", "https://apiyutu.com/api.php/providedao/vod/", "https://yutuzy1.com/api.php/provide/vod/"]
  },
  {
    "key": "honglou",
    "name": "红楼资源网",
    "api": "https://www.hlzyapi.vip/api.php/provide/vod/",
    "apis": ["https://www.hlzyapi.vip/api.php/provide/vod/", "https://api.doyinapi.com/api.php/provide/vod/", "https://www.hlzy.my/api.php/provide/vod/"]
  },
  {
    "key": "hsck",
    "name": "黄色仓库资源站",
    "api": "https://hsckzy888.com/api.php/provide/vod/from/hsckm3u8/at/json/",
    "apis": ["https://hsckzy888.com/api.php/provide/vod/from/hsckm3u8/at/json/", "https://hsckzy888.com/api.php/provide/vod/at/json/", "https://hsckzy888.com/api.php/provide/vod/from/hsckyun/at/json/", "https://hsckzyapi.com/api.php/provide/vod/from/hsckm3u8/at/json/"]
  },
  {
    "key": "jingpinx",
    "name": "精品X资源",
    "api": "https://www.jingpinx.com/api.php/provide/vod/",
    "apis": ["https://www.jingpinx.com/api.php/provide/vod/"]
  },
  {
    "key": "xinjipin",
    "name": "新极品资源站",
    "api": "https://jipinvip1.com/api.php/provide/vod/",
    "apis": ["https://jipinvip1.com/api.php/provide/vod/", "https://jipinvip.com/api.php/provide/vod/"]
  },
  {
    "key": "jkun",
    "name": "jkun资源站",
    "api": "https://jkunzyapi.com/api.php/provide/vod",
    "apis": ["https://jkunzyapi.com/api.php/provide/vod", "https://jkunzy.com/api.php/provide/vod"]
  },
  {
    "key": "jp98",
    "name": "精品98",
    "api": "https://jp98.vip/api.php/provide/vod/",
    "apis": ["https://jp98.vip/api.php/provide/vod/"]
  },
  {
    "key": "laosep",
    "name": "老色P资源",
    "api": "https://apilsbzy1.com/api.php/provide/vod/at/json/",
    "apis": ["https://apilsbzy1.com/api.php/provide/vod/at/json/", "https://apilsbzy.com/api.php/provide/vod/"]
  },
  {
    "key": "lebo",
    "name": "乐播资源",
    "api": "https://lbapi9.com/api.php/provide/vod/",
    "apis": ["https://lbapi9.com/api.php/provide/vod/"]
  },
  {
    "key": "naixiangxiang",
    "name": "奶香香资源站",
    "api": "https://naixxzy.com/api.php/provide/vod/",
    "apis": ["https://naixxzy.com/api.php/provide/vod/", "https://naixxzy.com/api.php/provide/vod/from/naixx/"]
  },
  {
    "key": "xingba",
    "name": "杏吧资源站",
    "api": "https://sex8zy.com/api.php/provide/vod/",
    "apis": ["https://sex8zy.com/api.php/provide/vod/", "https://xingbazy.com/api.php/provide/vod/"]
  },
  {
    "key": "taohua",
    "name": "桃花资源",
    "api": "https://thzy1.me/api.php/provide/vod/",
    "apis": ["https://thzy1.me/api.php/provide/vod/"]
  },
  {
    "key": "weimi",
    "name": "维密资源站",
    "api": "https://api.weimizy.com/api.php/provide/vod/",
    "apis": ["https://api.weimizy.com/api.php/provide/vod/", "https://api.weimizy3.com/api.php/provide/vod/"]
  },
  {
    "key": "ck",
    "name": "CK伦理资源",
    "api": "https://ckzy.me/api.php/provide/vod/",
    "apis": ["https://ckzy.me/api.php/provide/vod/"]
  },
  {
    "key": "xingye",
    "name": "星夜资源站",
    "api": "https://xyezy.com/api.php/provide/vod/",
    "apis": ["https://xyezy.com/api.php/provide/vod/", "https://xyezy0.com/api.php/provide/vod/", "https://xyezy1.com/api.php/provide/vod/"]
  },
  {
    "key": "lajiao",
    "name": "辣椒资源",
    "api": "https://apilj.com/api.php/provide/vod/",
    "apis": ["https://apilj.com/api.php/provide/vod/", "https://lajiaozy.com/api.php/provide/vod/"]
  },
  {
    "key": "shayu",
    "name": "鲨鱼资源",
    "api": "https://shayuapi.com/api.php/provide/vod/",
    "apis": ["https://shayuapi.com/api.php/provide/vod/", "https://www.shayuzy.com/api.php/provide/vod/"]
  },
  {
    "key": "dadi",
    "name": "大地资源",
    "api": "https://dadiapi.com/api.php/provide/vod/",
    "apis": ["https://dadiapi.com/api.php/provide/vod/", "https://pub.dadiapi.com/api.php/provide/vod/"]
  }
];

var SITE_MAP = {};
(function () {
  for (var i = 0; i < SITES.length; i++) {
    SITE_MAP[SITES[i].key] = SITES[i];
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

function cleanText(raw) {
  var s = String(raw == null ? "" : raw);
  s = s.replace(/<script[\s\S]*?<\/script>/gi, " ");
  s = s.replace(/<style[\s\S]*?<\/style>/gi, " ");
  s = s.replace(/<[^>]+>/g, " ");
  s = decodeEntities(s);
  return trim(s.replace(/\s+/g, " "));
}

function siteOrigin(site) {
  var m = /^(https?:\/\/[^\/]+)/i.exec(site.api);
  return m ? m[1] : site.api;
}

function fixUrl(raw, site) {
  var u = trim(decodeEntities(raw));
  if (!u) return "";
  if (u.indexOf("//") === 0) u = "https:" + u;
  else if (u.charAt(0) === "/" && site) u = siteOrigin(site) + u;
  if (!/^https?:\/\//i.test(u)) return "";
  return u;
}

function isM3u8Url(url) {
  return !!url && /\.m3u8(?:$|[?#&])/i.test(String(url));
}

function validCategory(category) {
  if (category == null || category === "" || category === "all") return true;
  return SITE_MAP.hasOwnProperty(trim(category));
}

function buildQuery(params) {
  var parts = [];
  for (var k in params) {
    if (!params.hasOwnProperty(k)) continue;
    var v = params[k];
    if (v == null || v === "") continue;
    parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(v)));
  }
  return parts.join("&");
}

function performRequest(req) {
  if (typeof host !== "undefined" && host) {
    if (typeof host.fetch === "function") return host.fetch(req);
    if (typeof host.http === "function") return host.http(req);
  }
  throw new Error("宿主 HTTP 客户端不可用");
}

function requestApiOnce(site, apiUrl, params, timeoutMs) {
  var sep = apiUrl.indexOf("?") >= 0 ? "&" : "?";
  var url = apiUrl + sep + buildQuery(params);
  var originMatch = /^(https?:\/\/[^\/]+)/i.exec(apiUrl);
  var res;
  try {
    res = performRequest({
      method: "GET",
      url: url,
      headers: { "User-Agent": UA, Referer: (originMatch ? originMatch[1] : siteOrigin(site)) + "/" },
      followRedirects: true,
      timeoutMs: timeoutMs || 6000
    });
  } catch (e) {
    throw new Error(site.name + "接口不可用，请稍后重试" +
      (e && e.message ? "（" + e.message + "）" : ""));
  }
  var status = res && typeof res.status === "number" ? res.status : 0;
  if (res && res.blocked) throw new Error(site.name + "线路被拦截");
  if (status && (status < 200 || status >= 300)) {
    throw new Error(site.name + "接口 HTTP " + status);
  }
  var body = res && res.body != null ? String(res.body) : "";
  if (!trim(body)) throw new Error(site.name + "接口响应为空");
  var data;
  try {
    data = JSON.parse(body);
  } catch (e) {
    throw new Error(site.name + "接口返回非 JSON");
  }
  if (!data || typeof data !== "object") {
    throw new Error(site.name + "接口数据无效");
  }
  if (!data.list) data.list = [];
  data.page = parseInt(data.page, 10) || 1;
  data.pagecount = parseInt(data.pagecount, 10) || 1;
  return data;
}

// 依次尝试主+备用线路（apis），全部失败才抛错。
// timeoutMs 为单线路超时；maxApis 限制尝试线路数（search 用，避免拖慢）。
function requestApi(site, params, timeoutMs, maxApis) {
  var apis = (site.apis && site.apis.length) ? site.apis : [site.api];
  var limit = maxApis ? Math.min(maxApis, apis.length) : apis.length;
  var lastErr = null;
  for (var i = 0; i < limit; i++) {
    try {
      return requestApiOnce(site, apis[i], params, timeoutMs || 6000);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error(site.name + "接口不可用，请稍后重试");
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

function parsePlaySources(playFromStr, playUrlStr, site) {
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
        epUrl = fixUrl(seg.slice(dollarIdx + 1), site);
      } else {
        epUrl = fixUrl(seg, site);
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

function mapDramaItem(item, site, titleSuffix) {
  if (!item || typeof item !== "object") return null;
  var vodId = trim(item.vod_id);
  if (!vodId) return null;
  var cid = site.key + ":" + vodId;
  var title = cleanText(item.vod_name) || ("视频 " + vodId);
  if (titleSuffix) title = title + titleSuffix;
  var cover = fixUrl(item.vod_pic, site);
  var catName = cleanText(item.type_name) || site.name;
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
    channelName: site.name,
    categoryName: catName,
    remark: remark || date,
    onlineDate: date,
    totalEpisode: 1
  };
}

// v1.0.2 速度优化：列表原始数据 stash，detail 命中免请求
var itemStash = {};
var itemStashOrder = [];
var ITEM_STASH_MAX = 500;
function stashItem(site, item) {
  if (!item || !trim(item.vod_id) || !trim(item.vod_play_url)) return;
  var cid = site.key + ":" + trim(item.vod_id);
  if (!itemStash.hasOwnProperty(cid)) {
    itemStashOrder.push(cid);
    while (itemStashOrder.length > ITEM_STASH_MAX) {
      delete itemStash[itemStashOrder.shift()];
    }
  }
  itemStash[cid] = item;
}

// v1.0.2 速度优化：列表 5 分钟内存缓存，重复打开同一站秒开
var catalogCache = {};
var CATALOG_CACHE_TTL_MS = 5 * 60 * 1000;

function mapListResponse(data, site, titleSuffix, limit) {
  var items = [];
  var rawList = data.list || [];
  for (var i = 0; i < rawList.length; i++) {
    stashItem(site, rawList[i]);
    if (limit && items.length >= limit) break;
    var drama = mapDramaItem(rawList[i], site, titleSuffix);
    if (drama) items.push(drama);
  }
  return { items: items, hasMore: data.page < data.pagecount };
}

function parseCid(raw) {
  var cid = trim(raw);
  var prefix = getSourceId() + ":";
  if (cid.indexOf(prefix) === 0) cid = cid.slice(prefix.length);
  var idx = cid.indexOf(":");
  if (idx < 0) return null;
  var site = SITE_MAP[cid.slice(0, idx)];
  var vodId = trim(cid.slice(idx + 1));
  if (!site || !/^\d+$/.test(vodId)) return null;
  return { site: site, vodId: vodId, cid: site.key + ":" + vodId };
}

function extractDramaCid(task) {
  return String((task && task.dramaId) || "");
}

// 播放域名被 Cloudflare 拦截的清单：prepareWebMedia 预抓播放列表会被 CF 403
// 并直接报错（红楼 m3u8.doyinapi.com 真机实测），这类域名跳过预抓，
// 把地址直给播放器自己拉。以后哪个站同样报 CF 403，往这里加根域名即可。
var CF_BLOCKED_PLAY_DOMAINS = ["doyinapi.com"];

function isCfBlockedPlayUrl(url) {
  var m = /^https?:\/\/([^\/:?#]+)/i.exec(String(url || ""));
  if (!m) return false;
  var hostname = m[1].toLowerCase();
  for (var i = 0; i < CF_BLOCKED_PLAY_DOMAINS.length; i++) {
    var d = CF_BLOCKED_PLAY_DOMAINS[i];
    if (hostname === d || hostname.slice(-(d.length + 1)) === "." + d) return true;
  }
  return false;
}

function directHlsMedia(url, ref) {
  // type/headers/parser 字段为 jipinvip 插件已有先例
  return {
    url: url,
    referer: ref,
    type: "hls",
    headers: { "User-Agent": UA, Referer: ref },
    parser: false
  };
}

function buildMediaResponse(rawUrl, referer, site) {
  var url = fixUrl(rawUrl, site);
  if (!url) throw new Error(SOURCE_NAME + "播放地址无效");
  var ref = referer || (site ? siteOrigin(site) + "/" : "");
  // v1.0.1: 去切片广告(data URI)真机无法播放，已移除，直接返回原始 m3u8
  var media = { url: url, referer: ref };
  if (!isM3u8Url(url)) return media;
  if (isCfBlockedPlayUrl(url)) {
    // v1.0.4: 已知 CF 拦截域名不走 prepareWebMedia 预抓，直给播放器
    return directHlsMedia(url, ref);
  }
  if (typeof host !== "undefined" && host &&
      typeof host.prepareWebMedia === "function") {
    try {
      var prepared = host.prepareWebMedia(media, SOURCE_NAME);
      if (prepared && typeof prepared === "object" && trim(prepared.url)) {
        return prepared;
      }
    } catch (e) {
      // v1.0.5: 预抓失败（如某站播放域名被 CF 403）不再直接报错，
      // 兜底直给播放器自己拉，效果与已知拦截域名一致
    }
    return directHlsMedia(url, ref);
  }
  return media;
}


// ---------- 实验性去切片广告 ----------
// 采集站 m3u8 常在片头/片中插入赌博广告切片，以 EXT-X-DISCONTINUITY 与正片分隔，
// 广告段目录与正片目录不同。做法：按 DISCONTINUITY 分组，统计各组切片目录，
// 保留占多数的正片目录的全部组（正片可能被中插广告分成多组），删除异目录组；
// 清洗后列表以 data URI 返回。任何一步失败都兜底返回原始地址，保证能播。
// 注意：data URI 播放器是否接受需真机验证。

function absolutizeUrl(url, baseUrl) {
  var u = trim(url);
  if (!u) return u;
  if (/^https?:\/\//i.test(u)) return u;
  var m = /^(https?:\/\/[^\/]+)(\/[^?#]*)?/i.exec(baseUrl || "");
  if (!m) return u;
  var origin = m[1];
  if (u.indexOf("//") === 0) {
    return origin.split(":")[0] + ":" + u;
  }
  if (u.charAt(0) === "/") return origin + u;
  var basePath = m[2] || "/";
  var dir = basePath.slice(0, basePath.lastIndexOf("/") + 1);
  var parts = (dir + u).split("/");
  var out = [];
  for (var i = 0; i < parts.length; i++) {
    var seg = parts[i];
    if (seg === "." ) continue;
    if (seg === "..") { out.pop(); continue; }
    out.push(seg);
  }
  return origin + out.join("/");
}

function segmentDir(absUrl) {
  var u = String(absUrl).split(/[?#]/)[0];
  var idx = u.lastIndexOf("/");
  return idx >= 0 ? u.slice(0, idx + 1) : u;
}

function cleanM3u8Text(text, baseUrl) {
  var lines = String(text).split(/\r?\n/);
  var hasDiscontinuity = false;
  var hasEndlist = false;
  var i, line;
  for (i = 0; i < lines.length; i++) {
    if (/^#EXT-X-DISCONTINUITY/.test(trim(lines[i]))) hasDiscontinuity = true;
    if (/^#EXT-X-ENDLIST/.test(trim(lines[i]))) hasEndlist = true;
  }
  if (!hasDiscontinuity) return null;

  var header = [];
  var groups = [];
  var current = null;
  var inHeader = true;
  for (i = 0; i < lines.length; i++) {
    line = trim(lines[i]);
    if (!line) continue;
    if (/^#EXT-X-ENDLIST/.test(line)) continue;
    if (inHeader) {
      if (/^#EXTINF/.test(line) || /^#EXT-X-KEY/.test(line) ||
          /^#EXT-X-MAP/.test(line) || /^#EXT-X-DISCONTINUITY/.test(line) ||
          line.charAt(0) !== "#") {
        inHeader = false;
        current = [];
        groups.push(current);
      } else {
        header.push(line);
        continue;
      }
    }
    if (/^#EXT-X-DISCONTINUITY/.test(line)) {
      current = [];
      groups.push(current);
      continue;
    }
    if (!current) { current = []; groups.push(current); }
    current.push(line);
  }
  // 无切片的组（只有 KEY/EXTINF，如黄色仓库把主片密钥放在 DISCONTINUITY 前）
  // 并入下一组，避免丢密钥/时长；末尾空组丢弃
  var mergedGroups = [];
  var pendingLines = [];
  for (i = 0; i < groups.length; i++) {
    var hasSeg = false;
    for (var j = 0; j < groups[i].length; j++) {
      if (groups[i][j].charAt(0) !== "#") { hasSeg = true; break; }
    }
    if (!hasSeg) {
      pendingLines = pendingLines.concat(groups[i]);
    } else {
      mergedGroups.push(pendingLines.concat(groups[i]));
      pendingLines = [];
    }
  }
  var realGroups = [];
  for (i = 0; i < mergedGroups.length; i++) {
    var segs = [];
    for (var j2 = 0; j2 < mergedGroups[i].length; j2++) {
      if (mergedGroups[i][j2].charAt(0) !== "#") segs.push(mergedGroups[i][j2]);
    }
    if (segs.length) realGroups.push({ lines: mergedGroups[i], segments: segs });
  }
  if (realGroups.length < 2) return null;

  // 各组签名目录 = 组内出现最多的切片目录；统计每个目录的总切片数
  var dirTotals = {};
  var totalSegments = 0;
  for (i = 0; i < realGroups.length; i++) {
    var counts = {};
    var bestDir = "", bestCount = 0;
    for (var k = 0; k < realGroups[i].segments.length; k++) {
      var dir = segmentDir(absolutizeUrl(realGroups[i].segments[k], baseUrl));
      counts[dir] = (counts[dir] || 0) + 1;
      if (counts[dir] > bestCount) { bestCount = counts[dir]; bestDir = dir; }
    }
    realGroups[i].dir = bestDir;
    dirTotals[bestDir] = (dirTotals[bestDir] || 0) + realGroups[i].segments.length;
    totalSegments += realGroups[i].segments.length;
  }
  var dominantDir = "", dominantCount = 0;
  for (var d in dirTotals) {
    if (dirTotals.hasOwnProperty(d) && dirTotals[d] > dominantCount) {
      dominantCount = dirTotals[d];
      dominantDir = d;
    }
  }
  // 安全兜底：正片目录必须占半数以上，否则不清洗
  if (!dominantDir || dominantCount * 2 < totalSegments) return null;
  var keptGroups = [];
  for (i = 0; i < realGroups.length; i++) {
    if (realGroups[i].dir === dominantDir) keptGroups.push(realGroups[i]);
  }
  if (keptGroups.length === realGroups.length) return null;
  if (!keptGroups.length) return null;

  var out = [];
  var hasExtm3u = false;
  for (i = 0; i < header.length; i++) {
    if (/^#EXTM3U/.test(header[i])) hasExtm3u = true;
    out.push(header[i]);
  }
  if (!hasExtm3u) out.unshift("#EXTM3U");
  var lastKeyLine = "";
  for (i = 0; i < keptGroups.length; i++) {
    var glines = keptGroups[i].lines;
    for (var n = 0; n < glines.length; n++) {
      var gl = glines[n];
      if (gl.charAt(0) !== "#") {
        out.push(absolutizeUrl(gl, baseUrl));
      } else if (/^#EXT-X-(KEY|MAP)/.test(gl)) {
        var fixed = gl.replace(/URI="([^"]+)"/, function (_, uri) {
          return 'URI="' + absolutizeUrl(uri, baseUrl) + '"';
        });
        if (fixed === lastKeyLine) continue;
        lastKeyLine = fixed;
        out.push(fixed);
      } else {
        out.push(gl);
      }
    }
  }
  if (hasEndlist) out.push("#EXT-X-ENDLIST");
  return out.join("\n") + "\n";
}

function base64EncodeUtf8(text) {
  var utf8 = unescape(encodeURIComponent(String(text)));
  var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var out = "";
  for (var i = 0; i < utf8.length; i += 3) {
    var a = utf8.charCodeAt(i);
    var b = i + 1 < utf8.length ? utf8.charCodeAt(i + 1) : 0;
    var c = i + 2 < utf8.length ? utf8.charCodeAt(i + 2) : 0;
    out += chars.charAt(a >> 2);
    out += chars.charAt(((a & 3) << 4) | (b >> 4));
    out += i + 1 < utf8.length ? chars.charAt(((b & 15) << 2) | (c >> 6)) : "=";
    out += i + 2 < utf8.length ? chars.charAt(c & 63) : "=";
  }
  return out;
}

function fetchPlaylistText(url, referer) {
  var res = performRequest({
    method: "GET",
    url: url,
    headers: { "User-Agent": UA, Referer: referer || "" },
    followRedirects: true,
    timeoutMs: 10000
  });
  var status = res && typeof res.status === "number" ? res.status : 0;
  if (res && res.blocked) return null;
  if (status && (status < 200 || status >= 300)) return null;
  var body = res && res.body != null ? String(res.body) : "";
  if (body.indexOf("#EXTM3U") < 0) return null;
  return body;
}

// 返回清洗后的 data URI；无广告或失败返回 null（调用方兜底用原地址）
function tryCleanAdM3u8(url, referer) {
  try {
    var text = fetchPlaylistText(url, referer);
    if (!text) return null;
    var baseUrl = url;
    if (text.indexOf("#EXT-X-STREAM-INF") >= 0) {
      // master playlist：选码率最高的子列表跟进一层
      var lines = text.split(/\r?\n/);
      var bestUri = "", bestBw = -1;
      for (var i = 0; i < lines.length; i++) {
        var line = trim(lines[i]);
        if (/^#EXT-X-STREAM-INF/.test(line)) {
          var bwMatch = /BANDWIDTH=(\d+)/.exec(line);
          var bw = bwMatch ? parseInt(bwMatch[1], 10) : 0;
          for (var j = i + 1; j < lines.length; j++) {
            var uri = trim(lines[j]);
            if (uri && uri.charAt(0) !== "#") {
              if (bw > bestBw) { bestBw = bw; bestUri = uri; }
              break;
            }
          }
        }
      }
      if (!bestUri) return null;
      baseUrl = absolutizeUrl(bestUri, url);
      text = fetchPlaylistText(baseUrl, referer);
      if (!text) return null;
    }
    var cleaned = cleanM3u8Text(text, baseUrl);
    if (!cleaned) return null;
    return "data:application/vnd.apple.mpegurl;base64," + base64EncodeUtf8(cleaned);
  } catch (e) {
    return null;
  }
}

// ---------- 模块导出（全部同步函数） ----------

function categories(force) {
  var out = [];
  for (var i = 0; i < SITES.length; i++) {
    out.push({ id: SITES[i].key, name: SITES[i].name });
  }
  return out;
}

function catalogPage(page, category) {
  var p = Math.max(1, parseInt(page, 10) || 1);
  if (!validCategory(category)) {
    throw new Error(SOURCE_NAME + "不支持分类 " + category);
  }
  var key = category == null || category === "" || category === "all"
    ? SITES[0].key : trim(category);
  var site = SITE_MAP[key];
  var cacheKey = key + ":" + p;
  var cached = catalogCache[cacheKey];
  var now = Date.now();
  if (cached && now - cached.at < CATALOG_CACHE_TTL_MS) return cached.result;
  var result = mapListResponse(requestApi(site, { ac: "videolist", pg: p }), site, "");
  catalogCache[cacheKey] = { at: now, result: result };
  return result;
}

function search(page, query) {
  var kw = trim(query);
  if (!kw) return { items: [], hasMore: false };
  var items = [];
  var startedAt = Date.now();
  var hitSites = 0;
  for (var i = 0; i < SITES.length; i++) {
    if (hitSites >= 5 && Date.now() - startedAt > 20000) break;
    var site = SITES[i];
    try {
      var data = requestApi(site, { ac: "videolist", wd: kw, pg: 1 }, 2000, 2);
      var part = mapListResponse(data, site, " [" + site.name + "]", 10);
      if (part.items.length) hitSites++;
      for (var j = 0; j < part.items.length; j++) items.push(part.items[j]);
    } catch (e) {
      // 单站失败跳过，不中断聚合搜索
    }
  }
  return { items: items, hasMore: false };
}

function detail(sourceId) {
  var parsed = parseCid(sourceId);
  if (!parsed) throw new Error(SOURCE_NAME + "视频 ID 无效");
  var site = parsed.site;
  var item = itemStash[parsed.cid] || null;
  if (!item || !trim(item.vod_play_url)) {
    var data = requestApi(site, { ac: "videolist", ids: parsed.vodId });
    item = (data.list || [])[0] || null;
  }
  if (!item || !trim(item.vod_play_url)) {
    try {
      var data2 = requestApi(site, { ac: "detail", ids: parsed.vodId });
      var item2 = (data2.list || [])[0] || null;
      if (item2 && (trim(item2.vod_play_url) || !item)) item = item2;
    } catch (e) {
      if (!item) throw e;
    }
  }
  if (!item) throw new Error(site.name + "未找到视频 " + parsed.vodId);
  var drama = mapDramaItem(item, site, "");
  if (!drama) throw new Error(site.name + "视频详情解析失败");

  var sources = parsePlaySources(item.vod_play_from, item.vod_play_url, site);
  var best = pickBestSource(sources);
  var chapters = [];
  var referer = siteOrigin(site) + "/";
  if (best && best.episodes.length > 0) {
    for (var i = 0; i < best.episodes.length; i++) {
      chapters.push({
        id: makeChapterId(parsed.cid, String(i)),
        source: getSourceId(),
        title: best.episodes[i].title,
        currentEpisode: i + 1,
        videoUrl: best.episodes[i].url,
        pageUrl: referer,
        referer: referer
      });
    }
  }
  var tags = [site.name];
  if (drama.categoryName && drama.categoryName !== site.name) tags.push(drama.categoryName);
  if (item.vod_year) tags.push(cleanText(item.vod_year));
  if (item.vod_area) tags.push(cleanText(item.vod_area));
  drama.tags = tags;
  drama.totalEpisode = chapters.length || 1;
  drama.episodeCount = chapters.length || 1;
  return { drama: drama, chapters: chapters };
}

function resolveMedia(task) {
  var chapter = (task && task.chapter) || {};
  var parsed = parseCid(extractDramaCid(task)) || parseCid(chapter.sourceId || "");
  var site = parsed ? parsed.site : null;
  var referer = chapter.referer || chapter.pageUrl ||
    (site ? siteOrigin(site) + "/" : "");
  var candidate = trim(chapter.videoUrl);
  if (candidate && /^https?:\/\//i.test(candidate)) {
    return buildMediaResponse(candidate, referer, site);
  }
  if (!parsed) {
    throw new Error(SOURCE_NAME + "播放信息无效，请刷新详情");
  }
  var chapters = detail(parsed.cid).chapters || [];
  if (!chapters.length) throw new Error(parsed.site.name + "暂无可用播放线路");
  var target = chapters[0];
  var targetId = trim(chapter.id);
  var targetEp = typeof chapter.currentEpisode === "number" ? chapter.currentEpisode : 0;
  for (var i = 0; i < chapters.length; i++) {
    if (targetId && chapters[i].id === targetId) { target = chapters[i]; break; }
    if (targetEp > 0 && chapters[i].currentEpisode === targetEp) { target = chapters[i]; break; }
  }
  return buildMediaResponse(target.videoUrl, target.referer || referer, site);
}

module.exports = {
  validCategory: validCategory,
  categories: categories,
  catalogPage: catalogPage,
  search: search,
  detail: detail,
  resolveMedia: resolveMedia
};
