// 看看AV（KKAV）— 小果影视站源模块（模块 API 1）
// 当前域名 www.25upny.com（2026-12-27 实测；49rgae 已变跳转页）；海外永久域名 www.kkav.com
// 及 bbyy33.com、25uwds.com 是跳转页，内含 url2.push("当前域名")，
// 线路全挂时去跳转页抓新域名自动换线。
// 结构：/htms/list{cat}/{page}.htm 列表、/htm/play{cat}/{id}.htm 详情、
// /list.jsp?s= 搜索。标题 decodeURIComponent 编码藏 document.write 里，
// 逐字扫描解码（看看AV海阔 v4 同款逻辑）。列表前广告伪条目无本站
// play 链接，天然过滤。
// 封面：fetchMultipleCover 给 covername，v1.0.5 照 GetAV 1.0.13 写法，
// 列表 cover 直接给 tupath+cover/{covername}.jpg 真实图片直链（实测
// 200 image/jpeg），宿主直接加载；不再 coverAddress 返回 data URI。
// 播放：详情 setm3u8(av1路径,h264路径,'') + showline(mp4路径)；
// config.js（凯撒移位3加密）给 tupath/m3u8path1/m3u8path2/downpath，
// 插件现抓现解、落盘缓存，失败用内置默认值。m3u8 双线路，mp4 兜底。
// 分类：保留 15 个；排除少女萝莉/偷拍盗摄/醉酒迷奸/综合强片（海阔版
// 已排除）及家庭乱伦/酒店探花/直播裸聊/AI换脸，图文小说未纳入。
// 详情简介顶部显示更新日期（列表卡片日期缓存，兜底播放文件路径日期）。

const SOURCE_NAME = "看看AV";
const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const DEFAULT_HOSTS = ["https://www.25upny.com", "https://www.49rgae.com"];
const JUMP_PAGES = [
  "https://www.49rgae.com/home.htm",
  "https://www.25upny.com/home.htm",
  "https://www.kkav.com/home.htm",
  "https://bbyy33.com/home.htm",
  "https://www.25uwds.com/home.htm",
];
const DEFAULT_CFG = {
  tupath: "https://ddd.aisheji8.com/data/",
  picpath: "https://fengmian.gszy12348.com/data/",
  m3u8path1: "https://h1.qhkjapp.com/data/",
  m3u8path2: "https://h3.xinghun1.com/data/",
  downpath: "https://down.mm7878.com/data/",
};
const CATEGORIES = [
  ["1", "国产自拍"], ["84", "日本无码"], ["26", "无码素人"],
  ["22", "无码破解"], ["25", "日韩中字"], ["19", "欧美劲爆"],
  ["5", "熟女少妇"], ["38", "吃瓜黑料"], ["76", "巨乳诱惑"],
  ["36", "户外野战"], ["73", "群P换妻"], ["57", "网黄博主"],
  ["56", "黑人媚黑"], ["28", "经典三级"], ["20", "3D动漫"],
].map(([id, name]) => ({ id: "c" + id, num: id, name }));

function truncate(text, limit) {
  const s = String(text == null ? "" : text).trim();
  const chars = Array.from(s);
  return chars.length <= limit ? s : chars.slice(0, limit).join("") + "…";
}

// ---------- 持久状态（线路/config，模块重载复用） ----------
let stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  let s = {};
  try {
    const raw = host.loadState("state");
    if (raw) s = JSON.parse(raw) || {};
  } catch (e) { /* 忽略 */ }
  stateCache = {
    hosts: (() => {
      const saved = Array.isArray(s.hosts) ? s.hosts : [];
      const merged = DEFAULT_HOSTS.concat(saved.filter((h) => DEFAULT_HOSTS.indexOf(h) < 0));
      return saved.indexOf(DEFAULT_HOSTS[0]) > -1 ? saved : merged;
    })(),
    cfg: s.cfg && s.cfg.tupath ? s.cfg : null,
    cfgAt: s.cfgAt || 0,
    cards: s.cards && typeof s.cards === "object" ? s.cards : {},
  };
  return stateCache;
}
function saveState() {
  try { host.saveState("state", JSON.stringify(stateCache)); } catch (e) { /* 忽略 */ }
}

