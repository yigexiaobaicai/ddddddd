// 吃瓜爆料网 — 小果影视站源模块（模块 API 2）
// 站点结构：
//   分类/搜索/列表/详情路径、发布页线路发现、两步票据取 HLS 直链、
//   封面 AES-128-CBC 解密。
// 每篇文章 = 一部“剧”，文章内的每段视频 = 一集；纯图文文章在简介里保留正文摘录。
// 模块函数必须同步返回；运行环境不是浏览器也不是 Node（无 fetch/URL/Buffer）。

const SOURCE_NAME = "吃瓜爆料网";
const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

// 发布页（Base64 编码，内含 zz_line 基础域列表）与内置兜底线路
const PUBLISH_URLS = ["https://hlcgw.net", "https://hlcgw.com"];
const FALLBACK_LINES = [
  "https://abandon.ycwfweyd.cc",
  "https://active.ycwfweyd.cc",
  "https://ahead.ycwfweyd.cc",
  "https://center.ycwfweyd.cc",
  "https://hlcgw.com",
  "https://d1a19497sj6xy6.cloudfront.net",
  "https://center.aguvpygm.cc",
  "https://ahead.aguvpygm.cc",
];

// 封面图 pic.hdhwqx.cn 为 AES-128-CBC 加密字节
const COVER_KEY = "f5d965df75336270";
const COVER_IV = "97b60394abc2fbe1";

