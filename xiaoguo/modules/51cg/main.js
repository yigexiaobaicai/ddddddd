// 51吃瓜网 — 小果影视站源模块（模块 API 2）v1.3.0
// 择优合并：本版动态换线/分类排除/更新日期 + 接口2 coverDecrypt 宿主
// 解密封面、prepareWebMedia 双清晰度、搜索建议/推荐/元数据补全。
// 敏感分类 thjx/xsxy/jpll 不进分类表，条目在列表/搜索阶段过滤。
// 站点结构：
//   分类/搜索/列表/详情路径、发布页线路发现、两步票据取 HLS 直链、
//   封面 AES-128-CBC 解密。
// 每篇文章 = 一部“剧”，文章内的每段视频 = 一集；纯图文文章在简介里保留正文摘录。
// 模块函数必须同步返回；运行环境不是浏览器也不是 Node（无 fetch/URL/Buffer）。

const SOURCE_NAME = "51吃瓜网";
const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

// 发布页（Base64 编码，内含 zz_line 基础域列表）与内置兜底线路
const PUBLISH_URLS = ["https://www.gklcknme.cc", "https://51cgf41.com", "https://www.rsphyhnmn.cc", "https://51cgf38.com", "https://www.teocdsxj.cc", "https://www.ncvjutpnp.cc", "https://cg51.com"];
const FALLBACK_LINES = [
  "https://chigua.com",
  "https://51cg1.com",
  "https://bhnpjbyq.autnpyxg.cc",
  "https://lmzjvfqkec.pchevbifh.cc",
  "https://refjngjfz.kkmauuprn.cc",
  "https://mfzgcgxfbo.lzadjrilv.cc",
  "https://annual.omnmdfrnp.cc",
  "https://ctihobe.pjunszijm.cc",
  "https://jiwhoxlly.aiwuqgbo.cc",
  "https://hqbknbwlx.wahhthxl.cc",
  "https://d13klso957dunm.cloudfront.net",
  "https://d2idrkyoat71b6.cloudfront.net",
  "https://d1h1unfjb5xmuq.cloudfront.net",
  "https://d1xqg6r8v4iy9p.cloudfront.net",
  "https://d3cu51z8ya85wk.cloudfront.net",
  "https://d2g9nkzp0qy486.cloudfront.net",
  "https://d3rc6dtdakb3uy.cloudfront.net",
  "https://usemhg.wlvbdxhq.cc",
  "https://snyusdt.vmchocxnx.cc",
];

const EXCLUDED_SLUGS = ["thjx", "xsxy", "jpll"];
const EXCLUDED_TITLE_WORDS = ["探花精选", "学生校园", "软萌甜妹"];

// 封面图 pic.ksfwni.cn 为 AES-128-CBC 加密字节（与91爆料同密钥，实测可解）
const COVER_KEY = "f5d965df75336270";
const COVER_IV = "97b60394abc2fbe1";

// 分类：id 用站点 slug（不能含 / | \）
const CATEGORIES = [
  { id: "latest", name: "📰 最新", seg: "" },
  { id: "wpcz", name: "🍉 今日吃瓜", seg: "wpcz" },
  { id: "bkdg", name: "🔥 必看大瓜", seg: "bkdg" },
  { id: "rdsj", name: "🌶️ 热门大瓜", seg: "rdsj" },
  { id: "mrdg", name: "🏆 吃瓜榜单", seg: "mrdg" },
  { id: "cgxw", name: "🗞️ 吃瓜新闻", seg: "cgxw" },
  { id: "rrcg", name: "👥 人人吃瓜", seg: "rrcg" },
  { id: "hwcg", name: "🌍 海外吃瓜", seg: "hwcg" },
  { id: "ldcg", name: "🏛️ 领导干部", seg: "ldcg" },
  { id: "whmx", name: "⭐ 明星爆料", seg: "whmx" },
  { id: "whhl", name: "📱 网红黑料", seg: "whhl" },
  { id: "whhj", name: "🌐 网黄合集", seg: "whhj" },
  { id: "yczq", name: "🎙️ 原创博主", seg: "yczq" },
  { id: "qghj", name: "🎯 瓜友点播", seg: "qghj" },
  { id: "qubk", name: "🍿 吃瓜看戏", seg: "qubk" },
  { id: "sjb", name: "⚽ 竞技吃瓜", seg: "sjb" },
  { id: "mrds", name: "🏅 每日大赛", seg: "mrds" },
  { id: "cbdj", name: "🤖 AI成人短剧", seg: "cbdj" },
  { id: "51djc", name: "🎬 51原创短剧", seg: "51djc" },
  { id: "gcjq", name: "🇨🇳 国产视频", seg: "gcjq" },
  { id: "ysyl", name: "🎞️ 成人视频", seg: "ysyl" },
  { id: "jpdm", name: "🎨 精品动漫", seg: "jpdm" },
  { id: "lldd", name: "🌊 伦理道德", seg: "lldd" },
  { id: "snsn", name: "💋 骚男骚女", seg: "snsn" },
  { id: "dcbq", name: "✨ 擦边撩骚", seg: "dcbq" },
  { id: "zzs", name: "📖 性爱技巧", seg: "zzs" },
  { id: "51hd", name: "🎉 往期活动", seg: "51hd" },
];

const NAMED_ENTITIES = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
  "&#39;": "'",
  "&nbsp;": " ",
};

function truncate(text, limit) {
  const trimmed = String(text == null ? "" : text).trim();
  const chars = Array.from(trimmed);
  return chars.length <= limit ? trimmed : chars.slice(0, limit).join("") + "…";
}

