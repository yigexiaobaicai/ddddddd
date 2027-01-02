// SM涩漫 — 小果影视站源模块（API 1）
// 接口 https://smmm.bahfn.cn/jbapi（ojbk 路径走 CDN 接口域名，config.js 里 apiCdnUrl）。
// 数据编码：base64 解码 -> 字符串反转 -> base64 解码 -> JSON。
// 游客 token：GET /user/autoUser/null/null/{clientId}，clientId+token 落盘复用，302 时刷新一次。
// 分类列表：/movie/fengleidataShow/{cat}/{page}/20/hjm.ojbk（带 token 头）；
// 推荐9/成人综艺108 走 /movie/fengleidata/{cat}/hjm.ojbk 主题分区展平；
// 传媒类（黑料热点/福利姬/国产传媒/P站/彩虹）返回 cmList 用户列表，聚合前几个用户的
// /movie/cmdata/{userId}/{page}/20/hjm.ojbk。
// 条目自带封面 imgurl（cdnr2.bahfn.cn jpg/gif 直链）与播放 movieurl/movieurlSk 双 m3u8，
// 清单分片同域、AES 密钥 /encrypt.key 相对路径。详情更新日期 creatTime。
// 排除分类：乱伦142 / 学生112 / 猎奇145；被排除条目用黑名单在列表/搜索阶段过滤。
// 自动换线：当前接口域名排最前，全挂去 sssm.bahfn.cn 的 config.js 抓新 apiCdnUrl，
// 再不行去发布页 smsp02.top 抓线路域名逐个试。
const SOURCE_NAME = "SM涩漫";
const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const DEFAULT_HOSTS = ["https://smmm.bahfn.cn", "https://pjygzwwgem3.com", "https://ugtvhjjysc1.com", "https://wjpqzwvooo2.com"];
const EXCLUDED_CAT_IDS = [142, 112, 145]; // 乱伦 / 学生 / 猎奇
const EXCLUDED_WORDS = ["乱伦", "学生", "萝莉", "偷拍", "探花", "迷奸", "强奸", "猎奇", "破处", "下药", "私拍"];
// kind: show=fenleidataShow 分页 / sections=fengleidata 主题展平 / cm=传媒用户聚合
const CATEGORIES = [
  [9, "推荐", "sections"], [149, "最新", "show"], [109, "颜值女神", "show"],
  [143, "黑料热点", "cm"], [110, "抖淫风", "show"], [144, "福利姬", "cm"],
  [111, "明星", "show"], [113, "潮喷", "show"], [114, "自慰", "show"],
  [115, "巨乳", "show"], [116, "丝袜", "show"], [117, "日本AV", "show"],
  [146, "国产传媒", "cm"], [118, "欧美", "show"], [119, "颜射", "show"],
  [147, "P站", "cm"], [148, "彩虹", "cm"], [108, "成人综艺", "sections"],
].map(([id, name, kind]) => ({ id: "c" + id, num: id, name, kind }));

function truncate(t, n) { const s = String(t == null ? "" : t).trim(); const c = Array.from(s); return c.length <= n ? s : c.slice(0, n).join("") + "…"; }
let stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  let s = {};
  try { const raw = host.loadState("state"); if (raw) s = JSON.parse(raw) || {}; } catch (e) {}
  const saved = Array.isArray(s.hosts) && s.hosts.length ? s.hosts : [];
  stateCache = {
    hosts: [DEFAULT_HOSTS[0]].concat(saved.filter((h) => h !== DEFAULT_HOSTS[0]), DEFAULT_HOSTS.slice(1).filter((h) => saved.indexOf(h) < 0)),
    cards: s.cards && typeof s.cards === "object" ? s.cards : {},
    excl: s.excl && typeof s.excl === "object" ? s.excl : null,
    clientId: s.clientId || "",
    token: s.token || "",
  };
  return stateCache;
}
function saveState() { try { host.saveState("state", JSON.stringify(stateCache)); } catch (e) {} }

