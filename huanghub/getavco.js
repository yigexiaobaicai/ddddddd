// GetAV（原版）— HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 getavco.js（单文件直导入）。
// 本插件 mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果 GetAV v1.0.13（id=getavco）转写，与已有 getav.js 同站
// 不同实现：本站走官方 JSON API（/api/movies、/api/search、
// /api/genres、/api/stars），不解析 RSC。分类最新/热门/有码/无码/
// AI去码/精校字幕/4K/新片/题材；详情按版本组（原版/AI去码/字幕）
// 分播放列表，组内清晰度用 servers 表达、默认按站方 priority。
// 封面 static.worldstatic.com 直链 ImageRef 带浏览器 UA。
// 敏感题材（偷窥/学生/痴汉等 id）与敏感标题词在列表/搜索过滤、
// 题材列表剔除、详情拒绝兜底。

const BASE = "https://getav.co";
const STATIC = "https://static.worldstatic.com";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36";

export const meta = {
  id: "getavco",
  name: "GetAV（原版）",
  version: "1.0.0",
  protocol: 1,
  description: "GetAV 原版 JSON API · 9 分类 · 题材/演员合集 · 搜索",
  kind: "source",
  mature: true,
  linkDomains: ["getav.co"],
  defaultHeaders: { "User-Agent": UA, Referer: BASE + "/zh" },
  timeouts: { read: 25, playback: 30 },
  settings: [
    {
      key: "quality",
      type: "select",
      label: "默认清晰度",
      default: "auto",
      options: [
        { value: "auto", label: "站方推荐（默认）" },
        { value: "720", label: "720P" },
        { value: "1080", label: "1080P" },
        { value: "480", label: "480P" },
      ],
    },
  ],
};

const CATEGORIES = [
  { id: "latest", label: "最新", params: "category=latest&sortBy=latest" },
  { id: "hot", label: "热门", params: "category=hot&sortBy=daily" },
  { id: "censored", label: "有码", params: "category=censored&sortBy=latest" },
  { id: "uncensored", label: "无码", params: "category=uncensored&sortBy=latest" },
  { id: "uc", label: "AI去码", params: "category=censored&source=uc&sortBy=latest" },
  { id: "subtitle", label: "精校字幕", params: "category=subtitle&subtitleType=refined&sortBy=latest" },
  { id: "4k", label: "4K", params: "category=4k&sortBy=latest" },
  { id: "new-releases", label: "新片", params: "category=new-releases&sortBy=releaseDate" },
  { id: "genres", label: "题材" },
];
// 敏感题材 id（与 getav.js 同表）：45偷窥 87学校泳装 185性骚扰
// 313年轻女孩 325痴汉 400童颜 1072其他学生 1102偷窥偷拍 1330偷拍・偷窥
const GENRE_EXCLUDE = {
  "45": 1, "87": 1, "185": 1, "313": 1, "325": 1,
  "400": 1, "1072": 1, "1102": 1, "1330": 1,
};
const TITLE_BLOCK =
  /偷拍|偷窥|偷窺|学生|學生|校园|校園|萝莉|蘿莉|乱伦|亂倫|迷奸|迷姦|强奸|強姦|下药|下藥|未成年|痴汉|痴漢|性骚扰|性騷擾|童颜|童顏|学校泳装|學校泳裝|年轻女孩|年輕女孩|女子校生/;

