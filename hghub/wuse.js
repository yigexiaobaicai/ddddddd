// 吾色 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 wuse.js（单文件直导入）。
// 本插件 mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果吾色 v1.0.4 转写：明文 JSON 接口 movieList/movieInfo（GET
// 参数），播放 movie_m3u8_url 普通线路站内签名地址（极速/VIP 为空），
// 多线路用 servers 表达可切换。封面 jpg 直链。今日域名线路
// c0k4v.top 优先，全挂去 getConfig 抓 todayDomain 自动换线。
// 探花/偷拍条目列表阶段过滤：按 label_ids=24/23 建黑名单落盘缓存
// （2 小时、并行建、深页预算内扩展），标题词+详情拒绝兜底；
// 首次打开建名单会慢几秒。列表混广告 list_type=0 已过滤。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const NAME = "吾色";
const DEFAULT_LINES = [
  "https://www.c0k4v.top", "https://c0k4v.top",
  "https://www.e1r3v.top", "https://e1r3v.top",
  "https://www.u3d5n.top", "https://u3d5n.top",
];
const EXCLUDED_LABELS = { "探花": 1, "偷拍": 1 };
const EXCLUDED_LABEL_IDS = ["24", "23"]; // 探花 / 偷拍
const TITLE_BLOCK = /探花|偷拍/;
const CATEGORIES = [
  ["latest", "最新", "", 1], ["hot", "热播", "", 2],
  ["l26", "国产原创", "26", 1], ["l25", "AV", "25", 1], ["l27", "韩国美女", "27", 1],
  ["l22", "麻豆", "22", 1], ["l5", "主播", "5", 1], ["l2", "自拍", "2", 1],
  ["l21", "网红", "21", 1], ["l20", "中文", "20", 1], ["l9", "动漫", "9", 1], ["l6", "欧美", "6", 1],
].map(([id, label, labelId, sort]) => ({ id, label, labelId, sort }));

