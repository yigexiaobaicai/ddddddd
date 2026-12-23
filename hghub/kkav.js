// 看看AV — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 kkav.js（单文件直导入）；
// 或与 manifest.json 放同一专用目录，用「选择列表所在目录」授权后点 manifest.json。
// 本插件 mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果看看AV v1.0.6（真机分类/封面/播放全通）转写。当前域名
// www.34mcgp.com（2026-12-23 实测，旧 49rgae.com 已变跳转页）；
// 海外永久域名 www.kkav.com 及 bbyy33.com、25uwds.com 是跳转页，
// 内含 url2.push("当前域名")（现为 eval(decodeURIComponent(...)) 编码
// 形式，插件先解 %XX 再匹配），线路全挂时去跳转页抓新域名自动换线，
// 成功线路落盘。结构：/htms/list{cat}/{page}.htm 列表、
// /htm/play{cat}/{id}.htm 详情、/list.jsp?s= 搜索。标题
// decodeURIComponent 编码藏 document.write 里，逐字扫描解码。
// 分类页服务端强制 gzip 时加时间戳绕缓存取明文。封面 jpg 直链
// （picpath 专用域名，config.js 凯撒移位 3 解密现抓现解、落盘缓存
// 6 小时，失败用内置默认值）ImageRef 带 UA/Referer。播放 setm3u8
// h264 路径双 m3u8 线路 + downpath mp4 兜底，用 servers 表达。
// 分类保留 15 个，排除少女萝莉/偷拍盗摄/醉酒迷奸/综合强片/家庭乱伦/
// 酒店探花/直播裸聊/AI换脸，图文小说未纳入；敏感标题词列表/搜索
// 过滤、详情拒绝兜底。更新日期取播放文件路径日期→publishedAt。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const DEFAULT_HOSTS = ["https://www.34mcgp.com", "https://www.49rgae.com"];
const JUMP_PAGES = [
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
const TITLE_BLOCK = /偷拍|偷窥|学生|校园|萝莉|乱伦|迷奸|强奸|下药|未成年|少女|探花|盗摄|醉酒|裸聊|换脸|隐摄/;
const CATEGORIES = [
  ["1", "国产自拍"], ["84", "日本无码"], ["26", "无码素人"],
  ["22", "无码破解"], ["25", "日韩中字"], ["19", "欧美劲爆"],
  ["5", "熟女少妇"], ["38", "吃瓜黑料"], ["76", "巨乳诱惑"],
  ["36", "户外野战"], ["73", "群P换妻"], ["57", "网黄博主"],
  ["56", "黑人媚黑"], ["28", "经典三级"], ["20", "3D动漫"],
].map(([num, name]) => ({ id: "c" + num, num, label: name }));
const CAT_BY_ID = {};
for (const c of CATEGORIES) CAT_BY_ID[c.id] = c;

export const meta = {
  id: "kkav",
  name: "看看AV",
  version: "1.0.0",
  protocol: 1,
  description: "看看AV · 15 分类 · 搜索 · 跳转页自动换线 · 双线路+MP4兜底",
  kind: "source",
  mature: true,
  linkDomains: ["www.34mcgp.com", "www.49rgae.com", "www.kkav.com", "bbyy33.com", "www.25uwds.com"],
  defaultHeaders: { "User-Agent": UA, Referer: "https://www.34mcgp.com/" },
  timeouts: { read: 25, playback: 30 },
};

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


function parseDateMs(s) {
  const m = /(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ""));
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) - 8 * 3600000 : undefined;
}
function parseDuration(s) {
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/.exec(String(s || ""));
  return m ? (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) : undefined;
}

