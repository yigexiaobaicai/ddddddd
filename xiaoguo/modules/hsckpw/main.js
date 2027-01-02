/* jshint esversion: 5 */
"use strict";

var SOURCE_NAME = "hsckpw";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

var BASE_URLS = [
  "https://hsck.pw",
  "https://www.hsck.pw"
];

var _cachedBaseUrl = "";

var TOP_CATEGORIES = [
  { id: "1", name: "日韩AV" },
  { id: "2", name: "国产系列" },
  { id: "3", name: "欧美" },
  { id: "4", name: "成人动漫" }
];

var SUB_CATEGORIES = [
  { id: "8", name: "无码中文字幕" },
  { id: "9", name: "有码中文字幕" },
  { id: "10", name: "日本无码" },
  { id: "7", name: "日本有码" },
  { id: "26", name: "骑兵破解" },
  { id: "15", name: "国产视频" },
  { id: "21", name: "欧美高清" },
  { id: "22", name: "动漫剧情" }
];

var ALL_CATEGORIES = TOP_CATEGORIES.concat(SUB_CATEGORIES);
var CATEGORY_MAP = {};
(function () {
  var i;
  for (i = 0; i < ALL_CATEGORIES.length; i++) {
    CATEGORY_MAP[ALL_CATEGORIES[i].id] = ALL_CATEGORIES[i].name;
  }
})();

var DETAIL_HREF_RE = /^\/v5\/(\d+)-\d+-\d+\.html$/;

function trimStr(s) {
  if (s === null || s === undefined) {
    return "";
  }
  return String(s).replace(/^\s+|\s+$/g, "");
}

function decodeHtmlEntities(str) {
  if (!str) {
    return "";
  }
  return String(str)
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, function (_, dec) {
      var code = parseInt(dec, 10);
      return isNaN(code) ? _ : String.fromCharCode(code);
    })
    .replace(/&#x([0-9a-f]+);/gi, function (_, hex) {
      var code = parseInt(hex, 16);
      return isNaN(code) ? _ : String.fromCharCode(code);
    });
}

