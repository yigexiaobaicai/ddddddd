// AV6K成人网 — 小果影视站源模块（API 1）
// 线路：av6k.me、x.av6k501.store（2026-12-22 实测均出列表）；
// 发布页 av6k.app / av6k.xyz / av6k.github.io 全挂时抓 av6k 域名再试。
// 列表 listAC 卡片：href 详情、title、img 封面（相对路径 jpg 直链）、
// video-added 日期。详情 /{slug}/.../{id}.html，播放页同路径
// play/p{id}.html，data-hls-src 明文 m3u8（cdn2020，分片同域相对）。
// 搜索 /search/{关键词+}-{页}.html。分类分页 /{slug}/{n}_{页}.html。
const SOURCE_NAME = "AV6K";
const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const DEFAULT_HOSTS = ["https://av6k.me", "https://x.av6k501.store"];
const RELEASE_PAGES = ["https://av6k.app/", "https://av6k.xyz/", "https://av6k.github.io/"];
const CATEGORIES = [
  ["latest", "最新", "/", "7"],
  ["rihanwuma", "JAV无码", "/rihanwuma/", "2"],
  ["rihanyouma", "日韩有码", "/rihanyouma/", "3"],
  ["jxny", "中文字幕", "/jxny/", "11"],
  ["chinese", "国产AV", "/chinese-av-porn/", "1"],
  ["fc2", "FC2", "/fc2/", "8"],
  ["surenzipai", "自拍视频", "/surenzipai/", "4"],
  ["oumeiwuma", "欧美无码", "/oumeiwuma/", "1"],
  ["dongman", "成人动漫", "/chengrendongman/", "5"],
].map(([id, name, path, num]) => ({ id, name, path, num }));

function truncate(t, n) { const s = String(t == null ? "" : t).trim(); const c = Array.from(s); return c.length <= n ? s : c.slice(0, n).join("") + "…"; }
function clean(t) {
  return String(t == null ? "" : t).replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim();
}
let stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  let s = {};
  try { const raw = host.loadState("state"); if (raw) s = JSON.parse(raw) || {}; } catch (e) {}
  stateCache = {
    hosts: Array.isArray(s.hosts) && s.hosts.length ? s.hosts : DEFAULT_HOSTS.slice(),
    cards: s.cards && typeof s.cards === "object" ? s.cards : {},
  };
  return stateCache;
}
function saveState() { try { host.saveState("state", JSON.stringify(stateCache)); } catch (e) {} }

function httpGetRaw(url, referer, timeoutMs) {
  const headers = { "User-Agent": UA, Accept: "*/*", "Accept-Encoding": "identity" };
  if (referer) headers.Referer = referer;
  const res = host.fetch({ method: "GET", url, headers, followRedirects: true, timeoutMs: timeoutMs || 8000 });
  const body = res && res.body != null ? String(res.body) : "";
  const gzip = body.length > 2 && body.charCodeAt(0) === 0x1f && body.charCodeAt(1) === 0x8b;
  return { body, status: res && typeof res.status === "number" ? res.status : 0, blocked: !!(res && res.blocked), gzip };
}
function discoverHosts() {
  const found = [];
  for (const rp of RELEASE_PAGES) {
    try {
      const r = httpGetRaw(rp, null, 6000);
      const re = /(?:https?:\/\/)?((?:[a-z0-9-]+\.)*av6k[a-z0-9-]*\.(?:me|xyz|app|store|com|cc|top))/gi;
      let m;
      while ((m = re.exec(r.body)) !== null) {
        const h = "https://" + m[1].toLowerCase();
        if (found.indexOf(h) < 0 && DEFAULT_HOSTS.indexOf(h) < 0) found.push(h);
      }
    } catch (e) {}
  }
  return found.slice(0, 6);
}
function fetchPage(path, validate) {
  const st = loadState();
  const tried = {};
  const attempt = (hosts) => {
    for (const h of hosts) {
      if (tried[h]) continue;
      tried[h] = 1;
      const variants = [
        h + path,
        h + path + (path.indexOf("?") > -1 ? "&" : "?") + "_=" + Date.now(),
        h.replace("https://", "http://") + path,
      ];
      for (const url of variants) {
        try {
          const r = httpGetRaw(url, h + "/", 8000);
          if (!r.blocked && r.status >= 200 && r.status < 300 && r.body.length > 500 && !r.gzip && (!validate || validate(r.body))) {
            if (st.hosts[0] !== h) { st.hosts = [h].concat(st.hosts.filter((x) => x !== h)); saveState(); }
            return { host: h, html: r.body };
          }
        } catch (e) {}
      }
    }
    return null;
  };
  let got = attempt(st.hosts);
  if (!got) {
    const fresh = discoverHosts();
    if (fresh.length) got = attempt(fresh);
    if (got) { st.hosts = [got.host].concat(st.hosts.filter((x) => x !== got.host)); saveState(); }
  }
  if (!got) throw new Error(SOURCE_NAME + "站点打不开，请稍后重试");
  return got;
}

