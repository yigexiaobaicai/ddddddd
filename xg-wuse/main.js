// 吾色 — 小果影视站源模块（API 1）
// 明文 JSON 接口：GET /api/Webapi_v1/Resource/movieList?page=&num=36&label_ids=&sort=&search=
// （POST body 被服务端忽略，必须 GET 参数）；详情 /Resource/movieInfo?movie_id=
// 播放 movie_m3u8_url 普通线路为站内签名地址（极速/VIP 线路为空），清单分片/密钥 dt188.site。
// 封面 c0o1itlio0.com jpg 直链。线路 u3d5n.top / e1r3v.top（今日域名），
// 全挂去 /index/getConfig 抓 todayDomain 自动换线。列表混广告条目 list_type=0 需过滤。
// v1.0.6：2026-12-27 今日域名换 k9x5o.top 排最前并补白名单（旧域名 302 跳新域名，
// 白名单缺新域名时宿主拦跳转即坏）；存的旧线路一律丢弃，只用内置线路+getConfig 发现。
// v1.0.5：2026-12-24 今日域名换 i4k7a.top，排最前（旧域名已 302 跳新域名）。
// v1.0.4：探花/偷拍条目在列表阶段过滤（按 label_ids=24/23 建黑名单落盘缓存，
// 深页在预算内扩展，标题关键词+详情拒绝兜底），不再点开才提示不提供。
const SOURCE_NAME = "吾色";
const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const DEFAULT_HOSTS = ["https://www.k9x5o.top", "https://k9x5o.top", "https://www.i4k7a.top", "https://i4k7a.top", "https://www.c0k4v.top", "https://c0k4v.top", "https://www.e1r3v.top", "https://www.u3d5n.top"];
// 排除敏感标签：探花24 偷拍23（图集/小说标签未纳入）
const EXCLUDED_LABELS = { "探花": 1, "偷拍": 1 };
const EXCLUDED_LABEL_IDS = ["24", "23"]; // 探花 / 偷拍
const EXCLUDED_TITLE_WORDS = ["探花", "偷拍"];
const CATEGORIES = [
  ["latest", "最新", "", 1], ["hot", "热播", "", 2],
  ["l26", "国产原创", "26", 1], ["l25", "AV", "25", 1], ["l27", "韩国美女", "27", 1],
  ["l22", "麻豆", "22", 1], ["l5", "主播", "5", 1], ["l2", "自拍", "2", 1],
  ["l21", "网红", "21", 1], ["l20", "中文", "20", 1], ["l9", "动漫", "9", 1], ["l6", "欧美", "6", 1],
].map(([id, name, label, sort]) => ({ id, name, label, sort }));

