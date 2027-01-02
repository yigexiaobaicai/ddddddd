// XSAV — 小果影视站源模块（模块 API 1）
// MacCMS 网页站，采集接口 api.php/provide/vod 返回 closed，走 HTML 解析。
// 线路 xs.xsav6/7/4.cfd（实测均出列表），全挂去发布页 xs.xsav.my 抓最新地址。
// 6 个资源分类（Ai短剧/精品98/杏吧/星夜/森林/红楼）+ 最新；
// 敏感标题（学生/偷拍/探花/萝莉/乱伦/迷奸/强奸等）列表/搜索阶段过滤，详情拒绝兜底。
// v1.0.5 借鉴笔盒封面写法：不声明 cover 能力、不预抓图，cover 与 coverUrl
// 给同一 http 直链（host.resolveUrl 校验），无 poster 字段，列表速度同 v1.0.0。
// 播放详情选集 -> 播放页 player_aaaa 明文 m3u8，resolveMedia 现取。
// 详情简介显示更新日期。

const SOURCE_NAME = "XSAV";
const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const DEFAULT_HOSTS = [
  "https://xs.xsav6.cfd",
  "https://xs.xsav7.cfd",
  "https://xs.xsav4.cfd",
];
const PUBLISH = ["https://xs.xsav.my", "https://my.xsav.my"];
const CATEGORIES = [
  ["latest", "最新"], ["1", "Ai短剧"], ["2", "精品98"],
  ["3", "杏吧资源"], ["4", "星夜资源"], ["85", "森林资源"],
  ["136", "红楼资源"],
].map(([id, name]) => ({ id: id === "latest" ? "latest" : "c" + id, num: id, name }));
const TITLE_BLOCK = /偷拍|探花|学生|校园|萝莉|乱伦|迷奸|强奸|下药|破处|未成年|私拍|泄密|处女|少女|幼女|初中|高中|小学|母子|父女|兄妹|姐弟|师生/;

function truncate(text, limit) {
  const s = String(text == null ? "" : text).trim();
  const chars = Array.from(s);
  return chars.length <= limit ? s : chars.slice(0, limit).join("") + "…";
}
function clean(s) {
  return String(s == null ? "" : s)
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim();
}

let stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  let s = {};
  try {
    const raw = host.loadState("state");
    if (raw) s = JSON.parse(raw) || {};
  } catch (e) { /* 忽略 */ }
  const hosts = Array.isArray(s.hosts) && s.hosts.length && typeof s.hosts[0] === "string"
    ? s.hosts : DEFAULT_HOSTS.slice();
  stateCache = {
    hosts,
    cards: s.cards && typeof s.cards === "object" ? s.cards : {},
  };
  return stateCache;
}
function saveState() {
  try { host.saveState("state", JSON.stringify(stateCache)); } catch (e) { /* 忽略 */ }
}

function httpGetRaw(url, referer, timeoutMs) {
  const headers = { "User-Agent": UA, Accept: "*/*", "Accept-Encoding": "identity" };
  if (referer) headers.Referer = referer;
  const res = host.fetch({
    method: "GET", url, headers, followRedirects: true,
    timeoutMs: timeoutMs || 6000,
  });
  const body = res && res.body != null ? String(res.body) : "";
  const status = res && typeof res.status === "number" ? res.status : 0;
  const gzip = body.length > 2 && body.charCodeAt(0) === 0x1f && body.charCodeAt(1) === 0x8b;
  return { body, status, blocked: !!(res && res.blocked), gzip };
}

function discoverHosts() {
  const found = [];
  for (const base of PUBLISH) {
    try {
      const r = httpGetRaw(base + "/", base + "/", 6000);
      if (r.blocked || r.status < 200 || r.status >= 300) continue;
      const re = /https:\/\/xs\.xsav\d+\.cfd/g;
      let m;
      while ((m = re.exec(r.body)) !== null) {
        if (found.indexOf(m[0]) < 0) found.push(m[0]);
      }
      if (found.length) break;
    } catch (e) { /* 试下一个 */ }
  }
  return found.slice(0, 3);
}

