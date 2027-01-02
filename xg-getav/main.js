// GetAV — 小果影视站源模块（模块 API 1）
// 由 TVBox Python 写源 GetAV3.0 转写。站点 Next.js，列表数据在 RSC payload
// （self.__next_f.push）里，详情/播放源走 /api/movies/<id> JSON。
// 封面：static.worldstatic.com 对 okhttp UA 返回 403（小果图片加载器疑似
// okhttp）。v1.0.0 走 wsrv.nl 代理真机封面全空白（wsrv 国内不可达/被拦），
// v1.0.3 正式版：去诊断、封面内存缓存、请求超时收紧、列表/详情短缓存、默认720P优先（分片CDN海外，1080P码率大易卡）。
// v1.0.1 改 coverAddress 用浏览器 UA 预抓原图转 data URI 返回（51吃瓜已
// 验证的通道），wsrv 仅作抓取失败兜底。播放：videoSources 直链为伪装 index.txt 的 m3u8 清单，分片
// seg-*.woff2 与密钥 glyph.woff 同在 static.worldstatic.com，直给播放器
// 并标 type=hls，不走 prepareWebMedia。
// 线路：getav.co 优先，备用 getav.net/.me/.live/.ws；全挂时去发布页
// getav.info/zh/ 抓最新域名再试。模块函数同步返回，无 fetch/URL/Buffer。

const SOURCE_NAME = "GetAV";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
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

const CATEGORIES = [
  { id: "latest", name: "最新" },
  { id: "hot", name: "热门" },
  { id: "censored", name: "有码" },
  { id: "uncensored", name: "无码" },
  { id: "uc", name: "AI去码" },
  { id: "subtitle", name: "字幕" },
  { id: "4k", name: "4K" },
  { id: "stars", name: "演员" },
  { id: "genres", name: "题材" },
  { id: "studios", name: "片商" },
  { id: "series", name: "系列" },
  { id: "codes", name: "番号" },
  { id: "directors", name: "导演" },
];

function validCategory(category) {
  if (category == null || category === "" || category === "all") return true;
  return CATEGORIES.some((c) => c.id === String(category));
}

function truncate(text, limit) {
  const s = String(text == null ? "" : text).trim();
  const chars = Array.from(s);
  return chars.length <= limit ? s : chars.slice(0, limit).join("") + "…";
}

function fmtDur(sec) {
  sec = parseInt(sec, 10) || 0;
  if (sec <= 0) return "";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n) => (n < 10 ? "0" + n : "" + n);
  return h ? h + ":" + pad(m) + ":" + pad(s) : pad(m) + ":" + pad(s);
}

// ---------- 线路与请求 ----------

function readLines() {
  try {
    const cached = host.cacheGet("getav-lines");
    if (cached) {
      const arr = JSON.parse(cached);
      if (Array.isArray(arr) && arr.length) return arr;
    }
  } catch (e) { /* 忽略 */ }
  try {
    const saved = host.loadState("lines");
    if (saved) {
      const arr = JSON.parse(saved);
      if (Array.isArray(arr) && arr.length) return arr;
    }
  } catch (e) { /* 忽略 */ }
  return FALLBACK_LINES.slice();
}

function writeLines(lines) {
  const text = JSON.stringify(lines);
  try { host.cacheSet("getav-lines", text, 30 * 60 * 1000); } catch (e) { /* 忽略 */ }
  try { host.saveState("lines", text); } catch (e) { /* 忽略 */ }
}

