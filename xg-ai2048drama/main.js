// 2048AI短剧 — 小果影视站源模块（API 1）
// 站方自称：浏览器标题「2048 AI短剧」、首页标题「麻豆传媒AI」、
// 描述「2048原创短剧」；TVBox 写源同站（mdcmai4.xyz）。
// 接口 mdaiapi.2346dv1m.work/api/v1（前端 baseURL 写死，无游客 token）：
//   /short-dramas?productId=1&sortBy=heat|latest&page=&size=  AI短剧列表
//   /short-dramas/{id}?productId=1                            短剧详情+分集
//   /videos?page=&size=&categoryId=&sortBy=                   视频分类列表
//   /videos/{id}、/videos/search?page=&size=&q=               视频详情/搜索
//   /categories?type=video                                    23 个视频分类
// 排除 9 个敏感分类：探花大神4 破解偷拍20 家庭乱伦23 清纯少女13
// 白虎少女18 白虎嫩妹22 AV-无码流出8 重口调教14 黑料吃瓜19
// （黑料整页均为泄露/偷拍标题，过滤后为空，故整类排除）；
// 保留 AI短剧热播/最新 + 14 个视频分类，共 16 个分类。被排除条目按 categoryId+标题/标签词在列表和搜索阶段
// 过滤，详情拒绝兜底。短剧分集在搜索里以 categoryId=29「成人短剧」出现，
// 按标题词过滤后保留单集。
// 封面：图床 madou.ymkizv84.work 全站 XOR 加密（前 100 字节，
// key="2020-zq3-888"，前端同款解密）。视频封面有明文代理
// /api/v1/image/proxy?path=&size=small（实测 4-17KB 明文 jpg），
// cover/coverUrl 给同一 http 代理直链、宿主自己拉图；短剧封面
// hr-ai/ 路径代理返回 502、无明文直链，必须声明 cover 能力，
// coverAddress 现抓原图 XOR 解密回 data URI（列表不预抓、结果缓存 7 天），
// cover 字段仍给 http 原图兼顾二改版。coverAddress 对明文代理封面
// 直接回 http 地址，不转 data URI，避免拖累本来能出的视频封面。
// 播放：videoUrl 多为相对路径或 madou 直链 m3u8（直链清单密钥是假地址
// http://domain/enc.key），必须经接口 /m3u8/proxy?path= 转发，代理清单
// 分片在 acfan.ymkizv84.work（auth_key 签名）、AES 密钥在
// gwbe.jw5cqzrc.work，均实测无 Referer 可取；resolveMedia 直给 hls。
// 自动换线：接口全挂时依次抓已验证同站域名（mdcmai4.xyz / 2048ai.vip /
// 2048ai.xyz / 2048ai1.com / h5.w0f50nmh.work / 2048ai3.com /
// 2048ai4.com，均为同一前端包）首页的 index JS，解析新 baseURL 接口
// 域名再试；串行总预算约 14 秒，活接口落盘排前。详情带更新日期
// （publishedAt）。分类/搜索失败返回空列表，不生成假条目。
// base64 手动实现，不用 atob/btoa/TextDecoder/unescape（宿主引擎可能没有）。

const SOURCE_NAME = "2048AI短剧";
const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const DEFAULT_API = "https://mdaiapi.2346dv1m.work/api/v1";
const DEFAULT_SITE = "https://mdcmai4.xyz";
const SITE_HOSTS = [
  "https://mdcmai4.xyz",
  "https://2048ai.vip",
  "https://2048ai.xyz",
  "https://2048ai1.com",
  "https://h5.w0f50nmh.work",
  "https://2048ai3.com",
  "https://2048ai4.com",
];
const IMG_HOST = "https://madou.ymkizv84.work";
const XOR_KEY = "2020-zq3-888";
const XOR_LEN = 100;

