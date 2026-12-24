// 每日大赛 — HGhub 插件 v1.0.1（HPP protocol 1，单文件 ES 模块）
// v1.0.1 修复「无法连接代理或目标服务器」：站点线路家族已由
// achwsqdn/nasohdlnc 轮换到 vxrdtsfw/faulslfji，旧线路在真机
// 直连连不上、发布页新家族旧正则又认不出来，自动换线失效。
// 现内置新家族活线路（多家族分散排前）+ mrds66/mrds.com，
// 发布页按「线路一/备用线路」锚文本通用抓取（换家族也能认），
// 存档旧线路自动降到新线路之后；分类页并发加全局 4 并发上限、
// 黑名单合并构建、分类第一页落盘缓存，单线等待缩到 5 秒。
// 由小果每日大赛 v1.0.0（真机确认有图片能播放）转写：Typecho/Mirages 结构，
// /category/{slug}/{p}/、/page/{p}/、/search/{kw}/{p}/、/archives/{id}/。
// 详情 data-config 明文 JSON，video(H264)+video_h265 双编码 m3u8
// （hls.wobiuy.cn，auth_key 时效，播放时现取），双编码用 servers 表达。
// 线路国内优先：ah.achwsqdn.cc（2026-12-23 实测 ah/assist/branch.
// nasohdlnc.cc 均 302 到它）+ nasohdlnc 三线 + www.mrds66.com；
// 全挂去回家的路 ybml.html 与发布页 mrdsc3.com/mrds114.com 抓新线路，
// 成功线路（含重定向学到的新线路）hg.storage 落盘记住。
// 封面 pic.utukdp.cn（同路径 biacea/ksfwni 互通）为整文件 AES-128-CBC
// 加密字节（同族共享密钥，2026-12-23 实测解密为 JPEG）；HGhub 用
// ImageRef transform aes-cbc 声明、宿主原生解密，不预抓、不回 data URI。
// 分类最新+17，排除校园学生/反差泄密/猎奇重口：被排除条目用黑名单
// （排除分类第一页 id，落盘缓存 2 小时）+ 敏感标题词在列表/搜索阶段
// 过滤，详情拒绝兜底。列表/详情带 publishedAt 更新日期。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

// 封面 AES-128-CBC 密钥/IV 的 Base64（原文为 16 字节 ASCII，同族共享）
const COVER_KEY_B64 = "ZjVkOTY1ZGY3NTMzNjI3MA==";
const COVER_IV_B64 = "OTdiNjAzOTRhYmMyZmJlMQ==";
// 已知加密封面图床；其它域名封面不声明 transform，避免把明文图解坏
const COVER_ENC_HOSTS = /(^|\.)(utukdp|biacea|ksfwni)\.cn$/i;

export const meta = {
  id: "mrds",
  name: "每日大赛",
  version: "1.0.1",
  protocol: 1,
  description: "每日大赛 · 最新+17 分类 · 搜索 · 国内线路优先+发布页自动换线 · 封面宿主解密 · H264/H265 双线路",
  kind: "source",
  mature: true,
  linkDomains: [
    "ah.vxrdtsfw.cc",
    "www.mrds66.com",
    "mrds.com",
    "mrdsc3.com",
    "mrds114.com",
  ],
  defaultHeaders: { "User-Agent": UA, Referer: "https://ah.vxrdtsfw.cc/" },
  timeouts: { read: 25, playback: 30 },
  settings: [
    {
      key: "codec",
      type: "select",
      label: "默认播放编码",
      default: "h264",
      options: [
        { value: "h264", label: "H264（默认，兼容好）" },
        { value: "h265", label: "H265（省流量，设备需支持）" },
      ],
    },
  ],
};

