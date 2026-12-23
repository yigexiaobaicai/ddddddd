// 国产黑料 — HGhub 插件（HPP protocol 1，单文件 ES 模块）
// 由小果国产黑料 v1.1.0 转写：MacCMS 网页版，/heiliao/ 为真首页
// （根路径是伪装页不能拿来验线路），/vodshow/{id}--------{p}---/、
// /vodtype/{id}-{p}/、/vodsearch/{kw}----------{p}---/、
// /voddetail/{id}、/vodplay/{id}-{sid}-{nid} 取 player_aaaa 直链。
// 线路以源插件候选为准（2026-12-23 实测前两条子域名活、裸域断连、
// wxbaoo 线 404，死线排后自动跳过）；成功线路与页面里发现的
// guochanheiliao/heiliao 系新域名 hg.storage 落盘记住，自动换线。
// 分类最新+120（源 136 分类排除强奸乱伦/萝莉少女/探花/偷拍偷窥/
// 童颜/JKUN/重口等 16 个敏感分类，在线分类抓取合并补缺并同样
// 过滤；被排除分类第一页 id 黑名单+敏感标题词列表/搜索过滤、
// 详情按类型名/标题拒绝）。封面明文 jpg 直链 ImageRef 带 UA/
// Referer，不加密。列表/详情带 publishedAt（更新日期）。

const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) " +
  "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";

export const meta = {
  id: "guochanheiliao",
  name: "国产黑料",
  version: "1.0.0",
  protocol: 1,
  description: "国产黑料 · 最新+120 分类 · 搜索 · 自动探测最新地址 · 分类在线补缺",
  kind: "source",
  mature: true,
  allowInsecureHttp: true,
  linkDomains: [
    "vj3v0-49267-7bejnw.guochanheiliao131a-5.com",
    "heiliao999.guochanheiliao131a-8.com",
    "heiliao.guochanheiliao131a.com",
    "guochanheiliao131a-5.com",
    "guochanheiliao131a.com",
    "xn--0pv66iisfq28b.wxbaooovvv8s501.cc",
  ],
  defaultHeaders: {
    "User-Agent": UA,
    Referer: "https://vj3v0-49267-7bejnw.guochanheiliao131a-5.com/",
  },
  timeouts: { read: 25, playback: 30 },
};

const PLUGIN_NAME = "国产黑料";
const CANDIDATE_LINES = [
  "https://vj3v0-49267-7bejnw.guochanheiliao131a-5.com",
  "https://heiliao999.guochanheiliao131a-8.com",
  "https://heiliao.guochanheiliao131a.com",
  "https://guochanheiliao131a-5.com",
  "https://guochanheiliao131a.com",
  "https://xn--0pv66iisfq28b.wxbaooovvv8s501.cc",
];

