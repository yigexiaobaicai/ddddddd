// 噜噜视频 — 小果影视站源模块（模块 API 1）
// Vue SPA 站（0z5.0z54a6l.com:50000，渠道 lldydh），接口 /api/v2/* 与
// /api-user/v2/*，响应 data 为 base64url + XOR(key) 加密 JSON，插件内解码。
// 列表/分类/搜索/详情免登录；播放与图片签名需游客 token
// （login/fingerprint 指纹注册，落盘复用，401 重注册一次）。
// 分类：最新/热门 + 吃瓜/国产/麻豆/传媒/欧美/AV无码/AV中字/三级/动漫；
// AI换脸、探花分类不放，敏感标题/标签在列表和搜索阶段过滤，详情拒绝兜底。
// 封面 .enc 为 AES-256-CBC 加密图。v1.0.3/v1.0.4 真机诊断 coverCalls
// 71、回 data URI 仍空白，宿主不认 data URI 封面，封面止损：正式版
// v1.0.5 恢复笔盒直链（cover/coverUrl 同一 http 原图、不预抓、不声明
// cover），等小果正式版自带封面解密再启用。
// 播放 play/url 现取签名 m3u8 路径，拼视频 CDN 域名，须带站点 Referer；
// 自动/720p/480p 多章节。详情简介显示更新日期。
// 自动换线：接口域名逐个试，全挂抓备用入口页解析 __API_URLS__ 新接口域名，
// 成功线路与渠道配置（接口/视频CDN）落盘记住。

const SOURCE_NAME = "噜噜视频";
const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const CHANNEL = "lldydh";
const SITE = "https://0z5.0z54a6l.com:50000";
const DEFAULT_APIS = [
  "https://920xs.xn--xlq56d.xn--fiqs8s",
  "https://owq.owq7o8l.com:51000",
  "https://v1v.v1vzt7k.com:51000",
  "https://hbb.hbbu8bm.com:51000",
  "https://oql.oqlgw7z.com:51111",
  "https://wdu.wdu1d53.com:51111",
  "https://5xm.5xmgcp0.com:51111",
];
const DEFAULT_VIDEO_CDNS = [
  "https://dnxs2.xn--xlq56d.xn--fiqs8s",
  "https://y82.y82q2r6.com:51888",
  "https://17p.17p3dy4.com:51888",
  "https://bi9.bi9tnv7.com:51888",
  "https://kdu.kdu8maa.com:51666",
  "https://3xd.3xdmjzc.com:51666",
  "https://4aa.4aadvez.com:51666",
];
const IMAGE_CDNS = [
  "https://poxmsbt.xn--zwwa014be7a.xn--fiqs8s",
  "https://bmxsh.xn--qbyw43d.cn",
];
const BOOKMARKS = [
  "https://rbo.rbotgl.com:52000",
  "https://3is.3isl0n.com:51111",
  "https://e50.e50szr.com:51000",
  "https://0z5.0z54a6l.com:50000",
];
const CATEGORIES = [
  ["latest", "最新"], ["hot", "热门"], ["cate:1", "吃瓜"], ["cate:2", "国产"],
  ["cate:11", "麻豆"], ["cate:4", "传媒"], ["cate:5", "欧美"],
  ["cate:3", "AV无码"], ["cate:9", "AV中字"], ["cate:8", "三级"], ["cate:7", "动漫"],
].map(([id, name]) => ({ id, name }));
const BLOCK_LABELS = { "6": 1, "10": 1 }; // AI换脸、探花
const TITLE_BLOCK = /偷拍|探花|学生|校园|校花|萝莉|乱伦|迷奸|强奸|下药|破处|未成年|私拍|泄密|流出|处女|少女|幼女|初中|高中|小学|母子|父女|兄妹|姐弟|师生|猎奇|重口|人兽|AI换脸|换脸|厕拍|约炮|外围|空降|青少年/;