export const meta = {
  id: "wuse",
  name: "吾色",
  version: "1.0.0",
  protocol: 1,
  description: "吾色 · 最新/热播+10 分类 · 搜索 · 今日域名自动换线",
  kind: "source",
  mature: true,
  allowInsecureHttp: true,
  linkDomains: ["www.c0k4v.top", "c0k4v.top", "www.e1r3v.top", "e1r3v.top"],
  defaultHeaders: { "User-Agent": UA, Referer: "https://www.c0k4v.top/pc/home" },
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
        if (clean.length) {
          // 今日域名排最前（小果 v1.0.4 经验），存档其次，内置兜底
          lines = [DEFAULT_LINES[0]]
            .concat(clean.filter((l) => l !== DEFAULT_LINES[0]))
            .concat(DEFAULT_LINES.slice(1).filter((l) => clean.indexOf(l) < 0));
        }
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
      headers: { "User-Agent": UA, Accept: "*/*", Referer: referer || url },
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(8000, timeoutMs || 6000)),
      credentials: "omit", signal: ctx && ctx.signal,
    });
  }
  async function discoverLines(ctx, lines) {
    const found = [];
    for (const h of (lines || DEFAULT_LINES).slice(0, 2)) {
      try {
        const res = await fetchText(h + "/api/Webapi_v1/index/getConfig", ctx, 6000, h + "/pc/home");
        if (!res.ok) continue;
        const j = JSON.parse(String(res.data || ""));
        const today = j && j.data && (j.data.todayDomain || j.data.today_url);
        if (today && /^https?:\/\//.test(today)) {
          const line = String(today).replace(/\/$/, "").replace(/^http:/, "https:");
          if (validLine(line) && found.indexOf(line) < 0) found.push(line);
        }
        if (found.length) break;
      } catch (e) { if (e && e.code === "CANCELLED") throw e; }
    }
    return found;
  }
  async function apiGet(path, ctx, budgetMs) {
    const startedAt = Date.now();
    const budget = budgetMs || 22000;
    let lines = await readLines();
    let lastError = null;
    for (let round = 0; round < 2; round++) {
      for (const line of lines) {
        const remain = remainingMs(ctx, startedAt, budget);
        if (remain < 2500) break;
        try {
          const res = await fetchText(line + path, ctx, Math.min(6000, remain - 1000), line + "/pc/home");
          if (!res.ok) {
            lastError = new hg.PluginError("UPSTREAM_ERROR", NAME + " 线路返回 HTTP " + res.status);
            continue;
          }
          const j = JSON.parse(String(res.data || ""));
          if (!j || String(j.code) !== "10000" || j.data === undefined) {
            lastError = new hg.PluginError("UPSTREAM_CHANGED", NAME + " 接口内容异常");
            continue;
          }
          await writeLines([line].concat(lines.filter((l) => l !== line)));
          return { line, data: j.data };
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          lastError = e;
        }
      }
      if (round === 0 && remainingMs(ctx, startedAt, budget) > 5000) {
        const fresh = await discoverLines(ctx, lines);
        const novel = fresh.filter((l) => lines.indexOf(l) < 0);
        if (!novel.length) break;
        lines = novel.concat(lines);
      }
    }
    throw lastError && typeof lastError.code === "string" ? lastError
      : new hg.PluginError("NETWORK", NAME + " 线路不可用，请稍后重试");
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
    return { url: u, headers: { "User-Agent": UA, Referer: (line || DEFAULT_LINES[0]) + "/" } };
  }
  function parseDuration(s) {
    const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/.exec(String(s || "").trim());
    if (!m) return undefined;
    return (parseInt(m[1] || "0", 10) * 3600) + parseInt(m[2], 10) * 60 + parseInt(m[3], 10);
  }

  // ---- 被排除标签黑名单（落盘）：列表不带标签，靠 label 页条目 id 建名单
  let denyMem = null; // {ids:Set, ts, tagPage, tagMin}
  async function loadDeny() {
    if (denyMem) return denyMem;
    let saved = null;
    try { saved = await hg.storage.get("deny"); } catch (e) { /* 忽略 */ }
    denyMem = {
      ids: new Set(saved && Array.isArray(saved.ids) ? saved.ids.map(String) : []),
      ts: (saved && saved.ts) || 0,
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
        ids: Array.from(denyMem.ids), ts: denyMem.ts,
        tagPage: denyMem.tagPage, tagMin: denyMem.tagMin,
      });
    } catch (e) { /* 忽略 */ }
  }
  async function fetchExcludedIds(line, labelId, page, ctx) {
    const path = "/api/Webapi_v1/Resource/movieList?page=" + page +
      "&num=36&sort=1&search=&label_ids=" + labelId;
    const res = await fetchText(line + path, ctx, 5000, line + "/pc/home");
    if (!res.ok) return null;
    const j = JSON.parse(String(res.data || ""));
    if (!j || String(j.code) !== "10000" || !j.data) return null;
    return ((j.data.list || [])
      .filter((v) => v && v.movie_id && String(v.list_type) === "1")
      .map((v) => String(v.movie_id)));
  }
  // 刷新/扩展黑名单；失败只放行原列表（详情仍拒绝），绝不拖垮列表
  async function ensureDeny(line, items, ctx, deadlineMs) {
    const deny = await loadDeny();
    try {
      if (!deny.ts || Date.now() - deny.ts > 2 * 3600 * 1000) {
        const results = await Promise.all(EXCLUDED_LABEL_IDS.map(async (labelId) => {
          try { return { labelId, ids: await fetchExcludedIds(line, labelId, 1, ctx) }; }
          catch (e) { return { labelId, ids: null }; }
        }));
        let ok = 0;
        for (const r of results) {
          if (!r.ids || !r.ids.length) continue;
          r.ids.forEach((id) => deny.ids.add(id));
          deny.tagPage[r.labelId] = 2;
          deny.tagMin[r.labelId] = Math.min.apply(null, r.ids.map(Number));
          ok++;
        }
        if (ok) deny.ts = Date.now();
      }
      // 深页扩展：标签已抓最小 id 还高于本页最小 id 时逐页补
      const catalogMin = Math.min.apply(null,
        items.map((v) => Number(v.movie_id) || Infinity));
      let guard = 0;
      while (Date.now() < deadlineMs && guard++ < 8 && isFinite(catalogMin)) {
        let target = null, bestGap = Infinity;
        for (const labelId of EXCLUDED_LABEL_IDS) {
          const min = deny.tagMin[labelId];
          const next = deny.tagPage[labelId] || 2;
          if (min == null || min <= catalogMin || next > 30) continue;
          if (min - catalogMin < bestGap) { bestGap = min - catalogMin; target = labelId; }
        }
        if (!target) break;
        const page = deny.tagPage[target] || 2;
        let ids = null;
        try { ids = await fetchExcludedIds(line, target, page, ctx); } catch (e) { /* 停 */ }
        if (!ids || !ids.length) { deny.tagPage[target] = 31; continue; }
        ids.forEach((id) => deny.ids.add(id));
        deny.tagPage[target] = page + 1;
        deny.tagMin[target] = Math.min(deny.tagMin[target], Math.min.apply(null, ids.map(Number)));
      }
      await saveDeny();
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
    }
    return deny;
  }
  async function filterExcluded(line, items, ctx) {
    if (!items.length) return items;
    const deny = await ensureDeny(line, items, ctx, Date.now() + 9000);
    return items.filter((v) =>
      !deny.ids.has(String(v.movie_id)) && !TITLE_BLOCK.test(String(v.movie_name || "")));
  }

  async function saveCards(list) {
    try {
      const cards = (await hg.storage.get("cards")) || {};
      for (const v of list) cards[String(v.movie_id)] = { title: v.movie_name || "", cover: v.movie_cover || "" };
      const keys = Object.keys(cards);
      if (keys.length > 150) keys.slice(0, keys.length - 150).forEach((k) => delete cards[k]);
      await hg.storage.set("cards", cards);
    } catch (e) { /* 忽略 */ }
  }
  function toItem(v, line) {
    return {
      id: String(v.movie_id), title: trunc(v.movie_name, 200), type: "movie",
      cover: coverRef(v.movie_cover, line), backdrop: coverRef(v.movie_cover, line),
      durationSec: parseDuration(v.movie_long),
      episodeCount: 1, entryEpisodeId: "main",
    };
  }
  async function listMovies(params, page, ctx) {
    const qs = Object.keys(params).map((k) => k + "=" + encodeURIComponent(params[k])).join("&");
    const got = await apiGet("/api/Webapi_v1/Resource/movieList?" + qs, ctx);
    const raw = ((got.data && got.data.list) || [])
      .filter((v) => v && v.movie_id && String(v.list_type) === "1");
    const pages = got.data && got.data.pages ? Number(got.data.pages.all_page) || 0 : 0;
    const list = await filterExcluded(got.line, raw, ctx);
    await saveCards(list);
    return {
      items: list.map((v) => toItem(v, got.line)),
      next: pages ? (page < pages ? String(page + 1) : null)
        : (raw.length >= 10 ? String(page + 1) : null),
    };
  }
  async function catalogList(cat, page, ctx) {
    const params = { page, num: 36, sort: cat.sort, search: "" };
    if (cat.labelId) params.label_ids = cat.labelId;
    return listMovies(params, page, ctx);
  }

  const detailCache = new Map();
  async function movieInfo(sid, ctx, budgetMs) {
    const hit = detailCache.get(sid);
    if (hit && Date.now() - hit.t < 300000) return hit.v;
    const got = await apiGet("/api/Webapi_v1/Resource/movieInfo?movie_id=" + sid, ctx, budgetMs);
    const info = got.data || {};
    const labels = Array.isArray(info.labels) ? info.labels : [];
    if (labels.some((l) => EXCLUDED_LABELS[l]) || TITLE_BLOCK.test(String(info.movie_name || ""))) {
      const deny = await loadDeny();
      deny.ids.add(sid);
      await saveDeny();
      throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    }
    let card = {};
    try {
      const cards = (await hg.storage.get("cards")) || {};
      card = cards[sid] || {};
    } catch (e) { /* 忽略 */ }
    const servers = [];
    (Array.isArray(info.movie_m3u8_url) ? info.movie_m3u8_url : []).forEach((entry, i) => {
      let url = String((entry && entry.url) || "").trim();
      if (!url) return;
      if (url.charAt(0) === "/") url = got.line + url;
      if (!/^https?:\/\//i.test(url)) return;
      servers.push({ id: String(i), label: String((entry && entry.name) || ("线路" + (i + 1))).slice(0, 30), url });
    });
    if (!servers.length) {
      throw new hg.PluginError("CONTENT_LOCKED", NAME + " 未找到播放地址，请刷新重试");
    }
    const pushSec = Number(info.push_time);
    const out = {
      line: got.line, info, labels, servers,
      title: info.movie_name || card.title || sid,
      cover: info.movie_cover || card.cover || "",
      publishedAt: pushSec > 0 ? pushSec * 1000 : undefined,
    };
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
        const latest = await catalogList(CATEGORIES[0], 1, ctx);
        const sections = [{
          id: "latest", title: "最新", layout: "row", imageAspect: "landscape",
          items: latest.items.slice(0, 20), more: true,
        }];
        try {
          const hot = await catalogList(CATEGORIES[1], 1, ctx);
          if (hot.items.length) sections.push({
            id: "hot", title: "热播", layout: "row", imageAspect: "landscape",
            items: hot.items.slice(0, 20), more: true,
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
        return listMovies({ page, num: 36, sort: 1, search: kw }, page, ctx);
      },
    },
    media: {
      async getDetail(params, ctx) {
        const sid = checkSid(params.id);
        const m = await movieInfo(sid, ctx);
        const dateStr = m.publishedAt
          ? new Date(m.publishedAt + 8 * 3600 * 1000).toISOString().slice(0, 10) : "";
        return {
          id: sid, title: trunc(m.title, 200), type: "movie",
          cover: coverRef(m.cover, m.line), backdrop: coverRef(m.cover, m.line),
          description: dateStr ? "更新：" + dateStr : undefined,
          tags: m.labels.filter((l) => !EXCLUDED_LABELS[l]).map((l) => String(l).slice(0, 30)).slice(0, 20),
          publishedAt: m.publishedAt,
          year: m.publishedAt ? new Date(m.publishedAt).getFullYear() : undefined,
          episodeCount: 1,
          playlists: [{
            id: "main", label: "正片", kind: "main",
            episodes: [{
              id: "main", index: 1, label: "正片", title: trunc(m.title, 200),
              airDate: m.publishedAt, thumbnail: coverRef(m.cover, m.line),
            }],
          }],
        };
      },
      async resolvePlayback(params, ctx) {
        const sid = checkSid(params.mediaId);
        const m = await movieInfo(sid, ctx, 26000);
        const chosen = m.servers.filter((s) => s.id === String(params.serverId))[0] || m.servers[0];
        return {
          streams: [{
            url: chosen.url, kind: "media", format: "hls",
            label: chosen.label, serverId: chosen.id,
            headers: { "User-Agent": UA, Referer: m.line + "/" },
          }],
          servers: m.servers.map((s) => ({ id: s.id, label: s.label })),
        };
      },
      async matchUrl(params) {
        const m = /movie_id=(\d+)/.exec(String(params.url || ""));
        return m ? { mediaId: m[1], episodeId: "main" } : null;
      },
    },
    endpoints: {
      async list(params, ctx) {
        let lines = await readLines();
        if (params && params.refresh) {
          try {
            const fresh = await discoverLines(ctx, lines);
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
