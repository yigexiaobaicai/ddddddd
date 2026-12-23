// 黑料资源站 — HGhub 插件（HPP protocol 1，单文件 ES 模块）
// 由小果黑料资源站 v1.0.2（真机确认关代理直连封面/播放正常）转写：
// MacCMS V10 采集接口，JSON 优先、XML/SeaCMS XML 回退，
// heiliaozyapi.com 主接口 + heiliaozy.cc/com/vip/live/top 备用域名，
// 成功线路 hg.storage 落盘记住。分类最新+17 视频分类，严格排除
// 小说分类 20–26（列表按 type_id 过滤、详情拒绝兜底）。
// 封面 /upload/vod/ 路径统一改写到 www.heiliaozyimg.com（原
// hltp 子域名被国内移动直连拦截、旧图域名已失效，同路径可直连
// 取图），明文 jpg 直链 ImageRef 带浏览器 UA/Referer，不加密。
// 详情多播放源用 servers 表达（默认 m3u8 最多的一条），集数取
// 默认源；resolvePlayback 按 serverId 切换、现取详情刷新地址。
// 非 m3u8/mp4 直链走解析页 kind:"page" 交宿主/解析器。
// 列表/详情带 publishedAt（vod_time 更新日期）。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

export const meta = {
  id: "heiliao",
  name: "黑料资源站",
  version: "1.0.0",
  protocol: 1,
  description: "黑料资源站 · 最新+17 分类 · 搜索 · MacCMS 多接口自动回退 · 多线路播放",
  kind: "source",
  mature: true,
  allowInsecureHttp: true,
  linkDomains: [
    "heiliaozyapi.com",
    "heiliaozy.cc",
    "heiliaozy.com",
    "heiliaozy.vip",
    "heiliaozy.live",
    "heiliaozy.top",
  ],
  defaultHeaders: { "User-Agent": UA, Referer: "https://heiliaozyapi.com/" },
  timeouts: { read: 25, playback: 30 },
};

const PRIMARY_ORIGIN = "https://heiliaozyapi.com";
const BACKUP_ORIGINS = [
  "https://heiliaozy.cc",
  "https://heiliaozy.com",
  "https://heiliaozy.vip",
  "https://heiliaozy.live",
  "https://heiliaozy.top",
];
const ORIGINS = [PRIMARY_ORIGIN].concat(BACKUP_ORIGINS);
const PIC_ORIGIN = "https://www.heiliaozyimg.com";
const PARSER_PREFIX = "https://www.heiliaozyjx.com/?url=";

const MODES = [
  { mode: "json", path: "/api.php/provide/vod" },
  { mode: "xml", path: "/api.php/provide/vod/at/xml" },
  { mode: "seaxml", path: "/api.php/seaxml/vod/at/xml" },
];

// 最新 + 17 个视频分类（严格排除小说分类 20–26）
const CATEGORIES = [
  ["latest", "最新"], ["1", "中文字幕"], ["2", "日本有码"], ["3", "日本无码"],
  ["4", "AV解说"], ["5", "cosplay"], ["27", "黑丝诱惑"], ["28", "SWAG"],
  ["29", "自拍偷拍"], ["30", "激情动漫"], ["31", "网红主播"], ["32", "探花系列"],
  ["33", "三级伦理"], ["34", "VR视角"], ["35", "国产传媒"], ["36", "素人搭讪"],
  ["37", "门事件"], ["38", "抖阴视频"],
].map(([id, label]) => ({ id, label }));
const CATEGORY_MAP = {};
for (const c of CATEGORIES) CATEGORY_MAP[c.id] = c.label;
const EXCLUDED_IDS = { 20: 1, 21: 1, 22: 1, 23: 1, 24: 1, 25: 1, 26: 1 };

