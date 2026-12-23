// 黄色仓库资源站 — HGhub 插件（HPP protocol 1，单文件 ES 模块）
// 由小果黄色仓库资源站 v1.0.1 转写：MacCMS 采集接口，JSON/XML 自动回退，
// 8 域名 JSON/XML + hsckm3u8 兜底路由，播放旧域名重写到 hsm3.hwzcfz.com，成功线路 hg.storage 落盘记住。
// 分类以接口 ac=list 动态发现为准（站方会 renumber，写死 id 会错位），
// 动态拉取失败才用内嵌默认分类；父级聚合分类不展示。
// 敏感分类（学生/偷拍/探花/萝莉/乱伦/强奸/换脸/SM重口等）按分类名
// 排除，列表/搜索按 type_name+标题过滤，详情拒绝兜底。
// 封面明文直链 ImageRef 带浏览器 UA/Referer（img.omutf.com 等图床 jpg 直链）；
// 详情多播放源用 servers 表达（默认 m3u8 最多/优选播放器一条），
// 非 m3u8/mp4 直链走解析页 kind:"page"。列表/详情带 publishedAt。

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

export const meta = {
  id: "hsckzy",
  name: "黄色仓库资源站",
  version: "1.0.0",
  protocol: 1,
  description: "黄色仓库资源站 · 动态分类 · 搜索 · MacCMS 多域名 JSON/XML 回退 · 多线路播放",
  kind: "source",
  mature: true,
  allowInsecureHttp: true,
  linkDomains: ["hsckzy888.com","hsckzyapi.com","hsckzy.com","hsckzy.vip","hsckzy.xyz","hsckzy001.com","hsckzy.net","hszyckapi.vip"],
  defaultHeaders: { "User-Agent": UA, Referer: "https://hsckzy888.com/" },
  timeouts: { read: 25, playback: 30 },
};

