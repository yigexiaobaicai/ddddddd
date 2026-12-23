// 柚子短剧 — HGhub 插件（HPP protocol 1，单文件 ES 模块）
// 由小果柚子短剧 v1.0.5 转写：发布页优先自动抓最新线路并验证、
// 已学域名 hg.storage 缓存切换；AI短剧/AI成人视频栏目 + 题材分类 +
// 动态标签收割。AI换脸分类整体排除（分类不展示、列表/搜索过滤
// ai-face-swap 卡片、详情/播放拒绝），校园及强奸/萝莉/师生/乱伦类
// 标签同样排除，敏感标题过滤。
// 播放走官方授权接口：访客会话 bootstrap 拿 eden_account Cookie
// （hg.storage 缓存 12h），POST /api/playback/<vid> 换 master.m3u8，
// 清单与分片都验 Cookie，stream headers 带 Cookie/Referer/UA，
// expiresAt 取授权响应的 expires_at。封面 webp 直链 ImageRef；
// publishedAt 取详情 JSON-LD datePublished。

const UA =
  "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) " +
  "Chrome/130.0 Mobile Safari/537.36";
const TITLE_BLOCK =
  /偷拍|偷窥|学生|校园|萝莉|乱伦|迷奸|强奸|下药|未成年|痴汉|性骚扰|童颜|探花|隐摄|少女|幼女|初中|高中生|换脸/;
const SENSITIVE_NAME = /换脸|校园|学生|强奸|萝莉|师生|母子|父女|兄妹|姐弟|乱伦|调教|偷拍|未成年/;

export const meta = {
  id: "youzi",
  name: "柚子短剧",
  version: "1.0.0",
  protocol: 1,
  description: "柚子短剧 · AI短剧/AI成人视频 · 题材与标签分类 · 搜索 · 发布页自动抓线路 · 多集播放",
  kind: "source",
  mature: true,
  allowInsecureHttp: true,
  linkDomains: ["youzidj.com", "yzdju.cc", "yzdju1.lol", "yzdju2.lol", "yzdju3.lol"],
  defaultHeaders: { "User-Agent": UA, Referer: "https://youzidj.com/" },
  timeouts: { read: 25, playback: 30 },
};

const SEED_LINES = [
  "https://youzidj.com", "https://yzdju.cc",
  "https://yzdju1.lol", "https://yzdju2.lol", "https://yzdju3.lol",
];
const PUBLISH_PAGES = [
  "https://yzdju.online", "https://yzdju1.online", "https://yzdju2.online",
  "https://yzdju3.online", "https://youzidj.github.io", "https://youziduanju.pages.dev",
];
const PUBLISH_HOSTS = [
  "yzdju.online", "yzdju1.online", "yzdju2.online", "yzdju3.online",
  "youzidj.github.io", "youziduanju.pages.dev",
];
const ALLOWED_TLDS = ["cc", "com", "net", "cn", "top", "vip", "xyz", "icu", "online",
  "site", "club", "tv", "io", "org", "me", "ai", "lol", "live", "store", "app", "pro",
  "fun", "best", "world", "life", "ink", "run", "link", "today", "dev"];