function unescapeHtml(text) {
  let out = String(text == null ? "" : text);
  for (let round = 0; round < 3; round++) {
    const next = out
      .replace(/&(?:amp|lt|gt|quot|apos|#39|nbsp);/g, (e) => NAMED_ENTITIES[e])
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
        try { return String.fromCodePoint(parseInt(hex, 16)); } catch (e) { return ""; }
      })
      .replace(/&#(\d+);/g, (_, dec) => {
        try { return String.fromCodePoint(parseInt(dec, 10)); } catch (e) { return ""; }
      });
    if (next === out) break;
    out = next;
  }
  return out;
}

function cleanText(html) {
  return unescapeHtml(
    String(html == null ? "" : html)
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

function attr(tag, name) {
  const m = new RegExp(name + "\\s*=\\s*[\"']([^\"']*)[\"']", "i").exec(tag || "");
  return m ? unescapeHtml(m[1]).trim() : "";
}

// 修正双斜杠等畸形图片地址
function fixUrl(raw, base) {
  let u = unescapeHtml(String(raw == null ? "" : raw)).trim();
  if (!u) return "";
  if (u.indexOf("//") === 0) u = "https:" + u;
  else if (u.charAt(0) === "/") u = (base || FALLBACK_LINES[0]) + u;
  const m = /^(https?:\/\/)([\s\S]*)$/i.exec(u);
  if (!m) return "";
  let rest = m[2];
  while (rest.indexOf("//") === 0) rest = rest.slice(1);
  rest = rest.split("//").join("/");
  return m[1].toLowerCase() + rest;
}

function validCategory(category) {
  if (category === "" || category == null) return true;
  const id = typeof category === "object" ? category.id : category;
  if (!id || id === "全部" || id === "all") return true;
  return CATEGORIES.some((c) => c.id === id);
}

function categoryOf(id) {
  return CATEGORIES.filter((c) => c.id === id)[0] || CATEGORIES[0];
}

// ---------- 线路管理（自动换线） ----------
// 状态存 host.saveState（按模块隔离、落盘）；内存缓存供多实例共享。
// 顺序：上次成功线路 → 其余已知线路 → 全部失败时刷新发布页再试一轮。

function readLineState() {
  try {
    const cached = host.cacheGet("lines");
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && parsed.lines && parsed.lines.length) return parsed;
    }
  } catch (e) { /* 忽略，走持久状态 */ }
  try {
    const saved = host.loadState("lines");
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.lines && parsed.lines.length) return parsed;
    }
  } catch (e) { /* 忽略，用兜底 */ }
  return { lines: FALLBACK_LINES.slice(), current: FALLBACK_LINES[0], updatedAt: 0 };
}

function writeLineState(state) {
  const text = JSON.stringify(state);
  try { host.cacheSet("lines", text, 0); } catch (e) { /* 忽略 */ }
  try { host.saveState("lines", text); } catch (e) { /* 忽略 */ }
}

function orderedLines(state) {
  // 上次成功线路与发布页新线路优先，写死兜底靠后，避免每次先等死线路超时
  const out = [];
  const push = (line) => { if (line && out.indexOf(line) < 0) out.push(line); };
  push(state.current);
  for (const line of state.lines || []) push(line);
  for (const line of FALLBACK_LINES) push(line);
  return out;
}