// 分类：id 用站点 slug（不能含 / | \）
const CATEGORIES = [
  { id: "latest", name: "📰 最新", seg: "" },
  { id: "zxcg", name: "🍉 最新吃瓜", seg: "zxcg" },
  { id: "bkdg", name: "🔥 吃瓜必看", seg: "bkdg" },
  { id: "cgsd", name: "⚡ 吃瓜速递", seg: "cgsd" },
  { id: "dnydsj", name: "🤖 AI短剧", seg: "dnydsj" },
  { id: "meir-dasai", name: "🏆 每日大赛", seg: "meir-dasai" },
  { id: "aimg", name: "🎨 AI魔改", seg: "aimg" },
  { id: "tybg", name: "⭐ 优选投放区", seg: "tybg" },
  { id: "dywh", name: "🌐 网黄专区", seg: "dywh" },
  { id: "mxhl", name: "⭐ 明星网红", seg: "mxhl" },
  { id: "fcb", name: "💥 反差女神", seg: "fcb" },
  { id: "hlzy", name: "🔥 寸止挑战", seg: "hlzy" },
  { id: "cgzy", name: "🎬 名人合集", seg: "cgzy" },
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

const EXCLUDED_SEGS = { lldd:1, onlyfans:1, "91sp":1, xsxy:1, jktp:1 };
const SENSITIVE_RE = /学生|校园|萝莉|偷拍|探花|乱伦|迷奸|强奸|泄密|换脸|未成年|幼女|少女|初中|高中|小学|母子|父女|兄妹|姐弟|师生|厕拍|私拍/;
function isSensitiveTitle(t){ return SENSITIVE_RE.test(String(t||"")); }
function validCategory(category) {
  if (category === "" || category == null) return true;
  if (typeof category === "object") category = category.id || category.category || category.name || "";
  if (category === "all" || category === "全部") return true;
  return CATEGORIES.some((c) => c.id === category);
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
  const out = [];
  if (state.current) out.push(state.current);
  for (const line of state.lines || []) {
    if (out.indexOf(line) < 0) out.push(line);
  }
  for (const line of FALLBACK_LINES) {
    if (out.indexOf(line) < 0) out.push(line);
  }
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
  const encoded = /Base64\.decode\(['"]([A-Za-z0-9+/=]+)['"]\)/.exec(html);
  if (encoded) {
    try {
      const decoded = host.utf8Decode(host.base64Decode(encoded[1]));
      if (decoded && decoded.length > 1000) html = decoded;
    } catch (e) { /* 用原文继续解析 */ }
  }
  // 新版发布页：words.random() + '.基础域.cc' 泛子域名 + amazonLine cloudfront
  const newLines = [];
  const baseRe = /\+\s*['"]\.([a-z0-9-]+\.[a-z]{2,})['"]/g;
  let baseM;
  const seenBase = {};
  while ((baseM = baseRe.exec(html)) !== null) {
    const base = baseM[1].toLowerCase();
    if (seenBase[base]) continue;
    seenBase[base] = 1;
    for (const word of ["ahead", "center", "abandon", "active"]) {
      const u = "https://" + word + "." + base;
      if (newLines.indexOf(u) < 0) newLines.push(u);
    }
  }
  const amazon = /amazonLine\s*=\s*"([^"]+)"/.exec(html);
  if (amazon && /^[a-z0-9.-]+$/i.test(amazon[1])) {
    const u = "https://" + amazon[1].toLowerCase();
    if (newLines.indexOf(u) < 0) newLines.push(u);
  }
  if (newLines.length) {
    const state = { lines: newLines, current: newLines[0], updatedAt: Date.now() };
    writeLineState(state);
    return state;
  }
  const zz = /zz_line\s*=\s*"([^"]+)"/.exec(html);
  const bases = [];
  if (zz) {
    zz[1]
      .replace(/\\n/g, "\n")
      .replace(/\\r/g, "")
      .split(/\r?\n/)
      .forEach((line) => {
        if (line.trim()) bases.push(line.trim());
      });
  }
  const lines = buildLines(bases);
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
    timeoutMs: 7000,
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
  for (let round = 0; round < 2; round++) {
    for (const line of orderedLines(state).slice(0, 6)) {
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

// ---------- 封面（接口2宿主解密） ----------
function hexText(t){ let o=""; for(let i=0;i<t.length;i++){ const h=t.charCodeAt(i).toString(16); o+=(h.length<2?"0":"")+h; } return o; }
const COVER_TRANSFORM={type:"aes",key:COVER_KEY,iv:COVER_IV,keyEncoding:"utf8",ivEncoding:"utf8",mode:"cbc",padding:"pkcs7"};
const COVER_DECRYPT_SPEC={type:"aes-cbc",key:hexText(COVER_KEY),iv:hexText(COVER_IV),padding:"pkcs7"};
function isEncryptedImageUrl(u){ return /\/(upload_01|upload-images|uploads)\//i.test(String(u||"")); }
function attachCover(drama, referer){
  const raw=fixUrl(drama.cover||"");
  drama.cover=raw; drama.coverUrl=raw; drama.poster=raw;
  if(raw && isEncryptedImageUrl(raw)){
    drama.coverTransform=COVER_TRANSFORM; drama.transform=COVER_TRANSFORM;
    drama.coverHeaders={"User-Agent":UA, Referer: referer||FALLBACK_LINES[0]+"/"};
  }
  return drama;
}
function saveCard(cid, card){
  const text=JSON.stringify(card);
  try{host.cacheSet("card:"+cid,text,7*24*3600*1000);}catch(e){}
  try{host.saveState("card:"+cid,text);}catch(e){}
}
function loadCard(cid){
  try{const c=host.cacheGet("card:"+cid); if(c) return JSON.parse(c);}catch(e){}
  try{const c=host.loadState("card:"+cid); if(c) return JSON.parse(c);}catch(e){}
  return null;
}
// ---------- 列表解析 ----------

function parseCards(body, categoryName, line) {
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
    if (isSensitiveTitle(title)) continue;
    seen[cid] = 1;

    let cover = "";
    const encMatch = /[zx]-(?:image|bg)-loader-url=["']([^"']+)["']/i.exec(block);
    if (encMatch && encMatch[1].indexOf("u.thumb") < 0) cover = fixUrl(encMatch[1]);
    if (!cover) {
      const imgMatch = /<img\b[^>]*\bsrc=["']([^"']+)["']/i.exec(block);
      if (imgMatch && imgMatch[1].indexOf("/usr/plugins/tbxw/zw.png") < 0) {
        cover = fixUrl(imgMatch[1]);
      }
    }

    let date = "";
    const dateMatch = /itemprop=["']datePublished["'][^>]*content=["']([^"']+)["']/i.exec(block) ||
      /content=["']([^"']+)["'][^>]*itemprop=["']datePublished["']/i.exec(block);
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
    attachCover(drama, (line || FALLBACK_LINES[0]) + "/");
    items.push(drama);
    saveCard(cid, { title: drama.title, cover, date });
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

function listPage(path, page, categoryName) {
  const result = request(path, null, looksLikeList);
  const items = parseCards(result.body, categoryName, result.line);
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
  const seen = {};
  const boxRe = /id=["']player-box-([0-9a-fA-F]+)["']/g;
  let bm;
  while ((bm = boxRe.exec(body)) !== null) {
    if (seen[bm[1]]) continue;
    seen[bm[1]] = 1;
    videos.push({ idx: videos.length, hash: bm[1], poster: "" });
  }
  if (videos.length) return videos;
  const re = /data-config='([^']+)'/g;
  let m;
  while ((m = re.exec(body)) !== null) {
    const cfg = m[1].replace(/\\\//g, "/");
    const idxMatch = /[?&]idx=(\d+)/.exec(cfg);
    const idx = idxMatch ? parseInt(idxMatch[1], 10) : videos.length;
    if (seen[idx]) continue;
    seen[idx] = 1;
    const posterMatch = /"poster"\s*:\s*"([^"]+)"/.exec(cfg);
    videos.push({ idx, poster: posterMatch ? fixUrl(posterMatch[1]) : "" });
  }
  videos.sort((a, b) => a.idx - b.idx);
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

// 返回解密后图片的 data URI；失败返回空串（宿主回退到原封面地址/占位图）
function decryptedCoverDataUri(coverUrl) {
  const url = fixUrl(coverUrl);
  if (!url) return "";
  const res = host.fetch({
    method: "GET",
    url,
    headers: { "User-Agent": UA, Referer: FALLBACK_LINES[0] + "/" },
    followRedirects: true,
    binary: true,
  });
  const cipher = res && res.body;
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
  return "data:" + coverMime(plain) + ";base64," + host.base64Encode(plain);
}

// 诊断:按 player.php 机制取一次配置,返回各阶段结果
function playerDiag(line, cid, html) {
  const out = [];
  try {
    const players = [];
    const boxRe = /id=["']player-box-([0-9a-fA-F]+)["']/g;
    let bm;
    while ((bm = boxRe.exec(html)) !== null) players.push({ hash: bm[1], enc: "" });
    const encRe = /\|enc\|([0-9a-fA-F]{100,})\|anchor_id\|/g;
    let em; let ei = 0;
    while ((em = encRe.exec(html)) !== null && ei < players.length) { players[ei].enc = em[1]; ei++; }
    out.push("players=" + players.length);
    out.push("enc=" + (players[0] ? players[0].enc.length : 0));
    if (!players.length || !players[0].enc) return out.join(" ");
    const bucket = Math.floor(Date.now() / 1000 / 2000);
    const cfg = fetchOnLine(line, "/player.php?enc=" + players[0].enc + "&anchor_id=" + players[0].hash + "&_=" + bucket,
      { headers: { Referer: line + "/archives/" + cid + "/" } });
    const raw = String(cfg.body || "");
    out.push("cfgLen=" + raw.length);
    const unpacked = unpackPacked(raw).replace(/\\\//g, "/");
    out.push("unpacked=" + (unpacked !== raw ? 1 : 0));
    const found = extractConf(unpacked, raw);
    if (found) {
      const conf = found.conf;
      const linesArr = Array.isArray(conf.lines) ? conf.lines : [];
      out.push("via=" + found.via);
      out.push("b64=" + found.b64len);
      out.push("lines=" + linesArr.length);
      out.push("init=" + (conf.initialLineId || "-"));
      const chosen = linesArr.filter((l) => l && String(l.id) === String(conf.initialLineId))[0] || linesArr[0] || conf.video || null;
      const url = chosen && chosen.url ? String(chosen.url) : "";
      const dom = /^https?:\/\/([^/]+)/.exec(url);
      out.push("urlHost=" + (dom ? dom[1] : (url ? "nonhttp" : "empty")));
      out.push("type=" + (chosen && chosen.type ? chosen.type : "-"));
      out.push("ext=" + (url.split("?")[0].split(".").pop() || "-"));
      if (url) {
        try {
          const probe = host.fetch({ method: "GET", url, headers: { Referer: line + "/archives/" + cid + "/", "User-Agent": UA }, followRedirects: true });
          const pbody = String((probe && probe.body) || "");
          out.push("probe=" + (probe && probe.status ? probe.status : "?") + "/" + pbody.length);
          out.push("head=" + pbody.slice(0, 30).replace(/\s+/g, " "));
          const segLines = pbody.split("\n").filter((l) => l && l[0] !== "#");
          out.push("segs=" + segLines.length);
          if (segLines.length) {
            const sd = /^https?:\/\/([^/]+)/.exec(segLines[0].trim());
            out.push("segHost=" + (sd ? sd[1] : "relative"));
            out.push("segExt=" + (segLines[0].trim().split("?")[0].split(".").pop() || "-"));
          }
          const keyM = /#EXT-X-KEY:METHOD=([^,]+)(?:,URI="([^"]+)")?/.exec(pbody);
          if (keyM) {
            const kd = keyM[2] ? /^https?:\/\/([^/]+)/.exec(keyM[2]) : null;
            out.push("key=" + keyM[1]);
            out.push("keyHost=" + (kd ? kd[1] : (keyM[2] ? "relative" : "none")));
          } else out.push("key=none");
          if (segLines.length) {
            try {
              const segUrl = segLines[0].trim();
              const sp = host.fetch({ method: "GET", url: segUrl, headers: { Referer: line + "/archives/" + cid + "/", "User-Agent": UA, Range: "bytes=0-1023" }, followRedirects: true, binary: true });
              out.push("segProbe=" + (sp && sp.status ? sp.status : "?") + "/" + (sp && sp.body ? sp.body.length : 0));
            } catch (eSeg) {
              out.push("segProbeErr=" + (eSeg && eSeg.message ? eSeg.message : String(eSeg)));
            }
          }
        } catch (eProbe) {
          out.push("probeErr=" + (eProbe && eProbe.message ? eProbe.message : String(eProbe)));
        }
      }
    } else {
      const ci = unpacked.indexOf("config");
      out.push("cfgIdx=" + ci);
      if (ci >= 0) out.push("snip=" + unpacked.slice(Math.max(0, ci - 40), ci + 80).replace(/\s+/g, " "));
      const di = unpacked.indexOf("dplayer");
      out.push("dpIdx=" + di);
      if (di >= 0 && ci < 0) out.push("snip=" + unpacked.slice(Math.max(0, di - 40), di + 120).replace(/\s+/g, " "));
    }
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
    if (titleTag) title = cleanText(titleTag[1]).replace(/\s*-\s*(黑料吃瓜网|吃瓜爆料网)\s*$/, "");
    if (!title) {
      const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(body);
      if (h1) title = cleanText(h1[1]);
    }

    const card = loadCard(cid);
    if (!title && card) title = card.title || "";
    if (!title) title = "吃瓜爆料文章 " + cid;

    // 详情封面只用列表卡片图（落盘）；og:image 是 expose.eisees.com 带 auth 的
    // 占位/过期地址，不在白名单，宿主拿它覆盖卡片封面后列表也变空白，绝不用。
    let cover = (card && card.cover) || "";
    if (!cover) {
      const enc = /[zx]-(?:image|bg)-loader-url=["']([^"']+)["']/gi;
      let em;
      while ((em = enc.exec(body)) !== null) {
        if (em[1].indexOf("u.thumb") > -1) continue;
        cover = fixUrl(em[1], line);
        if (cover) break;
      }
    }

    let date = card && card.date ? card.date : "";
    const dateMatch = /itemprop=["']datePublished["'][^>]*content=["']([^"']+)["']/i.exec(body);
    if (dateMatch) date = dateMatch[1].slice(0, 10);

    let categoryName = "";
    const catMatch = /\/category\/([a-z0-9]+)\//i.exec(body);
    if (catMatch) {
      const cat = CATEGORIES.filter((c) => c.seg === catMatch[1])[0];
      if (cat) categoryName = cat.name.replace(/^\S+\s/, "");
    }

    if (catMatch && EXCLUDED_SEGS[catMatch[1]]) throw new Error("该分类不提供");
    if (isSensitiveTitle(title)) throw new Error("该条目不提供");
    const videos = parseVideos(body);
    const desc = articleText(body);
    const pageUrl = line + "/archives/" + cid + "/";

    const chapters = videos.length
      ? videos.map((video, i) => ({
          id: host.chapterId(cid, String(video.idx)),
          source: host.source,
          title: videos.length > 1 ? "视频 " + (i + 1) : "正片",
          currentEpisode: video.idx + 1,
          videoUrl: "hlcgw-play://" + cid + "/" + video.idx,
          pageUrl,
          referer: pageUrl,
        }))
      : [
          {
            id: host.chapterId(cid, "0"),
            source: host.source,
            title: "图文（暂无视频）",
            currentEpisode: 1,
            videoUrl: "hlcgw-play://" + cid + "/0",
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
      cover,
      coverUrl: cover,
      channelName: SOURCE_NAME,
      categoryName,
      remark: videos.length ? videos.length + " 段视频" : "图文",
      onlineDate: date,
      tags: categoryName ? [categoryName] : [],
      totalEpisode: chapters.length,
      episodeCount: chapters.length,
    };
    attachCover(drama, pageUrl);
    if (cover) saveCard(cid, { title: drama.title, cover, date });
    return { drama, chapters };
  },

  resolveMedia(task) {
    const dramaId = String((task && task.dramaId) || "");
    const prefix = host.source + ":";
    const cid = dramaId.indexOf(prefix) === 0 ? dramaId.slice(prefix.length) : dramaId;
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

    // 1) 文章页 player-box + 打包脚本里的 enc 参数 -> /player.php 取播放配置
    try {
      const page = request("/archives/" + cid + "/", null, looksLikeArticle);
      const html = page.body;
      const players = [];
      const boxRe = /id=["']player-box-([0-9a-fA-F]+)["']/g;
      let bm;
      while ((bm = boxRe.exec(html)) !== null) players.push({ hash: bm[1], enc: "" });
      const encRe = /\|enc\|([0-9a-fA-F]{100,})\|anchor_id\|/g;
      let em; let ei = 0;
      while ((em = encRe.exec(html)) !== null && ei < players.length) {
        players[ei].enc = em[1];
        ei++;
      }
      const player = players[idx] || players[0];
      if (player && player.enc) {
        const bucket = Math.floor(Date.now() / 1000 / 2000);
        const cfg = fetchOnLine(
          page.line,
          "/player.php?enc=" + player.enc + "&anchor_id=" + player.hash + "&_=" + bucket,
          { headers: { Referer: page.line + "/archives/" + cid + "/" } }
        );
        const cfgText = unpackPacked(String(cfg.body || "")).replace(/\\\//g, "/");
        let direct = null;
        const found = extractConf(cfgText, String(cfg.body || ""));
        if (found) {
          const conf = found.conf;
          const linesArr = Array.isArray(conf.lines) ? conf.lines : [];
          const chosen = linesArr.filter((l) => l && String(l.id) === String(conf.initialLineId))[0]
            || linesArr[0] || conf.video || null;
          if (chosen && chosen.url) direct = [String(chosen.url)];
        }
        if (!direct) {
          direct =
            /https?:\/\/[^"'\s\\<>]+\.m3u8[^"'\s\\<>]*/i.exec(cfgText) ||
            /https?:\/\/[^"'\s\\<>]+\.mp4[^"'\s\\<>]*/i.exec(cfgText);
        }
        if (direct) {
          // 直给播放器，不走 prepareWebMedia 预抓（清单域名 orwebn.cn、
          // 分片/密钥域名 mkimfs.cn 均已在 manifest 白名单）
          const media = {
            url: direct[0],
            type: direct[0].toLowerCase().indexOf(".m3u8") > -1 ? "hls" : undefined,
            referer: page.line + "/archives/" + cid + "/",
            headers: { Referer: page.line + "/archives/" + cid + "/", "User-Agent": UA },
            parser: false,
          };
          if (media.type === "hls" && host.prepareWebMedia) {
            try { return host.prepareWebMedia(media, SOURCE_NAME); } catch (e) { return media; }
          }
          return media;
        }
      }
      const plain = html.replace(/\\\//g, "/");
      const direct2 =
        /https?:\/\/[^"'\s\\<>]+\.m3u8[^"'\s\\<>]*/i.exec(plain) ||
        /https?:\/\/[^"'\s\\<>]+\.mp4[^"'\s\\<>]*/i.exec(plain);
      if (direct2) {
        return {
          url: direct2[0],
          type: direct2[0].toLowerCase().indexOf(".m3u8") > -1 ? "hls" : undefined,
          referer: page.line + "/archives/" + cid + "/",
          headers: { Referer: page.line + "/archives/" + cid + "/", "User-Agent": UA },
          parser: false,
        };
      }
    } catch (e) { /* 继续票据协议 */ }

    // 2) 两步票据协议（同类站通用）
    let state = readLineState();
    let lastError = null;
    for (let round = 0; round < 2; round++) {
      for (const line of orderedLines(state)) {
        try {
          const url = resolveOnLine(line, cid, idx);
          if (state.current !== line) {
            state = { lines: state.lines, current: line, updatedAt: state.updatedAt || 0 };
            writeLineState(state);
          }
          const media = {
            url,
            type: "hls",
            referer: line + "/archives/" + cid + "/",
            headers: { Referer: line + "/archives/" + cid + "/", "User-Agent": UA },
          };
          return media;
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
    // 3) 网页媒体兜底：把文章页交给宿主提取
    const pageUrl = FALLBACK_LINES[0] + "/archives/" + cid + "/";
    if (host.prepareWebMedia) {
      return host.prepareWebMedia({ url: pageUrl, referer: FALLBACK_LINES[0] + "/" }, SOURCE_NAME);
    }
    throw new Error(
      "该视频直链获取失败（可能为纯图文或直链已失效），请退出重进详情重试" +
        (lastError && lastError.message ? "（" + lastError.message + "）" : "")
    );
  },

  coverDecrypt(address) {
    const text = typeof address === "string" ? address
      : String((address && (address.url || address.cover || address.address)) || "");
    if (!/^https?:\/\//i.test(text)) return null;
    if (!isEncryptedImageUrl(text)) return null;
    return COVER_DECRYPT_SPEC;
  },
  coverAddress(drama, sourceId) {
    const cover = (drama && (drama.coverUrl || drama.cover)) ||
      ((loadCard(String(sourceId||""))||{}).cover || "");
    return cover ? fixUrl(cover) : "";
  },
};
