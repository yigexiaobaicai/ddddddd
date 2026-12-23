// 5G天天爽 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 tt5g.js（单文件直导入）。
// 本插件 mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果 5G天天爽 v1.0.1 转写：入口域名 302 跳随机子域名，内容在
// /{seg}/ 前缀下（seg 藏在 app.js 的 atob 里，每条线路不同）；
// 列表/详情服务端渲染 /category/{id}/、/tags/{名}/、/vd/{id}/，
// 搜索 /api/search/video。封面 webp 直链（pic 域名 :1443）；播放
// data-route1..3 + data-m3u8 拼三线路（servers 可切换）。
// 线路全挂逐个入口域名抓 shell→app.js 解析新 seg 自动换线；
// 重定向学到的新 host 也落盘。被排除 9 个敏感标签条目列表阶段
// 过滤（标签页黑名单落盘 2 小时+深页扩展+标题词），详情拒绝兜底；
// 首次打开建名单会慢几秒。注：国产AV 大写标签站方 302 死循环，
// 分类路径改小写国产av（2026-12-23 实测能开，条目较少）。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const NAME = "5G天天爽";
const ENTRIES = ["www.qmcjb9q.com", "www.2gh8ebcdz.com", "www.8a65kwbm.com", "www.cmm56g3.com", "www.vfwvy586q.com"];
const DEFAULT_LINES = [
  { host: "873374.r987x5.com", seg: "sslv" },
  { host: "527589.u69kjf.com", seg: "vqob4" },
  { host: "849410.w7au2d.com", seg: "krnfg" },
  { host: "162034.8ap2nnay.com", seg: "figmew" },
];
const PIC_BASE = "https://4keqz4.j5nw3bt7.com:1443/";
const EXCLUDED_TAGS = ["年轻萝莉", "教师学生", "家庭乱伦", "自拍偷拍", "下药迷奸", "强奸虐待", "厕所偷拍", "探花系列", "破处"];
const TITLE_BLOCK = /探花|偷拍|私拍泄密|萝莉|乱伦|迷奸|强奸|破处|下药/;
const CATEGORIES = [
  ["c1", "大陆", "/category/1/"], ["c2", "日韩", "/category/2/"],
  ["c3", "欧美", "/category/3/"], ["c4", "动漫", "/category/4/"],
  ["c5", "三级", "/category/5/"],
  ["t-人妻熟女", "人妻熟女", "/tags/人妻熟女/"], ["t-网红主播", "网红主播", "/tags/网红主播/"],
  ["t-中文字幕", "中文字幕", "/tags/中文字幕/"], ["t-国产AV", "国产AV", "/tags/国产av/"],
  ["t-SWAG", "SWAG", "/tags/SWAG/"], ["t-香港三级", "香港三级", "/tags/香港三级/"],
  ["t-韩国三级", "韩国三级", "/tags/韩国三级/"], ["t-欧美三级", "欧美三级", "/tags/欧美三级/"],
  ["t-角色扮演", "角色扮演", "/tags/角色扮演/"], ["t-丝袜", "丝袜", "/tags/丝袜/"],
  ["t-制服", "制服", "/tags/制服/"],
].map(([id, label, path]) => ({ id, label, path }));

export const meta = {
  id: "tt5g",
  name: "5G天天爽",
  version: "1.0.0",
  protocol: 1,
  description: "5G天天爽 · 16 分类 · 搜索 · 三线路播放 · 入口自动换线",
  kind: "source",
  mature: true,
  allowInsecureHttp: true,
  linkDomains: ENTRIES.slice(),
  defaultHeaders: { "User-Agent": UA },
  timeouts: { read: 25, playback: 30 },
};

