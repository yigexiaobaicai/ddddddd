// 采集站合集 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 caiji.js（单文件直导入）；
// 或与 manifest.json 放同一专用目录，用「选择列表所在目录」授权后点 manifest.json。
// 本插件 mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果采集站合集 v1.0.5（xiang 选定的无聚合简单版）转写：25 个
// MacCMS 采集站合一，分类栏就是站名，点站看该站最新列表（无子分类、
// 无「全部/最新」聚合页，聚合逐站拉取太慢已弃用不重加）。条目 id 编码
// "站key:vodId"，详情按站路由；每站主+备用接口依次尝试。搜索逐站
// wd= 并发聚合（每站最多 10 条、标题带站名后缀，单站失败跳过）。
// 封面各站 vod_pic 直链 ImageRef 带 UA/Referer；播放原始 m3u8 直给
// 宿主（不做去切片广告清洗），多线路用 servers 表达。敏感标题/分类
// 词在列表/搜索阶段过滤，详情拒绝兜底。个别站接口/播放为 http，
// 故 allowInsecureHttp=true。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const TITLE_BLOCK = /偷拍|偷窥|学生|校园|萝莉|乱伦|迷奸|强奸|下药|未成年|痴汉|性骚扰|童颜|探花|隐摄|少女|幼女|初中|高中生/;