const PRIMARY_ORIGIN = "https://hsckzy888.com";
const PARSER_PREFIX = "https://jx.bfhsck.com/m3u8/?url=";
const PREFERRED_PLAYER = "hsckm3u8";
const OLD_IMAGE_HOSTS = [];
const NEW_IMAGE_HOST = "";
const OLD_PLAY_HOSTS = ["hsm3.fhu3hh.com"];
const NEW_PLAY_HOST = "hsm3.hwzcfz.com";
const PARENT_IDS = ["1","2","3","5","30"];
const ALLOW_SEARCH_DISABLED = true;
const ROUTES = [
 {
  "origin": "https://hsckzy888.com",
  "path": "/api.php/provide/vod/at/json/",
  "mode": "json"
 },
 {
  "origin": "https://hsckzy888.com",
  "path": "/api.php/provide/vod/at/xml/",
  "mode": "xml"
 },
 {
  "origin": "https://hsckzyapi.com",
  "path": "/api.php/provide/vod/at/json/",
  "mode": "json"
 },
 {
  "origin": "https://hsckzyapi.com",
  "path": "/api.php/provide/vod/at/xml/",
  "mode": "xml"
 },
 {
  "origin": "https://hsckzy.com",
  "path": "/api.php/provide/vod/at/json/",
  "mode": "json"
 },
 {
  "origin": "https://hsckzy.com",
  "path": "/api.php/provide/vod/at/xml/",
  "mode": "xml"
 },
 {
  "origin": "https://hsckzy.vip",
  "path": "/api.php/provide/vod/at/json/",
  "mode": "json"
 },
 {
  "origin": "https://hsckzy.vip",
  "path": "/api.php/provide/vod/at/xml/",
  "mode": "xml"
 },
 {
  "origin": "https://hsckzy.xyz",
  "path": "/api.php/provide/vod/at/json/",
  "mode": "json"
 },
 {
  "origin": "https://hsckzy.xyz",
  "path": "/api.php/provide/vod/at/xml/",
  "mode": "xml"
 },
 {
  "origin": "https://hsckzy001.com",
  "path": "/api.php/provide/vod/at/json/",
  "mode": "json"
 },
 {
  "origin": "https://hsckzy001.com",
  "path": "/api.php/provide/vod/at/xml/",
  "mode": "xml"
 },
 {
  "origin": "https://hsckzy.net",
  "path": "/api.php/provide/vod/at/json/",
  "mode": "json"
 },
 {
  "origin": "https://hsckzy.net",
  "path": "/api.php/provide/vod/at/xml/",
  "mode": "xml"
 },
 {
  "origin": "https://hszyckapi.vip",
  "path": "/api.php/provide/vod/at/json/",
  "mode": "json"
 },
 {
  "origin": "https://hszyckapi.vip",
  "path": "/api.php/provide/vod/at/xml/",
  "mode": "xml"
 }
];
const FALLBACK_M3U8_ROUTES = [{"origin":"https://hsckzy888.com","path":"/api.php/provide/vod/from/hsckm3u8/at/json/","mode":"json"},{"origin":"https://hsckzy888.com","path":"/api.php/provide/vod/from/hsckm3u8/at/xml/","mode":"xml"},{"origin":"https://hsckzyapi.com","path":"/api.php/provide/vod/from/hsckm3u8/at/xml/","mode":"xml"}];
const DEFAULT_CATEGORIES = [
 {
  "id": "6",
  "label": "网红主播"
 },
 {
  "id": "7",
  "label": "国产传媒"
 },
 {
  "id": "9",
  "label": "国产自拍"
 },
 {
  "id": "10",
  "label": "人妻熟女"
 },
 {
  "id": "11",
  "label": "日本无码"
 },
 {
  "id": "12",
  "label": "美乳巨乳"
 },
 {
  "id": "14",
  "label": "制服诱惑"
 },
 {
  "id": "15",
  "label": "口交视频"
 },
 {
  "id": "16",
  "label": "自慰系列"
 },
 {
  "id": "18",
  "label": "欧美精品"
 },
 {
  "id": "19",
  "label": "中文字幕"
 },
 {
  "id": "20",
  "label": "伦理三级"
 },
 {
  "id": "21",
  "label": "日韩精品"
 },
 {
  "id": "22",
  "label": "动漫精品"
 },
 {
  "id": "23",
  "label": "黑丝诱惑"
 },
 {
  "id": "24",
  "label": "AV明星"
 },
 {
  "id": "26",
  "label": "AV解说"
 },
 {
  "id": "29",
  "label": "男同女同"
 },
 {
  "id": "31",
  "label": "网曝门"
 },
 {
  "id": "32",
  "label": "国产精华"
 },
 {
  "id": "33",
  "label": "日本有码"
 },
 {
  "id": "34",
  "label": "无码中文"
 },
 {
  "id": "35",
  "label": "有码中文"
 },
 {
  "id": "36",
  "label": "欧美无码"
 },
 {
  "id": "37",
  "label": "日韩综合"
 },
 {
  "id": "39",
  "label": "人妖系列"
 },
 {
  "id": "40",
  "label": "剧情伦理"
 },
 {
  "id": "41",
  "label": "网红头条"
 },
 {
  "id": "42",
  "label": "OnlyFans"
 },
 {
  "id": "43",
  "label": "AI短剧"
 },
 {
  "id": "44",
  "label": "糖心Vlog"
 }
];
const SENSITIVE_CAT = /偷拍|偷窥|学生|校园|萝莉|乱伦|迷奸|强奸|下药|未成年|痴汉|性骚扰|童颜|探花|隐摄|少女|幼女|初中|高中生|换脸|重口|重味|强制|侵犯|人兽|催眠|洗脑|SM|调教/;
const TITLE_BLOCK = /偷拍|偷窥|学生|校园|萝莉|乱伦|迷奸|强奸|下药|未成年|痴汉|性骚扰|童颜|探花|隐摄|少女|幼女|初中|高中生|换脸|强制侵犯|人兽/;