function stripTags(html) {
  if (!html) {
    return "";
  }
  return trimStr(decodeHtmlEntities(String(html).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ")));
}

function normalizeUrl(url, base) {
  var u = trimStr(decodeHtmlEntities(url || ""));
  if (!u) {
    return "";
  }
  if (u.indexOf("//") === 0) {
    return "https:" + u;
  }
  if (/^https?:\/\//i.test(u)) {
    return u;
  }
  if (u.charAt(0) === "/") {
    return base + u;
  }
  return base + "/" + u;
}

function isValidCategory(category) {
  if (category === "" || category === null || category === undefined || category === "all") {
    return true;
  }
  var key = trimStr(category);
  if (key === "" || key === "all") {
    return true;
  }
  return CATEGORY_MAP.hasOwnProperty(key);
}

function getBaseCandidates() {
  var list = [];
  var i;
  if (_cachedBaseUrl) {
    list.push(_cachedBaseUrl);
  }
  for (i = 0; i < BASE_URLS.length; i++) {
    if (BASE_URLS[i] !== _cachedBaseUrl) {
      list.push(BASE_URLS[i]);
    }
  }
  return list;
}

function fetchHtml(path, customReferer) {
  var candidates = getBaseCandidates();
  var lastErr = null;
  var i;
  for (i = 0; i < candidates.length; i++) {
    var base = candidates[i];
    var url = /^https?:\/\//i.test(path) ? path : base + (path.charAt(0) === "/" ? path : "/" + path);
    var ref = customReferer || (base + "/");
    try {
      var res = host.fetch({
        method: "GET",
        url: url,
        headers: {
          "User-Agent": UA,
          "Referer": ref
        },
        followRedirects: true,
        timeoutMs: 15000
      });
      var status = res && typeof res.status === "number" ? res.status : 0;
      var body = "";
      if (res && typeof res.body === "string") {
        body = res.body;
      } else if (res && typeof res.text === "string") {
        body = res.text;
      } else if (typeof res === "string") {
        body = res;
      }
      if (body && (status === 0 || (status >= 200 && status < 400))) {
        _cachedBaseUrl = base;
        return { html: body, base: base, url: (res && res.url) ? res.url : url };
      }
      lastErr = new Error("HTTP " + status + " for " + url);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("Failed to fetch " + path);
}

function getAttr(tagStr, attrName) {
  var re = new RegExp("\\b" + attrName + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i");
  var m = tagStr.match(re);
  if (!m) {
    return "";
  }
  return decodeHtmlEntities(m[1] !== undefined ? m[1] : (m[2] !== undefined ? m[2] : (m[3] || "")));
}

function extractCoverUrl(thumbOpenTag, base) {
  var dataOriginal = getAttr(thumbOpenTag, "data-original");
  if (dataOriginal) {
    return normalizeUrl(dataOriginal, base);
  }
  var style = getAttr(thumbOpenTag, "style");
  if (style) {
    var m = style.match(/background-image\s*:\s*url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]+))\s*\)/i);
    if (m) {
      var bgUrl = trimStr(m[1] || m[2] || m[3] || "");
      bgUrl = bgUrl.replace(/^["']|["']$/g, "");
      if (bgUrl) {
        return normalizeUrl(bgUrl, base);
      }
    }
  }
  return "";
}

function extractDateFromSub(subHtml) {
  if (!subHtml) {
    return "";
  }
  // Remove nested spans (views, heart, eye icons) to get trailing date text like "12-17" or "2026-12-17"
  var cleaned = subHtml.replace(/<span\b[^>]*>[\s\S]*?<\/span>/gi, " ");
  var text = stripTags(cleaned);
  var m = text.match(/(\d{4}-\d{2}-\d{2}|\d{2}-\d{2})/);
  return m ? m[1] : "";
}

function parseVodList(html, base, channelName) {
  var items = [];
  var seen = {};
  if (!html) {
    return items;
  }

  // Strip floating ad container #rm-float3 if present so it can never interfere
  var cleanHtml = String(html).replace(/<div\b[^>]*\bid\s*=\s*["']rm-float3["'][^>]*>[\s\S]*?<\/div>/gi, "");

  // Split by card container <div class="stui-vodlist__box">
  var parts = cleanHtml.split(/<div\b[^>]*\bclass\s*=\s*["'][^"']*\bstui-vodlist__box\b[^"']*["'][^>]*>/i);
  var i;
  for (i = 1; i < parts.length; i++) {
    var block = parts[i];
    // Cap block before next </li> or next panel to prevent leaking across cards
    var endIdx = block.search(/<\/li>|<div\b[^>]*\bclass\s*=\s*["'][^"']*\bstui-pannel\b/i);
    if (endIdx !== -1) {
      block = block.substring(0, endIdx);
    }

    // Find thumb anchor <a ... class="...stui-vodlist__thumb..." ...>
    var thumbMatch = block.match(/<a\b([^>]*\bclass\s*=\s*["'][^"']*\bstui-vodlist__thumb\b[^"']*["'][^>]*)>([\s\S]*?)<\/a>/i);
    if (!thumbMatch) {
      continue;
    }
    var thumbAttrs = thumbMatch[1];
    var thumbInner = thumbMatch[2];

    // Strictly skip ad cards with pa-thumb class
    var thumbClass = getAttr(thumbAttrs, "class");
    if (/\bpa-thumb\b/i.test(thumbClass)) {
      continue;
    }

    // Validate href strictly matches /^\/v5\/(\d+)-\d+-\d+\.html$/
    var href = trimStr(getAttr(thumbAttrs, "href"));
    var idMatch = href.match(DETAIL_HREF_RE);
    if (!idMatch) {
      continue;
    }
    var vid = idMatch[1];
    if (seen[vid]) {
      continue;
    }

    // Extract title: prefer title="..." attribute on thumb or detail anchor, fallback to detail anchor inner text
    var title = trimStr(getAttr(thumbAttrs, "title"));
    var detailAnchorMatch = block.match(/<h4\b[^>]*\bclass\s*=\s*["'][^"']*\btitle\b[^"']*["'][^>]*>[\s\S]*?<a\b([^>]*)>([\s\S]*?)<\/a>/i);
    if (!title && detailAnchorMatch) {
      title = trimStr(getAttr(detailAnchorMatch[1], "title"));
      if (!title) {
        title = stripTags(detailAnchorMatch[2]);
      }
    }
    if (!title) {
      title = stripTags(thumbInner);
    }
    if (!title) {
      continue;
    }

    // Extract cover URL from data-original or inline style background-image
    var coverUrl = extractCoverUrl(thumbAttrs, base);

    // Extract duration from .pic-text
    var duration = "";
    var durMatch = thumbInner.match(/<span\b[^>]*\bclass\s*=\s*["'][^"']*\bpic-text\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    if (durMatch) {
      duration = stripTags(durMatch[1]);
    }

    // Extract date from .sub
    var onlineDate = "";
    var subMatch = block.match(/<p\b[^>]*\bclass\s*=\s*["'][^"']*\bsub\b[^"']*["'][^>]*>([\s\S]*?)<\/p>/i);
    if (subMatch) {
      onlineDate = extractDateFromSub(subMatch[1]);
    }

    seen[vid] = true;
    items.push({
      id: host.dramaId(vid),
      source: SOURCE_NAME,
      title: title,
      coverUrl: coverUrl,
      channelName: channelName || "黄色仓库",
      remark: duration,
      onlineDate: onlineDate,
      totalEpisode: 1
    });
  }

  return items;
}

function validCategory(category) {
  return isValidCategory(category);
}

function categories() {
  var list = [];
  var i;
  for (i = 0; i < ALL_CATEGORIES.length; i++) {
    list.push({
      id: ALL_CATEGORIES[i].id,
      name: ALL_CATEGORIES[i].name
    });
  }
  return list;
}

function catalogPage(category, page) {
  var cat = trimStr(category === null || category === undefined ? "" : category);
  var p = parseInt(page, 10);
  if (isNaN(p) || p < 1) {
    p = 1;
  }

  if (!isValidCategory(cat)) {
    return [];
  }

  var path = "/";
  var channelName = "黄色仓库";
  if (cat && cat !== "all") {
    channelName = CATEGORY_MAP[cat] || channelName;
    if (p === 1) {
      path = "/vodtype/" + cat + ".html";
    } else {
      path = "/vodtype/" + cat + "-" + p + ".html";
    }
  }

  var fetched = fetchHtml(path);
  return parseVodList(fetched.html, fetched.base, channelName);
}

function search(keyword, page) {
  var kw = trimStr(keyword || "");
  if (!kw) {
    return [];
  }
  var p = parseInt(page, 10);
  if (isNaN(p) || p < 1) {
    p = 1;
  }
  var encoded = encodeURIComponent(kw);
  var path = "/vodsearch/-------------.html?wd=" + encoded + "&page=" + p;
  var fetched = fetchHtml(path);
  return parseVodList(fetched.html, fetched.base, "搜索");
}

function normalizeSourceId(sourceId) {
  var s = trimStr(sourceId || "");
  if (!s) {
    return "";
  }
  var m = s.match(/(\d+)$/);
  if (m && s.indexOf("/v5/") === -1 && s.indexOf(":") !== -1) {
    return m[1];
  }
  var v5m = s.match(/\/v5\/(\d+)-\d+-\d+\.html/);
  if (v5m) {
    return v5m[1];
  }
  return s.replace(/[^\d]/g, "") || s;
}

function detail(sourceId) {
  var vid = normalizeSourceId(sourceId);
  if (!vid) {
    throw new Error("Invalid sourceId: " + sourceId);
  }
  var path = "/v5/" + vid + "-1-1.html";
  var fetched = fetchHtml(path);
  var html = fetched.html;
  var base = fetched.base;
  var pageUrl = base + path;

  // Title: prefer .stui-pannel__head h3.title inside .stui-warp-content, fallback <title>
  var title = "";
  var contentMatch = html.match(/<div\b[^>]*\bclass\s*=\s*["'][^"']*\bstui-warp-content\b[^"']*["'][^>]*>/i);
  var scopeHtml = contentMatch ? html.substring(contentMatch.index) : html;
  var h3Match = scopeHtml.match(/<div\b[^>]*\bclass\s*=\s*["'][^"']*\bstui-pannel__head\b[^"']*["'][^>]*>[\s\S]*?<h3\b[^>]*\bclass\s*=\s*["'][^"']*\btitle\b[^"']*["'][^>]*>([\s\S]*?)<\/h3>/i);
  if (h3Match) {
    title = stripTags(h3Match[1]);
  }
  if (!title) {
    var titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch) {
      title = stripTags(titleMatch[1]).replace(/\s*-\s*黄色仓库.*$/i, "");
    }
  }
  if (!title) {
    title = "视频 " + vid;
  }

  // Publish time from .stui-player__foot
  var onlineDate = "";
  var footMatch = html.match(/<div\b[^>]*\bclass\s*=\s*["'][^"']*\bstui-player__foot\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
  if (footMatch) {
    var dateMatch = footMatch[1].match(/时间[：:]\s*([0-9\-:\s]+)/);
    if (dateMatch) {
      onlineDate = trimStr(dateMatch[1]);
    }
  }

  // Try finding active category name in .stui-pannel__menu li.active first (more specific than header menu)
  var channelName = "黄色仓库";
  var subMenuMatch = html.match(/<ul\b[^>]*\bclass\s*=\s*["'][^"']*\bstui-pannel__menu\b[^"']*["'][^>]*>([\s\S]*?)<\/ul>/i);
  var catScope = subMenuMatch ? subMenuMatch[1] : html;
  var activeCatMatch = catScope.match(/<li\b[^>]*\bclass\s*=\s*["'][^"']*\bactive\b[^"']*["'][^>]*>\s*<a\b[^>]*href\s*=\s*["']\/vodtype\/(\d+)\.html["'][^>]*>([\s\S]*?)<\/a>/i);
  if (!activeCatMatch && subMenuMatch) {
    activeCatMatch = html.match(/<li\b[^>]*\bclass\s*=\s*["'][^"']*\bactive\b[^"']*["'][^>]*>\s*<a\b[^>]*href\s*=\s*["']\/vodtype\/(\d+)\.html["'][^>]*>([\s\S]*?)<\/a>/i);
  }
  if (activeCatMatch) {
    var activeId = activeCatMatch[1];
    channelName = CATEGORY_MAP[activeId] || stripTags(activeCatMatch[2].replace(/<span\b[^>]*>[\s\S]*?<\/span>/gi, ""));
  }

  // Try finding matching cover & duration from related cards on the same page
  var coverUrl = "";
  var duration = "";
  var related = parseVodList(html, base, channelName);
  var i;
  for (i = 0; i < related.length; i++) {
    if (related[i].id === host.dramaId(vid)) {
      coverUrl = related[i].coverUrl || "";
      duration = related[i].remark || "";
      break;
    }
  }

  var drama = {
    id: host.dramaId(vid),
    source: SOURCE_NAME,
    title: title,
    coverUrl: coverUrl,
    channelName: channelName,
    remark: duration,
    onlineDate: onlineDate,
    totalEpisode: 1
  };

  var chapterUrl = pageUrl;
  var chapters = [
    {
      id: host.chapterId(vid, "1"),
      dramaId: drama.id,
      title: "播放",
      index: 1,
      videoUrl: chapterUrl,
      referer: chapterUrl
    }
  ];

  return {
    drama: drama,
    chapters: chapters
  };
}

function unescapeJsonUrl(raw) {
  if (!raw) {
    return "";
  }
  return String(raw)
    .replace(/\\\//g, "/")
    .replace(/\\u0026/gi, "&")
    .replace(/\\u002f/gi, "/")
    .replace(/\\u003a/gi, ":")
    .replace(/\\u003d/gi, "=")
    .replace(/\\u003f/gi, "?");
}

function findDirectStreamUrl(html, base) {
  if (!html) {
    return "";
  }
  // 1. Check standard MacCMS player_aaaa JSON object if present
  var pMatch = html.match(/player_aaaa\s*=\s*(\{[\s\S]*?\});/);
  if (pMatch) {
    try {
      var info = JSON.parse(pMatch[1]);
      var pUrl = unescapeJsonUrl(info && info.url ? info.url : "");
      if (/\.(m3u8|mp4)(\?|$)/i.test(pUrl)) {
        return normalizeUrl(pUrl, base);
      }
    } catch (e) {
      // ignore malformed JSON
    }
  }

  // 2. Check inline script direct .m3u8 or .mp4 URL (avoiding thumbnail vod.jpg or ad gifs)
  var m3u8Match = html.match(/["'](https?:\/\/[^"'\s]+\.m3u8(?:\?[^"'\s]*)?)["']/i);
  if (m3u8Match) {
    return unescapeJsonUrl(m3u8Match[1]);
  }
  var mp4Match = html.match(/["'](https?:\/\/[^"'\s]+\.mp4(?:\?[^"'\s]*)?)["']/i);
  if (mp4Match) {
    return unescapeJsonUrl(mp4Match[1]);
  }
  return "";
}

function findPlayerIframeSrc(html, base) {
  if (!html) {
    return "";
  }
  // Prefer iframe inside #frame_slot
  var slotMatch = html.match(/<div\b[^>]*\bid\s*=\s*["']frame_slot["'][^>]*>([\s\S]*?)<\/div>/i);
  if (slotMatch) {
    var iframeMatch = slotMatch[1].match(/<iframe\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/i);
    if (iframeMatch && iframeMatch[1]) {
      return normalizeUrl(iframeMatch[1], base);
    }
  }
  // Fallback: any dplayer iframe on the page
  var dpMatch = html.match(/<iframe\b[^>]*\bsrc\s*=\s*["']([^"']*dplayer\.html[^"']*)["'][^>]*>/i);
  if (dpMatch && dpMatch[1]) {
    return normalizeUrl(dpMatch[1], base);
  }
  return "";
}

function resolveMedia(task) {
  var chapter = (task && task.chapter) ? task.chapter : (task || {});
  var rawUrl = trimStr(chapter.videoUrl || "");
  var rawReferer = trimStr(chapter.referer || "");

  if (!rawUrl && chapter.dramaId) {
    var vid = normalizeSourceId(chapter.dramaId);
    if (vid) {
      rawUrl = (_cachedBaseUrl || BASE_URLS[0]) + "/v5/" + vid + "-1-1.html";
    }
  }
  if (!rawUrl) {
    throw new Error("Missing chapter videoUrl");
  }

  var base = _cachedBaseUrl || BASE_URLS[0];
  var originMatch = rawUrl.match(/^(https?:\/\/[^\/]+)/i);
  if (originMatch) {
    base = originMatch[1];
  }

  var referer = rawReferer || rawUrl;

  // If caller already has a direct media stream URL, return it directly
  if (/\.(m3u8|mp4)(\?|$)/i.test(rawUrl)) {
    return {
      url: rawUrl,
      referer: referer
    };
  }

  var fetched = fetchHtml(rawUrl, referer);
  var html = fetched.html;
  base = fetched.base;
  var pageUrl = fetched.url || rawUrl;

  var directUrl = findDirectStreamUrl(html, base);
  if (directUrl) {
    return {
      url: directUrl,
      referer: pageUrl
    };
  }

  // No direct stream in HTML; detect #frame_slot / dplayer.html iframe and hand off to WebView
  var iframeSrc = findPlayerIframeSrc(html, base);
  var targetUrl = iframeSrc || pageUrl;
  var targetReferer = pageUrl;

  if (typeof host.prepareWebMedia === "function") {
    return host.prepareWebMedia({
      url: targetUrl,
      referer: targetReferer
    }, SOURCE_NAME);
  }

  return {
    url: targetUrl,
    referer: targetReferer
  };
}

module.exports = {
  validCategory: validCategory,
  categories: categories,
  catalogPage: catalogPage,
  search: search,
  detail: detail,
  resolveMedia: resolveMedia
};
