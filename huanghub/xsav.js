// XSAV — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 xsav.js；看不到先查设置→内容范围选「完整」（mature）。
// 由小果 XSAV v1.0.5 转写：MacCMS 网页站 HTML 解析，线路 xs.xsav6/7/4.cfd，
// 全挂去发布页 xs.xsav.my 抓最新地址；最新+6 资源分类，敏感标题列表/搜索
// 阶段过滤、详情拒绝；播放现取播放页 player_aaaa m3u8，详情带更新日期。
// 封面各资源图床直链 ImageRef（保留 http 原地址，allowInsecureHttp）；
// 小果真机图床直连曾连接失败（红楼组除外），HGhub 是否出图以真机为准，播放不受影响。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

export const meta = {
  "id": "xsav",
  "name": "XSAV",
  "version": "1.0.0",
  "protocol": 1,
  "description": "XSAV · 最新+6 资源分类 · 搜索 · 发布页自动换线 · 封面直链 · m3u8 播放 · 详情更新日期",
  "kind": "source",
  "mature": true,
  "linkDomains": [
    "xs.xsav6.cfd",
    "xs.xsav7.cfd",
    "xs.xsav4.cfd",
    "xs.xsav.my"
  ],
  "defaultHeaders": {
    "User-Agent": "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
    "Referer": "https://xs.xsav6.cfd/"
  },
  "timeouts": {
    "read": 25,
    "playback": 30
  },
  "allowInsecureHttp": true
};

const SITE_NAME = "XSAV";

const DEFAULT_REFERER = "https://xs.xsav6.cfd";

const COVER_HTTP_OK = true;

const DEFAULT_HOSTS = ["https://xs.xsav6.cfd", "https://xs.xsav7.cfd", "https://xs.xsav4.cfd"];
const PUBLISH = ["https://xs.xsav.my", "https://my.xsav.my"];
const TITLE_BLOCK = /偷拍|探花|学生|校园|萝莉|乱伦|迷奸|强奸|下药|破处|未成年|私拍|泄密|处女|少女|幼女|初中|高中|小学|母子|父女|兄妹|姐弟|师生/;

const CATEGORIES = [
  {"id": "latest", "num": "latest", "label": "最新"}, {"id": "c1", "num": "1", "label": "Ai短剧"}, {"id": "c2", "num": "2", "label": "精品98"},
  {"id": "c3", "num": "3", "label": "杏吧资源"}, {"id": "c4", "num": "4", "label": "星夜资源"}, {"id": "c85", "num": "85", "label": "森林资源"},
  {"id": "c136", "num": "136", "label": "红楼资源"},
];

const HOME_SECTIONS = [{"id": "latest", "label": "最新"}, {"id": "c136", "label": "红楼资源"}];