export default function (hg) {
  // ---------- 文本工具 ----------

  function clean(s) {
    return String(s == null ? "" : s)
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ").trim();
  }

  function parseTime(v) {
    if (!v) return undefined;
    const t = Date.parse(String(v).replace(/-/g, "/"));
    return isFinite(t) && t > 0 ? t : undefined;
  }

  function fixUrl(raw, base) {
    let u = clean(raw);
    if (!u) return "";
    if (u.indexOf("//") === 0) u = "https:" + u;
    else if (u.charAt(0) === "/") u = (base || PRIMARY_ORIGIN) + u;
    return /^https?:\/\//i.test(u) ? u : "";
  }

  // 封面域名轮换/失效时 /upload/vod/ 路径不变，只换 host 到当前图片域名
  function coverRef(raw, base) {
    let url = fixUrl(raw, base);
    if (!url) return undefined;
    const m = /^https?:\/\/[^/]+(\/upload\/vod\/.*)$/i.exec(url);
    if (m) url = PIC_ORIGIN + m[1];
    else if (url.indexOf("http://") === 0) url = "https://" + url.slice(7);
    return {
      url,
      headers: { "User-Agent": UA, Referer: PRIMARY_ORIGIN + "/" },
    };
  }

  function isM3u8(url) {
    return /\.m3u8(?:$|[?#&])/i.test(String(url || ""));
  }

  // ---------- 接口请求（JSON/XML 回退，成功线路落盘） ----------

  function routes() {
    const list = [];
    for (const origin of ORIGINS) {
      for (const m of MODES) list.push({ origin, mode: m.mode, path: m.path });
    }
    return list;
  }

  async function orderedRoutes() {
    const all = routes();
    let savedKey = "";
    try { savedKey = String((await hg.storage.get("route")) || ""); } catch (e) { /* 忽略 */ }
    const current = hg.endpoint && hg.endpoint.current;
    const front = [];
    if (current && ORIGINS.indexOf(current.url) >= 0) {
      for (const r of all) if (r.origin === current.url) front.push(r);
    }
    if (savedKey) {
      const hit = all.filter((r) => r.origin + "|" + r.mode === savedKey)[0];
      if (hit && front.indexOf(hit) < 0) front.unshift(hit);
    }
    return front.concat(all.filter((r) => front.indexOf(r) < 0));
  }

  function buildQuery(params) {
    const parts = [];
    for (const k of Object.keys(params)) {
      const v = params[k];
      if (v == null || v === "") continue;
      parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(v)));
    }
    return parts.length ? "?" + parts.join("&") : "";
  }

  function getAttr(attrStr, name) {
    const re = new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')", "i");
    const m = re.exec(attrStr || "");
    return m ? clean(m[1] != null ? m[1] : m[2]) : "";
  }

  function tagValue(block, tag) {
    const re = new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tag + ">", "i");
    const m = re.exec(block || "");
    return m ? m[1] : "";
  }

  function parseXml(body) {
    if (body.indexOf("<rss") < 0 && body.indexOf("<list") < 0 &&
        body.indexOf("<video") < 0) {
      throw new Error("XML 响应结构无效");
    }
    const listM = /<list\b([^>]*)>/i.exec(body);
    const page = listM ? parseInt(getAttr(listM[1], "page"), 10) || 1 : 1;
    const pagecount = listM ? parseInt(getAttr(listM[1], "pagecount"), 10) || 1 : 1;
    const total = listM ? parseInt(getAttr(listM[1], "recordcount"), 10) || 0 : 0;
    const items = [];
    const videoRe = /<video\b[^>]*>([\s\S]*?)<\/video>/gi;
    let m;
    while ((m = videoRe.exec(body)) !== null) {
      const block = m[1];
      const playFrom = [];
      const playUrl = [];
      const dl = tagValue(block, "dl") || block;
      const ddRe = /<dd\b([^>]*)>([\s\S]*?)<\/dd>/gi;
      let dm;
      while ((dm = ddRe.exec(dl)) !== null) {
        playFrom.push(getAttr(dm[1], "flag") || clean(tagValue(block, "dt")) ||
          "线路" + (playFrom.length + 1));
        playUrl.push(clean(dm[2]));
      }
      items.push({
        vod_id: clean(tagValue(block, "id")),
        type_id: clean(tagValue(block, "tid")),
        type_name: tagValue(block, "type"),
        vod_name: tagValue(block, "name"),
        vod_pic: tagValue(block, "pic"),
        vod_remarks: tagValue(block, "note") || tagValue(block, "state"),
        vod_time: tagValue(block, "last") || tagValue(block, "time"),
        vod_content: tagValue(block, "des"),
        vod_actor: clean(tagValue(block, "actor")),
        vod_director: clean(tagValue(block, "director")),
        vod_area: clean(tagValue(block, "area")),
        vod_year: clean(tagValue(block, "year")),
        vod_play_from: playFrom.join("$$$"),
        vod_play_url: playUrl.join("$$$"),
      });
    }
    return { page, pagecount, total, list: items };
  }

  function parseJson(body) {
    const data = JSON.parse(body);
    if (!data || typeof data !== "object" || !Array.isArray(data.list)) {
      throw new Error("JSON 响应结构无效");
    }
    return {
      page: parseInt(data.page, 10) || 1,
      pagecount: parseInt(data.pagecount, 10) || 1,
      total: parseInt(data.total, 10) || data.list.length,
      list: data.list,
    };
  }

  async function requestApi(params, ctx) {
    const startedAt = Date.now();
    const budget = 24000;
    const deadline =
      ctx && typeof ctx.deadline === "number" ? ctx.deadline : startedAt + budget;
    let lastError = null;
    for (const route of await orderedRoutes()) {
      const remain = deadline - Date.now();
      if (remain < 2500) break;
      const reqParams = Object.assign({}, params);
      if (route.mode !== "json" && reqParams.ac === "detail") {
        reqParams.ac = "videolist";
      }
      try {
        const res = await hg.http.fetch({
          url: route.origin + route.path + buildQuery(reqParams),
          method: "GET",
          headers: { "User-Agent": UA, Referer: route.origin + "/" },
          responseType: "text",
          timeoutMs: Math.max(2000, Math.min(8000, remain - 1000)),
          credentials: "omit",
          signal: ctx && ctx.signal,
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const body = String(res.data || "");
        if (!body.trim()) throw new Error("响应为空");
        const data = route.mode === "json" ? parseJson(body) : parseXml(body);
        try {
          await hg.storage.set("route", route.origin + "|" + route.mode);
        } catch (e) { /* 忽略 */ }
        return { route, data };
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        lastError = e;
      }
    }
    throw new hg.PluginError(
      "NETWORK",
      "黑料资源站接口不可用，请稍后重试" +
        (lastError && lastError.message ? "（" + lastError.message + "）" : "")
    );
  }

  // ---------- 数据映射 ----------

  function parsePlaySources(item, baseOrigin) {
    const fromArr = String(item.vod_play_from || "").split("$$$");
    const urlArr = String(item.vod_play_url || "").split("$$$");
    const sources = [];
    urlArr.forEach((rawSource, i) => {
      if (!String(rawSource).trim()) return;
      const name = clean(fromArr[i]) || "线路" + (i + 1);
      const episodes = [];
      let m3u8Count = 0;
      for (const seg of String(rawSource).split("#")) {
        const s = seg.trim();
        if (!s) continue;
        const dollar = s.indexOf("$");
        let title = "";
        let url = "";
        if (dollar >= 0) {
          title = clean(s.slice(0, dollar));
          url = fixUrl(s.slice(dollar + 1), baseOrigin);
        } else {
          url = fixUrl(s, baseOrigin);
        }
        if (!url) continue;
        if (isM3u8(url)) m3u8Count++;
        episodes.push({ title: title || "正片", url });
      }
      if (episodes.length) {
        episodes.forEach((ep, j) => {
          if (ep.title === "正片" && episodes.length > 1) {
            ep.title = "第" + (j + 1) + "集";
          }
        });
        sources.push({ name, episodes, m3u8Count });
      }
    });
    return sources;
  }

  function bestSourceIndex(sources) {
    let best = 0;
    for (let i = 1; i < sources.length; i++) {
      if (sources[i].m3u8Count > sources[best].m3u8Count ||
          (sources[i].m3u8Count === sources[best].m3u8Count &&
            sources[i].episodes.length > sources[best].episodes.length)) {
        best = i;
      }
    }
    return best;
  }

  function toItem(item, baseOrigin, fallbackLabel) {
    if (!item || typeof item !== "object") return null;
    const cid = String(item.vod_id || "").trim();
    if (!cid) return null;
    const tid = String(item.type_id || "").trim();
    if (EXCLUDED_IDS[tid]) return null;
    const title = clean(item.vod_name) || "视频 " + cid;
    const cover = coverRef(item.vod_pic, baseOrigin);
    const publishedAt = parseTime(clean(item.vod_time));
    const catName = clean(item.type_name) || CATEGORY_MAP[tid] || fallbackLabel || "";
    const remark = clean(item.vod_remarks);
    const out = {
      id: cid,
      title: title.slice(0, 200),
      type: "movie",
      cover,
      backdrop: cover,
      description: clean(item.vod_content || item.vod_blurb).slice(0, 2000) || undefined,
      tags: catName ? [catName] : undefined,
      badge: remark ? remark.slice(0, 8) : undefined,
      episodeCount: 1,
      entryEpisodeId: "ep-0",
      publishedAt,
      updatedAt: publishedAt,
      year: parseInt(item.vod_year, 10) || undefined,
    };
    return out;
  }

  const listCache = new Map();
  async function listPage(params, page, fallbackLabel, ctx) {
    const ck = JSON.stringify(params);
    const hit = listCache.get(ck);
    if (hit && Date.now() - hit.t < 180000) return hit.v;
    const { route, data } = await requestApi(params, ctx);
    const items = [];
    for (const raw of data.list || []) {
      const item = toItem(raw, route.origin, fallbackLabel);
      if (item) items.push(item);
    }
    let hasMore = data.page < data.pagecount;
    if (!hasMore && data.pagecount <= 1 && (data.list || []).length >= 20 &&
        page === 1 && !data.total) {
      hasMore = true;
    }
    const v = { items, next: hasMore ? String(page + 1) : null, total: data.total || undefined };
    listCache.set(ck, { t: Date.now(), v });
    return v;
  }

  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }

  async function catalogList(catId, page, ctx) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    if (!cat) {
      throw new hg.PluginError("INVALID_ARGUMENT", "黑料资源站没有分类 " + catId);
    }
    const params = { ac: "detail", pg: page };
    if (cat.id !== "latest") params.t = cat.id;
    return listPage(params, page, cat.label, ctx);
  }

  // ---------- 详情与播放 ----------

  const detailCache = new Map();
  async function fetchDetail(cid, ctx, fresh) {
    const hit = detailCache.get(cid);
    if (!fresh && hit && Date.now() - hit.t < 120000) return hit.v;
    const { route, data } = await requestApi({ ac: "detail", ids: cid }, ctx);
    const item = (data.list || [])[0];
    if (!item) {
      throw new hg.PluginError("NOT_FOUND", "黑料资源站未找到视频 " + cid);
    }
    if (EXCLUDED_IDS[String(item.type_id || "").trim()]) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一个");
    }
    const sources = parsePlaySources(item, route.origin);
    if (!sources.length) {
      throw new hg.PluginError("CONTENT_LOCKED", "黑料资源站该视频暂无播放源");
    }
    const out = { route, item, sources, best: bestSourceIndex(sources) };
    detailCache.set(cid, { t: Date.now(), v: out });
    return out;
  }

  async function mediaDetail(cid, ctx) {
    const { route, item, sources, best } = await fetchDetail(cid, ctx, false);
    const base = toItem(item, route.origin, "");
    const title = base ? base.title : cid;
    const publishedAt = parseTime(clean(item.vod_time));
    const dateText = publishedAt
      ? new Date(publishedAt + 8 * 3600 * 1000).toISOString().slice(0, 10)
      : "";
    const tags = [];
    const catName = clean(item.type_name) || CATEGORY_MAP[String(item.type_id || "")];
    if (catName) tags.push(catName);
    if (item.vod_year) tags.push(clean(item.vod_year));
    if (item.vod_area) tags.push(clean(item.vod_area));
    const descParts = [];
    if (dateText) descParts.push("更新：" + dateText);
    if (clean(item.vod_actor)) descParts.push("演员：" + clean(item.vod_actor));
    const body = clean(item.vod_content || item.vod_blurb);
    if (body) descParts.push(body);
    const episodes = sources[best].episodes;
    return {
      id: cid,
      title,
      type: episodes.length > 1 ? "series" : "movie",
      cover: base && base.cover,
      backdrop: base && base.cover,
      description: descParts.join("\n").slice(0, 5000) || undefined,
      tags: tags.length ? tags : undefined,
      episodeCount: episodes.length,
      publishedAt,
      updatedAt: publishedAt,
      year: parseInt(item.vod_year, 10) || undefined,
      playlists: [
        {
          id: "main",
          label: sources[best].name,
          kind: "main",
          episodes: episodes.map((ep, i) => ({
            id: "ep-" + i,
            index: i + 1,
            label: ep.title,
            title,
            airDate: publishedAt,
            thumbnail: base && base.cover,
          })),
        },
      ],
    };
  }

  async function resolvePlayback(params, ctx) {
    const cid = String((params && params.mediaId) || "").trim();
    if (!/^\d+$/.test(cid)) {
      throw new hg.PluginError("INVALID_ARGUMENT", "黑料资源站影片 ID 无效");
    }
    const epM = /^ep-(\d+)$/.exec(String((params && params.episodeId) || ""));
    const epIndex = epM ? parseInt(epM[1], 10) : 0;
    const fresh = params && params.reason === "refresh";
    const { route, sources, best } = await fetchDetail(cid, ctx, fresh);
    let srcIndex = best;
    if (params && params.serverId) {
      const sm = /^src-(\d+)$/.exec(String(params.serverId));
      if (sm && sources[parseInt(sm[1], 10)]) srcIndex = parseInt(sm[1], 10);
    }
    const source = sources[srcIndex];
    const ep = source.episodes[epIndex] || source.episodes[0];
    const servers = sources.map((s, i) => ({ id: "src-" + i, label: s.name }));
    const headers = { "User-Agent": UA, Referer: route.origin + "/" };
    if (isM3u8(ep.url)) {
      return {
        streams: [{
          url: ep.url, kind: "media", format: "hls",
          label: source.name, serverId: "src-" + srcIndex, headers,
        }],
        servers: servers.length > 1 ? servers : undefined,
      };
    }
    if (/\.mp4(?:$|[?#&])/i.test(ep.url)) {
      return {
        streams: [{
          url: ep.url, kind: "media", format: "progressive",
          label: source.name, serverId: "src-" + srcIndex, headers,
        }],
        servers: servers.length > 1 ? servers : undefined,
      };
    }
    // 非直链走解析页，交宿主/解析器插件
    const parserUrl = ep.url.indexOf(PARSER_PREFIX) === 0
      ? ep.url
      : PARSER_PREFIX + encodeURIComponent(ep.url);
    return {
      streams: [{
        url: parserUrl, kind: "page",
        label: source.name, serverId: "src-" + srcIndex, headers,
      }],
      servers: servers.length > 1 ? servers : undefined,
    };
  }

  // ---------- 能力 ----------

  return {
    home: {
      async getSections(params, ctx) {
        const latest = await catalogList("latest", 1, ctx);
        const sections = [{
          id: "latest", title: "最新", layout: "row",
          imageAspect: "landscape", items: latest.items.slice(0, 20), more: true,
        }];
        try {
          const hot = await catalogList("35", 1, ctx);
          if (hot.items.length) {
            sections.push({
              id: "35", title: "国产传媒", layout: "row",
              imageAspect: "landscape", items: hot.items.slice(0, 20), more: true,
            });
          }
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
        }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        return catalogList(String(params.sectionId || "latest"), pageOf(params.cursor), ctx);
      },
    },

    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        return catalogList(String(params.categoryId || "latest"), pageOf(params.cursor), ctx);
      },
    },

    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw) return { items: [], next: null };
        const page = pageOf(params.cursor);
        return listPage({ ac: "detail", wd: kw, pg: page }, page, "搜索", ctx);
      },
    },

    media: {
      async getDetail(params, ctx) {
        const cid = String((params && params.id) || "").trim();
        if (!/^\d+$/.test(cid)) {
          throw new hg.PluginError("INVALID_ARGUMENT", "黑料资源站影片 ID 无效");
        }
        return mediaDetail(cid, ctx);
      },
      resolvePlayback,
      async matchUrl(params) {
        const m = /[?&]ids?=(\d+)/.exec(String((params && params.url) || "")) ||
          /\/(\d+)\.html/.exec(String((params && params.url) || ""));
        return m ? { mediaId: m[1], episodeId: "ep-0" } : null;
      },
    },

    endpoints: {
      async list() {
        let origins = ORIGINS.slice();
        try {
          const saved = String((await hg.storage.get("route")) || "");
          const origin = saved.split("|")[0];
          if (ORIGINS.indexOf(origin) >= 0) {
            origins = [origin].concat(origins.filter((o) => o !== origin));
          }
        } catch (e) { /* 忽略 */ }
        return origins.map((url) => ({
          id: url.replace("https://", ""),
          label: url.replace("https://", ""),
          url,
        }));
      },
    },
  };
}
