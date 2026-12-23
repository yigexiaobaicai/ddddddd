// 短剧聚合 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 djjh.js（单文件直导入）。
// 由小果短剧聚合 v1.0.4 转写：橙子短剧 + 禁果短剧双站聚合，
// 两站各自游客鉴权（token 落盘缓存）、分类/搜索合并、详情多集、
// 播放走各站 playback 接口。mature=false。内容脱敏沿用原插件
// 关键词表：命中标题/简介/标签的条目在列表与搜索阶段直接丢弃，
// 详情拒绝兜底。封面为两站直链 ImageRef（带 UA/Referer）。

const SITE_CZ = "https://czfxa.com";
const API_CZ = "https://api.cztvapp.com/api/v1";
const UA_CZ =
  "Mozilla/5.0 (Linux; Android 13; SM-S9080) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";
const CATS_CZ = [
  ["0183979e-f639-42be-921e-9b03f5f8df0a", "AI短剧"],
  ["72203b87-ebd8-45ef-b9d0-163ab538859b", "AI漫剧"],
  ["c140726b-0c62-4e64-a260-032854c71f40", "AI魔改"],
];
const SITE_JG = "https://jinguoduanju.app";
const API_JG = "https://jinguoduanju.app/api/v1";
const UA_JG =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 " +
  "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const CATS_JG = [
  ["latest", "最新上线"],
  ["heat", "热度排行"],
  ["landing", "精选推荐"],
  ["nav_2", "全部短剧"],
  ["nav_7", "原创精品"],
  ["nav_3", "单体作品"],
  ["nav_6", "动漫改编"],
  ["nav_5", "影视改编"],
];
const LIMIT = 20;

export const meta = {
  id: "djjh",
  name: "短剧聚合",
  version: "1.0.0",
  protocol: 1,
  description: "短剧聚合（橙子+禁果双站）· 12 分类 · 搜索 · 多集播放",
  kind: "source",
  mature: false,
  linkDomains: ["czfxa.com", "api.cztvapp.com", "jinguoduanju.app"],
  defaultHeaders: { "User-Agent": UA_CZ, Referer: SITE_CZ + "/" },
  timeouts: { read: 25, playback: 30 },
};

// 内容脱敏（与原小果插件等价，命中即丢弃条目）
const BLOCK_KW = [
  "幼女", "幼齿", "萝莉", "未成年", "小学生", "中学生", "儿童", "小孩子", "女童", "男童",
  "正太", "少男", "童装", "稚嫩", "学生妹", "幼态", "童颜", "萝莉控", "幼幼", "幼交",
  "强奸", "轮奸", "迷奸", "下药", "迷药", "迷晕", "昏迷", "捡尸", "偷拍", "偷窥",
  "针孔", "试衣间", "更衣室", "厕所偷", "迷魂", "催情", "春药", "听话水", "乖乖水",
  "非自愿", "强上", "强暴", "霸王硬上弓",
  "乱伦", "母子", "父女", "兄妹", "姐弟", "近亲",
  "兽交", "人兽", "动物交", "兽奸",
  "门事件", "艳照门", "艳照",
  "鸡巴", "肉棒", "阳具", "大屌", "龟头", "小穴", "骚穴", "肉缝", "后穴",
  "淫水", "爱液", "精液", "白浊", "奶子", "巨乳", "爆乳", "阴蒂",
  "口交", "肛交", "深喉", "口活", "口爆", "内射", "颜射", "射精",
  "潮吹", "打飞机", "自慰", "抽插", "乳交", "足交", "群交", "轮交",
  "发骚", "发浪", "浪叫", "娇喘",
  "跳蛋", "按摩棒", "假阳具", "肛塞", "情趣用品", "无码", "里番",
  "福利姬", "母狗", "性奴", "成人综艺", "鬼父", "淫母", "嫂子诱惑", "小姨子",
  "爷孙", "臀后", "拳交", "凌辱", "调教", "媚黑", "骚逼", "人妖", "伪娘",
  "禁漫", "性爱", "淫娃", "淫欲", "情趣", "骚播"
];
const BLOCK_VAR = [
  "骨科", "近亲相奸", "母子乱", "父女乱", "兄妹乱", "姐弟乱",
  "视奸", "迷魂水", "苍蝇水", "厕所偷窥", "走光偷拍",
  "牛头人", "绿帽", "群p", "多p", "双飞",
  "几把", "牛子", "品玉", "舔穴", "观音坐莲", "毒龙钻",
  "制服诱惑", "原味内裤", "开档", "成人片", "成人影片", "成人视频", "av女优"
];
const ZW_CHARS = ["\u200b", "\u200c", "\u200d", "\ufeff", "\u2060", "\u00ad"];
const SEP_CHARS = ["\u00b7", "\u2022", ".", "*", "-", "_", "=", "~", "|", "/", "\\", "+",
  " ", "\t", "\r", "\n", "\u3000", "\u3001", "\u3002"];