function truncate(t, n) { const s = String(t == null ? "" : t).trim(); const c = Array.from(s); return c.length <= n ? s : c.slice(0, n).join("") + "…"; }
function clean(s) {
  return String(s == null ? "" : s).replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (m, d) => String.fromCharCode(Number(d)))
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim();
}
function fmtDate(v) {
  const m = /(\d{4}-\d{2}-\d{2})/.exec(String(v || ""));
  return m ? m[1] : "";
}
function utf8Bytes(str) {
  // 手动 UTF-8 编码，不依赖 unescape
  const s = String(str);
  const out = [];
  for (let i = 0; i < s.length; i++) {
    let cp = s.charCodeAt(i);
    if (cp >= 0xd800 && cp < 0xdc00 && i + 1 < s.length) {
      const lo = s.charCodeAt(i + 1);
      if (lo >= 0xdc00 && lo < 0xe000) { cp = 0x10000 + ((cp - 0xd800) << 10) + (lo - 0xdc00); i++; }
    }
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
  }
  return out;
}
function utf8String(bytes) {
  // 手动 UTF-8 解码：宿主 JS 引擎（Goja）无 atob/escape 等浏览器全局函数，
  // v1.0.1 真机 raw=0 即 atob 缺失导致响应解码为空，电脑模拟有 atob 故正常。
  let out = "";
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i] & 255;
    if (b < 0x80) { out += String.fromCharCode(b); i += 1; }
    else if (b >= 0xc2 && b < 0xe0 && i + 1 < bytes.length) {
      out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f)); i += 2;
    } else if (b >= 0xe0 && b < 0xf0 && i + 2 < bytes.length) {
      out += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f)); i += 3;
    } else if (b >= 0xf0 && b < 0xf5 && i + 3 < bytes.length) {
      let cp = ((b & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f);
      cp -= 0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff)); i += 4;
    } else { out += String.fromCharCode(b); i += 1; }
  }
  return out;
}
function b64UrlDecode(text) {
  // 手动 base64 解码，不依赖 atob（宿主引擎没有）
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const t = String(text || "").replace(/[\r\n\s]+/g, "").replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  const out = [];
  let buf = 0, bits = 0;
  for (let i = 0; i < t.length; i++) {
    const v = chars.indexOf(t.charAt(i));
    if (v < 0) continue;
    buf = (buf << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); }
  }
  return out;
}
// 响应 data/key XOR 解码（可嵌套）
function xorDecode(obj, depth) {
  if (depth > 8 || obj == null) return obj;
  if (typeof obj === "object" && !Array.isArray(obj) &&
      typeof obj.key === "string" && obj.key && typeof obj.data === "string") {
    const raw = b64UrlDecode(obj.data);
    const key = utf8Bytes(obj.key);
    const plain = raw.map((b, i) => b ^ key[i % key.length]);
    let inner;
    try { inner = JSON.parse(utf8String(plain)); } catch (e) { inner = utf8String(plain); }
    inner = xorDecode(inner, depth + 1);
    if (Object.prototype.hasOwnProperty.call(obj, "code"))
      return Object.assign({}, obj, { data: inner });
    return inner;
  }
  if (Array.isArray(obj)) return obj.map((x) => xorDecode(x, depth + 1));
  if (typeof obj === "object") {
    const out = {};
    for (const k of Object.keys(obj)) out[k] = xorDecode(obj[k], depth + 1);
    return out;
  }
  return obj;
}
function bytesOf(body) {
  if (!body) return null;
  if (typeof body === "string") {
    const out = [];
    for (let i = 0; i < body.length; i++) out.push(body.charCodeAt(i) & 255);
    return out;
  }
  if (typeof body.length === "number") return body;
  return null;
}

let stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  let s = {};
  try { const raw = host.loadState("state"); if (raw) s = JSON.parse(raw) || {}; } catch (e) {}
  stateCache = {
    apis: (() => { const a = Array.isArray(s.apis) && s.apis.length ? s.apis.slice() : DEFAULT_APIS.slice();
      const i = a.indexOf(DEFAULT_APIS[0]); if (i > 0) { a.splice(i, 1); a.unshift(DEFAULT_APIS[0]); } return a; })(),
    videoCdns: Array.isArray(s.videoCdns) && s.videoCdns.length ? s.videoCdns : DEFAULT_VIDEO_CDNS.slice(),
    token: typeof s.token === "string" ? s.token : "",
    refreshToken: typeof s.refreshToken === "string" ? s.refreshToken : "",
    fingerprint: typeof s.fingerprint === "string" && s.fingerprint ? s.fingerprint : "",
    cards: s.cards && typeof s.cards === "object" ? s.cards : {},
  };
  return stateCache;
}
function saveState() { try { host.saveState("state", JSON.stringify(stateCache)); } catch (e) {} }
function fingerprint() {
  const st = loadState();
  if (!st.fingerprint) {
    let h = "";
    for (let i = 0; i < 64; i++) h += "0123456789abcdef"[Math.floor(Math.random() * 16)];
    st.fingerprint = h; saveState();
  }
  return st.fingerprint;
}

function rawFetch(method, url, headers, body, timeoutMs, binary) {
  return host.fetch({
    method, url, headers, body,
    followRedirects: true, timeoutMs: timeoutMs || 6000, binary: !!binary,
  }) || {};
}
function apiOnce(base, method, path, params, body, token, timeoutMs) {
  const qs = Object.assign({ channel: CHANNEL }, params || {});
  const query = Object.keys(qs).map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(qs[k])).join("&");
  const headers = { "User-Agent": UA, Accept: "application/json", Referer: SITE + "/" };
  if (token) headers.Authorization = "Bearer " + token;
  let payload;
  if (method === "POST") {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body || {});
  }
  const res = rawFetch(method, base + path + "?" + query, headers, payload, timeoutMs || 6000);
  const text = res.body != null ? String(res.body) : "";
  if (res.blocked || res.status < 200 || res.status >= 300 || !text)
    throw new Error("http " + (res.blocked ? "blocked" : res.status));
  return xorDecode(JSON.parse(text), 0);
}
function login(base) {
  const json = apiOnce(base, "POST", "/api-user/v2/login/fingerprint", null,
    { channel: CHANNEL, fingerPrint: fingerprint() }, "", 8000);
  const data = json && json.data;
  if (!data || !data.accessToken) throw new Error("游客注册失败");
  const st = loadState();
  st.token = String(data.accessToken);
  st.refreshToken = String(data.refreshToken || "");
  saveState();
  return st.token;
}
// 备用入口页解析 __API_URLS__（base64+XOR 内嵌接口域名表）
function discoverApis(deadline) {
  for (const site of BOOKMARKS) {
    if (Date.now() > deadline) break;
    try {
      const res = rawFetch("GET", site + "/home?fulionelu", { "User-Agent": UA }, null, 5000);
      const html = res.body != null ? String(res.body) : "";
      const m = /atob\("([A-Za-z0-9+/=]+)"\)[\s\S]{0,200}?encode\("([^"]+)"\)/.exec(html);
      if (!m) continue;
      const raw = b64UrlDecode(m[1]);
      const key = utf8Bytes(m[2]);
      const urls = JSON.parse(utf8String(raw.map((b, i) => b ^ key[i % key.length])));
      if (Array.isArray(urls) && urls.length)
        return urls.filter((u) => /^https:\/\//.test(String(u)));
    } catch (e) {}
  }
  return [];
}
// 总预算约 14 秒：接口域名逐个试，成功排最前落盘；全挂抓入口页换新域名再试
function api(method, path, params, body, needAuth) {
  const st = loadState();
  const deadline = Date.now() + 13000;
  let lastErr = null;
  const attempt = (base) => {
    let token = needAuth ? st.token : "";
    if (needAuth && !token) token = login(base);
    let json = apiOnce(base, method, path, params, body, token,
      Math.max(2500, Math.min(4500, deadline - Date.now())));
    if (needAuth && json && (json.code === 401 || json.code === 403)) {
      st.token = ""; saveState();
      token = login(base);
      json = apiOnce(base, method, path, params, body, token,
        Math.max(2500, Math.min(4500, deadline - Date.now())));
    }
    return json;
  };
  const bases = st.apis.slice();
  for (const base of bases) {
    if (Date.now() > deadline) break;
    try {
      const json = attempt(base);
      if (json && json.code === 200) {
        if (st.apis[0] !== base) {
          st.apis = [base].concat(st.apis.filter((x) => x !== base));
          saveState();
        }
        return json.data;
      }
      lastErr = new Error((json && json.message) || ("code " + (json && json.code)));
      if (json && json.code !== 404 && json.code !== 51) break;
    } catch (e) { lastErr = e; }
  }
  if (Date.now() < deadline) {
    const fresh = discoverApis(deadline).filter((u) => bases.indexOf(u) < 0);
    for (const base of fresh.slice(0, 3)) {
      if (Date.now() > deadline) break;
      try {
        const json = attempt(base);
        if (json && json.code === 200) {
          st.apis = [base].concat(st.apis.filter((x) => x !== base));
          saveState();
          // 顺带刷新渠道配置里的视频 CDN
          try {
            const cfg = apiOnce(base, "GET", "/api/v2/home/public/aed/site/channel", null, null, "", 5000);
            const cdns = cfg && cfg.data && cfg.data.videoUrlCdns;
            if (Array.isArray(cdns) && cdns.length) { st.videoCdns = cdns; saveState(); }
          } catch (e) {}
          return json.data;
        }
      } catch (e) { lastErr = e; }
    }
  }
  throw new Error(SOURCE_NAME + "接口打不开：" + String(lastErr && lastErr.message || lastErr).slice(0, 60));
}