function clean(s) {
  let out = String(s == null ? "" : s).replace(/<[^>]+>/g, " ");
  for (let i = 0; i < 2; i++) {
    const before = out;
    out = out
      .replace(/&#x([0-9a-fA-F]+);/g, (m, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch (e) { return m; } })
      .replace(/&#(\d+);/g, (m, n) => { try { return String.fromCodePoint(parseInt(n, 10)); } catch (e) { return m; } })
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ");
    if (out === before) break;
  }
  return out.replace(/\s+/g, " ").trim();
}
function trunc(s, n) {
  const t = String(s == null ? "" : s).trim();
  const c = Array.from(t);
  return c.length <= n ? t : c.slice(0, n).join("");
}
// 日期 -> Unix 毫秒；无时区的时间按北京时间（站点时间）解释
function parseTime(v) {
  if (v == null || v === "") return undefined;
  if (typeof v === "number" && v > 0) return v > 1e12 ? Math.floor(v) : Math.floor(v * 1000);
  const s = String(v).trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  if (m) {
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - 8 * 3600 * 1000;
    return t > 0 ? t : undefined;
  }
  const t = Date.parse(s);
  return isFinite(t) && t > 0 ? t : undefined;
}
function dateText(ms) {
  if (!ms) return "";
  return new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10);
}
function durationSecOf(v) {
  if (v == null || v === "") return undefined;
  if (typeof v === "number" && v > 0) return Math.floor(v);
  const s = String(v).trim();
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/.exec(s);
  if (m) return (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) || undefined;
  const n = parseInt(s, 10);
  return isFinite(n) && n > 0 ? n : undefined;
}
function pageOf(cursor) {
  const p = parseInt(cursor, 10);
  return isFinite(p) && p > 0 ? p : 1;
}
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function b64Bytes(s) {
  const out = [];
  let buf = 0, bits = 0;
  const str = String(s || "");
  for (let i = 0; i < str.length; i++) {
    const c = str.charAt(i);
    if (c === "=") break;
    const v = B64.indexOf(c);
    if (v < 0) continue;
    buf = (buf << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 0xff); }
  }
  return out;
}
function utf8Decode(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i];
    if (b < 0x80) { out += String.fromCharCode(b); i++; }
    else if (b >= 0xc0 && b < 0xe0 && i + 1 < bytes.length) {
      out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f)); i += 2;
    } else if (b >= 0xe0 && b < 0xf0 && i + 2 < bytes.length) {
      out += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f)); i += 3;
    } else if (b >= 0xf0 && i + 3 < bytes.length) {
      const cp = ((b & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f);
      const v = cp - 0x10000;
      out += String.fromCharCode(0xd800 + (v >> 10), 0xdc00 + (v & 0x3ff)); i += 4;
    } else { i++; }
  }
  return out;
}
function b64ToText(s) { return utf8Decode(b64Bytes(s)); }

