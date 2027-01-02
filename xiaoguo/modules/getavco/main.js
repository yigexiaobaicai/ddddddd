// GetAV (getav.co/zh) module for Hopeapp — JSON API source.
// Site structure live-verified 2026-12-19: Next.js front end behind
// Cloudflare, but /api/* answers JSON directly:
//   GET /api/movies?limit&page&locale=zh&sort&category&source&is4k
//   GET /api/search?q&page&limit=24&locale=zh[&sortBy]
//   GET /api/movies/{code-lowercase}?locale=zh  (videoSources: HLS
//       playlists on static.worldstatic.com, type raw_720p /
//       uc-u_1080p / cn variants, priority-ordered)
//   GET /api/genres?locale=zh, /api/genres/{id}, /api/stars,
//       /api/stars/{id}
// Covers: https://static.worldstatic.com + localImg.
// 1.0.3: aligned with the hghubx co.getav reference Ko supplied:
// category+sortBy params, desktop UA, thumb covers, genre drill via
// /api/movies?genre=, new-releases tab.
// 1.0.5/1.0.6: NO verifyUrl/browserFetch and never throw CF_CHALLENGE.
// Doing so made the app register a persistent per-host WebView bridge;
// every API call then returned rendered HTML instead of JSON (device
// diagnostic status=200, head=<html>). 1.0.6 also changed module id
// getav -> getavco so deleting the old module drops the bridge flag.

var BASE = "https://getav.co";
var STATIC = "https://static.worldstatic.com";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36";

var CATEGORIES = [
  { id: "latest", name: "最新", params: "category=latest&sortBy=latest" },
  { id: "hot", name: "热门", params: "category=hot&sortBy=daily" },
  { id: "censored", name: "有码", params: "category=censored&sortBy=latest" },
  { id: "uncensored", name: "无码", params: "category=uncensored&sortBy=latest" },
  { id: "uc", name: "AI去码", params: "category=censored&source=uc&sortBy=latest" },
  { id: "subtitle", name: "精校字幕", params: "category=subtitle&subtitleType=refined&sortBy=latest" },
  { id: "4k", name: "4K", params: "category=4k&sortBy=latest" },
  { id: "new-releases", name: "新片", params: "category=new-releases&sortBy=releaseDate" },
  { id: "genres", name: "题材" }
];

function categoryById(id) {
  for (var i = 0; i < CATEGORIES.length; i++) {
    if (CATEGORIES[i].id === id) return CATEGORIES[i];
  }
  return null;
}

function validCategory(category) {
  var c = String(category || "");
  if (c === "" || categoryById(c)) return true;
  return /^(actor|genre):[0-9]+$/.test(c);
}

function categories() {
  return CATEGORIES.map(function (c) { return { id: c.id, name: c.name }; });
}

function fetchJson(path) {
  var res = host.fetch({
    url: BASE + path,
    method: "GET",
    headers: {
      "User-Agent": UA,
      "Accept": "application/json, text/plain, */*",
      "Referer": BASE + "/zh"
    },
    timeoutMs: 15000,
    limit: 8 * 1024 * 1024,
    followRedirects: true,
    anyStatus: true
  });
  var body = String(res.body || "");
  var diag = " [status=" + res.status + " blocked=" + !!res.blocked +
    " len=" + body.length + " head=" + body.slice(0, 40).replace(/\s+/g, " ") + "]";
  if (res.blocked || res.status === 403 ||
      /Just a moment|challenges\.cloudflare|Attention Required/.test(body)) {
    throw new Error("GetAV 请求被拦截，请清除该站源的验证状态后重试" + diag);
  }
  if (res.status < 200 || res.status >= 300) {
    throw new Error("GetAV 请求失败 HTTP " + res.status);
  }
  var data;
  try { data = JSON.parse(body); } catch (e) {
    // Non-JSON (HTML) means the request went through the WebView
    // bridge or a WAF page. Do NOT throw CF_CHALLENGE: that makes
    // the app register a persistent bridge for this source, after
    // which every API call returns rendered HTML instead of JSON.
    throw new Error("GetAV 请求被拦截，请清除该站源的验证状态后重试" + diag);
  }
  if (data && data.success === false) {
    throw new Error("GetAV " + (data.message || "请求失败"));
  }
  return (data && data.data) || {};
}