export default function (hg) {
  let stateCache = null;
  async function loadState() {
    if (stateCache) return stateCache;
    let s = {};
    try { s = (await hg.storage.get("state")) || {}; } catch (e) { /* 用默认 */ }
    stateCache = {
      hosts: Array.isArray(s.hosts) && s.hosts.length ? s.hosts : DEFAULT_HOSTS.slice(),
      cfg: s.cfg && s.cfg.tupath ? s.cfg : null,
      cfgAt: s.cfgAt || 0,
      cards: s.cards && typeof s.cards === "object" ? s.cards : {},
    };
    // 旧落盘线路若是已变跳转页的域名，当前域名排最前
    if (stateCache.hosts.indexOf(DEFAULT_HOSTS[0]) < 0) {
      stateCache.hosts = [DEFAULT_HOSTS[0]].concat(stateCache.hosts);
    }
    return stateCache;
  }
  async function saveState() {
    try { await hg.storage.set("state", stateCache); } catch (e) { /* 忽略 */ }
  }

  async function httpGetRaw(url, referer, ctx, timeoutMs) {
    const headers = { "User-Agent": UA, Accept: "*/*", "Accept-Encoding": "identity" };
    if (referer) headers.Referer = referer;
    const res = await hg.http.fetch({
      url, method: "GET", headers,
      responseType: "text",
      timeoutMs: timeoutMs || 8000,
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
    const body = String(res.data || "");
    const gzip = body.length > 2 && body.charCodeAt(0) === 0x1f && body.charCodeAt(1) === 0x8b;
    return { body, status: res.status, ok: res.ok, gzip };
  }
  async function httpGet(url, referer, ctx, timeoutMs) {
    const r = await httpGetRaw(url, referer, ctx, timeoutMs);
    if (!r.ok) throw new hg.PluginError("UPSTREAM_ERROR", "看看AV HTTP " + r.status);
    return r.body;
  }

  // 跳转页抓新域名：现为 eval(decodeURIComponent('url2%2Epush%28%22域名%22%29'))
  async function discoverHosts(ctx) {
    const found = [];
    for (const jp of JUMP_PAGES) {
      try {
        let html = await httpGet(jp, null, ctx, 6000);
        try { html = decodeURIComponent(html.replace(/%(?![0-9a-fA-F]{2})/g, "%25")); } catch (e) { /* 用原文 */ }
        const re = /url2\.push\(\s*"([a-zA-Z0-9.-]+)"\s*\)/g;
        let m;
        while ((m = re.exec(html))) {
          const d = m[1].toLowerCase().replace(/^www\./, "");
          if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)) continue;
          const h = "https://www." + d;
          if (found.indexOf(h) < 0) found.push(h);
        }
        if (found.length) break;
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }
    return found;
  }

  // 逐线路取页：标准头 → 时间戳绕缓存（分类页强制 gzip 的解法）；
  // 全失败去跳转页抓新域名再试一轮。总预算内收紧。
  async function fetchPage(path, validate, ctx) {
    const st = await loadState();
    const startedAt = Date.now();
    const budget = ctx && typeof ctx.deadline === "number"
      ? Math.max(6000, ctx.deadline - Date.now() - 1000) : 22000;
    const tried = {};
    async function attempt(hosts) {
      for (const h of hosts) {
        if (tried[h]) continue;
        tried[h] = 1;
        const variants = [
          h + path,
          h + path + (path.indexOf("?") > -1 ? "&" : "?") + "_=" + Date.now(),
        ];
        for (const url of variants) {
          if (Date.now() - startedAt > budget) return null;
          try {
            const r = await httpGetRaw(url, h + "/", ctx, 8000);
            const ok = r.ok && r.body.length > 500 && !r.gzip &&
              (!validate || validate(r.body));
            if (ok) {
              if (st.hosts[0] !== h) {
                st.hosts = [h].concat(st.hosts.filter((x) => x !== h));
                await saveState();
              }
              return { host: h, html: r.body };
            }
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
          }
        }
      }
      return null;
    }
    let got = await attempt(st.hosts);
    if (!got && Date.now() - startedAt < budget) {
      const fresh = await discoverHosts(ctx);
      if (fresh.length) {
        st.hosts = fresh.concat(st.hosts.filter((x) => fresh.indexOf(x) < 0));
        await saveState();
        got = await attempt(fresh);
      }
    }
    if (!got) throw new hg.PluginError("NETWORK", "看看AV站点打不开，请稍后重试");
    return got;
  }

  // config.js：凯撒移位 3 解密取 tupath/m3u8path/downpath，缓存 6 小时
  async function loadCfg(baseHost, ctx) {
    const st = await loadState();
    if (st.cfg && Date.now() - st.cfgAt < 6 * 3600 * 1000) return st.cfg;
    for (const url of [baseHost + "/js/config.js", baseHost + "/js/config.js?_=" + Date.now()]) {
      try {
        const js = await httpGet(url, baseHost + "/", ctx, 6000);
        const m = /caesarDecrypt\('([^']+)'/.exec(js);
        if (!m) continue;
        let dec = "";
        for (let i = 0; i < m[1].length; i++) {
          dec += String.fromCharCode((m[1].charCodeAt(i) - 3 + 256) % 256);
        }
        const pick = (name) => {
          const mm = new RegExp("var " + name + '="([^"]*)"').exec(dec);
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
        await saveState();
        return cfg;
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }
    return st.cfg || DEFAULT_CFG;
  }

  function coverRef(cover, hostBase) {
    return cover
      ? { url: cover, headers: { "User-Agent": UA, Referer: (hostBase || DEFAULT_HOSTS[0]) + "/" } }
      : undefined;
  }
  async function toItem(it, categoryName, hostBase) {
    const sourceId = it.cat + "/" + it.vid;
    const publishedAt = parseDateMs(it.date);
    const item = {
      id: sourceId,
      title: it.title.slice(0, 200),
      type: "movie",
      cover: coverRef(it.cover, hostBase),
      backdrop: coverRef(it.cover, hostBase),
      tags: [categoryName || ""].filter(Boolean),
      durationSec: parseDuration(it.dur),
      publishedAt,
      updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      episodeCount: 1,
      entryEpisodeId: "main",
    };
    if (it.cover) {
      const st = await loadState();
      st.cards[sourceId] = { title: item.title, cover: it.cover, date: it.date || "" };
      const keys = Object.keys(st.cards);
      while (keys.length > 300) delete st.cards[keys.shift()];
      await saveState();
    }
    return item;
  }
  async function listItems(path, categoryName, ctx) {
    const page = await fetchPage(path, (h) => h.indexOf("/htm/play") > -1, ctx);
    const cfg = await loadCfg(page.host, ctx);
    const raw = parseList(page.html, cfg).filter((it) => !TITLE_BLOCK.test(it.title));
    const items = [];
    for (const it of raw) items.push(await toItem(it, categoryName, page.host));
    return { items, next: raw.length >= 20 ? "next" : null, rawCount: raw.length };
  }
  const pageOf = (c) => { const p = parseInt(c, 10); return isFinite(p) && p > 0 ? p : 1; };

  const detailCache = new Map();
  async function fetchDetail(sid, ctx) {
    const hit = detailCache.get(sid);
    if (hit && Date.now() - hit.t < 300000) return hit.v;
    const m = /^(\d+)\/(\d+)$/.exec(sid);
    const path = "/htm/play" + m[1] + "/" + m[2] + ".htm";
    const page = await fetchPage(path,
      (h) => h.indexOf("setm3u8") > -1 || h.indexOf("/htm/play") > -1, ctx);
    const cfg = await loadCfg(page.host, ctx);
    const raw = page.html;
    const html = decodePage(raw);
    const titleM = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
    let title = titleM ? clean(titleM[1]).replace(/^['"+]+|['"+]+$/g, "") : "";
    let cover = "";
    let date = "";
    const st = await loadState();
    const saved = st.cards[sid];
    if (saved) {
      if (!title) title = saved.title || "";
      cover = saved.cover || "";
      date = saved.date || "";
    }
    if (!cover) {
      const rel = parseList(raw, cfg);
      const self = rel.filter((it) => it.vid === m[2])[0];
      if (self) { cover = self.cover; if (!date) date = self.date; }
    }
    const sm = /setm3u8\(\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*\)/.exec(raw);
    const h264 = sm ? (sm[2] || sm[3] || "") : "";
    const showM = /showline\(\s*"([^"]+\.mp4)"\s*\)/.exec(raw);
    const mp4Path = showM ? showM[1] : "";
    const dm = /\/(20\d\d)\/(\d\d)\/(\d\d)\//.exec(h264 || mp4Path);
    if (dm) date = dm[1] + "-" + dm[2] + "-" + dm[3];
    if (cover) cover = cover.replace("/cover_64_2/", "/cover/").replace(/\.txt$/i, ".jpg");
    if (TITLE_BLOCK.test(title)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    }
    const servers = [];
    if (h264) {
      servers.push({ id: "line1", label: "正片", url: cfg.m3u8path1 + h264 + "index.m3u8", format: "hls" });
      if (cfg.m3u8path2 && cfg.m3u8path2 !== cfg.m3u8path1) {
        servers.push({ id: "line2", label: "极速线路", url: cfg.m3u8path2 + h264 + "index.m3u8", format: "hls" });
      }
    }
    if (mp4Path) {
      servers.push({ id: "mp4", label: servers.length ? "MP4线路" : "正片", url: cfg.downpath + mp4Path, format: "progressive" });
    }
    if (!servers.length) throw new hg.PluginError("CONTENT_LOCKED", "看看AV未找到播放地址，请刷新重试");
    const out = { title, cover, date, servers, host: page.host, path };
    detailCache.set(sid, { t: Date.now(), v: out });
    return out;
  }

  return {
    home: {
      async getSections(params, ctx) {
        const first = await listItems("/htms/list1/1.htm", "国产自拍", ctx);
        const sections = [{
          id: "c1", title: "国产自拍", layout: "row",
          imageAspect: "landscape", items: first.items.slice(0, 20), more: true,
        }];
        try {
          const second = await listItems("/htms/list84/1.htm", "日本无码", ctx);
          if (second.items.length) {
            sections.push({
              id: "c84", title: "日本无码", layout: "row",
              imageAspect: "landscape", items: second.items.slice(0, 20), more: true,
            });
          }
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        const cat = CAT_BY_ID[String(params.sectionId || "")] || CATEGORIES[0];
        const page = pageOf(params.cursor);
        const got = await listItems("/htms/list" + cat.num + "/" + page + ".htm", cat.label, ctx);
        return { items: got.items, next: got.rawCount >= 20 ? String(page + 1) : null };
      },
    },
    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        const cat = CAT_BY_ID[String(params.categoryId || "")];
        if (!cat) throw new hg.PluginError("INVALID_ARGUMENT", "看看AV没有这个分类");
        const page = pageOf(params.cursor);
        const got = await listItems("/htms/list" + cat.num + "/" + page + ".htm", cat.label, ctx);
        return { items: got.items, next: got.rawCount >= 20 ? String(page + 1) : null };
      },
    },
    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw || TITLE_BLOCK.test(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        const got = await listItems(
          "/list.jsp?tagid=&tj=&page=" + page + "&s=" + encodeURIComponent(kw), "", ctx);
        return { items: got.items, next: got.rawCount >= 20 ? String(page + 1) : null };
      },
    },
    media: {
      async getDetail(params, ctx) {
        const sid = String(params.id || "").trim();
        if (!/^\d+\/\d+$/.test(sid)) throw new hg.PluginError("INVALID_ARGUMENT", "看看AV影片 ID 无效");
        const d = await fetchDetail(sid, ctx);
        const publishedAt = parseDateMs(d.date);
        return {
          id: sid,
          title: (d.title || sid).slice(0, 200),
          type: "movie",
          cover: coverRef(d.cover, d.host),
          backdrop: coverRef(d.cover, d.host),
          description: d.date ? "更新：" + d.date : undefined,
          publishedAt,
          updatedAt: publishedAt,
          year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
          episodeCount: 1,
          playlists: [{
            id: "main",
            label: "正片",
            kind: "main",
            episodes: [{
              id: "main",
              index: 1,
              label: "正片",
              title: (d.title || sid).slice(0, 200),
              airDate: publishedAt,
              thumbnail: coverRef(d.cover, d.host),
            }],
          }],
        };
      },
      async resolvePlayback(params, ctx) {
        const sid = String(params.mediaId || "").trim();
        if (!/^\d+\/\d+$/.test(sid)) throw new hg.PluginError("INVALID_ARGUMENT", "看看AV播放参数无效");
        const d = await fetchDetail(sid, ctx);
        let chosen = d.servers[0];
        if (params.serverId) {
          const hit = d.servers.filter((s) => s.id === params.serverId)[0];
          if (hit) chosen = hit;
        }
        return {
          streams: [{
            url: chosen.url,
            kind: "media",
            format: chosen.format,
            label: chosen.label,
            serverId: chosen.id,
            headers: { "User-Agent": UA, Referer: d.host + "/" },
          }],
          servers: d.servers.map((s) => ({ id: s.id, label: s.label })),
        };
      },
      async matchUrl(params) {
        const url = String(params.url || "");
        const m = /\/htm\/play(\d+)\/(\d+)\.htm/i.exec(url);
        return m ? { mediaId: m[1] + "/" + m[2], episodeId: "main" } : null;
      },
    },
    endpoints: {
      async list(params, ctx) {
        const st = await loadState();
        let hosts = st.hosts.slice();
        if (params && params.refresh) {
          try {
            const fresh = await discoverHosts(ctx);
            if (fresh.length) {
              hosts = fresh.concat(hosts.filter((x) => fresh.indexOf(x) < 0));
              st.hosts = hosts;
              await saveState();
            }
          } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        }
        return hosts.map((url) => ({
          id: url.replace("https://", ""),
          label: url.replace("https://", ""),
          url,
        }));
      },
    },
  };
}
