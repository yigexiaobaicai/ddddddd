// 香奶儿 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 xiangnaier.js（单文件直导入）；
// 或与 manifest.json 放同一专用目录，用「选择列表所在目录」授权后点 manifest.json。
// 本插件 mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果香奶儿 v1.0.0 转写：纯接口采集站 https://www.gdlsp.com/api/xml.php
// （无网页版官网），ac=videolist/detail、t=tid 分类 20–32 共 13 类、
// wd= 搜索、pg= 分页。接口不返回分类名，沿用「分类20–31+动漫」命名。
// 封面 *.xiangerwa.com jpg 直链 ImageRef 带 UA/Referer，播放
// *.balecao.com m3u8 直链，多线路用 servers 表达。敏感标题词在
// 列表/搜索阶段过滤，详情拒绝兜底。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const ORIGIN = "https://www.gdlsp.com";
const API_PATH = "/api/xml.php";
const TITLE_BLOCK = /偷拍|偷窥|学生|校园|萝莉|乱伦|迷奸|强奸|下药|未成年|痴汉|性骚扰|童颜|探花|隐摄/;

const CATEGORIES = [
  { id: "latest", label: "最新" },
  { id: "20", label: "分类20" }, { id: "21", label: "分类21" },
  { id: "22", label: "分类22" }, { id: "23", label: "分类23" },
  { id: "24", label: "分类24" }, { id: "25", label: "分类25" },
  { id: "26", label: "分类26" }, { id: "27", label: "分类27" },
  { id: "28", label: "分类28" }, { id: "29", label: "分类29" },
  { id: "30", label: "分类30" }, { id: "31", label: "分类31" },
  { id: "32", label: "动漫" },
];
const CAT_LABEL = {};
for (const c of CATEGORIES) CAT_LABEL[c.id] = c.label;

export const meta = {
  id: "xiangnaier",
  name: "香奶儿",
  version: "1.0.0",
  protocol: 1,
  description: "香奶儿 · 最新+13 分类 · 搜索 · 纯接口采集站",
  kind: "source",
  mature: true,
  linkDomains: ["www.gdlsp.com"],
  defaultHeaders: { "User-Agent": UA, Referer: ORIGIN + "/" },
  timeouts: { read: 25, playback: 30 },
};

