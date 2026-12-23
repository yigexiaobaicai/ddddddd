// GetAV — HGhub 插件 v1.0.1（HPP protocol 1，单文件 ES 模块）
// 导入：最省事是插件中心→导入与订阅→直接选本文件 getav.js（单文件直导入）；
// 或把 getav.js 与 manifest.json 放同一专用目录，用「选择列表所在目录」授权后点 manifest.json。
// 本插件 mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果 GetAV v1.0.3 转写：站点 Next.js，列表数据在 RSC payload
// （self.__next_f.push）里，详情/播放源走 /api/movies/<id> JSON。
// 线路 getav.co 优先 + net/me/live/ws 备用，全挂去发布页 getav.info/zh/
// 抓最新域名；成功线路落盘记住。封面 static.worldstatic.com 对 okhttp UA
// 返回 403，HGhub 媒体会话带浏览器 UA（meta.defaultHeaders）直取原图。
// 播放是伪装 index.txt 的 m3u8（分片 seg-*.woff2/密钥 glyph.woff 同域），
// 多清晰度用 servers 表达，默认 720P（可在插件设置改）。

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export const meta = {
  id: "getav",
  name: "GetAV",
  version: "1.0.1",
  protocol: 1,
  description: "GetAV · 13 分类 · 搜索 · 发布页自动换线 · 默认720P",
  kind: "source",
  mature: true,
  linkDomains: ["getav.co", "getav.net", "getav.me", "getav.live", "getav.ws"],
  defaultHeaders: { "User-Agent": UA, Referer: "https://getav.co/zh" },
  timeouts: { read: 25, playback: 30 },
  settings: [
    {
      key: "quality",
      type: "select",
      label: "默认清晰度",
      default: "720",
      options: [
        { value: "720", label: "720P（默认，流畅）" },
        { value: "1080", label: "1080P" },
        { value: "480", label: "480P" },
        { value: "auto", label: "最高可用" },
      ],
    },
  ],
};

const CDN = "https://static.worldstatic.com";
const PUBLISH_URL = "https://getav.info/zh/";
const FALLBACK_LINES = [
  "https://getav.co",
  "https://getav.net",
  "https://getav.me",
  "https://getav.live",
  "https://getav.ws",
];

const MOVIE_PAGES = {
  latest: "/zh/latest?sort=uploadDate&page=",
  hot: "/zh/hot?page=",
  censored: "/zh/censored?page=",
  uncensored: "/zh/uncensored?page=",
  uc: "/zh/censored?source=uc&sort=latest&page=",
  subtitle: "/zh/subtitle?type=refined&page=",
  "4k": "/zh/4k?page=",
};
const ENTITY_PAGES = {
  stars: { path: "/zh/stars?page=", key: "initialStars", prefix: "star" },
  studios: { path: "/zh/studios?page=", key: "initialStudios", prefix: "studio" },
  series: { path: "/zh/series?page=", key: "initialSeries", prefix: "series" },
  codes: { path: "/zh/codes?page=", key: "codes", prefix: "code" },
  directors: { path: "/zh/directors?page=", key: "initialDirectors", prefix: "director" },
};
const COLL_PAGES = {
  star: "/zh/stars/",
  studio: "/zh/studios/",
  series: "/zh/series/",
  director: "/zh/directors/",
  code: "/zh/codes/",
  genre: "/zh/genres/",
};
// 题材里排除未成年暗示/偷拍/非自愿类（按题材 id，2026-12-21 实测清单）
// 45偷窥 87学校泳装 185性骚扰 313年轻女孩 325痴汉 400童颜
// 1072其他学生 1102偷窥偷拍 1330偷拍・偷窥
const GENRE_EXCLUDE = {
  "45": 1, "87": 1, "185": 1, "313": 1, "325": 1,
  "400": 1, "1072": 1, "1102": 1, "1330": 1,
};
const TITLE_BLOCK = /偷拍|偷窥|学生|校园|萝莉|乱伦|迷奸|强奸|下药|未成年|痴汉|性骚扰|童颜|学校泳装|年轻女孩/;

