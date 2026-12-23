// AV6K — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 av6k.js（单文件直导入）。
// 本插件 mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果 AV6K v1.0.0 转写：列表 listAC 卡片（href/title/img 相对封面/
// video-added 日期），播放页 play/p{id}.html 的 data-hls-src 明文 m3u8，
// 搜索 /search/{关键词+}-{页}.html，分类分页 /{slug}/{n}_{页}.html。
// 线路 av6k.me + x.av6k501.store，全挂去发布页 av6k.app/xyz/github.io
// 抓 av6k 域名自动换线，成功线路落盘记住。封面 jpg 直链 ImageRef。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const NAME = "AV6K";
const DEFAULT_LINES = ["https://av6k.me", "https://x.av6k501.store"];
const RELEASE_PAGES = ["https://av6k.app/", "https://av6k.xyz/", "https://av6k.github.io/"];
const CATEGORIES = [
  ["latest", "最新", "/", "7"],
  ["rihanwuma", "JAV无码", "/rihanwuma/", "2"],
  ["rihanyouma", "日韩有码", "/rihanyouma/", "3"],
  ["jxny", "中文字幕", "/jxny/", "11"],
  ["chinese", "国产AV", "/chinese-av-porn/", "1"],
  ["fc2", "FC2", "/fc2/", "8"],
  ["surenzipai", "自拍视频", "/surenzipai/", "4"],
  ["oumeiwuma", "欧美无码", "/oumeiwuma/", "1"],
  ["dongman", "成人动漫", "/chengrendongman/", "5"],
].map(([id, label, path, num]) => ({ id, label, path, num }));

export const meta = {
  id: "av6k",
  name: "AV6K",
  version: "1.0.0",
  protocol: 1,
  description: "AV6K · 9 分类 · 搜索 · 发布页自动换线",
  kind: "source",
  mature: true,
  allowInsecureHttp: true,
  linkDomains: ["av6k.me", "x.av6k501.store"],
  defaultHeaders: { "User-Agent": UA, Referer: "https://av6k.me/" },
  timeouts: { read: 25, playback: 30 },
};