const EXTRA_BLOCK = ["学生", "校园", "偷拍", "偷窥", "探花", "热舞", "午夜场"];
const ASCII_WORDS = ["j8", "jb", "3p", "4p", "5p", "ntr", "lolita", "loli"];

function removeChars(text, chars) {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (chars.indexOf(ch) < 0) out += ch;
  }
  return out;
}
function blocked(text) {
  if (!text) return false;
  const raw = String(text);
  for (const z of ZW_CHARS) if (raw.indexOf(z) >= 0) return true;
  let t = raw;
  try { if (t.normalize) t = t.normalize("NFKC"); } catch (e) { /* 忽略 */ }
  t = removeChars(t, ZW_CHARS).toLowerCase();
  const sq = removeChars(t, SEP_CHARS);
  for (const w of BLOCK_KW) if (t.indexOf(w) >= 0 || sq.indexOf(w) >= 0) return true;
  for (const w of EXTRA_BLOCK) if (t.indexOf(w) >= 0 || sq.indexOf(w) >= 0) return true;
  for (const w of BLOCK_VAR) if (t.indexOf(w) >= 0 || sq.indexOf(w) >= 0) return true;
  for (const w of ASCII_WORDS) {
    let i = t.indexOf(w);
    while (i >= 0) {
      const b = i > 0 ? t.charAt(i - 1) : "";
      const a = i + w.length < t.length ? t.charAt(i + w.length) : "";
      if (!/[a-z0-9]/.test(b) && !/[a-z0-9]/.test(a)) return true;
      i = t.indexOf(w, i + 1);
    }
  }
  return false;
}

const CATEGORIES = [{ id: "cz~all", label: "橙·全部" }]
  .concat(CATS_CZ.map((c) => ({ id: "cz~" + c[0], label: "橙·" + c[1] })))
  .concat(CATS_JG.map((c) => ({ id: "jg~" + c[0], label: "禁·" + c[1] })));