const CATEGORIES = [
  { id: "latest", label: "最新" },
  { id: "hot", label: "热门" },
  { id: "censored", label: "有码" },
  { id: "uncensored", label: "无码" },
  { id: "uc", label: "AI去码" },
  { id: "subtitle", label: "字幕" },
  { id: "4k", label: "4K" },
  { id: "stars", label: "演员" },
  { id: "genres", label: "题材" },
  { id: "studios", label: "片商" },
  { id: "series", label: "系列" },
  { id: "codes", label: "番号" },
  { id: "directors", label: "导演" },
];

export default function (hg) {
  // ---------- 线路与请求 ----------

  function validLine(u) {
    return typeof u === "string" && /^https:\/\/getav\.[a-z]+$/.test(u);
  }

  async function readLines() {
    let lines = FALLBACK_LINES.slice();
    try {
      const saved = await hg.storage.get("lines");
      if (Array.isArray(saved)) {
        const clean = saved.filter(validLine);
        if (clean.length) lines = clean;
      }
    } catch (e) { /* 存储不可用时用内置线路 */ }
    const current = hg.endpoint && hg.endpoint.current;
    if (current && validLine(current.url) && lines.indexOf(current.url) >= 0) {
      lines = [current.url].concat(lines.filter((l) => l !== current.url));
    }
    return lines;
  }

  async function writeLines(lines) {
    try { await hg.storage.set("lines", lines.filter(validLine)); } catch (e) { /* 忽略 */ }
  }

  function remainingMs(ctx, startedAt, budgetMs) {
    const deadline = ctx && typeof ctx.deadline === "number" ? ctx.deadline : startedAt + budgetMs;
    return deadline - Date.now();
  }

  async function fetchText(url, ctx, timeoutMs) {
    const res = await hg.http.fetch({
      url,
      method: "GET",
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/xhtml+xml,application/json,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9",
        Referer: "https://getav.co/zh",
      },
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(9000, timeoutMs || 8000)),
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
    return res;
  }

  // 发布页抓最新线路：href 里的 getav.<tld>（排除发布页自身 getav.info）
  async function refreshLinesFromPublish(ctx, timeoutMs) {
    const res = await fetchText(PUBLISH_URL, ctx, timeoutMs);
    if (!res.ok) throw new hg.PluginError("UPSTREAM_ERROR", "GetAV 发布页暂时不可用");
    const lines = [];
    const seen = {};
    const re = /href=["']https?:\/\/(getav\.[a-z]+)\/?["']/gi;
    let m;
    while ((m = re.exec(String(res.data || "")))) {
      const domain = m[1].toLowerCase();
      if (domain === "getav.info" || seen[domain]) continue;
      seen[domain] = 1;
      lines.push("https://" + domain);
    }
    if (!lines.length) throw new hg.PluginError("UPSTREAM_CHANGED", "GetAV 发布页结构已变化");
    await writeLines(lines);
    return lines;
  }

  // 逐线路请求 path；validate(body) 不过视为线路失效。
  // 全部失败时刷新发布页重试一轮；总预算内收紧单次超时。
  async function request(path, validate, ctx, budgetMs) {
    const startedAt = Date.now();
    const budget = budgetMs || 22000;
    let lines = await readLines();
    let lastError = null;
    let sawRateLimit = false;
    for (let round = 0; round < 2; round++) {
      for (const line of lines) {
        const remain = remainingMs(ctx, startedAt, budget);
        if (remain < 2500) break;
        try {
          const res = await fetchText(line + path, ctx, Math.min(8000, remain - 1000));
          if (res.status === 404 && path.indexOf("/api/") === 0) {
            throw new hg.PluginError("NOT_FOUND", "GetAV 没有这部影片");
          }
          if (!res.ok) {
            if (res.status === 403 || res.status === 429) sawRateLimit = true;
            lastError = new hg.PluginError("UPSTREAM_ERROR", "GetAV 线路返回 HTTP " + res.status);
            continue;
          }
          const body = String(res.data || "");
          if (validate && !validate(body)) {
            lastError = new hg.PluginError("UPSTREAM_CHANGED", "GetAV 线路内容异常");
            continue;
          }
          if (lines[0] !== line) {
            await writeLines([line].concat(lines.filter((l) => l !== line)));
          }
          return { line, body };
        } catch (e) {
          if (e && e.code === "NOT_FOUND") throw e;
          if (e && e.code === "CANCELLED") throw e;
          lastError = e;
        }
      }
      if (round === 0 && remainingMs(ctx, startedAt, budget) > 4000) {
        try {
          lines = await refreshLinesFromPublish(ctx, 7000);
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          lastError = e;
          break;
        }
      }
    }
    if (sawRateLimit) {
      throw new hg.PluginError("RATE_LIMITED", "GetAV 暂时限流，请稍后再试", { retryAfterSec: 60 });
    }
    throw lastError && lastError.code
      ? lastError
      : new hg.PluginError("NETWORK", "GetAV 线路不可用，请稍后重试");
  }

  function looksLikeRsc(body) {
    return body.length > 1000 && body.indexOf("__next_f") > -1;
  }

  // ---------- RSC 解析（移植小果版） ----------

  function rscText(page) {
    const chunks = [];
    const re = /self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g;
    let m;
    while ((m = re.exec(page))) chunks.push(m[1]);
    if (!chunks.length) return "";
    const raw = chunks.join("");
    try {
      return JSON.parse('"' + raw + '"');
    } catch (e) {
      return raw.replace(/\\"/g, '"').replace(/\\n/g, "\n");
    }
  }

  function cleanBare(seg) {
    return seg.replace(/(?<=[:\[,])(\$[A-Za-z0-9_\-:.+]+)/g, '"$1"');
  }

  function jsonAt(text, pos) {
    if (pos >= text.length || (text[pos] !== "[" && text[pos] !== "{")) return null;
    let depth = 0;
    let instr = false;
    let esc = false;
    for (let i = pos; i < text.length; i++) {
      const ch = text[i];
      if (instr) {
        if (esc) esc = false;
        else if (ch === "\\") esc = true;
        else if (ch === '"') instr = false;
        continue;
      }
      if (ch === '"') instr = true;
      else if (ch === "[" || ch === "{") depth++;
      else if (ch === "]" || ch === "}") {
        depth--;
        if (depth === 0) {
          const seg = text.slice(pos, i + 1);
          try { return { value: JSON.parse(seg), end: i + 1 }; } catch (e) { /* 继续 */ }
          try { return { value: JSON.parse(cleanBare(seg)), end: i + 1 }; } catch (e) {
            return { value: null, end: i + 1 };
          }
        }
      }
    }
    return null;
  }

  function arrayByKey(rsc, key) {
    const m = new RegExp('"' + key + '"\\s*:\\s*\\[').exec(rsc);
    if (!m) return [];
    const start = rsc.indexOf("[", m.index);
    const got = jsonAt(rsc, start);
    return got && Array.isArray(got.value) ? got.value : [];
  }

  function objByKey(rsc, key) {
    const m = new RegExp('"' + key + '"\\s*:\\s*\\{').exec(rsc);
    if (!m) return null;
    const start = rsc.indexOf("{", m.index);
    const got = jsonAt(rsc, start);
    return got && got.value && typeof got.value === "object" ? got.value : null;
  }

  function totalPages(rsc) {
    const m = /"totalPages":\s*(\d+)/.exec(rsc || "");
    return m ? parseInt(m[1], 10) : 1;
  }

  function extractMovies(rsc) {
    let found = null;
    const re = /"movies":\s*\[/g;
    let m;
    while ((m = re.exec(rsc))) {
      const start = rsc.indexOf("[", m.index);
      const got = jsonAt(rsc, start);
      if (!got || !Array.isArray(got.value) || !got.value.length) continue;
      const tail = rsc.slice(got.end, got.end + 500);
      const tm = /"totalPages":\s*(\d+)/.exec(tail);
      found = { movies: got.value, pages: tm ? parseInt(tm[1], 10) : 1 };
    }
    return found || { movies: [], pages: 1 };
  }

  // ---------- 数据转换 ----------

  function fixPic(pic) {
    let u = String(pic == null ? "" : pic).trim();
    if (!u) return "";
    if (u.indexOf("//") === 0) return "https:" + u;
    if (/^https?:\/\//i.test(u)) return u;
    return CDN + (u.charAt(0) === "/" ? u : "/" + u);
  }

  // 封面 ImageRef：带浏览器 UA 的对象形式（图床拦 okhttp UA）
  function coverRef(pic) {
    const url = fixPic(pic);
    if (!url) return undefined;
    return { url, headers: { "User-Agent": UA, Referer: "https://getav.co/zh" } };
  }

  function parseTime(v) {
    if (!v) return undefined;
    const t = Date.parse(String(v));
    return isFinite(t) && t > 0 ? t : undefined;
  }

  function isBlockedMovie(it) {
    if (TITLE_BLOCK.test(String(it.title || ""))) return true;
    const genres = Array.isArray(it.genres) ? it.genres : [];
    return genres.some((g) => g && GENRE_EXCLUDE[String(g.id)]);
  }

  function movieItem(it) {
    const publishedAt = parseTime(it.date || it.createdAt);
    const item = {
      id: String(it.id),
      title: String(it.title || it.id).slice(0, 200),
      type: "movie",
      cover: coverRef(it.localImg || it.img || it.thumbnail),
      backdrop: coverRef(it.localImg || it.img || it.thumbnail),
      durationSec: parseInt(it.durationSeconds, 10) || undefined,
      publishedAt,
      updatedAt: parseTime(it.contentUpdatedAt || it.updatedAt),
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      episodeCount: 1,
      entryEpisodeId: "main",
    };
    const stats = {};
    if (typeof it.views === "number") stats.plays = it.views;
    if (typeof it.likes === "number") stats.likes = it.likes;
    if (typeof it.favorites === "number") stats.favorites = it.favorites;
    if (Object.keys(stats).length) item.stats = stats;
    if (it.is4k) item.badge = "4K";
    else if (Array.isArray(it.subtitleLanguages) && it.subtitleLanguages.length) item.badge = "字幕";
    return item;
  }

  function entityItem(prefix, it) {
    let pic = "";
    const rm = it.recentMovies || [];
    if (rm.length && rm[0] && typeof rm[0] === "object") {
      pic = rm[0].localImg || rm[0].img || "";
    }
    if (!pic) pic = it.localAvatar || it.avatar || "";
    return {
      id: prefix + ":" + String(it.id),
      title: String(it.name || it.originalName || it.id).slice(0, 200),
      type: "other",
      cover: coverRef(pic),
      backdrop: coverRef(pic),
      episodeCount: parseInt(it.movieCount, 10) || undefined,
      description: it.movieCount ? it.movieCount + " 部作品" : undefined,
    };
  }

  const listCache = new Map();
  async function movieListPage(path, page, ctx) {
    const ck = path + page;
    const hit = listCache.get(ck);
    if (hit && Date.now() - hit.t < 180000) return hit.v;
    const result = await request(path + page, looksLikeRsc, ctx);
    const got = extractMovies(rscText(result.body));
    const items = got.movies
      .filter((it) => it && typeof it === "object" && it.id && !isBlockedMovie(it))
      .map(movieItem);
    const out = { items, next: items.length > 0 && page < got.pages ? String(page + 1) : null };
    listCache.set(ck, { t: Date.now(), v: out });
    return out;
  }

  let genresCache = null;
  async function loadGenres(ctx) {
    if (genresCache && Date.now() - genresCache.t < 1800000) return genresCache.v;
    const result = await request("/zh/genres", looksLikeRsc, ctx);
    const out = [];
    const seen = {};
    const re = /<a[^>]+href="\/zh\/genres\/(\d+)"[^>]*>([\s\S]*?)<\/a>/g;
    let m;
    while ((m = re.exec(result.body))) {
      const gid = m[1];
      if (seen[gid] || GENRE_EXCLUDE[gid]) continue;
      const sm = /<span[^>]*class="[^"]*truncate[^"]*"[^>]*>([\s\S]*?)<\/span>/.exec(m[2]);
      if (!sm) continue;
      const name = sm[1].replace(/<[^>]+>/g, "").trim();
      if (!name || TITLE_BLOCK.test(name)) continue;
      seen[gid] = 1;
      out.push({ id: gid, name });
    }
    genresCache = { t: Date.now(), v: out };
    return out;
  }

  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }

  // ---------- 详情与播放 ----------

  const apiCache = new Map();
  async function apiMovie(vid, ctx, budgetMs) {
    const hit = apiCache.get(vid);
    if (hit && Date.now() - hit.t < 300000) return hit.v;
    const result = await request("/api/movies/" + encodeURIComponent(vid), (body) => {
      try {
        const j = JSON.parse(body);
        return !!(j && j.data && j.data.id);
      } catch (e) {
        return false;
      }
    }, ctx, budgetMs);
    const out = { line: result.line, data: JSON.parse(result.body).data };
    apiCache.set(vid, { t: Date.now(), v: out });
    return out;
  }

  function sortedSources(d) {
    const sources = [];
    const seen = {};
    for (const s of d.videoSources || []) {
      if (!s || typeof s !== "object") continue;
      const url = String(s.url || "");
      if (!/^https:\/\//i.test(url) || seen[url]) continue;
      seen[url] = 1;
      const label = String(s.type || "video").replace(/^raw_/, "").replace(/_/g, " ").toUpperCase();
      const mm = /(\d{3,4})/.exec(label);
      sources.push({ label, url, res: mm ? parseInt(mm[1], 10) : 0 });
    }
    sources.sort((a, b) => b.res - a.res);
    return sources;
  }

  function pickSource(sources, serverId, maxHeight) {
    if (serverId) {
      const hit = sources.filter((s) => s.label === serverId)[0];
      if (hit) return hit;
    }
    if (maxHeight) {
      const under = sources.filter((s) => s.res > 0 && s.res <= maxHeight);
      if (under.length) return under[0];
      return sources[sources.length - 1];
    }
    let quality = "720";
    try { quality = String(hg.settings.get("quality") || "720"); } catch (e) { /* 用默认 */ }
    if (quality === "auto") return sources[0];
    const want = parseInt(quality, 10) || 720;
    const pref = [want, 720, 1080, 480, 240];
    for (const res of pref) {
      const hit = sources.filter((s) => s.res === res)[0];
      if (hit) return hit;
    }
    return sources[0];
  }

  async function movieDetail(vid, ctx) {
    const got = await apiMovie(vid, ctx);
    const d = got.data;
    if (isBlockedMovie(d)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    }
    const stars = (d.stars || []).filter((s) => s && s.name);
    const genres = (d.genres || []).filter((g) => g && g.name && !GENRE_EXCLUDE[String(g.id)]);
    const publishedAt = parseTime(d.date || d.createdAt);
    const sources = sortedSources(d);
    if (!sources.length && !d.previewVideoUrl) {
      throw new hg.PluginError("CONTENT_LOCKED", "GetAV 该影片暂无播放源");
    }
    const people = stars.map((s) => ({ name: String(s.name), role: "演员" }));
    if (d.director && d.director.name) people.push({ name: String(d.director.name), role: "导演" });
    const detail = {
      id: String(d.id || vid),
      title: String(d.title || vid).slice(0, 200),
      type: "movie",
      cover: coverRef(d.localImg || d.posterUrl || d.img),
      backdrop: coverRef(d.localImg || d.posterUrl || d.img),
      description: String(d.description || d.plot || "").slice(0, 5000) || undefined,
      tags: genres.map((g) => String(g.name).slice(0, 30)).slice(0, 20),
      durationSec: parseInt(d.durationSeconds, 10) || undefined,
      publishedAt,
      updatedAt: parseTime(d.contentUpdatedAt || d.updatedAt),
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      episodeCount: 1,
      people: people.length ? people : undefined,
      playlists: [
        {
          id: "main",
          label: "正片",
          kind: "main",
          episodes: [
            {
              id: "main",
              index: 1,
              label: "正片",
              title: String(d.title || vid).slice(0, 200),
              durationSec: parseInt(d.durationSeconds, 10) || undefined,
              airDate: publishedAt,
              thumbnail: coverRef(d.localImg || d.posterUrl || d.img),
            },
          ],
        },
      ],
    };
    if (typeof d.rating === "number" && d.rating > 0 && d.rating <= 10) detail.score = d.rating;
    if (d.previewVideoUrl) {
      detail.trailers = [
        {
          url: fixPic(d.previewVideoUrl),
          kind: "media",
          format: "progressive",
          label: "预览",
          headers: { "User-Agent": UA, Referer: "https://getav.co/zh" },
        },
      ];
    }
    return detail;
  }

  async function collectionDetail(prefix, key, ctx) {
    if (prefix === "genre" && GENRE_EXCLUDE[String(key)]) {
      throw new hg.PluginError("CONTENT_LOCKED", "该分类不在本插件提供范围内");
    }
    const base = COLL_PAGES[prefix] + encodeURIComponent(key) + "?page=";
    const movies = [];
    const seen = {};
    let name = "";
    for (let p = 1; p <= 3; p++) {
      const result = await request(base + p, looksLikeRsc, ctx);
      const rsc = rscText(result.body);
      if (p === 1) {
        const data = objByKey(rsc, "initialData");
        if (data && data.name) name = String(data.name);
      }
      const got = extractMovies(rsc);
      for (const it of got.movies) {
        if (!it || !it.id || seen[it.id] || isBlockedMovie(it)) continue;
        seen[it.id] = 1;
        movies.push(it);
      }
      if (p >= got.pages) break;
    }
    if (!movies.length) throw new hg.PluginError("NOT_FOUND", "GetAV 合集为空");
    if (!name && prefix === "genre") {
      const g = (await loadGenres(ctx)).filter((x) => x.id === String(key))[0];
      if (g) name = g.name;
    }
    if (!name) name = key;
    return {
      id: prefix + ":" + key,
      title: String(name).slice(0, 200),
      type: "other",
      cover: coverRef(movies[0].localImg || movies[0].img),
      backdrop: coverRef(movies[0].localImg || movies[0].img),
      description: "共 " + movies.length + " 部作品",
      episodeCount: movies.length,
      playlists: [
        {
          id: "main",
          label: "作品",
          kind: "main",
          episodes: movies.map((it, i) => ({
            id: String(it.id),
            index: i + 1,
            label: String(i + 1),
            title: String(it.title || it.id).slice(0, 200),
            durationSec: parseInt(it.durationSeconds, 10) || undefined,
            airDate: parseTime(it.date || it.createdAt),
            thumbnail: coverRef(it.localImg || it.img),
          })),
        },
      ],
    };
  }

  async function resolveMoviePlayback(vid, params, ctx) {
    const got = await apiMovie(vid, ctx, 26000);
    const d = got.data;
    if (isBlockedMovie(d)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    }
    const sources = sortedSources(d);
    const headers = { "User-Agent": UA, Referer: "https://getav.co/zh" };
    if (!sources.length) {
      if (d.previewVideoUrl) {
        return {
          streams: [
            { url: fixPic(d.previewVideoUrl), kind: "media", format: "progressive", label: "预览", headers },
          ],
          durationSec: parseInt(d.durationSeconds, 10) || undefined,
        };
      }
      throw new hg.PluginError("CONTENT_LOCKED", "GetAV 该影片暂无播放源");
    }
    const chosen = pickSource(sources, params && params.serverId, params && params.maxHeight);
    // 直链是伪装 index.txt 的 m3u8 清单（分片/密钥同域），标 hls 交宿主
    return {
      streams: [
        {
          url: chosen.url,
          kind: "media",
          format: "hls",
          label: chosen.label,
          height: chosen.res || undefined,
          serverId: chosen.label,
          headers,
        },
      ],
      servers: sources.map((s) => ({ id: s.label, label: s.label })),
      durationSec: parseInt(d.durationSeconds, 10) || undefined,
    };
  }

  // ---------- 能力 ----------

  return {
    home: {
      async getSections(params, ctx) {
        const latest = await movieListPage(MOVIE_PAGES.latest, 1, ctx);
        let hot = { items: [] };
        try {
          hot = await movieListPage(MOVIE_PAGES.hot, 1, ctx);
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
        }
        const sections = [
          { id: "latest", title: "最新", layout: "row", imageAspect: "landscape", items: latest.items.slice(0, 20), more: true },
        ];
        if (hot.items.length) {
          sections.push({ id: "hot", title: "热门", layout: "row", imageAspect: "landscape", items: hot.items.slice(0, 20), more: true });
        }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        const path = MOVIE_PAGES[params.sectionId] || MOVIE_PAGES.latest;
        return movieListPage(path, pageOf(params.cursor), ctx);
      },
    },

    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        const cat = String(params.categoryId || "latest");
        const page = pageOf(params.cursor);
        if (MOVIE_PAGES[cat]) return movieListPage(MOVIE_PAGES[cat], page, ctx);
        if (cat === "genres") {
          const genres = await loadGenres(ctx);
          const per = 40;
          const slice = genres.slice((page - 1) * per, page * per);
          return {
            items: slice.map((g) => ({
              id: "genre:" + g.id,
              title: g.name.slice(0, 200),
              type: "other",
            })),
            next: page * per < genres.length ? String(page + 1) : null,
            total: genres.length,
          };
        }
        const ent = ENTITY_PAGES[cat];
        if (!ent) throw new hg.PluginError("INVALID_ARGUMENT", "GetAV 没有分类 " + cat);
        const result = await request(ent.path + page, looksLikeRsc, ctx);
        const rsc = rscText(result.body);
        const arr = arrayByKey(rsc, ent.key);
        const items = arr
          .filter((it) => it && typeof it === "object" && it.id)
          .map((it) => entityItem(ent.prefix, it));
        return { items, next: items.length > 0 && page < totalPages(rsc) ? String(page + 1) : null };
      },
    },

    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw) return { items: [], next: null };
        return movieListPage(
          "/zh/search?q=" + encodeURIComponent(kw) + "&page=",
          pageOf(params.cursor),
          ctx
        );
      },
    },

    media: {
      async getDetail(params, ctx) {
        const id = String(params.id || "").trim();
        if (!id) throw new hg.PluginError("INVALID_ARGUMENT", "GetAV 影片 ID 无效");
        const colon = id.indexOf(":");
        if (colon > 0) {
          const prefix = id.slice(0, colon);
          const key = id.slice(colon + 1);
          if (COLL_PAGES[prefix] && key) return collectionDetail(prefix, key, ctx);
        }
        return movieDetail(id, ctx);
      },
      async resolvePlayback(params, ctx) {
        const mediaId = String(params.mediaId || "");
        const episodeId = String(params.episodeId || "");
        // 合集选集的 episodeId 就是影片 id；单片 episodeId 为 main
        const vid = episodeId && episodeId !== "main" ? episodeId : mediaId;
        if (!vid || vid.indexOf(":") >= 0) {
          throw new hg.PluginError("INVALID_ARGUMENT", "GetAV 播放参数无效");
        }
        return resolveMoviePlayback(vid, params, ctx);
      },
      async matchUrl(params) {
        const url = String(params.url || "");
        const vm = /\/zh\/videos\/([^/?#]+)/.exec(url);
        if (vm) return { mediaId: decodeURIComponent(vm[1]).toUpperCase(), episodeId: "main" };
        const cm = /\/zh\/(stars|studios|series|directors|codes|genres)\/([^/?#]+)/.exec(url);
        if (cm) {
          const prefix = { stars: "star", studios: "studio", series: "series", directors: "director", codes: "code", genres: "genre" }[cm[1]];
          return { mediaId: prefix + ":" + decodeURIComponent(cm[2]) };
        }
        return null;
      },
    },

    endpoints: {
      async list(params, ctx) {
        let lines = await readLines();
        if (params && params.refresh) {
          try {
            lines = await refreshLinesFromPublish(ctx, 8000);
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
            // 刷新失败保留已知线路，不让初始化失败
          }
        }
        return lines.map((url) => ({
          id: url.replace("https://", ""),
          label: url.replace("https://", ""),
          url,
        }));
      },
    },
  };
}