// 总预算约 14 秒，当前线路排最前；gzip 时加时间戳绕缓存
function fetchPage(path, validate) {
  const st = loadState();
  const diag = [];
  const tried = {};
  const deadline = Date.now() + 14000;
  const attempt = (hosts) => {
    for (const h of hosts) {
      if (tried[h] || Date.now() > deadline) continue;
      tried[h] = 1;
      const variants = [
        { tag: "std", url: h + path },
        { tag: "bust", url: h + path + (path.indexOf("?") > -1 ? "&" : "?") + "_=" + Date.now() },
      ];
      for (const v of variants) {
        if (Date.now() > deadline) break;
        try {
          const r = httpGetRaw(v.url, h + "/", 6000);
          const ok = !r.blocked && r.status >= 200 && r.status < 300 && !r.gzip &&
            r.body.length > 1000 && (!validate || validate(r.body));
          diag.push(v.tag + ":" + (r.blocked ? "blocked" : r.status) + "/" + r.body.length + (r.gzip ? "/gzip" : ""));
          if (ok) {
            if (st.hosts[0] !== h) {
              st.hosts = [h].concat(st.hosts.filter((x) => x !== h));
              saveState();
            }
            return { host: h, html: r.body };
          }
          if (!r.gzip && r.status >= 200 && r.status < 300) break;
        } catch (e) {
          diag.push(v.tag + ":err-" + String(e && e.name || "Error"));
        }
      }
    }
    return null;
  };
  let got = attempt(st.hosts);
  if (!got && Date.now() < deadline) {
    const fresh = discoverHosts();
    if (fresh.length) {
      st.hosts = fresh.concat(st.hosts.filter((x) => fresh.indexOf(x) < 0));
      saveState();
      got = attempt(fresh);
    }
  }
  if (!got) throw new Error(SOURCE_NAME + "站点打不开 [" + diag.join(" ") + "]");
  return got;
}

function parseList(html) {
  const items = [];
  const seen = {};
  const re = /box-item[\s\S]*?vod\/detail\/id\/(\d+)\.html"[^>]*title="([^"]*)"[\s\S]*?<img[^>]+(?:data-original|data-src|src)="([^"]+)"[\s\S]*?(?:添加时间|更新时间)[^0-9]*(\d{4}-\d{2}-\d{2})/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const vid = m[1], title = clean(m[2]), cover = m[3], date = m[4] || "";
    if (seen[vid] || !title || TITLE_BLOCK.test(title)) continue;
    seen[vid] = 1;
    items.push({ vid, title, cover, date });
  }
  if (!items.length) { // 兜底宽松解析
    const re2 = /vod\/detail\/id\/(\d+)\.html"[^>]*title="([^"]+)"[\s\S]{0,400}?<img[^>]+(?:data-original|data-src|src)="([^"]+)"/gi;
    while ((m = re2.exec(html)) !== null) {
      const vid = m[1], title = clean(m[2]);
      if (seen[vid] || !title || TITLE_BLOCK.test(title)) continue;
      seen[vid] = 1;
      items.push({ vid, title, cover: m[3], date: "" });
    }
  }
  return items;
}


// 笔盒式封面地址：相对地址按当前站点解析，只放行 http(s) 绝对地址
function coverAddress(value, pageUrl) {
  if (typeof value !== "string" || value.trim() === "") return "";
  let resolved;
  try { resolved = host.resolveUrl(pageUrl, value.trim()); } catch (e) { return ""; }
  return /^https?:\/\//i.test(resolved) ? resolved : "";
}