// 固定栏目（AI换脸 face、校园 cat-campus 已排除）
const FALLBACK_CATS = [
  ["dramas", "AI短剧·最新", "/dramas/"],
  ["dramas-popular", "AI短剧·热播", "/dramas/?sort=popular"],
  ["cat-cultivation", "修仙", "/dramas/category/cultivation/"],
  ["cat-wealthy-family", "豪门", "/dramas/category/wealthy-family/"],
  ["cat-urban", "都市", "/dramas/category/urban/"],
  ["cat-costume", "古装", "/dramas/category/costume/"],
  ["cat-family-ethics", "家庭伦理", "/dramas/category/family-ethics/"],
  ["cat-martial-arts", "武侠", "/dramas/category/martial-arts/"],
  ["adult", "AI成人视频", "/ai-adult/"],
  ["adult-real", "AI真人", "/ai-adult/real/"],
  ["adult-anime", "AI动漫", "/ai-adult/anime/"],
  ["adult-remix", "AI魔改", "/ai-adult/remix/"],
];
const FALLBACK_TAGS = [
  ["hou-gong", "后宫"], ["shu-nu", "熟女"], ["yu-jie", "御姐"],
  ["lu-mao", "绿帽"], ["ren-qi", "人妻"], ["romance", "情感"], ["qun-jiao", "群交"],
  ["kou-jiao", "口交"], ["fu-chou", "复仇"], ["tou-qing", "偷情"], ["xuan-yi", "悬疑"],
  ["qi-huan", "奇幻"], ["yi-neng", "异能"], ["hou-ru", "后入"], ["xi-tong", "系统"],
  ["chuan-yue", "穿越"], ["kong-jie", "空姐"], ["ju-ru", "巨乳"], ["yan-she", "颜射"],
  ["bai-hu", "白虎"], ["hu-shi", "护士"], ["feng-man", "丰满"], ["ru-jiao", "乳交"],
  ["mei-hei", "媚黑"], ["zu-jiao", "足交"], ["ming-xing", "明星"], ["nu-pu", "女仆"],
  ["wang-hong", "网红"], ["gang-jiao", "肛交"], ["jiao-shi", "教师"], ["ni-xi", "逆袭"],
  ["chong-sheng", "重生"], ["xiang-cun", "乡村"], ["zi-wei", "自慰"], ["meng-chong", "萌宠"],
  ["mi-shu", "秘书"],
];
const BLOCKED_SLUGS = {
  face: 1, "cat-campus": 1, "tag-qiang-jian": 1, "tag-luo-li": 1, "tag-shi-sheng": 1,
  "tag-mu-zi": 1, "tag-fu-nu": 1, "tag-xiong-mei": 1, "tag-jie-di": 1, "tag-tiao-jiao": 1,
};