function truncate(t, n) { const s = String(t == null ? "" : t).trim(); const c = Array.from(s); return c.length <= n ? s : c.slice(0, n).join("") + "…"; }
let stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  let s = {};
  try { const raw = host.loadState("state"); if (raw) s = JSON.parse(raw) || {}; } catch (e) {}
  stateCache = {
    hosts: DEFAULT_HOSTS.slice(),
    cards: s.cards && typeof s.cards === "object" ? s.cards : {},
    excl: s.excl && typeof s.excl === "object" ? s.excl : null,
  };
  return stateCache;
}
function saveState() { try { host.saveState("state", JSON.stringify(stateCache)); } catch (e) {} }
function fmtDate(ts) {
  const n = Number(ts);
  if (!n) return "";
  const d = new Date((n + 8 * 3600) * 1000);
  const p = (x) => (x < 10 ? "0" : "") + x;
  return d.getUTCFullYear() + "-" + p(d.getUTCMonth() + 1) + "-" + p(d.getUTCDate());
}
function httpGet(url, referer, timeoutMs) {
  const headers = { "User-Agent": UA, Accept: "*/*", "Accept-Encoding": "identity" };
  if (referer) headers.Referer = referer;
  const res = host.fetch({ method: "GET", url, headers, followRedirects: true, timeoutMs: timeoutMs || 6000 });
  return { body: res && res.body != null ? String(res.body) : "", status: res && typeof res.status === "number" ? res.status : 0, blocked: !!(res && res.blocked) };
}
function discoverHosts() {
  const found = [];
  for (const h of DEFAULT_HOSTS.slice(0, 2)) {
    try {
      const r = httpGet(h + "/api/Webapi_v1/index/getConfig", h + "/pc/home");
      const j = JSON.parse(r.body);
      const today = j && j.data && (j.data.todayDomain || j.data.today_url);
      if (today && /^https?:\/\//.test(today) && found.indexOf(today.replace(/\/$/, "")) < 0) found.push(today.replace(/\/$/, ""));
    } catch (e) {}
    if (found.length) break;
  }
  return found;
}
function apiGet(path) {
  const st = loadState();
  const tried = {};
  const deadline = Date.now() + 15000;
  const attempt = (hosts) => {
    for (const h of hosts) {
      if (Date.now() > deadline) break;
      if (tried[h]) continue;
      tried[h] = 1;
      try {
        const r = httpGet(h + path, h + "/pc/home");
        if (r.blocked || r.status < 200 || r.status >= 300 || !r.body) continue;
        const j = JSON.parse(r.body);
        if (!j || String(j.code) !== "10000" || j.data === undefined) continue;
        if (st.hosts[0] !== h) { st.hosts = [h].concat(st.hosts.filter((x) => x !== h)); saveState(); }
        return j.data;
      } catch (e) {}
    }
    return null;
  };
  let got = attempt(st.hosts);
  if (!got) {
    const fresh = discoverHosts();
    if (fresh.length) got = attempt(fresh);
    if (got) saveState();
  }
  if (!got) throw new Error(SOURCE_NAME + "站点打不开，请稍后重试");
  return got;
}
function itemToDrama(v) {
  const sid = String(v.movie_id);
  const st = loadState();
  st.cards[sid] = { title: v.movie_name || "", cover: v.movie_cover || "" };
  const keys = Object.keys(st.cards);
  if (keys.length > 120) keys.slice(0, keys.length - 120).forEach((k) => delete st.cards[k]);
  saveState();
  return {
    id: host.dramaId(sid), source: host.source, sourceId: sid,
    title: truncate(v.movie_name, 512), name: truncate(v.movie_name, 512),
    cover: v.movie_cover || "", coverUrl: v.movie_cover || "",
    remark: v.movie_long || "", categoryName: "",
    totalEpisode: 1, episodeCount: 1,
  };
}
function listMovies(params) {
  const qs = Object.keys(params).map((k) => k + "=" + encodeURIComponent(params[k])).join("&");
  const data = apiGet("/api/Webapi_v1/Resource/movieList?" + qs);
  const list = ((data && data.list) || []).filter((v) => v && v.movie_id && String(v.list_type) === "1");
  const pages = data && data.pages ? Number(data.pages.all_page) || 0 : 0;
  return { items: list, pages };
}

// ---- 被排除标签黑名单：列表接口不带标签，靠 label_ids=24/23 的条目 id 建黑名单。
// 只用已验证能通的 hosts[0] 直连抓，失败就放行原列表（详情仍会拒绝），绝不拖垮列表。
function exclState() {
  const st = loadState();
  if (!st.excl || typeof st.excl !== "object") st.excl = { ids: {}, ts: 0, tagPage: {}, tagMin: {} };
  if (!st.excl.ids) st.excl.ids = {};
  if (!st.excl.tagPage) st.excl.tagPage = {};
  if (!st.excl.tagMin) st.excl.tagMin = {};
  return st.excl;
}
function fetchExcludedIds(labelId, page) {
  const base = loadState().hosts[0];
  const path = "/api/Webapi_v1/Resource/movieList?page=" + page + "&num=36&sort=1&search=&label_ids=" + labelId;
  const r = httpGet(base + path, base + "/pc/home", 4000);
  if (r.blocked || r.status < 200 || r.status >= 300 || !r.body) return null;
  const j = JSON.parse(r.body);
  if (!j || String(j.code) !== "10000" || !j.data) return null;
  const list = (j.data.list || []).filter((v) => v && v.movie_id && String(v.list_type) === "1");
  return list.map((v) => String(v.movie_id));
}
function mergeExclIds(ex, ids) {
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
  for (const labelId of EXCLUDED_LABEL_IDS) {
    if (Date.now() > deadline) break;
    try {
      const ids = fetchExcludedIds(labelId, 1);
      if (!ids || !ids.length) continue;
      mergeExclIds(ex, ids);
      ex.tagPage[labelId] = 2;
      ex.tagMin[labelId] = Math.min.apply(null, ids.map(Number));
      ok++;
    } catch (e) {}
  }
  if (ok) { ex.ts = Date.now(); saveState(); }
  return ok;
}
function extendBlacklist(deadline, catalogMin) {
  const ex = exclState();
  let guard = 0;
  while (Date.now() < deadline && guard++ < 8) {
    let target = null, bestGap = Infinity;
    for (const labelId of EXCLUDED_LABEL_IDS) {
      const min = ex.tagMin[labelId];
      const next = ex.tagPage[labelId] || 2;
      if (min == null || min <= catalogMin || next > 30) continue;
      const gap = min - catalogMin;
      if (gap < bestGap) { bestGap = gap; target = labelId; }
    }
    if (!target) break;
    try {
      const page = ex.tagPage[target] || 2;
      const ids = fetchExcludedIds(target, page);
      if (!ids || !ids.length) { ex.tagPage[target] = 31; continue; }
      mergeExclIds(ex, ids);
      ex.tagPage[target] = page + 1;
      ex.tagMin[target] = Math.min(ex.tagMin[target], Math.min.apply(null, ids.map(Number)));
    } catch (e) { ex.tagPage[target] = 31; }
  }
  saveState();
}
function filterExcluded(items) {
  if (!items.length) return items;
  try {
    const ex = exclState();
    const catalogMin = Math.min.apply(null, items.map((v) => Number(v.movie_id) || Infinity));
    if (!ex.ts || Date.now() - ex.ts > 2 * 3600 * 1000) refreshBlacklist(Date.now() + 9000);
    if (isFinite(catalogMin)) extendBlacklist(Date.now() + 6000, catalogMin);
  } catch (e) {}
  const ex = exclState();
  return items.filter((v) => {
    if (ex.ids[String(v.movie_id)]) return false;
    const title = String(v.movie_name || "");
    return !EXCLUDED_TITLE_WORDS.some((w) => title.indexOf(w) >= 0);
  });
}
function validCategory(category) {
  if (category == null || category === "") return true;
  let key = category;
  if (key && typeof key === "object") key = key.id || key.name || "";
  key = String(key).trim();
  if (!key || key === "全部" || key.toLowerCase() === "all") return true;
  return CATEGORIES.some((c) => c.id === key || c.name === key);
}

module.exports = {
  validCategory,
  categories() { return CATEGORIES.map((c) => ({ id: c.id, name: c.name })); },

  catalogPage(page, category) {
    const p = Math.max(1, Number(page) || 1);
    let key = category;
    if (key && typeof key === "object") key = key.id || key.name || "";
    key = String(key == null ? "" : key).trim();
    if (key === "全部" || key.toLowerCase() === "all") key = "latest";
    const cat = CATEGORIES.filter((c) => c.id === key || c.name === key)[0] || CATEGORIES[0];
    try {
      const params = { page: p, num: 36, sort: cat.sort, search: "" };
      if (cat.label) params.label_ids = cat.label;
      const got = listMovies(params);
      return { items: filterExcluded(got.items).map(itemToDrama), hasMore: got.pages ? p < got.pages : got.items.length >= 10 };
    } catch (e) {
      throw new Error(SOURCE_NAME + "分类" + cat.name + "加载失败：" + String(e && e.message || e).slice(0, 80));
    }
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    const p = Math.max(1, Number(page) || 1);
    const got = listMovies({ page: p, num: 36, sort: 1, search: kw });
    return { items: filterExcluded(got.items).map(itemToDrama), hasMore: got.pages ? p < got.pages : got.items.length >= 10 };
  },

  detail(sourceId) {
    const sid = String(sourceId || "").trim();
    if (!/^\d+$/.test(sid)) throw new Error("这是加载失败的诊断条目，不是影片；请返回列表下拉刷新，或换个分类再试");
    const info = apiGet("/api/Webapi_v1/Resource/movieInfo?movie_id=" + sid);
    const labels = Array.isArray(info.labels) ? info.labels : [];
    if (labels.some((l) => EXCLUDED_LABELS[l])) {
      try { const ex = exclState(); ex.ids[sid] = 1; saveState(); } catch (e) {}
      throw new Error(SOURCE_NAME + "该内容属于探花/偷拍分类，插件不提供，请换一篇");
    }
    const card = loadState().cards[sid] || {};
    const title = info.movie_name || card.title || sid;
    const cover = info.movie_cover || card.cover || "";
    const date = fmtDate(info.push_time);
    const desc = date ? "更新：" + date : "";
    const base = loadState().hosts[0];
    const chapters = [];
    (Array.isArray(info.movie_m3u8_url) ? info.movie_m3u8_url : []).forEach((line, i) => {
      let url = String((line && line.url) || "").trim();
      if (!url) return;
      if (url.charAt(0) === "/") url = base + url;
      if (!/^https?:\/\//i.test(url)) return;
      chapters.push({
        id: host.chapterId(sid, String(i)), source: host.source,
        title: (line && line.name) || ("线路" + (i + 1)),
        currentEpisode: chapters.length + 1, videoUrl: url,
        pageUrl: base + "/pc/home", referer: base + "/",
      });
    });
    if (!chapters.length) throw new Error(SOURCE_NAME + "未找到播放地址，请刷新重试");
    const drama = {
      id: host.dramaId(sid), source: host.source, sourceId: sid,
      title: truncate(title, 512), name: truncate(title, 512),
      desc, intro: desc, cover, coverUrl: cover,
      channelName: SOURCE_NAME, categoryName: labels.join(" "), remark: date,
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