function parseList(html, baseHost) {
  const items = [];
  const seen = {};
  const re = /<a\s+href="(\/[^"]+\.html)"\s+title="([^"]*)"[^>]*>\s*<div class="listACP"><img src="([^"]+)"/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const sid = m[1].replace(/^\//, "");
    if (seen[sid] || /\/play\//.test(sid)) continue;
    seen[sid] = 1;
    const tail = html.slice(m.index, m.index + 2500);
    const dm = /video-added[^>]*>(\d{4}-\d{2}-\d{2})/.exec(tail);
    items.push({
      sid,
      title: clean(m[2]),
      cover: /^https?:\/\//i.test(m[3]) ? m[3] : baseHost + m[3],
      date: dm ? dm[1] : "",
    });
  }
  return items;
}
function itemToDrama(it, catName) {
  const st = loadState();
  st.cards[it.sid] = { title: it.title, cover: it.cover, date: it.date };
  const keys = Object.keys(st.cards);
  if (keys.length > 120) keys.slice(0, keys.length - 120).forEach((k) => delete st.cards[k]);
  saveState();
  try { host.cacheSet("card:" + it.sid, JSON.stringify(st.cards[it.sid])); } catch (e) {}
  return {
    id: host.dramaId(it.sid), source: host.source, sourceId: it.sid,
    title: truncate(it.title, 512), name: truncate(it.title, 512),
    cover: it.cover, coverUrl: it.cover,
    remark: it.date, categoryName: catName || "",
    totalEpisode: 1, episodeCount: 1,
  };
}
function listItems(path) {
  const page = fetchPage(path, (h) => h.indexOf("listAC") > -1);
  return { items: parseList(page.html, page.host), host: page.host };
}
function validCategory(category) {
  if (category == null || category === "") return true;
  const key = String(category).trim();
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
    const cat = CATEGORIES.filter((c) => c.id === key || c.name === key)[0] || CATEGORIES[0];
    const path = p === 1 ? cat.path : (cat.id === "latest" ? "/page/" + cat.num + "_" + p + ".html" : cat.path + cat.num + "_" + p + ".html");
    try {
      const got = listItems(path);
      return { items: got.items.map((it) => itemToDrama(it, cat.name)), hasMore: got.items.length >= 10 };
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
    const p = Math.max(1, Number(page) || 1);
    const got = listItems("/search/" + encodeURIComponent(kw.replace(/\s+/g, "+")) + "-" + p + ".html");
    return { items: got.items.map((it) => itemToDrama(it, "")), hasMore: got.items.length >= 10 };
  },

  detail(sourceId) {
    const sid = String(sourceId || "").trim().replace(/^\//, "");
    if (!/\.html$/.test(sid)) throw new Error(SOURCE_NAME + "影片 ID 无效");
    let card = loadState().cards[sid] || {};
    if (!card.title) {
      try { const c = host.cacheGet("card:" + sid); if (c) card = JSON.parse(c) || {}; } catch (e) {}
    }
    let title = card.title || "", cover = card.cover || "", date = card.date || "";
    // 播放页路径：目录 + play/p{id}.html
    const playPath = "/" + sid.replace(/([^\/]+)\.html$/, "play/p$1.html");
    const page = fetchPage(playPath, (h) => h.indexOf("data-hls-src") > -1 || h.indexOf(".m3u8") > -1);
    const hm = /data-hls-src="([^"]+\.m3u8[^"]*)"/.exec(page.html) ||
      /(https?:\/\/[^\s"']+\.m3u8[^\s"']*)/.exec(page.html);
    if (!hm) throw new Error(SOURCE_NAME + "未找到播放地址，请刷新重试");
    if (!title) {
      const tm = /<title>\s*([^<|]+)/.exec(page.html);
      if (tm) title = clean(tm[1]);
    }
    if (!cover) {
      const pm = /poster="([^"]+)"/.exec(page.html);
      if (pm) cover = /^https?:\/\//i.test(pm[1]) ? pm[1] : page.host + pm[1];
    }
    if (!date) {
      const dm = /\/(20\d\d)\/(\d\d)\/(\d\d)\//.exec(hm[1]);
      if (dm) date = dm[1] + "-" + dm[2] + "-" + dm[3];
    }
    const desc = date ? "更新：" + date : "";
    const chapters = [{
      id: host.chapterId(sid, "0"), source: host.source, title: "正片",
      currentEpisode: 1, videoUrl: hm[1], pageUrl: page.host + playPath,
      referer: page.host + "/",
    }];
    const drama = {
      id: host.dramaId(sid), source: host.source, sourceId: sid,
      title: truncate(title || sid, 512), name: truncate(title || sid, 512),
      desc, intro: desc, cover, coverUrl: cover,
      channelName: SOURCE_NAME, categoryName: "", remark: date,
      totalEpisode: 1, episodeCount: 1,
    };
    return { drama, chapters };
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    const url = String(chapter.videoUrl || "");
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "播放地址无效，请刷新详情");
    return {
      url, type: /\.m3u8(?:$|[?#&])/i.test(url) ? "hls" : undefined,
      referer: loadState().hosts[0] + "/",
      headers: { "User-Agent": UA }, parser: false,
    };
  },
};