export default function (hg) {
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
    const m = /(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(String(v || ""));
    if (!m) return undefined;
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - 8 * 3600000;
    return t > 0 ? t : undefined;
  }
  function replaceHosts(url, oldHosts, newHost) {
    let u = url;
    if (!u || !oldHosts.length || !newHost) return u;
    for (const oldH of oldHosts) {
      const re = new RegExp("^(https?:\\/\\/|\\/\\/)(?:[a-z0-9-]+\\.)?" +
        oldH.replace(/\./g, "\\.") + "(?=[\\/:?#]|$)", "i");
      if (re.test(u)) { u = u.replace(re, "$1" + newHost); break; }
    }
    return u;
  }
  function fixUrl(raw, base) {
    let u = clean(raw);
    if (!u) return "";
    if (u.indexOf("//") === 0) u = "https:" + u;
    else if (!/^https?:\/\//i.test(u)) u = (base || PRIMARY_ORIGIN) + (u.charAt(0) === "/" ? u : "/" + u);
    return /^https?:\/\//i.test(u) ? u : "";
  }
  function coverRef(raw, base) {
    let url = replaceHosts(fixUrl(raw, base), OLD_IMAGE_HOSTS, NEW_IMAGE_HOST);
    if (!url) return undefined;
    if (url.indexOf("http://") === 0) url = "https://" + url.slice(7);
    return { url, headers: { "User-Agent": UA, Referer: PRIMARY_ORIGIN + "/" } };
  }
  function fixPlayUrl(raw, base) {
    return replaceHosts(fixUrl(raw, base), OLD_PLAY_HOSTS, NEW_PLAY_HOST);
  }
  const isM3u8 = (url) => /^https?:\/\//i.test(url || "") && /\.m3u8(?:$|[?#&])/i.test(url) && url.indexOf("?url=") < 0;

  // ---------- 接口请求（多域名 JSON/XML 回退，成功线路落盘） ----------
  async function orderedRoutes(override) {
    const all = override || ROUTES;
    if (override) return all;
    let saved = "";
    try { saved = String((await hg.storage.get("route")) || ""); } catch (e) {}
    const current = hg.endpoint && hg.endpoint.current;
    const front = [];
    if (current) for (const r of all) if (r.origin === current.url) front.push(r);
    if (saved) {
      const hit = all.filter((r) => r.origin + "|" + r.mode + "|" + r.path === saved)[0];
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
    return parts.join("&");
  }
  function getAttr(attrStr, name) {
    const m = new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')", "i").exec(attrStr || "");
    return m ? clean(m[1] != null ? m[1] : m[2]) : "";
  }
  function tagValue(block, tag) {
    const m = new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tag + ">", "i").exec(block || "");
    return m ? m[1] : "";
  }
  function parseXml(body) {
    if (body.indexOf("<rss") < 0 && body.indexOf("<list") < 0 && body.indexOf("<video") < 0) {
      throw new Error("XML 响应结构无效");
    }
    const listM = /<list\b([^>]*)>/i.exec(body);
    const classes = [];
    const classBlock = tagValue(body, "class");
    if (classBlock) {
      const tyRe = /<ty\b([^>]*)>([\s\S]*?)<\/ty>/gi;
      let tm;
      while ((tm = tyRe.exec(classBlock)) !== null) {
        classes.push({ type_id: getAttr(tm[1], "id"), type_name: clean(tm[2]) });
      }
    }
    const items = [];
    const videoRe = /<video\b[^>]*>([\s\S]*?)<\/video>/gi;
    let m;
    while ((m = videoRe.exec(body)) !== null) {
      const block = m[1];
      const playFrom = [], playUrl = [];
      const dl = tagValue(block, "dl") || block;
      const ddRe = /<dd\b([^>]*)>([\s\S]*?)<\/dd>/gi;
      let dm;
      while ((dm = ddRe.exec(dl)) !== null) {
        playFrom.push(getAttr(dm[1], "flag") || "线路" + (playFrom.length + 1));
        playUrl.push(clean(dm[2]));
      }
      items.push({
        vod_id: clean(tagValue(block, "id")), type_id: clean(tagValue(block, "tid")),
        type_name: clean(tagValue(block, "type")), vod_name: tagValue(block, "name"),
        vod_pic: tagValue(block, "pic"),
        vod_remarks: tagValue(block, "note") || tagValue(block, "state"),
        vod_time: tagValue(block, "last") || tagValue(block, "time"),
        vod_content: tagValue(block, "des"), vod_actor: clean(tagValue(block, "actor")),
        vod_area: clean(tagValue(block, "area")), vod_year: clean(tagValue(block, "year")),
        vod_play_from: playFrom.join("$$$"), vod_play_url: playUrl.join("$$$"),
      });
    }
    return {
      page: listM ? parseInt(getAttr(listM[1], "page"), 10) || 1 : 1,
      pagecount: listM ? parseInt(getAttr(listM[1], "pagecount"), 10) || 1 : 1,
      total: listM ? parseInt(getAttr(listM[1], "recordcount"), 10) || 0 : 0,
      list: items, classes,
    };
  }
  function parseJson(body) {
    const data = JSON.parse(body);
    if (!data || typeof data !== "object" || !Array.isArray(data.list)) {
      throw new Error("JSON 响应结构无效");
    }
    if (data.code != null && Number(data.code) !== 1 && data.msg) throw new Error(String(data.msg));
    return {
      page: parseInt(data.page, 10) || 1,
      pagecount: parseInt(data.pagecount, 10) || 1,
      total: parseInt(data.total, 10) || data.list.length,
      list: data.list,
      classes: Array.isArray(data["class"]) ? data["class"] : [],
    };
  }
  async function requestApi(params, ctx, override) {
    const startedAt = Date.now();
    const deadline = ctx && typeof ctx.deadline === "number" ? ctx.deadline : startedAt + 24000;
    let lastError = null;
    for (const route of await orderedRoutes(override)) {
      const remain = deadline - Date.now();
      if (remain < 2500) break;
      try {
        const res = await hg.http.fetch({
          url: route.origin + route.path + "?" + buildQuery(params),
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
        if (!override) {
          try { await hg.storage.set("route", route.origin + "|" + route.mode + "|" + route.path); } catch (e) {}
        }
        return { route, data };
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        lastError = e;
      }
    }
    throw new hg.PluginError("NETWORK",
      "黄色仓库资源站" + "接口不可用，请稍后重试" +
      (lastError && lastError.message ? "（" + lastError.message + "）" : ""));
  }

  // ---------- 分类（动态发现 + 敏感排除） ----------
  let catsMemo = null;
  function filterCats(rawList) {
    const seen = {}, out = [], excludedIds = {};
    for (const c of rawList || []) {
      const id = String(c.type_id != null ? c.type_id : c.id || "").trim();
      const label = clean(c.type_name != null ? c.type_name : c.label || c.name);
      if (!id || !label || seen[id]) continue;
      seen[id] = 1;
      if (SENSITIVE_CAT.test(label)) { excludedIds[id] = 1; continue; }
      if (PARENT_IDS.indexOf(id) >= 0) continue;
      out.push({ id, label });
    }
    return { cats: out, excludedIds };
  }
  async function ensureCats(ctx) {
    if (catsMemo && Date.now() - catsMemo.at < 6 * 3600000) return catsMemo;
    try {
      const saved = await hg.storage.get("cats");
      if (saved && saved.cats && saved.cats.length && Date.now() - saved.at < 6 * 3600000) {
        catsMemo = saved;
        return catsMemo;
      }
    } catch (e) {}
    try {
      const { data } = await requestApi({ ac: "list", pg: 1 }, ctx);
      const f = filterCats(data.classes);
      if (f.cats.length >= 3) {
        catsMemo = { cats: f.cats, excludedIds: f.excludedIds, at: Date.now() };
        try { await hg.storage.set("cats", catsMemo); } catch (e) {}
        return catsMemo;
      }
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
    }
    const f = filterCats(DEFAULT_CATEGORIES);
    catsMemo = { cats: f.cats, excludedIds: f.excludedIds, at: Date.now() };
    return catsMemo;
  }
  function catLabel(cats, id) {
    const hit = cats.filter((c) => c.id === String(id))[0];
    return hit ? hit.label : "";
  }
  function blocked(item, excludedIds) {
    const tid = String(item.type_id || "").trim();
    if (excludedIds && excludedIds[tid]) return true;
    if (SENSITIVE_CAT.test(clean(item.type_name))) return true;
    if (TITLE_BLOCK.test(clean(item.vod_name))) return true;
    return false;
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
        let title = "", url = "";
        if (dollar >= 0) { title = clean(s.slice(0, dollar)); url = fixPlayUrl(s.slice(dollar + 1), baseOrigin); }
        else url = fixPlayUrl(s, baseOrigin);
        if (!url) continue;
        if (isM3u8(url)) m3u8Count++;
        episodes.push({ title: title || "正片", url });
      }
      if (episodes.length) {
        episodes.forEach((ep, j) => {
          if (ep.title === "正片" && episodes.length > 1) ep.title = "第" + (j + 1) + "集";
        });
        sources.push({ name, episodes, m3u8Count });
      }
    });
    return sources;
  }
  function bestSourceIndex(sources) {
    let best = 0;
    for (let i = 1; i < sources.length; i++) {
      const cur = sources[i], b = sources[best];
      if (cur.m3u8Count > b.m3u8Count) { best = i; continue; }
      if (cur.m3u8Count === b.m3u8Count) {
        const curPref = PREFERRED_PLAYER && cur.name.toLowerCase().indexOf(PREFERRED_PLAYER) >= 0;
        const bestPref = PREFERRED_PLAYER && b.name.toLowerCase().indexOf(PREFERRED_PLAYER) >= 0;
        if ((curPref && !bestPref) || (curPref === bestPref && cur.episodes.length > b.episodes.length)) best = i;
      }
    }
    return best;
  }
  function toItem(item, baseOrigin, cats, fallbackLabel) {
    if (!item || typeof item !== "object") return null;
    const cid = String(item.vod_id || "").trim();
    if (!cid) return null;
    const title = clean(item.vod_name) || "视频 " + cid;
    const cover = coverRef(item.vod_pic, baseOrigin);
    const publishedAt = parseTime(clean(item.vod_time));
    const catName = clean(item.type_name) || catLabel(cats, item.type_id) || fallbackLabel || "";
    const remark = clean(item.vod_remarks);
    return {
      id: cid, title: title.slice(0, 200), type: "movie",
      cover, backdrop: cover,
      description: clean(item.vod_content || item.vod_blurb).slice(0, 2000) || undefined,
      tags: catName ? [catName] : undefined,
      badge: remark ? remark.slice(0, 8) : undefined,
      episodeCount: 1, entryEpisodeId: "ep-0",
      publishedAt, updatedAt: publishedAt,
      year: parseInt(item.vod_year, 10) || undefined,
    };
  }
  const listCache = new Map();
  async function listPage(params, page, fallbackLabel, ctx) {
    const ck = JSON.stringify(params);
    const hit = listCache.get(ck);
    if (hit && Date.now() - hit.t < 180000) return hit.v;
    const { cats, excludedIds } = await ensureCats(ctx);
    const { route, data } = await requestApi(params, ctx);
    const items = [];
    for (const raw of data.list || []) {
      if (blocked(raw, excludedIds)) continue;
      const item = toItem(raw, route.origin, cats, fallbackLabel);
      if (item) items.push(item);
    }
    let hasMore = data.page < data.pagecount;
    if (!hasMore && data.pagecount <= 1 && (data.list || []).length >= 20 && page === 1 && !data.total) hasMore = true;
    const v = { items, next: hasMore ? String(page + 1) : null, total: data.total || undefined };
    listCache.set(ck, { t: Date.now(), v });
    return v;
  }
  const pageOf = (cursor) => { const p = parseInt(cursor, 10); return isFinite(p) && p > 0 ? p : 1; };
  async function catalogList(catId, page, ctx) {
    if (catId === "latest") return listPage({ ac: "detail", pg: page }, page, "最新", ctx);
    const { cats } = await ensureCats(ctx);
    const cat = cats.filter((c) => c.id === catId)[0];
    if (!cat) throw new hg.PluginError("INVALID_ARGUMENT", "黄色仓库资源站" + "没有分类 " + catId);
    return listPage({ ac: "detail", pg: page, t: cat.id }, page, cat.label, ctx);
  }

  // ---------- 详情与播放 ----------
  const detailCache = new Map();
  async function fetchDetail(cid, ctx, fresh) {
    const hit = detailCache.get(cid);
    if (!fresh && hit && Date.now() - hit.t < 120000) return hit.v;
    const { cats, excludedIds } = await ensureCats(ctx);
    const { route, data } = await requestApi({ ac: "detail", ids: cid }, ctx);
    const item = (data.list || [])[0];
    if (!item) throw new hg.PluginError("NOT_FOUND", "黄色仓库资源站" + "未找到视频 " + cid);
    if (blocked(item, excludedIds)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一个");
    }
    let sources = parsePlaySources(item, route.origin);
    let best = sources.length ? bestSourceIndex(sources) : -1;
    if (FALLBACK_M3U8_ROUTES.length && (best < 0 || sources[best].m3u8Count === 0)) {
      try {
        const fb = await requestApi({ ac: "detail", ids: cid }, ctx, FALLBACK_M3U8_ROUTES);
        const fbItem = (fb.data.list || [])[0];
        if (fbItem) {
          const extra = parsePlaySources(fbItem, fb.route.origin);
          const extraBest = extra.length ? bestSourceIndex(extra) : -1;
          if (extraBest >= 0 && extra[extraBest].m3u8Count > 0) { sources = extra; best = extraBest; }
        }
      } catch (e) { if (e && e.code === "CANCELLED") throw e; }
    }
    if (!sources.length) throw new hg.PluginError("CONTENT_LOCKED", "黄色仓库资源站" + "该视频暂无播放源");
    const out = { route, item, sources, best, cats };
    detailCache.set(cid, { t: Date.now(), v: out });
    return out;
  }
  async function mediaDetail(cid, ctx) {
    const { route, item, sources, best, cats } = await fetchDetail(cid, ctx, false);
    const base = toItem(item, route.origin, cats, "");
    const title = base ? base.title : cid;
    const publishedAt = parseTime(clean(item.vod_time));
    const dateText = publishedAt ? new Date(publishedAt + 8 * 3600000).toISOString().slice(0, 10) : "";
    const tags = [];
    const catName = clean(item.type_name) || catLabel(cats, item.type_id);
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
      id: cid, title, type: episodes.length > 1 ? "series" : "movie",
      cover: base && base.cover, backdrop: base && base.cover,
      description: descParts.join("\n").slice(0, 5000) || undefined,
      tags: tags.length ? tags : undefined,
      episodeCount: episodes.length, publishedAt, updatedAt: publishedAt,
      year: parseInt(item.vod_year, 10) || undefined,
      playlists: [{
        id: "main", label: sources[best].name, kind: "main",
        episodes: episodes.map((ep, i) => ({
          id: "ep-" + i, index: i + 1, label: ep.title, title,
          airDate: publishedAt, thumbnail: base && base.cover,
        })),
      }],
    };
  }
  async function resolvePlayback(params, ctx) {
    const cid = String((params && params.mediaId) || "").trim();
    if (!/^\d+$/.test(cid)) throw new hg.PluginError("INVALID_ARGUMENT", "黄色仓库资源站" + "影片 ID 无效");
    const epM = /^ep-(\d+)$/.exec(String((params && params.episodeId) || ""));
    const epIndex = epM ? parseInt(epM[1], 10) : 0;
    const { route, sources, best } = await fetchDetail(cid, ctx, params && params.reason === "refresh");
    let srcIndex = best;
    if (params && params.serverId) {
      const sm = /^src-(\d+)$/.exec(String(params.serverId));
      if (sm && sources[parseInt(sm[1], 10)]) srcIndex = parseInt(sm[1], 10);
    }
    const source = sources[srcIndex];
    const ep = source.episodes[epIndex] || source.episodes[0];
    const servers = sources.map((s, i) => ({ id: "src-" + i, label: s.name }));
    const headers = { "User-Agent": UA, Referer: route.origin + "/" };
    const common = { label: source.name, serverId: "src-" + srcIndex, headers };
    if (isM3u8(ep.url)) {
      return { streams: [Object.assign({ url: ep.url, kind: "media", format: "hls" }, common)],
        servers: servers.length > 1 ? servers : undefined };
    }
    if (/\.mp4(?:$|[?#&])/i.test(ep.url)) {
      return { streams: [Object.assign({ url: ep.url, kind: "media", format: "progressive" }, common)],
        servers: servers.length > 1 ? servers : undefined };
    }
    const parserUrl = ep.url.indexOf(PARSER_PREFIX) === 0 ? ep.url : PARSER_PREFIX + encodeURIComponent(ep.url);
    return { streams: [Object.assign({ url: parserUrl, kind: "page" }, common)],
      servers: servers.length > 1 ? servers : undefined };
  }

  return {
    home: {
      async getSections(params, ctx) {
        const latest = await catalogList("latest", 1, ctx);
        const sections = [{ id: "latest", title: "最新", layout: "row",
          imageAspect: "landscape", items: latest.items.slice(0, 20), more: true }];
        try {
          const { cats } = await ensureCats(ctx);
          const pick = cats.filter((x) => x.label === "国产传媒")[0] || cats[0];
          if (pick) {
            const sec = await catalogList(pick.id, 1, ctx);
            if (sec.items.length) sections.push({ id: pick.id, title: pick.label, layout: "row",
              imageAspect: "landscape", items: sec.items.slice(0, 20), more: true });
          }
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        return catalogList(String(params.sectionId || "latest"), pageOf(params.cursor), ctx);
      },
    },
    catalog: {
      async getCategories(params, ctx) {
        const { cats } = await ensureCats(ctx);
        return [{ id: "latest", label: "最新" }].concat(cats.map((x) => ({ id: x.id, label: x.label })));
      },
      async list(params, ctx) {
        return catalogList(String(params.categoryId || "latest"), pageOf(params.cursor), ctx);
      },
    },
    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw) return { items: [], next: null };
        if (TITLE_BLOCK.test(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        try {
          return await listPage({ ac: "detail", wd: kw, pg: page }, page, "搜索", ctx);
        } catch (e) {
          if (ALLOW_SEARCH_DISABLED && /搜索|暂不支持|关闭|disabled/i.test(String(e && e.message || ""))) {
            return { items: [], next: null };
          }
          throw e;
        }
      },
    },
    media: {
      async getDetail(params, ctx) {
        const cid = String((params && params.id) || "").trim();
        if (!/^\d+$/.test(cid)) throw new hg.PluginError("INVALID_ARGUMENT", "黄色仓库资源站" + "影片 ID 无效");
        return mediaDetail(cid, ctx);
      },
      resolvePlayback,
      async matchUrl(params) {
        const url = String((params && params.url) || "");
        const m = /[?&]ids?=(\d+)/.exec(url) || /\/(?:voddetail|detail)\/(\d+)/.exec(url) || /\/(\d+)\.html/.exec(url);
        return m ? { mediaId: m[1], episodeId: "ep-0" } : null;
      },
    },
    endpoints: {
      async list() {
        let origins = [];
        for (const r of ROUTES) if (origins.indexOf(r.origin) < 0) origins.push(r.origin);
        try {
          const saved = String((await hg.storage.get("route")) || "");
          const origin = saved.split("|")[0];
          if (origins.indexOf(origin) >= 0) origins = [origin].concat(origins.filter((o) => o !== origin));
        } catch (e) {}
        return origins.map((url) => ({ id: url.replace(/^https?:\/\//, ""), label: url.replace(/^https?:\/\//, ""), url }));
      },
    },
  };
}