// 源分类表（已剔除敏感分类）；latest 映射国产视频 show-24
const STATIC_CATEGORIES = [
  ["type-168", "AI短剧"],
  ["type-20", "奥斯卡"],
  ["show-24", "国产视频"],
  ["show-25", "中文字幕(25)"],
  ["show-26", "国产传媒(26)"],
  ["show-27", "日本有码(27)"],
  ["show-28", "日本无码(28)"],
  ["show-29", "欧美无码"],
  ["show-31", "制服诱惑"],
  ["show-32", "国产主播"],
  ["show-33", "激情动漫(33)"],
  ["show-34", "明星换脸"],
  ["show-35", "抖阴视频"],
  ["show-36", "女优明星(36)"],
  ["show-40", "网曝黑料"],
  ["show-41", "伦理三级"],
  ["show-42", "AV解说(42)"],
  ["show-43", "SM调教(43)"],
  ["show-46", "极品媚黑"],
  ["show-47", "女同性恋(47)"],
  ["show-48", "网红头条"],
  ["show-51", "韩国主播"],
  ["show-50", "人妖系列"],
  ["show-52", "VR视角(52)"],
  ["type-110", "黄瓜"],
  ["show-111", "国产精品(111)"],
  ["show-112", "绿帽淫妻"],
  ["show-114", "美女主播(114)"],
  ["show-115", "明星淫梦"],
  ["show-116", "TS人妖"],
  ["show-117", "麻豆传媒(117)"],
  ["show-118", "兔子先生"],
  ["show-119", "天美传媒"],
  ["show-120", "SA国际传媒"],
  ["show-121", "性世界"],
  ["show-122", "扣扣传媒"],
  ["show-123", "精东影业"],
  ["show-124", "蜜桃传媒"],
  ["show-125", "网曝门事件"],
  ["show-139", "杏吧传媒"],
  ["show-126", "果冻传媒"],
  ["show-127", "星空无限"],
  ["show-128", "葫芦影业"],
  ["show-129", "起点传媒"],
  ["show-130", "SWAG(130)"],
  ["show-131", "其他传媒"],
  ["show-132", "中文字幕(132)"],
  ["show-133", "欧美专区"],
  ["show-134", "日本有码(134)"],
  ["show-135", "日本无码(135)"],
  ["show-136", "精品素人"],
  ["show-137", "精品动漫"],
  ["show-138", "AV解说(138)"],
  ["show-66", "国产传媒(66)"],
  ["show-53", "中文字幕(53)"],
  ["show-54", "日本有码(54)"],
  ["show-55", "日本无码(55)"],
  ["show-56", "AV解说(56)"],
  ["show-57", "cosplay"],
  ["show-58", "黑丝诱惑"],
  ["show-59", "SWAG(59)"],
  ["show-61", "激情动漫(61)"],
  ["show-62", "网红主播"],
  ["show-64", "三级伦理(64)"],
  ["show-65", "VR视角(65)"],
  ["show-67", "素人搭讪"],
  ["show-68", "门事件"],
  ["type-22", "奶香香"],
  ["show-72", "国产自拍(72)"],
  ["show-73", "主播诱惑"],
  ["show-76", "网曝吃瓜"],
  ["show-77", "抖阴短片"],
  ["show-78", "传媒剧情"],
  ["show-80", "日韩无码"],
  ["show-81", "中文字幕(81)"],
  ["show-82", "AV解说(82)"],
  ["show-83", "换脸明星"],
  ["show-85", "女优明星(85)"],
  ["show-86", "欧美激情"],
  ["show-92", "VR视角(92)"],
  ["show-89", "剧情动漫"],
  ["show-90", "SM调教(90)"],
  ["show-91", "女同性恋(91)"],
  ["type-23", "siwa"],
  ["show-93", "亚洲无码"],
  ["show-94", "亚洲有码"],
  ["show-95", "欧美情色(95)"],
  ["show-96", "中文字幕(96)"],
  ["show-97", "动漫卡通"],
  ["show-98", "美女主播(98)"],
  ["show-99", "人妻熟女"],
  ["show-101", "日韩伦理"],
  ["show-102", "国产自拍(102)"],
  ["show-103", "精选口爆"],
  ["show-104", "同性同志"],
  ["show-107", "91大神"],
  ["show-108", "AV解说(108)"],
  ["type-140", "玉兔"],
  ["show-141", "精品推荐"],
  ["show-142", "国产精品(142)"],
  ["show-143", "主播秀色"],
  ["show-144", "日本有码(144)"],
  ["show-145", "日本无码(145)"],
  ["show-146", "中文字幕(146)"],
  ["show-148", "性感人妻"],
  ["show-150", "欧美情色(150)"],
  ["show-151", "三级伦理(151)"],
  ["show-152", "卡通动漫"],
  ["show-153", "丝袜OL"],
  ["show-155", "日本片商"],
  ["show-156", "网曝系列(156)"],
  ["show-157", "剧情介绍"],
  ["show-158", "网曝系列(158)"],
  ["show-159", "麻豆传媒(159)"],
  ["show-163", "国产丝袜"],
  ["show-164", "国产SM"],
  ["show-165", "国产人妻"],
  ["show-167", "同性恋"],
  ["show-169", "AI短剧"],
  ["topic", "top300"]
];
const EXCLUDED_IDS = {
  "show-30": 1, "show-45": 1, "show-60": 1, "show-63": 1, "show-74": 1,
  "show-75": 1, "show-84": 1, "show-87": 1, "show-105": 1, "show-113": 1,
  "show-147": 1, "show-149": 1, "show-154": 1, "show-162": 1,
  "show-166": 1, "type-21": 1,
};
const EXCLUDED_LABELS = /强奸|乱伦|萝莉|探花|偷拍|偷窥|童颜|重口|重口味|jkun/i;
const SENSITIVE_TITLE = /学生|校园|校服|萝莉|少女|未成年|幼女|初中|高中生|00后|童颜|探花|偷拍|偷窥|乱伦|迷奸|迷姦|迷晕|强奸|轮奸|jk/i;