function b64ToText(b64) {
  if (host.base64Decode && host.utf8Decode) return host.utf8Decode(host.base64Decode(b64));
  if (typeof atob === "function") return decodeURIComponent(escape(atob(b64)));
  throw new Error("宿主不支持 base64 解码");
}
function decodeData(d) {
  if (d == null) return null;
  if (typeof d !== "string") return d;
  const rev = b64ToText(d).split("").reverse().join("");
  return JSON.parse(b64ToText(rev));
}
function httpGet(url, referer, timeoutMs, extraHeaders) {
  const headers = { "User-Agent": UA, Accept: "*/*", "Accept-Encoding": "identity" };
  if (referer) headers.Referer = referer;
  if (extraHeaders) Object.keys(extraHeaders).forEach((k) => { headers[k] = extraHeaders[k]; });
  const res = host.fetch({ method: "GET", url, headers, followRedirects: true, timeoutMs: timeoutMs || 6000 });
  return { body: res && res.body != null ? String(res.body) : "", status: res && typeof res.status === "number" ? res.status : 0, blocked: !!(res && res.blocked) };
}
function ensureToken(base, force) {
  const st = loadState();
  if (st.token && !force) return st.token;
  if (!st.clientId) {
    st.clientId = Array.from({ length: 16 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("");
  }
  try {
    const r = httpGet(base + "/jbapi/user/autoUser/null/null/" + st.clientId, base + "/h5/", 6000);
    const j = JSON.parse(r.body);
    if (j && j.code === 200) {
      const data = decodeData(j.data);
      if (data && data.token) { st.token = data.token; saveState(); return st.token; }
    }
  } catch (e) {}
  return st.token || "";
}
// 混淆字符串解码（config.js 字符串表同款 base64 变体）
function decObf(b) {
  const N = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+/=";
  let K = "", g = "";
  for (let e = 0, X, R, p = 0; (R = b.charAt(p++)); ~R && ((X = e % 4 ? X * 64 + R : R), e++ % 4) ? (K += String.fromCharCode(255 & (X >> ((-2 * e) & 6)))) : 0) {
    R = N.indexOf(R);
  }
  for (let O = 0; O < K.length; O++) g += "%" + ("00" + K.charCodeAt(O).toString(16)).slice(-2);
  return decodeURIComponent(g);
}
function discoverHosts() {
  const found = [];
  try {
    const r = httpGet("https://sssm.bahfn.cn/ui_ojbk/h5/js/config.js", "https://smmm.bahfn.cn/h5/", 6000);
    const strs = r.body.match(/'([A-Za-z0-9+/=]{8,})'/g) || [];
    for (const raw of strs) {
      try {
        const d = decObf(raw.slice(1, -1));
        const m = d.match(/^(https?:\/\/[a-zA-Z0-9.-]+)\/jbapi/);
        if (m && found.indexOf(m[1]) < 0) found.push(m[1]);
      } catch (e) {}
    }
  } catch (e) {}
  if (!found.length) {
    try {
      const r = httpGet("https://smsp02.top/", "", 6000);
      const m = r.body.match(/sanig = "([^"]+)"/);
      const html = m ? decodeURIComponent(m[1]) : r.body;
      const urls = html.match(/https?:\/\/[a-zA-Z0-9.-]+\/h5\//g) || [];
      urls.forEach((u) => { const h = u.replace(/\/h5\/$/, ""); if (found.indexOf(h) < 0) found.push(h); });
    } catch (e) {}
  }
  return found.slice(0, 3);
}
function apiGet(path) {
  const st = loadState();
  const deadline = Date.now() + 14000;
  const tried = {};
  const attempt = (hosts) => {
    for (const h of hosts) {
      if (Date.now() > deadline) break;
      if (tried[h]) continue;
      tried[h] = 1;
      for (let round = 0; round < 2; round++) {
        try {
          const token = ensureToken(h, round === 1);
          const r = httpGet(h + "/jbapi" + path, h + "/h5/", 6000, token ? { token } : null);
          if (r.blocked || r.status < 200 || r.status >= 300 || !r.body) break;
          const j = JSON.parse(r.body);
          if (j && j.code === 302 && round === 0) continue; // token 过期，刷新再试一次
          if (!j || j.code !== 200 || j.data === undefined) break;
          if (st.hosts[0] !== h) { st.hosts = [h].concat(st.hosts.filter((x) => x !== h)); saveState(); }
          return decodeData(j.data);
        } catch (e) { break; }
      }
    }
    return null;
  };
  let got = attempt(st.hosts);
  if (got == null) {
    const fresh = discoverHosts();
    if (fresh.length) got = attempt(fresh);
  }
  if (got == null) throw new Error(SOURCE_NAME + "站点打不开，请稍后重试");
  return got;
}
function marksOf(mv) {
  try { const a = JSON.parse(mv.marks || "[]"); return Array.isArray(a) ? a.map(String) : []; } catch (e) { return []; }
}
function isExcluded(mv, zhutiName) {
  const text = String(mv.title || "") + " " + marksOf(mv).join(" ") + " " + String(zhutiName || "");
  return EXCLUDED_WORDS.some((w) => text.indexOf(w) >= 0);
}
function exclState() {
  const st = loadState();
  if (!st.excl || typeof st.excl !== "object") st.excl = { ids: {}, ts: 0, catPage: {}, catMin: {} };
  if (!st.excl.ids) st.excl.ids = {};
  if (!st.excl.catPage) st.excl.catPage = {};
  if (!st.excl.catMin) st.excl.catMin = {};
  return st.excl;
}
function fetchExcludedIds(catId, page) {
  const data = apiGet("/movie/fengleidataShow/" + catId + "/" + page + "/20/hjm.ojbk");
  const list = (data && data.movieList) || [];
  return list.map((z) => z && z.movie && String(z.movie.id)).filter(Boolean);
}
function mergeExcl(ex, ids) {
  ids.forEach((id) => { ex.ids[id] = 1; });
  const keys = Object.keys(ex.ids);
  if (keys.length > 3000) {
    keys.sort((a, b) => Number(a) - Number(b));
    keys.slice(0, keys.length - 3000).forEach((k) => delete ex.ids[k]);
  }
}
function refreshBlacklist(deadline) {
  const ex = exclState();
  let ok = 0;
  for (const catId of EXCLUDED_CAT_IDS) {
    if (Date.now() > deadline) break;
    try {
      const ids = fetchExcludedIds(catId, 1);
      if (!ids.length) continue;
      mergeExcl(ex, ids);
      ex.catPage[catId] = 2;
      ex.catMin[catId] = Math.min.apply(null, ids.map(Number));
      ok++;
    } catch (e) {}
  }
  if (ok) { ex.ts = Date.now(); saveState(); }
  return ok;
}
function extendBlacklist(deadline, catalogMin) {
  const ex = exclState();
  let guard = 0;
  while (Date.now() < deadline && guard++ < 6) {
    let target = null, bestGap = Infinity;
    for (const catId of EXCLUDED_CAT_IDS) {
      const min = ex.catMin[catId];
      const next = ex.catPage[catId] || 2;
      if (min == null || min <= catalogMin || next > 30) continue;
      if (min - catalogMin < bestGap) { bestGap = min - catalogMin; target = catId; }
    }
    if (!target) break;
    try {
      const page = ex.catPage[target] || 2;
      const ids = fetchExcludedIds(target, page);
      if (!ids.length) { ex.catPage[target] = 31; continue; }
      mergeExcl(ex, ids);
      ex.catPage[target] = page + 1;
      ex.catMin[target] = Math.min(ex.catMin[target], Math.min.apply(null, ids.map(Number)));
    } catch (e) { ex.catPage[target] = 31; }
  }
  saveState();
}
// movies: [{mv, zhuti}] 已按 marks/标题过滤后，再用黑名单过滤
function filterBlacklist(movies) {
  if (!movies.length) return movies;
  try {
    const ex = exclState();
    const catalogMin = Math.min.apply(null, movies.map((x) => Number(x.mv.id) || Infinity));
    if (!ex.ts || Date.now() - ex.ts > 2 * 3600 * 1000) refreshBlacklist(Date.now() + 8000);
    if (isFinite(catalogMin)) extendBlacklist(Date.now() + 5000, catalogMin);
  } catch (e) {}
  const ex = exclState();
  return movies.filter((x) => !ex.ids[String(x.mv.id)]);
}
function collectMovies(data) {
  const out = [];
  const ml = (data && data.movieList) || [];
  ml.forEach((z) => {
    if (!z) return;
    if (z.movie) out.push({ mv: z.movie, zhuti: "" });
    else if (Array.isArray(z.list)) {
      const zn = (z.zhuti && z.zhuti.name) || "";
      z.list.forEach((it) => { if (it && it.movie) out.push({ mv: it.movie, zhuti: zn }); });
    }
  });
  return out;
}
function cleanMovies(movies) {
  const seen = {};
  return filterBlacklist(movies.filter((x) => {
    if (!x.mv || !x.mv.id || seen[x.mv.id]) return false;
    seen[x.mv.id] = 1;
    return !isExcluded(x.mv, x.zhuti);
  }));
}
function itemToDrama(x) {
  const mv = x.mv;
  const sid = String(mv.id);
  const st = loadState();
  st.cards[sid] = {
    title: mv.title || "", cover: mv.imgurl || "", url: mv.movieurl || "",
    urlSk: mv.movieurlSk || "", date: mv.creatTime || "", dur: mv.duration || "",
    marks: marksOf(mv).join(" "), type: mv.type || 1,
  };
  const keys = Object.keys(st.cards);
  if (keys.length > 150) keys.slice(0, keys.length - 150).forEach((k) => delete st.cards[k]);
  saveState();
  const cover = mv.imgurl || "";
  return {
    id: host.dramaId(sid), source: host.source, sourceId: sid,
    title: truncate(mv.title, 512), name: truncate(mv.title, 512),
    cover, coverUrl: cover, poster: cover,
    remark: mv.duration || "", categoryName: x.zhuti || "",
    totalEpisode: 1, episodeCount: 1,
  };
}
function listCategory(cat, page) {
  if (cat.kind === "sections") {
    const data = apiGet("/movie/fengleidata/" + cat.num + "/hjm.ojbk");
    const all = cleanMovies(collectMovies(data));
    const per = 30;
    const slice = all.slice((page - 1) * per, page * per);
    return { items: slice, hasMore: page * per < all.length };
  }
  if (cat.kind === "cm") {
    const data = apiGet("/movie/fengleidataShow/" + cat.num + "/1/20/hjm.ojbk");
    const users = ((data && data.cmList) || []).slice(0, 4);
    let movies = [];
    const deadline = Date.now() + 10000;
    for (const u of users) {
      if (Date.now() > deadline) break;
      try {
        const d = apiGet("/movie/cmdata/" + u.id + "/" + page + "/20/hjm.ojbk");
        const list = (d && d.list) || [];
        list.forEach((it) => { if (it && it.movie) movies.push({ mv: it.movie, zhuti: u.name || "" }); else if (it && it.id && it.title) movies.push({ mv: it, zhuti: u.name || "" }); });
      } catch (e) {}
    }
    return { items: cleanMovies(movies), hasMore: movies.length >= 20 };
  }
  const data = apiGet("/movie/fengleidataShow/" + cat.num + "/" + page + "/20/hjm.ojbk");
  const pages = data && data.moviePage ? Number(data.moviePage.pages) || 0 : 0;
  return { items: cleanMovies(collectMovies(data)), hasMore: pages ? page < pages : false };
}
function validCategory(category) {
  if (category == null || category === "") return true;
  const key = String(category).trim();
  return CATEGORIES.some((c) => c.id === key || c.name === key || String(c.num) === key);
}

module.exports = {
  validCategory,
  categories() { return CATEGORIES.map((c) => ({ id: c.id, name: c.name })); },

  catalogPage(page, category) {
    const p = Math.max(1, Number(page) || 1);
    let key = category;
    if (key && typeof key === "object") key = key.id || key.name || "";
    key = String(key == null ? "" : key).trim();
    const cat = CATEGORIES.filter((c) => c.id === key || c.name === key || String(c.num) === key)[0] || CATEGORIES[0];
    try {
      const got = listCategory(cat, p);
      return { items: got.items.map(itemToDrama), hasMore: got.hasMore };
    } catch (e) {
      return { items: [{
        id: host.dramaId("diag/0"), source: host.source, sourceId: "diag/0",
        title: "[分类" + cat.name + "加载失败：" + String(e && e.message || e).slice(0, 80) + "]",
        name: "[诊断] 分类加载失败", cover: "", remark: "", totalEpisode: 1,
      }], hasMore: false };
    }
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    // 站内 searchv2 接口当前返回 500，改扫描最新前几页+推荐标题匹配
    const hits = [];
    const deadline = Date.now() + 12000;
    const scan = (movies) => movies.forEach((x) => {
      if (String(x.mv.title || "").indexOf(kw) >= 0) hits.push(x);
    });
    try {
      for (let p = 1; p <= 3 && Date.now() < deadline && hits.length < 30; p++) {
        scan(collectMovies(apiGet("/movie/fengleidataShow/149/" + p + "/20/hjm.ojbk")));
      }
      if (hits.length < 10 && Date.now() < deadline) {
        scan(collectMovies(apiGet("/movie/fengleidata/9/hjm.ojbk")));
      }
    } catch (e) {}
    return { items: cleanMovies(hits).map(itemToDrama), hasMore: false };
  },

  detail(sourceId) {
    const sid = String(sourceId || "").trim();
    if (!/^\d+$/.test(sid)) throw new Error("这是加载失败的诊断条目，不是影片；请返回列表下拉刷新，或换个分类再试");
    let card = loadState().cards[sid] || null;
    if (!card || !card.url) {
      // 卡片缓存丢了就去详情接口补
      try {
        const data = apiGet("/movie/data/v2/1/" + sid + "/hjm.ojbk");
        const mv = data && (data.movie || data);
        if (mv && mv.id) {
          card = {
            title: mv.title || "", cover: mv.imgurl || "", url: mv.movieurl || "",
            urlSk: mv.movieurlSk || "", date: mv.creatTime || "", dur: mv.duration || "",
            marks: marksOf(mv).join(" "),
          };
          if (isExcluded(mv, "")) throw new Error(SOURCE_NAME + "该内容属于被排除分类，插件不提供，请换一篇");
        }
      } catch (e) {
        if (e && /不提供/.test(e.message)) throw e;
      }
    }
    if (!card || !card.url) throw new Error(SOURCE_NAME + "未找到播放地址，请返回列表重新打开");
    if (EXCLUDED_WORDS.some((w) => (String(card.title) + " " + String(card.marks)).indexOf(w) >= 0)) {
      try { const ex = exclState(); ex.ids[sid] = 1; saveState(); } catch (e) {}
      throw new Error(SOURCE_NAME + "该内容属于被排除分类，插件不提供，请换一篇");
    }
    const date = String(card.date || "").slice(0, 16);
    const desc = (date ? "更新：" + date : "") + (card.marks ? (date ? "\n" : "") + card.marks : "");
    const base = loadState().hosts[0];
    const chapters = [];
    [["线路1", card.url], ["线路2", card.urlSk]].forEach(([name, url]) => {
      if (!url || !/^https?:\/\//i.test(url)) return;
      chapters.push({
        id: host.chapterId(sid, String(chapters.length)), source: host.source,
        title: name, currentEpisode: chapters.length + 1, videoUrl: url,
        pageUrl: base + "/h5/", referer: base + "/",
      });
    });
    if (!chapters.length) throw new Error(SOURCE_NAME + "未找到播放地址，请刷新重试");
    const drama = {
      id: host.dramaId(sid), source: host.source, sourceId: sid,
      title: truncate(card.title, 512), name: truncate(card.title, 512),
      desc, intro: desc, cover: card.cover || "", coverUrl: card.cover || "", poster: card.cover || "",
      channelName: SOURCE_NAME, categoryName: card.marks || "", remark: date,
      totalEpisode: chapters.length, episodeCount: chapters.length,
    };
    return { drama, chapters };
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    const url = String(chapter.videoUrl || "");
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "播放地址无效，请刷新详情");
    return {
      url, type: "hls",
      referer: loadState().hosts[0] + "/",
      headers: { "User-Agent": UA }, parser: false,
    };
  },
};
