// 91爆料·吃瓜(旧版) — HGhub 插件（HPP protocol 1，单文件 ES 模块）
// 由小果 91爆料·吃瓜 v1.0.0（旧版，id=91baoliao）转写，与新版
// baoliao91 同站并存故 id 用 baoliao91-legacy：Typecho/Mirages 结构，
// /category/{slug}/{p}/、/page/{p}/、/search/{kw}/{p}/、/archives/{id}/。
// 播放两步票据（ticket → get_play_url，必须带 Origin 头）取 HLS 直链。
// 线路以源插件为准：abandon.yixuiyyj.cc / abandon.cvcmneja.cc /
// d3hw80p8c34pat.cloudfront.net（2026-12-23 实测三线均活，
// yixuiyyj 线 302 到 mklltedm 新族，学到的新线路落盘排最前）；
// 全挂去发布页 jybl26.com 抓 line-card 新线路（兼容旧 zz_line），
// 成功线路 hg.storage 落盘记住。
// 封面 pic.biacea.cn/pic.hdhwqx.cn 整文件 AES-128-CBC 加密，
// ImageRef transform aes-cbc 声明宿主原生解密，不预抓。分类
// 最新+14（源 18 分类排除萝莉jk/校园爆料/探花偷拍，黑名单+
// 敏感标题词在列表/搜索过滤、详情拒绝）；带 publishedAt。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

// 封面 AES-128-CBC 密钥/IV 的 Base64（原文 16 字节 ASCII，同族共享）
const COVER_KEY_B64 = "ZjVkOTY1ZGY3NTMzNjI3MA==";
const COVER_IV_B64 = "OTdiNjAzOTRhYmMyZmJlMQ==";
// 已知加密封面图床；其它域名封面不声明 transform，避免把明文图解坏
const COVER_ENC_HOSTS = /(^|\.)(utukdp|biacea|ksfwni|hdhwqx)\.cn$/i;

export const meta = {
  "id": "baoliao91-legacy",
  "name": "91爆料·吃瓜(旧版)",
  "version": "1.0.0",
  "protocol": 1,
  "description": "91爆料·吃瓜(旧版) · 最新+14 分类 · 搜索 · 发布页自动换线 · 封面宿主解密 · 票据取直链",
  "kind": "source",
  "mature": true,
  "linkDomains": [
    "abandon.yixuiyyj.cc",
    "abandon.cvcmneja.cc",
    "d3hw80p8c34pat.cloudfront.net",
    "jybl26.com"
  ],
  "defaultHeaders": {
    "User-Agent": "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
    "Referer": "https://abandon.yixuiyyj.cc/"
  },
  "timeouts": {
    "read": 25,
    "playback": 30
  }
};