function clean(s) {
  return String(s == null ? "" : s)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim();
}
function fixUrl(raw) {
  let u = clean(raw);
  if (!u) return "";
  if (u.indexOf("//") === 0) u = "https:" + u;
  else if (u.charAt(0) === "/") u = ORIGIN + u;
  return /^https?:\/\//i.test(u) ? u : "";
}
function parseTime(s) {
  const m = /(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(String(s || ""));
  if (!m) return undefined;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - 8 * 3600000;
  return t > 0 ? t : undefined;
}
function coverRef(pic) {
  const url = fixUrl(pic);
  return url ? { url, headers: { "User-Agent": UA, Referer: ORIGIN + "/" } } : undefined;
}

export default function (hg) {
  async function requestApi(params, ctx) {
    const qs = Object.keys(params)
      .filter((k) => params[k] != null && params[k] !== "")
      .map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(String(params[k])))
      .join("&");
    let res;
    try {
      res = await hg.http.fetch({
        url: ORIGIN + API_PATH + "?" + qs,
        method: "GET",
        headers: { "User-Agent": UA, Referer: ORIGIN + "/", Accept: "*/*" },
        responseType: "text",
        timeoutMs: 10000,
        credentials: "omit",
        signal: ctx && ctx.signal,
      });
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
      throw new hg.PluginError("NETWORK", "香奶儿接口不可用，请稍后重试");
    }
    if (res.status === 429) throw new hg.PluginError("RATE_LIMITED", "香奶儿暂时限流，请稍后再试", { retryAfterSec: 60 });
    if (!res.ok) throw new hg.PluginError("UPSTREAM_ERROR", "香奶儿接口 HTTP " + res.status);
    const body = String(res.data || "");
    if (body.indexOf("<rss") < 0 && body.indexOf("<list") < 0) {
      throw new hg.PluginError("UPSTREAM_CHANGED", "香奶儿接口结构已变化");
    }
    return parseXml(body);
  }

  function attr(attrs, name) {
    const m = new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')", "i").exec(attrs || "");
    return m ? clean(m[1] != null ? m[1] : m[2]) : "";
  }
  function tag(block, name) {
    const m = new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + name + ">", "i").exec(block || "");
    return m ? m[1] : "";
  }
  function parseXml(text) {
    let page = 1, pagecount = 1, total = 0;
    const lm = /<list\b([^>]*)>/i.exec(text);
    if (lm) {
      page = parseInt(attr(lm[1], "page"), 10) || 1;
      pagecount = parseInt(attr(lm[1], "pagecount"), 10) || 1;
      total = parseInt(attr(lm[1], "recordcount"), 10) || 0;
    }
    const items = [];
    const re = /<video\b[^>]*>([\s\S]*?)<\/video>/gi;
    let m;
    while ((m = re.exec(text))) {
      const b = m[1];
      const dl = tag(b, "dl") || b;
      const from = [], urls = [];
      const ddRe = /<dd\b([^>]*)>([\s\S]*?)<\/dd>/gi;
      let dm;
      while ((dm = ddRe.exec(dl))) {
        from.push(attr(dm[1], "flag") || clean(tag(b, "dt")) || "线路" + (from.length + 1));
        urls.push(clean(dm[2]));
      }
      items.push({
        id: clean(tag(b, "id")),
        tid: clean(tag(b, "tid")),
        typeName: clean(tag(b, "type")),
        title: clean(tag(b, "name")),
        pic: clean(tag(b, "pic")),
        remark: clean(tag(b, "note") || tag(b, "state")),
        time: clean(tag(b, "last") || tag(b, "time")),
        desc: clean(tag(b, "des")),
        actor: clean(tag(b, "actor")),
        director: clean(tag(b, "director")),
        area: clean(tag(b, "area")),
        year: clean(tag(b, "year")),
        playFrom: from.join("$$$"),
        playUrl: urls.join("$$$"),
      });
    }
    return { page, pagecount, total, items };
  }

  function parseSources(item) {
    const fromArr = item.playFrom ? item.playFrom.split("$$$") : [];
    const urlArr = item.playUrl ? item.playUrl.split("$$$") : [];
    const sources = [];
    urlArr.forEach((raw, i) => {
      const episodes = [];
      String(raw).split("#").forEach((seg) => {
        const s = seg.trim();
        if (!s) return;
        const di = s.indexOf("$");
        const title = di >= 0 ? clean(s.slice(0, di)) : "";
        const url = fixUrl(di >= 0 ? s.slice(di + 1) : s);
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

  function toItem(it) {
    const publishedAt = parseTime(it.time);
    return {
      id: it.id,
      title: (it.title || "视频 " + it.id).slice(0, 200),
      type: "movie",
      cover: coverRef(it.pic),
      backdrop: coverRef(it.pic),
      description: it.desc ? it.desc.slice(0, 500) : undefined,
      tags: [it.typeName || CAT_LABEL[it.tid] || ""].filter(Boolean),
      publishedAt,
      updatedAt: publishedAt,
      year: parseInt(it.year, 10) || (publishedAt ? new Date(publishedAt).getFullYear() : undefined),
      episodeCount: 1,
      entryEpisodeId: "main",
    };
  }
  const blocked = (it) => TITLE_BLOCK.test(it.title || "") || TITLE_BLOCK.test(it.typeName || "");

  const listCache = new Map();
  async function listPage(params, page, ctx) {
    const ck = JSON.stringify(params) + page;
    const hit = listCache.get(ck);
    if (hit && Date.now() - hit.t < 180000) return hit.v;
    const data = await requestApi(Object.assign({}, params, { pg: page }), ctx);
    const items = data.items.filter((it) => it.id && !blocked(it)).map(toItem);
    const out = { items, next: data.page < data.pagecount ? String(page + 1) : null, total: data.total || undefined };
    listCache.set(ck, { t: Date.now(), v: out });
    return out;
  }
  const pageOf = (c) => { const p = parseInt(c, 10); return isFinite(p) && p > 0 ? p : 1; };

  const detailCache = new Map();
  async function fetchDetail(vid, ctx) {
    const hit = detailCache.get(vid);
    if (hit && Date.now() - hit.t < 300000) return hit.v;
    const data = await requestApi({ ac: "detail", ids: vid }, ctx);
    const item = data.items[0];
    if (!item) throw new hg.PluginError("NOT_FOUND", "香奶儿没有这部影片");
    if (blocked(item)) throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    const out = { item, sources: parseSources(item) };
    detailCache.set(vid, { t: Date.now(), v: out });
    return out;
  }

  return {
    home: {
      async getSections(params, ctx) {
        const latest = await listPage({ ac: "videolist" }, 1, ctx);
        const sections = [
          { id: "latest", title: "最新", layout: "row", imageAspect: "landscape", items: latest.items.slice(0, 20), more: true },
        ];
        try {
          const anime = await listPage({ ac: "videolist", t: "32" }, 1, ctx);
          if (anime.items.length) {
            sections.push({ id: "32", title: "动漫", layout: "row", imageAspect: "landscape", items: anime.items.slice(0, 20), more: true });
          }
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        const id = String(params.sectionId || "latest");
        if (!CAT_LABEL[id]) throw new hg.PluginError("INVALID_ARGUMENT", "香奶儿没有分区 " + id);
        return listPage(id === "latest" ? { ac: "videolist" } : { ac: "videolist", t: id }, pageOf(params.cursor), ctx);
      },
    },
    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        const cat = String(params.categoryId || "latest");
        if (!CAT_LABEL[cat]) throw new hg.PluginError("INVALID_ARGUMENT", "香奶儿没有分类 " + cat);
        return listPage(cat === "latest" ? { ac: "videolist" } : { ac: "videolist", t: cat }, pageOf(params.cursor), ctx);
      },
    },
    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw) return { items: [], next: null };
        if (TITLE_BLOCK.test(kw)) return { items: [], next: null };
        return listPage({ ac: "videolist", wd: kw }, pageOf(params.cursor), ctx);
      },
    },
    media: {
      async getDetail(params, ctx) {
        const vid = String(params.id || "").trim();
        if (!/^\d+$/.test(vid)) throw new hg.PluginError("INVALID_ARGUMENT", "香奶儿影片 ID 无效");
        const { item, sources } = await fetchDetail(vid, ctx);
        if (!sources.length) throw new hg.PluginError("CONTENT_LOCKED", "香奶儿该影片暂无播放源");
        const publishedAt = parseTime(item.time);
        const people = [];
        if (item.actor) item.actor.split(/[,，、\/]/).filter(Boolean).slice(0, 10)
          .forEach((n) => people.push({ name: n.trim(), role: "演员" }));
        if (item.director) people.push({ name: item.director, role: "导演" });
        const tags = [item.typeName || CAT_LABEL[item.tid] || "", item.area, item.year].filter(Boolean);
        const desc = (item.time ? "更新：" + item.time.slice(0, 16) + "\n" : "") + (item.desc || "");
        return {
          id: vid,
          title: (item.title || vid).slice(0, 200),
          type: "movie",
          cover: coverRef(item.pic),
          backdrop: coverRef(item.pic),
          description: desc.slice(0, 5000) || undefined,
          tags: tags.slice(0, 20),
          publishedAt,
          updatedAt: publishedAt,
          year: parseInt(item.year, 10) || undefined,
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
              thumbnail: coverRef(item.pic),
            })),
          }],
        };
      },
      async resolvePlayback(params, ctx) {
        const vid = String(params.mediaId || "").trim();
        if (!/^\d+$/.test(vid)) throw new hg.PluginError("INVALID_ARGUMENT", "香奶儿播放参数无效");
        const { sources } = await fetchDetail(vid, ctx);
        if (!sources.length) throw new hg.PluginError("CONTENT_LOCKED", "香奶儿该影片暂无播放源");
        let src = sources[0];
        if (params.serverId) {
          const hit = sources.filter((s) => s.name === params.serverId)[0];
          if (hit) src = hit;
        }
        let epIdx = parseInt(params.episodeId, 10);
        if (!isFinite(epIdx) || epIdx < 0 || epIdx >= src.episodes.length) epIdx = 0;
        const ep = src.episodes[epIdx];
        return {
          streams: [{
            url: ep.url,
            kind: "media",
            format: /\.m3u8(?:$|[?#&])/i.test(ep.url) ? "hls" : "progressive",
            label: src.name,
            serverId: src.name,
            headers: { "User-Agent": UA, Referer: ORIGIN + "/" },
          }],
          servers: sources.map((s) => ({ id: s.name, label: s.name })),
        };
      },
      async matchUrl(params) {
        const url = String(params.url || "");
        const m = /gdlsp\.com[^#]*[?&]ids?=(\d+)/i.exec(url);
        return m ? { mediaId: m[1], episodeId: "main" } : null;
      },
    },
    endpoints: {
      async list() {
        return [{ id: "www.gdlsp.com", label: "www.gdlsp.com", url: ORIGIN }];
      },
    },
  };
}