// 排除的视频分类 id（见文件头）；29 成人短剧为短剧分集，不在分类表里
const EXCLUDED_CATS = { 4: 1, 20: 1, 23: 1, 13: 1, 18: 1, 22: 1, 8: 1, 14: 1, 19: 1 };
const CATEGORIES = [
  ["drama-heat", "AI短剧热播", 0],
  ["drama-latest", "AI短剧最新", 0],
  ["c27", "每日更新", 27],
  ["c1", "国产自拍", 1],
  ["c6", "麻豆原创AI", 6],
  ["c10", "麻豆x性吧原创", 10],
  ["c9", "麻豆传媒", 9],
  ["c2", "AV-中文字幕", 2],
  ["c7", "91大神", 7],
  ["c25", "网黄原创", 25],
  ["c16", "网红主播", 16],
  ["c15", "直播大秀", 15],
  ["c21", "反差母狗", 21],
  ["c17", "媚黑母狗", 17],
  ["c24", "熟女偷情", 24],
  ["c28", "世界杯专栏", 28],
].map(([id, name, num]) => ({ id, name, num }));

const TITLE_BLOCK = /偷拍|探花|学生|校园|校花|萝莉|少女|嫩妹|幼女|未成年|初中|高中|高三|高考|小学|青少年|乱伦|迷奸|强奸|下药|泄密|泄露|换脸|流出|破解|私拍|厕拍|处女|破处|母子|父女|兄妹|姐弟|师生|公公|儿媳|岳母|人兽|猎奇|重口/;

function truncate(t, n) {
  const s = String(t == null ? "" : t).trim();
  const c = Array.from(s);
  return c.length <= n ? s : c.slice(0, n).join("") + "…";
}
function clean(s) {
  let out = String(s == null ? "" : s).replace(/<[^>]+>/g, " ");
  for (let i = 0; i < 2; i++) {
    out = out
      .replace(/&#x([0-9a-fA-F]+);/g, (m, h) => {
        const cp = parseInt(h, 16);
        return cp > 0 && cp < 0x110000 ? String.fromCodePoint(cp) : m;
      })
      .replace(/&#(\d+);/g, (m, d) => {
        const cp = Number(d);
        return cp > 0 && cp < 0x110000 ? String.fromCodePoint(cp) : m;
      })
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ");
  }
  return out.replace(/\s+/g, " ").trim();
}
function fmtDate(v) {
  const m = /(\d{4}-\d{2}-\d{2})/.exec(String(v == null ? "" : v));
  return m ? m[1] : "";
}
// 手动 base64 编码，不依赖 btoa / host.base64Encode（普通数组不可靠）
function b64Encode(bytes) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += chars.charAt(a >> 2);
    out += chars.charAt(((a & 3) << 4) | (b >> 4));
    out += i + 1 < bytes.length ? chars.charAt(((b & 15) << 2) | (c >> 6)) : "=";
    out += i + 2 < bytes.length ? chars.charAt(c & 63) : "=";
  }
  return out;
}
function bytesOf(body) {
  if (!body) return null;
  if (typeof body === "string") {
    const out = [];
    for (let i = 0; i < body.length; i++) out.push(body.charCodeAt(i) & 255);
    return out;
  }
  if (typeof body.length === "number") return Array.prototype.slice.call(body);
  return null;
}
function imgMime(b) {
  if (!b || b.length < 4) return "";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "image/gif";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46) return "image/webp";
  if (b[0] === 0x42 && b[1] === 0x4d) return "image/bmp";
  return "";
}

let stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  let s = {};
  try { const raw = host.loadState("state"); if (raw) s = JSON.parse(raw) || {}; } catch (e) {}
  stateCache = {
    api: typeof s.api === "string" && /^https:\/\//.test(s.api) ? s.api.replace(/\/$/, "") : DEFAULT_API,
    site: typeof s.site === "string" && /^https:\/\//.test(s.site) ? s.site.replace(/\/$/, "") : DEFAULT_SITE,
    cards: s.cards && typeof s.cards === "object" ? s.cards : {},
  };
  return stateCache;
}
function saveState() { try { host.saveState("state", JSON.stringify(stateCache)); } catch (e) {} }
function saveCard(sid, card) {
  const st = loadState();
  st.cards[sid] = card;
  const keys = Object.keys(st.cards);
  if (keys.length > 150) keys.slice(0, keys.length - 150).forEach((k) => delete st.cards[k]);
  saveState();
}