export default function (hg) {
  function cleanText(v) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim(); }
  function parseTime(v) {
    if (!v) return undefined;
    let t = Date.parse(String(v));
    if (!isFinite(t)) t = Date.parse(String(v).replace(/-/g, "/"));
    return isFinite(t) && t > 0 ? t : undefined;
  }
  function pageOf(cursor) { const p = parseInt(cursor, 10); return isFinite(p) && p > 0 ? p : 1; }
  function randHex(n) {
    let o = "";
    for (let i = 0; i < n; i++) o += Math.floor(Math.random() * 16).toString(16);
    return o;
  }

  async function httpJson(url, opts, ctx) {
    const res = await hg.http.fetch({
      url,
      method: (opts && opts.method) || "GET",
      headers: (opts && opts.headers) || {},
      body: opts && opts.body,
      responseType: "text",
      timeoutMs: Math.max(3000, Math.min(12000, (opts && opts.timeoutMs) || 10000)),
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
    let json = null;
    try { json = JSON.parse(String(res.data || "")); } catch (e) { /* 非 JSON */ }
    return { status: res.status, ok: res.ok, json };
  }

  // ---------- token（内存 + 落盘） ----------
  const tokMem = {};
  async function readTok(key) {
    if (tokMem[key] && tokMem[key].exp > Date.now()) return tokMem[key].tok;
    try {
      const saved = await hg.storage.get(key);
      if (saved && saved.tok && saved.exp > Date.now()) { tokMem[key] = saved; return saved.tok; }
    } catch (e) { /* 忽略 */ }
    return "";
  }
  async function writeTok(key, tok, exp) {
    tokMem[key] = { tok, exp };
    try { await hg.storage.set(key, { tok, exp }); } catch (e) { /* 忽略 */ }
  }
  async function clearTok(key) {
    delete tokMem[key];
    try { await hg.storage.delete(key); } catch (e) { /* 忽略 */ }
  }

  async function tokCz(ctx, force) {
    if (!force) { const t = await readTok("czTok"); if (t) return t; }
    for (let i = 0; i < 3; i++) {
      try {
        const r = await httpJson(API_CZ + "/auth/guest", {
          method: "POST",
          body: JSON.stringify({ install_id: "czd" + randHex(20), platform: "android" }),
          headers: {
            "User-Agent": UA_CZ, Referer: SITE_CZ + "/",
            Accept: "application/json, text/plain, */*",
            "Content-Type": "application/json; charset=utf-8",
          },
          timeoutMs: 8000,
        }, ctx);
        const token = r.json && r.json.data ? String(r.json.data.access_token || "") : "";
        if (r.status === 200 && token) {
          const expSec = parseInt(r.json.data.access_expires_in, 10) || 900;
          await writeTok("czTok", token, Date.now() + Math.max(60, expSec - 60) * 1000);
          return token;
        }
      } catch (e) { if (e && e.code === "CANCELLED") throw e; }
    }
    return "";
  }

  async function apiCz(path, ctx, retry) {
    const tok = await tokCz(ctx, false);
    if (!tok) {
      if (retry !== false) { await clearTok("czTok"); return apiCz(path, ctx, false); }
      return null;
    }
    let r;
    try {
      r = await httpJson(API_CZ + "/" + String(path).replace(/^\/+/, ""), {
        headers: {
          "User-Agent": UA_CZ, Referer: SITE_CZ + "/",
          Accept: "application/json, text/plain, */*",
          Authorization: "Bearer " + tok,
        },
      }, ctx);
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
      if (retry !== false) { await clearTok("czTok"); return apiCz(path, ctx, false); }
      return null;
    }
    if (r.status === 401 && retry !== false) { await clearTok("czTok"); return apiCz(path, ctx, false); }
    if (r.status !== 200 || !r.json) {
      if (retry !== false) { await clearTok("czTok"); return apiCz(path, ctx, false); }
      return null;
    }
    if (r.json.code !== 0) return null;
    return r.json.data;
  }

  async function tokJg(ctx, force) {
    if (!force) { const t = await readTok("jgTok"); if (t) return t; }
    for (let i = 0; i < 3; i++) {
      try {
        const r = await httpJson(API_JG + "/auth/device", {
          method: "POST",
          body: JSON.stringify({ deviceId: "h5:" + randHex(32), channelCode: "", attributionToken: "" }),
          headers: {
            "User-Agent": UA_JG, "Content-Type": "application/json",
            Referer: SITE_JG + "/", Origin: SITE_JG,
          },
          timeoutMs: 8000,
        }, ctx);
        const token = r.json ? String(r.json.token || "").trim() : "";
        if (r.status === 200 && token) {
          await writeTok("jgTok", token, Date.now() + 1800 * 1000);
          return token;
        }
      } catch (e) { if (e && e.code === "CANCELLED") throw e; }
    }
    return "";
  }

  async function apiJg(path, query, ctx, retry) {
    const tok = await tokJg(ctx, false);
    let url = API_JG + path;
    if (query) {
      const parts = [];
      for (const k of Object.keys(query)) {
        if (query[k] === undefined || query[k] === null || query[k] === "") continue;
        parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(query[k])));
      }
      if (parts.length) url += "?" + parts.join("&");
    }
    const headers = {
      "User-Agent": UA_JG, Referer: SITE_JG + "/", Origin: SITE_JG,
      Accept: "application/json, text/plain, */*",
    };
    if (tok) headers.Authorization = "Bearer " + tok;
    let r;
    try { r = await httpJson(url, { headers }, ctx); }
    catch (e) {
      if (e && e.code === "CANCELLED") throw e;
      if (retry !== false) { await clearTok("jgTok"); return apiJg(path, query, ctx, false); }
      return null;
    }
    if ((r.status === 401 || r.status === 429) && retry !== false) {
      await clearTok("jgTok");
      return apiJg(path, query, ctx, false);
    }
    if (r.status !== 200 || !r.json) {
      if (retry !== false) { await clearTok("jgTok"); return apiJg(path, query, ctx, false); }
      return null;
    }
    return r.json;
  }

  // ---------- 数据转换 ----------
  function fixCover(u, src) {
    const raw = String(u == null ? "" : u).trim();
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.indexOf("//") === 0) return "https:" + raw;
    return (src === "jg" ? SITE_JG : SITE_CZ) + "/" + raw.replace(/^\/+/, "");
  }
  function coverRef(u, src) {
    const url = fixCover(u, src);
    if (!url) return undefined;
    return {
      url,
      headers: src === "jg"
        ? { "User-Agent": UA_JG, Referer: SITE_JG + "/" }
        : { "User-Agent": UA_CZ, Referer: SITE_CZ + "/" },
    };
  }

  function itemCz(d) {
    if (!d || typeof d !== "object") return null;
    const title = cleanText(d.title);
    const desc = cleanText(d.description);
    const tagParts = (Array.isArray(d.tags) ? d.tags : [])
      .map((t) => (t && t.name ? String(t.name) : "")).filter(Boolean);
    if (!title || blocked(title) || blocked(desc) || blocked(tagParts.join(","))) return null;
    const vid = cleanText(d.id);
    if (!vid) return null;
    const cnt = parseInt(d.published_episode_count || d.total_episodes, 10) || undefined;
    const updatedAt = parseTime(d.updated_at);
    return {
      id: "cz~" + vid,
      title: title.slice(0, 200),
      type: "series",
      cover: coverRef(d.cover_url || d.cover_thumb_url, "cz"),
      backdrop: coverRef(d.cover_url || d.cover_thumb_url, "cz"),
      description: desc.slice(0, 2000) || undefined,
      tags: tagParts.slice(0, 12),
      episodeCount: cnt,
      status: cleanText(d.serial_status) === "ongoing" ? "ongoing" : "finished",
      publishedAt: parseTime(d.created_at || d.published_at) || updatedAt,
      updatedAt,
      year: updatedAt ? new Date(updatedAt).getFullYear() : undefined,
      badge: "橙子",
    };
  }
  function itemJg(it) {
    if (!it || typeof it !== "object") return null;
    const vid = cleanText(it.id);
    const title = cleanText(it.title);
    const desc = cleanText(it.description || it.subtitle || it.synopsis);
    const tagParts = (Array.isArray(it.tags) ? it.tags : []).map(String);
    if (!vid || !title || blocked(title) || blocked(desc) || blocked(tagParts.join(" "))) return null;
    const updatedAt = parseTime(it.updatedAt || it.updated_at || it.createdAt || it.created_at);
    return {
      id: "jg~" + vid,
      title: title.slice(0, 200),
      type: "series",
      cover: coverRef(it.coverUrl || it.cover, "jg"),
      backdrop: coverRef(it.coverUrl || it.cover, "jg"),
      description: desc.slice(0, 2000) || undefined,
      tags: tagParts.slice(0, 12),
      episodeCount: parseInt(it.episodeCount, 10) || undefined,
      publishedAt: updatedAt,
      updatedAt,
      badge: "禁果",
    };
  }
  function itemsCz(data) {
    const out = []; const seen = {};
    const arr = data && Array.isArray(data.items) ? data.items : [];
    for (const row of arr) {
      const v = itemCz(row && row.drama ? row.drama : row);
      if (v && !seen[v.id]) { seen[v.id] = 1; out.push(v); }
    }
    return out;
  }
  function itemsJg(data) {
    const out = []; const seen = {};
    const arr = Array.isArray(data) ? data : (data && data.dramas) || [];
    for (const row of arr) {
      const v = itemJg(row);
      if (v && !seen[v.id]) { seen[v.id] = 1; out.push(v); }
    }
    return out;
  }

  async function catalogCz(real, page, ctx) {
    const path = !real || real === "all"
      ? "dramas?page=" + page + "&sort=latest"
      : "dramas?category_id=" + encodeURIComponent(real) + "&page=" + page + "&sort=latest";
    const d = await apiCz(path, ctx);
    if (!d) throw new hg.PluginError("NETWORK", "橙子短剧线路不可用，请稍后重试");
    const items = itemsCz(d);
    const total = parseInt(d.total, 10) || 0;
    const size = parseInt(d.page_size, 10) || LIMIT;
    const pages = total > 0 ? Math.ceil(total / size) : page;
    return { items, next: items.length && page < pages ? String(page + 1) : null, total: total || undefined };
  }

  async function catalogJg(real, page, ctx) {
    let arr = [];
    if (real === "landing") {
      const land = await apiJg("/landing", null, ctx);
      arr = (land && land.dramas) || [];
    } else {
      let q = { sort: "latest" };
      if (real.indexOf("nav_") === 0) q = { sort: "latest", navigationId: real.split("_")[1] };
      else if (real === "heat") q = { sort: "heat" };
      const lst = await apiJg("/dramas", q, ctx);
      arr = Array.isArray(lst) ? lst : [];
    }
    if (!arr.length && page === 1) throw new hg.PluginError("NETWORK", "禁果短剧线路不可用，请稍后重试");
    const start = (page - 1) * LIMIT;
    const items = itemsJg(arr.slice(start, start + LIMIT));
    return { items, next: start + LIMIT < arr.length ? String(page + 1) : null, total: arr.length || undefined };
  }

  async function catalogList(categoryId, page, ctx) {
    const cat = String(categoryId || "cz~all");
    const cut = cat.indexOf("~");
    const src = cut > 0 ? cat.slice(0, cut) : "";
    const real = cut > 0 ? cat.slice(cut + 1) : "";
    if (!CATEGORIES.some((c) => c.id === cat)) {
      throw new hg.PluginError("INVALID_ARGUMENT", "短剧聚合没有分类 " + cat);
    }
    return src === "jg" ? catalogJg(real, page, ctx) : catalogCz(real, page, ctx);
  }

  // ---------- 详情 ----------
  async function episodesCz(vid, ctx) {
    const out = [];
    for (let page = 1; page <= 20; page++) {
      const d = await apiCz("dramas/" + encodeURIComponent(vid) + "/episodes?page=" + page, ctx);
      if (!d) break;
      const items = Array.isArray(d.items) ? d.items : [];
      for (const e of items) if (e && typeof e === "object") out.push(e);
      const total = parseInt(d.total, 10) || 0;
      const size = parseInt(d.page_size, 10) || LIMIT;
      if (!items.length || (total && out.length >= total) || (!total && items.length < size)) break;
    }
    out.sort((a, b) => (parseInt(a.episode_number, 10) || 0) - (parseInt(b.episode_number, 10) || 0));
    return out;
  }

  async function detailOf(id, ctx) {
    const cut = id.indexOf("~");
    const src = cut > 0 ? id.slice(0, cut) : "";
    const real = cut > 0 ? id.slice(cut + 1) : id;
    if (src === "cz") {
      const m = real.match(/[0-9a-fA-F-]{36}/);
      const vid = m ? m[0] : real;
      const d = await apiCz("dramas/" + encodeURIComponent(vid), ctx);
      if (!d) throw new hg.PluginError("NETWORK", "橙子短剧线路不可用，请稍后重试");
      const item = itemCz(d);
      if (!item) throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
      const eps = await episodesCz(vid, ctx);
      const episodes = [];
      eps.forEach((e, i) => {
        const eid = cleanText(e.id);
        if (!eid) return;
        const n = parseInt(e.episode_number, 10) || i + 1;
        episodes.push({
          id: "cz~" + eid, index: n, label: "第" + n + "集",
          title: "第" + n + "集", thumbnail: item.cover,
          airDate: parseTime(e.created_at || e.updated_at),
        });
      });
      if (!episodes.length) throw new hg.PluginError("CONTENT_LOCKED", "橙子短剧该剧暂无分集");
      return Object.assign({}, item, {
        episodeCount: item.episodeCount || episodes.length,
        playlists: [{ id: "main", label: "橙子短剧", kind: "main", episodes }],
      });
    }
    if (src === "jg") {
      const det = await apiJg("/dramas/" + encodeURIComponent(real), null, ctx);
      if (!det) throw new hg.PluginError("NETWORK", "禁果短剧线路不可用，请稍后重试");
      const drama = det.drama || {};
      const item = itemJg(drama.id ? drama : { id: real, title: real });
      if (!item) throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
      const topDesc = cleanText(det.description);
      if (topDesc) {
        if (blocked(topDesc)) throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
        item.description = topDesc.slice(0, 2000);
      }
      const eps = Array.isArray(det.episodes) ? det.episodes : [];
      const episodes = [];
      eps.forEach((e, i) => {
        const eid = cleanText(e.id);
        if (!eid) return;
        const n = parseInt(e.number, 10) || i + 1;
        episodes.push({
          id: "jg~" + real + "~" + n + "~" + eid, index: n,
          label: "第" + n + "集",
          title: String(e.title || "第" + n + "集").replace(/[$#]/g, "").slice(0, 120),
          thumbnail: item.cover,
        });
      });
      if (!episodes.length) throw new hg.PluginError("CONTENT_LOCKED", "禁果短剧该剧暂无分集");
      return Object.assign({}, item, {
        episodeCount: item.episodeCount || episodes.length,
        playlists: [{ id: "main", label: "禁果短剧", kind: "main", episodes }],
      });
    }
    throw new hg.PluginError("INVALID_ARGUMENT", "短剧聚合影片 ID 无效");
  }

  function streamFormat(url) {
    const u = String(url).toLowerCase();
    if (u.indexOf(".m3u8") >= 0 || u.indexOf("m3u8") >= 0) return "hls";
    return "progressive";
  }

  return {
    home: {
      async getSections(params, ctx) {
        const sections = [];
        try {
          const cz = await catalogCz("all", 1, ctx);
          if (cz.items.length) sections.push({ id: "cz~all", title: "橙·全部", layout: "row", imageAspect: "portrait", items: cz.items.slice(0, 20), more: true });
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        try {
          const jg = await catalogJg("latest", 1, ctx);
          if (jg.items.length) sections.push({ id: "jg~latest", title: "禁·最新上线", layout: "row", imageAspect: "portrait", items: jg.items.slice(0, 20), more: true });
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        if (!sections.length) throw new hg.PluginError("NETWORK", "短剧聚合线路不可用，请稍后重试");
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        return catalogList(params.sectionId, pageOf(params.cursor), ctx);
      },
    },

    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        return catalogList(params.categoryId, pageOf(params.cursor), ctx);
      },
    },

    search: {
      async search(params, ctx) {
        let kw = String(params.query || "").trim();
        if (kw.indexOf(" ") > 0) kw = kw.split(" ")[0];
        kw = kw.slice(0, 100);
        if (!kw || blocked(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        let czItems = [], czNext = null, jgItems = [];
        try {
          const d = await apiCz("dramas?q=" + encodeURIComponent(kw) + "&page=" + page, ctx);
          czItems = itemsCz(d);
          const total = d ? parseInt(d.total, 10) || 0 : 0;
          const size = d ? parseInt(d.page_size, 10) || LIMIT : LIMIT;
          if (total > page * size) czNext = String(page + 1);
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        if (page === 1) {
          try {
            const l = await apiJg("/dramas", { sort: "latest", q: kw }, ctx);
            jgItems = itemsJg(l);
          } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        }
        const seen = {}; const items = [];
        for (const v of czItems.concat(jgItems)) {
          if (!seen[v.id]) { seen[v.id] = 1; items.push(v); }
        }
        return { items, next: czNext };
      },
    },

    media: {
      async getDetail(params, ctx) {
        const id = String(params.id || "").trim();
        if (!id) throw new hg.PluginError("INVALID_ARGUMENT", "短剧聚合影片 ID 无效");
        return detailOf(id, ctx);
      },
      async resolvePlayback(params, ctx) {
        const episodeId = String(params.episodeId || "");
        const parts = episodeId.split("~");
        let url = "", site = "", ua = "";
        if (parts[0] === "cz" && parts[1]) {
          site = SITE_CZ; ua = UA_CZ;
          const d = await apiCz("playback/episodes/" + encodeURIComponent(parts[1]), ctx);
          url = d ? String(d.playback_url || "") : "";
        } else if (parts[0] === "jg" && parts[3]) {
          site = SITE_JG; ua = UA_JG;
          const p = await apiJg("/episodes/" + encodeURIComponent(parts[3]) + "/play", null, ctx);
          url = p ? String(p.videoUrl || "") : "";
        } else {
          throw new hg.PluginError("INVALID_ARGUMENT", "短剧聚合播放参数无效，请刷新详情");
        }
        if (!/^https?:\/\//i.test(url)) {
          throw new hg.PluginError("CONTENT_LOCKED", "短剧聚合暂未返回播放地址，请稍后重试");
        }
        return {
          streams: [{
            url, kind: "media", format: streamFormat(url), label: "正片",
            headers: { "User-Agent": ua, Referer: site + "/", Origin: site },
          }],
        };
      },
      async matchUrl(params) {
        const url = String(params.url || "");
        const jm = /jinguoduanju\.app\/[^?#]*?(\d{2,})/.exec(url);
        if (jm) return { mediaId: "jg~" + jm[1] };
        const cm = /czfxa\.com\/[^?#]*?([0-9a-fA-F-]{36})/.exec(url);
        if (cm) return { mediaId: "cz~" + cm[1] };
        return null;
      },
    },

    endpoints: {
      async list() {
        return [
          { id: "cz", label: "橙子短剧", url: SITE_CZ },
          { id: "jg", label: "禁果短剧", url: SITE_JG },
        ];
      },
    },
  };
}