// ---------- 请求 ----------
// v1.0.5：分类页（如 list1）服务端强制 gzip 且无视 identity，
// 宿主 fetch 若不解压 body 就是二进制、校验不过。变体依次试：
// 标准头 → 加时间戳绕缓存 → http → 裸域，任一成功记住 host。
let lastFetchDiag = "";
function httpGetRaw(url, referer, timeoutMs) {
  const headers = { "User-Agent": UA, Accept: "*/*", "Accept-Encoding": "identity" };
  if (referer) headers.Referer = referer;
  const res = host.fetch({
    method: "GET", url, headers, followRedirects: true,
    timeoutMs: timeoutMs || 8000,
  });
  const body = res && res.body != null ? String(res.body) : "";
  const status = res && typeof res.status === "number" ? res.status : 0;
  const gzip = body.length > 2 && body.charCodeAt(0) === 0x1f && body.charCodeAt(1) === 0x8b;
  return { body, status, blocked: !!(res && res.blocked), gzip };
}
function httpGet(url, referer, timeoutMs) {
  const r = httpGetRaw(url, referer, timeoutMs);
  if (r.blocked) throw new Error("请求被拦截（域名未声明？）");
  if (r.status && (r.status < 200 || r.status >= 300)) throw new Error("HTTP " + r.status);
  return r.body;
}