const DEFAULT_LINES = [
  "https://ah.vxrdtsfw.cc",
  "https://cabinet.faulslfji.cc",
  "https://always.vxrdtsfw.cc",
  "https://appeal.faulslfji.cc",
  "https://www.mrds66.com",
  "https://mrds.com",
  "https://ah.achwsqdn.cc",
  "https://ah.nasohdlnc.cc",
];
const PUBLISH = ["https://mrdsc3.com", "https://mrds114.com"];
// 发布页/回家的路里认得的线路域名族（新族靠重定向学习，见 request）
const LINE_FAMILIES =
  "vxrdtsfw|faulslfji|achwsqdn|nasohdlnc|qzpzfpesf|egpramzzx|napbtmmqm|zvpxyyql|xpygypdkd";

const CATEGORIES = [
  ["latest", "最新"], ["mrds", "每日大赛"], ["ztds", "主题大赛"],
  ["rstt", "热搜吃瓜"], ["blyp", "必撸大赛"], ["mhds", "网红黑料"],
  ["jdsj", "AV看片"], ["mxwh", "明星大赛"], ["smdh", "动漫之家"],
  ["dypd", "影视国漫"], ["mtds", "cos写真"], ["ysds", "声控ASMR"],
  ["czds", "寸止挑战"], ["hjds", "混剪PMV"], ["tgds", "原创投稿"],
  ["omjp", "欧美精品"], ["qwcs", "全网参赛"], ["aijc", "AI剧场"],
].map(([id, label]) => ({ id, label }));
const EXCLUDED_SLUGS = ["xazd", "fctg", "lqdp"]; // 校园学生/反差泄密/猎奇重口
const TITLE_BLOCK =
  /偷拍|探花|学生|校园|萝莉|乱伦|迷奸|强奸|下药|破处|未成年|私拍|泄密|处女|少女|幼女|初中|高中|小学|母子|父女|兄妹|姐弟|师生|猎奇|重口/;

