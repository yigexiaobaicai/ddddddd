// 高考模拟 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 gaokao.js（单文件直导入）；
// 或与 manifest.json 放同一专用目录，用「选择列表所在目录」授权后点 manifest.json。
// 本插件 mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果高考模拟 v1.0.1 转写：域名发现 DOMAIN_API 返回 data/blackdomain
// （过滤 cloudfront 与 lld 前缀）+ 8 个备用域名兜底，成功线路落盘。
// 游客 token 仅详情需要（列表/搜索/封面不注册，避免限流）；token、
// channel、线路、域名缓存全部 hg.storage 落盘，模块重载复用不重复注册，
// 注册限流直接报 RATE_LIMITED 不连环重试。分类原 52 个只保留 23 个
// 成年自愿向，敏感标题词列表/搜索过滤、详情拒绝兜底。封面 cloudfront
// 明文 jpg 直链 ImageRef 带 UA（HGhub 宿主直取，不预抓转 data URI）。
// 更新日期取 vod_time_add（秒级时间戳）→ publishedAt + 详情简介顶部。
// 播放详情 vod_play_url 明文 m3u8（cloudfront，分片同域相对路径）。

const UA =
  "Mozilla/5.0 (Linux; Android 11; Pixel 4 Build/QQ3A.200805.001; wv) " +
  "AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 " +
  "Chrome/131.0.6778.100 Mobile Safari/537.36 uni-app Html5Plus/1.0 (Immersed/24.0)";
const DOMAIN_API = "https://lwncnss3api.cc/api/getapi.php";
const CHANNEL_CODES = ["", "default", "test", "vbtqg9d8"];
const BACKUP_DOMAINS = [
  "ldngksapi.cc", "lagh23ksapi.cc", "ldagwhdgpi.cc", "lwetasdf3api.cc",
  "lwasga289api.cc", "lw2wthchhaapi.cc", "lwncnss3api.cc", "lw23412gaapi.cc",
];
const DOMAIN_CACHE_MS = 3600 * 1000;
const TITLE_BLOCK = /偷拍|偷窥|学生|校园|萝莉|乱伦|迷奸|强奸|下药|未成年|痴汉|性骚扰|童颜|探花|隐摄|少女|霸凌|网暴/;

// 保留 23 个（顺序：热点类在前），与小果 v1.0.1 一致
const CATEGORIES = [
  "最新热点", "独家精选", "热门大瓜", "明星黑幕", "领导干部",
  "主播大秀", "原创自拍", "反差母狗", "反差母犬", "勾引搭讪",
  "绿帽抓奸", "换妻Club", "车震野战", "户外露出", "淫荡孕妇",
  "人妖伪娘", "百合", "自慰", "丝袜", "足交", "内射",
  "SM捆绑", "Cospaly",
].map((name) => ({ id: name, label: name }));
const CAT_SET = {};
for (const c of CATEGORIES) CAT_SET[c.id] = 1;

export const meta = {
  id: "gaokao",
  name: "高考模拟",
  version: "1.0.0",
  protocol: 1,
  description: "高考模拟 · 23 分类 · 搜索 · 域名发现自动换线 · 详情带更新日期",
  kind: "source",
  mature: true,
  linkDomains: BACKUP_DOMAINS.slice(),
  defaultHeaders: { "User-Agent": UA },
  timeouts: { read: 25, playback: 30 },
};