function coverUrl(movie) {
  // 直接用站方封面（部分係 AVIF 內容，app 已加 AVIF 解碼）。
  if (movie.localImg) return STATIC + movie.localImg;
  if (movie.posterUrl && /^https?:\/\//.test(movie.posterUrl)) return movie.posterUrl;
  return "";
}

function formatViews(n) {
  n = Number(n) || 0;
  if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, "") + "万";
  return n ? String(n) : "";
}

function card(movie, categoryName) {
  var tags = (movie.genres || []).map(function (g) { return g.name; })
    .filter(function (t) { return !!t; });
  var badges = [];
  if (movie.isUncensored) badges.push("无码");
  if (movie.isCracked) badges.push("AI去码");
  if (movie.is4k) badges.push("4K");
  return {
    id: host.dramaId(String(movie.id)),
    source: host.source,
    sourceId: String(movie.id),
    title: String(movie.title || movie.id),
    name: String(movie.title || movie.id),
    cover: coverUrl(movie),
    remark: String(movie.durationFormatted || "").replace(/\.000$/, "") || badges.join(" "),
    views: formatViews(movie.views),
    tags: tags,
    categoryName: categoryName || "",
    onlineDate: movie.date ? String(movie.date).slice(0, 10) : "",
    totalEpisode: 1
  };
}

function pageResult(data, items) {
  var totalPages = data.totalPages ||
    (data.pagination && data.pagination.totalPages) || 0;
  var page = data.page || (data.pagination && data.pagination.page) || 1;
  return { items: items, hasMore: totalPages ? page < totalPages : items.length >= 40 };
}

function folderItems(kind, page) {
  if (kind === "genres") {
    // 433 genres, one page on the site; ask the API for all of them.
    var g = fetchJson("/api/genres?locale=zh&limit=500&page=" + page);
    var gitems = (g.genres || []).map(function (genre) {
      return {
        id: host.dramaId("genre:" + genre.id),
        source: host.source,
        sourceId: "folder:genre:" + genre.id,
        title: genre.name,
        name: genre.name,
        remark: genre.movieCount ? genre.movieCount + " 部" : "",
        folder: true,
        totalEpisode: 0
      };
    });
    return pageResult(g, gitems);
  }
  var s = fetchJson("/api/stars?page=" + page + "&limit=40&sort=popular&locale=zh");
  var sitems = (s.stars || []).map(function (star) {
    return {
      id: host.dramaId("star:" + star.id),
      source: host.source,
      sourceId: "folder:star:" + star.id,
      title: star.name,
      name: star.name,
      cover: star.localAvatar ? STATIC + star.localAvatar : (star.avatar || ""),
      remark: star.movieCount ? star.movieCount + " 部" : "",
      folder: true,
      totalEpisode: 0
    };
  });
  return pageResult(s, sitems);
}

function drillItems(kind, id, page) {
  var path = kind === "genre"
    ? "/api/movies?genre=" + id + "&sortBy=latest&page=" + page + "&limit=40&locale=zh"
    : "/api/stars/" + id + "?page=" + page + "&limit=40&sortBy=latest&locale=zh";
  var data = fetchJson(path);
  var items = (data.movies || []).map(function (m) { return card(m, data.name || ""); });
  return pageResult(data, items);
}

var CATALOG_SORTS = ["latest", "releaseDate", "views", "daily",
  "weekly", "monthly", "rating"];
var SEARCH_SORTS = ["relevance", "latest", "releaseDate", "popular"];

function filters(category) {
  var cat = String(category || "");
  // 搜尋頁冇分類上下文，核心用空分類問 filters()。
  if (!cat) {
    return [{ id: "sort", name: "排序", options: [
      { id: "", name: "相關" },
      { id: "latest", name: "最新上架" },
      { id: "releaseDate", name: "發行日期" },
      { id: "popular", name: "熱門" }
    ] }];
  }
  if (cat === "genres" || /^(actor|genre):/.test(cat)) return [];
  return [{ id: "sort", name: "排序", options: [
    { id: "", name: "預設" },
    { id: "latest", name: "最新上架" },
    { id: "releaseDate", name: "發行日期" },
    { id: "views", name: "最多觀看" },
    { id: "daily", name: "日榜" },
    { id: "weekly", name: "周榜" },
    { id: "monthly", name: "月榜" },
    { id: "rating", name: "評分" }
  ] }];
}

