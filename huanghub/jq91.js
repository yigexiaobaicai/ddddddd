// 91JQ就要激情 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 jq91.js；看不到先查设置→内容范围选「完整」（mature）。
// 由小果 91JQ v1.0.0 转写：线路 91jq366.com 明文 /Html/、91jq.tv 与
// *.jqss30.com:18888 编码 /Html-enc/（字符替换+base64+XOR16 插件内解码）；
// 发布页 jqdizhi234.com/get_dm.php 双重 base64 抓当前线路自动换线。
// 分类 16（排除开放00后/秘爱小说，列表阶段按分类 id+标题词过滤）；
// 封面 webp 直链；播放 m3u8 三线路+签名线路用 servers 表达，详情带更新日期。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

export const meta = {
  "id": "jq91",
  "name": "91JQ就要激情",
  "version": "1.0.0",
  "protocol": 1,
  "description": "91JQ就要激情 · 16 分类 · 搜索 · 发布页自动换线 · 封面 webp 直链 · m3u8 三线路+签名线路",
  "kind": "source",
  "mature": true,
  "linkDomains": [
    "91jq366.com",
    "91jq.tv",
    "jqdizhi234.com"
  ],
  "defaultHeaders": {
    "User-Agent": "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
    "Referer": "https://91jq366.com/"
  },
  "timeouts": {
    "read": 25,
    "playback": 30
  }
};

const SITE_NAME = "91JQ就要激情";

const DEFAULT_REFERER = "https://91jq366.com";

const COVER_HTTP_OK = false;

const DEFAULT_HOSTS = [
  { h: "https://91jq366.com", enc: false },
  { h: "https://ch262170.jqss30.com:18888", enc: true },
  { h: "https://91jq.tv", enc: true },
];
const IMG_HOST = "https://jqtu26139.com";
const PLAY_HOSTS = ["https://jqbo26111.com", "https://jqbo26333.com", "https://jqbo26606.com"];
const SIGN_APIS = [
  "https://1ply-s1.jlgs0854.com/api/cdn/sign",
  "https://1ply0428xpvw6xwbp23jyqeiydc1.jmwkyl.com/api/cdn/sign",
];
const EXCLUDED_CATS = { "93": 1, "84": 1 }; // 开放00后 / 秘爱小说
const TITLE_BLOCK = /偷拍|探花|学生|校园|萝莉|乱伦|迷奸|强奸|下药|破处|00后|未成年|私拍泄密|老师|处女|少女/;

const CATEGORIES = [
  {"id": "latest", "num": "latest", "label": "最新"}, {"id": "c60", "num": "60", "label": "国产精品"}, {"id": "c94", "num": "94", "label": "中文字幕"},
  {"id": "c100", "num": "100", "label": "S级女优"}, {"id": "c62", "num": "62", "label": "欧美激情"}, {"id": "c101", "num": "101", "label": "成人动漫"},
  {"id": "c89", "num": "89", "label": "独家镜头"}, {"id": "c87", "num": "87", "label": "夫妻同房"}, {"id": "c91", "num": "91", "label": "网红主播"},
  {"id": "c88", "num": "88", "label": "手机视频"}, {"id": "c109", "num": "109", "label": "经典三级"}, {"id": "c112", "num": "112", "label": "美颜巨乳"},
  {"id": "c113", "num": "113", "label": "颜射吃精"}, {"id": "c111", "num": "111", "label": "熟女人妻"}, {"id": "c114", "num": "114", "label": "丝袜制服"},
  {"id": "c90", "num": "90", "label": "换妻游戏"},
];