export default function (hg) {
  function validLine(u) {
    return typeof u === "string" && /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(u);
  }
  async function readLines() {
    let lines = DEFAULT_LINES.slice();
    try {
      const saved = await hg.storage.get("lines");
      if (Array.isArray(saved)) {
        const clean = saved.filter(validLine);
        if (clean.length) lines = clean.concat(DEFAULT_LINES.filter((l) => clean.indexOf(l) < 0));
      }
    } catch (e) { /* 用内置线路 */ }
    const current = hg.endpoint && hg.endpoint.current;
    if (current && validLine(current.url) && lines.indexOf(current.url) >= 0) {
      lines = [current.url].concat(lines.filter((l) => l !== current.url));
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
      headers: {
        "User-Agent": UA, Accept: "text/html,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9", Referer: referer || url,
      },
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(9000, timeoutMs || 8000)),
      credentials: "omit", signal: ctx && ctx.signal,
    });
  }
  async function discoverLines(ctx) {
    const found = [];
    for (const rp of RELEASE_PAGES) {
      try {
        const res = await fetchText(rp, ctx, 6000, rp);
        if (!res.ok) continue;
        const re = /(?:https?:\/\/)?((?:[a-z0-9-]+\.)*av6k[a-z0-9-]*\.(?:me|xyz|app|store|com|cc|top))/gi;
        let m;
        while ((m = re.exec(String(res.data || "")))) {
          const h = "https://" + m[1].toLowerCase();
          if (found.indexOf(h) < 0 && DEFAULT_LINES.indexOf(h) < 0 &&
              !/^https:\/\/av6k\.(app|xyz)$/.test(h)) found.push(h);
        }
        if (found.length >= 4) break;
      } catch (e) { if (e && e.code === "CANCELLED") throw e; }
    }
    return found.slice(0, 6);
  }
  // 逐线路请求 path（含 gzip 缓存绕行变体）；全挂刷发布页重试一轮
  async function request(path, validate, ctx, budgetMs) {
    const startedAt = Date.now();
    const budget = budgetMs || 22000;
    let lines = await readLines();
    let lastError = null;
    for (let round = 0; round < 2; round++) {
      for (const line of lines) {
        const variants = [path, path + (path.indexOf("?") > -1 ? "&" : "?") + "_=" + Date.now()];
        for (const p of variants) {
          const remain = remainingMs(ctx, startedAt, budget);
          if (remain < 2500) break;
          try {
            const res = await fetchText(line + p, ctx, Math.min(8000, remain - 1000), line + "/");
            if (!res.ok) {
              lastError = new hg.PluginError("UPSTREAM_ERROR", NAME + " 线路返回 HTTP " + res.status);
              break; // HTTP 层失败换线路，缓存变体只救内容异常/gzip
            }
            const body = String(res.data || "");
            const gzip = body.length > 2 && body.charCodeAt(0) === 0x1f && body.charCodeAt(1) === 0x8b;
            if (gzip || body.length <= 500 || (validate && !validate(body))) {
              lastError = new hg.PluginError("UPSTREAM_CHANGED", NAME + " 线路内容异常");
              continue;
            }
            await writeLines([line].concat(lines.filter((l) => l !== line)));
            return { line, body };
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
            lastError = e;
          }
        }
      }
      if (round === 0 && remainingMs(ctx, startedAt, budget) > 5000) {
        const fresh = await discoverLines(ctx);
        const novel = fresh.filter((l) => lines.indexOf(l) < 0);
        if (!novel.length) break;
        lines = novel.concat(lines);
      }
    }
    throw lastError && typeof lastError.code === "string" ? lastError
      : new hg.PluginError("NETWORK", NAME + " 线路不可用，请稍后重试");
  }

  function clean(t) {
    return String(t == null ? "" : t).replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
      .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  function trunc(t, n) {
    const s = String(t == null ? "" : t).trim();
    const c = Array.from(s);
    return c.length <= n ? s : c.slice(0, n).join("") + "…";
  }
  function dateMs(d) {
    if (!d) return undefined;
    const t = Date.parse(String(d).slice(0, 10) + "T00:00:00+08:00");
    return isFinite(t) && t > 0 ? t : undefined;
  }
  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }
  function coverRef(url, line) {
    if (!url) return undefined;
    return { url, headers: { "User-Agent": UA, Referer: (line || DEFAULT_LINES[0]) + "/" } };
  }

  // 列表卡片落盘：详情页只有播放页，标题/封面/日期靠卡片缓存
  async function saveCards(items) {
    try {
      const cards = (await hg.storage.get("cards")) || {};
      for (const it of items) cards[it.sid] = { title: it.title, cover: it.cover, date: it.date };
      const keys = Object.keys(cards);
      if (keys.length > 150) keys.slice(0, keys.length - 150).forEach((k) => delete cards[k]);
      await hg.storage.set("cards", cards);
    } catch (e) { /* 忽略 */ }
  }
  async function readCard(sid) {
    try {
      const cards = (await hg.storage.get("cards")) || {};
      return cards[sid] || {};
    } catch (e) { return {}; }
  }

  function parseList(html, line) {
    const items = [];
    const seen = {};
    // 锚点属性顺序各页不一（title/target 互换），搜索页 title/alt 为空、
    // 标题在 listACT 里，逐项兜底
    const re = /<a\s+href="(\/[^"]+\.html)"([^>]*)>\s*<div class="listACP"><img src="([^"]+)"(?:\s+alt="([^"]*)")?/g;
    let m;
    while ((m = re.exec(html))) {
      const sid = m[1].replace(/^\//, "");
      if (seen[sid] || /\/play\//.test(sid)) continue;
      seen[sid] = 1;
      const tail = html.slice(m.index, m.index + 2500);
      const dm = /video-added[^>]*>(\d{4}-\d{2}-\d{2})/.exec(tail);
      const tm = /title="([^"]*)"/.exec(m[2]);
      let title = clean((tm && tm[1]) || m[4] || "");
      if (!title) {
        const lm = /class="listACT">([\s\S]*?)<\/div>/.exec(tail);
        if (lm) title = clean(lm[1]);
      }
      items.push({
        sid, title: title || sid,
        cover: /^https?:\/\//i.test(m[3]) ? m[3] : line + m[3],
        date: dm ? dm[1] : "",
      });
    }
    return items;
  }
  function toItem(it, line) {
    const publishedAt = dateMs(it.date);
    return {
      id: it.sid, title: trunc(it.title, 200), type: "movie",
      cover: coverRef(it.cover, line), backdrop: coverRef(it.cover, line),
      publishedAt, year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      episodeCount: 1, entryEpisodeId: "main",
    };
  }
  async function listPage(path, page, ctx) {
    const got = await request(path, (h) => h.indexOf("listAC") > -1, ctx);
    const raw = parseList(got.body, got.line);
    await saveCards(raw);
    return {
      items: raw.map((it) => toItem(it, got.line)),
      next: raw.length >= 10 ? String(page + 1) : null,
    };
  }
  function catPath(cat, page) {
    if (page === 1) return cat.path;
    return cat.id === "latest" ? "/page/" + cat.num + "_" + page + ".html"
      : cat.path + cat.num + "_" + page + ".html";
  }

  // 详情/播放共用：抓播放页取 data-hls-src
  const playCache = new Map();
  async function playInfo(sid, ctx, budgetMs) {
    const hit = playCache.get(sid);
    if (hit && Date.now() - hit.t < 300000) return hit.v;
    const playPath = "/" + sid.replace(/([^/]+)\.html$/, "play/p$1.html");
    const got = await request(playPath,
      (h) => h.indexOf("data-hls-src") > -1 || h.indexOf(".m3u8") > -1, ctx, budgetMs);
    const hm = /data-hls-src="([^"]+\.m3u8[^"]*)"/.exec(got.body) ||
      /(https?:\/\/[^\s"']+\.m3u8[^\s"']*)/.exec(got.body);
    if (!hm) throw new hg.PluginError("CONTENT_LOCKED", NAME + " 未找到播放地址，请刷新重试");
    const card = await readCard(sid);
    let title = card.title || "";
    if (!title) {
      const tm = /<title>\s*([^<|]+)/.exec(got.body);
      if (tm) title = clean(tm[1]);
    }
    let cover = card.cover || "";
    if (!cover) {
      const pm = /poster="([^"]+)"/.exec(got.body);
      if (pm) cover = /^https?:\/\//i.test(pm[1]) ? pm[1] : got.line + pm[1];
    }
    let date = card.date || "";
    if (!date) {
      const dm = /\/(20\d\d)\/(\d\d)\/(\d\d)\//.exec(hm[1]);
      if (dm) date = dm[1] + "-" + dm[2] + "-" + dm[3];
    }
    const out = { url: hm[1], title: title || sid, cover, date, line: got.line };
    playCache.set(sid, { t: Date.now(), v: out });
    return out;
  }
  function checkSid(id) {
    const sid = String(id || "").trim().replace(/^\//, "");
    if (!/\.html$/.test(sid)) throw new hg.PluginError("INVALID_ARGUMENT", NAME + " 影片 ID 无效");
    return sid;
  }

  return {
    home: {
      async getSections(params, ctx) {
        const latest = await listPage("/", 1, ctx);
        const sections = [{
          id: "latest", title: "最新", layout: "row", imageAspect: "landscape",
          items: latest.items.slice(0, 20), more: true,
        }];
        try {
          const hot = await listPage(catPath(CATEGORIES[1], 1), 1, ctx);
          if (hot.items.length) sections.push({
            id: CATEGORIES[1].id, title: CATEGORIES[1].label, layout: "row",
            imageAspect: "landscape", items: hot.items.slice(0, 20), more: true,
          });
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        const cat = CATEGORIES.filter((c) => c.id === params.sectionId)[0] || CATEGORIES[0];
        const page = pageOf(params.cursor);
        return listPage(catPath(cat, page), page, ctx);
      },
    },
    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        const cat = CATEGORIES.filter((c) => c.id === params.categoryId)[0];
        if (!cat) throw new hg.PluginError("INVALID_ARGUMENT", NAME + " 没有分类 " + params.categoryId);
        const page = pageOf(params.cursor);
        return listPage(catPath(cat, page), page, ctx);
      },
    },
    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw) return { items: [], next: null };
        const page = pageOf(params.cursor);
        return listPage("/search/" + encodeURIComponent(kw.replace(/\s+/g, "+")) + "-" + page + ".html", page, ctx);
      },
    },
    media: {
      async getDetail(params, ctx) {
        const sid = checkSid(params.id);
        const info = await playInfo(sid, ctx);
        const publishedAt = dateMs(info.date);
        return {
          id: sid, title: trunc(info.title, 200), type: "movie",
          cover: coverRef(info.cover, info.line), backdrop: coverRef(info.cover, info.line),
          description: info.date ? "更新：" + info.date : undefined,
          publishedAt, year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
          episodeCount: 1,
          playlists: [{
            id: "main", label: "正片", kind: "main",
            episodes: [{
              id: "main", index: 1, label: "正片", title: trunc(info.title, 200),
              airDate: publishedAt, thumbnail: coverRef(info.cover, info.line),
            }],
          }],
        };
      },
      async resolvePlayback(params, ctx) {
        const sid = checkSid(params.mediaId);
        const info = await playInfo(sid, ctx, 26000);
        return {
          streams: [{
            url: info.url, kind: "media",
            format: /\.m3u8(?:$|[?#&])/i.test(info.url) ? "hls" : "progressive",
            label: "正片",
            headers: { "User-Agent": UA, Referer: info.line + "/" },
          }],
        };
      },
      async matchUrl(params) {
        const m = /^https?:\/\/[^/]+\/(.+\.html)(?:[?#]|$)/.exec(String(params.url || ""));
        if (m && !/\/play\//.test(m[1])) return { mediaId: decodeURIComponent(m[1]), episodeId: "main" };
        return null;
      },
    },
    endpoints: {
      async list(params, ctx) {
        let lines = await readLines();
        if (params && params.refresh) {
          try {
            const fresh = await discoverLines(ctx);
            if (fresh.length) {
              lines = fresh.concat(lines.filter((l) => fresh.indexOf(l) < 0));
              await writeLines(lines);
            }
          } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        }
        return lines.map((url) => ({
          id: url.replace("https://", ""), label: url.replace("https://", ""), url,
        }));
      },
    },
  };
}