// 跳转页抓新域名
function discoverHosts() {
  const found = [];
  for (const jp of JUMP_PAGES) {
    try {
      let html = httpGet(jp, null, 6000);
      try { html = decodeURIComponent(html); } catch (e) { /* 原样 */ }
      const re = /url2\.push\(\s*["']([a-zA-Z0-9.-]+)["']\s*\)/g;
      let m;
      while ((m = re.exec(html)) !== null) {
        const d = m[1].toLowerCase().replace(/^www\./, "");
        const h = "https://www." + d;
        if (found.indexOf(h) < 0) found.push(h);
      }
      if (found.length) break;
    } catch (e) { /* 试下一个跳转页 */ }
  }
  return found;
}

function fetchVariants(hostBase, path) {
  return [
    { tag: "std", url: hostBase + path },
    { tag: "bust", url: hostBase + path + (path.indexOf("?") > -1 ? "&" : "?") + "_=" + Date.now() },
  ];
}

// 逐线路取页；全失败去跳转页抓新域名再试一轮。
function fetchPage(path, validate) {
  const st = loadState();
  const diag = [];
  const triedHosts = {};
  const attempt = (hosts) => {
    for (const h of hosts) {
      if (triedHosts[h]) continue;
      triedHosts[h] = 1;
      for (const v of fetchVariants(h, path)) {
        try {
          const r = httpGetRaw(v.url, h + "/", 8000);
          const ok = !r.blocked && r.status >= 200 && r.status < 300 &&
            r.body.length > 500 && !r.gzip && (!validate || validate(r.body));
          diag.push(v.tag + ":" + (r.blocked ? "blocked" : r.status) +
            "/" + r.body.length + (r.gzip ? "/gzip" : ""));
          if (!ok && r.body.indexOf("url2") > -1) {
            let decoded = r.body;
            try { decoded = decodeURIComponent(r.body); } catch (e) { /* 原样 */ }
            const jm = /url2\.push\(\s*["']([a-zA-Z0-9.-]+)["']\s*\)/.exec(decoded);
            if (jm) {
              const nh = "https://www." + jm[1].toLowerCase().replace(/^www\./, "");
              if (!triedHosts[nh] && hosts.indexOf(nh) < 0) hosts.push(nh);
              diag.push("jump->" + nh);
              break;
            }
          }
          if (ok) {
            if (st.hosts[0] !== h) {
              st.hosts = [h].concat(st.hosts.filter((x) => x !== h));
              saveState();
            }
            lastFetchDiag = diag.join(" ");
            return { host: h, html: r.body };
          }
        } catch (e) {
          diag.push(v.tag + ":err-" + String(e && e.name || "Error"));
        }
      }
    }
    return null;
  };
  let got = attempt(st.hosts);
  if (!got) {
    const fresh = discoverHosts();
    if (fresh.length) {
      st.hosts = fresh.concat(st.hosts.filter((x) => fresh.indexOf(x) < 0));
      saveState();
      got = attempt(fresh);
    }
  }
  lastFetchDiag = diag.join(" ");
  if (!got) throw new Error(SOURCE_NAME + "站点打不开 [" + lastFetchDiag + "]");
  return got;
}

// config.js：凯撒移位 3 解密取 tupath/m3u8path/downpath，缓存 6 小时
function loadCfg(baseHost) {
  const st = loadState();
  if (st.cfg && Date.now() - st.cfgAt < 6 * 3600 * 1000) return st.cfg;
  try {
    const js = httpGet(baseHost + "/js/config.js", baseHost + "/", 6000);
    const m = /caesarDecrypt\('([^']+)'/.exec(js);
    if (m) {
      let dec = "";
      for (let i = 0; i < m[1].length; i++) {
        dec += String.fromCharCode((m[1].charCodeAt(i) - 3 + 256) % 256);
      }
      const pick = (name) => {
        const mm = new RegExp('var ' + name + '="([^"]*)"').exec(dec);
        return mm && mm[1] ? mm[1] : "";
      };
      const cfg = {
        tupath: pick("tupath") || DEFAULT_CFG.tupath,
        picpath: pick("picpath") || DEFAULT_CFG.picpath,
        m3u8path1: pick("m3u8path1") || DEFAULT_CFG.m3u8path1,
        m3u8path2: pick("m3u8path2") || DEFAULT_CFG.m3u8path2,
        downpath: pick("downpath") || DEFAULT_CFG.downpath,
      };
      st.cfg = cfg;
      st.cfgAt = Date.now();
      saveState();
      return cfg;
    }
  } catch (e) { /* 用缓存/默认 */ }
  return st.cfg || DEFAULT_CFG;
}

// ---------- 页面解码（看看AV海阔 v4 逐字扫描） ----------
function trim(s) { return String(s == null ? "" : s).replace(/^\s+|\s+$/g, ""); }
function decodeEnt(s) {
  return String(s == null ? "" : s)
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ");
}
function clean(s) {
  return trim(decodeEnt(String(s == null ? "" : s).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " "));
}
function tryDecode(s) {
  try { return decodeURIComponent(String(s).replace(/\+/g, " ")); }
  catch (e) { try { return unescape(String(s)); } catch (e2) { return String(s); } }
}
function skipWs(html, j) { while (j < html.length && /\s/.test(html.charAt(j))) j++; return j; }
function readStr(html, j) {
  const q = html.charAt(j);
  if (q !== '"' && q !== "'" && q !== "`") return null;
  j++;
  let buf = "";
  while (j < html.length) {
    const c = html.charAt(j);
    if (c === "\\") { buf += html.charAt(j + 1); j += 2; continue; }
    if (c === q) return { text: buf, end: j + 1 };
    buf += c; j++;
  }
  return null;
}
function decodeCalls(html, fn) {
  let out = "", i = 0;
  while (true) {
    const idx = html.indexOf(fn, i);
    if (idx < 0) { out += html.slice(i); break; }
    let j = skipWs(html, idx + fn.length);
    if (html.charAt(j) !== "(") { out += html.slice(i, idx + fn.length); i = idx + fn.length; continue; }
    j = skipWs(html, j + 1);
    const part = readStr(html, j);
    if (!part) { out += html.slice(i, j); i = j; continue; }
    let buf = part.text; j = part.end; let ok = true;
    while (true) {
      const k = skipWs(html, j);
      if (html.charAt(k) === "+") {
        const p2 = readStr(html, skipWs(html, k + 1));
        if (p2) { buf += p2.text; j = p2.end; continue; }
      }
      j = k; break;
    }
    // 本站写法 decodeURIComponent("...".replace(/\+/g,'%20'))：跳过 .replace(...)
    if (html.slice(j, j + 9) === ".replace(") {
      let depth = 0;
      while (j < html.length) {
        const c = html.charAt(j);
        if (c === '"' || c === "'") {
          const str = readStr(html, j);
          if (str) { j = str.end; continue; }
        }
        if (c === "(") depth++;
        if (c === ")") { depth--; if (depth === 0) { j++; break; } }
        j++;
      }
    }
    if (html.charAt(j) === ")") j++; else ok = false;
    out += html.slice(i, idx) + (ok ? tryDecode(buf) : html.slice(idx, j));
    i = j;
  }
  return out;
}
function decodePage(html) {
  html = String(html || "").replace(/&quot;|&#34;/g, '"').replace(/&apos;|&#39;/g, "'");
  html = decodeCalls(html, "decodeURIComponent");
  html = decodeCalls(html, "decodeURI");
  html = decodeCalls(html, "unescape");
  html = html.replace(/''\+/g, "").replace(/\+''/g, "").replace(/'\+/g, "").replace(/\+'/g, "");
  html = html.replace(/document\.write(?:ln)?\(\s*'([^']*)'\s*\);?/g, "$1");
  html = html.replace(/document\.write(?:ln)?\(\s*"([^"]*)"\s*\);?/g, "$1");
  html = html.replace(/document\.write(?:ln)?\(([^)]*)\)/g, "$1");
  return html;
}
function attrVal(attrs, name) {
  const m = new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i").exec(attrs || "");
  return m ? decodeEnt(m[1] != null ? m[1] : (m[2] != null ? m[2] : m[3])) : "";
}
function lastMatch(chunk, re) {
  let m, last = "";
  while ((m = re.exec(chunk)) !== null) last = m[1];
  return last;
}

// 列表解析：只留本站 /htm/play{cat}/{vid}.htm 条目（去广告）
function parseList(html, cfg) {
  const coverMap = {};
  const cm = /fetchMultipleCover\(\[([\s\S]*?)\]\s*[,)]/.exec(html);
  if (cm) {
    const re = /'smallpic\d+-(\d+)\|([^']+)'/g;
    let m;
    while ((m = re.exec(cm[1])) !== null) coverMap[m[1]] = m[2];
  }
  html = decodePage(html);
  const titles = [];
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const href = attrVal(m[1], "href");
    const pm = /\/htm\/play(\d+)\/(\d+)\.htm/i.exec(href);
    if (!pm) continue;
    const title = (clean(m[2]) || clean(attrVal(m[1], "title"))).replace(/^['"+]+|['"+]+$/g, "");
    if (!title || title.length < 2) continue;
    if (/^(普通|极速|下载该片|播放|点击播放)$/.test(title)) continue;
    if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(title)) continue;
    titles.push({ cat: pm[1], vid: pm[2], title, index: m.index, end: re.lastIndex });
  }
  const items = [];
  const seen = {};
  for (let k = 0; k < titles.length; k++) {
    const it = titles[k];
    if (seen[it.vid]) continue;
    seen[it.vid] = 1;
    const chunkStart = Math.max(k > 0 ? titles[k - 1].end : 0, it.index - 3000);
    const chunk = html.slice(chunkStart, it.index);
    const after = html.slice(it.end, k + 1 < titles.length ? titles[k + 1].index : it.end + 800);
    const dur = lastMatch(chunk, /(\d{1,2}:\d{2}:\d{2})/g);
    const dateM = /(\d{4})年(\d{1,2})月(\d{1,2})日/.exec(after.slice(0, 800));
    const date = dateM
      ? dateM[1] + "-" + (dateM[2].length < 2 ? "0" : "") + dateM[2] + "-" + (dateM[3].length < 2 ? "0" : "") + dateM[3]
      : "";
    const covername = coverMap[it.vid] || "";
    const coverBase = cfg.picpath || cfg.tupath;
    const cover = covername ? coverBase + "cover/" + covername + ".jpg" : "";
    items.push({
      cat: it.cat, vid: it.vid, title: it.title, dur, date, cover,
    });
  }
  items.coverMapCount = Object.keys(coverMap).length;
  return items;
}

function itemToDrama(it, categoryName) {
  const sourceId = it.cat + "/" + it.vid;
  const remark = it.dur ? (it.date ? it.dur + " · " + it.date : it.dur) : it.date;
  const drama = {
    id: host.dramaId(sourceId),
    source: host.source,
    sourceId,
    title: truncate(it.title, 512),
    name: truncate(it.title, 512),
    desc: "",
    intro: "",
    cover: it.cover || "",
    coverUrl: it.cover || "",
    channelName: SOURCE_NAME,
    categoryName: categoryName || "",
    remark,
    totalEpisode: 1,
  };
  try {
    host.cacheSet("card:" + sourceId, JSON.stringify({
      title: drama.title, cover: it.cover || "", date: it.date || "",
    }), 30 * 60 * 1000);
  } catch (e) { /* 忽略 */ }
  if (it.cover) {
    const st = loadState();
    st.cards[sourceId] = { title: drama.title, cover: it.cover, date: it.date || "" };
    const keys = Object.keys(st.cards);
    if (keys.length > 120) delete st.cards[keys[0]];
    saveState();
  }
  return drama;
}

function listItems(path) {
  const page = fetchPage(path, (h) => h.indexOf("/htm/play") > -1);
  const cfg = loadCfg(page.host);
  return { items: parseList(page.html, cfg), host: page.host, cfg };
}

// ---------- 模块导出 ----------
function validCategory(category) {
  if (category == null || category === "") return true;
  let key = category;
  if (key && typeof key === "object") key = key.id || key.name || "";
  key = String(key).trim();
  if (!key || key === "全部" || key.toLowerCase() === "all") return true;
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
      got = listItems("/htms/list" + cat.num + "/" + p + ".htm");
    } catch (e) {
      throw e;
    }
    const dramas = got.items.map((it) => itemToDrama(it, cat.name));
    if (dramas.length && !dramas[0].cover) {
      dramas[0].remark = (dramas[0].remark ? dramas[0].remark + " · " : "") +
        "[诊断 coverMap=" + (got.items.coverMapCount || 0) + " 首条封面无]";
    }
    return {
      items: dramas,
      hasMore: got.items.length >= 20,
    };
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    const p = Math.max(1, Number(page) || 1);
    const got = listItems(
      "/list.jsp?tagid=&tj=&page=" + p + "&s=" + encodeURIComponent(kw)
    );
    return {
      items: got.items.map((it) => itemToDrama(it, "")),
      hasMore: got.items.length >= 20,
    };
  },

  detail(sourceId) {
    const sid = String(sourceId || "").trim();
    const m = /^(\d+)\/(\d+)$/.exec(sid);
    if (!m) throw new Error(SOURCE_NAME + "影片 ID 无效");
    const path = "/htm/play" + m[1] + "/" + m[2] + ".htm";
    const page = fetchPage(path, (h) => h.indexOf("setm3u8") > -1 || h.indexOf("/htm/play") > -1);
    const cfg = loadCfg(page.host);
    const raw = page.html;
    const html = decodePage(raw);

    const titleM = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
    let title = titleM ? clean(titleM[1]).replace(/^['"+]+|['"+]+$/g, "") : "";
    let cover = "";
    let date = "";
    try {
      const cached = host.cacheGet("card:" + sid);
      if (cached) {
        const card = JSON.parse(cached);
        if (!title) title = card.title || "";
        cover = card.cover || "";
        date = card.date || "";
      }
    } catch (e) { /* 忽略 */ }
    if (!cover) {
      const saved = loadState().cards[sid];
      if (saved) {
        if (!title) title = saved.title || "";
        cover = saved.cover || "";
        if (!date) date = saved.date || "";
      }
    }
    if (!cover) {
      // 详情页相关视频的封面表里可能有本片；没有就留空，列表封面已缓存
      const rel = parseList(raw, cfg);
      const self = rel.filter((it) => it.vid === m[2])[0];
      if (self) { cover = self.cover; if (!date) date = self.date; }
    }

    // setm3u8(av1路径, h264-2000k路径, h264-3000k路径)
    const sm = /setm3u8\(\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*\)/.exec(raw);
    const h264 = sm ? (sm[2] || sm[3] || "") : "";
    const showM = /showline\(\s*"([^"]+\.mp4)"\s*\)/.exec(raw);
    const mp4Path = showM ? showM[1] : "";
    // 播放文件路径日期最接近更新日期，优先于列表/相关视频日期
    const dm = /\/(20\d\d)\/(\d\d)\/(\d\d)\//.exec(h264 || mp4Path);
    if (dm) date = dm[1] + "-" + dm[2] + "-" + dm[3];
    if (cover) cover = cover.replace("/cover_64_2/", "/cover/").replace(/\.txt$/i, ".jpg");
    const desc = date ? "更新：" + date : "";

    const chapters = [];
    if (h264) {
      chapters.push({
        id: host.chapterId(sid, "0"),
        source: host.source,
        title: "正片",
        currentEpisode: 1,
        videoUrl: cfg.m3u8path1 + h264 + "index.m3u8",
        pageUrl: page.host + path,
        referer: page.host + "/",
      });
      if (cfg.m3u8path2 && cfg.m3u8path2 !== cfg.m3u8path1) {
        chapters.push({
          id: host.chapterId(sid, "1"),
          source: host.source,
          title: "极速线路",
          currentEpisode: 2,
          videoUrl: cfg.m3u8path2 + h264 + "index.m3u8",
          pageUrl: page.host + path,
          referer: page.host + "/",
        });
      }
    }
    if (mp4Path) {
      chapters.push({
        id: host.chapterId(sid, String(chapters.length)),
        source: host.source,
        title: chapters.length ? "MP4线路" : "正片",
        currentEpisode: chapters.length + 1,
        videoUrl: cfg.downpath + mp4Path,
        pageUrl: page.host + path,
        referer: page.host + "/",
      });
    }
    if (!chapters.length) throw new Error(SOURCE_NAME + "未找到播放地址，请刷新重试");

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
    const url = String(chapter.videoUrl || "");
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "播放地址无效，请刷新详情");
    const isHls = /\.m3u8(?:$|[?#&])/i.test(url);
    return {
      url,
      type: isHls ? "hls" : undefined,
      referer: loadState().hosts[0] + "/",
      headers: { "User-Agent": UA },
      parser: false,
    };
  },

};