// 发布页 zz_line 基础域 → 可访问线路（前两条泛子域加固定前缀，cloudfront 不加）
function buildLines(bases) {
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

function refreshLinesFromPublish() {
  let html = "";
  for (const publishUrl of PUBLISH_URLS) {
    try {
      const res = host.fetch({
        method: "GET",
        url: publishUrl + "/",
        headers: { "User-Agent": UA },
        followRedirects: true,
      });
      html = String((res && res.body) || "");
      if (html.length >= 1000) break;
    } catch (e) { /* 试下一个发布页 */ }
  }
  if (html.length < 1000) throw new Error("发布页内容异常");
  // 发布页 data-entry-key 链接：main=51cg1.com，backup/latest=泛子域名线路
  const lines = [];
  const re = /data-entry-key=["'][^"']*["'][^>]*href=["'](https?:\/\/[^"']+)["']/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const u = m[1].replace(/\/$/, "");
    if (lines.indexOf(u) < 0) lines.push(u);
  }
  if (!lines.length) {
    const re2 = /href=["'](https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.cc)["']/gi;
    while ((m = re2.exec(html)) !== null) {
      if (lines.indexOf(m[1]) < 0) lines.push(m[1]);
    }
  }
  if (!lines.length) throw new Error("发布页未解析到线路");
  const state = { lines, current: lines[0], updatedAt: Date.now() };
  writeLineState(state);
  return state;
}

// ---------- 网络 ----------

function fetchOnLine(line, path, options) {
  const opts = options || {};
  const headers = {
    "User-Agent": UA,
    Referer: line + "/",
  };
  if (opts.headers) {
    for (const key of Object.keys(opts.headers)) headers[key] = opts.headers[key];
  }
  const res = host.fetch({
    method: opts.method || "GET",
    url: line + path,
    headers,
    body: opts.body,
    followRedirects: true,
    timeoutMs: 6000,
  });
  const status = res && typeof res.status === "number" ? res.status : 0;
  const body = res ? res.body : "";
  if (res && res.blocked) throw new Error("线路被拦截");
  if (status && (status < 200 || status >= 300)) {
    throw new Error("HTTP " + status);
  }
  return { line, status, body: body == null ? "" : String(body) };
}

// 逐线路尝试；validate(body) 不通过视为该线路失效，换下一条。
// 全部失败时刷新一次发布页线路并重试。
function request(path, options, validate) {
  let state = readLineState();
  let lastError = null;
  const deadline = Date.now() + 14000;
  for (let round = 0; round < 2; round++) {
    for (const line of orderedLines(state)) {
      if (Date.now() > deadline) break;
      try {
        const result = fetchOnLine(line, path, options);
        if (validate && !validate(result.body)) {
          lastError = new Error("线路内容异常（" + line + "）");
          continue;
        }
        if (state.current !== line) {
          state = { lines: state.lines, current: line, updatedAt: state.updatedAt || 0 };
          writeLineState(state);
        }
        return result;
      } catch (e) {
        lastError = e;
      }
    }
    if (round === 0) {
      try {
        state = refreshLinesFromPublish();
      } catch (e) {
        lastError = e;
        break;
      }
    }
  }
  throw new Error(
    SOURCE_NAME + "线路不可用，请稍后重试" +
      (lastError && lastError.message ? "（" + lastError.message + "）" : "")
  );
}

function looksLikeList(body) {
  return body.length > 1000 && body.indexOf("post-card") > -1;
}

function looksLikeArticle(body) {
  return body.length > 1000 && (body.indexOf('itemprop="articleBody"') > -1 || body.indexOf("player-box-") > -1 || body.indexOf("<article") > -1);
}

// ---------- 列表解析 ----------

function parseCards(body, categoryName) {
  const items = [];
  const seen = {};
  const blocks = String(body || "").split(/<article\b[^>]*>/i);
  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i];
    const link = /href=["'][^"']*\/archives\/(\d+)\/?["']/i.exec(block);
    if (!link) continue;
    const cid = link[1];
    if (seen[cid]) continue;

    let title = "";
    const titleMatch = /class="[^"]*post-card-title[^"]*"[^>]*>([\s\S]*?)<\//i.exec(block);
    if (titleMatch) title = cleanText(titleMatch[1]);
    if (!title) {
      const altMatch = /<img\b[^>]*\balt=["']([^"']+)["']/i.exec(block);
      if (altMatch) title = cleanText(altMatch[1]);
    }
    if (!title) continue;
    const slugMatch = /\/category\/([a-z0-9-]+)\//i.exec(block);
    if (slugMatch && EXCLUDED_SLUGS.indexOf(slugMatch[1].toLowerCase()) > -1) continue;
    if (EXCLUDED_TITLE_WORDS.some((w) => title.indexOf(w) > -1)) continue;
    seen[cid] = 1;

    let cover = "";
    // 封面属性名交替出现：x-bg-loader-url / z-bg-loader-url / z-image-loader-url，
    // 漏掉 z-bg 的那半条目之前封面全是占位图（真机只有前两张的真因之一）
    const encMatch = /[\w-]+-loader-url=["']([^"']+)["']/i.exec(block);
    if (encMatch) cover = fixUrl(encMatch[1]);
    if (!cover) {
      const imgMatch = /<img\b[^>]*\bsrc=["']([^"']+)["']/i.exec(block);
      if (imgMatch && imgMatch[1].indexOf("/usr/plugins/tbxw/zw.png") < 0 &&
          imgMatch[1].indexOf("/usr/themes/") < 0) {
        cover = fixUrl(imgMatch[1]);
      }
    }

    let date = "";
    const dateMatch = /itemprop=["']datePublished["'][^>]*(?:content|datetime)=["']([^"']+)["']/i.exec(block) ||
      /(?:content|datetime)=["']([^"']+)["'][^>]*itemprop=["']datePublished["']/i.exec(block);
    if (dateMatch) date = dateMatch[1].slice(0, 10);
    if (!date) {
      const iso = /content=["'](\d{4}-\d{2}-\d{2})T/.exec(block);
      if (iso) date = iso[1];
    }

    const drama = {
      id: host.dramaId(cid),
      source: host.source,
      sourceId: cid,
      title: truncate(title, 512),
      name: truncate(title, 512),
      desc: "",
      intro: "",
      cover,
      coverUrl: cover,
      channelName: SOURCE_NAME,
      categoryName: categoryName || "",
      remark: date,
      onlineDate: date,
      totalEpisode: 1,
    };
    items.push(drama);
    try {
      host.cacheSet(
        "card:" + cid,
        JSON.stringify({ title: drama.title, cover, date }),
        30 * 60 * 1000
      );
    } catch (e) { /* 忽略 */ }
    if (items.length >= 200) break;
  }
  return items;
}

function hasNextPage(body, page) {
  const text = String(body || "");
  if (/rel=["']next["']/i.test(text)) return true;
  if (new RegExp("/page/" + (page + 1) + "/").test(text)) return true;
  if (new RegExp("/" + (page + 1) + "/[\"'\\s]").test(text) && /pagination|page-navigator/i.test(text)) {
    return true;
  }
  return false;
}

function hexText(text) {
  let out = "";
  for (let i = 0; i < text.length; i++) out += ("0" + text.charCodeAt(i).toString(16)).slice(-2);
  return out;
}
const COVER_TRANSFORM = {
  type: "aes", key: COVER_KEY, iv: COVER_IV,
  keyEncoding: "utf8", ivEncoding: "utf8", mode: "cbc", padding: "pkcs7",
};
const COVER_DECRYPT_SPEC = {
  type: "aes-cbc", key: hexText(COVER_KEY), iv: hexText(COVER_IV), padding: "pkcs7",
};
function isEncryptedImageUrl(url) {
  return /\/(upload_01|upload-images|uploads)\//i.test(String(url || ""));
}
// 接口2：封面只给 http 原图 + 解密声明，宿主自己下载解密，不再预抓。
function attachCoverTransform(drama, referer) {
  const raw = stripCoverBust(drama.cover || "");
  if (!raw) return drama;
  drama.cover = coverHttp(raw);
  drama.coverUrl = drama.cover;
  drama.poster = drama.cover;
  if (isEncryptedImageUrl(raw)) {
    drama.coverTransform = COVER_TRANSFORM;
    drama.transform = COVER_TRANSFORM;
    drama.coverHeaders = { "User-Agent": UA, Referer: referer || FALLBACK_LINES[0] + "/" };
  }
  return drama;
}

function listPage(path, page, categoryName) {
  const result = request(path, null, looksLikeList);
  const items = parseCards(result.body, categoryName)
    .map((d) => attachCoverTransform(d, result.line + "/"));
  return {
    items,
    hasMore: items.length > 0 && (hasNextPage(result.body, page) || items.length >= 20),
  };
}

// ---------- 详情解析 ----------

function articleText(body) {
  let anchor = body.indexOf('itemprop="articleBody"');
  if (anchor < 0) anchor = body.indexOf("<article");
  if (anchor < 0) return "";
  const start = body.lastIndexOf("<div", anchor);
  let end = body.indexOf("</article>", anchor);
  if (end < 0) end = Math.min(body.length, anchor + 60000);
  let html = body.substring(start < 0 ? anchor : start, end);
  // 去掉中段插入的推荐/广告块（不能命中即截断，后半段仍是正文）
  html = html
    .replace(/<div class="guess-like-post"[\s\S]*?(?=<p[\s>]|<div class="vodplayer-container")/gi, " ")
    .replace(/<div class="hot-recommend-post"[\s\S]*?(?=<p[\s>]|<div class="vodplayer-container")/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ");
  const paragraphs = [];
  const re = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const text = cleanText(m[1]);
    if (text && text.length > 1) paragraphs.push(text);
    if (paragraphs.join("\n").length > 4000) break;
  }
  return truncate(paragraphs.join("\n"), 4000);
}

// 还原 eval 打包脚本（p,a,c,k,e,d 形式），返回解包后的脚本文本
function unpackPacked(text) {
  const m = /\}\('((?:\\.|[^'\\])*)',(\d+),(\d+),'((?:\\.|[^'\\])*)'\.split\('\|'\)/.exec(text || "");
  if (!m) return text || "";
  let packed = m[1].replace(/\\'/g, "'").replace(/\\\\/g, "\\");
  const radix = parseInt(m[2], 10) || 36;
  const count = parseInt(m[3], 10) || 0;
  const words = m[4].split("|");
  for (let i = count - 1; i >= 0; i--) {
    const word = words[i];
    if (!word) continue;
    const token = (function enc(c) {
      return (c < radix ? "" : enc(Math.floor(c / radix))) +
        ((c = c % radix) > 35 ? String.fromCharCode(c + 29) : c.toString(36));
    })(i);
    packed = packed.replace(new RegExp("\\b" + token + "\\b", "g"), word);
  }
  return packed;
}

function tryDecodeConf(b64) {
  try {
    if (!b64 || b64.length < 40) return null;
    let t = "";
    if (host.base64Decode && host.utf8Decode) t = host.utf8Decode(host.base64Decode(b64));
    else if (typeof atob === "function") t = decodeURIComponent(escape(atob(b64)));
    const conf = JSON.parse(t);
    if (conf && (Array.isArray(conf.lines) || conf.video)) return conf;
  } catch (e) {}
  return null;
}
function extractConf(unpacked, raw) {
  const texts = [unpacked || "", raw || ""];
  for (const text of texts) {
    const m = /data-config\\?["']?\s*[:=]\s*\\?["']([A-Za-z0-9+/=]+)\\?["']((?:\s*\+\s*\\?["'][A-Za-z0-9+/=]+\\?["'])*)/.exec(text);
    if (m) {
      let b64 = m[1];
      const segRe = /["']([A-Za-z0-9+/=]+)["']/g; let sm;
      while ((sm = segRe.exec(m[2] || "")) !== null) b64 += sm[1];
      const conf = tryDecodeConf(b64);
      if (conf) return { conf, via: "attr", b64len: b64.length };
    }
  }
  for (const text of texts) {
    const toks = [];
    const tokRe = /["']([A-Za-z0-9+/=]{40,})["']/g; let tm;
    while ((tm = tokRe.exec(text)) !== null) toks.push(tm[1]);
    if (toks.length) {
      const conf = tryDecodeConf(toks.join(""));
      if (conf) return { conf, via: "toks" + toks.length, b64len: toks.join("").length };
      for (const t of toks) {
        const c2 = tryDecodeConf(t);
        if (c2) return { conf: c2, via: "tok1", b64len: t.length };
      }
    }
  }
  const wm = /'((?:\\.|[^'\\])*)'\.split\('\|'\)/.exec(raw || "");
  if (wm) {
    const words = wm[1].split("|").filter((w) => /^[A-Za-z0-9+/=]{12,}$/.test(w));
    if (words.length) {
      const conf = tryDecodeConf(words.join(""));
      if (conf) return { conf, via: "words" + words.length, b64len: words.join("").length };
    }
  }
  return null;
}

function parseVideos(body) {
  const videos = [];
  const re = /data-config='(\{[^']*\})'/g;
  let m;
  while ((m = re.exec(body)) !== null) {
    let cfg = null;
    try { cfg = JSON.parse(m[1]); } catch (e) { continue; }
    const url = cfg && cfg.video && cfg.video.url ? String(cfg.video.url) : "";
    const h265 = cfg && cfg.video_h265 && cfg.video_h265.url ? String(cfg.video_h265.url) : "";
    if (!url && !h265) continue;
    videos.push({ idx: videos.length, url: url || h265, h265, type: (cfg.video && cfg.video.type) || "hls" });
  }
  return videos;
}

// ---------- 取播放直链（两步票据协议） ----------

function postJson(line, path, body) {
  const result = fetchOnLine(line, path, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      "X-Requested-With": "XMLHttpRequest",
      Origin: line,
    },
    body: body || "",
  });
  try {
    return JSON.parse(result.body || "{}");
  } catch (e) {
    throw new Error("播放接口返回的不是 JSON");
  }
}

function resolveOnLine(line, cid, idx) {
  const nonce = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const ticketJson = postJson(
    line,
    "/action/player/ticket?cid=" + cid + "&idx=" + idx + "&_=" + nonce,
    ""
  );
  const ticket =
    ticketJson && ticketJson.data && ticketJson.data.ticket
      ? String(ticketJson.data.ticket)
      : "";
  if (!ticket) throw new Error("未取到播放票据");
  const playJson = postJson(
    line,
    "/action/player/get_play_url?cid=" + cid + "&idx=" + idx,
    "ticket=" + encodeURIComponent(ticket) + "&env=%7B%7D&_ver=v0"
  );
  if (!playJson || playJson.status !== 0) throw new Error("播放接口拒绝");
  const data = playJson.data;
  let url = "";
  if (typeof data === "string" && data.indexOf("http") === 0) url = data;
  else if (data && data.primary) url = String(data.primary);
  else if (data && data.url) url = String(data.url);
  if (!url || url.indexOf("http") !== 0) throw new Error("未取到播放直链");
  return url;
}

// ---------- 封面解密 ----------

function coverMime(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    return "image/gif";
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50) return "image/png";
  if (
    bytes.length >= 12 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return "image/jpeg";
}


// GIF 封面多为动图（解密后可达 500KB+，data URI 太大小果不显示），
// 只保留第一帧：头+逻辑屏+GCT+首帧前的扩展+第一张图像块+结束符
function gifFirstFrame(bytes) {
  try {
    if (bytes.length < 14 || bytes[0] !== 0x47 || bytes[1] !== 0x49 || bytes[2] !== 0x46) return bytes;
    let pos = 13;
    const packed = bytes[10];
    if (packed & 0x80) pos += 3 * (1 << ((packed & 0x07) + 1));
    const skipSubBlocks = (p) => {
      while (p < bytes.length) {
        const size = bytes[p++];
        if (!size) break;
        p += size;
      }
      return p;
    };
    while (pos < bytes.length) {
      const marker = bytes[pos];
      if (marker === 0x21) {
        pos = skipSubBlocks(pos + 2);
      } else if (marker === 0x2c) {
        let end = pos + 10;
        const ipacked = bytes[pos + 9];
        if (ipacked & 0x80) end += 3 * (1 << ((ipacked & 0x07) + 1));
        end = skipSubBlocks(end + 1);
        const out = bytes.slice(0, end);
        out.push(0x3b);
        return out.length < bytes.length ? out : bytes;
      } else {
        return bytes;
      }
    }
    return bytes;
  } catch (e) {
    return bytes;
  }
}

// 解密封面缓存：data URI 存 host cache（7 天），重复打开列表/详情直接命中，
// 不再逐张抓图。key 用封面路径（域名会换、路径不变）。
const coverDataMem = {};
// v1.2.1 双宿主兼容：官方小果认列表 cover 里的 data URI，二改小果只认
// http(s) 地址、data URI 被当无效封面丢弃且不触发 coverAddress，全空白。
// 故 cover 字段一律给 http 原图地址（带 zbv 标记绕开二改缓存的空图，
// 两边校验都过、下载解密失败会触发 coverAddress），解密后的 data URI
// 放 coverUrl/poster，coverAddress 优先回它（预解密已缓存、秒回）。
function stripCoverBust(url) {
  return String(url || "").replace(/([?&])zbv=\d+&?/, "$1").replace(/[?&]$/, "");
}
function coverHttp(url) {
  const u = stripCoverBust(fixUrl(url));
  if (!u) return "";
  return u + (u.indexOf("?") > -1 ? "&" : "?") + "zbv=130";
}
function coverCacheKey(url) {
  const clean = stripCoverBust(url || "");
  const m = /^https?:\/\/[^/]+(\/.*)$/.exec(clean);
  return "coverdata:" + (m ? m[1] : clean);
}
function cachedCoverDataUri(coverUrl) {
  const url = fixUrl(coverUrl);
  if (!url) return "";
  const key = coverCacheKey(url);
  if (coverDataMem[key]) return coverDataMem[key];
  try {
    const hit = host.cacheGet(key);
    if (hit && hit.indexOf("data:") === 0) { coverDataMem[key] = hit; return hit; }
  } catch (e) { /* 忽略 */ }
  return "";
}

// 返回解密后图片的 data URI；失败返回空串（宿主回退到原封面地址/占位图）
function decryptedCoverDataUri(coverUrl, timeoutMs) {
  const url = stripCoverBust(fixUrl(coverUrl));
  if (!url) return "";
  const hit = cachedCoverDataUri(url);
  if (hit) return hit;
  const candidates = [url.replace("pic.ksfwni.cn", "pic.biacea.cn")];
  let cipher = null;
  for (const candidate of candidates) {
    for (let attempt = 0; attempt < 1 && !cipher; attempt++) {
      try {
        const res = host.fetch({
          method: "GET",
          url: candidate,
          headers: { "User-Agent": UA, Referer: FALLBACK_LINES[1] + "/", Origin: FALLBACK_LINES[1], Range: "bytes=0-131071" },
          followRedirects: true,
          binary: true,
          timeoutMs: timeoutMs || 6000,
        });
        const body = res && res.body;
        if (body && typeof body.length === "number" && body.length && !(body.length % 16)) {
          cipher = body;
        }
      } catch (e) { /* 换域名/重试 */ }
    }
    if (cipher) break;
  }
  if (!cipher || typeof cipher.length !== "number" || !cipher.length || cipher.length % 16) {
    return "";
  }
  // host.aesCbcDecrypt 不处理填充，解密后手动去 PKCS7
  let plain = host.aesCbcDecrypt(
    host.utf8Encode(COVER_KEY),
    host.utf8Encode(COVER_IV),
    cipher
  );
  if (!plain || !plain.length) return "";
  const pad = plain[plain.length - 1];
  if (pad >= 1 && pad <= 16 && pad <= plain.length) {
    let ok = true;
    for (let i = plain.length - pad; i < plain.length; i++) {
      if (plain[i] !== pad) { ok = false; break; }
    }
    if (ok) plain = plain.slice(0, plain.length - pad);
  }
  if (!plain.length) return "";
  plain = gifFirstFrame(plain);
  const dataUri = "data:" + coverMime(plain) + ";base64," + host.base64Encode(plain);
  const key = coverCacheKey(url);
  coverDataMem[key] = dataUri;
  try { host.cacheSet(key, dataUri, 7 * 24 * 3600 * 1000); } catch (e) { /* 忽略 */ }
  return dataUri;
}

// 列表阶段预解密封面进缓存（预算封顶，v1.0.8 无预算预解密曾拖死列表）。
// 条目字段双写：cover=http 原图（zbv=130），coverUrl/poster=解密 data URI
//（没预解到的先等于 cover，宿主下载失败走 coverAddress 现解密）。
function embedCovers(items) {
  const BUDGET_MS = 4500;
  const MAX_EMBED = 12;
  const start = Date.now();
  let embedded = 0;
  for (const item of items) {
    const raw = stripCoverBust(item.cover || "");
    if (!raw || raw.indexOf("data:") === 0) continue;
    item.cover = coverHttp(raw);
    item.coverUrl = item.cover;
    item.poster = item.cover;
    const hit = cachedCoverDataUri(raw);
    if (hit) { item.coverUrl = hit; item.poster = hit; embedded++; continue; }
    if (embedded >= MAX_EMBED) continue;
    const remain = BUDGET_MS - (Date.now() - start);
    if (remain < 1200) continue;
    try {
      const dataUri = decryptedCoverDataUri(raw, Math.min(3500, remain));
      if (dataUri && dataUri.length <= 400000) {
        item.coverUrl = dataUri;
        item.poster = dataUri;
        embedded++;
      }
    } catch (e) { /* 这张失败保留 http 地址走 coverAddress */ }
  }
  return items;
}

// 诊断:取第一段视频清单探活,回报各阶段结果
function playerDiag(line, cid, videos) {
  const out = ["players=" + videos.length];
  try {
    const v = videos[0];
    if (!v) return out.join(" ");
    const dom = /^https?:\/\/([^/]+)/.exec(v.url);
    out.push("urlHost=" + (dom ? dom[1] : "-"));
    out.push("type=" + (v.type || "-"));
    const pageUrl = line + "/archives/" + cid + "/";
    const probe = host.fetch({
      method: "GET", url: v.url,
      headers: { Referer: pageUrl, Origin: line, "User-Agent": UA },
      followRedirects: true,
    });
    const pbody = String((probe && probe.body) || "");
    out.push("probe=" + (probe && probe.status ? probe.status : "?") + "/" + pbody.length);
    const segLines = pbody.split("\n").filter((l) => l && l[0] !== "#");
    out.push("segs=" + segLines.length);
    if (segLines.length) {
      const sd = /^https?:\/\/([^/]+)/.exec(segLines[0].trim());
      out.push("segHost=" + (sd ? sd[1] : "relative"));
      try {
        const sp = host.fetch({
          method: "GET", url: segLines[0].trim(),
          headers: { Referer: pageUrl, Origin: line, "User-Agent": UA, Range: "bytes=0-1023" },
          followRedirects: true, binary: true,
        });
        out.push("segProbe=" + (sp && sp.status ? sp.status : "?") + "/" + (sp && sp.body ? sp.body.length : 0));
      } catch (eSeg) {
        out.push("segProbeErr=" + (eSeg && eSeg.message ? eSeg.message : String(eSeg)));
      }
    }
    const keyM = /#EXT-X-KEY:METHOD=([^,]+)(?:,URI="([^"]+)")?/.exec(pbody);
    if (keyM) {
      const kd = keyM[2] ? /^https?:\/\/([^/]+)/.exec(keyM[2]) : null;
      out.push("key=" + keyM[1]);
      out.push("keyHost=" + (kd ? kd[1] : (keyM[2] ? "relative" : "none")));
    } else out.push("key=none");
  } catch (e) {
    out.push("err=" + (e && e.message ? e.message : String(e)));
  }
  return out.join(" ");
}

// ---------- 模块导出 ----------

module.exports = {
  validCategory,

  categories() {
    return CATEGORIES.map((c) => ({ id: c.id, name: c.name }));
  },

  catalogPage(page, category) {
    const p = Math.max(1, Number(page) || 1);
    if (!validCategory(category)) throw new Error(SOURCE_NAME + "没有分类 " + category);
    const cat = categoryOf(category || "latest");
    const path = cat.seg
      ? "/category/" + cat.seg + "/" + p + "/"
      : "/page/" + p + "/";
    return listPage(path, p, cat.name.replace(/^\S+\s/, ""));
  },

  search(page, query) {
    const p = Math.max(1, Number(page) || 1);
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    const path = "/search/" + encodeURIComponent(kw) + "/" + p + "/";
    return listPage(path, p, "搜索");
  },

  detail(sourceId) {
    const cid = String(sourceId || "").trim();
    if (!/^\d+$/.test(cid)) throw new Error(SOURCE_NAME + "文章 ID 无效");
    const result = request("/archives/" + cid + "/", null, looksLikeArticle);
    const body = result.body;
    const line = result.line;

    let title = "";
    const titleTag = /<title>([^<]*)<\/title>/i.exec(body);
    if (titleTag) title = cleanText(titleTag[1]).replace(/\s*[|\-]\s*51吃瓜网\s*$/, "");
    if (!title) {
      const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(body);
      if (h1) title = cleanText(h1[1]);
    }

    let card = null;
    try {
      const cached = host.cacheGet("card:" + cid);
      if (cached) card = JSON.parse(cached);
    } catch (e) { /* 忽略 */ }
    if (!title && card) title = card.title || "";
    if (!title) title = "51吃瓜文章 " + cid;

    let cover = card && card.cover ? stripCoverBust(card.cover) : "";
    if (!cover) {
      const enc = /[\w-]+-loader-url=["']([^"']+)["']/i.exec(body);
      if (enc) cover = fixUrl(enc[1], line);
    }
    if (!cover) {
      const og = /property=["']og:image["'][^>]*content=["']([^"']+)["']/i.exec(body) ||
        /content=["']([^"']+)["'][^>]*property=["']og:image["']/i.exec(body);
      if (og && og[1].indexOf("social-default") < 0) cover = fixUrl(og[1], line);
    }

    let date = card && card.date ? card.date : "";
    const dateMatch = /itemprop=["']datePublished["'][^>]*content=["']([^"']+)["']/i.exec(body);
    if (dateMatch) date = dateMatch[1].slice(0, 10);

    let categoryName = "";
    const catMatch = /\/category\/([a-z0-9-]+)\//i.exec(body);
    if (catMatch && EXCLUDED_SLUGS.indexOf(catMatch[1].toLowerCase()) > -1) {
      throw new Error(SOURCE_NAME + "该分类不提供");
    }
    if (catMatch) {
      const cat = CATEGORIES.filter((c) => c.seg === catMatch[1])[0];
      if (cat) categoryName = cat.name.replace(/^\S+\s/, "");
    }

    const videos = parseVideos(body);
    const desc = articleText(body);
    const pageUrl = line + "/archives/" + cid + "/";

    const chapters = videos.length
      ? videos.map((video, i) => ({
          id: host.chapterId(cid, String(video.idx)),
          source: host.source,
          title: videos.length > 1 ? "视频 " + (i + 1) : "正片",
          currentEpisode: video.idx + 1,
          videoUrl: "51cg-play://" + cid + "/" + video.idx,
          pageUrl,
          referer: pageUrl,
        }))
      : [
          {
            id: host.chapterId(cid, "0"),
            source: host.source,
            title: "图文（暂无视频）",
            currentEpisode: 1,
            videoUrl: "51cg-play://" + cid + "/0",
            pageUrl,
            referer: pageUrl,
          },
        ];

    const drama = {
      id: host.dramaId(cid),
      source: host.source,
      sourceId: cid,
      title: truncate(title, 512),
      name: truncate(title, 512),
      desc,
      intro: desc,
      cover: coverHttp(cover),
      coverUrl: coverHttp(cover),
      poster: coverHttp(cover),
      channelName: SOURCE_NAME,
      categoryName,
      remark: videos.length ? videos.length + " 段视频" : "图文",
      onlineDate: date,
      tags: categoryName ? [categoryName] : [],
      totalEpisode: chapters.length,
      episodeCount: chapters.length,
    };
    attachCoverTransform(drama, pageUrl);
    const images = [];
    const imgRe = /[\w-]+-loader-url=["']([^"']+)["']/gi;
    let im;
    while ((im = imgRe.exec(body)) !== null && images.length < 60) {
      const a = fixUrl(im[1], line);
      if (a && images.indexOf(a) < 0) images.push(a);
    }
    if (images.length) {
      drama.images = images;
      drama.imageTransform = COVER_TRANSFORM;
      drama.imageHeaders = { "User-Agent": UA, Referer: pageUrl };
    }
    return { drama, chapters };
  },

  resolveMedia(task) {
    const chapter0 = (task && task.chapter) || {};
    let cid = "";
    const vu = String(chapter0.videoUrl || "");
    const vm = /^51cg-play:\/\/(\d+)\/(\d+)$/.exec(vu);
    if (vm) cid = vm[1];
    if (!cid) {
      const dramaId = String((task && (task.dramaId || task.sourceId)) || "");
      const prefix = host.source + ":";
      const raw = dramaId.indexOf(prefix) === 0 ? dramaId.slice(prefix.length) : dramaId;
      const dm = /(\d+)\s*$/.exec(raw);
      cid = dm ? dm[1] : "";
    }
    if (!/^\d+$/.test(cid)) throw new Error(SOURCE_NAME + "播放信息无效，请刷新详情");
    let idx = 0;
    const chapter = (task && task.chapter) || {};
    if (typeof chapter.currentEpisode === "number" && chapter.currentEpisode > 0) {
      idx = chapter.currentEpisode - 1;
    }
    const chapterId = String(chapter.id || "");
    const chapterPrefix = host.chapterId(cid, "");
    if (chapterId.indexOf(chapterPrefix) === 0) {
      const parsed = parseInt(chapterId.slice(chapterPrefix.length), 10);
      if (!isNaN(parsed) && parsed >= 0) idx = parsed;
    }
    // 文章页 data-config 明文 JSON：video.url=720、video_h265.url=1080，
    // auth_key 有时效每次现取。接口2走宿主 prepareWebMedia 双清晰度，
    // 宿主不支持/抛错时回退直给 m3u8+请求头。
    const page = request("/archives/" + cid + "/", null, looksLikeArticle);
    const videos = parseVideos(page.body);
    const v = videos[idx] || videos[0];
    if (!v) throw new Error("该文章暂无视频（可能为纯图文）");
    const pageUrl = page.line + "/archives/" + cid + "/";
    const headers = { Referer: pageUrl, Origin: page.line, "User-Agent": UA };
    const options = [];
    const addOpt = (url, quality) => {
      if (!url || options.some((o) => o.url === url)) return;
      options.push({ url, referer: pageUrl, kind: "hls", type: "hls", quality, headers });
    };
    addOpt(v.url, 720);
    addOpt(v.h265, 1080);
    const media = Object.assign({}, options[0], { variants: options, parser: false });
    if (host.prepareWebMedia) {
      try { return host.prepareWebMedia(media, SOURCE_NAME); } catch (e) { /* 回退直链 */ }
    }
    return media;
  },

  // 接口2封面解密通道：宿主对每张封面调用取解密参数，按路径判定不绑域名。
  coverDecrypt(address) {
    const text = typeof address === "string" ? address
      : String((address && (address.url || address.cover || address.address)) || "");
    if (!/^https?:\/\//i.test(text)) return null;
    if (!isEncryptedImageUrl(text)) return null;
    return COVER_DECRYPT_SPEC;
  },

  suggestions(query) {
    const kw = typeof query === "string" ? query.trim()
      : String((query && (query.keyword || query.text || query.query || query.q)) || "").trim();
    if (!kw) return [];
    try {
      const seen = {};
      const out = [];
      for (const item of this.search(1, kw).items) {
        if (item.title && !seen[item.title]) {
          seen[item.title] = 1;
          out.push({ text: item.title });
          if (out.length >= 10) break;
        }
      }
      return out;
    } catch (e) { return []; }
  },

  validRecommendation() { return true; },

  recommendations(genre, cursor, seen) {
    const exclude = {};
    if (seen && typeof seen === "object") {
      for (const k in seen) if (seen[k]) exclude[k] = 1;
    }
    const page = this.catalogPage(1, "latest");
    return {
      items: page.items.filter((d) => !exclude[d.id] && !exclude[d.sourceId]),
      hasMore: false,
    };
  },

  needsExtraMetadata(drama) {
    return !drama || typeof drama !== "object" || !drama.intro || !drama.onlineDate;
  },

  extraMetadata(drama, id) {
    const cid = String(id || (drama && drama.sourceId) || "").replace(/\D/g, "");
    if (!cid) return null;
    try {
      const d = this.detail(cid).drama;
      const patch = {
        id: d.id, sourceId: cid, source: host.source,
        desc: d.desc, intro: d.intro, cover: d.cover, coverUrl: d.coverUrl,
        totalEpisode: d.totalEpisode, episodeCount: d.episodeCount,
        remark: d.remark, onlineDate: d.onlineDate, tags: d.tags,
      };
      if (d.coverTransform) { patch.coverTransform = d.coverTransform; patch.transform = d.coverTransform; }
      return patch;
    } catch (e) { return null; }
  },

  catalogState() { return {}; },
  restoreCatalogState() {},

  lines() {
    const state = readLineState();
    return {
      current: state.current || FALLBACK_LINES[0],
      all: orderedLines(state).slice(0, 20),
      fastest: [],
    };
  },

  // cover 能力：宿主下载 http 封面解密失败后回调，返回解密 data URI。
  // 入参兼容 drama 对象 / 纯字符串两种宿主写法；优先回 coverUrl/poster
  // 里已预解密的图（秒回），没有再现抓现解密。
  coverAddress(drama, sourceId) {
    let cover = "";
    if (typeof drama === "string") cover = drama;
    else if (drama) {
      const fields = [drama.coverUrl, drama.poster, drama.cover];
      for (const f of fields) {
        if (f && String(f).indexOf("data:") === 0) return String(f);
      }
      cover = drama.cover || drama.coverUrl || "";
    }
    if (!cover) {
      try {
        const cached = host.cacheGet("card:" + String(sourceId || ""));
        if (cached) cover = JSON.parse(cached).cover || "";
      } catch (e) { /* 忽略 */ }
    }
    if (!cover) return "";
    if (String(cover).indexOf("data:") === 0) return String(cover);
    try {
      return decryptedCoverDataUri(cover) || coverHttp(cover);
    } catch (e) {
      return coverHttp(cover);
    }
  },
};