function itemToDrama(it, categoryName, siteHost) {
  const sourceId = it.vid;
  const cover = coverAddress(it.cover, (siteHost || loadState().hosts[0]) + "/");
  const drama = {
    id: host.dramaId(sourceId),
    source: host.source,
    sourceId,
    title: truncate(it.title, 512),
    name: truncate(it.title, 512),
    desc: "",
    intro: "",
    cover,
    coverUrl: cover,
    channelName: SOURCE_NAME,
    categoryName: categoryName || "",
    remark: it.date || "",
    totalEpisode: 1,
  };
  if (cover) {
    const st = loadState();
    st.cards[sourceId] = { title: drama.title, cover, date: it.date || "" };
    const keys = Object.keys(st.cards);
    if (keys.length > 120) delete st.cards[keys[0]];
    saveState();
  }
  return drama;
}

function listPath(cat, p) {
  if (cat.num === "latest") {
    return p <= 1 ? "/index.php/vod/show/by/time.html"
      : "/index.php/vod/show/by/time/page/" + p + ".html";
  }
  return p <= 1 ? "/index.php/vod/type/id/" + cat.num + ".html"
    : "/index.php/vod/type/id/" + cat.num + "/page/" + p + ".html";
}

function validCategory(category) {
  if (category == null || category === "") return true;
  const key = String(category).trim();
  return CATEGORIES.some((c) => c.id === key || c.num === key || c.name === key);
}