function fetchUrl(url, timeoutMs) {
  const res = host.fetch({
    method: "GET",
    url,
    headers: {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml,application/json,*/*;q=0.8",
      "Accept-Language": "zh-CN,zh;q=0.9",
      Referer: "https://getav.co/zh",
    },
    followRedirects: true,
    timeoutMs: timeoutMs || 10000,
  });
  const status = res && typeof res.status === "number" ? res.status : 0;
  if (res && res.blocked) throw new Error("请求被拦截");
  if (status && (status < 200 || status >= 300)) throw new Error("HTTP " + status);
  return res && res.body != null ? String(res.body) : "";
}

// 发布页抓最新线路：href 里的 getav.<tld>（排除发布页自身 getav.info），
// 按页面出现顺序（主站在前）去重。
function refreshLinesFromPublish() {
  const body = fetchUrl(PUBLISH_URL, 8000);
  const lines = [];
  const seen = {};
  const re = /href=["']https?:\/\/(getav\.[a-z]+)\/?["']/gi;
  let m;
  while ((m = re.exec(body))) {
    const domain = m[1].toLowerCase();
    if (domain === "getav.info" || seen[domain]) continue;
    seen[domain] = 1;
    lines.push("https://" + domain);
  }
  if (!lines.length) throw new Error("发布页未解析到线路");
  writeLines(lines);
  return lines;
}

// 逐线路请求 path；validate(body) 不过视为线路失效。全部失败时刷新发布页重试一轮。
function request(path, validate) {
  let lines = readLines();
  let lastError = null;
  for (let round = 0; round < 2; round++) {
    for (const line of lines) {
      try {
        const body = fetchUrl(line + path);
        if (validate && !validate(body)) {
          lastError = new Error("线路内容异常（" + line + "）");
          continue;
        }
        if (lines[0] !== line) {
          writeLines([line].concat(lines.filter((l) => l !== line)));
        }
        return { line, body };
      } catch (e) {
        lastError = e;
      }
    }
    if (round === 0) {
      try {
        lines = refreshLinesFromPublish();
      } catch (e) {
        lastError = e;
        break;
      }
    }
  }
  throw new Error(
    SOURCE_NAME + "线路不可用，请稍后重试" +
      (lastError && lastError.message ? "（" + lastError.message + "）" : "")
  );
}

function looksLikeRsc(body) {
  return body.length > 1000 && body.indexOf("__next_f") > -1;
}

// ---------- RSC 解析（移植原 py） ----------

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

// ---------- 封面 ----------

function fixPic(pic) {
  let u = String(pic == null ? "" : pic).trim();
  if (!u) return "";
  if (u.indexOf("//") === 0) return "https:" + u;
  if (/^https?:\/\//i.test(u)) return u;
  return CDN + (u.charAt(0) === "/" ? u : "/" + u);
}

// 列表里放原图地址，coverAddress 再预抓转 data URI（CDN 拦 okhttp UA，
// wsrv 代理国内不可达，v1.0.0 真机封面全空白）
function coverUrl(pic) {
  return fixPic(pic);
}

function wsrvUrl(url) {
  return "https://wsrv.nl/?url=" + encodeURIComponent(url) + "&w=480&output=jpg";
}

function coverMime(bytes) {
  if (bytes.length > 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (brand.indexOf("avif") === 0 || brand.indexOf("avis") === 0) return "image/avif";
  }
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes.length > 4 && bytes[0] === 0x89 && bytes[1] === 0x50) return "image/png";
  if (bytes.length > 12 && bytes[8] === 0x57 && bytes[9] === 0x45) return "image/webp";
  if (bytes.length > 3 && bytes[0] === 0x47 && bytes[1] === 0x49) return "image/gif";
  return "";
}

// 预抓封面原图转 data URI；avif 头像图片加载器可能不认，先经 wsrv 转 jpg
// 再抓（失败再直抓原图）。失败返回空串，宿主回退 wsrv 代理地址。
const coverCache = {};
const coverCacheKeys = [];
function coverDataUri(url) {
  if (coverCache[url]) return coverCache[url];
  const tries = [url];
  for (let i = 0; i < tries.length; i++) {
    try {
      const res = host.fetch({
        method: "GET",
        url: tries[i],
        headers: { "User-Agent": UA, Referer: "https://getav.co/zh", Accept: "image/*" },
        followRedirects: true,
        timeoutMs: 8000,
        binary: true,
      });
      const body = res && res.body;
      const status = res && (res.status || res.statusCode || "?");
      if (!body || typeof body.length !== "number" || body.length < 100) {
        continue;
      }
      if (body.length > 1500000) { continue; }
      let mime = coverMime(body);
      if (!mime) {
        if (body[0] === 0x3c) { continue; }
        mime = "image/jpeg";
      }
      const uri = "data:" + mime + ";base64," + host.base64Encode(body);
      coverCache[url] = uri;
      coverCacheKeys.push(url);
      if (coverCacheKeys.length > 60) delete coverCache[coverCacheKeys.shift()];
      return uri;
    } catch (e) { }
  }
  return "";
}

// ---------- 数据转换 ----------

function movieItem(it, categoryName) {
  const vid = String(it.id || "");
  const cover = coverUrl(it.localImg || it.img || it.thumbnail || "");
  let remark = fmtDur(it.durationSeconds);
  if (it.is4k) remark = (remark + " 4K").trim();
  const drama = {
    id: host.dramaId(vid),
    source: host.source,
    sourceId: vid,
    title: truncate(it.title || vid, 512),
    name: truncate(it.title || vid, 512),
    desc: "",
    intro: "",
    cover,
    coverUrl: cover,
    channelName: SOURCE_NAME,
    categoryName: categoryName || "",
    remark,
    totalEpisode: 1,
  };
  try {
    host.cacheSet("card:" + vid, JSON.stringify({ title: drama.title, cover }), 30 * 60 * 1000);
  } catch (e) { /* 忽略 */ }
  return drama;
}

function entityItem(prefix, it, categoryName) {
  const vid = prefix + ":" + String(it.id || "");
  let pic = "";
  const rm = it.recentMovies || [];
  if (rm.length && rm[0] && typeof rm[0] === "object") {
    pic = coverUrl(rm[0].localImg || rm[0].img || "");
  }
  if (!pic) pic = coverUrl(it.localAvatar || it.avatar || "");
  const name = String(it.name || it.originalName || it.id || "");
  return {
    id: host.dramaId(vid),
    source: host.source,
    sourceId: vid,
    title: truncate(name, 512),
    name: truncate(name, 512),
    desc: "",
    intro: "",
    cover: pic,
    coverUrl: pic,
    channelName: SOURCE_NAME,
    categoryName: categoryName || "",
    remark: it.movieCount ? it.movieCount + " 部" : "",
    totalEpisode: 1,
  };
}

const listCache = {};
function movieListPage(path, page, categoryName) {
  const ck = path + page;
  const hit = listCache[ck];
  if (hit && Date.now() - hit.t < 180000) return hit.v;
  const result = request(path + page, looksLikeRsc);
  const got = extractMovies(rscText(result.body));
  const items = got.movies
    .filter((it) => it && typeof it === "object" && it.id)
    .map((it) => movieItem(it, categoryName));
  const out = { items, hasMore: items.length > 0 && page < got.pages };
  listCache[ck] = { t: Date.now(), v: out };
  return out;
}

let genresCache = null;
function loadGenres() {
  if (genresCache) return genresCache;
  const result = request("/zh/genres", looksLikeRsc);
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
    if (!name) continue;
    seen[gid] = 1;
    out.push({ id: gid, name });
  }
  genresCache = out;
  return out;
}

// ---------- 详情 ----------

const apiCache = {};
function apiMovie(vid) {
  const hit = apiCache[vid];
  if (hit && Date.now() - hit.t < 300000) return hit.v;
  const result = request("/api/movies/" + encodeURIComponent(vid), (body) => {
    try {
      const j = JSON.parse(body);
      return !!(j && j.data && j.data.id);
    } catch (e) {
      return false;
    }
  });
  const out = { line: result.line, data: JSON.parse(result.body).data };
  apiCache[vid] = { t: Date.now(), v: out };
  return out;
}

function sortedSources(d) {
  const sources = [];
  const seen = {};
  for (const s of d.videoSources || []) {
    if (!s || typeof s !== "object") continue;
    const url = String(s.url || "");
    if (!/^https?:\/\//i.test(url) || seen[url]) continue;
    seen[url] = 1;
    const label = String(s.type || "video").replace(/^raw_/, "").replace(/_/g, " ").toUpperCase();
    const prio = parseInt(s.priority, 10) || 0;
    const mm = /(\d{3,4})/.exec(label);
    sources.push({ prio, label, url, res: mm ? parseInt(mm[1], 10) : 0 });
  }
  const pref = { 720: 0, 1080: 1, 480: 2, 240: 3 };
  sources.sort((a, b) => (pref[a.res] != null ? pref[a.res] : 4) - (pref[b.res] != null ? pref[b.res] : 4) || b.res - a.res);
  return sources;
}

function movieDetail(vid) {
  const got = apiMovie(vid);
  const d = got.data;
  const line = got.line;
  const cover = coverUrl(d.localImg || d.posterUrl || d.img || "");
  const stars = (d.stars || []).filter((s) => s && s.name).map((s) => s.name).join(" / ");
  const genres = (d.genres || []).filter((g) => g && g.name).map((g) => g.name).join(" / ");
  const directorName = d.director && d.director.name ? d.director.name : "";
  const parts = [];
  if (d.description || d.plot) parts.push(String(d.description || d.plot));
  if (stars) parts.push("演员: " + stars);
  if (genres) parts.push("分类: " + genres);
  const magnets = (d.magnets || []).filter((x) => x && x.link);
  if (magnets.length) {
    parts.push("磁力链接:");
    for (const mg of magnets.slice(0, 5)) parts.push(String(mg.link));
  }
  const desc = parts.join("\n").slice(0, 2000);
  const pageUrl = line + "/zh/videos/" + encodeURIComponent(vid.toLowerCase());

  const sources = sortedSources(d);
  let chapters = sources.map((s, i) => ({
    id: host.chapterId(vid, String(i)),
    source: host.source,
    title: s.label || "线路" + (i + 1),
    currentEpisode: i + 1,
    videoUrl: s.url,
    pageUrl,
    referer: pageUrl,
  }));
  if (!chapters.length && d.previewVideoUrl) {
    chapters = [{
      id: host.chapterId(vid, "0"),
      source: host.source,
      title: "预览",
      currentEpisode: 1,
      videoUrl: fixPic(d.previewVideoUrl),
      pageUrl,
      referer: pageUrl,
    }];
  }
  if (!chapters.length) throw new Error(SOURCE_NAME + "该影片暂无播放源");

  const drama = {
    id: host.dramaId(vid),
    source: host.source,
    sourceId: vid,
    title: truncate(d.title || vid, 512),
    name: truncate(d.title || vid, 512),
    desc,
    intro: desc,
    cover,
    coverUrl: cover,
    channelName: SOURCE_NAME,
    categoryName: genres,
    remark: fmtDur(d.durationSeconds),
    onlineDate: String(d.date || "").slice(0, 10),
    tags: genres ? genres.split(" / ") : [],
    totalEpisode: chapters.length,
    episodeCount: chapters.length,
  };
  return { drama, chapters };
}

function collectionDetail(prefix, key) {
  const base = COLL_PAGES[prefix] + encodeURIComponent(key) + "?page=";
  const movies = [];
  const seen = {};
  let name = "";
  let line = FALLBACK_LINES[0];
  for (let p = 1; p <= 3; p++) {
    const result = request(base + p, looksLikeRsc);
    line = result.line;
    const rsc = rscText(result.body);
    if (p === 1) {
      const data = objByKey(rsc, "initialData");
      if (data && data.name) name = String(data.name);
    }
    const got = extractMovies(rsc);
    for (const it of got.movies) {
      if (!it || !it.id || seen[it.id]) continue;
      seen[it.id] = 1;
      movies.push(it);
    }
    if (p >= got.pages) break;
  }
  if (!movies.length) throw new Error(SOURCE_NAME + "合集为空");
  if (!name && prefix === "genre") {
    const g = loadGenres().filter((x) => x.id === String(key))[0];
    if (g) name = g.name;
  }
  if (!name) name = key;
  const cover = coverUrl(movies[0].localImg || movies[0].img || "");
  const chapters = movies.map((it, i) => ({
    id: host.chapterId(prefix + ":" + key, String(i)),
    source: host.source,
    title: truncate(it.title || it.id, 200),
    currentEpisode: i + 1,
    videoUrl: line + "/zh/videos/" + encodeURIComponent(String(it.id).toLowerCase()),
    pageUrl: line + COLL_PAGES[prefix] + encodeURIComponent(key),
    referer: line + "/zh",
  }));
  const drama = {
    id: host.dramaId(prefix + ":" + key),
    source: host.source,
    sourceId: prefix + ":" + key,
    title: truncate(name, 512),
    name: truncate(name, 512),
    desc: "共 " + chapters.length + " 部作品",
    intro: "共 " + chapters.length + " 部作品",
    cover,
    coverUrl: cover,
    channelName: SOURCE_NAME,
    categoryName: "合集",
    remark: chapters.length + " 部",
    totalEpisode: chapters.length,
    episodeCount: chapters.length,
  };
  return { drama, chapters };
}

// ---------- 模块导出 ----------

module.exports = {
  validCategory,

  categories() {
    return CATEGORIES.map((c) => ({ id: c.id, name: c.name }));
  },

  catalogPage(page, category) {
    const p = Math.max(1, Number(page) || 1);
    const cat = !category || category === "all" ? "latest" : String(category);
    if (!validCategory(cat)) throw new Error(SOURCE_NAME + "没有分类 " + category);
    const catName = CATEGORIES.filter((c) => c.id === cat)[0].name;

    if (MOVIE_PAGES[cat]) return movieListPage(MOVIE_PAGES[cat], p, catName);

    if (cat === "genres") {
      const genres = loadGenres();
      const per = 40;
      const slice = genres.slice((p - 1) * per, p * per);
      const items = slice.map((g) => ({
        id: host.dramaId("genre:" + g.id),
        source: host.source,
        sourceId: "genre:" + g.id,
        title: g.name,
        name: g.name,
        desc: "",
        intro: "",
        cover: "",
        coverUrl: "",
        channelName: SOURCE_NAME,
        categoryName: catName,
        remark: "",
        totalEpisode: 1,
      }));
      return { items, hasMore: p * per < genres.length };
    }

    const ent = ENTITY_PAGES[cat];
    const result = request(ent.path + p, looksLikeRsc);
    const rsc = rscText(result.body);
    const arr = arrayByKey(rsc, ent.key);
    const items = arr
      .filter((it) => it && typeof it === "object" && it.id)
      .map((it) => entityItem(ent.prefix, it, catName));
    return { items, hasMore: items.length > 0 && p < totalPages(rsc) };
  },

  search(page, query) {
    const p = Math.max(1, Number(page) || 1);
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    return movieListPage("/zh/search?q=" + encodeURIComponent(kw) + "&page=", p, "搜索");
  },

  detail(sourceId) {
    const vid = String(sourceId || "").trim();
    if (!vid) throw new Error(SOURCE_NAME + "影片 ID 无效");
    const colon = vid.indexOf(":");
    if (colon > 0) {
      const prefix = vid.slice(0, colon);
      const key = vid.slice(colon + 1);
      if (COLL_PAGES[prefix] && key) return collectionDetail(prefix, key);
    }
    return movieDetail(vid);
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    let url = String(chapter.videoUrl || "");
    // 合集选集是影片页面链接，换成最佳播放源
    const vm = /\/videos\/([^/?#]+)/.exec(url);
    if (vm && url.indexOf("/deliveries/") < 0) {
      const got = apiMovie(decodeURIComponent(vm[1]));
      const sources = sortedSources(got.data);
      if (sources.length) url = sources[0].url;
      else if (got.data.previewVideoUrl) url = fixPic(got.data.previewVideoUrl);
    }
    if (!/^https?:\/\//i.test(url)) {
      // 兜底：按 dramaId 现取最佳源
      const dramaId = String((task && task.dramaId) || "");
      const prefix = host.source + ":";
      const vid = dramaId.indexOf(prefix) === 0 ? dramaId.slice(prefix.length) : dramaId;
      if (vid && vid.indexOf(":") < 0) {
        const got = apiMovie(vid);
        const sources = sortedSources(got.data);
        if (sources.length) url = sources[0].url;
      }
    }
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "播放地址无效，请刷新详情");
    // 直链是伪装 index.txt 的 m3u8 清单（分片/密钥同域），直给播放器标 hls
    const isHls = url.indexOf("/deliveries/") > -1 || /\.m3u8(?:$|[?#&])/i.test(url);
    return {
      url,
      type: isHls ? "hls" : undefined,
      referer: "https://getav.co/zh",
      headers: { "User-Agent": UA, Referer: "https://getav.co/zh" },
      parser: false,
    };
  },

  // cover 能力：预抓原图转 data URI（CDN 拦 okhttp、wsrv 国内不可达）
  coverAddress(drama, sourceId) {
    let cover = (drama && (drama.coverUrl || drama.cover)) || "";
    if (!cover && sourceId) {
      try {
        const cached = host.cacheGet("card:" + String(sourceId));
        if (cached) cover = JSON.parse(cached).cover || "";
      } catch (e) { /* 忽略 */ }
    }
    if (!cover) return "";
    if (cover.indexOf("data:") === 0) return cover;
    // 兼容 v1.0.0 缓存的 wsrv 地址：解出原图再抓
    const wm = cover.match(/^https:\/\/wsrv\.nl\/\?url=([^&]+)/);
    if (wm) {
      try { cover = decodeURIComponent(wm[1]); } catch (e) { /* 忽略 */ }
    }
    try {
      return coverDataUri(cover) || wsrvUrl(cover);
    } catch (e) {
      return wsrvUrl(cover);
    }
  },
};