function catalogPage(page, category, filtersArg) {
  var current = page > 0 ? page : 1;
  var cat = String(category || "latest");
  var folder = filtersArg && filtersArg.folder ? String(filtersArg.folder) : "";
  var fm = /^(genre|star):([0-9]+)$/.exec(folder);
  if (fm) return drillItems(fm[1], fm[2], current);
  var am = /^actor:([0-9]+)$/.exec(cat);
  if (am) return drillItems("star", am[1], current);
  var gm = /^genre:([0-9]+)$/.exec(cat);
  if (gm) return drillItems("genre", gm[1], current);
  if (cat === "stars" || cat === "genres") return folderItems(cat, current);
  var def = categoryById(cat) || CATEGORIES[0];
  var params = def.params || "";
  var sort = filtersArg && filtersArg.sort ? String(filtersArg.sort) : "";
  if (CATALOG_SORTS.indexOf(sort) >= 0) {
    params = params.replace(/sortBy=[^&]*/, "sortBy=" + sort);
    if (params.indexOf("sortBy=") < 0) params += "&sortBy=" + sort;
  }
  var data = fetchJson("/api/movies?locale=zh&limit=40&page=" + current +
    (params ? "&" + params : ""));
  var items = (data.movies || []).map(function (m) { return card(m, def.name); });
  return pageResult(data, items);
}

function rankingPage(boardId, page) {
  var boards = {
    "getav-daily": "daily",
    "getav-weekly": "weekly",
    "getav-monthly": "monthly",
    "getav-views": "views"
  };
  var sort = boards[String(boardId)] || "daily";
  var current = page > 0 ? page : 1;
  var data = fetchJson("/api/movies?locale=zh&limit=40&page=" + current +
    "&category=hot&sortBy=" + sort);
  var items = (data.movies || []).map(function (m, i) {
    return {
      rank: (current - 1) * 40 + i + 1,
      drama: card(m, ""),
      metric: formatViews(m.views) ? formatViews(m.views) + " 觀看" : ""
    };
  });
  var result = pageResult(data, items);
  result.items = items;
  return result;
}

function search(page, query, filtersArg) {
  var keyword = String(query || "").trim();
  if (!keyword) return { items: [], hasMore: false };
  var current = page > 0 ? page : 1;
  var sort = filtersArg && filtersArg.sort ? String(filtersArg.sort) : "";
  var data = fetchJson("/api/search?q=" + encodeURIComponent(keyword) +
    "&page=" + current + "&limit=24&locale=zh" +
    (SEARCH_SORTS.indexOf(sort) >= 0 ? "&sortBy=" + sort : ""));
  var items = (data.movies || []).map(function (m) {
    var item = card(m, "");
    // Core keyword-filters search results by title/tags; an actor or
    // genre keyword may appear in neither, so carry it as a tag.
    if (item.tags.indexOf(keyword) < 0) item.tags.push(keyword);
    return item;
  });
  return pageResult(data, items);
}

function suggestions(query) {
  var keyword = String(query || "").trim();
  if (!keyword) return [];
  // /api/search 嘅 entities 實測永遠係空，建議改用演員/題材搜尋端點。
  var out = [];
  function add(name) {
    if (name && out.indexOf(name) < 0 && out.length < 10) out.push(name);
  }
  try {
    var s = fetchJson("/api/stars?page=1&limit=5&locale=zh&search=" +
      encodeURIComponent(keyword));
    (s.stars || []).forEach(function (star) { add(star.name); });
  } catch (e) {}
  try {
    var g = fetchJson("/api/genres?locale=zh&limit=5&page=1&search=" +
      encodeURIComponent(keyword));
    (g.genres || []).forEach(function (genre) { add(genre.name); });
  } catch (e) {}
  return out;
}

var VERSION_LABELS = [
  [/^uc/, "AI去码"],
  [/^cn/, "字幕"],
  [/^raw/, "原版"]
];