export default function (hg) {
  function pageOf(cursor) { const p = parseInt(cursor, 10); return isFinite(p) && p > 0 ? p : 1; }
  function parseTime(v) {
    if (!v) return undefined;
    const t = Date.parse(String(v));
    return isFinite(t) && t > 0 ? t : undefined;
  }

  async function fetchJson(path, ctx) {
    const res = await hg.http.fetch({
      url: BASE + path,
      method: "GET",
      headers: { "User-Agent": UA, Accept: "application/json, text/plain, */*", Referer: BASE + "/zh" },
      responseType: "text",
      timeoutMs: 12000,
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
    const body = String(res.data || "");
    if (res.status === 403 || /Just a moment|challenges\.cloudflare|Attention Required/.test(body)) {
      throw new hg.PluginError("UPSTREAM_ERROR", "GetAV 请求被拦截，请稍后再试");
    }
    if (res.status === 404) throw new hg.PluginError("NOT_FOUND", "GetAV 没有这部影片");
    if (!res.ok) {
      if (res.status === 429) throw new hg.PluginError("RATE_LIMITED", "GetAV 暂时限流，请稍后再试", { retryAfterSec: 60 });
      throw new hg.PluginError("UPSTREAM_ERROR", "GetAV 请求失败 HTTP " + res.status);
    }
    let data;
    try { data = JSON.parse(body); } catch (e) {
      throw new hg.PluginError("UPSTREAM_CHANGED", "GetAV 接口返回的不是 JSON");
    }
    if (data && data.success === false) {
      throw new hg.PluginError("UPSTREAM_ERROR", "GetAV " + (data.message || "请求失败"));
    }
    return (data && data.data) || {};
  }

  function coverRef(movie) {
    let url = "";
    if (movie.localImg) url = STATIC + movie.localImg;
    else if (movie.posterUrl && /^https?:\/\//.test(movie.posterUrl)) url = movie.posterUrl;
    else if (movie.localAvatar) url = STATIC + movie.localAvatar;
    else if (movie.avatar && /^https?:\/\//.test(movie.avatar)) url = movie.avatar;
    if (!url) return undefined;
    return { url, headers: { "User-Agent": UA, Referer: BASE + "/zh" } };
  }

  function isBlocked(movie) {
    if (TITLE_BLOCK.test(String(movie.title || ""))) return true;
    const genres = Array.isArray(movie.genres) ? movie.genres : [];
    return genres.some((g) => g && (GENRE_EXCLUDE[String(g.id)] || TITLE_BLOCK.test(String(g.name || ""))));
  }

  function movieItem(m) {
    const publishedAt = parseTime(m.date || m.createdAt);
    const item = {
      id: String(m.id),
      title: String(m.title || m.id).slice(0, 200),
      type: "movie",
      cover: coverRef(m),
      backdrop: coverRef(m),
      description: String(m.description || m.plot || "").slice(0, 2000) || undefined,
      tags: (m.genres || []).map((g) => g && g.name).filter(Boolean)
        .filter((t) => !TITLE_BLOCK.test(t)).slice(0, 12),
      durationSec: parseInt(m.durationSeconds, 10) || undefined,
      publishedAt,
      updatedAt: parseTime(m.contentUpdatedAt || m.updatedAt),
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      episodeCount: 1,
      entryEpisodeId: "raw",
    };
    const stats = {};
    if (typeof m.views === "number") stats.plays = m.views;
    if (typeof m.likes === "number") stats.likes = m.likes;
    if (typeof m.favorites === "number") stats.favorites = m.favorites;
    if (Object.keys(stats).length) item.stats = stats;
    if (m.is4k) item.badge = "4K";
    else if (m.isCracked) item.badge = "AI去码";
    else if (m.isUncensored) item.badge = "无码";
    if (typeof m.rating === "number" && m.rating > 0 && m.rating <= 10) item.score = m.rating;
    return item;
  }

  function pageResult(data, items, page) {
    const totalPages = data.totalPages || (data.pagination && data.pagination.totalPages) || 0;
    const cur = data.page || (data.pagination && data.pagination.page) || page;
    return {
      items,
      next: totalPages ? (cur < totalPages ? String(cur + 1) : null)
        : (items.length >= 24 ? String(page + 1) : null),
    };
  }

  async function movieList(path, page, ctx) {
    const data = await fetchJson(path, ctx);
    const items = (data.movies || [])
      .filter((m) => m && m.id && !isBlocked(m))
      .map(movieItem);
    return pageResult(data, items, page);
  }

  let genresCache = null;
  async function loadGenres(ctx) {
    if (genresCache && Date.now() - genresCache.t < 1800000) return genresCache.v;
    const data = await fetchJson("/api/genres?locale=zh&limit=500&page=1", ctx);
    const out = (data.genres || [])
      .filter((g) => g && g.id && g.name && !GENRE_EXCLUDE[String(g.id)] && !TITLE_BLOCK.test(String(g.name)))
      .map((g) => ({ id: String(g.id), name: String(g.name), count: parseInt(g.movieCount, 10) || undefined }));
    genresCache = { t: Date.now(), v: out };
    return out;
  }

  // ---------- 详情与播放 ----------
  const detailCache = new Map();
  async function fetchDetail(code, ctx) {
    const key = String(code).toLowerCase();
    const hit = detailCache.get(key);
    if (hit && Date.now() - hit.t < 300000) return hit.v;
    const d = await fetchJson("/api/movies/" + encodeURIComponent(key), ctx);
    if (!d || !d.id) throw new hg.PluginError("NOT_FOUND", "GetAV 没有这部影片");
    detailCache.set(key, { t: Date.now(), v: d });
    return d;
  }

  function versionKey(type) {
    const m = /^([a-z]+(?:-[a-z]+)?)_/.exec(String(type || ""));
    return m ? m[1] : String(type || "raw");
  }
  function versionLabel(key) {
    if (/^uc/.test(key)) return "AI去码";
    if (/^cn/.test(key)) return "字幕";
    if (/^raw/.test(key)) return "原版";
    return key;
  }
  function groupSources(d) {
    const groups = [];
    const byKey = {};
    for (const vs of d.videoSources || []) {
      if (!vs || !vs.url || !/^https:\/\//i.test(String(vs.url))) continue;
      const key = versionKey(vs.type);
      if (!byKey[key]) { byKey[key] = []; groups.push(key); }
      byKey[key].push(vs);
    }
    for (const k of groups) byKey[k].sort((a, b) => (b.priority || 0) - (a.priority || 0));
    return { groups, byKey };
  }
  function resOf(vs) {
    const m = /(\d{3,4})p/i.exec(String(vs.type || ""));
    return m ? parseInt(m[1], 10) : 0;
  }

  async function movieDetail(code, ctx) {
    const d = await fetchDetail(code, ctx);
    if (isBlocked(d)) throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    const { groups } = groupSources(d);
    if (!groups.length && !d.previewVideoUrl) {
      throw new hg.PluginError("CONTENT_LOCKED", "GetAV 该影片暂无播放源");
    }
    const item = movieItem(d);
    const people = (d.stars || []).filter((s) => s && s.name)
      .map((s) => ({ name: String(s.name).replace(/[（(](無碼|无码|AI去碼|AI去码|字幕|4K)[）)]\s*$/, ""), role: "演员" }));
    if (d.director && d.director.name) people.push({ name: String(d.director.name), role: "导演" });
    const keys = groups.length ? groups : ["raw"];
    const detail = Object.assign({}, item, {
      description: String(d.description || d.plot || "").slice(0, 5000) || undefined,
      people: people.length ? people : undefined,
      episodeCount: 1,
      playlists: keys.map((key) => ({
        id: key,
        label: keys.length > 1 ? versionLabel(key) : "正片",
        kind: "main",
        episodes: [{
          id: key, index: 1,
          label: keys.length > 1 ? versionLabel(key) : "正片",
          title: String(d.title || d.id).slice(0, 200),
          durationSec: parseInt(d.durationSeconds, 10) || undefined,
          airDate: parseTime(d.date || d.createdAt),
          thumbnail: coverRef(d),
        }],
      })),
    });
    if (d.previewVideoUrl) {
      detail.trailers = [{
        url: /^https?:\/\//.test(d.previewVideoUrl) ? d.previewVideoUrl : STATIC + d.previewVideoUrl,
        kind: "media", format: "progressive", label: "预览",
        headers: { "User-Agent": UA, Referer: BASE + "/zh" },
      }];
    }
    return detail;
  }

  async function collectionDetail(prefix, key, ctx) {
    if (prefix === "genre" && GENRE_EXCLUDE[String(key)]) {
      throw new hg.PluginError("CONTENT_LOCKED", "该分类不在本插件提供范围内");
    }
    const movies = [];
    const seen = {};
    let name = "";
    let cover;
    for (let p = 1; p <= 3; p++) {
      const path = prefix === "genre"
        ? "/api/movies?genre=" + encodeURIComponent(key) + "&sortBy=latest&page=" + p + "&limit=40&locale=zh"
        : "/api/stars/" + encodeURIComponent(key) + "?page=" + p + "&limit=40&sortBy=latest&locale=zh";
      const data = await fetchJson(path, ctx);
      if (p === 1) {
        name = String(data.name || "");
        if (data.localAvatar || data.avatar) cover = coverRef(data);
      }
      for (const m of data.movies || []) {
        if (!m || !m.id || seen[m.id] || isBlocked(m)) continue;
        seen[m.id] = 1;
        movies.push(m);
      }
      const totalPages = data.totalPages || (data.pagination && data.pagination.totalPages) || 1;
      if (p >= totalPages) break;
    }
    if (!movies.length) throw new hg.PluginError("NOT_FOUND", "GetAV 合集为空");
    if (!name && prefix === "genre") {
      const g = (await loadGenres(ctx)).filter((x) => x.id === String(key))[0];
      if (g) name = g.name;
    }
    if (!name) name = key;
    if (!cover) cover = coverRef(movies[0]);
    return {
      id: prefix + ":" + key,
      title: String(name).slice(0, 200),
      type: "other",
      cover,
      backdrop: cover,
      description: "共 " + movies.length + " 部作品",
      episodeCount: movies.length,
      playlists: [{
        id: "main", label: "作品", kind: "main",
        episodes: movies.map((m, i) => ({
          id: String(m.id), index: i + 1, label: String(i + 1),
          title: String(m.title || m.id).slice(0, 200),
          durationSec: parseInt(m.durationSeconds, 10) || undefined,
          airDate: parseTime(m.date || m.createdAt),
          thumbnail: coverRef(m),
        })),
      }],
    };
  }

  async function resolveMovie(code, params, ctx) {
    const d = await fetchDetail(code, ctx);
    if (isBlocked(d)) throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    const { groups, byKey } = groupSources(d);
    const headers = {
      "User-Agent": UA,
      Referer: BASE + "/zh/videos/" + String(d.id).toLowerCase(),
      Origin: BASE,
    };
    if (!groups.length) {
      if (d.previewVideoUrl) {
        return {
          streams: [{
            url: /^https?:\/\//.test(d.previewVideoUrl) ? d.previewVideoUrl : STATIC + d.previewVideoUrl,
            kind: "media", format: "progressive", label: "预览", headers,
          }],
          durationSec: parseInt(d.durationSeconds, 10) || undefined,
        };
      }
      throw new hg.PluginError("CONTENT_LOCKED", "GetAV 该影片暂无播放源");
    }
    // episodeId / playlistId 是版本组 key；合集选集 episodeId 是影片 id（已在外层处理）
    let key = String(params.playlistId || params.episodeId || "");
    if (!byKey[key]) key = groups.indexOf("raw") >= 0 ? "raw" : groups[0];
    const sources = byKey[key];
    let chosen = null;
    if (params.serverId) chosen = sources.filter((s) => String(s.type) === String(params.serverId))[0];
    if (!chosen && params.maxHeight) {
      const under = sources.filter((s) => resOf(s) > 0 && resOf(s) <= params.maxHeight)
        .sort((a, b) => resOf(b) - resOf(a));
      chosen = under[0] || sources.slice().sort((a, b) => resOf(a) - resOf(b))[0];
    }
    if (!chosen) {
      let quality = "auto";
      try { quality = String(hg.settings.get("quality") || "auto"); } catch (e) { /* 默认 */ }
      if (quality !== "auto") {
        const want = parseInt(quality, 10);
        chosen = sources.filter((s) => resOf(s) === want)[0] ||
          sources.filter((s) => resOf(s) === 720)[0];
      }
    }
    if (!chosen) chosen = sources[0]; // 站方 priority 第一
    // 直链是伪装 index.txt 的 m3u8 清单，标 hls 交宿主
    return {
      streams: [{
        url: String(chosen.url), kind: "media", format: "hls",
        label: String(chosen.type || "HLS"),
        height: resOf(chosen) || undefined,
        serverId: String(chosen.type || ""),
        headers,
      }],
      servers: sources.map((s) => ({ id: String(s.type), label: String(s.type) })),
      durationSec: parseInt(d.durationSeconds, 10) || undefined,
    };
  }

  return {
    home: {
      async getSections(params, ctx) {
        const latest = await movieList(
          "/api/movies?locale=zh&limit=40&page=1&category=latest&sortBy=latest", 1, ctx);
        const sections = [{
          id: "latest", title: "最新", layout: "row", imageAspect: "landscape",
          items: latest.items.slice(0, 20), more: true,
        }];
        try {
          const hot = await movieList(
            "/api/movies?locale=zh&limit=40&page=1&category=hot&sortBy=daily", 1, ctx);
          if (hot.items.length) sections.push({
            id: "hot", title: "热门", layout: "row", imageAspect: "landscape",
            items: hot.items.slice(0, 20), more: true,
          });
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        const cat = CATEGORIES.filter((c) => c.id === params.sectionId)[0] || CATEGORIES[0];
        const page = pageOf(params.cursor);
        return movieList("/api/movies?locale=zh&limit=40&page=" + page + "&" + cat.params, page, ctx);
      },
    },

    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        const catId = String(params.categoryId || "latest");
        const page = pageOf(params.cursor);
        if (catId === "genres") {
          const genres = await loadGenres(ctx);
          const per = 40;
          const slice = genres.slice((page - 1) * per, page * per);
          return {
            items: slice.map((g) => ({
              id: "genre:" + g.id, title: g.name.slice(0, 200), type: "other",
              episodeCount: g.count,
              description: g.count ? g.count + " 部作品" : undefined,
            })),
            next: page * per < genres.length ? String(page + 1) : null,
            total: genres.length,
          };
        }
        const gm = /^genre:(\d+)$/.exec(catId);
        if (gm) {
          if (GENRE_EXCLUDE[gm[1]]) throw new hg.PluginError("CONTENT_LOCKED", "该分类不在本插件提供范围内");
          return movieList("/api/movies?genre=" + gm[1] + "&sortBy=latest&page=" + page + "&limit=40&locale=zh", page, ctx);
        }
        const sm = /^(?:star|actor):(\d+)$/.exec(catId);
        if (sm) {
          return movieList("/api/stars/" + sm[1] + "?page=" + page + "&limit=40&sortBy=latest&locale=zh", page, ctx);
        }
        const cat = CATEGORIES.filter((c) => c.id === catId)[0];
        if (!cat || !cat.params) throw new hg.PluginError("INVALID_ARGUMENT", "GetAV 没有分类 " + catId);
        return movieList("/api/movies?locale=zh&limit=40&page=" + page + "&" + cat.params, page, ctx);
      },
    },

    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw || TITLE_BLOCK.test(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        return movieList(
          "/api/search?q=" + encodeURIComponent(kw) + "&page=" + page + "&limit=24&locale=zh",
          page, ctx);
      },
    },

    media: {
      async getDetail(params, ctx) {
        const id = String(params.id || "").trim();
        if (!id) throw new hg.PluginError("INVALID_ARGUMENT", "GetAV 影片 ID 无效");
        const cm = /^(genre|star|actor):(.+)$/.exec(id);
        if (cm) return collectionDetail(cm[1] === "actor" ? "star" : cm[1], cm[2], ctx);
        return movieDetail(id, ctx);
      },
      async resolvePlayback(params, ctx) {
        const mediaId = String(params.mediaId || "");
        const episodeId = String(params.episodeId || "");
        // 合集选集 episodeId 是影片 id；单片 episodeId 是版本组 key
        const isGroup = /^(raw|uc|cn)(-[a-z]+)?$/.test(episodeId);
        const code = episodeId && !isGroup && episodeId !== "main" ? episodeId : mediaId;
        if (!code || code.indexOf(":") >= 0) {
          throw new hg.PluginError("INVALID_ARGUMENT", "GetAV 播放参数无效");
        }
        return resolveMovie(code, params, ctx);
      },
      async matchUrl(params) {
        const url = String(params.url || "");
        const vm = /\/zh\/videos\/([^/?#]+)/.exec(url);
        if (vm) return { mediaId: decodeURIComponent(vm[1]).toUpperCase(), episodeId: "raw" };
        const cm = /\/zh\/(genres|stars)\/([^/?#]+)/.exec(url);
        if (cm) return { mediaId: (cm[1] === "genres" ? "genre:" : "star:") + decodeURIComponent(cm[2]) };
        return null;
      },
    },

    endpoints: {
      async list() {
        return [{ id: "getav.co", label: "getav.co", url: BASE }];
      },
    },
  };
}