export default function (hg) {
  function clean(s) {
    return String(s == null ? "" : s)
      .replace(/<[^>]+>/g, " ")
      .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  function originOf(url) {
    const m = /^(https?:\/\/[^/]+)/i.exec(String(url || ""));
    return m ? m[1] : "";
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
  function mergeCookie(oldCookie, add) {
    const map = {}, order = [];
    for (const c of [oldCookie, add]) {
      for (const p of String(c || "").split(";")) {
        const pair = p.trim(), eq = pair.indexOf("=");
        if (eq <= 0) continue;
        const name = pair.slice(0, eq);
        if (!map[name]) order.push(name);
        map[name] = pair;
      }
    }
    return order.map((n) => map[n]).join("; ");
  }
  async function rawFetch(url, ctx, opts) {
    opts = opts || {};
    const remain = ctx && typeof ctx.deadline === "number" ? ctx.deadline - Date.now() : 24000;
    const headers = {
      "User-Agent": UA,
      Accept: opts.accept || "text/html,application/xhtml+xml",
      "Accept-Language": "zh-CN,zh;q=0.9",
    };
    if (opts.referer) headers.Referer = opts.referer;
    if (opts.origin) headers.Origin = opts.origin;
    if (opts.cookie) headers.Cookie = opts.cookie;
    if (opts.json) headers["Content-Type"] = "application/json";
    const res = await hg.http.fetch({
      url, method: opts.method || "GET", headers, body: opts.body,
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(opts.timeoutMs || 10000, remain - 500)),
      signal: ctx && ctx.signal,
    });
    return {
      status: res.status, ok: res.ok, body: String(res.data || ""),
      url: res.url || url, headers: res.headers,
    };
  }

  // ---------- 线路：已学域名 + 种子，失效时发布页抓新线 ----------
  function hostnameOf(raw) {
    let value = String(raw || "").trim().replace(/\\\//g, "/");
    if (!value) return "";
    if (value.indexOf("//") === 0) value = "https:" + value;
    if (!/^https?:\/\//i.test(value)) value = "https://" + value.replace(/^\/+/, "");
    const m = /^https?:\/\/([a-z0-9.-]+)/i.exec(value);
    const hostname = m ? m[1].toLowerCase().replace(/\.$/, "") : "";
    const labels = hostname.split(".");
    if (labels.length < 2 || hostname.length > 80 ||
        ALLOWED_TLDS.indexOf(labels[labels.length - 1]) < 0) return "";
    for (const label of labels) {
      if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) return "";
    }
    return hostname;
  }
  function candidateLine(raw) {
    const hostname = hostnameOf(raw);
    if (!hostname || (hostname.indexOf("youzidj") < 0 && hostname.indexOf("yzdju") < 0)) return "";
    if (PUBLISH_HOSTS.indexOf(hostname) >= 0) return "";
    const first = hostname.split(".")[0];
    if (["cdn", "img", "image", "static", "api", "hls", "hls-pilot"].indexOf(first) >= 0) return "";
    return "https://" + hostname;
  }
  async function learnedLines() {
    try {
      const saved = await hg.storage.get("lines");
      const list = saved && saved.list;
      if (Array.isArray(list)) {
        const out = [];
        for (const v of list) {
          const line = candidateLine(v);
          if (line && out.indexOf(line) < 0) out.push(line);
        }
        return out;
      }
    } catch (e) {}
    return [];
  }
  async function learnLines(values) {
    const found = [];
    for (const v of values || []) {
      const line = candidateLine(v);
      if (line && found.indexOf(line) < 0) found.push(line);
    }
    if (!found.length) return;
    const merged = found.concat(await learnedLines())
      .filter((line, i, arr) => arr.indexOf(line) === i).slice(0, 12);
    try { await hg.storage.set("lines", { list: merged, at: Date.now() }); } catch (e) {}
  }
  function harvestHosts(text, finalUrl) {
    const values = [];
    if (finalUrl) values.push(finalUrl);
    const body = String(text || "").replace(/\\\//g, "/");
    const re = /https?:\/\/[a-z0-9.-]+\.[a-z]{2,24}/gi;
    let m;
    while ((m = re.exec(body)) !== null) values.push(m[0]);
    return learnLines(values);
  }
  let baseMemo = "";
  async function rememberBase(origin) {
    baseMemo = origin;
    try { await hg.storage.set("base", { origin, at: Date.now() }); } catch (e) {}
    await learnLines([origin]);
    return origin;
  }
  async function storedBase() {
    if (baseMemo) return baseMemo;
    try {
      const saved = await hg.storage.get("base");
      if (saved && saved.origin && Date.now() - (saved.at || 0) < 6 * 3600000) {
        const line = candidateLine(saved.origin);
        if (line) { baseMemo = line; return line; }
      }
    } catch (e) {}
    return "";
  }
  async function harvestPublish(ctx) {
    const found = [];
    let pagesWithLines = 0;
    for (const page of PUBLISH_PAGES) {
      try {
        const r = await rawFetch(page + "/", ctx, { timeoutMs: 8000 });
        if (r.status !== 200) continue;
        const before = found.length;
        const re = /https?:\/\/[a-z0-9.-]+\.[a-z]{2,24}/gi;
        let m;
        const body = String(r.body || "").replace(/\\\//g, "/");
        while ((m = re.exec(body)) !== null) {
          const line = candidateLine(m[0]);
          if (line && found.indexOf(line) < 0) found.push(line);
        }
        if (found.length > before) pagesWithLines++;
        if (pagesWithLines >= 2 || found.length >= 8) break;
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }
    if (found.length) await learnLines(found);
    return found;
  }
  // 取页面：当前线路优先，失败依次换已学/种子，最后发布页抓新线再试
  async function fetchPage(path, ctx) {
    const tried = [];
    async function attempt(origin) {
      if (!origin || tried.indexOf(origin) >= 0) return null;
      tried.push(origin);
      try {
        const r = await rawFetch(origin + path, ctx, { referer: origin + "/" });
        await harvestHosts(r.body, r.url);
        if (r.status === 200 && r.body.length > 1000) {
          const base = candidateLine(r.url) || origin;
          await rememberBase(base);
          return { html: r.body, base, url: r.url, headers: r.headers };
        }
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
      if (baseMemo === origin) baseMemo = "";
      return null;
    }
    const current = hg.endpoint && hg.endpoint.current;
    let hit = await attempt(current && candidateLine(current.url));
    if (hit) return hit;
    hit = await attempt(await storedBase());
    if (hit) return hit;
    for (const line of await learnedLines()) {
      hit = await attempt(line);
      if (hit) return hit;
    }
    for (const line of SEED_LINES) {
      hit = await attempt(line);
      if (hit) return hit;
    }
    for (const line of await harvestPublish(ctx)) {
      hit = await attempt(line);
      if (hit) return hit;
    }
    throw new hg.PluginError("NETWORK", "柚子短剧站点不可用，请稍后重试");
  }

  // ---------- 分类：固定栏目 + 题材/标签动态收割（排除换脸等） ----------
  let catsMemo = null;
  function fallbackCats() {
    const cats = FALLBACK_CATS.slice();
    for (const [slug, name] of FALLBACK_TAGS) cats.push(["tag-" + slug, name, "/tags/" + slug + "/"]);
    return cats;
  }
  async function allCats(ctx) {
    if (catsMemo && Date.now() - catsMemo.at < 12 * 3600000) return catsMemo.list;
    try {
      const saved = await hg.storage.get("cats");
      if (saved && Array.isArray(saved.list) && saved.list.length &&
          Date.now() - (saved.at || 0) < 12 * 3600000) {
        catsMemo = saved;
        return saved.list;
      }
    } catch (e) {}
    const cats = FALLBACK_CATS.slice();
    const seen = {};
    for (const c of cats) seen[c[0]] = 1;
    const tagMap = {};
    for (const [slug, name] of FALLBACK_TAGS) tagMap[slug] = name;
    for (const path of ["/", "/dramas/", "/ai-adult/"]) {
      try {
        const { html } = await fetchPage(path, ctx);
        let m;
        const tagRe = /href="[^"]*\/tags\/([a-z0-9-]+)\/"[^>]*>([\s\S]*?)<\/a>/g;
        while ((m = tagRe.exec(html)) !== null) {
          const name = clean(m[2]);
          if (name && name.length <= 8 && !SENSITIVE_NAME.test(name)) tagMap[m[1]] = name;
        }
        const catRe = /href="[^"]*\/dramas\/category\/([a-z0-9-]+)\/"[^>]*>([\s\S]*?)<\/a>/g;
        while ((m = catRe.exec(html)) !== null) {
          const name = clean(m[2]);
          const id = "cat-" + m[1];
          if (name && name.length <= 12 && !seen[id] && !BLOCKED_SLUGS[id] &&
              !SENSITIVE_NAME.test(name)) {
            seen[id] = 1;
            cats.push([id, name, "/dramas/category/" + m[1] + "/"]);
          }
        }
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }
    for (const slug of Object.keys(tagMap)) {
      const id = "tag-" + slug;
      if (!seen[id] && !BLOCKED_SLUGS[id]) {
        seen[id] = 1;
        cats.push([id, tagMap[slug], "/tags/" + slug + "/"]);
      }
    }
    catsMemo = { list: cats, at: Date.now() };
    try { await hg.storage.set("cats", catsMemo); } catch (e) {}
    return cats;
  }
  function catOfSync(id) {
    const key = String(id || "");
    if (BLOCKED_SLUGS[key]) return null;
    for (const c of fallbackCats()) if (c[0] === key) return c;
    if (catsMemo) for (const c of catsMemo.list) if (c[0] === key) return c;
    const tag = /^tag-([a-z0-9][a-z0-9-]{0,40})$/.exec(key);
    if (tag) return [key, tag[1], "/tags/" + tag[1] + "/"];
    const cat = /^cat-([a-z0-9][a-z0-9-]{0,40})$/.exec(key);
    if (cat) return [key, cat[1], "/dramas/category/" + cat[1] + "/"];
    return null;
  }

  // ---------- 列表解析 ----------
  function coverRef(url, base) {
    if (!url) return undefined;
    const u = url.indexOf("http") === 0 ? url : base + url;
    return { url: u, headers: { "User-Agent": UA, Referer: base + "/" } };
  }
  function parseCards(html, base) {
    const results = [], seen = {};
    const chunks = String(html || "").split(/<article[^>]+class="[^"]*drama-card[^"]*"/);
    for (let i = 1; i < chunks.length; i++) {
      const block = chunks[i];
      const link = /href="[^"]*\/(dramas|ai-adult|ai-face-swap)\/([a-z0-9][a-z0-9-]*)\/"/i.exec(block);
      if (!link) continue;
      if (link[1] === "ai-face-swap") continue; // AI换脸整体排除
      const type = link[1] === "dramas" ? "dramas" : "adult";
      const slug = link[2];
      if (["category", "page", "real", "anime", "remix"].indexOf(slug) >= 0) continue;
      const sourceId = type + ":" + slug;
      if (seen[sourceId]) continue;
      let title = "";
      const aria = /aria-label="查看详情：([^"]+)"/.exec(block);
      if (aria) title = clean(aria[1]);
      if (!title) {
        const alt = /alt="([^"]+?)(?:海报)?"/.exec(block);
        if (alt) title = clean(alt[1]);
      }
      if (!title) title = slug;
      if (TITLE_BLOCK.test(title)) continue;
      seen[sourceId] = 1;
      let cover = "";
      const img = /<img[^>]+src="([^"]+)"/.exec(block);
      if (img) cover = img[1].replace(/-960\.webp$/, "-480.webp");
      const eps = /(更新至(\d+)集|全(\d+)集|(\d+)集可看)/.exec(block);
      const epCount = eps ? parseInt(eps[2] || eps[3] || eps[4], 10) || undefined : undefined;
      const timeM = /<time[^>]+datetime="([^"]+)"/.exec(block);
      const publishedAt = timeM ? Date.parse(timeM[1]) || undefined : undefined;
      const coverImage = coverRef(cover, base);
      results.push({
        id: sourceId, title: title.slice(0, 200),
        type: type === "dramas" ? "series" : "movie",
        cover: coverImage, backdrop: coverImage,
        tags: [type === "dramas" ? "AI短剧" : "AI成人视频"],
        badge: eps ? eps[1].slice(0, 8) : undefined,
        episodeCount: epCount,
        entryEpisodeId: type === "dramas" ? "ep-1-1" : "ep-0-1",
        publishedAt, updatedAt: publishedAt,
      });
    }
    return results;
  }
  const hasNext = (html, page) =>
    html.indexOf("/page/" + (page + 1) + "/") >= 0 || html.indexOf("page=" + (page + 1)) >= 0;
  function pagePath(basePath, page) {
    if (page <= 1) return basePath;
    if (basePath.indexOf("?") >= 0) {
      const parts = basePath.split("?");
      return parts[0] + "page/" + page + "/?" + parts[1];
    }
    return basePath + "page/" + page + "/";
  }
  const pageOf = (cursor) => { const p = parseInt(cursor, 10); return isFinite(p) && p > 0 ? p : 1; };
  const listCache = new Map();
  async function listPath(path, page, ctx) {
    const hit = listCache.get(path);
    if (hit && Date.now() - hit.t < 180000) return hit.v;
    const r = await fetchPage(path, ctx);
    const items = parseCards(r.html, r.base);
    const v = { items, next: items.length > 0 && hasNext(r.html, page) ? String(page + 1) : null };
    listCache.set(path, { t: Date.now(), v });
    return v;
  }
  async function catalogList(catId, page, ctx) {
    if (BLOCKED_SLUGS[catId]) {
      throw new hg.PluginError("INVALID_ARGUMENT", "柚子短剧没有分类 " + catId);
    }
    let cat = catOfSync(catId);
    if (!cat) {
      await allCats(ctx);
      cat = catOfSync(catId);
    }
    if (!cat) throw new hg.PluginError("INVALID_ARGUMENT", "柚子短剧没有分类 " + catId);
    return listPath(pagePath(cat[2], page), page, ctx);
  }

  // ---------- 详情 ----------
  function parseMediaId(raw) {
    const m = /^(dramas|adult|face):([a-z0-9][a-z0-9-]*)$/.exec(String(raw || "").trim());
    return m ? { type: m[1], slug: m[2] } : null;
  }
  async function fetchDetail(sourceId, ctx) {
    const parsed = parseMediaId(sourceId);
    if (!parsed) throw new hg.PluginError("INVALID_ARGUMENT", "柚子短剧片源标识无效");
    if (parsed.type === "face") {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一个");
    }
    const { type, slug } = parsed;
    const path = type === "dramas" ? "/dramas/" + slug + "/" : "/ai-adult/" + slug + "/";
    const r = await fetchPage(path, ctx);
    const html = r.html, base = r.base;
    const title = clean((/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html) || [])[1] || slug);
    if (TITLE_BLOCK.test(title)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一个");
    }
    let cover = (/property="og:image"[^>]*content="([^"]+)"/.exec(html) || [])[1] || "";
    const intro = clean((/property="og:description"[^>]*content="([^"]+)"/.exec(html) || [])[1] || "");
    const pubM = /"datePublished"\s*:\s*"([^"]+)"/.exec(html);
    const modM = /"dateModified"\s*:\s*"([^"]+)"/.exec(html);
    const publishedAt = pubM ? Date.parse(pubM[1]) || undefined : undefined;
    const updatedAt = modM ? Date.parse(modM[1]) || publishedAt : publishedAt;
    const episodes = [];
    if (type === "dramas") {
      const seasonPages = [];
      const sre = /href="[^"]*\/dramas\/[a-z0-9-]+\/season-(\d+)\/"/g;
      let sm;
      while ((sm = sre.exec(html)) !== null) {
        if (seasonPages.indexOf(sm[1]) < 0) seasonPages.push(sm[1]);
      }
      let pagesHtml = [html];
      if (seasonPages.length > 0) {
        pagesHtml = [];
        seasonPages.sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
        for (const sn of seasonPages) {
          try {
            const sr = await fetchPage("/dramas/" + slug + "/season-" + sn + "/", ctx);
            pagesHtml.push(sr.html);
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
          }
        }
        if (!pagesHtml.length) pagesHtml = [html];
      }
      const multiSeason = seasonPages.length > 1;
      const seenEp = {}, rawChapters = [];
      for (const pageHtml of pagesHtml) {
        const re = /href="[^"]*\/dramas\/[a-z0-9-]+\/season-(\d+)\/episode-(\d+)\/"[^>]*>([\s\S]*?)<\/a>/g;
        let m;
        while ((m = re.exec(pageHtml)) !== null) {
          const key = m[1] + "-" + m[2];
          if (seenEp[key]) continue;
          seenEp[key] = 1;
          rawChapters.push({
            season: parseInt(m[1], 10), ep: parseInt(m[2], 10),
            epTitle: clean(m[3]),
          });
        }
      }
      rawChapters.sort((a, b) => a.season - b.season || a.ep - b.ep);
      rawChapters.forEach((c, idx) => {
        const label = multiSeason ? "第" + c.season + "季第" + c.ep + "集" : "第" + c.ep + "集";
        const epTitle = c.epTitle.replace(/^\d+\s*/, "").replace(/^立即观看\s*/, "");
        episodes.push({
          id: "ep-" + c.season + "-" + c.ep, index: idx + 1,
          label: epTitle && epTitle !== "立即观看" ? label + " " + epTitle : label,
          title, airDate: publishedAt,
        });
      });
    }
    if (!episodes.length) {
      episodes.push({ id: "ep-0-1", index: 1, label: "正片", title, airDate: publishedAt });
    }
    const coverImage = coverRef(cover, base);
    const dateText = publishedAt
      ? new Date(publishedAt + 8 * 3600000).toISOString().slice(0, 10) : "";
    return {
      id: sourceId, title, type: episodes.length > 1 ? "series" : "movie",
      cover: coverImage, backdrop: coverImage,
      description: [dateText ? "更新：" + dateText : "", intro].filter(Boolean).join("\n")
        .slice(0, 5000) || undefined,
      tags: [type === "dramas" ? "AI短剧" : "AI成人视频"],
      episodeCount: episodes.length, publishedAt, updatedAt,
      playlists: [{ id: "main", label: "正片", kind: "main", episodes }],
    };
  }

  // ---------- 播放：访客会话 + 官方授权接口 ----------
  let cookieMemo = "", cookieBase = "";
  async function ensureCookie(base, referer, ctx, force) {
    if (!force && cookieMemo.indexOf("eden_account=") >= 0 && cookieBase === base) return cookieMemo;
    if (!force) {
      try {
        const saved = await hg.storage.get("cookie");
        if (saved && saved.cookie && saved.base === base &&
            Date.now() - (saved.at || 0) < 12 * 3600000) {
          cookieMemo = saved.cookie; cookieBase = base;
          return cookieMemo;
        }
      } catch (e) {}
    }
    const r = await rawFetch(base + "/api/account/bootstrap", ctx, {
      method: "POST", json: true, body: "{}", referer, origin: base,
      cookie: cookieMemo, accept: "application/json",
    });
    cookieMemo = mergeCookie(cookieMemo, cookieFromHeaders(r.headers));
    cookieBase = base;
    if (cookieMemo) {
      try {
        await hg.storage.set("cookie", { cookie: cookieMemo, base, at: Date.now() });
      } catch (e) {}
    }
    return cookieMemo;
  }
  async function resolvePlayback(params, ctx) {
    const parsed = parseMediaId(params && params.mediaId);
    if (!parsed) throw new hg.PluginError("INVALID_ARGUMENT", "柚子短剧片源标识无效");
    if (parsed.type === "face") {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一个");
    }
    const { type, slug } = parsed;
    const epM = /^ep-(\d+)-(\d+)$/.exec(String((params && params.episodeId) || ""));
    const season = epM ? epM[1] : type === "dramas" ? "1" : "0";
    const ep = epM ? epM[2] : "1";
    const path = type === "dramas"
      ? "/dramas/" + slug + "/season-" + season + "/episode-" + ep + "/"
      : "/ai-adult/" + slug + "/";
    const vidKey = "vid:" + type + ":" + slug + ":" + season + ":" + ep;
    let vid = "";
    try { vid = String((await hg.storage.get(vidKey)) || ""); } catch (e) {}
    let base = await storedBase();
    if (!vid || !base) {
      const r = await fetchPage(path, ctx);
      base = r.base;
      vid = (/data-video="([A-Za-z0-9-]{8,64})"/.exec(r.html) || [])[1] || "";
      if (!vid) throw new hg.PluginError("CONTENT_LOCKED", "这一集没有返回播放标识");
      try { await hg.storage.set(vidKey, vid, { ttlSec: 7 * 24 * 3600 }); } catch (e) {}
    }
    const pageUrl = base + path;
    let cookie = await ensureCookie(base, pageUrl, ctx, false);
    let grant = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await rawFetch(base + "/api/playback/" + vid + "?mode=native&startup=1", ctx, {
        method: "POST", json: true, body: "{}", referer: pageUrl, origin: base,
        cookie, accept: "application/json",
      });
      cookie = mergeCookie(cookie, cookieFromHeaders(r.headers));
      if (r.status === 200) {
        try { grant = JSON.parse(r.body); } catch (e) {}
        if (grant && grant.url) break;
      }
      cookieMemo = "";
      try { await hg.storage.set("cookie", { cookie: "", base, at: 0 }); } catch (e) {}
      cookie = await ensureCookie(base, pageUrl, ctx, true);
    }
    if (!grant || !grant.url) {
      throw new hg.PluginError("NETWORK", "柚子短剧播放授权失败，请稍后重试");
    }
    const url = grant.url.indexOf("http") === 0 ? grant.url : base + grant.url;
    let expiresAt;
    if (grant.expires_at) expiresAt = Number(grant.expires_at) * 1000;
    else if (grant.nativeDeliveryExpiresAt) expiresAt = Number(grant.nativeDeliveryExpiresAt);
    return {
      streams: [{
        url, kind: "media", format: "hls", label: "正片",
        headers: { "User-Agent": UA, Referer: pageUrl, Cookie: cookie },
      }],
      expiresAt: expiresAt && isFinite(expiresAt) ? expiresAt : undefined,
    };
  }

  return {
    home: {
      async getSections(params, ctx) {
        const latest = await catalogList("dramas", 1, ctx);
        const sections = [{ id: "dramas", title: "AI短剧·最新", layout: "row",
          imageAspect: "portrait", items: latest.items.slice(0, 20), more: true }];
        try {
          const sec = await catalogList("adult", 1, ctx);
          if (sec.items.length) sections.push({ id: "adult", title: "AI成人视频", layout: "row",
            imageAspect: "portrait", items: sec.items.slice(0, 20), more: true });
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        return catalogList(String(params.sectionId || "dramas"), pageOf(params.cursor), ctx);
      },
    },
    catalog: {
      async getCategories(params, ctx) {
        const cats = await allCats(ctx);
        return cats.map((c) => ({ id: c[0], label: c[1] }));
      },
      async list(params, ctx) {
        return catalogList(String(params.categoryId || "dramas"), pageOf(params.cursor), ctx);
      },
    },
    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw || TITLE_BLOCK.test(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        const path = "/search/?q=" + encodeURIComponent(kw) + (page > 1 ? "&page=" + page : "");
        return listPath(path, page, ctx);
      },
    },
    media: {
      async getDetail(params, ctx) {
        return fetchDetail(String((params && params.id) || ""), ctx);
      },
      resolvePlayback,
      async matchUrl(params) {
        const m = /\/(dramas|ai-adult)\/([a-z0-9][a-z0-9-]*)\//.exec(
          String((params && params.url) || ""));
        if (!m || ["category", "page", "real", "anime", "remix"].indexOf(m[2]) >= 0) return null;
        const type = m[1] === "dramas" ? "dramas" : "adult";
        return { mediaId: type + ":" + m[2], episodeId: type === "dramas" ? "ep-1-1" : "ep-0-1" };
      },
    },
    endpoints: {
      async list(params, ctx) {
        let origins = [];
        const base = await storedBase();
        if (base) origins.push(base);
        for (const line of await learnedLines()) {
          if (origins.indexOf(line) < 0) origins.push(line);
        }
        for (const line of SEED_LINES) if (origins.indexOf(line) < 0) origins.push(line);
        if (params && params.refresh) {
          const found = await harvestPublish(ctx);
          origins = found.concat(origins.filter((o) => found.indexOf(o) < 0));
        }
        return origins.map((url) => ({
          id: url.replace(/^https?:\/\//, ""), label: url.replace(/^https?:\/\//, ""), url,
        }));
      },
    },
  };
}
