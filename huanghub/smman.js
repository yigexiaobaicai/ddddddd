// SM涩漫 — HGhub 插件 v1.0.1（封面解密回调改到能力对象内，与笔盒等能装插件一致写法，修安装不上）
// SM涩漫 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 smman.js；看不到先查设置→内容范围选「完整」（mature）。
// 由小果 SM涩漫 v1.0.0 转写：接口 /jbapi，数据 base64->反转->base64->JSON，
// 游客 token（clientId+token 落盘，302 刷新）；分类 18（排除乱伦/学生/猎奇，
// 黑名单+marks/标题词列表阶段过滤）；封面 cdnr2.bahfn.cn 前100字节 XOR
// 加密（小果直链出不了图），ImageRef plugin transform 宿主回调解密；
// 播放双 m3u8 线路用 servers 表达（线路2 movieurlSk 实测为试看）；全挂去 config.js/发布页 smsp02.top 抓新线路。
// 注：站内视频约停更半年（最新停在 2026-07-06），漫画未纳入。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

export const meta = {
  "id": "smman",
  "name": "SM涩漫",
  "version": "1.0.1",
  "protocol": 1,
  "description": "SM涩漫 · 18 分类 · 搜索 · 自动换线 · 封面宿主解密 · 双线路 m3u8 · 详情更新日期",
  "kind": "source",
  "mature": true,
  "linkDomains": [
    "smmm.bahfn.cn",
    "smsp02.top"
  ],
  "defaultHeaders": {
    "User-Agent": "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
    "Referer": "https://smmm.bahfn.cn/h5/"
  },
  "timeouts": {
    "read": 25,
    "playback": 30,
    "transform": 10
  }
};

const SITE_NAME = "SM涩漫";

const DEFAULT_REFERER = "https://smmm.bahfn.cn/h5";

const COVER_HTTP_OK = false;

const DEFAULT_HOSTS = ["https://smmm.bahfn.cn", "https://pjygzwwgem3.com", "https://ugtvhjjysc1.com", "https://wjpqzwvooo2.com"];
const EXCLUDED_CAT_IDS = [142, 112, 145]; // 乱伦 / 学生 / 猎奇
const EXCLUDED_WORDS = ["乱伦", "学生", "萝莉", "偷拍", "探花", "迷奸", "强奸", "猎奇", "破处", "下药", "私拍"];

const CATEGORIES = [
  {"id": "c9", "num": 9, "label": "推荐", "kind": "sections"}, {"id": "c149", "num": 149, "label": "最新", "kind": "show"}, {"id": "c109", "num": 109, "label": "颜值女神", "kind": "show"},
  {"id": "c143", "num": 143, "label": "黑料热点", "kind": "cm"}, {"id": "c110", "num": 110, "label": "抖淫风", "kind": "show"}, {"id": "c144", "num": 144, "label": "福利姬", "kind": "cm"},
  {"id": "c111", "num": 111, "label": "明星", "kind": "show"}, {"id": "c113", "num": 113, "label": "潮喷", "kind": "show"}, {"id": "c114", "num": 114, "label": "自慰", "kind": "show"},
  {"id": "c115", "num": 115, "label": "巨乳", "kind": "show"}, {"id": "c116", "num": 116, "label": "丝袜", "kind": "show"}, {"id": "c117", "num": 117, "label": "日本AV", "kind": "show"},
  {"id": "c146", "num": 146, "label": "国产传媒", "kind": "cm"}, {"id": "c118", "num": 118, "label": "欧美", "kind": "show"}, {"id": "c119", "num": 119, "label": "颜射", "kind": "show"},
  {"id": "c147", "num": 147, "label": "P站", "kind": "cm"}, {"id": "c148", "num": 148, "label": "彩虹", "kind": "cm"}, {"id": "c108", "num": 108, "label": "成人综艺", "kind": "sections"},
];

