// 黄色仓库前端站 — HGhub 插件（HPP protocol 1，单文件 ES 模块）
// 由小果黄色仓库 (hsck.pw) v1.0.0 转写：MacCMS V10 stui 模板 HTML 解析
// 首页/分类/搜索/详情。hsck.pw 会 301 到轮换线路域名（如
// 333.021hsck.cc）且丢路径，所以先从种子域名学到当前线路 origin
// 落盘 hg.storage，后续直接在该 origin 上取路径；线路失效再回种子重学。
// 播放：详情页内嵌 AID/ASID/ANID/AK，POST /static/count.php
// （带详情页 Cookie、dt 写 6500）换 base64 直链，实测为 m3u8 直链；
// 拿不到直链时回退 kind:"page" 交宿主/解析器打开详情页。
// 敏感标题（学生/偷拍/探花/萝莉等）列表/搜索过滤、详情拒绝。
// 封面 data-original 明文直链（gif/jpg）ImageRef 带 UA/Referer；
// publishedAt 取卡片/详情日期。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const TITLE_BLOCK =
  /偷拍|偷窥|学生|校园|萝莉|乱伦|迷奸|强奸|下药|未成年|痴汉|性骚扰|童颜|探花|隐摄|少女|幼女|初中|高中生|换脸|强制侵犯|人兽/;

export const meta = {
  id: "hsckpw",
  name: "黄色仓库",
  version: "1.0.0",
  protocol: 1,
  description: "黄色仓库前端站 (hsck.pw) · 最新+12 分类 · 搜索 · 线路域名自动学习 · m3u8 直链播放",
  kind: "source",
  mature: true,
  allowInsecureHttp: true,
  linkDomains: ["hsck.pw", "www.hsck.pw", "hsck.net", "hsck.us"],
  defaultHeaders: { "User-Agent": UA, Referer: "https://hsck.pw/" },
  timeouts: { read: 25, playback: 30 },
};

const SEED_ORIGINS = ["https://hsck.pw", "https://www.hsck.pw"];
const CATEGORIES = [
  ["latest", "最新"],
  ["1", "日韩AV"], ["2", "国产系列"], ["3", "欧美"], ["4", "成人动漫"],
  ["8", "无码中文字幕"], ["9", "有码中文字幕"], ["10", "日本无码"], ["7", "日本有码"],
  ["26", "骑兵破解"], ["15", "国产视频"], ["21", "欧美高清"], ["22", "动漫剧情"],
].map(([id, label]) => ({ id, label }));
const CATEGORY_MAP = {};
for (const c of CATEGORIES) CATEGORY_MAP[c.id] = c.label;

