// 奥斯卡资源网 — HGhub 插件（HPP protocol 1，单文件 ES 模块）
// 由小果奥斯卡资源网 v1.0.0 转写：MacCMS V10 采集接口（ac=videolist），
// JSON 优先、XML 回退；aosikazy1/3 与 aosikazy.com 三域名自动换线，
// 成功线路 hg.storage 落盘记住。接口搜索被站点关闭，搜索回退扫
// 最新 4 页标题匹配。分类最新+22，排除乱伦/萝莉
// （列表过滤、详情拒绝）。封面老图片域名替换到 fxfexwiudsx.com，
// 明文直链 ImageRef。详情多播放源用 servers 表达（默认 m3u8 最多
// 的一条）；非 m3u8/mp4 直链走解析页 kind:"page"。publishedAt 取 vod_time。
const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

export const meta = {
  id: "aosikazy",
  name: "奥斯卡资源网",
  version: "1.0.0",
  protocol: 1,
  description: "奥斯卡资源网 · 最新+22 分类 · 搜索 · MacCMS 多域名 JSON/XML 自动回退 · 多线路播放",
  kind: "source",
  mature: true,
  allowInsecureHttp: true,
  linkDomains: ["aosikazy1.com", "aosikazy3.com", "aosikazy.com"],
  defaultHeaders: { "User-Agent": UA, Referer: "https://aosikazy1.com/" },
  timeouts: { read: 25, playback: 30 },
};

const PRIMARY_ORIGIN = "https://aosikazy1.com";
const BACKUP_ORIGINS = ["https://aosikazy3.com", "https://aosikazy.com"];
const ORIGINS = [PRIMARY_ORIGIN].concat(BACKUP_ORIGINS);
const PARSER_PREFIX = "https://jxmaxa.com/play.html?url=";

const MODES = [
  { mode: "json", path: "/api.php/provide/vod/" },
  { mode: "xml", path: "/api.php/provide/vod/at/xml/" },
];

// 最新 + 22 个视频分类（源 24 子分类排除强奸乱伦26/萝莉少女40；
// 四区父分类 33/34/36/44 不单列。列表按 type_id+标题词过滤、详情拒绝兜底）
const CATEGORIES = [
  ["latest", "最新"], ["21", "中文字幕"], ["22", "国产传媒"], ["23", "日本有码"],
  ["24", "日本无码"], ["25", "欧美无码"], ["27", "制服诱惑"], ["20", "国产视频"],
  ["29", "激情动漫"], ["30", "明星换脸"], ["31", "抖阴视频"], ["32", "女优明星"],
  ["35", "网曝黑料"], ["45", "人妖系列"], ["37", "伦理三级"], ["38", "AV解说"],
  ["39", "SM调教"], ["41", "极品媚黑"], ["42", "女同性恋"], ["43", "网红头条"],
  ["28", "国产主播"], ["46", "韩国主播"], ["47", "VR视角"],
].map(([id, label]) => ({ id, label }));
const CATEGORY_MAP = {};
for (const c of CATEGORIES) CATEGORY_MAP[c.id] = c.label;
const SENSITIVE_RE = /学生|偷拍|探花|乱伦|萝莉|强奸|小说|漫画/;
const EXCLUDED_IDS = { 26: 1, 40: 1 };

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

  // 老图片域名按站点公告替换到当前图片域名 fxfexwiudsx.com，路径不变
  const OLD_IMAGE_HOSTS = ["imgaosika.com", "pic.youkuimg.com", "wdeab01.com", "imgaskzy.com"];
  function coverRef(raw, base) {
    let url = fixUrl(raw, base);
    if (!url) return undefined;
    const m = /^https?:\/\/([^\/?#:]+)(:\d+)?([\s\S]*)$/i.exec(url);
    if (m) {
      const host = m[1].toLowerCase();
      for (const old of OLD_IMAGE_HOSTS) {
        if (host === old || host.slice(-(old.length + 1)) === "." + old) {
          url = "https://fxfexwiudsx.com" + (m[2] || "") + m[3];
          break;
        }
      }
    }
    if (url.indexOf("http://") === 0) url = "https://" + url.slice(7);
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
      "奥斯卡资源网接口不可用，请稍后重试" +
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
    if (SENSITIVE_RE.test(clean(item.vod_name))) return null;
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
      throw new hg.PluginError("INVALID_ARGUMENT", "奥斯卡资源网没有分类 " + catId);
    }
    const params = { ac: "videolist", pg: page };
    if (cat.id !== "latest") params.t = cat.id;
    return listPage(params, page, cat.label, ctx);
  }

  // ---------- 详情与播放 ----------

  const detailCache = new Map();
  async function fetchDetail(cid, ctx, fresh) {
    const hit = detailCache.get(cid);
    if (!fresh && hit && Date.now() - hit.t < 120000) return hit.v;
    const { route, data } = await requestApi({ ac: "videolist", ids: cid }, ctx);
    const item = (data.list || [])[0];
    if (!item) {
      throw new hg.PluginError("NOT_FOUND", "奥斯卡资源网未找到视频 " + cid);
    }
    if (EXCLUDED_IDS[String(item.type_id || "").trim()] || SENSITIVE_RE.test(clean(item.vod_name))) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一个");
    }
    const sources = parsePlaySources(item, route.origin);
    if (!sources.length) {
      throw new hg.PluginError("CONTENT_LOCKED", "奥斯卡资源网该视频暂无播放源");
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
      throw new hg.PluginError("INVALID_ARGUMENT", "奥斯卡资源网影片 ID 无效");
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
          const hot = await catalogList("22", 1, ctx);
          if (hot.items.length) {
            sections.push({
              id: "22", title: "国产传媒", layout: "row",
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
        try {
          // 站点采集接口目前关闭搜索（返回 err not serarch），
          // 先试接口，站点重开后自动恢复正常搜索
          return await listPage({ ac: "videolist", wd: kw, pg: page }, page, "搜索", ctx);
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
        }
        // 回退：扫最新 4 页标题匹配（每页 50 条），只返回第一页结果
        if (page > 1) return { items: [], next: null };
        const seen = {};
        const items = [];
        for (let p = 1; p <= 4; p++) {
          let r;
          try {
            r = await listPage({ ac: "videolist", pg: p }, p, "最新", ctx);
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
            break;
          }
          for (const it of r.items) {
            if (!seen[it.id] && it.title.indexOf(kw) >= 0) {
              seen[it.id] = 1;
              items.push(it);
            }
          }
          if (!r.next) break;
        }
        return { items, next: null };
      },
    },

    media: {
      async getDetail(params, ctx) {
        const cid = String((params && params.id) || "").trim();
        if (!/^\d+$/.test(cid)) {
          throw new hg.PluginError("INVALID_ARGUMENT", "奥斯卡资源网影片 ID 无效");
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
          id: url.replace(/^https?:\/\//, ""),
          label: url.replace(/^https?:\/\//, ""),
          url,
        }));
      },
    },
  };
}