export default function (hg) {
  // ---------- 线路与请求 ----------

  function validLine(u) {
    return typeof u === "string" && /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(u);
  }

  async function readLines() {
    let lines = DEFAULT_LINES.slice();
    try {
      const saved = await hg.storage.get("lines");
      if (Array.isArray(saved)) {
        const clean = saved.filter(validLine);
        // 学到的新线路排前；存档里的旧内置线路不再抢排，
        // 按新版内置顺序走（旧家族已轮换，排前只会白等）
        const novel = clean.filter((l) => DEFAULT_LINES.indexOf(l) < 0);
        lines = novel.concat(DEFAULT_LINES);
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

  // 分类页并发调用全部 18 个分类：全局最多 4 个请求在飞，
  // 其余排队；排队超 12s 快速失败让用户点重试，
  // 好过一窝蜂把连接拖垮报「无法连接代理或目标服务器」。
  let fetchActive = 0;
  const fetchQueue = [];
  function acquireFetchSlot() {
    if (fetchActive < 4) { fetchActive++; return Promise.resolve(); }
    return new Promise((resolve, reject) => {
      const waiter = { resolve, reject, timer: null };
      waiter.timer = setTimeout(() => {
        const i = fetchQueue.indexOf(waiter);
        if (i > -1) fetchQueue.splice(i, 1);
        const e = new Error("加载排队超时，请点重试");
        e.code = "BUSY";
        reject(e);
      }, 12000);
      fetchQueue.push(waiter);
    });
  }
  function releaseFetchSlot() {
    const waiter = fetchQueue.shift();
    if (waiter) {
      clearTimeout(waiter.timer);
      waiter.resolve();
    } else if (fetchActive > 0) {
      fetchActive--;
    }
  }

  async function fetchText(url, ctx, timeoutMs, referer) {
    await acquireFetchSlot();
    try {
      return await fetchTextInner(url, ctx, timeoutMs, referer);
    } finally {
      releaseFetchSlot();
    }
  }

  async function fetchTextInner(url, ctx, timeoutMs, referer) {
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
      timeoutMs: Math.max(2000, Math.min(6000, timeoutMs || 6000)),
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
  }

  function extractLines(body) {
    const found = [];
    const push = (u) => {
      u = String(u || "").replace(/\/+$/, "");
      // 发布页/线路选择页不是线路，别混进线路表
      if (/^https:\/\/(mrdsc3\.com|mrds114\.com|www\.[a-z0-9-]+\.cc)$/.test(u)) return;
      if (validLine(u) && found.indexOf(u) < 0) found.push(u);
    };
    // 发布页线路列表锚文本形如「线路一：army.<新家族>.cc」，
    // 按锚文本通用抓取，家族再轮换也能认
    const anchorRe = /href="(https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.(?:cc|com))\/?"[^>]*>[^<]*线路/g;
    let m;
    while ((m = anchorRe.exec(body)) !== null) push(m[1]);
    const re = new RegExp(
      "https://[a-z0-9-]+\\.(" + LINE_FAMILIES + ")\\.cc|https://mrds[a-z0-9]*\\.(com|cc)",
      "g"
    );
    while ((m = re.exec(body)) !== null) push(m[0]);
    return found;
  }

  // 发布页抓新线路：回家的路 ybml.html（任一已知线路）+ 跳转页
  // mrdsc3.com/mrds114.com；跳转页指向线路选择页时再跟一跳解析。
  async function discoverLines(ctx, timeoutMs) {
    const probes = PUBLISH.map((p) => p + "/");
    for (const h of DEFAULT_LINES.slice(0, 2)) probes.push(h + "/ybml.html");
    const found = [];
    const secondHop = [];
    for (const url of probes) {
      try {
        const res = await fetchText(url, ctx, timeoutMs || 5000, url);
        if (!res.ok) continue;
        const body = String(res.data || "");
        for (const line of extractLines(body)) {
          if (found.indexOf(line) < 0) found.push(line);
        }
        // 跳转页本体只含选择页地址（如 www.<新族>.cc）时记下再跟一跳
        const jump = /https:\/\/www\.[a-z0-9-]+\.cc/.exec(body);
        if (jump && secondHop.indexOf(jump[0]) < 0) secondHop.push(jump[0]);
        if (found.length >= 4) break;
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }
    if (found.length < 2) {
      for (const url of secondHop.slice(0, 2)) {
        try {
          const res = await fetchText(url + "/", ctx, timeoutMs || 5000, url + "/");
          if (!res.ok) continue;
          for (const line of extractLines(String(res.data || ""))) {
            if (found.indexOf(line) < 0) found.push(line);
          }
          if (found.length >= 4) break;
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
        }
      }
    }
    return found.slice(0, 5);
  }

  // 逐线路请求 path；validate(body) 不过视为线路失效。全部失败时
  // 发布页抓新线路重试一轮。成功线路（含 302 学到的新线路）落盘排最前。
  async function request(path, validate, ctx, budgetMs) {
    const startedAt = Date.now();
    const budget = budgetMs || 18000;
    let lines = await readLines();
    let lastError = null;
    let sawRateLimit = false;
    let saw404 = false;
    for (let round = 0; round < 2; round++) {
      for (const line of lines) {
        const remain = remainingMs(ctx, startedAt, budget);
        if (remain < 2000) break;
        try {
          const res = await fetchText(
            line + path, ctx, Math.min(5000, remain - 500), line + "/"
          );
          if (res.status === 404 && path.indexOf("/archives/") === 0) {
            // 单条线路 404 不判死，换其它线路再试；全线 404 才报不存在
            saw404 = true;
            continue;
          }
          if (!res.ok) {
            if (res.status === 403 || res.status === 429) sawRateLimit = true;
            lastError = new hg.PluginError(
              "UPSTREAM_ERROR", "每日大赛线路返回 HTTP " + res.status
            );
            continue;
          }
          const body = String(res.data || "");
          if (body.length <= 1000 || (validate && !validate(body))) {
            lastError = new hg.PluginError("UPSTREAM_CHANGED", "每日大赛线路内容异常");
            continue;
          }
          // 重定向后的最终 origin 若仍是本站页面，即当前活线路，学下来排最前
          let learned = line;
          const finalUrl = String(res.url || "");
          const originM = /^(https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+)(\/|$)/.exec(finalUrl);
          if (originM && validLine(originM[1]) && finalUrl.indexOf(path.split("?")[0]) > -1) {
            learned = originM[1];
          }
          // 成功线路落盘排最前（首线即活线时也写，确保存档存在）
          await writeLines(
            [learned].concat(lines.filter((l) => l !== learned && l !== line))
          );
          return { line: learned, body };
        } catch (e) {
          if (e && (e.code === "NOT_FOUND" || e.code === "CANCELLED")) throw e;
          if (e && e.code === "BUSY") {
            throw new hg.PluginError("NETWORK", "每日大赛加载忙，请点重试");
          }
          lastError = e;
        }
      }
      if (round === 0 && remainingMs(ctx, startedAt, budget) > 6000) {
        try {
          const fresh = await discoverLines(ctx, 5000);
          const novel = fresh.filter((l) => lines.indexOf(l) < 0);
          if (!novel.length) break;
          lines = novel.concat(lines);
          await writeLines(lines);
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          lastError = e;
          break;
        }
      }
    }
    if (saw404 && !lastError) {
      throw new hg.PluginError("NOT_FOUND", "每日大赛没有这篇文章");
    }
    if (sawRateLimit) {
      throw new hg.PluginError("RATE_LIMITED", "每日大赛暂时限流，请稍后再试", {
        retryAfterSec: 60,
      });
    }
    throw lastError && lastError.code
      ? lastError
      : new hg.PluginError("NETWORK", "每日大赛线路不可用，请稍后重试");
  }

  // ---------- 文本与封面 ----------

  function clean(s) {
    return String(s == null ? "" : s)
      .replace(/<[^>]+>/g, " ")
      .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ").trim();
  }

  function parseTime(v) {
    if (!v) return undefined;
    const t = Date.parse(String(v));
    return isFinite(t) && t > 0 ? t : undefined;
  }

  function resolveCoverUrl(value, line) {
    const u = String(value == null ? "" : value).trim().replace(/&amp;/g, "&");
    if (!u) return "";
    if (u.indexOf("//") === 0) return "https:" + u;
    if (/^https:\/\//i.test(u)) return u;
    if (/^http:\/\//i.test(u)) return "https://" + u.slice(7);
    if (u.charAt(0) === "/") return (line || DEFAULT_LINES[0]) + u;
    return "";
  }

  // 封面 ImageRef：加密图床声明 aes-cbc transform 由宿主解密，不预抓
  function coverRef(value, line) {
    const url = resolveCoverUrl(value, line);
    if (!url) return undefined;
    const ref = {
      url,
      headers: { "User-Agent": UA, Referer: (line || DEFAULT_LINES[0]) + "/" },
    };
    const hostM = /^https:\/\/([^/]+)/.exec(url);
    if (hostM && COVER_ENC_HOSTS.test(hostM[1])) {
      ref.transform = {
        type: "aes-cbc",
        key: COVER_KEY_B64,
        iv: COVER_IV_B64,
        padding: "pkcs7",
      };
    }
    return ref;
  }

  // ---------- 被排除分类黑名单 + 卡片缓存（落盘） ----------

  let denyMem = null; // { ids:Set, ts }
  let denyFailTs = 0;
  let denyInflight = null;
  async function denylist(ctx) {
    if (denyInflight) return denyInflight;
    denyInflight = denylistBuild(ctx);
    try { return await denyInflight; } finally { denyInflight = null; }
  }
  async function denylistBuild(ctx) {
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
    const ids = new Set();
    const jobs = EXCLUDED_SLUGS.map(async (slug) => {
      try {
        const got = await request(
          "/category/" + slug + "/",
          (h) => h.indexOf("/archives/") > -1,
          ctx, 16000
        );
        const re = /\/archives\/(\d+)\//g;
        let m;
        while ((m = re.exec(got.body)) !== null) ids.add(m[1]);
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        /* 单个分类失败不挡列表，标题词过滤仍在 */
      }
    });
    await Promise.all(jobs);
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

  // 列表卡片元数据落盘：详情页自身封面/日期不全时回填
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

  // ---------- 列表解析 ----------

  function parseList(html, deny) {
    const items = [];
    const seen = {};
    const blocks = String(html || "").split(/<article[^>]*BlogPosting/);
    for (let i = 1; i < blocks.length; i++) {
      const b = blocks[i];
      const idM = /\/archives\/(\d+)\//.exec(b);
      const titleM = /post-card-title[^>]*>([\s\S]*?)<\/h2>/.exec(b);
      if (!idM || !titleM) continue;
      const vid = idM[1];
      const title = clean(titleM[1].replace(/<div class="wrap">[\s\S]*?<\/div>/g, ""));
      if (seen[vid] || !title) continue;
      if ((deny && deny.has(vid)) || TITLE_BLOCK.test(title)) continue;
      seen[vid] = 1;
      const coverM =
        /[a-z]-bg-loader-url="([^"]+)"/.exec(b) ||
        /[a-z]-image-loader-url="([^"]+)"/.exec(b) ||
        /[\w-]+-loader-url="([^"]+)"/.exec(b) ||
        /itemprop="image" content="([^"]+)"/.exec(b);
      const dateM =
        /dateModified" content="([^"]+)"/.exec(b) ||
        /datePublished" content="([^"]+)"/.exec(b);
      items.push({
        vid,
        title,
        coverRaw: coverM ? coverM[1] : "",
        date: dateM ? dateM[1] : "",
      });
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
      episodeCount: 1,
      entryEpisodeId: "seg-0",
      publishedAt,
      updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
    };
    if (categoryLabel) item.tags = [categoryLabel];
    return item;
  }

  const listCache = new Map();
  async function listPage(path, categoryLabel, ctx, allowEmpty) {
    const ck = path;
    const hit = listCache.get(ck);
    if (hit && Date.now() - hit.t < 180000) return hit.v;
    const deny = await denylist(ctx);
    const got = await request(
      path,
      (h) => h.indexOf("/archives/") > -1 ||
        (allowEmpty && /没有找到|暂无|搜索结果|每日大赛/.test(h)),
      ctx
    );
    const raw = parseList(got.body, deny);
    await saveCards(raw);
    const items = raw.map((it) => toItem(it, got.line, categoryLabel));
    listCache.set(ck, { t: Date.now(), v: { items, hasMore: items.length >= 8 } });
    return listCache.get(ck).v;
  }

  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }

  function categoryPath(catId, page) {
    if (catId === "latest") return page <= 1 ? "/" : "/page/" + page + "/";
    return page <= 1
      ? "/category/" + catId + "/"
      : "/category/" + catId + "/" + page + "/";
  }

  async function catalogList(catId, page, ctx) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    if (!cat) {
      throw new hg.PluginError("INVALID_ARGUMENT", "每日大赛没有分类 " + catId);
    }
    if (page !== 1) {
      const got = await listPage(categoryPath(cat.id, page), cat.label, ctx, false);
      return { items: got.items, next: got.hasMore ? String(page + 1) : null };
    }
    // 分类第一页落盘缓存：10 分钟内直接返回，拉不到用旧的兜底
    let saved = null;
    try { saved = await hg.storage.get("catcache:" + cat.id); } catch (e) { /* 忽略 */ }
    const usable = saved && Array.isArray(saved.items) && saved.items.length;
    if (usable && Date.now() - (saved.t || 0) < 600000) {
      return { items: saved.items, next: saved.next || null };
    }
    try {
      const got = await listPage(categoryPath(cat.id, page), cat.label, ctx, false);
      const result = { items: got.items, next: got.hasMore ? "2" : null };
      if (result.items.length) {
        try {
          await hg.storage.set("catcache:" + cat.id,
            { t: Date.now(), items: result.items, next: result.next },
            { ttlSec: 1800 });
        } catch (e) { /* 忽略 */ }
      }
      return result;
    } catch (e) {
      if (usable && !(e && e.code === "CANCELLED")) {
        return { items: saved.items, next: saved.next || null };
      }
      throw e;
    }
  }

  // ---------- 详情与播放 ----------

  function parseDetail(html) {
    const titleM = /<title>([\s\S]*?)<\/title>/i.exec(html);
    const title = titleM ? clean(titleM[1]).replace(/\s*-\s*每日大赛.*$/, "") : "";
    const pubM = /datePublished" content="([^"]+)"/.exec(html);
    const modM = /dateModified" content="([^"]+)"/.exec(html);
    const segments = [];
    const re = /data-config='([^']+)'/g;
    let m;
    while ((m = re.exec(html)) !== null) {
      try {
        const cfg = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
        const v = cfg.video && cfg.video.url ? String(cfg.video.url) : "";
        const h265 =
          cfg.video_h265 && cfg.video_h265.url ? String(cfg.video_h265.url) : "";
        if (/^https:\/\//.test(v) || /^https:\/\//.test(h265)) {
          segments.push({ h264: v, h265 });
        }
      } catch (e) { /* 跳过坏段 */ }
    }
    let desc = "";
    const kwM = /关键词：([^\n<]{0,200})/.exec(html);
    if (kwM) desc = "关键词：" + clean(kwM[1]);
    // og:image 是全站通用 social.jpg 占位图，不能用；itemprop 才是真封面
    const coverM =
      /itemprop="image" content="([^"]+)"/.exec(html) ||
      /[\w-]+-loader-url="([^"]+)"/.exec(html);
    return {
      title,
      publishedAt: parseTime(pubM && pubM[1]),
      updatedAt: parseTime(modM && modM[1]),
      segments,
      desc,
      coverRaw: coverM ? coverM[1] : "",
    };
  }

  const detailCache = new Map();
  async function fetchDetail(vid, ctx, fresh) {
    const hit = detailCache.get(vid);
    if (!fresh && hit && Date.now() - hit.t < 120000) return hit.v;
    const deny = await denylist(ctx);
    if (deny.has(vid)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    const got = await request(
      "/archives/" + vid + "/",
      // 纯图文篇（如年度汇总）无 data-config，但确是文章页：
      // 放行后由下面 segments 为空报「暂无播放地址」，不误报结构变化
      (h) => h.indexOf("data-config") > -1 ||
        (h.indexOf("articleBody") > -1 && h.indexOf("datePublished") > -1),
      ctx, 24000
    );
    const info = parseDetail(got.body);
    if (TITLE_BLOCK.test(info.title)) {
      deny.add(vid);
      denyMem = { ids: deny, ts: Date.now() };
      try {
        await hg.storage.set(
          "deny", { ids: Array.from(deny), ts: denyMem.ts }, { ttlSec: 2 * 3600 }
        );
      } catch (e) { /* 忽略 */ }
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    if (!info.segments.length) {
      throw new hg.PluginError("CONTENT_LOCKED", "每日大赛该篇暂无播放地址，请刷新重试");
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
    const cover = coverRef(saved.cover || info.coverRaw || "", line);
    const publishedAt = info.publishedAt || parseTime(saved.date);
    const updatedAt = info.updatedAt || publishedAt;
    const dateText = publishedAt
      ? new Date(publishedAt + 8 * 3600 * 1000).toISOString().slice(0, 10)
      : "";
    const description =
      ((dateText ? "更新：" + dateText + "\n" : "") + info.desc).slice(0, 5000) ||
      undefined;
    return {
      id: vid,
      title,
      type: "movie",
      cover,
      backdrop: cover,
      description,
      episodeCount: info.segments.length,
      publishedAt,
      updatedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      playlists: [
        {
          id: "main",
          label: "正片",
          kind: "main",
          episodes: info.segments.map((seg, i) => ({
            id: "seg-" + i,
            index: i + 1,
            label: info.segments.length > 1 ? "第" + (i + 1) + "段" : "正片",
            title,
            airDate: publishedAt,
            thumbnail: cover,
          })),
        },
      ],
    };
  }

  function pickCodec(seg, params) {
    const available = [];
    if (seg.h264) available.push("h264");
    if (seg.h265) available.push("h265");
    if (!available.length) return null;
    if (params && params.serverId && available.indexOf(params.serverId) >= 0) {
      return params.serverId;
    }
    let prefer = "h264";
    try { prefer = String(hg.settings.get("codec") || "h264"); } catch (e) { /* 默认 */ }
    const codecs = (params && params.codecs) || [];
    // 设备明确不支持 HEVC 时不默认选 H265，免得播不了
    if (prefer === "h265" && codecs.length && codecs.indexOf("hevc") < 0) {
      prefer = "h264";
    }
    return available.indexOf(prefer) >= 0 ? prefer : available[0];
  }

  async function resolvePlayback(params, ctx) {
    const vid = String((params && params.mediaId) || "").trim();
    if (!/^\d+$/.test(vid)) {
      throw new hg.PluginError("INVALID_ARGUMENT", "每日大赛影片 ID 无效");
    }
    const epM = /^seg-(\d+)$/.exec(String((params && params.episodeId) || ""));
    const segIndex = epM ? parseInt(epM[1], 10) : 0;
    const fresh = params && params.reason === "refresh";
    const { line, info } = await fetchDetail(vid, ctx, fresh);
    const seg = info.segments[segIndex] || info.segments[0];
    const codec = pickCodec(seg, params);
    if (!codec) {
      throw new hg.PluginError("CONTENT_LOCKED", "每日大赛该段暂无播放地址");
    }
    const url = seg[codec];
    const servers = [];
    if (seg.h264) servers.push({ id: "h264", label: "H264（兼容）" });
    if (seg.h265) servers.push({ id: "h265", label: "H265（省流）" });
    // auth_key 首段若为未来时间戳（秒）则声明 expiresAt 让宿主到期刷新；
    // 实测它约等于签发时刻、已过期时不声明，靠宿主失败刷新现取
    let expiresAt;
    const authM = /auth_key=(\d{10})/.exec(url);
    if (authM) {
      const t = parseInt(authM[1], 10) * 1000;
      if (t > Date.now() && t < Date.now() + 7 * 24 * 3600 * 1000) expiresAt = t;
    }
    return {
      streams: [
        {
          url,
          kind: "media",
          format: "hls",
          codec: codec === "h265" ? "hevc" : "h264",
          label: codec === "h265" ? "H265" : "H264",
          serverId: codec,
          headers: { "User-Agent": UA, Referer: line + "/" },
        },
      ],
      servers,
      expiresAt,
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
          const hot = await catalogList("rstt", 1, ctx);
          if (hot.items.length) {
            sections.push({
              id: "rstt",
              title: "热搜吃瓜",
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
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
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
        if (!kw) return { items: [], next: null };
        if (TITLE_BLOCK.test(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        const path =
          "/search/" + encodeURIComponent(kw) + "/" + (page > 1 ? page + "/" : "");
        const got = await listPage(path, "", ctx, true);
        return { items: got.items, next: got.hasMore ? String(page + 1) : null };
      },
    },

    media: {
      async getDetail(params, ctx) {
        const vid = String((params && params.id) || "").trim();
        if (!/^\d+$/.test(vid)) {
          throw new hg.PluginError("INVALID_ARGUMENT", "每日大赛影片 ID 无效");
        }
        return mediaDetail(vid, ctx);
      },
      resolvePlayback,
      async matchUrl(params) {
        const m = /\/archives\/(\d+)\/?/.exec(String((params && params.url) || ""));
        return m ? { mediaId: m[1], episodeId: "seg-0" } : null;
      },
    },

    endpoints: {
      async list(params, ctx) {
        let lines = await readLines();
        if (params && params.refresh) {
          try {
            const fresh = await discoverLines(ctx, 7000);
            if (fresh.length) {
              lines = fresh.concat(lines.filter((l) => fresh.indexOf(l) < 0));
              await writeLines(lines);
            }
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
            // 刷新失败保留已知线路，不让初始化失败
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