export default function (hg) {
  function clean(s) {
    return String(s == null ? "" : s)
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  function originOf(url) {
    const m = /^(https?:\/\/[^/]+)/i.exec(String(url || ""));
    return m ? m[1] : "";
  }
  function normalizeUrl(url, base) {
    let u = clean(url);
    if (!u) return "";
    if (u.indexOf("//") === 0) u = "https:" + u;
    else if (!/^https?:\/\//i.test(u)) u = base + (u.charAt(0) === "/" ? u : "/" + u);
    return /^https?:\/\//i.test(u) ? u : "";
  }
  function parseDate(v) {
    const s = clean(v);
    let m = /(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
    if (m) {
      const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - 8 * 3600000;
      return t > 0 ? t : undefined;
    }
    m = /^(\d{2})-(\d{2})$/.exec(s);
    if (m) {
      const now = new Date(Date.now() + 8 * 3600000);
      let t = Date.UTC(now.getUTCFullYear(), +m[1] - 1, +m[2]) - 8 * 3600000;
      if (t > Date.now() + 86400000) t = Date.UTC(now.getUTCFullYear() - 1, +m[1] - 1, +m[2]) - 8 * 3600000;
      return t;
    }
    return undefined;
  }
  function b64decode(s) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let out = "", buf = 0, bits = 0;
    for (const ch of String(s || "").replace(/=+$/, "")) {
      const v = chars.indexOf(ch);
      if (v < 0) continue;
      buf = (buf << 6) | v; bits += 6;
      if (bits >= 8) { bits -= 8; out += String.fromCharCode((buf >> bits) & 0xff); }
    }
    return out;
  }
  function cookieFromHeaders(headers) {
    const out = [];
    const take = (v) => {
      for (const part of Array.isArray(v) ? v : [v]) {
        const pair = String(part || "").split(";")[0].trim();
        if (pair.indexOf("=") > 0) out.push(pair);
      }
    };
    if (Array.isArray(headers)) {
      for (const h of headers) {
        if (h && String(h.name || h.key || "").toLowerCase() === "set-cookie") take(h.value);
      }
    } else if (headers && typeof headers === "object") {
      for (const k of Object.keys(headers)) {
        if (String(k).toLowerCase() === "set-cookie") take(headers[k]);
      }
    }
    return out.join("; ");
  }

  // ---------- 线路学习与页面抓取 ----------
  let baseMemo = "";
  async function learnedBase() {
    if (baseMemo) return baseMemo;
    try {
      const saved = await hg.storage.get("base");
      if (saved && saved.origin && Date.now() - (saved.at || 0) < 24 * 3600000) {
        baseMemo = saved.origin;
        return baseMemo;
      }
    } catch (e) {}
    return "";
  }
  async function rememberBase(origin) {
    if (!origin) return;
    baseMemo = origin;
    try { await hg.storage.set("base", { origin, at: Date.now() }); } catch (e) {}
  }
  async function rawFetch(url, ctx, opts) {
    opts = opts || {};
    const remain = ctx && typeof ctx.deadline === "number" ? ctx.deadline - Date.now() : 24000;
    const res = await hg.http.fetch({
      url,
      method: opts.method || "GET",
      headers: Object.assign(
        { "User-Agent": UA, Referer: opts.referer || originOf(url) + "/" },
        opts.headers || {}
      ),
      body: opts.body,
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(opts.timeoutMs || 10000, remain - 500)),
      signal: ctx && ctx.signal,
    });
    return {
      status: res.status, ok: res.ok, body: String(res.data || ""),
      url: res.url || url, headers: res.headers,
    };
  }
  // 在 origin 上取 path；若被 301 丢路径跳回首页，学新 origin 后重试一次
  async function fetchOn(origin, path, ctx) {
    const r = await rawFetch(origin + path, ctx);
    const finalOrigin = originOf(r.url);
    let finalPath = "/";
    try { finalPath = new URL(r.url).pathname; } catch (e) {}
    if (path !== "/" && finalPath === "/" && finalOrigin && finalOrigin !== origin) {
      await rememberBase(finalOrigin);
      const r2 = await rawFetch(finalOrigin + path, ctx);
      return { html: r2.body, base: finalOrigin, url: r2.url, status: r2.status, headers: r2.headers };
    }
    if (finalOrigin && finalOrigin !== origin) await rememberBase(finalOrigin);
    return { html: r.body, base: finalOrigin || origin, url: r.url, status: r.status, headers: r.headers };
  }
  async function fetchPage(path, ctx) {
    const candidates = [];
    const learned = await learnedBase();
    const current = hg.endpoint && hg.endpoint.current;
    if (current && current.url) candidates.push(current.url);
    if (learned) candidates.push(learned);
    for (const s of SEED_ORIGINS) if (candidates.indexOf(s) < 0) candidates.push(s);
    let lastError = null;
    for (const origin of candidates) {
      try {
        const r = await fetchOn(origin, path, ctx);
        if (r.status >= 200 && r.status < 400 && r.html.length > 1000) return r;
        lastError = new Error("HTTP " + r.status);
        if (origin === baseMemo) baseMemo = "";
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        lastError = e;
        if (origin === baseMemo) baseMemo = "";
      }
    }
    throw new hg.PluginError("NETWORK",
      "黄色仓库站点不可用，请稍后重试" +
      (lastError && lastError.message ? "（" + lastError.message + "）" : ""));
  }

  // ---------- 列表解析（原插件 stui 卡片逻辑） ----------
  function getAttr(tagStr, attrName) {
    const re = new RegExp("\\b" + attrName + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i");
    const m = re.exec(tagStr || "");
    if (!m) return "";
    return clean(m[1] != null ? m[1] : m[2] != null ? m[2] : m[3] || "");
  }
  function coverRef(url, base) {
    const u = normalizeUrl(url, base);
    if (!u) return undefined;
    return { url: u, headers: { "User-Agent": UA, Referer: base + "/" } };
  }
  function parseVodList(html, base, channelName) {
    const items = [], seen = {};
    const cleanHtml = String(html || "").replace(
      /<div\b[^>]*\bid\s*=\s*["']rm-float3["'][^>]*>[\s\S]*?<\/div>/gi, "");
    const parts = cleanHtml.split(
      /<div\b[^>]*\bclass\s*=\s*["'][^"']*\bstui-vodlist__box\b[^"']*["'][^>]*>/i);
    for (let i = 1; i < parts.length; i++) {
      let block = parts[i];
      const endIdx = block.search(/<\/li>|<div\b[^>]*\bclass\s*=\s*["'][^"']*\bstui-pannel\b/i);
      if (endIdx !== -1) block = block.substring(0, endIdx);
      const thumbMatch = block.match(
        /<a\b([^>]*\bclass\s*=\s*["'][^"']*\bstui-vodlist__thumb\b[^"']*["'][^>]*)>([\s\S]*?)<\/a>/i);
      if (!thumbMatch) continue;
      const thumbAttrs = thumbMatch[1], thumbInner = thumbMatch[2];
      if (/\bpa-thumb\b/i.test(getAttr(thumbAttrs, "class"))) continue;
      const idMatch = /^\/v5\/(\d+)-\d+-\d+\.html$/.exec(getAttr(thumbAttrs, "href").trim());
      if (!idMatch) continue;
      const vid = idMatch[1];
      if (seen[vid]) continue;
      let title = getAttr(thumbAttrs, "title").trim();
      const detailAnchor = block.match(
        /<h4\b[^>]*\bclass\s*=\s*["'][^"']*\btitle\b[^"']*["'][^>]*>[\s\S]*?<a\b([^>]*)>([\s\S]*?)<\/a>/i);
      if (!title && detailAnchor) title = getAttr(detailAnchor[1], "title").trim() || clean(detailAnchor[2]);
      if (!title) title = clean(thumbInner);
      if (!title || TITLE_BLOCK.test(title)) continue;
      let coverUrl = getAttr(thumbAttrs, "data-original");
      if (!coverUrl) {
        const style = getAttr(thumbAttrs, "style");
        const bg = /background-image\s*:\s*url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]+))\s*\)/i.exec(style);
        if (bg) coverUrl = (bg[1] || bg[2] || bg[3] || "").trim().replace(/^["']|["']$/g, "");
      }
      const durMatch = /<span\b[^>]*\bclass\s*=\s*["'][^"']*\bpic-text\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i.exec(thumbInner);
      const duration = durMatch ? clean(durMatch[1]) : "";
      let onlineDate = "";
      const subMatch = /<p\b[^>]*\bclass\s*=\s*["'][^"']*\bsub\b[^"']*["'][^>]*>([\s\S]*?)<\/p>/i.exec(block);
      if (subMatch) {
        const text = clean(subMatch[1].replace(/<span\b[^>]*>[\s\S]*?<\/span>/gi, " "));
        const dm = /(\d{4}-\d{2}-\d{2}|\d{2}-\d{2})/.exec(text);
        if (dm) onlineDate = dm[1];
      }
      seen[vid] = 1;
      const cover = coverRef(coverUrl, base);
      const publishedAt = parseDate(onlineDate);
      items.push({
        id: vid, title: title.slice(0, 200), type: "movie",
        cover, backdrop: cover,
        tags: channelName ? [channelName] : undefined,
        badge: duration ? duration.slice(0, 8) : undefined,
        episodeCount: 1, entryEpisodeId: "ep-0",
        publishedAt, updatedAt: publishedAt,
      });
    }
    return items;
  }
  const pageOf = (cursor) => { const p = parseInt(cursor, 10); return isFinite(p) && p > 0 ? p : 1; };
  const listCache = new Map();
  async function listPath(path, channelName, page, ctx, paged) {
    const ck = path;
    const hit = listCache.get(ck);
    if (hit && Date.now() - hit.t < 180000) return hit.v;
    const r = await fetchPage(path, ctx);
    const items = parseVodList(r.html, r.base, channelName);
    const v = { items, next: paged && items.length >= 10 ? String(page + 1) : null };
    listCache.set(ck, { t: Date.now(), v });
    return v;
  }
  async function catalogList(catId, page, ctx) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    if (!cat) throw new hg.PluginError("INVALID_ARGUMENT", "黄色仓库没有分类 " + catId);
    if (cat.id === "latest") return listPath("/", "黄色仓库", 1, ctx, false);
    const path = page === 1 ? "/vodtype/" + cat.id + ".html" : "/vodtype/" + cat.id + "-" + page + ".html";
    return listPath(path, cat.label, page, ctx, true);
  }

  // ---------- 详情与播放 ----------
  async function fetchDetail(vid, ctx) {
    const r = await fetchPage("/v5/" + vid + "-1-1.html", ctx);
    const html = r.html, base = r.base;
    let title = "";
    const contentMatch = /<div\b[^>]*\bclass\s*=\s*["'][^"']*\bstui-warp-content\b[^"']*["'][^>]*>/i.exec(html);
    const scope = contentMatch ? html.substring(contentMatch.index) : html;
    const h3 = /<div\b[^>]*\bclass\s*=\s*["'][^"']*\bstui-pannel__head\b[^"']*["'][^>]*>[\s\S]*?<h3\b[^>]*\bclass\s*=\s*["'][^"']*\btitle\b[^"']*["'][^>]*>([\s\S]*?)<\/h3>/i.exec(scope);
    if (h3) title = clean(h3[1]);
    if (!title) {
      const tm = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html);
      if (tm) title = clean(tm[1]).replace(/\s*-\s*黄色仓库.*$/i, "");
    }
    if (!title || title === "黄色仓库-hsck.pw") {
      throw new hg.PluginError("NOT_FOUND", "黄色仓库未找到视频 " + vid);
    }
    if (TITLE_BLOCK.test(title)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一个");
    }
    let onlineDate = "";
    const foot = /<div\b[^>]*\bclass\s*=\s*["'][^"']*\bstui-player__foot\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i.exec(html);
    if (foot) {
      const dm = /时间[：:]\s*([0-9\-:\s]+)/.exec(foot[1]);
      if (dm) onlineDate = dm[1].trim();
    }
    let channelName = "黄色仓库";
    const active = /<li\b[^>]*\bclass\s*=\s*["'][^"']*\bactive\b[^"']*["'][^>]*>\s*<a\b[^>]*href\s*=\s*["']\/vodtype\/(\d+)\.html["'][^>]*>([\s\S]*?)<\/a>/i.exec(html);
    if (active) channelName = CATEGORY_MAP[active[1]] || clean(active[2].replace(/<span\b[^>]*>[\s\S]*?<\/span>/gi, "")) || channelName;
    let cover, duration = "";
    for (const rel of parseVodList(html, base, channelName)) {
      if (rel.id === vid) { cover = rel.cover; duration = rel.badge || ""; break; }
    }
    const publishedAt = parseDate(onlineDate);
    return { html, base, title, channelName, cover, duration, publishedAt, headers: r.headers };
  }
  async function resolvePlayback(params, ctx) {
    const vid = String((params && params.mediaId) || "").trim();
    if (!/^\d+$/.test(vid)) throw new hg.PluginError("INVALID_ARGUMENT", "黄色仓库影片 ID 无效");
    const d = await fetchDetail(vid, ctx);
    const pageUrl = d.base + "/v5/" + vid + "-1-1.html";
    const headers = { "User-Agent": UA, Referer: pageUrl };
    // 1) player_aaaa / 内嵌直链（旧模板形态）
    let direct = "";
    const pMatch = /player_aaaa\s*=\s*(\{[\s\S]*?\});/.exec(d.html);
    if (pMatch) {
      try {
        const info = JSON.parse(pMatch[1]);
        const u = String((info && info.url) || "").replace(/\\\//g, "/");
        if (/\.(m3u8|mp4)(\?|$)/i.test(u)) direct = normalizeUrl(u, d.base);
      } catch (e) {}
    }
    if (!direct) {
      const m = /["'](https?:\/\/[^"'\s]+\.(?:m3u8|mp4)(?:\?[^"'\s]*)?)["']/i.exec(d.html);
      if (m && m[1].indexOf("vod.jpg") < 0) direct = m[1].replace(/\\\//g, "/");
    }
    // 2) 现行形态：详情页 token POST /static/count.php 换 base64 直链
    if (!direct) {
      const vm = /AID='(\d+)',\s*ASID='(\d+)',\s*ANID='(\d+)',\s*AK='([0-9a-fA-F]+)'/.exec(d.html);
      if (vm) {
        try {
          const body = [
            "id=" + encodeURIComponent(vm[1]), "sid=" + encodeURIComponent(vm[2]),
            "nid=" + encodeURIComponent(vm[3]), "tk=" + encodeURIComponent(vm[4]),
            "g=1", "x=180", "y=120", "dt=6500", "sw=412", "sh=915", "tz=-480",
            "t=" + Date.now(),
          ].join("&");
          const cookie = cookieFromHeaders(d.headers);
          const r = await rawFetch(d.base + "/static/count.php", ctx, {
            method: "POST", body, referer: pageUrl, timeoutMs: 15000,
            headers: Object.assign({
              "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
              "X-Requested-With": "XMLHttpRequest", Origin: d.base,
            }, cookie ? { Cookie: cookie } : {}),
          });
          const j = JSON.parse(r.body || "{}");
          if (j && j.ok && j.u) direct = normalizeUrl(b64decode(j.u), d.base);
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
        }
      }
    }
    if (direct && /\.m3u8(?:$|[?#&])/i.test(direct)) {
      return { streams: [{ url: direct, kind: "media", format: "hls", label: "正片", headers }] };
    }
    if (direct && /\.mp4(?:$|[?#&])/i.test(direct)) {
      return { streams: [{ url: direct, kind: "media", format: "progressive", label: "正片", headers }] };
    }
    if (direct) return { streams: [{ url: direct, kind: "page", label: "正片", headers }] };
    // 3) 兜底：详情页交宿主/解析器（原小果 WebView 形态）
    return { streams: [{ url: pageUrl, kind: "page", label: "正片", headers }] };
  }

  return {
    home: {
      async getSections(params, ctx) {
        const latest = await catalogList("latest", 1, ctx);
        const sections = [{ id: "latest", title: "最新", layout: "row",
          imageAspect: "landscape", items: latest.items.slice(0, 20), more: false }];
        try {
          const sec = await catalogList("15", 1, ctx);
          if (sec.items.length) sections.push({ id: "15", title: "国产视频", layout: "row",
            imageAspect: "landscape", items: sec.items.slice(0, 20), more: true });
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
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
        if (!kw || TITLE_BLOCK.test(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        const path = "/vodsearch/-------------.html?wd=" + encodeURIComponent(kw) + "&page=" + page;
        return listPath(path, "搜索", page, ctx, true);
      },
    },
    media: {
      async getDetail(params, ctx) {
        const vid = String((params && params.id) || "").trim();
        if (!/^\d+$/.test(vid)) throw new hg.PluginError("INVALID_ARGUMENT", "黄色仓库影片 ID 无效");
        const d = await fetchDetail(vid, ctx);
        const dateText = d.publishedAt
          ? new Date(d.publishedAt + 8 * 3600000).toISOString().slice(0, 10) : "";
        return {
          id: vid, title: d.title, type: "movie",
          cover: d.cover, backdrop: d.cover,
          description: [dateText ? "更新：" + dateText : "", d.duration ? "时长：" + d.duration : ""]
            .filter(Boolean).join("\n") || undefined,
          tags: d.channelName ? [d.channelName] : undefined,
          episodeCount: 1, publishedAt: d.publishedAt, updatedAt: d.publishedAt,
          playlists: [{
            id: "main", label: "正片", kind: "main",
            episodes: [{ id: "ep-0", index: 1, label: "播放", title: d.title,
              airDate: d.publishedAt, thumbnail: d.cover }],
          }],
        };
      },
      resolvePlayback,
      async matchUrl(params) {
        const m = /\/v5\/(\d+)-\d+-\d+\.html/.exec(String((params && params.url) || ""));
        return m ? { mediaId: m[1], episodeId: "ep-0" } : null;
      },
    },
    endpoints: {
      async list(params) {
        const origins = [];
        const learned = await learnedBase();
        if (learned) origins.push(learned);
        for (const s of SEED_ORIGINS) if (origins.indexOf(s) < 0) origins.push(s);
        if (params && params.refresh) {
          try {
            const r = await rawFetch(SEED_ORIGINS[0] + "/", null, { timeoutMs: 8000 });
            const o = originOf(r.url);
            if (o && origins.indexOf(o) < 0) { origins.unshift(o); await rememberBase(o); }
          } catch (e) {}
        }
        return origins.map((url) => ({
          id: url.replace(/^https?:\/\//, ""), label: url.replace(/^https?:\/\//, ""), url,
        }));
      },
    },
  };
}