function rawGet(url, timeoutMs, binary) {
  const st = loadState();
  const res = host.fetch({
    method: "GET", url,
    headers: {
      "User-Agent": UA, Accept: "*/*", "Accept-Encoding": "identity",
      Referer: st.site + "/", Origin: st.site,
    },
    followRedirects: true, timeoutMs: timeoutMs || 6000, binary: !!binary,
  });
  return res || {};
}
function apiOnce(apiBase, path, timeoutMs) {
  const res = rawGet(apiBase + path, timeoutMs, false);
  const body = res.body != null ? String(res.body) : "";
  if (res.blocked || res.status < 200 || res.status >= 300 || !body) {
    throw new Error("http " + (res.blocked ? "blocked" : res.status));
  }
  const json = JSON.parse(body);
  if (!json || json.code !== 200 || json.data == null) {
    throw new Error((json && json.message) || ("code " + (json && json.code)));
  }
  return json.data;
}
// 接口全挂时抓同站域名首页 + index JS，解析新 baseURL 接口域名
function discoverApi(deadline) {
  const st = loadState();
  const sites = [st.site].concat(SITE_HOSTS.filter((h) => h !== st.site));
  for (const site of sites) {
    if (Date.now() > deadline - 1500) break;
    try {
      const home = rawGet(site + "/", Math.min(3500, deadline - Date.now()), false);
      const html = home.body != null ? String(home.body) : "";
      if (!html) continue;
      let m = /baseURL\s*:\s*"(https:\/\/[^"]+\/api\/v1)"/.exec(html);
      if (!m) {
        const entry = /\/assets\/index-[A-Za-z0-9_-]+\.js/.exec(html);
        if (!entry || Date.now() > deadline - 1000) continue;
        const jsRes = rawGet(site + entry[0], Math.min(4500, deadline - Date.now()), false);
        const js = jsRes.body != null ? String(jsRes.body) : "";
        m = /baseURL\s*:\s*"(https:\/\/[^"]+\/api\/v1)"/.exec(js) ||
            /"(https:\/\/[a-z0-9.-]+\/api\/v1)"/.exec(js);
      }
      if (m) return { api: m[1].replace(/\/$/, ""), site };
    } catch (e) {}
  }
  return null;
}
// 串行总预算约 14 秒：当前接口排最前，全挂抓站解析新接口再试一次
function apiGet(path) {
  const st = loadState();
  const deadline = Date.now() + 14000;
  let lastErr = null;
  try {
    return apiOnce(st.api, path, 6000);
  } catch (e) { lastErr = e; }
  if (Date.now() < deadline - 2000) {
    const found = discoverApi(deadline - 2500);
    if (found && (found.api !== st.api || found.site !== st.site)) {
      try {
        // 先换 Referer/Origin 到发现的活站点，否则接口按来源域名 403
        st.site = found.site;
        const data = apiOnce(found.api, path, Math.max(1500, deadline - Date.now()));
        st.api = found.api; saveState();
        return data;
      } catch (e) { lastErr = e; }
    }
  }
  throw new Error(SOURCE_NAME + "接口打不开：" + String((lastErr && lastErr.message) || lastErr).slice(0, 60));
}