const HOME_SECTIONS = [{"id": "latest", "label": "最新"}, {"id": "c60", "label": "国产精品"}];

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
    const hosts = Array.isArray(s.hosts) && s.hosts.length && s.hosts[0] && s.hosts[0].h
      ? s.hosts.filter((x) => x && /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(x.h))
      : DEFAULT_HOSTS.slice();
    return { hosts: hosts.length ? hosts : DEFAULT_HOSTS.slice(),
      cards: s.cards && typeof s.cards === "object" ? s.cards : {} };
  }
  async function readLines() { return (await loadState()).hosts.map((x) => x.h); }
  async function refreshLines(ctx) {
    const fresh = await discoverHosts(ctx);
    if (!fresh.length) return readLines();
    const st = await loadState();
    st.hosts = fresh.concat(st.hosts.filter((x) => fresh.every((f) => f.h !== x.h)));
    await saveState();
    return st.hosts.map((x) => x.h);
  }
  // 整页编码解码：字符替换表 + base64 + XOR 16 位 key（照搬小果版）
  function decodeEncPage(html) {
    const s = String(html || "");
    const blobM = /var \w+="([A-Za-z0-9+/=]{500,})";/.exec(s);
    const keyM = /var \w+="([^"]{8,32})";\s*var \w+=\{/.exec(s);
    const mapM = /var \w+=(\{[\s\S]*?\});/.exec(s);
    if (!blobM || !keyM || !mapM) return s;
    let map;
    try { map = JSON.parse(mapM[1]); } catch (e) { return s; }
    let b64 = "";
    for (let i = 0; i < blobM[1].length; i++) {
      const c = blobM[1].charAt(i);
      b64 += map[c] || c;
    }
    const raw = b64Bytes(b64);
    const key = keyM[1];
    return utf8Decode(raw.map((b, i) => b ^ key.charCodeAt(i % key.length)));
  }
  async function discoverHosts(ctx) {
    const found = [];
    for (const base of ["https://www.jqdizhi234.com", "https://91jq366.com"]) {
      try {
        const res = await fetchText(base + "/get_dm.php", ctx, 6000, base + "/");
        if (!res.ok) continue;
        const enc = String(res.data || "").trim();
        const step1 = b64ToText(enc).replace("UMNNtgrUTUeUSEHT", "");
        const ym = b64ToText(step1).replace("MP7goNfyl0IMG8DR", "").trim();
        if (/^[a-zA-Z0-9.-]+(?::\d+)?$/.test(ym)) {
          found.push({ h: "https://" + ym, enc: true });
          break;
        }
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }
    return found;
  }
  async function fetchPage(pathFor, validate, ctx, budgetMs) {
    const st = await loadState();
    const startedAt = Date.now();
    const budget = budgetMs || 20000;
    const tried = {};
    let sawRateLimit = false;
    const attempt = async (hosts) => {
      for (const entry of hosts) {
        if (tried[entry.h] || remainingMs(ctx, startedAt, budget) < 2500) continue;
        tried[entry.h] = 1;
        const path = pathFor(entry.enc);
        const variants = [entry.h + path,
          entry.h + path + (path.indexOf("?") > -1 ? "&" : "?") + "_=" + Date.now()];
        for (let vi = 0; vi < variants.length; vi++) {
          if (remainingMs(ctx, startedAt, budget) < 2500) break;
          try {
            const res = await fetchText(variants[vi], ctx,
              Math.min(7000, remainingMs(ctx, startedAt, budget) - 1000), entry.h + "/");
            if (res.status === 403 || res.status === 429) sawRateLimit = true;
            const body = String(res.data || "");
            const gzip = body.length > 2 && body.charCodeAt(0) === 0x1f && body.charCodeAt(1) === 0x8b;
            const html = res.ok && !gzip ? decodeEncPage(body) : "";
            if (html.length > 1000 && (!validate || validate(html))) {
              if (st.hosts[0].h !== entry.h) {
                st.hosts = [entry].concat(st.hosts.filter((x) => x.h !== entry.h));
                await saveState();
              }
              return { host: entry.h, enc: entry.enc, html };
            }
            if (!gzip && res.ok) break; // 内容不对换线路，不必 bust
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
        st.hosts = fresh.concat(st.hosts.filter((x) => fresh.every((f) => f.h !== x.h)));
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
    const re = /<a[^>]+href="\/(?:Html-enc|Html)\/(\d+)\/(\d+)\.html"[^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = re.exec(html)) !== null) {
      const cat = m[1], vid = m[2], inner = m[3];
      if (seen[vid] || EXCLUDED_CATS[cat]) continue;
      const titleM = /<h3[^>]*>([\s\S]*?)<\/h3>/i.exec(inner) || /<p[^>]*>([\s\S]*?)<\/p>/i.exec(inner);
      const title = titleM ? clean(titleM[1]) : "";
      if (!title || title.length < 2 || TITLE_BLOCK.test(title)) continue;
      const imgM = /get_local\("([^"]+)"\)/.exec(inner) || /get_img_url\("([^"]+)"\)/.exec(inner);
      const cover = imgM ? IMG_HOST + imgM[1] : "";
      const dateM = /movie_date">(\d{4}-\d{2}-\d{2})/.exec(inner) || /(\d{4}-\d{2}-\d{2})/.exec(inner);
      seen[vid] = 1;
      items.push({ cat, vid, title, cover, date: dateM ? dateM[1] : "" });
    }
    return items;
  }
  async function toItems(list, host, categoryLabel) {
    const items = [];
    for (const it of list) {
      const id = it.cat + "/" + it.vid;
      const old = await getCard(id);
      await saveCard(id, Object.assign({}, old || {}, { title: it.title, cover: it.cover, date: it.date }));
      items.push(makeItem({
        id, title: it.title, cover: it.cover, line: host, date: it.date,
        tags: categoryLabel ? [categoryLabel] : undefined,
      }));
    }
    return items;
  }
  function listPathFor(cat, p) {
    return (enc) => {
      const seg = enc ? "Html-enc" : "Html";
      if (cat.num === "latest") return enc ? "/index-enc.html" : "/index.html";
      return p <= 1 ? "/" + seg + "/" + cat.num + "/"
        : "/" + seg + "/" + cat.num + "/index-" + p + ".html";
    };
  }
  const LIST_OK = (h) => h.indexOf("/Html-enc/") > -1 || h.indexOf("/Html/") > -1;
  async function listCategory(catId, page, ctx) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    const got = await fetchPage(listPathFor(cat, page), LIST_OK, ctx);
    const list = parseList(got.html);
    return {
      items: await toItems(list, got.host, cat.label),
      next: cat.num !== "latest" && list.length >= 8 ? String(page + 1) : null,
    };
  }
  async function searchItems(kw, page, ctx) {
    // 站内无可用搜索接口，扫描前几个分类第一页标题匹配（照搬小果版）
    const hits = [];
    const seen = {};
    let host = DEFAULT_HOSTS[0].h;
    const results = await Promise.all(CATEGORIES.slice(1, 8).map(async (cat) => {
      try {
        const got = await fetchPage(listPathFor(cat, 1), LIST_OK, ctx, 16000);
        return { host: got.host, list: parseList(got.html) };
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        return null;
      }
    }));
    for (const r of results) {
      if (!r) continue;
      host = r.host;
      for (const it of r.list) {
        if (seen[it.vid] || it.title.indexOf(kw) < 0) continue;
        seen[it.vid] = 1;
        hits.push(it);
      }
    }
    return { items: await toItems(hits.slice(0, 30), host, ""), next: null };
  }
  async function playPathOf(cat, vid, ctx) {
    const play = await fetchPage(
      (enc) => "/" + (enc ? "Html-enc" : "Html") + "/player/play-" + vid + "-0-1.html",
      (h) => h.indexOf("u2_initPlayer") > -1 || h.indexOf(".m3u8") > -1, ctx);
    const pm = /mp4\("([^"]+\.m3u8)"\)/.exec(play.html) ||
      /u2_initPlayer\([^)]*'([^']+\.m3u8)'/.exec(play.html);
    if (!pm) throw err("CONTENT_LOCKED", SITE_NAME + "未找到播放地址，请刷新重试");
    return { host: play.host, playPath: pm[1].charAt(0) === "/" ? pm[1] : "/" + pm[1] };
  }
  async function detailOf(id, ctx) {
    const m = /^(\d+)\/(\d+)$/.exec(id);
    if (!m || m[2] === "0") throw err("INVALID_ARGUMENT", SITE_NAME + "影片 ID 无效");
    if (EXCLUDED_CATS[m[1]]) throw err("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    const page = await fetchPage(
      (enc) => "/" + (enc ? "Html-enc" : "Html") + "/" + m[1] + "/" + m[2] + ".html",
      (h) => h.indexOf("play-" + m[2]) > -1 || h.indexOf("更新") > -1, ctx);
    const html = page.html;
    const titleM = /<title>([\s\S]*?)<\/title>/i.exec(html);
    let title = titleM ? clean(titleM[1]).replace(/高清在线观看.*$/, "").replace(/[-－]91JQ.*$/, "") : "";
    if (TITLE_BLOCK.test(title)) throw err("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    const dateM = /更新[时间時間][：:]\s*(\d{4}-\d{2}-\d{2})/.exec(html);
    let date = dateM ? dateM[1] : "";
    const imgM = /get_local\("([^"]+)"\)/.exec(html);
    let cover = imgM ? IMG_HOST + imgM[1] : "";
    const saved = await getCard(id);
    if (saved) {
      if (!title) title = saved.title || "";
      if (!cover) cover = saved.cover || "";
      if (!date) date = saved.date || "";
    }
    const got = await playPathOf(m[1], m[2], ctx);
    if (!date) {
      const dm = /\/(20\d\d)(\d\d)(\d\d)\//.exec(got.playPath);
      if (dm) date = dm[1] + "-" + dm[2] + "-" + dm[3];
    }
    await saveCard(id, { title, cover, date, playPath: got.playPath, host: page.host });
    return makeDetail({
      id, title: title || id, cover, line: page.host, date,
      description: date ? "更新：" + date : "",
      episodes: [{ id: "main", label: "正片", title: title || id }],
    });
  }
  async function resolveOf(params, ctx) {
    const id = String(params.mediaId || "");
    const m = /^(\d+)\/(\d+)$/.exec(id);
    if (!m) throw err("INVALID_ARGUMENT", SITE_NAME + "播放参数无效");
    if (EXCLUDED_CATS[m[1]]) throw err("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    let card = await getCard(id);
    if (!card || !card.playPath) {
      const got = await playPathOf(m[1], m[2], ctx);
      card = Object.assign({}, card || {}, { playPath: got.playPath, host: got.host });
      await saveCard(id, card);
    }
    const servers = PLAY_HOSTS.map((ph, i) => ({
      id: "line" + (i + 1), label: "线路" + (i + 1), url: ph + card.playPath,
    }));
    servers.push({ id: "sign", label: "签名线路", url: "" });
    const chosen = servers.filter((s) => s.id === params.serverId)[0] || servers[0];
    let url = chosen.url;
    if (chosen.id === "sign") {
      let signed = "";
      for (const api of SIGN_APIS) {
        try {
          const res = await fetchText(api + "?path=" + encodeURIComponent(card.playPath),
            ctx, 6000, (card.host || DEFAULT_HOSTS[0].h) + "/");
          const data = JSON.parse(String(res.data || ""));
          if (data && data.url) { signed = data.url; break; }
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
        }
      }
      url = signed || (PLAY_HOSTS[2] + card.playPath);
    }
    if (!/^https?:\/\//i.test(url)) throw err("CONTENT_LOCKED", SITE_NAME + "播放地址无效，请刷新详情");
    return {
      streams: [hlsStream(url, chosen.label, chosen.id, (card.host || DEFAULT_HOSTS[0].h) + "/")],
      servers: servers.map((s) => ({ id: s.id, label: s.label })),
      expiresAt: expiryOf(url),
    };
  }
  function matchUrlOf(url) {
    const m = /\/(?:Html-enc|Html)\/(\d+)\/(\d+)\.html/.exec(url);
    return m && !EXCLUDED_CATS[m[1]] ? { mediaId: m[1] + "/" + m[2], episodeId: "main" } : null;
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