function clean(s) {
  return String(s == null ? "" : s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
function validDomain(d) {
  if (!d || typeof d !== "string" || d.indexOf(".") < 0) return false;
  const low = d.toLowerCase();
  return low.indexOf("cloudfront.net") < 0 && low.indexOf("lld") !== 0 &&
    /^[a-z0-9.-]+$/i.test(low);
}
function parseDuration(s) {
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/.exec(clean(s));
  return m ? (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) : undefined;
}
function formatUpdate(ms) {
  const dt = new Date(ms + 8 * 3600000);
  const pad = (x) => (x < 10 ? "0" : "") + x;
  return "更新：" + dt.getUTCFullYear() + "-" + pad(dt.getUTCMonth() + 1) + "-" +
    pad(dt.getUTCDate()) + " " + pad(dt.getUTCHours()) + ":" + pad(dt.getUTCMinutes());
}

export default function (hg) {
  // ---------- 持久状态（token/线路/域名/卡片，模块重载复用） ----------
  let stateCache = null;
  async function loadState() {
    if (stateCache) return stateCache;
    let s = {};
    try { s = (await hg.storage.get("state")) || {}; } catch (e) { /* 用默认 */ }
    stateCache = {
      token: s.token || "",
      channelIdx: s.channelIdx || 0,
      lastReg: s.lastReg || 0,
      base: s.base || "",
      domains: Array.isArray(s.domains) ? s.domains : [],
      domainsAt: s.domainsAt || 0,
      cards: s.cards && typeof s.cards === "object" ? s.cards : {},
    };
    return stateCache;
  }
  async function saveState() {
    try { await hg.storage.set("state", stateCache); } catch (e) { /* 忽略 */ }
  }

  async function httpReq(method, url, formData, ctx, timeoutMs) {
    const headers = { "User-Agent": UA, Connection: "Keep-Alive", Accept: "*/*" };
    let body;
    if (formData) {
      headers["Content-Type"] = "application/x-www-form-urlencoded; charset=UTF-8";
      body = Object.keys(formData)
        .map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(formData[k] == null ? "" : formData[k]))
        .join("&");
    }
    const res = await hg.http.fetch({
      url, method, headers, body,
      responseType: "text",
      timeoutMs: timeoutMs || 8000,
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
    if (!res.ok) throw new hg.PluginError("UPSTREAM_ERROR", "高考模拟接口 HTTP " + res.status);
    return String(res.data || "");
  }

  async function discoverDomains(force, ctx) {
    const st = await loadState();
    if (!force && st.domains.length && Date.now() - st.domainsAt < DOMAIN_CACHE_MS) {
      return st.domains;
    }
    try {
      const data = JSON.parse(await httpReq("GET", DOMAIN_API, null, ctx, 8000));
      if (data && data.code === 200) {
        let domains = data.data || [];
        if (typeof domains === "string") {
          try { domains = JSON.parse(domains); } catch (e) { domains = [domains]; }
        }
        if (!Array.isArray(domains)) domains = [String(domains)];
        const blacklist = Array.isArray(data.blackdomain) ? data.blackdomain : [];
        const merged = [];
        domains.concat(blacklist).forEach((d) => {
          if (validDomain(d) && merged.indexOf(d) < 0) merged.push(d);
        });
        if (merged.length) {
          st.domains = merged;
          st.domainsAt = Date.now();
          await saveState();
          return merged;
        }
      }
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
    }
    if (!st.domains.length) {
      st.domains = BACKUP_DOMAINS.slice();
      st.domainsAt = Date.now();
      await saveState();
    }
    return st.domains;
  }

  async function candidateBases(ctx) {
    const st = await loadState();
    const domains = [];
    (await discoverDomains(false, ctx)).concat(BACKUP_DOMAINS).forEach((d) => {
      if (validDomain(d) && domains.indexOf(d) < 0) domains.push(d);
    });
    const bases = [];
    if (st.base) bases.push(st.base);
    domains.forEach((d) => {
      const b = "https://" + d;
      if (bases.indexOf(b) < 0) bases.push(b);
    });
    return bases.slice(0, 6);
  }

  // 接口请求逐线路试，成功记 base；全挂刷新域名发现再试一轮。
  // opts.single 只试当前 base（注册用，避免多线路重复注册）。
  async function apiRequest(path, formData, ctx, opts) {
    const st = await loadState();
    let lastError = null;
    for (let round = 0; round < 2; round++) {
      const bases = opts && opts.single && st.base ? [st.base] : await candidateBases(ctx);
      for (const base of bases) {
        try {
          const json = JSON.parse(await httpReq("POST", base + path, formData, ctx, 8000));
          if (!json || typeof json !== "object") throw new Error("接口返回异常");
          if (st.base !== base) { st.base = base; await saveState(); }
          return json;
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          lastError = e;
          if (st.base === base) { st.base = ""; await saveState(); }
        }
      }
      if (round === 0 && !(opts && opts.single)) await discoverDomains(true, ctx);
      else break;
    }
    throw new hg.PluginError("NETWORK",
      "高考模拟线路不可用，请稍后重试" + (lastError && lastError.message ? "（" + lastError.message + "）" : ""));
  }

  // ---------- 游客 token（仅详情；落盘复用，限流不连环重试） ----------
  function findFirst(obj, key) {
    if (!obj || typeof obj !== "object") return null;
    if (!Array.isArray(obj) && obj[key] != null && obj[key] !== "") return String(obj[key]);
    const vals = Array.isArray(obj) ? obj : Object.keys(obj).map((k) => obj[k]);
    for (const v of vals) {
      const r = findFirst(v, key);
      if (r != null) return r;
    }
    return null;
  }
  async function refreshToken(ctx) {
    const st = await loadState();
    let lastMsg = "";
    for (let i = 0; i < CHANNEL_CODES.length; i++) {
      const code = CHANNEL_CODES[st.channelIdx % CHANNEL_CODES.length];
      let body = null;
      try {
        body = await apiRequest("/api/newreg.php",
          { device: "android", ntoken: "", channel_code: code }, ctx, { single: !!st.base });
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        lastMsg = e && e.message ? e.message : "";
        break;
      }
      st.lastReg = Date.now();
      const msg = body && body.msg ? String(body.msg) : "";
      if (msg.indexOf("暂停注册") > -1 || msg.indexOf("渠道") > -1) {
        st.channelIdx = (st.channelIdx + 1) % CHANNEL_CODES.length;
        st.token = "";
        await saveState();
        lastMsg = msg;
        continue;
      }
      if (msg.indexOf("频繁") > -1 || msg.indexOf("太快") > -1 || msg.indexOf("频率") > -1) {
        await saveState();
        throw new hg.PluginError("RATE_LIMITED",
          "高考模拟注册限流，请稍后再试，不要反复重试", { retryAfterSec: 120 });
      }
      let t = body && body.user && body.user.token ? String(body.user.token) : "";
      if (!t) t = findFirst(body, "token") || "";
      if (t) {
        st.token = t;
        await saveState();
        return t;
      }
      lastMsg = msg || "未返回 token";
      await saveState();
    }
    throw new hg.PluginError("UPSTREAM_ERROR",
      "高考模拟游客注册失败" + (lastMsg ? "（" + lastMsg + "）" : "") + "，请稍后再试，不要反复重试");
  }
  async function getToken(force, ctx) {
    const st = await loadState();
    if (!force && st.token) return st.token;
    return refreshToken(ctx);
  }

  // ---------- 数据 ----------
  function fixPic(pic, base) {
    let u = String(pic == null ? "" : pic).trim();
    if (!u) return "";
    if (u.indexOf("//") === 0) return "https:" + u;
    if (/^https?:\/\//i.test(u)) return u;
    if (u.charAt(0) === "/" && base) return base + u;
    return "";
  }
  function coverRef(pic, base) {
    const url = fixPic(pic, base);
    return url ? { url, headers: { "User-Agent": UA } } : undefined;
  }
  function collectItems(obj, base, out) {
    out = out || [];
    if (!obj || typeof obj !== "object") return out;
    if (Array.isArray(obj)) { obj.forEach((x) => collectItems(x, base, out)); return out; }
    if (obj.vod_id != null && obj.vod_id !== "") {
      out.push({
        vod_id: String(obj.vod_id),
        vod_name: String(obj.vod_name || obj.name || ""),
        vod_pic: fixPic(obj.vod_pic || obj.vod_img || obj.pic || obj.cover || obj.image || "", base),
        vod_remarks: String(obj.vod_total_time || obj.vod_remarks || obj.remarks || ""),
        vod_class: String(obj.vod_class || ""),
        vod_time_add: String(obj.vod_time_add || ""),
      });
      return out;
    }
    Object.keys(obj).forEach((k) => collectItems(obj[k], base, out));
    return out;
  }
  const blocked = (it) => TITLE_BLOCK.test(it.vod_name || "") ||
    (it.vod_class && !CAT_SET[it.vod_class] && TITLE_BLOCK.test(it.vod_class));

  const listCache = new Map();
  async function vlist(vodclass, offset, ctx) {
    const ck = vodclass + "@" + offset;
    const hit = listCache.get(ck);
    if (hit && Date.now() - hit.t < 180000) return hit.v;
    const body = await apiRequest("/api/vlist.php", {
      num: String(offset), pid: "4", area: "全部", vodclass,
      vodyear: "全部", sort: "1", type: "undefined",
    }, ctx);
    const st = await loadState();
    const items = collectItems(body, st.base);
    listCache.set(ck, { t: Date.now(), v: items });
    return items;
  }

  async function toItem(it, categoryName) {
    const n = Number(it.vod_time_add);
    const publishedAt = n > 0 ? (n > 1e12 ? n : n * 1000) : undefined;
    const item = {
      id: it.vod_id,
      title: (clean(it.vod_name) || it.vod_id).slice(0, 200),
      type: "movie",
      cover: coverRef(it.vod_pic, ""),
      backdrop: coverRef(it.vod_pic, ""),
      tags: [categoryName || it.vod_class || ""].filter(Boolean),
      durationSec: parseDuration(it.vod_remarks),
      publishedAt,
      updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      episodeCount: 1,
      entryEpisodeId: "main",
    };
    const st = await loadState();
    st.cards[it.vod_id] = { title: item.title, cover: it.vod_pic || "", timeAdd: it.vod_time_add || "" };
    const keys = Object.keys(st.cards);
    while (keys.length > 300) delete st.cards[keys.shift()];
    await saveState();
    return item;
  }
  async function mapItems(rawItems, categoryName) {
    const out = [];
    for (const it of rawItems) {
      if (!blocked(it)) out.push(await toItem(it, categoryName));
    }
    return out;
  }

  function extractPlayUrls(raw) {
    const out = [];
    String(raw == null ? "" : raw).split("#").forEach((part) => {
      let p = part.trim();
      if (p.indexOf("$") > -1) p = p.split("$").pop().trim();
      if (/^https?:\/\//i.test(p) && out.indexOf(p) < 0) out.push(p);
    });
    return out;
  }
  function findAll(obj, key, out) {
    out = out || [];
    if (!obj || typeof obj !== "object") return out;
    if (Array.isArray(obj)) { obj.forEach((x) => findAll(x, key, out)); return out; }
    if (obj[key] != null && obj[key] !== "") out.push(String(obj[key]));
    Object.keys(obj).forEach((k) => findAll(obj[k], key, out));
    return out;
  }

  const detailCache = new Map();
  async function fetchDetail(vid, ctx) {
    const hit = detailCache.get(vid);
    if (hit && Date.now() - hit.t < 300000) return hit.v;
    for (let attempt = 0; attempt < 2; attempt++) {
      const tok = await getToken(attempt > 0, ctx);
      const body = await apiRequest("/api/Get_vod_list.php",
        { id: vid, token: tok, channel: "" }, ctx);
      const urls = [];
      findAll(body, "vod_play_url").forEach((raw) => {
        extractPlayUrls(raw).forEach((u) => { if (urls.indexOf(u) < 0) urls.push(u); });
      });
      if (urls.length) {
        const out = { body, data: (body && body.data) || {}, urls };
        const title = clean(out.data.vod_name || out.data.name || "");
        if (TITLE_BLOCK.test(title)) {
          throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
        }
        detailCache.set(vid, { t: Date.now(), v: out });
        return out;
      }
      const st = await loadState();
      st.token = "";
      await saveState();
    }
    throw new hg.PluginError("NOT_FOUND", "高考模拟未找到该影片或暂无播放地址");
  }

  const pageOf = (c) => { const p = parseInt(c, 10); return isFinite(p) && p > 0 ? p : 1; };
  async function catalogList(cat, page, ctx) {
    const raw = await vlist(cat, (page - 1) * 40, ctx);
    return {
      items: await mapItems(raw, cat),
      next: raw.length >= 40 ? String(page + 1) : null,
    };
  }

  return {
    home: {
      async getSections(params, ctx) {
        const latest = await catalogList("最新热点", 1, ctx);
        const sections = [{
          id: "最新热点", title: "最新热点", layout: "row",
          imageAspect: "landscape", items: latest.items.slice(0, 20), more: true,
        }];
        try {
          const hot = await catalogList("热门大瓜", 1, ctx);
          if (hot.items.length) {
            sections.push({
              id: "热门大瓜", title: "热门大瓜", layout: "row",
              imageAspect: "landscape", items: hot.items.slice(0, 20), more: true,
            });
          }
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        const id = String(params.sectionId || "最新热点");
        if (!CAT_SET[id]) throw new hg.PluginError("INVALID_ARGUMENT", "高考模拟没有分区 " + id);
        return catalogList(id, pageOf(params.cursor), ctx);
      },
    },
    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        const cat = String(params.categoryId || "最新热点");
        if (!CAT_SET[cat]) throw new hg.PluginError("INVALID_ARGUMENT", "高考模拟没有分类 " + cat);
        return catalogList(cat, pageOf(params.cursor), ctx);
      },
    },
    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw || TITLE_BLOCK.test(kw)) return { items: [], next: null };
        // 照原写源：逐保留分类拉第一页按标题匹配，命中 30 条停（并发分批）
        const startedAt = Date.now();
        const budget = ctx && typeof ctx.deadline === "number"
          ? Math.max(4000, ctx.deadline - Date.now() - 1500) : 20000;
        const seen = {};
        const results = [];
        for (let i = 0; i < CATEGORIES.length && results.length < 30; i += 6) {
          if (Date.now() - startedAt > budget) break;
          const batch = CATEGORIES.slice(i, i + 6);
          const perCat = await Promise.all(batch.map(async (cat) => {
            try { return { cat, items: await vlist(cat.id, 0, ctx) }; }
            catch (e) {
              if (e && e.code === "CANCELLED") throw e;
              return { cat, items: [] };
            }
          }));
          for (const { cat, items } of perCat) {
            for (const it of items) {
              if (seen[it.vod_id] || blocked(it)) continue;
              if (it.vod_name.toLowerCase().indexOf(kw.toLowerCase()) > -1) {
                seen[it.vod_id] = 1;
                results.push(await toItem(it, cat.label));
                if (results.length >= 30) break;
              }
            }
            if (results.length >= 30) break;
          }
        }
        return { items: results, next: null };
      },
    },
    media: {
      async getDetail(params, ctx) {
        const vid = String(params.id || "").trim();
        if (!vid) throw new hg.PluginError("INVALID_ARGUMENT", "高考模拟影片 ID 无效");
        const got = await fetchDetail(vid, ctx);
        const d = got.data || {};
        const st = await loadState();
        let cover = fixPic(d.vod_pic || d.vod_img || d.pic || d.cover || d.image || "", st.base);
        let title = clean(d.vod_name || d.name || "");
        let timeAdd = String(d.vod_time_add || "");
        const card = st.cards[vid];
        if (card) {
          if (!cover) cover = card.cover || "";
          if (!title) title = card.title || "";
          if (!timeAdd) timeAdd = card.timeAdd || "";
        }
        const n = Number(timeAdd);
        const publishedAt = n > 0 ? (n > 1e12 ? n : n * 1000) : undefined;
        const bodyDesc = clean(d.vod_blurb || d.vod_content || d.description || d.desc || "").slice(0, 2000);
        const desc = (publishedAt ? formatUpdate(publishedAt) + "\n" : "") + bodyDesc;
        return {
          id: vid,
          title: (title || vid).slice(0, 200),
          type: "movie",
          cover: coverRef(cover, ""),
          backdrop: coverRef(cover, ""),
          description: desc.slice(0, 5000) || undefined,
          tags: [clean(d.vod_class)].filter(Boolean),
          durationSec: parseDuration(d.vod_total_time),
          publishedAt,
          updatedAt: publishedAt,
          year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
          episodeCount: got.urls.length,
          playlists: [{
            id: "main",
            label: "正片",
            kind: "main",
            episodes: got.urls.map((url, i) => ({
              id: got.urls.length > 1 ? String(i) : "main",
              index: i + 1,
              label: got.urls.length > 1 ? "第" + (i + 1) + "集" : "正片",
              title: (title || vid).slice(0, 200),
              airDate: publishedAt,
              thumbnail: coverRef(cover, ""),
            })),
          }],
        };
      },
      async resolvePlayback(params, ctx) {
        const vid = String(params.mediaId || "").trim();
        if (!vid) throw new hg.PluginError("INVALID_ARGUMENT", "高考模拟播放参数无效");
        const got = await fetchDetail(vid, ctx);
        let epIdx = parseInt(params.episodeId, 10);
        if (!isFinite(epIdx) || epIdx < 0 || epIdx >= got.urls.length) epIdx = 0;
        const url = got.urls[epIdx];
        const st = await loadState();
        return {
          streams: [{
            url,
            kind: "media",
            format: /\.m3u8(?:$|[?#&])/i.test(url) ? "hls" : "progressive",
            label: "正片",
            serverId: "main",
            headers: { "User-Agent": UA, Referer: st.base ? st.base + "/" : undefined },
          }],
          servers: [{ id: "main", label: "正片" }],
        };
      },
      async matchUrl() { return null; },
    },
    endpoints: {
      async list(params, ctx) {
        const st = await loadState();
        let domains = st.domains.length ? st.domains : BACKUP_DOMAINS.slice();
        if (params && params.refresh) {
          try { domains = await discoverDomains(true, ctx); }
          catch (e) { if (e && e.code === "CANCELLED") throw e; }
        }
        const bases = [];
        if (st.base) bases.push(st.base);
        domains.forEach((d) => {
          const b = "https://" + d;
          if (validDomain(d) && bases.indexOf(b) < 0) bases.push(b);
        });
        return bases.slice(0, 8).map((url) => ({
          id: url.replace("https://", ""),
          label: url.replace("https://", ""),
          url,
        }));
      },
    },
  };
}