function isBlocked(title, tags, categoryId, categoryName) {
  if (categoryId != null && EXCLUDED_CATS[Number(categoryId)]) return true;
  const text = [title || "", categoryName || "",
    Array.isArray(tags) ? tags.join("#") : (tags || "")].join(" ");
  return TITLE_BLOCK.test(clean(text));
}
// 封面路径归一：madou/cloudfront 直链或相对路径 -> 纯路径
function coverPathOf(raw) {
  let s = String(raw || "").trim().split("@")[0];
  if (!s) return "";
  const m = /^https?:\/\/(?:madou|madou-test)\.ymkizv84\.work\/(.+)$/i.exec(s) ||
            /^https?:\/\/[a-z0-9]+\.cloudfront\.net\/(.+)$/i.exec(s);
  if (m) return m[1].split("?")[0];
  if (/^https?:\/\//i.test(s)) return "";
  return s.replace(/^\//, "").split("?")[0];
}
function coverFields(raw) {
  const path = coverPathOf(raw);
  if (!path) {
    const url = /^https?:\/\//i.test(String(raw || "")) ? String(raw).split("@")[0] : "";
    return { cover: url, coverUrl: url, poster: url };
  }
  if (path.indexOf("hr-ai/") === 0) {
    // 短剧封面无明文代理：cover 给 http 原图（zbv 绕空图缓存），
    // 宿主下载解密失败后走 coverAddress XOR 解密
    const url = IMG_HOST + "/" + path + "?zbv=100";
    return { cover: url, coverUrl: url, poster: url };
  }
  const url = loadState().api + "/image/proxy?path=" + encodeURIComponent(path) + "&size=small";
  return { cover: url, coverUrl: url, poster: url };
}
function playUrlOf(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  const st = loadState();
  if (s.indexOf("/api/v1/m3u8/proxy") === 0) {
    return st.api.replace(/\/api\/v1$/, "") + s;
  }
  const m = /^https?:\/\/(?:madou|madou-test)\.ymkizv84\.work\/(.+\.m3u8(?:\?.*)?)$/i.exec(s);
  if (m) return st.api + "/m3u8/proxy?path=" + encodeURIComponent(m[1].split("?")[0]);
  if (/^https?:\/\//i.test(s)) return s;
  return st.api + "/m3u8/proxy?path=" + encodeURIComponent(s.replace(/^\//, "").split("?")[0]);
}
function durationText(sec) {
  const n = Number(sec) || 0;
  if (!n) return "";
  const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = Math.floor(n % 60);
  const p = (x) => (x < 10 ? "0" : "") + x;
  return h ? h + ":" + p(m) + ":" + p(s) : m + ":" + p(s);
}

function dramaToItem(it, categoryName) {
  const sid = "d" + String(it.id);
  const title = truncate(clean(it.title), 512);
  const date = fmtDate(it.publishedAt);
  const cover = coverFields(it.coverUrl);
  const eps = Number(it.episodeCount) || 1;
  saveCard(sid, { title, cover: cover.cover, date, cat: categoryName || "AI短剧", eps });
  return {
    id: host.dramaId(sid), source: host.source, sourceId: sid,
    title, name: title, desc: "", intro: "",
    cover: cover.cover, coverUrl: cover.coverUrl, poster: cover.poster,
    channelName: SOURCE_NAME, categoryName: categoryName || "AI短剧",
    remark: "全" + eps + "集" + (date ? " · " + date : ""),
    totalEpisode: eps, episodeCount: eps,
  };
}
function videoToItem(it, categoryName) {
  const sid = "v" + String(it.id);
  const title = truncate(clean(it.title), 512);
  const date = fmtDate(it.publishedAt || it.updatedAt);
  const cover = coverFields(it.coverUrl);
  const cat = categoryName || clean(it.categoryName || "");
  saveCard(sid, { title, cover: cover.cover, date, cat, eps: 1 });
  const dur = durationText(it.durationSec);
  return {
    id: host.dramaId(sid), source: host.source, sourceId: sid,
    title, name: title, desc: "", intro: "",
    cover: cover.cover, coverUrl: cover.coverUrl, poster: cover.poster,
    channelName: SOURCE_NAME, categoryName: cat,
    remark: dur ? dur + (date ? " · " + date : "") : date,
    totalEpisode: 1, episodeCount: 1,
  };
}
function categoryOf(category) {
  let key = category;
  if (key && typeof key === "object") key = key.id || key.name || "";
  key = String(key == null ? "" : key).trim();
  if (!key || key === "全部" || key.toLowerCase() === "all") return CATEGORIES[0];
  return CATEGORIES.filter((c) => c.id === key || c.name === key || String(c.num) === key)[0] || CATEGORIES[0];
}
function validCategory(category) {
  if (category == null || category === "") return true;
  let key = category;
  if (key && typeof key === "object") key = key.id || key.name || "";
  key = String(key).trim();
  if (!key || key === "全部" || key.toLowerCase() === "all") return true;
  return CATEGORIES.some((c) => c.id === key || c.name === key || String(c.num) === key);
}
// 短剧封面现抓 XOR 解密回 data URI，缓存 7 天；明文封面不走这里
function decryptedCoverDataUri(path) {
  const key = "coverdata:" + path;
  try {
    const hit = host.cacheGet(key);
    if (hit && hit.indexOf("data:") === 0) return hit;
  } catch (e) {}
  const res = rawGet(IMG_HOST + "/" + path, 8000, true);
  const bytes = bytesOf(res && res.body);
  if (!bytes || bytes.length < 100) return "";
  let mime = imgMime(bytes);
  if (!mime) {
    const n = Math.min(XOR_LEN, bytes.length);
    for (let i = 0; i < n; i++) bytes[i] ^= XOR_KEY.charCodeAt(i % XOR_KEY.length);
    mime = imgMime(bytes);
  }
  if (!mime) return "";
  const dataUri = "data:" + mime + ";base64," + b64Encode(bytes);
  try { host.cacheSet(key, dataUri, 7 * 24 * 3600 * 1000); } catch (e) {}
  return dataUri;
}

module.exports = {
  validCategory,

  categories() {
    return CATEGORIES.map((c) => ({ id: c.id, name: c.name }));
  },

  catalogPage(page, category) {
    const p = Math.max(1, Number(page) || 1);
    const cat = categoryOf(category);
    try {
      if (cat.id === "drama-heat" || cat.id === "drama-latest") {
        const sort = cat.id === "drama-latest" ? "latest" : "heat";
        const data = apiGet("/short-dramas?productId=1&sortBy=" + sort + "&page=" + p + "&size=24");
        const items = (data.items || []).filter((it) => it && it.id && !isBlocked(it.title, it.tags, null, ""));
        return {
          items: items.map((it) => dramaToItem(it, cat.name)),
          hasMore: data.totalPages ? p < data.totalPages : items.length >= 12,
        };
      }
      const data = apiGet("/videos?page=" + p + "&size=24&categoryId=" + cat.num + "&sortBy=latest");
      const items = (data.items || []).filter((it) =>
        it && it.id && !isBlocked(it.title, it.tags, it.categoryId, it.categoryName));
      return {
        items: items.map((it) => videoToItem(it, cat.name)),
        hasMore: data.totalPages ? p < data.totalPages : items.length >= 12,
      };
    } catch (e) {
      return { items: [], hasMore: false };
    }
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    const p = Math.max(1, Number(page) || 1);
    try {
      const data = apiGet("/videos/search?page=" + p + "&size=24&q=" + encodeURIComponent(kw));
      const items = (data.items || []).filter((it) =>
        it && it.id && !isBlocked(it.title, it.tags, it.categoryId, it.categoryName));
      return {
        items: items.map((it) => videoToItem(it, "")),
        hasMore: data.totalPages ? p < data.totalPages : items.length >= 12,
      };
    } catch (e) {
      return { items: [], hasMore: false };
    }
  },

  detail(sourceId) {
    const sid = String(sourceId || "").trim();
    const m = /^([dv])(\d+)$/.exec(sid);
    if (!m) throw new Error(SOURCE_NAME + "影片 ID 无效，请返回列表刷新");
    const saved = loadState().cards[sid] || {};
    if (saved.title && TITLE_BLOCK.test(saved.title)) {
      throw new Error("该内容属于不提供的分类，请换一篇");
    }
    const st = loadState();
    if (m[1] === "d") {
      const data = apiGet("/short-dramas/" + m[2] + "?productId=1");
      if (isBlocked(data.title, data.tags, null, "")) {
        throw new Error("该内容属于不提供的分类，请换一篇");
      }
      const title = truncate(clean(data.title) || saved.title || sid, 512);
      const date = fmtDate(data.publishedAt) || saved.date || "";
      const cover = coverFields(data.coverUrl);
      const episodes = (data.episodes || []).slice()
        .sort((a, b) => (Number(a.episodeNo) || 0) - (Number(b.episodeNo) || 0));
      const chapters = [];
      episodes.forEach((ep, i) => {
        const url = playUrlOf(ep && ep.videoUrl);
        if (!url) return;
        const no = Number(ep.episodeNo) || (i + 1);
        chapters.push({
          id: host.chapterId(sid, String(no)), source: host.source,
          title: "第" + no + "集", currentEpisode: no,
          videoUrl: url, pageUrl: st.site + "/", referer: st.site + "/",
        });
      });
      if (!chapters.length) throw new Error(SOURCE_NAME + "暂无可播集数，请刷新重试");
      const parts = [];
      if (date) parts.push("更新：" + date);
      parts.push("分类：AI短剧 · 全" + chapters.length + "集" +
        (data.rating ? " · 评分 " + data.rating : ""));
      const intro = clean(data.description);
      if (intro && intro !== title) parts.push(intro);
      const desc = parts.join("\n");
      saveCard(sid, { title, cover: cover.cover, date, cat: "AI短剧", eps: chapters.length });
      return {
        drama: {
          id: host.dramaId(sid), source: host.source, sourceId: sid,
          title, name: title, desc, intro: desc,
          cover: cover.cover, coverUrl: cover.coverUrl, poster: cover.poster,
          channelName: SOURCE_NAME, categoryName: "AI短剧",
          remark: "全" + chapters.length + "集" + (date ? " · " + date : ""),
          totalEpisode: chapters.length, episodeCount: chapters.length,
        },
        chapters,
      };
    }
    const data = apiGet("/videos/" + m[2]);
    if (isBlocked(data.title, data.tags, data.categoryId, data.categoryName)) {
      throw new Error("该内容属于不提供的分类，请换一篇");
    }
    const title = truncate(clean(data.title) || saved.title || sid, 512);
    const date = fmtDate(data.publishedAt || data.updatedAt) || saved.date || "";
    const cover = coverFields(data.coverUrl);
    const url = playUrlOf(data.videoUrl);
    if (!url) throw new Error(SOURCE_NAME + "暂无播放地址，请刷新重试");
    const parts = [];
    if (date) parts.push("更新：" + date);
    const catName = clean(data.categoryName || saved.cat || "");
    if (catName) parts.push("分类：" + catName +
      (durationText(data.durationSec) ? " · 时长 " + durationText(data.durationSec) : ""));
    const intro = clean(data.description);
    if (intro && intro !== title) parts.push(intro);
    const desc = parts.join("\n");
    saveCard(sid, { title, cover: cover.cover, date, cat: catName, eps: 1 });
    return {
      drama: {
        id: host.dramaId(sid), source: host.source, sourceId: sid,
        title, name: title, desc, intro: desc,
        cover: cover.cover, coverUrl: cover.coverUrl, poster: cover.poster,
        channelName: SOURCE_NAME, categoryName: catName,
        remark: date, totalEpisode: 1, episodeCount: 1,
      },
      chapters: [{
        id: host.chapterId(sid, "1"), source: host.source,
        title: "正片", currentEpisode: 1,
        videoUrl: url, pageUrl: st.site + "/", referer: st.site + "/",
      }],
    };
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    const url = String(chapter.videoUrl || "");
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "播放地址无效，请刷新详情");
    const st = loadState();
    return {
      url,
      type: /\.m3u8(?:$|[?#&])/i.test(url) || url.indexOf("/m3u8/proxy") >= 0 ? "hls" : undefined,
      referer: st.site + "/",
      headers: { "User-Agent": UA, Referer: st.site + "/", Origin: st.site },
      parser: false,
    };
  },

  // 只有短剧 hr-ai 加密封面走解密；视频明文代理封面直接回 http 地址
  coverAddress(drama, sourceId) {
    let cover = "";
    if (typeof drama === "string") cover = drama;
    else if (drama) cover = drama.cover || drama.coverUrl || drama.poster || "";
    if (!cover && sourceId) {
      const saved = loadState().cards[String(sourceId)];
      if (saved) cover = saved.cover || "";
    }
    if (!cover) return "";
    if (String(cover).indexOf("data:") === 0) return String(cover);
    const path = coverPathOf(String(cover).replace(/([?&])zbv=\d+&?/, "$1").replace(/[?&]$/, ""));
    if (path && path.indexOf("hr-ai/") === 0) {
      try { return decryptedCoverDataUri(path) || cover; } catch (e) { return cover; }
    }
    return cover;
  },
};