const PLUGIN_NAME = "91爆料·吃瓜(旧版)";
const DEFAULT_LINES = [
  "https://abandon.yixuiyyj.cc",
  "https://abandon.cvcmneja.cc",
  "https://d3hw80p8c34pat.cloudfront.net"
];
const PUBLISH = ["https://jybl26.com"];
const CATEGORIES = [
  {
    "id": "latest",
    "label": "最新",
    "seg": ""
  },
  {
    "id": "jrcg1",
    "label": "今日吃瓜",
    "seg": "jrcg1"
  },
  {
    "id": "mrds",
    "label": "每日大赛",
    "seg": "mrds"
  },
  {
    "id": "aiduanju",
    "label": "AI短剧",
    "seg": "aiduanju"
  },
  {
    "id": "ylgx",
    "label": "网黄资源",
    "seg": "ylgx"
  },
  {
    "id": "rgjx",
    "label": "热门大瓜",
    "seg": "rgjx"
  },
  {
    "id": "llzq",
    "label": "海角伦理",
    "seg": "llzq"
  },
  {
    "id": "fcsj",
    "label": "反差爆料",
    "seg": "fcsj"
  },
  {
    "id": "stzzb",
    "label": "st站直播回放",
    "seg": "stzzb"
  },
  {
    "id": "gcqs",
    "label": "AV动漫",
    "seg": "gcqs"
  },
  {
    "id": "qwfq",
    "label": "全网疯求",
    "seg": "qwfq"
  },
  {
    "id": "whbg",
    "label": "明星爆料",
    "seg": "whbg"
  },
  {
    "id": "qwys",
    "label": "奇闻异事",
    "seg": "qwys"
  },
  {
    "id": "aimj",
    "label": "AI成人漫剧",
    "seg": "aimj"
  },
  {
    "id": "tycg",
    "label": "体育直播",
    "seg": "tycg"
  }
];
const EXCLUDED_SLUGS = ["lljk", "xyrg", "lpzq"];
// 敏感标题词：列表/搜索过滤、详情拒绝（学生/偷拍/探花/乱伦/迷奸/未成年暗示等）
const SENSITIVE_TITLE = /学生|校园|校服|萝莉|少女|未成年|幼女|初中|高中生|00后|探花|偷拍|偷窥|乱伦|迷奸|迷姦|迷晕|强奸|轮奸|jk/i;
const HOME_HOT = {"id": "rgjx", "title": "热门大瓜"};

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
        if (clean.length) {
          lines = clean.concat(DEFAULT_LINES.filter((l) => clean.indexOf(l) < 0));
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

  async function fetchText(url, ctx, timeoutMs, referer, opts) {
    const o = opts || {};
    const headers = {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
      "Accept-Language": "zh-CN,zh;q=0.9",
      Referer: referer || url,
    };
    if (o.headers) for (const k of Object.keys(o.headers)) headers[k] = o.headers[k];
    return hg.http.fetch({
      url,
      method: o.method || "GET",
      headers,
      body: o.body,
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(9000, timeoutMs || 8000)),
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
  }

  // ---------- 编码小工具（发布页/播放配置解码用，纯 JS） ----------

  const B64CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function b64DecodeBytes(str) {
    const clean = String(str).replace(/[^A-Za-z0-9+/=]/g, "");
    const out = [];
    for (let i = 0; i < clean.length; i += 4) {
      const a = B64CHARS.indexOf(clean[i]);
      const b = B64CHARS.indexOf(clean[i + 1]);
      const c = clean[i + 2] === "=" ? -1 : B64CHARS.indexOf(clean[i + 2]);
      const d = clean[i + 3] === "=" ? -1 : B64CHARS.indexOf(clean[i + 3]);
      if (a < 0 || b < 0) break;
      out.push((a << 2) | (b >> 4));
      if (c >= 0) out.push(((b & 15) << 4) | (c >> 2));
      if (d >= 0) out.push(((c & 3) << 6) | d);
    }
    return out;
  }
  function utf8DecodeBytes(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length;) {
      const b = bytes[i];
      let c, n;
      if (b < 0x80) { c = b; n = 1; }
      else if ((b & 0xe0) === 0xc0) { c = b & 0x1f; n = 2; }
      else if ((b & 0xf0) === 0xe0) { c = b & 0x0f; n = 3; }
      else { c = b & 0x07; n = 4; }
      for (let j = 1; j < n; j++) c = (c << 6) | ((bytes[i + j] || 0) & 0x3f);
      i += n;
      if (c > 0xffff) {
        c -= 0x10000;
        out += String.fromCharCode(0xd800 + (c >> 10), 0xdc00 + (c & 0x3ff));
      } else out += String.fromCharCode(c);
    }
    return out;
  }
  function b64DecodeText(s) {
    return utf8DecodeBytes(b64DecodeBytes(s));
  }

  function attrOf(tag, name) {
    const m = new RegExp(name + "\\s*=\\s*[\"']([^\"']*)[\"']", "i").exec(tag || "");
    return m ? m[1].replace(/&amp;/g, "&").trim() : "";
  }

  // 发布页 zz_line 基础域 → 可访问线路（前两条泛子域加固定前缀，cloudfront 不加）
  function buildLinesFromBases(bases) {
    const out = [];
    bases.forEach((raw, i) => {
      const b = String(raw).trim().toLowerCase().replace(/\.$/, "");
      if (!b || b.indexOf("..") > -1) return;
      if (!/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(b)) return;
      const u =
        i === 2 || b.indexOf("cloudfront") > -1
          ? "https://" + b
          : "https://abandon." + b;
      if (out.indexOf(u) < 0) out.push(u);
    });
    return out;
  }

  function parseZzLines(html) {
    let text = html;
    const encoded = /Base64\.decode\(['"]([A-Za-z0-9+/=]+)['"]\)/.exec(text);
    if (encoded) {
      try {
        const decoded = b64DecodeText(encoded[1]);
        if (decoded && decoded.length > 1000) text = decoded;
      } catch (e) { /* 用原文继续解析 */ }
    }
    const zz = /zz_line\s*=\s*"([^"]+)"/.exec(text);
    const bases = [];
    if (zz) {
      zz[1].replace(/\\n/g, "\n").replace(/\\r/g, "").split(/\r?\n/)
        .forEach((line) => { if (line.trim()) bases.push(line.trim()); });
    }
    return buildLinesFromBases(bases);
  }


  // 发布页抓新线路：新版 line-card 直列链接（过滤发布页自身域名），
  // 旧版 Base64 zz_line 基础域列表兜底。
  function parseLineCards(html) {
    const out = [];
    const re = /<a\b[^>]*class=["'][^"']*\bline-card\b[^"']*["'][^>]*>/gi;
    let m;
    while ((m = re.exec(html)) !== null) {
      const href = attrOf(m[0], "href");
      const origin = /^(https:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)(?::\d+)?(?:[/?#]|$)/i.exec(href);
      if (!origin) continue;
      const line = origin[1].toLowerCase();
      const hostName = line.slice("https://".length);
      const isPublish = PUBLISH.some((p) => {
        const publishHost = p.slice("https://".length);
        return hostName === publishHost ||
          hostName.slice(-(publishHost.length + 1)) === "." + publishHost;
      });
      if (isPublish) continue;
      if (out.indexOf(line) < 0) out.push(line);
      if (out.length >= 8) break;
    }
    return out;
  }

  async function discoverLines(ctx, timeoutMs) {
    for (const publishUrl of PUBLISH) {
      try {
        const res = await fetchText(publishUrl + "/", ctx, timeoutMs || 6000, publishUrl + "/");
        if (!res.ok) continue;
        const html = String(res.data || "");
        if (html.length < 1000) continue;
        let lines = parseLineCards(html);
        if (!lines.length) lines = parseZzLines(html);
        if (lines.length) return lines.slice(0, 8);
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }
    return [];
  }


  // 逐线路请求 path；validate(body) 不过视为线路失效。全部失败时
  // 发布页抓新线路重试一轮。成功线路（含 302 学到的新线路）落盘排最前。
  async function request(path, validate, ctx, budgetMs) {
    const startedAt = Date.now();
    const budget = budgetMs || 22000;
    let lines = await readLines();
    let lastError = null;
    let sawRateLimit = false;
    let saw404 = false;
    for (let round = 0; round < 2; round++) {
      for (const line of lines.slice(0, 6)) {
        const remain = remainingMs(ctx, startedAt, budget);
        if (remain < 2500) break;
        try {
          const res = await fetchText(
            line + path, ctx, Math.min(8000, remain - 1000), line + "/"
          );
          if (res.status === 404 && path.indexOf("/archives/") === 0) {
            saw404 = true;
            continue;
          }
          if (!res.ok) {
            if (res.status === 403 || res.status === 429) sawRateLimit = true;
            lastError = new hg.PluginError(
              "UPSTREAM_ERROR", PLUGIN_NAME + "线路返回 HTTP " + res.status
            );
            continue;
          }
          const body = String(res.data || "");
          if (body.length <= 1000 || (validate && !validate(body))) {
            lastError = new hg.PluginError("UPSTREAM_CHANGED", PLUGIN_NAME + "线路内容异常");
            continue;
          }
          // 重定向后的最终 origin 内容已验证，即当前活线路，学下来排最前
          let learned = line;
          const originM = /^(https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+)(\/|$)/.exec(
            String(res.url || "")
          );
          if (originM && validLine(originM[1])) learned = originM[1];
          await writeLines(
            [learned].concat(lines.filter((l) => l !== learned && l !== line))
          );
          return { line: learned, body };
        } catch (e) {
          if (e && (e.code === "NOT_FOUND" || e.code === "CANCELLED")) throw e;
          lastError = e;
        }
      }
      if (round === 0 && remainingMs(ctx, startedAt, budget) > 5000) {
        try {
          const fresh = await discoverLines(ctx, 6000);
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
      throw new hg.PluginError("NOT_FOUND", PLUGIN_NAME + "没有这篇文章");
    }
    if (sawRateLimit) {
      throw new hg.PluginError("RATE_LIMITED", PLUGIN_NAME + "暂时限流，请稍后再试", {
        retryAfterSec: 60,
      });
    }
    throw lastError && lastError.code
      ? lastError
      : new hg.PluginError("NETWORK", PLUGIN_NAME + "线路不可用，请稍后重试");
  }

  function looksLikeList(body) {
    return body.length > 1000 &&
      (body.indexOf("post-card") > -1 || body.indexOf("BlogPosting") > -1);
  }
  function looksLikeArticle(body) {
    return body.length > 1000 &&
      (body.indexOf('itemprop="articleBody"') > -1 ||
        body.indexOf("player-box-") > -1 || body.indexOf("<article") > -1);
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

  function parseTime(v) {
    if (!v) return undefined;
    const t = Date.parse(String(v));
    return isFinite(t) && t > 0 ? t : undefined;
  }

  function fixUrl(raw, base) {
    let u = String(raw == null ? "" : raw).replace(/&amp;/g, "&").trim();
    if (!u) return "";
    if (u.indexOf("//") === 0) u = "https:" + u;
    else if (u.charAt(0) === "/") u = (base || DEFAULT_LINES[0]) + u;
    const m = /^(https?:\/\/)([\s\S]*)$/i.exec(u);
    if (!m) return "";
    let rest = m[2];
    while (rest.indexOf("//") === 0) rest = rest.slice(1);
    rest = rest.split("//").join("/");
    u = m[1].toLowerCase() + rest;
    if (u.indexOf("http://") === 0) u = "https://" + u.slice(7);
    return u;
  }

  // 封面 ImageRef：加密图床声明 aes-cbc transform 由宿主解密，不预抓
  function coverRef(value, line) {
    const url = fixUrl(value, line);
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

  let denyMem = null;
  let denyFailTs = 0;
  async function denylist(ctx) {
    if (!EXCLUDED_SLUGS.length) return new Set();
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
    // 顺序建名单：同站并行请求易被限速拖到超时（吃瓜爆料网实测）
    for (const slug of EXCLUDED_SLUGS) {
      try {
        const got = await request(
          "/category/" + slug + "/1/",
          (h) => h.indexOf("/archives/") > -1,
          ctx, 9000
        );
        const re = /\/archives\/(\d+)\//g;
        let m;
        while ((m = re.exec(got.body)) !== null) ids.add(m[1]);
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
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

  // ---------- 列表解析 ----------

  function parseList(html, deny) {
    const items = [];
    const seen = {};
    const blocks = String(html || "").split(/<article\b[^>]*>/i);
    for (let i = 1; i < blocks.length; i++) {
      const b = blocks[i];
      const idM = /href=["'][^"']*\/archives\/(\d+)\/?["']/i.exec(b);
      if (!idM) continue;
      const vid = idM[1];
      if (seen[vid] || (deny && deny.has(vid))) continue;
      let title = "";
      const titleM = /class="[^"]*post-card-title[^"]*"[^>]*>([\s\S]*?)<\//i.exec(b);
      if (titleM) title = clean(titleM[1]);
      if (!title) {
        const altM = /<img\b[^>]*\balt=["']([^"']+)["']/i.exec(b);
        if (altM) title = clean(altM[1]);
      }
      if (!title || SENSITIVE_TITLE.test(title)) continue;
      seen[vid] = 1;
      let coverRaw = "";
      const encM = /[\w-]+-loader-url=["']([^"']+)["']/i.exec(b);
      if (encM) coverRaw = encM[1];
      if (!coverRaw) {
        const imgM = /<img\b[^>]*\bsrc=["']([^"']+)["']/i.exec(b);
        if (imgM && imgM[1].indexOf("/usr/") < 0) coverRaw = imgM[1];
      }
      const dateM =
        /itemprop=["']datePublished["'][^>]*(?:content|datetime)=["']([^"']+)["']/i.exec(b) ||
        /(?:content|datetime)=["']([^"']+)["'][^>]*itemprop=["']datePublished["']/i.exec(b) ||
        /content=["'](\d{4}-\d{2}-\d{2}T[^"']*)["']/.exec(b);
      items.push({
        vid,
        title,
        coverRaw,
        date: dateM ? dateM[1] : "",
      });
      if (items.length >= 100) break;
    }
    return items;
  }

  function hasNextPage(body, page) {
    const text = String(body || "");
    if (/rel=["']next["']/i.test(text)) return true;
    if (new RegExp("/page/" + (page + 1) + "/").test(text)) return true;
    if (new RegExp("/" + (page + 1) + "/[\"'\\s]").test(text) &&
        /pagination|page-navigator/i.test(text)) return true;
    return false;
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
  async function listPage(path, page, categoryLabel, ctx, allowEmpty) {
    const hit = listCache.get(path);
    if (hit && Date.now() - hit.t < 180000) return hit.v;
    const deny = await denylist(ctx);
    const got = await request(
      path,
      (h) => looksLikeList(h) ||
        (allowEmpty && /没有找到|暂无|搜索结果/.test(h)),
      ctx
    );
    const raw = parseList(got.body, deny);
    await saveCards(raw);
    const items = raw.map((it) => toItem(it, got.line, categoryLabel));
    const v = {
      items,
      hasMore: items.length > 0 && (hasNextPage(got.body, page) || items.length >= 20),
    };
    listCache.set(path, { t: Date.now(), v });
    return v;
  }

  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }

  function categoryPath(cat, page) {
    return cat.seg
      ? "/category/" + cat.seg + "/" + page + "/"
      : "/page/" + page + "/";
  }

  async function catalogList(catId, page, ctx) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    if (!cat) {
      throw new hg.PluginError("INVALID_ARGUMENT", PLUGIN_NAME + "没有分类 " + catId);
    }
    const got = await listPage(categoryPath(cat, page), page, cat.label, ctx, false);
    return { items: got.items, next: got.hasMore ? String(page + 1) : null };
  }

  // ---------- 详情解析 ----------

  function articleText(body) {
    let anchor = body.indexOf('itemprop="articleBody"');
    if (anchor < 0) anchor = body.indexOf("<article");
    if (anchor < 0) return "";
    const start = body.lastIndexOf("<div", anchor);
    let end = body.indexOf("</article>", anchor);
    if (end < 0) end = Math.min(body.length, anchor + 60000);
    const html = body.substring(start < 0 ? anchor : start, end)
      .replace(/<div class="guess-like-post"[\s\S]*?(?=<p[\s>]|<div class="vodplayer-container")/gi, " ")
      .replace(/<div class="hot-recommend-post"[\s\S]*?(?=<p[\s>]|<div class="vodplayer-container")/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ");
    const paragraphs = [];
    const re = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
    let m;
    while ((m = re.exec(html)) !== null) {
      const text = clean(m[1]);
      if (text && text.length > 1) paragraphs.push(text);
      if (paragraphs.join("\n").length > 4000) break;
    }
    return paragraphs.join("\n").slice(0, 4000);
  }


  function parseVideos(body) {
    const videos = [];
    const seen = {};
    const re = /data-config='([^']+)'/g;
    let m;
    while ((m = re.exec(body)) !== null) {
      const cfg = m[1].replace(/\\\//g, "/");
      const idxMatch = /[?&]idx=(\d+)/.exec(cfg);
      const idx = idxMatch ? parseInt(idxMatch[1], 10) : videos.length;
      if (seen[idx]) continue;
      seen[idx] = 1;
      const posterMatch = /"poster"\s*:\s*"([^"]+)"/.exec(cfg);
      videos.push({ idx, poster: posterMatch ? posterMatch[1] : "" });
    }
    videos.sort((a, b) => a.idx - b.idx);
    return videos;
  }


  function parseDetail(html) {
    const titleM = /<title>([\s\S]*?)<\/title>/i.exec(html);
    let title = titleM ? clean(titleM[1]).replace(/\s*-\s*91爆料.*$/, "") : "";
    if (!title) {
      const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
      if (h1) title = clean(h1[1]);
    }
    const pubM = /itemprop=["']datePublished["'][^>]*content=["']([^"']+)["']/i.exec(html);
    const modM = /itemprop=["']dateModified["'][^>]*content=["']([^"']+)["']/i.exec(html);
    let coverRaw = "";
    const og = /property=["']og:image["'][^>]*content=["']([^"']+)["']/i.exec(html) ||
      /content=["']([^"']+)["'][^>]*property=["']og:image["']/i.exec(html);
    const enc = /[\w-]+-loader-url=["']([^"']+)["']/i.exec(html);
    const ogOk = og && og[1].indexOf("social") < 0 && og[1].indexOf("/usr/") < 0;
    if (true && ogOk) coverRaw = og[1];
    else if (enc) coverRaw = enc[1];
    else if (ogOk) coverRaw = og[1];
    let categoryLabel = "";
    const catM = /\/category\/([a-z0-9-]+)\//i.exec(html);
    if (catM) {
      const cat = CATEGORIES.filter((c) => c.seg === catM[1])[0];
      if (cat) categoryLabel = cat.label;
    }
    return {
      title,
      publishedAt: parseTime(pubM && pubM[1]),
      updatedAt: parseTime(modM && modM[1]),
      coverRaw,
      categoryLabel,
      desc: articleText(html),
      videos: parseVideos(html),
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
    const got = await request("/archives/" + vid + "/", looksLikeArticle, ctx, 24000);
    const info = parseDetail(got.body);
    if (SENSITIVE_TITLE.test(info.title || "")) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    if (!info.videos.length) {
      throw new hg.PluginError(
        "CONTENT_LOCKED", PLUGIN_NAME + "该篇暂无播放地址（可能为纯图文），请换一篇"
      );
    }
    const out = { line: got.line, body: got.body, info };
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
      tags: info.categoryLabel ? [info.categoryLabel] : undefined,
      episodeCount: info.videos.length,
      publishedAt,
      updatedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      playlists: [
        {
          id: "main",
          label: "正片",
          kind: "main",
          episodes: info.videos.map((video, i) => ({
            id: "seg-" + video.idx,
            index: i + 1,
            label: info.videos.length > 1 ? "第" + (i + 1) + "段" : "正片",
            title,
            airDate: publishedAt,
            thumbnail: coverRef(video.poster || "", line) || cover,
          })),
        },
      ],
    };
  }


  // 两步票据取直链：POST ticket → POST get_play_url（必须带 Origin 头，
  // 任意值，否则 status=1；票据绑 UA，同一 UA 走完两步）。
  async function postJson(line, path, body, ctx) {
    const res = await fetchText(line + path, ctx, 7000, line + "/", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        "X-Requested-With": "XMLHttpRequest",
        Origin: line,
      },
      body: body || "",
    });
    if (!res.ok) {
      throw new hg.PluginError("UPSTREAM_ERROR", "播放接口返回 HTTP " + res.status);
    }
    try {
      return JSON.parse(String(res.data || "{}"));
    } catch (e) {
      throw new hg.PluginError("UPSTREAM_CHANGED", "播放接口返回的不是 JSON");
    }
  }

  async function resolveOnLine(line, vid, idx, ctx) {
    const nonce = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const ticketJson = await postJson(
      line, "/action/player/ticket?cid=" + vid + "&idx=" + idx + "&_=" + nonce, "", ctx
    );
    const ticket =
      ticketJson && ticketJson.data && ticketJson.data.ticket
        ? String(ticketJson.data.ticket)
        : "";
    if (!ticket) throw new hg.PluginError("UPSTREAM_ERROR", "未取到播放票据");
    const playJson = await postJson(
      line,
      "/action/player/get_play_url?cid=" + vid + "&idx=" + idx,
      "ticket=" + encodeURIComponent(ticket) + "&env=%7B%7D&_ver=v0",
      ctx
    );
    if (!playJson || playJson.status !== 0) {
      throw new hg.PluginError("UPSTREAM_ERROR", "播放接口拒绝");
    }
    const data = playJson.data;
    let url = "";
    if (typeof data === "string" && data.indexOf("http") === 0) url = data;
    else if (data && data.primary) url = String(data.primary);
    else if (data && data.url) url = String(data.url);
    if (!url || url.indexOf("http") !== 0) {
      throw new hg.PluginError("UPSTREAM_ERROR", "未取到播放直链");
    }
    return url;
  }

  async function resolveStream(vid, idx, params, ctx) {
    // 先确认文章存在且有视频段（纯图文在这里就报清，不白走票据）
    await fetchDetail(vid, ctx, params && params.reason === "refresh");
    let lines = await readLines();
    let lastError = null;
    for (let round = 0; round < 2; round++) {
      for (const line of lines.slice(0, 5)) {
        try {
          const url = await resolveOnLine(line, vid, idx, ctx);
          await writeLines([line].concat(lines.filter((l) => l !== line)));
          return {
            url,
            format: "hls",
            headers: {
              "User-Agent": UA,
              Referer: line + "/archives/" + vid + "/",
              Origin: line,
            },
          };
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          lastError = e;
        }
      }
      if (round === 0) {
        const fresh = await discoverLines(ctx, 6000);
        const novel = fresh.filter((l) => lines.indexOf(l) < 0);
        if (!novel.length) break;
        lines = novel.concat(lines);
        await writeLines(lines);
      }
    }
    throw new hg.PluginError(
      "UPSTREAM_ERROR",
      "该视频直链获取失败（可能已失效），请退出重进详情重试" +
        (lastError && lastError.message ? "（" + lastError.message + "）" : "")
    );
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
    const epM = /^seg-(\d+)$/.exec(String((params && params.episodeId) || ""));
    const idx = epM ? parseInt(epM[1], 10) : 0;
    const got = await resolveStream(vid, idx, params, ctx);
    const format = /\.m3u8(?:$|[?#&])/i.test(got.url) || got.format === "hls"
      ? "hls"
      : "progressive";
    return {
      streams: [
        {
          url: got.url,
          kind: "media",
          format,
          label: got.label || (format === "hls" ? "HLS" : "直链"),
          serverId: got.serverId,
          headers: got.headers,
        },
      ],
      servers: got.servers,
      expiresAt: authKeyExpiresAt(got.url),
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
        if (HOME_HOT) {
          try {
            const hot = await catalogList(HOME_HOT.id, 1, ctx);
            if (hot.items.length) {
              sections.push({
                id: HOME_HOT.id,
                title: HOME_HOT.title,
                layout: "row",
                imageAspect: "landscape",
                items: hot.items.slice(0, 20),
                more: true,
              });
            }
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
          }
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
        if (!kw || SENSITIVE_TITLE.test(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        const path = "/search/" + encodeURIComponent(kw) + "/" + page + "/";
        const got = await listPage(path, page, "", ctx, true);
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