module.exports = {
  validCategory,

  categories() {
    return CATEGORIES.map((c) => ({ id: c.id, name: c.name }));
  },

  catalogPage(page, category) {
    const p = Math.max(1, Number(page) || 1);
    let key = category;
    if (key && typeof key === "object") key = key.id || key.name || "";
    key = String(key == null ? "" : key).trim();
    const cat = CATEGORIES.filter((c) =>
      c.id === key || c.num === key || c.name === key)[0] || CATEGORIES[0];
    let got;
    try {
      got = fetchPage(listPath(cat, p), (h) => h.indexOf("vod/detail/id/") > -1);
    } catch (e) {
      return {
        items: [{
          id: host.dramaId("0"),
          source: host.source,
          sourceId: "0",
          title: "[分类" + cat.name + "加载失败：" + String(e && e.message || e).slice(0, 80) + "]",
          name: "[诊断] 分类加载失败",
          cover: "", remark: "", totalEpisode: 1,
        }],
        hasMore: false,
      };
    }
    const items = parseList(got.html);
    return {
      items: items.map((it) => itemToDrama(it, cat.name, got.host)),
      hasMore: items.length >= 8,
    };
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    const p = Math.max(1, Number(page) || 1);
    const path = "/index.php/vod/search/wd/" + encodeURIComponent(kw) +
      "/page/" + p + ".html";
    try {
      const got = fetchPage(path, (h) => h.indexOf("vod/detail/id/") > -1);
      const items = parseList(got.html);
      return { items: items.map((it) => itemToDrama(it, "", got.host)), hasMore: items.length >= 8 };
    } catch (e) {
      return { items: [], hasMore: false };
    }
  },

  detail(sourceId) {
    const sid = String(sourceId || "").trim();
    if (!/^\d+$/.test(sid) || sid === "0") {
      throw new Error(SOURCE_NAME + "影片 ID 无效，请返回列表刷新");
    }
    const page = fetchPage("/index.php/vod/detail/id/" + sid + ".html",
      (h) => h.indexOf("vod/play/id/" + sid) > -1);
    const html = page.html;
    const titleM = /<title>([\s\S]*?)<\/title>/i.exec(html);
    let title = titleM ? clean(titleM[1]).replace(/详情介绍.*$/, "").replace(/[-－]my\.xsav\.my.*$/, "") : "";
    if (TITLE_BLOCK.test(title)) throw new Error("该内容属于不提供的分类，请换一篇");
    const dateM = /(?:更新时间|添加时间)[：:\s]*(\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2})?)/.exec(html);
    let date = dateM ? dateM[1] : "";
    const imgM = /<img[^>]+(?:data-original|data-src|src)="(https?:\/\/[^"]+\.(?:jpg|png|webp)[^"]*)"/i.exec(html);
    let cover = imgM ? imgM[1] : "";
    cover = coverAddress(cover, page.host + "/");
    const saved = loadState().cards[sid];
    if (saved) {
      if (!title) title = saved.title || "";
      if (!cover) cover = saved.cover || "";
      if (!date) date = saved.date || "";
    }
    // 选集：sid/nid 去重，跳过「立即播放」
    const chapters = [];
    const seen = {};
    const re = new RegExp("vod/play/id/" + sid + "/sid/(\\d+)/nid/(\\d+)\\.html\"[^>]*>([^<]{1,30})</a>", "gi");
    let m;
    while ((m = re.exec(html)) !== null) {
      const key = m[1] + "-" + m[2];
      const label = clean(m[3]).replace(/-->/g, "").trim();
      if (seen[key] || !label || label === "立即播放" || label.length > 30) continue;
      if (!/第|集|HD|在线|正片|播放|EP|^\d+$/i.test(label)) continue;
      seen[key] = 1;
      chapters.push({
        id: host.chapterId(sid, key),
        source: host.source,
        title: label,
        currentEpisode: chapters.length + 1,
        videoUrl: "play:" + sid + ":" + m[1] + ":" + m[2],
        pageUrl: page.host + "/index.php/vod/detail/id/" + sid + ".html",
        referer: page.host + "/",
      });
    }
    if (!chapters.length) throw new Error(SOURCE_NAME + "未找到播放选集，请刷新重试");
    const desc = date ? "更新：" + date : "";
    const drama = {
      id: host.dramaId(sid),
      source: host.source,
      sourceId: sid,
      title: truncate(title || sid, 512),
      name: truncate(title || sid, 512),
      desc,
      intro: desc,
      cover,
      coverUrl: cover,
      channelName: SOURCE_NAME,
      categoryName: "",
      remark: date,
      totalEpisode: chapters.length,
      episodeCount: chapters.length,
    };
    return { drama, chapters };
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    let url = String(chapter.videoUrl || "");
    if (url.indexOf("play:") === 0) {
      const parts = url.split(":");
      const path = "/index.php/vod/play/id/" + parts[1] +
        "/sid/" + parts[2] + "/nid/" + parts[3] + ".html";
      const page = fetchPage(path, (h) => h.indexOf("player_aaaa") > -1);
      const pm = /player_aaaa\s*=\s*(\{[\s\S]*?\})<\/script>/.exec(page.html);
      let data = null;
      if (pm) { try { data = JSON.parse(pm[1]); } catch (e) { /* 忽略 */ } }
      url = data && data.url ? String(data.url) : "";
      if (data && Number(data.encrypt) === 1 && url) {
        try { url = decodeURIComponent(url); } catch (e) { /* 忽略 */ }
      } else if (data && Number(data.encrypt) === 2 && url) {
        // MacCMS encrypt=2: base64 后再 urldecode（宿主无 atob 时用自带解码）
        try {
          const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
          let out = "", buf = 0, bits = 0;
          for (let i = 0; i < url.length; i++) {
            const c = url.charAt(i);
            if (c === "=") break;
            const v = B64.indexOf(c);
            if (v < 0) continue;
            buf = (buf << 6) | v; bits += 6;
            if (bits >= 8) { bits -= 8; out += String.fromCharCode((buf >> bits) & 0xff); }
          }
          url = decodeURIComponent(out);
        } catch (e) { /* 忽略 */ }
      }
    }
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "播放地址无效，请刷新详情");
    return {
      url,
      type: /\.m3u8(?:$|[?#&])/i.test(url) ? "hls" : undefined,
      referer: loadState().hosts[0] + "/",
      headers: { "User-Agent": UA },
      parser: false,
    };
  },
};