// 25 站清单照搬小果 v1.0.5（2026-12-20 实测全活，apis 为主+备用接口）
const SITES = [
  {
    "key": "didi",
    "name": "滴滴资源站",
    "api": "https://api.ddapi.cc/api.php/provide/vod/",
    "apis": ["https://api.ddapi.cc/api.php/provide/vod/"]
  },
  {
    "key": "fanhao",
    "name": "番号资源站",
    "api": "http://fhapi9.com/api.php/provide/vod/",
    "apis": ["http://fhapi9.com/api.php/provide/vod/", "http://fhapiby.com/api.php/provide/vod/"]
  },
  {
    "key": "aosika",
    "name": "奥斯卡资源网",
    "api": "https://aosikazy.com/api.php/provide/vod/",
    "apis": ["https://aosikazy.com/api.php/provide/vod/", "https://aosikazy1.com/api.php/provide/vod/", "https://aosikazy3.com/api.php/provide/vod/"]
  },
  {
    "key": "doudou",
    "name": "豆豆资源网",
    "api": "https://api.douapi.cc/api.php/provide/vod/",
    "apis": ["https://api.douapi.cc/api.php/provide/vod/"]
  },
  {
    "key": "fanqie",
    "name": "番茄资源",
    "api": "https://fqzy.me/api.php/provide/vod/",
    "apis": ["https://fqzy.me/api.php/provide/vod/"]
  },
  {
    "key": "heihei",
    "name": "嘿嘿资源站",
    "api": "https://api.heiapi.cc/api.php/provide/vod/",
    "apis": ["https://api.heiapi.cc/api.php/provide/vod/"]
  },
  {
    "key": "danaizi",
    "name": "大奶子资源",
    "api": "https://apidanaizi.com/api.php/provide/vod/at/json/",
    "apis": ["https://apidanaizi.com/api.php/provide/vod/at/json/", "https://apidanaizi.com/api.php/provide/vod/"]
  },
  {
    "key": "yutu",
    "name": "玉兔资源",
    "api": "https://apiyutu.com/api.php/provide/vod/",
    "apis": ["https://apiyutu.com/api.php/provide/vod/", "https://apiyutu.com/api.php/providedao/vod/", "https://yutuzy1.com/api.php/provide/vod/"]
  },
  {
    "key": "honglou",
    "name": "红楼资源网",
    "api": "https://www.hlzyapi.vip/api.php/provide/vod/",
    "apis": ["https://www.hlzyapi.vip/api.php/provide/vod/", "https://api.doyinapi.com/api.php/provide/vod/", "https://www.hlzy.my/api.php/provide/vod/"]
  },
  {
    "key": "hsck",
    "name": "黄色仓库资源站",
    "api": "https://hsckzy888.com/api.php/provide/vod/from/hsckm3u8/at/json/",
    "apis": ["https://hsckzy888.com/api.php/provide/vod/from/hsckm3u8/at/json/", "https://hsckzy888.com/api.php/provide/vod/at/json/", "https://hsckzy888.com/api.php/provide/vod/from/hsckyun/at/json/", "https://hsckzyapi.com/api.php/provide/vod/from/hsckm3u8/at/json/"]
  },
  {
    "key": "jingpinx",
    "name": "精品X资源",
    "api": "https://www.jingpinx.com/api.php/provide/vod/",
    "apis": ["https://www.jingpinx.com/api.php/provide/vod/"]
  },
  {
    "key": "xinjipin",
    "name": "新极品资源站",
    "api": "https://jipinvip1.com/api.php/provide/vod/",
    "apis": ["https://jipinvip1.com/api.php/provide/vod/", "https://jipinvip.com/api.php/provide/vod/"]
  },
  {
    "key": "jkun",
    "name": "jkun资源站",
    "api": "https://jkunzyapi.com/api.php/provide/vod",
    "apis": ["https://jkunzyapi.com/api.php/provide/vod", "https://jkunzy.com/api.php/provide/vod"]
  },
  {
    "key": "jp98",
    "name": "精品98",
    "api": "https://jp98.vip/api.php/provide/vod/",
    "apis": ["https://jp98.vip/api.php/provide/vod/"]
  },
  {
    "key": "laosep",
    "name": "老色P资源",
    "api": "https://apilsbzy1.com/api.php/provide/vod/at/json/",
    "apis": ["https://apilsbzy1.com/api.php/provide/vod/at/json/", "https://apilsbzy.com/api.php/provide/vod/"]
  },
  {
    "key": "lebo",
    "name": "乐播资源",
    "api": "https://lbapi9.com/api.php/provide/vod/",
    "apis": ["https://lbapi9.com/api.php/provide/vod/"]
  },
  {
    "key": "naixiangxiang",
    "name": "奶香香资源站",
    "api": "https://naixxzy.com/api.php/provide/vod/",
    "apis": ["https://naixxzy.com/api.php/provide/vod/", "https://naixxzy.com/api.php/provide/vod/from/naixx/"]
  },
  {
    "key": "xingba",
    "name": "杏吧资源站",
    "api": "https://sex8zy.com/api.php/provide/vod/",
    "apis": ["https://sex8zy.com/api.php/provide/vod/", "https://xingbazy.com/api.php/provide/vod/"]
  },
  {
    "key": "taohua",
    "name": "桃花资源",
    "api": "https://thzy1.me/api.php/provide/vod/",
    "apis": ["https://thzy1.me/api.php/provide/vod/"]
  },
  {
    "key": "weimi",
    "name": "维密资源站",
    "api": "https://api.weimizy.com/api.php/provide/vod/",
    "apis": ["https://api.weimizy.com/api.php/provide/vod/", "https://api.weimizy3.com/api.php/provide/vod/"]
  },
  {
    "key": "ck",
    "name": "CK伦理资源",
    "api": "https://ckzy.me/api.php/provide/vod/",
    "apis": ["https://ckzy.me/api.php/provide/vod/"]
  },
  {
    "key": "xingye",
    "name": "星夜资源站",
    "api": "https://xyezy.com/api.php/provide/vod/",
    "apis": ["https://xyezy.com/api.php/provide/vod/", "https://xyezy0.com/api.php/provide/vod/", "https://xyezy1.com/api.php/provide/vod/"]
  },
  {
    "key": "lajiao",
    "name": "辣椒资源",
    "api": "https://apilj.com/api.php/provide/vod/",
    "apis": ["https://apilj.com/api.php/provide/vod/", "https://lajiaozy.com/api.php/provide/vod/"]
  },
  {
    "key": "shayu",
    "name": "鲨鱼资源",
    "api": "https://shayuapi.com/api.php/provide/vod/",
    "apis": ["https://shayuapi.com/api.php/provide/vod/", "https://www.shayuzy.com/api.php/provide/vod/"]
  },
  {
    "key": "dadi",
    "name": "大地资源",
    "api": "https://dadiapi.com/api.php/provide/vod/",
    "apis": ["https://dadiapi.com/api.php/provide/vod/", "https://pub.dadiapi.com/api.php/provide/vod/"]
  }
];
const SITE_MAP = {};
for (const s of SITES) SITE_MAP[s.key] = s;

export const meta = {
  id: "caiji",
  name: "采集站合集",
  version: "1.0.0",
  protocol: 1,
  description: "采集站合集 · 25 站分类栏选站 · 搜索聚合 · 无聚合简单版",
  kind: "source",
  mature: true,
  allowInsecureHttp: true,
  defaultHeaders: { "User-Agent": UA },
  timeouts: { read: 25, playback: 30 },
};