function isBlocked(it) {
  if (!it) return true;
  const labels = String(it.label || "").split(",");
  if (labels.some((x) => BLOCK_LABELS[x.trim()])) return true;
  const text = [it.title, it.labelTitles, it.classifyTitles].join(" ");
  return TITLE_BLOCK.test(clean(text));
}
function coverUrlOf(thumb) {
  const t = String(thumb || "").trim();
  if (!t) return "";
  if (/^https?:\/\//i.test(t)) return t;
  return IMAGE_CDNS[0] + "/bucket-01" + (t.charAt(0) === "/" ? t : "/" + t);
}
function itemToDrama(it, categoryName) {
  const vid = String(it.id);
  const cover = coverUrlOf(it.thumb);
  const date = fmtDate(it.createdAt);
  const title = truncate(clean(it.title), 512);
  const drama = {
    id: host.dramaId(vid), source: host.source, sourceId: vid,
    title, name: title, desc: "", intro: "",
    cover, coverUrl: cover,
    channelName: SOURCE_NAME, categoryName: categoryName || clean(it.labelTitles || ""),
    remark: date, totalEpisode: 1,
  };
  const st = loadState();
  st.cards[vid] = { title, cover, date, label: clean(it.labelTitles || "") };
  const keys = Object.keys(st.cards);
  if (keys.length > 120) delete st.cards[keys[0]];
  return drama;
}
function listOf(data) { return data && Array.isArray(data.list) ? data.list : []; }
function categoryOf(category) {
  let key = category;
  if (key && typeof key === "object") key = key.id || key.name || "";
  key = String(key == null ? "" : key).trim();
  return CATEGORIES.filter((c) => c.id === key || c.name === key)[0] || CATEGORIES[0];
}
function validCategory(category) {
  if (category == null || category === "") return true;
  let key = category;
  if (key && typeof key === "object") key = key.id || key.name || "";
  key = String(key).trim();
  if (!key || key === "全部" || key === "all") return true;
  return CATEGORIES.some((c) => c.id === key || c.name === key);
}
module.exports = {
  validCategory,
  categories() { return CATEGORIES.map((c) => ({ id: c.id, name: c.name })); },

  catalogPage(page, category) {
    const p = Math.max(1, Number(page) || 1);
    const cat = categoryOf(category || "latest");
    const params = { page: p, limit: 24, videoType: "long" };
    if (cat.id === "latest") params.type = "last";
    else if (cat.id === "hot") { params.type = "hot"; params.typeId = 0; }
    else { params.type = "cate"; params.typeId = cat.id.split(":")[1]; }
    const data = api("GET", "/api/v2/home/public/video/list", params, null, false);
    const raw = listOf(data);
    const items = raw.filter((it) => it && it.id && !isBlocked(it));
    const dramas = items.map((it) => itemToDrama(it, cat.name));
    saveState();
    return {
      items: dramas,
      hasMore: Number(data && data.total) > p * 24 || items.length >= 12,
    };
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    const p = Math.max(1, Number(page) || 1);
    const data = api("GET", "/api/v2/home/public/video/search",
      { keyword: kw, page: p, limit: 24, videoType: "long" }, null, false);
    const items = listOf(data).filter((it) => it && it.id && !isBlocked(it));
    const dramas = items.map((it) => itemToDrama(it, ""));
    saveState();
    return {
      items: dramas,
      hasMore: Number(data && data.total) > p * 24 || items.length >= 12,
    };
  },

  detail(sourceId) {
    const sid = String(sourceId || "").trim();
    if (!/^\d+$/.test(sid)) throw new Error(SOURCE_NAME + "影片 ID 无效，请返回列表刷新");
    const saved = loadState().cards[sid] || {};
    if (TITLE_BLOCK.test(String(saved.title || ""))) throw new Error("该内容属于不提供的分类，请换一篇");
    const info = api("GET", "/api/v2/home/public/video/long/detail", { id: sid }, null, false);
    if (!info || !info.id) throw new Error(SOURCE_NAME + "详情加载失败，请刷新重试");
    if (isBlocked(info)) throw new Error("该内容属于不提供的分类，请换一篇");
    const title = truncate(clean(info.title) || saved.title || sid, 512);
    const date = fmtDate(info.createdAt) || saved.date || "";
    const cover = coverUrlOf(info.thumb) || saved.cover || "";
    const st = loadState();
    st.cards[sid] = { title, cover, date, label: clean(info.labelTitles || "") };
    saveState();
    const tags = clean(info.classifyTitles || "").split(",").map(clean).filter(Boolean);
    const descParts = [];
    if (date) descParts.push("更新：" + date);
    if (clean(info.content)) descParts.push(clean(info.content));
    if (tags.length) descParts.push("标签：" + tags.join("、"));
    const desc = descParts.join("\n");
    const drama = {
      id: host.dramaId(sid), source: host.source, sourceId: sid,
      title, name: title, desc, intro: desc,
      cover, coverUrl: cover,
      channelName: SOURCE_NAME, categoryName: clean(info.labelTitles || ""),
      remark: date, totalEpisode: 1, episodeCount: 1,
    };
    const chapters = [
      ["720p", "720p 线路1"], ["master", "自动 线路1"],
      ["720p2", "720p 线路2"], ["480p", "480p 线路1"],
    ].map(([variant, label], i) => ({
      id: host.chapterId(sid, String(i + 1)), source: host.source,
      title: label, currentEpisode: 1,
      videoUrl: "lulu:" + sid + ":" + variant,
      pageUrl: SITE + "/video/" + sid, referer: SITE + "/",
    }));
    return { drama, chapters };
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    const url0 = String(chapter.videoUrl || "");
    let url = url0;
    if (url0.indexOf("lulu:") === 0) {
      const parts = url0.split(":");
      const data = api("GET", "/api/v2/home/user/video/play/url", { id: parts[1] }, null, true);
      const variant = parts[2] || "720p";
      const rel = variant === "master" ? data && data.masterUrl
        : variant === "480p" ? data && data.p480Url
        : data && data.p720Url;
      if (!rel) throw new Error(SOURCE_NAME + "未取到播放地址，请刷新详情重试");
      const cdns = loadState().videoCdns;
      const cdn = variant === "720p2" && cdns[1] ? cdns[1] : cdns[0];
      url = /^https?:\/\//i.test(rel) ? rel : cdn + rel;
    }
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "未取到播放地址，请刷新详情重试");
    return {
      url, type: "hls",
      referer: SITE + "/",
      headers: { "User-Agent": UA, Referer: SITE + "/" },
      parser: false,
    };
  },


};