export default function (hg) {
  function validLine(l) {
    return l && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(l.host || "") && /^[a-z0-9]+$/i.test(l.seg || "");
  }
  async function readLines() {
    let lines = DEFAULT_LINES.slice();
    try {
      const saved = await hg.storage.get("lines");
      if (Array.isArray(saved)) {
        const clean = saved.filter(validLine);
        if (clean.length) {
          lines = clean.concat(DEFAULT_LINES.filter(
            (d) => !clean.some((l) => l.host === d.host)));
        }
      }
    } catch (e) { /* 用内置线路 */ }
    const current = hg.endpoint && hg.endpoint.current;
    if (current && current.id) {
      const hit = lines.filter((l) => l.host === current.id)[0];
      if (hit) lines = [hit].concat(lines.filter((l) => l !== hit));
    }
    return lines;
  }
  async function writeLines(lines) {
    try { await hg.storage.set("lines", lines.filter(validLine).slice(0, 8)); } catch (e) { /* 忽略 */ }
  }
  function remainingMs(ctx, startedAt, budgetMs) {
    const deadline = ctx && typeof ctx.deadline === "number" ? ctx.deadline : startedAt + budgetMs;
    return deadline - Date.now();
  }
  async function fetchText(url, ctx, timeoutMs, referer) {
    return hg.http.fetch({
      url, method: "GET",
      headers: { "User-Agent": UA, Accept: "*/*", Referer: referer || url },
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(8000, timeoutMs || 6000)),
      credentials: "omit", signal: ctx && ctx.signal,
    });
  }
  function b64decode(s) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let out = "", buf = 0, bits = 0;
    for (const ch of String(s).replace(/=+$/, "")) {
      const v = chars.indexOf(ch);
      if (v < 0) continue;
      buf = (buf << 6) | v; bits += 6;
      if (bits >= 8) { bits -= 8; out += String.fromCharCode((buf >> bits) & 0xff); }
    }
    return out;
  }
  // 入口域名抓 shell -> app.js -> seg；入口本身即可作线路 host
  async function discoverLines(ctx, deadlineMs) {
    const found = [];
    for (const entry of ENTRIES) {
      if (Date.now() > deadlineMs || found.length >= 2) break;
      try {
        const shell = await fetchText("https://" + entry + "/", ctx, 6000, "https://" + entry + "/");
        if (!shell.ok) continue;
        const body = String(shell.data || "");
        let seg = "";
        const inline = /atob\("([A-Za-z0-9+/=]+)"\)/.exec(body);
        if (inline) seg = b64decode(inline[1]);
        if (!seg) {
          const m = /src=\/?((?:assets|js)\/app\.[a-z0-9]+\.js)/.exec(body);
          if (!m) continue;
          const app = await fetchText("https://" + entry + "/" + m[1], ctx, 6000, "https://" + entry + "/");
          const am = /atob\("([A-Za-z0-9+/=]+)"\)/.exec(String(app.data || ""));
          if (am) seg = b64decode(am[1]);
        }
        if (seg && /^[a-z0-9]+$/i.test(seg)) found.push({ host: entry, seg });
      } catch (e) { if (e && e.code === "CANCELLED") throw e; }
    }
    return found;
  }
  // path 不含 seg；validate(body) 判断真内容；重定向新 host 学下来。
  // 线路跳转随机子域名且部分死链，串行逐条试太慢：并行竞速取首个有效。
  async function fetchContent(path, validate, ctx, budgetMs) {
    const startedAt = Date.now();
    const budget = budgetMs || 22000;
    let lines = await readLines();
    let lastError = null;
    async function tryLine(line, timeoutMs) {
      const url = "https://" + line.host + "/" + line.seg + path;
      const res = await fetchText(url, ctx, timeoutMs, "https://" + line.host + "/");
      if (!res.ok) {
        throw new hg.PluginError("UPSTREAM_ERROR", NAME + " 线路返回 HTTP " + res.status);
      }
      const body = String(res.data || "");
      if (!body || (validate && !validate(body))) {
        throw new hg.PluginError("UPSTREAM_CHANGED", NAME + " 线路内容异常");
      }
      let learned = line;
      const hostM = /^https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)\//.exec(String(res.url || ""));
      if (hostM && hostM[1] !== line.host && String(res.url).indexOf("/" + line.seg + "/") > -1) {
        learned = { host: hostM[1], seg: line.seg };
      }
      return { body, line: learned, from: line };
    }
    function raceLines(candidates, timeoutMs) {
      return new Promise((resolve, reject) => {
        let pending = candidates.length;
        if (!pending) { reject(new Error("no lines")); return; }
        let settled = false;
        for (const line of candidates) {
          tryLine(line, timeoutMs).then((got) => {
            if (!settled) { settled = true; resolve(got); }
          }, (e) => {
            if (e && e.code === "CANCELLED" && !settled) { settled = true; reject(e); return; }
            lastError = e;
            if (--pending === 0 && !settled) reject(lastError || new Error("all lines failed"));
          });
        }
      });
    }
    // 每请求随机跳转、约半数落到死链：竞速失败先原样再竞速一轮
    // （新跳转新机会），仍全挂才抓入口域名换线
    for (let round = 0; round < 3; round++) {
      const remain = remainingMs(ctx, startedAt, budget);
      if (remain < 3000) break;
      try {
        const got = await raceLines(lines.slice(0, 4), Math.min(7000, remain - 1000));
        await writeLines([got.line].concat(
          lines.filter((l) => l.host !== got.line.host && l !== got.from)));
        return { body: got.body, line: got.line };
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        lastError = e;
      }
      if (round === 1 && remainingMs(ctx, startedAt, budget) > 7000) {
        const fresh = await discoverLines(ctx, startedAt + budget - 4000);
        const novel = fresh.filter((f) => !lines.some((l) => l.host === f.host && l.seg === f.seg));
        if (!novel.length) break;
        lines = novel.concat(lines);
      }
    }
    throw lastError && typeof lastError.code === "string" ? lastError
      : new hg.PluginError("NETWORK", NAME + " 线路不可用，请稍后重试");
  }

  function unescapeHtml(s) {
    return String(s || "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ").trim();
  }
  function trunc(t, n) {
    const s = String(t == null ? "" : t).trim();
    const c = Array.from(s);
    return c.length <= n ? s : c.slice(0, n).join("") + "…";
  }
  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }
  function coverRef(url, line) {
    const u = String(url || "").trim();
    if (!/^https?:\/\//i.test(u)) return undefined;
    return { url: u, headers: { "User-Agent": UA, Referer: "https://" + ((line && line.host) || ENTRIES[0]) + "/" } };
  }

  // ---- 被排除标签黑名单（落盘）
  let denyMem = null;
  async function loadDeny() {
    if (denyMem) return denyMem;
    let saved = null;
    try { saved = await hg.storage.get("deny"); } catch (e) { /* 忽略 */ }
    denyMem = {
      ids: new Set(saved && Array.isArray(saved.ids) ? saved.ids.map(String) : []),
      ts: (saved && saved.ts) || 0,
      seenMax: (saved && saved.seenMax) || 0,
      tagPage: (saved && saved.tagPage) || {},
      tagMin: (saved && saved.tagMin) || {},
    };
    return denyMem;
  }
  async function saveDeny() {
    if (!denyMem) return;
    const ids = Array.from(denyMem.ids);
    if (ids.length > 3000) {
      ids.sort((a, b) => Number(a) - Number(b));
      denyMem.ids = new Set(ids.slice(ids.length - 3000));
    }
    try {
      await hg.storage.set("deny", {
        ids: Array.from(denyMem.ids), ts: denyMem.ts, seenMax: denyMem.seenMax,
        tagPage: denyMem.tagPage, tagMin: denyMem.tagMin,
      });
    } catch (e) { /* 忽略 */ }
  }
  async function fetchTagIds(line, tag, page, ctx) {
    const path = "/tags/" + encodeURIComponent(tag) + "/" + (page > 1 ? "page/" + page + "/" : "");
    const res = await fetchText(
      "https://" + line.host + "/" + line.seg + path, ctx, 5000, "https://" + line.host + "/");
    if (!res.ok) return null;
    const ids = [];
    const re = /<a href=\/vd\/(\d+)\/ class="card group">/g;
    let m;
    while ((m = re.exec(String(res.data || "")))) ids.push(m[1]);
    return ids.length ? ids : null;
  }
  async function ensureDeny(line, rawItems, ctx, deadlineMs) {
    const deny = await loadDeny();
    try {
      const idsNum = rawItems.map((v) => Number(v.id) || 0);
      const catalogMax = Math.max.apply(null, idsNum);
      const catalogMin = Math.min.apply(null, idsNum);
      if (!deny.ts || Date.now() - deny.ts > 2 * 3600 * 1000 ||
          catalogMax > (deny.seenMax || 0) + 30) {
        // 9 个标签第一页并行建名单
        const results = await Promise.all(EXCLUDED_TAGS.map(async (tag) => {
          try { return { tag, ids: await fetchTagIds(line, tag, 1, ctx) }; }
          catch (e) { return { tag, ids: null }; }
        }));
        let ok = 0;
        for (const r of results) {
          if (!r.ids) continue;
          r.ids.forEach((id) => deny.ids.add(id));
          deny.tagPage[r.tag] = 2;
          deny.tagMin[r.tag] = Math.min.apply(null, r.ids.map(Number));
          ok++;
        }
        if (ok) {
          deny.ts = Date.now();
          deny.seenMax = Math.max(deny.seenMax || 0, catalogMax);
        }
      } else if (catalogMax > (deny.seenMax || 0)) {
        deny.seenMax = catalogMax;
      }
      let guard = 0;
      while (Date.now() < deadlineMs && guard++ < 24) {
        let target = null, bestGap = Infinity;
        for (const tag of EXCLUDED_TAGS) {
          const min = deny.tagMin[tag];
          const next = deny.tagPage[tag] || 2;
          if (min == null || min <= catalogMin || next > 40) continue;
          if (min - catalogMin < bestGap) { bestGap = min - catalogMin; target = tag; }
        }
        if (!target) break;
        const page = deny.tagPage[target] || 2;
        let ids = null;
        try { ids = await fetchTagIds(line, target, page, ctx); } catch (e) { /* 停 */ }
        if (!ids) { deny.tagPage[target] = 41; continue; }
        ids.forEach((id) => deny.ids.add(id));
        deny.tagPage[target] = page + 1;
        deny.tagMin[target] = Math.min.apply(null, ids.map(Number));
      }
      await saveDeny();
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
    }
    return deny;
  }
  function isExcluded(deny, v) {
    return deny.ids.has(String(v.id)) || TITLE_BLOCK.test(String(v.title || ""));
  }

  function parseCards(html) {
    const items = [];
    const re = /<a href=\/vd\/(\d+)\/ class="card group">[\s\S]*?<img class="card-img lazy" data-src=([^\s>]+)[\s\S]*?<div class=card-title>([\s\S]*?)<\/div>/g;
    let m;
    while ((m = re.exec(html))) items.push({ id: m[1], cover: m[2], title: unescapeHtml(m[3]) });
    return items;
  }
  async function saveCards(list) {
    try {
      const cards = (await hg.storage.get("cards")) || {};
      for (const v of list) cards[String(v.id)] = { title: v.title || "", cover: v.cover || "" };
      const keys = Object.keys(cards);
      if (keys.length > 150) keys.slice(0, keys.length - 150).forEach((k) => delete cards[k]);
      await hg.storage.set("cards", cards);
    } catch (e) { /* 忽略 */ }
  }
  function toItem(v, line) {
    return {
      id: String(v.id), title: trunc(v.title, 200), type: "movie",
      cover: coverRef(v.cover, line), backdrop: coverRef(v.cover, line),
      tags: v.typename ? [String(v.typename).slice(0, 30)] : undefined,
      episodeCount: 1, entryEpisodeId: "main",
    };
  }
  async function catalogList(cat, page, ctx) {
    const path = encodeURI(cat.path) + (page > 1 ? "page/" + page + "/" : "");
    const got = await fetchContent(path, (b) => b.indexOf("/vd/") >= 0, ctx);
    const raw = parseCards(got.body);
    if (!raw.length) throw new hg.PluginError("UPSTREAM_CHANGED", NAME + " 列表为空，请稍后重试");
    const deny = await ensureDeny(got.line, raw, ctx, Date.now() + 10000);
    const list = raw.filter((v) => !isExcluded(deny, v));
    await saveCards(list);
    return {
      items: list.map((v) => toItem(v, got.line)),
      next: (got.body.indexOf("/page/" + (page + 1) + "/") >= 0 || raw.length >= 20)
        ? String(page + 1) : null,
    };
  }

  const detailCache = new Map();
  async function detailInfo(sid, ctx, budgetMs) {
    const hit = detailCache.get(sid);
    if (hit && Date.now() - hit.t < 300000) return hit.v;
    const got = await fetchContent("/vd/" + sid + "/", (b) => b.indexOf("data-m3u8=") >= 0, ctx, budgetMs);
    const html = got.body;
    const tags = [];
    const tagRe = /<a href=\/tags\/[^>]*class=tag-badge>([^<]+)<\/a>/g;
    let tm;
    while ((tm = tagRe.exec(html))) tags.push(unescapeHtml(tm[1]));
    const catM = /<a href=\/category\/[^>]*class=tag-badge>([^<]+)<\/a>/.exec(html);
    const typename = catM ? unescapeHtml(catM[1]) : "";
    if (tags.some((t) => EXCLUDED_TAGS.indexOf(t) >= 0)) {
      const deny = await loadDeny();
      deny.ids.add(sid);
      await saveDeny();
      throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    }
    const titleM = /<div class="text-lg font-bold mb-2">([\s\S]*?)<\/div>/.exec(html);
    let card = {};
    try {
      const cards = (await hg.storage.get("cards")) || {};
      card = cards[sid] || {};
    } catch (e) { /* 忽略 */ }
    const title = (titleM && unescapeHtml(titleM[1])) || card.title || sid;
    const posterM = /data-poster=([^\s>]+)/.exec(html);
    const cover = (posterM && posterM[1]) || card.cover || "";
    const m3u8M = /data-m3u8=([^\s>]+)/.exec(html);
    const m3u8Path = m3u8M ? m3u8M[1] : "";
    const servers = [];
    for (let i = 1; i <= 3; i++) {
      const rm = new RegExp("data-route" + i + "=([^\\s>]+)").exec(html);
      if (!rm || !m3u8Path) continue;
      servers.push({
        id: String(i), label: "线路" + i,
        url: rm[1].replace(/\/+$/, "") + "/" + m3u8Path.replace(/^\/+/, ""),
      });
    }
    if (!servers.length) {
      throw new hg.PluginError("CONTENT_LOCKED", NAME + " 未找到播放地址，请刷新重试");
    }
    const out = { line: got.line, title, cover, typename, tags, servers };
    detailCache.set(sid, { t: Date.now(), v: out });
    return out;
  }
  function checkSid(id) {
    const sid = String(id || "").trim();
    if (!/^\d+$/.test(sid)) throw new hg.PluginError("INVALID_ARGUMENT", NAME + " 影片 ID 无效");
    return sid;
  }

  return {
    home: {
      async getSections(params, ctx) {
        const first = await catalogList(CATEGORIES[0], 1, ctx);
        const sections = [{
          id: CATEGORIES[0].id, title: CATEGORIES[0].label, layout: "row",
          imageAspect: "landscape", items: first.items.slice(0, 20), more: true,
        }];
        try {
          const second = await catalogList(CATEGORIES[1], 1, ctx);
          if (second.items.length) sections.push({
            id: CATEGORIES[1].id, title: CATEGORIES[1].label, layout: "row",
            imageAspect: "landscape", items: second.items.slice(0, 20), more: true,
          });
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        const cat = CATEGORIES.filter((c) => c.id === params.sectionId)[0] || CATEGORIES[0];
        return catalogList(cat, pageOf(params.cursor), ctx);
      },
    },
    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        const cat = CATEGORIES.filter((c) => c.id === params.categoryId)[0];
        if (!cat) throw new hg.PluginError("INVALID_ARGUMENT", NAME + " 没有分类 " + params.categoryId);
        return catalogList(cat, pageOf(params.cursor), ctx);
      },
    },
    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw) return { items: [], next: null };
        const page = pageOf(params.cursor);
        const lines = await readLines();
        const deny = await loadDeny();
        let lastError = null;
        for (const line of lines) {
          try {
            const url = "https://" + line.host + "/api/search/video?keyword=" +
              encodeURIComponent(kw) + "&page=" + page;
            const res = await fetchText(url, ctx, 7000, "https://" + line.host + "/search/");
            if (!res.ok) continue;
            const j = JSON.parse(String(res.data || ""));
            if (!j || j.code !== 0 || !j.data) continue;
            const list = (j.data.list || []).filter((v) => v && v.id &&
              !(Array.isArray(v.tags) && v.tags.some((t) => EXCLUDED_TAGS.indexOf(t) >= 0)) &&
              !isExcluded(deny, v));
            const mapped = list.map((v) => ({
              id: v.id, title: v.title || "", typename: v.typename || "",
              cover: v.litpic ? PIC_BASE + String(v.litpic).replace(/^\/+/, "") : "",
            }));
            await saveCards(mapped);
            return {
              items: mapped.map((v) => toItem(v, line)),
              next: page < (Number(j.data.total_pages) || 0) ? String(page + 1) : null,
            };
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
            lastError = e;
          }
        }
        throw lastError && typeof lastError.code === "string" ? lastError
          : new hg.PluginError("NETWORK", NAME + " 搜索失败，请稍后重试");
      },
    },
    media: {
      async getDetail(params, ctx) {
        const sid = checkSid(params.id);
        const m = await detailInfo(sid, ctx);
        const desc = [m.typename].concat(m.tags).filter(Boolean).join(" · ");
        return {
          id: sid, title: trunc(m.title, 200), type: "movie",
          cover: coverRef(m.cover, m.line), backdrop: coverRef(m.cover, m.line),
          description: desc || undefined,
          tags: m.tags.map((t) => t.slice(0, 30)).slice(0, 20),
          episodeCount: 1,
          playlists: [{
            id: "main", label: "正片", kind: "main",
            episodes: [{
              id: "main", index: 1, label: "正片", title: trunc(m.title, 200),
              thumbnail: coverRef(m.cover, m.line),
            }],
          }],
        };
      },
      async resolvePlayback(params, ctx) {
        const sid = checkSid(params.mediaId);
        const m = await detailInfo(sid, ctx, 26000);
        const chosen = m.servers.filter((s) => s.id === String(params.serverId))[0] || m.servers[0];
        return {
          streams: [{
            url: chosen.url, kind: "media", format: "hls",
            label: chosen.label, serverId: chosen.id,
            headers: { "User-Agent": UA, Referer: "https://" + m.line.host + "/" },
          }],
          servers: m.servers.map((s) => ({ id: s.id, label: s.label })),
        };
      },
      async matchUrl(params) {
        const m = /\/vd\/(\d+)\//.exec(String(params.url || ""));
        return m ? { mediaId: m[1], episodeId: "main" } : null;
      },
    },
    endpoints: {
      async list(params, ctx) {
        let lines = await readLines();
        if (params && params.refresh) {
          try {
            const fresh = await discoverLines(ctx, Date.now() + 12000);
            if (fresh.length) {
              lines = fresh.concat(lines.filter(
                (l) => !fresh.some((f) => f.host === l.host)));
              await writeLines(lines);
            }
          } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        }
        return lines.map((l) => ({
          id: l.host, label: l.host + " /" + l.seg, url: "https://" + l.host,
        }));
      },
    },
  };
}