const HOME_SECTIONS = [{"id": "c149", "label": "最新"}, {"id": "c9", "label": "推荐"}];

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
    const saved = Array.isArray(s.hosts) ? s.hosts.filter((h) => /^https:\/\/[a-z0-9.-]+$/i.test(h)) : [];
    const hosts = [];
    for (const h of [DEFAULT_HOSTS[0]].concat(saved, DEFAULT_HOSTS)) {
      if (hosts.indexOf(h) < 0) hosts.push(h);
    }
    return {
      hosts,
      cards: s.cards && typeof s.cards === "object" ? s.cards : {},
      excl: s.excl && typeof s.excl === "object" ? s.excl : { ids: {}, ts: 0, catPage: {}, catMin: {} },
      clientId: s.clientId || "", token: s.token || "",
    };
  }
  async function readLines() { return (await loadState()).hosts.slice(); }
  async function refreshLines(ctx) {
    const fresh = await discoverHosts(ctx);
    if (!fresh.length) return readLines();
    const st = await loadState();
    // 发现的 CDN 接口域名只作兜底追加，不顶掉当前能用的主域名（实测更慢）
    st.hosts = st.hosts.concat(fresh.filter((h) => st.hosts.indexOf(h) < 0));
    await saveState();
    return st.hosts.slice();
  }
  function decodeData(d) {
    if (d == null) return null;
    if (typeof d !== "string") return d;
    const rev = b64ToText(d).split("").reverse().join("");
    return JSON.parse(b64ToText(rev));
  }
  async function ensureToken(base, force, ctx, timeoutMs) {
    const st = await loadState();
    if (st.token && !force) return st.token;
    if (!st.clientId) {
      st.clientId = Array.from({ length: 16 },
        () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("");
    }
    try {
      const res = await fetchText(
        base + "/jbapi/user/autoUser/null/null/" + st.clientId, ctx, timeoutMs, base + "/h5/");
      const j = JSON.parse(String(res.data || ""));
      if (j && j.code === 200) {
        const data = decodeData(j.data);
        if (data && data.token) { st.token = data.token; await saveState(); return st.token; }
      }
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
    }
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
  async function discoverHosts(ctx) {
    const found = [];
    try {
      const res = await fetchText("https://sssm.bahfn.cn/ui_ojbk/h5/js/config.js", ctx, 6000, "https://smmm.bahfn.cn/h5/");
      const strs = String(res.data || "").match(/'([A-Za-z0-9+/=]{8,})'/g) || [];
      for (const raw of strs) {
        try {
          const d = decObf(raw.slice(1, -1));
          const m = d.match(/^(https?:\/\/[a-zA-Z0-9.-]+)\/jbapi/);
          if (m && found.indexOf(m[1]) < 0) found.push(m[1].replace(/^http:/, "https:"));
        } catch (e) { /* 跳过 */ }
      }
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
    }
    if (!found.length) {
      try {
        const res = await fetchText("https://smsp02.top/", ctx, 6000, "");
        const body = String(res.data || "");
        const m = body.match(/sanig = "([^"]+)"/);
        const html = m ? decodeURIComponent(m[1]) : body;
        const urls = html.match(/https?:\/\/[a-zA-Z0-9.-]+\/h5\//g) || [];
        for (const u of urls) {
          const h = u.replace(/\/h5\/$/, "").replace(/^http:/, "https:");
          if (found.indexOf(h) < 0) found.push(h);
        }
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }
    return found.slice(0, 3);
  }
  async function apiGet(path, ctx, budgetMs) {
    const st = await loadState();
    const startedAt = Date.now();
    const budget = budgetMs || 20000;
    const tried = {};
    let sawRateLimit = false;
    const attempt = async (hosts) => {
      for (const h of hosts) {
        if (tried[h] || remainingMs(ctx, startedAt, budget) < 2500) continue;
        tried[h] = 1;
        for (let round = 0; round < 2; round++) {
          try {
            const token = await ensureToken(h, round === 1, ctx, 6000);
            const res = await fetchText(h + "/jbapi" + path, ctx,
              Math.min(7000, remainingMs(ctx, startedAt, budget) - 1000),
              h + "/h5/", token ? { token } : null);
            if (res.status === 403 || res.status === 429) sawRateLimit = true;
            if (!res.ok || !res.data) break;
            const j = JSON.parse(String(res.data));
            if (j && j.code === 302 && round === 0) continue; // token 过期，刷新再试
            if (!j || j.code !== 200 || j.data === undefined) break;
            if (st.hosts[0] !== h) {
              st.hosts = [h].concat(st.hosts.filter((x) => x !== h));
              await saveState();
            }
            return { host: h, data: decodeData(j.data) };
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
      if (fresh.length) got = await attempt(fresh);
    }
    if (!got) {
      if (sawRateLimit) throw err("RATE_LIMITED", SITE_NAME + "暂时限流，请稍后再试", { retryAfterSec: 60 });
      throw err("NETWORK", SITE_NAME + "站点打不开，请稍后重试");
    }
    return got;
  }
  // 封面 cdnr2.bahfn.cn 前 100 字节 XOR 加密（2026-12-23 实测解密为 JPEG，
  // 小果版直链其实出不了图），声明 plugin transform 由宿主回调 transformResource 解密
  function coverTransformFor(url) {
    return /\/\/cdnr2\.bahfn\.cn\//.test(url) ? { type: "plugin", name: "smcover" } : undefined;
  }
  function marksOf(mv) {
    try { const a = JSON.parse(mv.marks || "[]"); return Array.isArray(a) ? a.map(String) : []; }
    catch (e) { return []; }
  }
  function isExcluded(mv, zhutiName) {
    const text = String(mv.title || "") + " " + marksOf(mv).join(" ") + " " + String(zhutiName || "");
    return EXCLUDED_WORDS.some((w) => text.indexOf(w) >= 0);
  }
  function exclState(st) {
    if (!st.excl || typeof st.excl !== "object") st.excl = { ids: {}, ts: 0, catPage: {}, catMin: {} };
    if (!st.excl.ids) st.excl.ids = {};
    if (!st.excl.catPage) st.excl.catPage = {};
    if (!st.excl.catMin) st.excl.catMin = {};
    return st.excl;
  }
  async function fetchExcludedIds(catId, page, ctx) {
    const got = await apiGet("/movie/fengleidataShow/" + catId + "/" + page + "/20/hjm.ojbk", ctx, 14000);
    const list = (got.data && got.data.movieList) || [];
    return list.map((z) => z && z.movie && String(z.movie.id)).filter(Boolean);
  }
  function mergeExcl(ex, ids) {
    for (const id of ids) ex.ids[id] = 1;
    const keys = Object.keys(ex.ids);
    if (keys.length > 3000) {
      keys.sort((a, b) => Number(a) - Number(b));
      for (const k of keys.slice(0, keys.length - 3000)) delete ex.ids[k];
    }
  }
  async function refreshBlacklist(ctx) {
    const st = await loadState();
    const ex = exclState(st);
    let ok = 0;
    await Promise.all(EXCLUDED_CAT_IDS.map(async (catId) => {
      try {
        const ids = await fetchExcludedIds(catId, 1, ctx);
        if (!ids.length) return;
        mergeExcl(ex, ids);
        ex.catPage[catId] = 2;
        ex.catMin[catId] = Math.min.apply(null, ids.map(Number));
        ok++;
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }));
    if (ok) { ex.ts = Date.now(); await saveState(); }
    return ok;
  }
  async function extendBlacklist(ctx, deadline, catalogMin) {
    const st = await loadState();
    const ex = exclState(st);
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
        const ids = await fetchExcludedIds(target, page, ctx);
        if (!ids.length) { ex.catPage[target] = 31; continue; }
        mergeExcl(ex, ids);
        ex.catPage[target] = page + 1;
        ex.catMin[target] = Math.min(ex.catMin[target], Math.min.apply(null, ids.map(Number)));
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        ex.catPage[target] = 31;
      }
    }
    await saveState();
  }
  async function filterBlacklist(movies, ctx) {
    if (!movies.length) return movies;
    const st = await loadState();
    const ex = exclState(st);
    try {
      const catalogMin = Math.min.apply(null, movies.map((x) => Number(x.mv.id) || Infinity));
      if (!ex.ts || Date.now() - ex.ts > 2 * 3600 * 1000) await refreshBlacklist(ctx);
      if (isFinite(catalogMin)) await extendBlacklist(ctx, Date.now() + 5000, catalogMin);
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
    }
    return movies.filter((x) => !ex.ids[String(x.mv.id)]);
  }
  function collectMovies(data) {
    const out = [];
    const ml = (data && data.movieList) || [];
    for (const z of ml) {
      if (!z) continue;
      if (z.movie) out.push({ mv: z.movie, zhuti: "" });
      else if (Array.isArray(z.list)) {
        const zn = (z.zhuti && z.zhuti.name) || "";
        for (const it of z.list) if (it && it.movie) out.push({ mv: it.movie, zhuti: zn });
      }
    }
    return out;
  }
  async function cleanMovies(movies, ctx) {
    const seen = {};
    const kept = movies.filter((x) => {
      if (!x.mv || !x.mv.id || seen[x.mv.id]) return false;
      seen[x.mv.id] = 1;
      return !isExcluded(x.mv, x.zhuti);
    });
    return filterBlacklist(kept, ctx);
  }
  async function toItems(movies, host) {
    const items = [];
    for (const x of movies) {
      const mv = x.mv;
      await saveCard(mv.id, {
        title: mv.title || "", cover: mv.imgurl || "", url: mv.movieurl || "",
        urlSk: mv.movieurlSk || "", date: mv.creatTime || "", dur: mv.duration || "",
        marks: marksOf(mv), host,
      });
      items.push(makeItem({
        id: mv.id, title: mv.title, cover: mv.imgurl, line: host,
        date: mv.creatTime, duration: mv.duration,
        tags: x.zhuti ? [x.zhuti] : marksOf(mv).slice(0, 3),
      }));
    }
    return items;
  }
  async function listCategory(catId, page, ctx) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    if (cat.kind === "sections") {
      const got = await apiGet("/movie/fengleidata/" + cat.num + "/hjm.ojbk", ctx);
      const all = await cleanMovies(collectMovies(got.data), ctx);
      const per = 30;
      const slice = all.slice((page - 1) * per, page * per);
      return { items: await toItems(slice, got.host), next: page * per < all.length ? String(page + 1) : null };
    }
    if (cat.kind === "cm") {
      const first = await apiGet("/movie/fengleidataShow/" + cat.num + "/1/20/hjm.ojbk", ctx);
      const users = ((first.data && first.data.cmList) || []).slice(0, 4);
      let movies = [];
      const results = await Promise.all(users.map(async (u) => {
        try {
          const d = await apiGet("/movie/cmdata/" + u.id + "/" + page + "/20/hjm.ojbk", ctx, 14000);
          const out = [];
          for (const it of (d.data && d.data.list) || []) {
            if (it && it.movie) out.push({ mv: it.movie, zhuti: u.name || "" });
            else if (it && it.id && it.title) out.push({ mv: it, zhuti: u.name || "" });
          }
          return out;
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          return [];
        }
      }));
      for (const r of results) movies = movies.concat(r);
      const cleaned = await cleanMovies(movies, ctx);
      return { items: await toItems(cleaned, first.host), next: movies.length >= 20 ? String(page + 1) : null };
    }
    const got = await apiGet("/movie/fengleidataShow/" + cat.num + "/" + page + "/20/hjm.ojbk", ctx);
    const pages = got.data && got.data.moviePage ? Number(got.data.moviePage.pages) || 0 : 0;
    const cleaned = await cleanMovies(collectMovies(got.data), ctx);
    return {
      items: await toItems(cleaned, got.host),
      next: pages ? (page < pages ? String(page + 1) : null) : (cleaned.length >= 8 ? String(page + 1) : null),
    };
  }
  async function searchItems(kw, page, ctx) {
    // 站内 searchv2 接口当前返回 500，改扫描最新前几页+推荐标题匹配（照搬小果版）
    const hits = [];
    let host = DEFAULT_HOSTS[0];
    const scan = (movies) => {
      for (const x of movies) if (String(x.mv.title || "").indexOf(kw) >= 0) hits.push(x);
    };
    try {
      for (let p = 1; p <= 3 && hits.length < 30; p++) {
        const got = await apiGet("/movie/fengleidataShow/149/" + p + "/20/hjm.ojbk", ctx, 14000);
        host = got.host;
        scan(collectMovies(got.data));
      }
      if (hits.length < 10) {
        const got = await apiGet("/movie/fengleidata/9/hjm.ojbk", ctx, 14000);
        host = got.host;
        scan(collectMovies(got.data));
      }
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
      if (!hits.length) throw e;
    }
    const cleaned = await cleanMovies(hits, ctx);
    return { items: await toItems(cleaned.slice(0, 30), host), next: null };
  }
  async function cardOf(sid, ctx) {
    let card = await getCard(sid);
    if (!card || !card.url) {
      const got = await apiGet("/movie/data/v2/1/" + sid + "/hjm.ojbk", ctx);
      const mv = got.data && (got.data.movie || got.data);
      if (mv && mv.id) {
        if (isExcluded(mv, "")) throw err("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
        card = {
          title: mv.title || "", cover: mv.imgurl || "", url: mv.movieurl || "",
          urlSk: mv.movieurlSk || "", date: mv.creatTime || "", dur: mv.duration || "",
          marks: marksOf(mv), host: got.host,
        };
        await saveCard(sid, card);
      }
    }
    if (!card || !card.url) throw err("NOT_FOUND", SITE_NAME + "未找到播放地址，请返回列表重新打开");
    const text = String(card.title || "") + " " + (Array.isArray(card.marks) ? card.marks.join(" ") : String(card.marks || ""));
    if (EXCLUDED_WORDS.some((w) => text.indexOf(w) >= 0)) {
      const st = await loadState();
      exclState(st).ids[sid] = 1;
      await saveState();
      throw err("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    return card;
  }
  async function detailOf(id, ctx) {
    if (!/^\d+$/.test(id)) throw err("INVALID_ARGUMENT", SITE_NAME + "影片 ID 无效");
    const card = await cardOf(id, ctx);
    const date = dateText(parseTime(card.date));
    const marks = Array.isArray(card.marks) ? card.marks : [];
    const desc = (date ? "更新：" + date : "") + (marks.length ? (date ? "\n" : "") + marks.join(" ") : "");
    return makeDetail({
      id, title: card.title || id, cover: card.cover, line: card.host,
      date: card.date, duration: card.dur, description: desc, tags: marks,
      episodes: [{ id: "main", label: "正片", title: card.title || id }],
    });
  }
  async function resolveOf(params, ctx) {
    const sid = String(params.mediaId || "");
    if (!/^\d+$/.test(sid)) throw err("INVALID_ARGUMENT", SITE_NAME + "播放参数无效");
    const card = await cardOf(sid, ctx);
    const servers = [];
    if (card.url) servers.push({ id: "line1", label: "线路1", url: card.url });
    if (card.urlSk && card.urlSk !== card.url) servers.push({ id: "line2", label: "试看", url: card.urlSk }); // movieurlSk 实测仅 1 分片试看
    if (!servers.length) throw err("CONTENT_LOCKED", SITE_NAME + "该影片暂无播放源");
    const chosen = servers.filter((s) => s.id === params.serverId)[0] || servers[0];
    const referer = (card.host || DEFAULT_HOSTS[0]) + "/h5/";
    return {
      streams: [hlsStream(chosen.url, chosen.label, chosen.id, referer)],
      servers: servers.map((s) => ({ id: s.id, label: s.label })),
      durationSec: durationSecOf(card.dur),
    };
  }
  function matchUrlOf(url) {
    const m = /[?&](?:id|movieId)=(\d+)/.exec(url) || /\/movie\/(\d+)/.exec(url);
    return m ? { mediaId: m[1], episodeId: "main" } : null;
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
    async transformResource(params) {
      const data = params && params.data;
      if (!data || params.kind !== "image" || params.name !== "smcover") {
        return { data, contentType: params && params.contentType };
      }
      const key = "2019ysapp7527";
      const out = new Uint8Array(data);
      const n = Math.min(100, out.length);
      for (let i = 0; i < n; i++) out[i] ^= key.charCodeAt(i % key.length);
      let contentType = params.contentType || "image/jpeg";
      if (out.length > 4 && out[0] === 0x47 && out[1] === 0x49 && out[2] === 0x46) contentType = "image/gif";
      else if (out.length > 4 && out[0] === 0x89 && out[1] === 0x50) contentType = "image/png";
      else if (out.length > 12 && out[0] === 0x52 && out[1] === 0x49) contentType = "image/webp";
      else if (out.length > 2 && out[0] === 0xff && out[1] === 0xd8) contentType = "image/jpeg";
      return { data: out, contentType };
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