function versionKey(type) {
  var m = /^([a-z]+(?:-[a-z]+)?)_/.exec(String(type || ""));
  return m ? m[1] : String(type || "raw");
}

function versionLabel(key) {
  for (var i = 0; i < VERSION_LABELS.length; i++) {
    if (VERSION_LABELS[i][0].test(key)) return VERSION_LABELS[i][1];
  }
  return key;
}

function fetchDetail(code) {
  return fetchJson("/api/movies/" + encodeURIComponent(String(code).toLowerCase()));
}

function detail(sourceId) {
  var code = String(sourceId || "").trim();
  if (!code) throw new Error("GetAV 没有找到这部影片");
  var d = fetchDetail(code);
  if (!d || !d.id) throw new Error("GetAV 没有找到这部影片");
  var tags = (d.genres || []).map(function (g) { return g.name; })
    .filter(function (t) { return !!t; });
  var cast = (d.stars || []).map(function (s) {
    var name = String(s.name || "").replace(/[（(](無碼|无码|AI去碼|AI去码|字幕|4K)[）)]\s*$/, "");
    return { name: name, actor: String(s.id) };
  });
  // One chapter per version group (原版 / AI去码 / 字幕); qualities
  // inside a group become playback routes in resolveMedia.
  var groups = [];
  (d.videoSources || []).forEach(function (vs) {
    var key = versionKey(vs.type);
    if (groups.indexOf(key) < 0) groups.push(key);
  });
  if (!groups.length) groups = ["raw"];
  var chapters = groups.map(function (key, i) {
    return {
      id: host.chapterId(String(d.id), key),
      source: host.source,
      title: groups.length > 1 ? versionLabel(key) : "正片",
      currentEpisode: i + 1,
      pageUrl: BASE + "/zh/videos/" + String(d.id).toLowerCase(),
      referer: BASE + "/zh",
      vip: false
    };
  });
  var drama = {
    id: host.dramaId(String(d.id)),
    source: host.source,
    sourceId: String(d.id),
    title: String(d.title || d.id),
    name: String(d.title || d.id),
    intro: String(d.description || d.plot || ""),
    cover: coverUrl(d),
    tags: tags,
    cast: cast,
    categoryName: "",
    onlineDate: d.date ? String(d.date).slice(0, 10) : "",
    remark: String(d.durationFormatted || "").replace(/\.000$/, ""),
    totalEpisode: chapters.length
  };
  return { drama: drama, chapters: chapters };
}

function resolveMedia(task) {
  var code = "";
  var pageUrl = task && task.chapter && task.chapter.pageUrl;
  var m = /\/videos\/([^/?#]+)/.exec(String(pageUrl || ""));
  if (m) code = decodeURIComponent(m[1]);
  if (!code && task && task.dramaId) {
    code = String(task.dramaId).replace(/^.*:/, "");
  }
  if (!code) throw new Error("GetAV 无法确定影片番号");
  var chapterId = String((task && task.chapter && task.chapter.id) || "");
  var key = chapterId.split(":").pop();
  var d = fetchDetail(code);
  var sources = (d.videoSources || []).filter(function (vs) {
    return vs.url && versionKey(vs.type) === key;
  });
  if (!sources.length) {
    sources = (d.videoSources || []).filter(function (vs) { return !!vs.url; });
  }
  if (!sources.length) throw new Error("GetAV 这部影片没有可用播放源");
  sources.sort(function (a, b) { return (b.priority || 0) - (a.priority || 0); });
  var referer = BASE + "/zh/videos/" + String(d.id).toLowerCase();
  function toMedia(vs) {
    return {
      url: vs.url,
      referer: referer,
      durationMs: (Number(d.durationSeconds) || 0) * 1000,
      label: String(vs.type || "HLS"),
      credentials: { referer: referer, origin: BASE, userAgent: UA }
    };
  }
  var media = toMedia(sources[0]);
  if (sources.length > 1) {
    media.variants = sources.slice(1).map(toMedia);
  }
  return media;
}

module.exports = {
  validCategory: validCategory,
  categories: categories,
  filters: filters,
  catalogPage: catalogPage,
  search: search,
  suggestions: suggestions,
  rankingPage: rankingPage,
  detail: detail,
  resolveMedia: resolveMedia
};