export default function (hg) {
  // ---------- 线路与请求 ----------

  function validLine(u) {
    return typeof u === "string" && /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(u);
  }

  async function readLines() {
    let lines = CANDIDATE_LINES.slice();
    try {
      const saved = await hg.storage.get("lines");
      if (Array.isArray(saved)) {
        const clean = saved.filter(validLine);
        if (clean.length) {
          lines = clean.concat(CANDIDATE_LINES.filter((l) => clean.indexOf(l) < 0));
        }
      }
    } catch (e) { /* 存储不可用时用内置线路 */ }
    const current = hg.endpoint && hg.endpoint.current;
    if (current && validLine(current.url) && lines.indexOf(current.url) >= 0) {
      lines = [current.url].concat(lines.filter((l) => l !== current.url));
    }
    return lines;
  }

  async function writeLines(lines) {
    try {
      await hg.storage.set("lines", lines.filter(validLine).slice(0, 8));
    } catch (e) { /* 忽略 */ }
  }

  function remainingMs(ctx, startedAt, budgetMs) {
    const deadline =
      ctx && typeof ctx.deadline === "number" ? ctx.deadline : startedAt + budgetMs;
    return deadline - Date.now();
  }

  async function fetchText(url, ctx, timeoutMs, referer) {
    return hg.http.fetch({
      url,
      method: "GET",
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9",
        Referer: referer || url,
      },
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(9000, timeoutMs || 8000)),
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
  }

  function isValidSiteHtml(html) {
    const h = String(html || "");
    if (h.length < 2000) return false;
    if (/百度新闻|海量资讯服务平台/.test(h) && h.indexOf(PLUGIN_NAME) < 0) return false;
    return h.indexOf(PLUGIN_NAME) > -1 &&
      (/stui-vodlist/.test(h) || /voddetail\//.test(h) || /player_aaaa/.test(h));
  }

  function discoverHosts(html) {
    const out = [];
    const re = /https?:\/\/([A-Za-z0-9._-]*guochanheiliao[A-Za-z0-9._-]*|[A-Za-z0-9._-]*heiliao[A-Za-z0-9._-]*\.(?:com|cc|net|one))/gi;
    let m;
    while ((m = re.exec(String(html || ""))) !== null) {
      const host = m[1].toLowerCase().replace(/\.$/, "");
      if (!host || /img|cdn|static/.test(host)) continue;
      const line = "https://" + host;
      if (out.indexOf(line) < 0) out.push(line);
      if (out.length >= 6) break;
    }
    return out;
  }

  // 逐线路请求 path；validate(body) 不过视为线路失效（伪装页/死线）。
  // 成功线路（含重定向学到的新域名、页面发现的新域名）落盘排最前。
  async function request(path, validate, ctx, budgetMs) {
    const startedAt = Date.now();
    const budget = budgetMs || 22000;
    const lines = await readLines();
    let lastError = null;
    let saw404 = false;
    for (const line of lines.slice(0, 6)) {
      const remain = remainingMs(ctx, startedAt, budget);
      if (remain < 2500) break;
      try {
        const res = await fetchText(
          line + path, ctx, Math.min(7000, remain - 1000), line + "/heiliao/"
        );
        if (res.status === 404 && /^\/(voddetail|vodplay)\//.test(path)) {
          saw404 = true;
          continue;
        }
        if (!res.ok) {
          lastError = new hg.PluginError(
            "UPSTREAM_ERROR", PLUGIN_NAME + "线路返回 HTTP " + res.status
          );
          continue;
        }
        const body = String(res.data || "");
        if (!isValidSiteHtml(body) || (validate && !validate(body))) {
          lastError = new hg.PluginError("UPSTREAM_CHANGED", PLUGIN_NAME + "线路内容异常");
          continue;
        }
        let learned = line;
        const originM = /^(https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+)(\/|$)/.exec(
          String(res.url || "")
        );
        if (originM && validLine(originM[1]) &&
            /guochanheiliao|heiliao/.test(originM[1])) {
          learned = originM[1];
        }
        const discovered = discoverHosts(body).filter((l) => l !== learned);
        await writeLines(
          [learned].concat(discovered, lines.filter(
            (l) => l !== learned && discovered.indexOf(l) < 0
          ))
        );
        return { line: learned, body };
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        lastError = e;
      }
    }
    if (saw404 && !lastError) {
      throw new hg.PluginError("NOT_FOUND", PLUGIN_NAME + "没有这个视频");
    }
    throw lastError && lastError.code
      ? lastError
      : new hg.PluginError("NETWORK", PLUGIN_NAME + "线路不可用，请稍后重试");
  }

  // ---------- 文本与封面 ----------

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

  function attrOf(tag, name) {
    const m = new RegExp(name + "\\s*=\\s*[\"']([^\"']*)[\"']", "i").exec(tag || "");
    return m ? clean(m[1]) : "";
  }

  // 标题常带 "_SEO垃圾词" 后缀，截掉
  function cleanTitle(raw) {
    let t = clean(raw);
    const cut = t.indexOf("_");
    if (cut >= 4) t = t.slice(0, cut);
    return t.replace(/_+$/, "").trim();
  }

  function parseTime(v) {
    if (!v) return undefined;
    const t = Date.parse(String(v).replace(/\//g, "-") + "T00:00:00+08:00");
    return isFinite(t) && t > 0 ? t : undefined;
  }

  function fixUrl(raw, base) {
    let u = String(raw == null ? "" : raw).replace(/&amp;/g, "&").trim();
    if (!u) return "";
    if (u.indexOf("//") === 0) u = "https:" + u;
    else if (u.charAt(0) === "/") u = (base || CANDIDATE_LINES[0]) + u;
    if (!/^https?:\/\//i.test(u)) return "";
    if (u.indexOf("http://") === 0) u = "https://" + u.slice(7);
    return u;
  }

  // 封面明文 jpg 直链，带浏览器 UA/Referer 防盗链
  function coverRef(value, line) {
    const url = fixUrl(value, line);
    if (!url) return undefined;
    return {
      url,
      headers: { "User-Agent": UA, Referer: (line || CANDIDATE_LINES[0]) + "/" },
    };
  }

  // ---------- 被排除分类黑名单 + 卡片缓存（落盘） ----------

  let denyMem = null;
  let denyFailTs = 0;
  async function denylist(ctx) {
    if (denyMem && Date.now() - denyMem.ts < 2 * 3600 * 1000) return denyMem.ids;
    try {
      const saved = await hg.storage.get("deny");
      if (saved && Array.isArray(saved.ids) && saved.ts &&
          Date.now() - saved.ts < 2 * 3600 * 1000) {
        denyMem = { ids: new Set(saved.ids.map(String)), ts: saved.ts };
        return denyMem.ids;
      }
    } catch (e) { /* 继续现建 */ }
    if (Date.now() - denyFailTs < 5 * 60 * 1000) {
      return denyMem ? denyMem.ids : new Set();
    }
    const lines = await readLines();
    const line = lines[0];
    const ids = new Set();
    const excluded = Object.keys(EXCLUDED_IDS);
    // 分批并行建名单（每批 4 条），只用当前成功线路，不逐线重试
    for (let i = 0; i < excluded.length; i += 4) {
      const batch = excluded.slice(i, i + 4);
      await Promise.all(batch.map(async (catId) => {
        try {
          const res = await fetchText(
            line + categoryPath(catId, 1), ctx, 5000, line + "/heiliao/"
          );
          if (!res.ok) return;
          const re = /voddetail\/(\d+)/g;
          let m;
          const body = String(res.data || "");
          while ((m = re.exec(body)) !== null) ids.add(m[1]);
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
        }
      }));
    }
    if (ids.size) {
      denyMem = { ids, ts: Date.now() };
      try {
        await hg.storage.set(
          "deny", { ids: Array.from(ids), ts: denyMem.ts }, { ttlSec: 2 * 3600 }
        );
      } catch (e) { /* 忽略 */ }
      return ids;
    }
    denyFailTs = Date.now();
    return denyMem ? denyMem.ids : ids;
  }

  let cardsMem = null;
  async function loadCards() {
    if (cardsMem) return cardsMem;
    cardsMem = {};
    try {
      const saved = await hg.storage.get("cards");
      if (saved && typeof saved === "object") cardsMem = saved;
    } catch (e) { /* 忽略 */ }
    return cardsMem;
  }
  async function saveCards(items) {
    const cards = await loadCards();
    let changed = false;
    for (const it of items) {
      if (!it.coverRaw) continue;
      cards[it.vid] = { title: it.title, cover: it.coverRaw, date: it.date || "" };
      changed = true;
    }
    if (!changed) return;
    const keys = Object.keys(cards);
    while (keys.length > 120) delete cards[keys.shift()];
    try { await hg.storage.set("cards", cards); } catch (e) { /* 忽略 */ }
  }

  // ---------- 分类（静态表 + 在线抓取合并补缺） ----------

  function categoryPath(catId, page) {
    const p = Math.max(1, page || 1);
    if (!catId || catId === "latest") {
      return p > 1 ? "/vodshow/24--------" + p + "---/" : "/vodshow/24-----------/";
    }
    if (catId === "topic") return "/topic/";
    let m = /^show-(\d+)$/.exec(catId);
    if (m) {
      return p > 1
        ? "/vodshow/" + m[1] + "--------" + p + "---/"
        : "/vodshow/" + m[1] + "-----------/";
    }
    m = /^type-(\d+)$/.exec(catId);
    if (m) return p > 1 ? "/vodtype/" + m[1] + "-" + p + "/" : "/vodtype/" + m[1] + "/";
    return null;
  }

  function parseCategoriesFromHtml(html) {
    const out = [];
    const seen = {};
    const re = /<a\b[^>]*href=["']\/(vodshow|vodtype)\/(\d+)[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = re.exec(String(html || ""))) !== null) {
      const name = clean(m[3]);
      if (!name || /^(全部|时间|人气|评分|更多)$/.test(name)) continue;
      const id = (m[1] === "vodshow" ? "show-" : "type-") + m[2];
      if (seen[id]) continue;
      seen[id] = 1;
      out.push([id, name]);
    }
    return out;
  }

  function mergeCategories(live) {
    const byId = {};
    const order = [];
    for (const [id, label] of STATIC_CATEGORIES) {
      byId[id] = label;
      order.push(id);
    }
    for (const [id, label] of live || []) {
      if (EXCLUDED_IDS[id] || EXCLUDED_LABELS.test(label)) continue;
      if (byId[id] !== undefined) byId[id] = label;
      else { byId[id] = label; order.push(id); }
    }
    const labelCount = {};
    return [{ id: "latest", label: "最新" }].concat(
      order
        .filter((id) => !EXCLUDED_IDS[id] && !EXCLUDED_LABELS.test(byId[id]))
        .map((id) => {
          let label = byId[id].replace(/\(\d+\)$/, "");
          labelCount[label] = (labelCount[label] || 0) + 1;
          if (labelCount[label] > 1) label = label + "(" + id.replace(/^(show|type)-/, "") + ")";
          return { id, label };
        })
    );
  }

  let catsMem = null;
  async function getCategories(ctx) {
    if (catsMem && Date.now() - catsMem.ts < 12 * 3600 * 1000) return catsMem.list;
    try {
      const saved = await hg.storage.get("cats");
      if (saved && Array.isArray(saved.list) && saved.ts &&
          Date.now() - saved.ts < 12 * 3600 * 1000 && saved.list.length >= 20) {
        catsMem = { list: saved.list, ts: saved.ts };
        return catsMem.list;
      }
    } catch (e) { /* 继续在线抓 */ }
    let live = [];
    try {
      const got = await request("/heiliao/", null, ctx, 12000);
      live = parseCategoriesFromHtml(got.body);
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
    }
    const list = mergeCategories(live);
    catsMem = { list, ts: Date.now() };
    if (live.length >= 20) {
      try {
        await hg.storage.set("cats", catsMem, { ttlSec: 12 * 3600 });
      } catch (e) { /* 忽略 */ }
    }
    return list;
  }

  // ---------- 列表解析 ----------

  function parseCards(html, deny) {
    const items = [];
    const seen = {};
    const blocks = String(html || "").split(/stui-vodlist__box/);
    for (let i = 1; i < blocks.length; i++) {
      const block = blocks[i].slice(0, 3000);
      const link = /<a\b[^>]*href=["'][^"']*voddetail\/(\d+)[^"']*["'][^>]*>/i.exec(block);
      if (!link) continue;
      const vid = link[1];
      if (seen[vid] || (deny && deny.has(vid))) continue;
      let title = cleanTitle(attrOf(link[0], "title"));
      if (!title) {
        const t = /<h4\b[^>]*>[\s\S]*?<a\b[^>]*>([\s\S]*?)<\/a>/i.exec(block);
        title = t ? cleanTitle(t[1]) : "";
      }
      if (!title || SENSITIVE_TITLE.test(title)) continue;
      seen[vid] = 1;
      const coverRaw = attrOf(link[0], "data-original") || attrOf(link[0], "data-src");
      const picText = /class=["'][^"']*pic-text[^"']*["'][^>]*>([\s\S]*?)<\/span>/i.exec(block);
      const pic = picText ? clean(picText[1]) : "";
      const dateM = /(\d{4})[/-](\d{1,2})[/-](\d{1,2})/.exec(pic);
      items.push({
        vid,
        title,
        coverRaw,
        date: dateM ? dateM[1] + "-" + dateM[2] + "-" + dateM[3] : "",
        remark: pic.replace(/[-–]\s*\d{4}[/-]\d{1,2}[/-]\d{1,2}/, "").trim(),
      });
      if (items.length >= 100) break;
    }
    return items;
  }

  function toItem(it, line, categoryLabel) {
    const cover = coverRef(it.coverRaw, line);
    const publishedAt = parseTime(it.date);
    const item = {
      id: it.vid,
      title: it.title.slice(0, 200),
      type: "movie",
      cover,
      backdrop: cover,
      badge: it.remark ? it.remark.slice(0, 8) : undefined,
      episodeCount: 1,
      entryEpisodeId: "ep-1-1",
      publishedAt,
      updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
    };
    if (categoryLabel) item.tags = [categoryLabel];
    return item;
  }

  const listCache = new Map();
  async function listPage(path, page, categoryLabel, ctx, allowEmpty) {
    const hit = listCache.get(path);
    if (hit && Date.now() - hit.t < 180000) return hit.v;
    const deny = await denylist(ctx);
    const got = await request(
      path,
      (h) => h.indexOf("stui-vodlist") > -1 ||
        (allowEmpty && /没有找到|暂无|搜索结果/.test(h)),
      ctx
    );
    let raw = parseCards(got.body, deny);
    if (path === "/topic/") raw = raw.slice(0, 60);
    await saveCards(raw);
    const items = raw.map((it) => toItem(it, got.line, categoryLabel));
    const hasMore = path !== "/topic/" && items.length > 0 &&
      (/下一页/.test(got.body) || items.length >= 12);
    const v = { items, hasMore };
    listCache.set(path, { t: Date.now(), v });
    return v;
  }

  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }

  async function catalogList(catId, page, ctx) {
    const cats = await getCategories(ctx);
    const cat = cats.filter((c) => c.id === catId)[0];
    if (!cat || !categoryPath(catId, page)) {
      throw new hg.PluginError("INVALID_ARGUMENT", PLUGIN_NAME + "没有分类 " + catId);
    }
    const got = await listPage(categoryPath(catId, page), page, cat.label, ctx, false);
    return { items: got.items, next: got.hasMore ? String(page + 1) : null };
  }

  // ---------- 详情解析 ----------

  function parseEpisodes(html, vid) {
    const eps = [];
    const seen = {};
    const re = /<a\b[^>]*href=["'][^"']*vodplay\/(\d+)-(\d+)-(\d+)[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = re.exec(String(html || ""))) !== null) {
      if (m[1] !== String(vid)) continue;
      const label = clean(m[4]);
      // 只认集数链接（第N集/正片），跳过封面图/立即播放等同址链接
      if (!/^(第.+集|正片|HD|高清|标清|超清)$/i.test(label)) continue;
      const key = m[2] + "-" + m[3];
      if (seen[key]) continue;
      seen[key] = 1;
      eps.push({ sid: m[2], nid: m[3], label });
    }
    if (!eps.length) eps.push({ sid: "1", nid: "1", label: "正片" });
    eps.sort((a, b) =>
      (parseInt(a.sid, 10) - parseInt(b.sid, 10)) ||
      (parseInt(a.nid, 10) - parseInt(b.nid, 10)));
    return eps;
  }

  function parseDetail(html, vid) {
    const h1 = /<h1\b[^>]*class=["'][^"']*title[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i.exec(html) ||
      /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
    const title = cleanTitle(h1 ? h1[1] : "");
    let coverRaw = "";
    const thumb = /stui-content__thumb[\s\S]{0,600}?<img\b[^>]*>/i.exec(html);
    if (thumb) coverRaw = attrOf(thumb[0], "data-original") || attrOf(thumb[0], "src");
    const typeM = /类型：\s*([^/<]+)/.exec(html);
    const yearM = /年份：\s*(\d{4})/.exec(html);
    const updM = /更新：\s*(\d{4}-\d{1,2}-\d{1,2})/.exec(html);
    const descM = /class=["'][^"']*detail-sketch[^"']*["'][^>]*>([\s\S]*?)<\/span>/i.exec(html);
    return {
      title,
      coverRaw,
      typeLabel: typeM ? clean(typeM[1]) : "",
      year: yearM ? parseInt(yearM[1], 10) : undefined,
      date: updM ? updM[1] : "",
      desc: descM ? cleanTitle(descM[1]) : "",
      episodes: parseEpisodes(html, vid),
    };
  }

  const detailCache = new Map();
  async function fetchDetail(vid, ctx, fresh) {
    const hit = detailCache.get(vid);
    if (!fresh && hit && Date.now() - hit.t < 120000) return hit.v;
    const deny = await denylist(ctx);
    if (deny.has(vid)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一个");
    }
    const got = await request(
      "/voddetail/" + vid,
      (h) => h.indexOf("stui-content") > -1 || h.indexOf("vodplay/") > -1,
      ctx, 24000
    );
    const info = parseDetail(got.body, vid);
    if (!info.title) {
      throw new hg.PluginError("NOT_FOUND", PLUGIN_NAME + "未找到视频 " + vid);
    }
    if (SENSITIVE_TITLE.test(info.title) ||
        (info.typeLabel && EXCLUDED_LABELS.test(info.typeLabel))) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一个");
    }
    const out = { line: got.line, info };
    detailCache.set(vid, { t: Date.now(), v: out });
    return out;
  }

  async function mediaDetail(vid, ctx) {
    const { line, info } = await fetchDetail(vid, ctx, false);
    const cards = await loadCards();
    const saved = cards[vid] || {};
    const title = (info.title || saved.title || vid).slice(0, 200);
    const cover = coverRef(info.coverRaw || saved.cover || "", line);
    const publishedAt = parseTime(info.date || saved.date);
    const dateText = publishedAt
      ? new Date(publishedAt + 8 * 3600 * 1000).toISOString().slice(0, 10)
      : "";
    const sids = [];
    for (const ep of info.episodes) {
      if (sids.indexOf(ep.sid) < 0) sids.push(ep.sid);
    }
    const mainSid = sids[0];
    const mainEps = info.episodes.filter((ep) => ep.sid === mainSid);
    const description =
      ((dateText ? "更新：" + dateText + "\n" : "") +
        (info.desc && info.desc !== title ? info.desc : "")).slice(0, 5000) ||
      undefined;
    return {
      id: vid,
      title,
      type: mainEps.length > 1 ? "series" : "movie",
      cover,
      backdrop: cover,
      description,
      tags: info.typeLabel ? [info.typeLabel] : undefined,
      episodeCount: mainEps.length,
      publishedAt,
      updatedAt: publishedAt,
      year: info.year,
      playlists: [
        {
          id: "main",
          label: sids.length > 1 ? "线路" + mainSid : "正片",
          kind: "main",
          episodes: mainEps.map((ep, i) => ({
            id: "ep-" + ep.sid + "-" + ep.nid,
            index: i + 1,
            label: ep.label,
            title,
            airDate: publishedAt,
            thumbnail: cover,
          })),
        },
      ],
    };
  }

  // ---------- 播放 ----------

  function extractStream(html) {
    const h = String(html || "").replace(/\\\//g, "/");
    const m = /player_(?:aaaa|data)\s*=\s*(\{[\s\S]*?\})\s*<\//.exec(h);
    if (m) {
      try {
        const j = JSON.parse(m[1]);
        let url = String(j.url || "");
        // MacCMS encrypt: 1=unescape, 2=base64+unescape
        if (j.encrypt === 1 || j.encrypt === "1") {
          try { url = decodeURIComponent(url); } catch (e) { /* 用原文 */ }
        } else if (j.encrypt === 2 || j.encrypt === "2") {
          try { url = decodeURIComponent(atobSafe(url)); } catch (e) { /* 用原文 */ }
        }
        url = url.replace(/&amp;/g, "&");
        if (/\.(m3u8|mp4)/i.test(url)) return url;
      } catch (e) { /* 走正则兜底 */ }
    }
    const direct = /https?:\/\/[^\s"'<>]+\.(?:m3u8|mp4)(?:\?[^\s"'<>]*)?/i.exec(h);
    return direct ? direct[0].replace(/&amp;/g, "&") : "";
  }

  const B64CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function atobSafe(str) {
    const cleanStr = String(str).replace(/[^A-Za-z0-9+/=]/g, "");
    let out = "";
    for (let i = 0; i < cleanStr.length; i += 4) {
      const a = B64CHARS.indexOf(cleanStr[i]);
      const b = B64CHARS.indexOf(cleanStr[i + 1]);
      const c = cleanStr[i + 2] === "=" ? -1 : B64CHARS.indexOf(cleanStr[i + 2]);
      const d = cleanStr[i + 3] === "=" ? -1 : B64CHARS.indexOf(cleanStr[i + 3]);
      if (a < 0 || b < 0) break;
      out += String.fromCharCode((a << 2) | (b >> 4));
      if (c >= 0) out += String.fromCharCode(((b & 15) << 4) | (c >> 2));
      if (d >= 0) out += String.fromCharCode(((c & 3) << 6) | d);
    }
    return out;
  }

  function authKeyExpiresAt(url) {
    const m = /auth_key=(\d{10})/.exec(url);
    if (!m) return undefined;
    const t = parseInt(m[1], 10) * 1000;
    return t > Date.now() && t < Date.now() + 7 * 24 * 3600 * 1000 ? t : undefined;
  }

  async function resolvePlayback(params, ctx) {
    const vid = String((params && params.mediaId) || "").trim();
    if (!/^\d+$/.test(vid)) {
      throw new hg.PluginError("INVALID_ARGUMENT", PLUGIN_NAME + "影片 ID 无效");
    }
    const fresh = params && params.reason === "refresh";
    const { info } = await fetchDetail(vid, ctx, fresh);
    const sids = [];
    for (const ep of info.episodes) {
      if (sids.indexOf(ep.sid) < 0) sids.push(ep.sid);
    }
    let sid = sids[0];
    let nid = "1";
    const epM = /^ep-(\d+)-(\d+)$/.exec(String((params && params.episodeId) || ""));
    if (epM) { sid = epM[1]; nid = epM[2]; }
    const serverM = /^src-(\d+)$/.exec(String((params && params.serverId) || ""));
    if (serverM && sids.indexOf(serverM[1]) >= 0) sid = serverM[1];
    const servers = sids.length > 1
      ? sids.map((s) => ({ id: "src-" + s, label: "线路" + s }))
      : undefined;

    const got = await request(
      "/vodplay/" + vid + "-" + sid + "-" + nid,
      (h) => h.indexOf("player_") > -1 || /\.(m3u8|mp4)/i.test(h),
      ctx, 24000
    );
    const url = fixUrl(extractStream(got.body), got.line);
    if (!url) {
      throw new hg.PluginError(
        "UPSTREAM_ERROR", "该视频直链获取失败（可能已失效），请退出重进详情重试"
      );
    }
    const format = /\.m3u8(?:$|[?#&])/i.test(url) ? "hls" : "progressive";
    return {
      streams: [
        {
          url,
          kind: "media",
          format,
          label: format === "hls" ? "HLS" : "直链",
          serverId: "src-" + sid,
          headers: {
            "User-Agent": UA,
            Referer: got.line + "/vodplay/" + vid + "-" + sid + "-" + nid,
            Origin: got.line,
          },
        },
      ],
      servers,
      expiresAt: authKeyExpiresAt(url),
    };
  }

  // ---------- 能力 ----------

  return {
    home: {
      async getSections(params, ctx) {
        const latest = await catalogList("latest", 1, ctx);
        const sections = [
          {
            id: "latest",
            title: "最新",
            layout: "row",
            imageAspect: "landscape",
            items: latest.items.slice(0, 20),
            more: true,
          },
        ];
        try {
          const hot = await catalogList("show-26", 1, ctx);
          if (hot.items.length) {
            sections.push({
              id: "show-26",
              title: "国产传媒",
              layout: "row",
              imageAspect: "landscape",
              items: hot.items.slice(0, 20),
              more: true,
            });
          }
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
        }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        return catalogList(
          String(params.sectionId || "latest"), pageOf(params.cursor), ctx
        );
      },
    },

    catalog: {
      async getCategories(params, ctx) {
        return getCategories(ctx);
      },
      async list(params, ctx) {
        return catalogList(
          String(params.categoryId || "latest"), pageOf(params.cursor), ctx
        );
      },
    },

    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw || SENSITIVE_TITLE.test(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        const path = "/vodsearch/" + encodeURIComponent(kw) +
          "----------" + page + "---/";
        const got = await listPage(path, page, "搜索", ctx, true);
        return { items: got.items, next: got.hasMore ? String(page + 1) : null };
      },
    },

    media: {
      async getDetail(params, ctx) {
        const vid = String((params && params.id) || "").trim();
        if (!/^\d+$/.test(vid)) {
          throw new hg.PluginError("INVALID_ARGUMENT", PLUGIN_NAME + "影片 ID 无效");
        }
        return mediaDetail(vid, ctx);
      },
      resolvePlayback,
      async matchUrl(params) {
        const m = /\/vod(?:detail|play)\/(\d+)/.exec(
          String((params && params.url) || "")
        );
        return m ? { mediaId: m[1], episodeId: "ep-1-1" } : null;
      },
    },

    endpoints: {
      async list(params, ctx) {
        let lines = await readLines();
        if (params && params.refresh) {
          // 并行探活候选线路（/heiliao/ 真首页验证），活线排前落盘
          const probed = await Promise.all(
            CANDIDATE_LINES.map(async (line) => {
              try {
                const res = await fetchText(line + "/heiliao/", ctx, 5000, line + "/");
                return res.ok && isValidSiteHtml(String(res.data || "")) ? line : null;
              } catch (e) {
                if (e && e.code === "CANCELLED") throw e;
                return null;
              }
            })
          );
          const alive = probed.filter(Boolean);
          if (alive.length) {
            lines = alive.concat(lines.filter((l) => alive.indexOf(l) < 0));
            await writeLines(lines);
          }
        }
        return lines.map((url) => ({
          id: url.replace("https://", ""),
          label: url.replace("https://", ""),
          url,
        }));
      },
    },
  };
}