function clean(s) {
  return String(s == null ? "" : s)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim();
}
function siteOrigin(site) {
  const m = /^(https?:\/\/[^/]+)/i.exec(site.api);
  return m ? m[1] : site.api;
}
function fixUrl(raw, site) {
  let u = clean(raw);
  if (!u) return "";
  if (u.indexOf("//") === 0) u = "https:" + u;
  else if (u.charAt(0) === "/" && site) u = siteOrigin(site) + u;
  return /^https?:\/\//i.test(u) ? u : "";
}
function parseTime(s) {
  const m = /(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(String(s || ""));
  if (!m) return undefined;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - 8 * 3600000;
  return t > 0 ? t : undefined;
}
function coverRef(pic, site) {
  const url = fixUrl(pic, site);
  return url ? { url, headers: { "User-Agent": UA, Referer: siteOrigin(site) + "/" } } : undefined;
}
const blocked = (item) =>
  TITLE_BLOCK.test(clean(item.vod_name)) || TITLE_BLOCK.test(clean(item.type_name));

export default function (hg) {
  async function requestOnce(site, apiUrl, params, ctx, timeoutMs) {
    const qs = Object.keys(params)
      .filter((k) => params[k] != null && params[k] !== "")
      .map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(String(params[k])))
      .join("&");
    const url = apiUrl + (apiUrl.indexOf("?") >= 0 ? "&" : "?") + qs;
    const om = /^(https?:\/\/[^/]+)/i.exec(apiUrl);
    const res = await hg.http.fetch({
      url,
      method: "GET",
      headers: { "User-Agent": UA, Referer: (om ? om[1] : siteOrigin(site)) + "/", Accept: "*/*" },
      responseType: "text",
      timeoutMs: timeoutMs || 7000,
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
    if (!res.ok) throw new hg.PluginError("UPSTREAM_ERROR", site.name + "接口 HTTP " + res.status);
    let data;
    try { data = JSON.parse(String(res.data || "")); } catch (e) {
      throw new hg.PluginError("UPSTREAM_CHANGED", site.name + "接口返回非 JSON");
    }
    if (!data || typeof data !== "object") throw new hg.PluginError("UPSTREAM_CHANGED", site.name + "接口数据无效");
    if (!Array.isArray(data.list)) data.list = [];
    data.page = parseInt(data.page, 10) || 1;
    data.pagecount = parseInt(data.pagecount, 10) || 1;
    data.total = parseInt(data.total, 10) || 0;
    return data;
  }

  async function requestApi(site, params, ctx, timeoutMs, maxApis) {
    const apis = site.apis && site.apis.length ? site.apis : [site.api];
    const limit = maxApis ? Math.min(maxApis, apis.length) : apis.length;
    let lastErr = null;
    for (let i = 0; i < limit; i++) {
      try {
        return await requestOnce(site, apis[i], params, ctx, timeoutMs);
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        lastErr = e;
      }
    }
    throw lastErr && lastErr.code
      ? lastErr
      : new hg.PluginError("NETWORK", site.name + "接口不可用，请稍后重试");
  }

  function parseSources(item, site) {
    const fromArr = clean(item.vod_play_from) ? String(item.vod_play_from).split("$$$") : [];
    const urlArr = clean(item.vod_play_url) ? String(item.vod_play_url).split("$$$") : [];
    const sources = [];
    urlArr.forEach((raw, i) => {
      const episodes = [];
      String(raw).split("#").forEach((seg) => {
        const s = seg.trim();
        if (!s) return;
        const di = s.indexOf("$");
        const title = di >= 0 ? clean(s.slice(0, di)) : "";
        const url = fixUrl(di >= 0 ? s.slice(di + 1) : s, site);
        if (url) episodes.push({ title: title || (episodes.length ? "第" + (episodes.length + 1) + "集" : "正片"), url });
      });
      if (episodes.length) {
        sources.push({
          name: clean(fromArr[i]) || "线路" + (i + 1),
          episodes,
          m3u8: episodes.filter((e) => /\.m3u8(?:$|[?#&])/i.test(e.url)).length,
        });
      }
    });
    sources.sort((a, b) => b.m3u8 - a.m3u8 || b.episodes.length - a.episodes.length);
    return sources;
  }

  // 列表原始数据 stash，详情命中免请求（模块重载后走接口兜底）
  const stash = new Map();
  function toItem(item, site, titleSuffix) {
    const vodId = clean(item.vod_id);
    if (!vodId) return null;
    if (clean(item.vod_play_url)) {
      stash.set(site.key + ":" + vodId, item);
      if (stash.size > 500) stash.delete(stash.keys().next().value);
    }
    const publishedAt = parseTime(item.vod_time);
    const title = (clean(item.vod_name) || "视频 " + vodId) + (titleSuffix || "");
    return {
      id: site.key + ":" + vodId,
      title: title.slice(0, 200),
      type: "movie",
      cover: coverRef(item.vod_pic, site),
      backdrop: coverRef(item.vod_pic, site),
      description: clean(item.vod_content).slice(0, 500) || undefined,
      tags: [site.name, clean(item.type_name)].filter((v, i, a) => v && a.indexOf(v) === i),
      publishedAt,
      updatedAt: publishedAt,
      year: parseInt(item.vod_year, 10) || undefined,
      episodeCount: 1,
      entryEpisodeId: "main",
    };
  }
  function mapList(data, site, titleSuffix, limit) {
    const items = [];
    for (const raw of data.list) {
      if (blocked(raw)) continue;
      const it = toItem(raw, site, titleSuffix);
      if (it) items.push(it);
      if (limit && items.length >= limit) break;
    }
    return items;
  }

  const listCache = new Map();
  async function siteList(site, page, ctx) {
    const ck = site.key + ":" + page;
    const hit = listCache.get(ck);
    if (hit && Date.now() - hit.t < 300000) return hit.v;
    const data = await requestApi(site, { ac: "videolist", pg: page }, ctx, 8000);
    const out = {
      items: mapList(data, site, ""),
      next: data.page < data.pagecount ? String(page + 1) : null,
      total: data.total || undefined,
    };
    listCache.set(ck, { t: Date.now(), v: out });
    return out;
  }
  const pageOf = (c) => { const p = parseInt(c, 10); return isFinite(p) && p > 0 ? p : 1; };

  function parseCid(raw) {
    const cid = String(raw || "").trim();
    const idx = cid.indexOf(":");
    if (idx < 0) return null;
    const site = SITE_MAP[cid.slice(0, idx)];
    const vodId = cid.slice(idx + 1).trim();
    return site && /^\d+$/.test(vodId) ? { site, vodId, cid: site.key + ":" + vodId } : null;
  }

  const detailCache = new Map();
  async function fetchDetail(parsed, ctx) {
    const hit = detailCache.get(parsed.cid);
    if (hit && Date.now() - hit.t < 300000) return hit.v;
    let item = stash.get(parsed.cid) || null;
    if (!item || !clean(item.vod_play_url)) {
      const data = await requestApi(parsed.site, { ac: "videolist", ids: parsed.vodId }, ctx, 8000);
      item = data.list[0] || null;
    }
    if (!item || !clean(item.vod_play_url)) {
      try {
        const data2 = await requestApi(parsed.site, { ac: "detail", ids: parsed.vodId }, ctx, 8000);
        const item2 = data2.list[0] || null;
        if (item2 && (clean(item2.vod_play_url) || !item)) item = item2;
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        if (!item) throw e;
      }
    }
    if (!item) throw new hg.PluginError("NOT_FOUND", parsed.site.name + "没有这部影片");
    if (blocked(item)) throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    const out = { item, sources: parseSources(item, parsed.site) };
    detailCache.set(parsed.cid, { t: Date.now(), v: out });
    return out;
  }

  return {
    home: {
      async getSections(params, ctx) {
        // 无聚合：首页只取第一站（滴滴）最新，其余站在分类栏选
        const first = SITES[0];
        const latest = await siteList(first, 1, ctx);
        return {
          items: [{
            id: first.key, title: first.name + " · 最新", layout: "row",
            imageAspect: "landscape", items: latest.items.slice(0, 20), more: true,
          }],
          next: null,
        };
      },
      async listSection(params, ctx) {
        const site = SITE_MAP[String(params.sectionId || "")] || SITES[0];
        return siteList(site, pageOf(params.cursor), ctx);
      },
    },
    catalog: {
      async getCategories() {
        return SITES.map((s) => ({ id: s.key, label: s.name }));
      },
      async list(params, ctx) {
        const site = SITE_MAP[String(params.categoryId || "")];
        if (!site) throw new hg.PluginError("INVALID_ARGUMENT", "采集站合集没有这个站");
        return siteList(site, pageOf(params.cursor), ctx);
      },
    },
    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw || TITLE_BLOCK.test(kw)) return { items: [], next: null };
        const startedAt = Date.now();
        const budget = ctx && typeof ctx.deadline === "number"
          ? Math.min(18000, Math.max(4000, ctx.deadline - Date.now() - 1500)) : 18000;
        const items = [];
        // 奥斯卡/红楼/奶香香站方禁用搜索，跳过省时间
        const searchable = SITES.filter((s) => ["aosika", "honglou", "naixiangxiang"].indexOf(s.key) < 0);
        // 逐站聚合改并发分批（宿主并发上限内），单站超时随剩余预算收紧
        for (let i = 0; i < searchable.length; i += 6) {
          const remain = budget - (Date.now() - startedAt);
          if (remain < 1500) break;
          const batch = searchable.slice(i, i + 6);
          const results = await Promise.all(batch.map(async (site) => {
            try {
              const data = await requestApi(site, { ac: "videolist", wd: kw, pg: 1 }, ctx,
                Math.max(1200, Math.min(3500, remain / 2)), 2);
              return mapList(data, site, " [" + site.name + "]", 10);
            } catch (e) {
              if (e && e.code === "CANCELLED") throw e;
              return [];
            }
          }));
          for (const part of results) items.push.apply(items, part);
          if (items.length >= 80) break;
        }
        return { items, next: null };
      },
    },
    media: {
      async getDetail(params, ctx) {
        const parsed = parseCid(params.id);
        if (!parsed) throw new hg.PluginError("INVALID_ARGUMENT", "采集站合集影片 ID 无效");
        const { item, sources } = await fetchDetail(parsed, ctx);
        if (!sources.length) throw new hg.PluginError("CONTENT_LOCKED", parsed.site.name + "该影片暂无播放源");
        const publishedAt = parseTime(item.vod_time);
        const people = [];
        if (clean(item.vod_actor)) clean(item.vod_actor).split(/[,，、\/]/).filter(Boolean).slice(0, 10)
          .forEach((n) => people.push({ name: n.trim(), role: "演员" }));
        if (clean(item.vod_director)) people.push({ name: clean(item.vod_director), role: "导演" });
        const tags = [parsed.site.name, clean(item.type_name), clean(item.vod_area), clean(item.vod_year)]
          .filter((v, i, a) => v && a.indexOf(v) === i);
        const desc = (clean(item.vod_time) ? "更新：" + clean(item.vod_time).slice(0, 16) + "\n" : "") +
          clean(item.vod_content);
        return {
          id: parsed.cid,
          title: (clean(item.vod_name) || parsed.vodId).slice(0, 200),
          type: "movie",
          cover: coverRef(item.vod_pic, parsed.site),
          backdrop: coverRef(item.vod_pic, parsed.site),
          description: desc.slice(0, 5000) || undefined,
          tags: tags.slice(0, 20),
          publishedAt,
          updatedAt: publishedAt,
          year: parseInt(item.vod_year, 10) || undefined,
          episodeCount: sources[0].episodes.length,
          people: people.length ? people : undefined,
          playlists: [{
            id: "main",
            label: sources[0].name,
            kind: "main",
            episodes: sources[0].episodes.map((ep, i) => ({
              id: sources[0].episodes.length > 1 ? String(i) : "main",
              index: i + 1,
              label: ep.title,
              title: ep.title,
              airDate: publishedAt,
              thumbnail: coverRef(item.vod_pic, parsed.site),
            })),
          }],
        };
      },
      async resolvePlayback(params, ctx) {
        const parsed = parseCid(params.mediaId);
        if (!parsed) throw new hg.PluginError("INVALID_ARGUMENT", "采集站合集播放参数无效");
        const { sources } = await fetchDetail(parsed, ctx);
        if (!sources.length) throw new hg.PluginError("CONTENT_LOCKED", parsed.site.name + "该影片暂无播放源");
        let src = sources[0];
        if (params.serverId) {
          const hit = sources.filter((s) => s.name === params.serverId)[0];
          if (hit) src = hit;
        }
        let epIdx = parseInt(params.episodeId, 10);
        if (!isFinite(epIdx) || epIdx < 0 || epIdx >= src.episodes.length) epIdx = 0;
        const ep = src.episodes[epIdx];
        // 原始 m3u8 直给宿主播放（红楼等 CF 域名也直给，不预抓）
        return {
          streams: [{
            url: ep.url,
            kind: "media",
            format: /\.m3u8(?:$|[?#&])/i.test(ep.url) ? "hls" : "progressive",
            label: src.name,
            serverId: src.name,
            headers: { "User-Agent": UA, Referer: siteOrigin(parsed.site) + "/" },
          }],
          servers: sources.map((s) => ({ id: s.name, label: s.name })),
        };
      },
      async matchUrl() { return null; },
    },
    endpoints: {
      async list() {
        return [{ id: "caiji", label: "采集站合集（25站）", url: siteOrigin(SITES[0]) }];
      },
    },
  };
}