export default function (hg) {

  // ---------- 状态落盘（线路/token/黑名单/卡片，跨重载复用） ----------
  let stateMem = null;
  let stateLoading = null;
  async function loadState() {
    if (stateMem) return stateMem;
    if (!stateLoading) {
      stateLoading = (async () => {
        let saved = null;
        try { saved = await hg.storage.get("state"); } catch (e) { /* 用默认 */ }
        stateMem = normalizeState(saved && typeof saved === "object" ? saved : {});
        return stateMem;
      })();
    }
    return stateLoading;
  }
  async function saveState() {
    if (!stateMem) return;
    try { await hg.storage.set("state", stateMem); } catch (e) { /* 忽略 */ }
  }
  function err(code, msg, extra) { return new hg.PluginError(code, msg, extra); }
  function remainingMs(ctx, startedAt, budgetMs) {
    const deadline = ctx && typeof ctx.deadline === "number" ? ctx.deadline : startedAt + budgetMs;
    return deadline - Date.now();
  }
  async function fetchText(url, ctx, timeoutMs, referer, extraHeaders) {
    const headers = {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml,application/json,*/*;q=0.8",
      "Accept-Language": "zh-CN,zh;q=0.9",
    };
    if (referer) headers.Referer = referer;
    if (extraHeaders) for (const k of Object.keys(extraHeaders)) headers[k] = extraHeaders[k];
    return hg.http.fetch({
      url, method: "GET", headers, responseType: "text",
      timeoutMs: Math.max(2000, Math.min(9000, timeoutMs || 8000)),
      credentials: "omit", signal: ctx && ctx.signal,
    });
  }
  // 封面 ImageRef：直链 + 浏览器 UA/Referer 头，宿主自己拉图（笔盒写法）
  function resolveCoverUrl(value, line) {
    let u = String(value == null ? "" : value).trim().replace(/&amp;/g, "&");
    if (!u) return "";
    if (u.indexOf("//") === 0) u = "https:" + u;
    if (/^https:\/\//i.test(u)) return u;
    if (/^http:\/\//i.test(u)) return COVER_HTTP_OK ? u : "https://" + u.slice(7);
    if (u.charAt(0) === "/" && line) return line + u;
    if (line && !/^[a-z]+:/i.test(u)) return line + "/" + u;
    return "";
  }
  function coverRef(value, line) {
    const url = resolveCoverUrl(value, line);
    if (!url) return undefined;
    const ref = { url, headers: { "User-Agent": UA, Referer: (line || DEFAULT_REFERER) + "/" } };
    if (typeof coverTransformFor === "function") {
      const tr = coverTransformFor(url);
      if (tr) ref.transform = tr;
    }
    return ref;
  }
  async function saveCard(id, card) {
    const st = await loadState();
    st.cards[String(id)] = card;
    const keys = Object.keys(st.cards);
    while (keys.length > 150) delete st.cards[keys.shift()];
    await saveState();
  }
  async function getCard(id) {
    const st = await loadState();
    return st.cards[String(id)] || null;
  }
  function makeItem(o) {
    const cover = coverRef(o.cover, o.line);
    const publishedAt = parseTime(o.date);
    const item = {
      id: String(o.id), title: trunc(clean(o.title), 200), type: "movie",
      cover, backdrop: cover, episodeCount: 1,
      entryEpisodeId: o.entryEpisodeId || "main",
      publishedAt, updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt + 8 * 3600 * 1000).getUTCFullYear() : undefined,
      durationSec: durationSecOf(o.duration),
    };
    if (o.tags && o.tags.length) item.tags = o.tags.slice(0, 10);
    if (o.badge) item.badge = o.badge;
    return item;
  }
  function makeDetail(o) {
    const cover = coverRef(o.cover, o.line);
    const publishedAt = parseTime(o.date);
    const episodes = o.episodes.map((ep, i) => ({
      id: String(ep.id), index: i + 1, label: ep.label || String(i + 1),
      title: trunc(clean(ep.title || o.title), 200),
      durationSec: durationSecOf(o.duration), airDate: publishedAt, thumbnail: cover,
    }));
    const detail = {
      id: String(o.id), title: trunc(clean(o.title), 200), type: "movie",
      cover, backdrop: cover,
      description: o.description || undefined,
      tags: o.tags && o.tags.length ? o.tags.slice(0, 20) : undefined,
      durationSec: durationSecOf(o.duration),
      publishedAt, updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt + 8 * 3600 * 1000).getUTCFullYear() : undefined,
      episodeCount: episodes.length,
      playlists: [{ id: "main", label: "正片", kind: "main", episodes }],
    };
    return detail;
  }
  function hlsStream(url, label, serverId, referer) {
    return {
      url, kind: "media", format: /\.m3u8(?:$|[?#&])/i.test(url) ? "hls" : "progressive",
      label, serverId,
      headers: { "User-Agent": UA, Referer: referer || DEFAULT_REFERER + "/" },
    };
  }
  // 签名地址里的过期时间（exp/expires/auth_key 时间戳），取不到就不报
  function expiryOf(url) {
    const m = /[?&](?:exp|expires|expire|e)=(\d{10,13})/i.exec(url) ||
      /auth_key=(\d{10})-/i.exec(url);
    if (!m) return undefined;
    let t = Number(m[1]);
    if (t < 1e12) t *= 1000;
    return t > Date.now() ? t : undefined;
  }

  function normalizeState(s) {
    const hosts = Array.isArray(s.hosts)
      ? s.hosts.filter((h) => /^https:\/\/xs\.xsav\d+\.cfd$/i.test(h)) : [];
    return {
      hosts: hosts.length ? hosts.concat(DEFAULT_HOSTS.filter((h) => hosts.indexOf(h) < 0)) : DEFAULT_HOSTS.slice(),
      cards: s.cards && typeof s.cards === "object" ? s.cards : {},
    };
  }
  async function readLines() { return (await loadState()).hosts.slice(); }
  async function refreshLines(ctx) {
    const fresh = await discoverHosts(ctx);
    if (!fresh.length) return readLines();
    const st = await loadState();
    st.hosts = fresh.concat(st.hosts.filter((h) => fresh.indexOf(h) < 0));
    await saveState();
    return st.hosts.slice();
  }
  async function discoverHosts(ctx) {
    const found = [];
    for (const base of PUBLISH) {
      try {
        const res = await fetchText(base + "/", ctx, 6000, base + "/");
        if (!res.ok) continue;
        const re = /https:\/\/xs\.xsav\d+\.cfd/g;
        let m;
        while ((m = re.exec(String(res.data || ""))) !== null) {
          if (found.indexOf(m[0]) < 0) found.push(m[0]);
        }
        if (found.length) break;
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }
    return found.slice(0, 3);
  }
  async function fetchPage(path, validate, ctx, budgetMs) {
    const st = await loadState();
    const startedAt = Date.now();
    const budget = budgetMs || 20000;
    const tried = {};
    let sawRateLimit = false;
    const attempt = async (hosts) => {
      for (const h of hosts) {
        if (tried[h] || remainingMs(ctx, startedAt, budget) < 2500) continue;
        tried[h] = 1;
        const variants = [h + path, h + path + (path.indexOf("?") > -1 ? "&" : "?") + "_=" + Date.now()];
        for (let vi = 0; vi < variants.length; vi++) {
          if (remainingMs(ctx, startedAt, budget) < 2500) break;
          try {
            const res = await fetchText(variants[vi], ctx,
              Math.min(7000, remainingMs(ctx, startedAt, budget) - 1000), h + "/");
            if (res.status === 403 || res.status === 429) sawRateLimit = true;
            const body = String(res.data || "");
            const gzip = body.length > 2 && body.charCodeAt(0) === 0x1f && body.charCodeAt(1) === 0x8b;
            if (res.ok && !gzip && body.length > 1000 && (!validate || validate(body))) {
              if (st.hosts[0] !== h) {
                st.hosts = [h].concat(st.hosts.filter((x) => x !== h));
                await saveState();
              }
              return { host: h, html: body };
            }
            if (!gzip && res.ok) break;
            if (!gzip && vi === 0 && res.status >= 400) break;
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
            break;
          }
        }
      }
      return null;
    };
    let got = await attempt(st.hosts);
    if (!got && remainingMs(ctx, startedAt, budget) > 4000) {
      const fresh = await discoverHosts(ctx);
      if (fresh.length) {
        st.hosts = fresh.concat(st.hosts.filter((x) => fresh.indexOf(x) < 0));
        await saveState();
        got = await attempt(fresh);
      }
    }
    if (!got) {
      if (sawRateLimit) throw err("RATE_LIMITED", SITE_NAME + "暂时限流，请稍后再试", { retryAfterSec: 60 });
      throw err("NETWORK", SITE_NAME + "站点打不开，请稍后重试");
    }
    return got;
  }
  function parseList(html) {
    const items = [];
    const seen = {};
    const re = /box-item[\s\S]*?vod\/detail\/id\/(\d+)\.html"[^>]*title="([^"]*)"[\s\S]*?<img[^>]+(?:data-original|data-src|src)="([^"]+)"[\s\S]*?(?:添加时间|更新时间)[^0-9]*(\d{4}-\d{2}-\d{2})/gi;
    let m;
    while ((m = re.exec(html)) !== null) {
      const vid = m[1], title = clean(m[2]);
      if (seen[vid] || !title || TITLE_BLOCK.test(title)) continue;
      seen[vid] = 1;
      items.push({ vid, title, cover: m[3], date: m[4] || "" });
    }
    if (!items.length) {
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
  async function toItems(list, host, categoryLabel) {
    const items = [];
    for (const it of list) {
      await saveCard(it.vid, { title: it.title, cover: resolveCoverUrl(it.cover, host), date: it.date });
      items.push(makeItem({
        id: it.vid, title: it.title, cover: it.cover, line: host, date: it.date,
        tags: categoryLabel ? [categoryLabel] : undefined,
      }));
    }
    return items;
  }
  function listPath(cat, p) {
    if (cat.num === "latest") {
      return p <= 1 ? "/index.php/vod/show/by/time.html"
        : "/index.php/vod/show/by/time/page/" + p + ".html";
    }
    return p <= 1 ? "/index.php/vod/type/id/" + cat.num + ".html"
      : "/index.php/vod/type/id/" + cat.num + "/page/" + p + ".html";
  }
  async function listCategory(catId, page, ctx) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    const got = await fetchPage(listPath(cat, page), (h) => h.indexOf("vod/detail/id/") > -1, ctx);
    const list = parseList(got.html);
    return { items: await toItems(list, got.host, cat.label), next: list.length >= 8 ? String(page + 1) : null };
  }
  async function searchItems(kw, page, ctx) {
    const path = "/index.php/vod/search/wd/" + encodeURIComponent(kw) + "/page/" + page + ".html";
    try {
      const got = await fetchPage(path, (h) => h.indexOf("vod/detail/id/") > -1, ctx);
      const list = parseList(got.html);
      return { items: await toItems(list, got.host, ""), next: list.length >= 8 ? String(page + 1) : null };
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
      return { items: [], next: null };
    }
  }
  async function detailOf(id, ctx) {
    if (!/^\d+$/.test(id) || id === "0") throw err("INVALID_ARGUMENT", SITE_NAME + "影片 ID 无效");
    const page = await fetchPage("/index.php/vod/detail/id/" + id + ".html",
      (h) => h.indexOf("vod/play/id/" + id) > -1, ctx);
    const html = page.html;
    const titleM = /<title>([\s\S]*?)<\/title>/i.exec(html);
    let title = titleM ? clean(titleM[1]).replace(/详情介绍.*$/, "").replace(/[-－]my\.xsav\.my.*$/, "") : "";
    if (TITLE_BLOCK.test(title)) throw err("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    const dateM = /(?:更新时间|添加时间)[：:\s]*(\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2})?)/.exec(html);
    let date = dateM ? dateM[1] : "";
    const imgM = /<img[^>]+(?:data-original|data-src|src)="(https?:\/\/[^"]+\.(?:jpg|png|webp)[^"]*)"/i.exec(html);
    let cover = imgM ? imgM[1] : "";
    const saved = await getCard(id);
    if (saved) {
      if (!title) title = saved.title || "";
      if (!cover) cover = saved.cover || "";
      if (!date) date = saved.date || "";
    }
    const episodes = [];
    const seen = {};
    const re = new RegExp("vod/play/id/" + id + "/sid/(\\d+)/nid/(\\d+)\\.html\"[^>]*>([^<]{1,30})</a>", "gi");
    let m;
    while ((m = re.exec(html)) !== null) {
      const key = m[1] + "-" + m[2];
      const label = clean(m[3]).replace(/-->/g, "").trim();
      if (seen[key] || !label || label === "立即播放" || label.length > 30) continue;
      if (!/第|集|HD|在线|正片|播放|EP|^\d+$/i.test(label)) continue;
      seen[key] = 1;
      episodes.push({ id: key, label, title: title || id });
    }
    if (!episodes.length) throw err("CONTENT_LOCKED", SITE_NAME + "未找到播放选集，请刷新重试");
    return makeDetail({
      id, title: title || id, cover, line: page.host, date,
      description: date ? "更新：" + date : "", episodes,
    });
  }
  async function resolveOf(params, ctx) {
    const id = String(params.mediaId || "");
    if (!/^\d+$/.test(id)) throw err("INVALID_ARGUMENT", SITE_NAME + "播放参数无效");
    let ep = String(params.episodeId || "");
    if (!/^\d+-\d+$/.test(ep)) ep = "1-1";
    const parts = ep.split("-");
    const path = "/index.php/vod/play/id/" + id + "/sid/" + parts[0] + "/nid/" + parts[1] + ".html";
    const page = await fetchPage(path, (h) => h.indexOf("player_aaaa") > -1, ctx, 26000);
    const pm = /player_aaaa\s*=\s*(\{[\s\S]*?\})<\/script>/.exec(page.html);
    let data = null;
    if (pm) { try { data = JSON.parse(pm[1]); } catch (e) { /* 忽略 */ } }
    let url = data && data.url ? String(data.url) : "";
    if (data && Number(data.encrypt) === 1 && url) {
      try { url = decodeURIComponent(url); } catch (e) { /* 原样 */ }
    } else if (data && Number(data.encrypt) === 2 && url) {
      try { url = decodeURIComponent(b64ToText(url)); } catch (e) { /* 原样 */ }
    }
    if (!/^https?:\/\//i.test(url)) throw err("CONTENT_LOCKED", SITE_NAME + "播放地址无效，请刷新详情");
    return {
      streams: [hlsStream(url, "正片", "main", page.host + "/")],
      servers: [{ id: "main", label: "正片" }],
      expiresAt: expiryOf(url),
    };
  }
  function matchUrlOf(url) {
    let m = /vod\/play\/id\/(\d+)\/sid\/(\d+)\/nid\/(\d+)\.html/.exec(url);
    if (m) return { mediaId: m[1], episodeId: m[2] + "-" + m[3] };
    m = /vod\/detail\/id\/(\d+)\.html/.exec(url);
    return m ? { mediaId: m[1] } : null;
  }

  return {
    home: {
      async getSections(params, ctx) {
        const sections = [];
        for (let i = 0; i < HOME_SECTIONS.length; i++) {
          const sec = HOME_SECTIONS[i];
          try {
            const got = await listCategory(sec.id, 1, ctx);
            if (got.items.length) {
              sections.push({
                id: sec.id, title: sec.label, layout: "row",
                imageAspect: "landscape", items: got.items.slice(0, 20), more: true,
              });
            }
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
            if (i === 0 && sections.length === 0 && HOME_SECTIONS.length === 1) throw e;
          }
        }
        if (!sections.length) throw err("NETWORK", SITE_NAME + "站点打不开，请稍后重试");
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        const sec = HOME_SECTIONS.filter((s) => s.id === String(params.sectionId || ""))[0] || HOME_SECTIONS[0];
        return listCategory(sec.id, pageOf(params.cursor), ctx);
      },
    },
    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        const catId = String(params.categoryId || CATEGORIES[0].id);
        if (!CATEGORIES.some((c) => c.id === catId)) {
          throw err("INVALID_ARGUMENT", SITE_NAME + "没有分类 " + catId);
        }
        return listCategory(catId, pageOf(params.cursor), ctx);
      },
    },
    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw) return { items: [], next: null };
        return searchItems(kw, pageOf(params.cursor), ctx);
      },
    },
    media: {
      async getDetail(params, ctx) {
        const id = String(params.id || "").trim();
        if (!id) throw err("INVALID_ARGUMENT", SITE_NAME + "影片 ID 无效");
        return detailOf(id, ctx);
      },
      async resolvePlayback(params, ctx) {
        return resolveOf(params, ctx);
      },
      async matchUrl(params) {
        return matchUrlOf(String(params.url || ""));
      },
    },
    endpoints: {
      async list(params, ctx) {
        let lines = await readLines();
        if (params && params.refresh) {
          try {
            const fresh = await refreshLines(ctx);
            if (fresh && fresh.length) lines = fresh;
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
            /* 刷新失败保留已知线路 */
          }
        }
        const seen = {};
        const out = [];
        for (const url of lines) {
          if (!url || seen[url]) continue;
          seen[url] = 1;
          out.push({ id: url.replace(/^https?:\/\//, ""), label: url.replace(/^https?:\/\//, ""), url });
        }
        return out;
      },
    },
  };
}
