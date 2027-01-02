// 91JQ就要激情 — 小果影视站源模块（模块 API 1）
// 线路：91jq366.com 明文 /Html/、91jq.tv 与 *.jqss30.com:18888 编码 /Html-enc/
// （整页字符替换+base64+XOR16位key，插件内解码，2026-12-23 实测）。
// 发布页 www.jqdizhi234.com 的 /get_dm.php 双重 base64 解码得当前线路，
// 线路全挂时自动抓取换线。
// 封面 jqtu26139.com webp 直链（cover/coverUrl/poster 全 http，官方二改兼顾）；
// 播放 jqbo*.com m3u8 免签名三线路 + 签名线路（sign API）。
// 分类保留 16 个；排除开放00后(93)、秘爱小说(84)，被排除条目列表阶段过滤。
// 详情简介显示更新日期。

const SOURCE_NAME = "91JQ就要激情";
const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
// enc=true 走 /Html-enc/，false 走明文 /Html/
const DEFAULT_HOSTS = [
  { h: "https://91jq366.com", enc: false },
  { h: "https://ch262170.jqss30.com:18888", enc: true },
  { h: "https://91jq.tv", enc: true },
];
const IMG_HOST = "https://jqtu26139.com";
const PLAY_HOSTS = [
  "https://jqbo26111.com",
  "https://jqbo26333.com",
  "https://jqbo26606.com",
];
const SIGN_APIS = [
  "https://1ply-s1.jlgs0854.com/api/cdn/sign",
  "https://1ply0428xpvw6xwbp23jyqeiydc1.jmwkyl.com/api/cdn/sign",
];
const CATEGORIES = [
  ["latest", "最新"], ["60", "国产精品"], ["94", "中文字幕"],
  ["100", "S级女优"], ["62", "欧美激情"], ["101", "成人动漫"],
  ["89", "独家镜头"], ["87", "夫妻同房"], ["91", "网红主播"],
  ["88", "手机视频"], ["109", "经典三级"], ["112", "美颜巨乳"],
  ["113", "颜射吃精"], ["111", "熟女人妻"], ["114", "丝袜制服"],
  ["90", "换妻游戏"],
].map(([id, name]) => ({ id: id === "latest" ? "latest" : "c" + id, num: id, name }));
const EXCLUDED_CATS = { "93": 1, "84": 1 };
const TITLE_BLOCK = /偷拍|探花|学生|校园|萝莉|乱伦|迷奸|强奸|下药|破处|00后|未成年|私拍泄密|老师|处女|少女/;

function truncate(text, limit) {
  const s = String(text == null ? "" : text).trim();
  const chars = Array.from(s);
  return chars.length <= limit ? s : chars.slice(0, limit).join("") + "…";
}
function clean(s) {
  return String(s == null ? "" : s)
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim();
}

// ---------- 持久状态 ----------
let stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  let s = {};
  try {
    const raw = host.loadState("state");
    if (raw) s = JSON.parse(raw) || {};
  } catch (e) { /* 忽略 */ }
  const hosts = Array.isArray(s.hosts) && s.hosts.length && s.hosts[0] && s.hosts[0].h
    ? s.hosts : DEFAULT_HOSTS.slice();
  stateCache = {
    hosts,
    cards: s.cards && typeof s.cards === "object" ? s.cards : {},
  };
  return stateCache;
}
function saveState() {
  try { host.saveState("state", JSON.stringify(stateCache)); } catch (e) { /* 忽略 */ }
}

// ---------- 请求 ----------
function httpGetRaw(url, referer, timeoutMs) {
  const headers = { "User-Agent": UA, Accept: "*/*", "Accept-Encoding": "identity" };
  if (referer) headers.Referer = referer;
  const res = host.fetch({
    method: "GET", url, headers, followRedirects: true,
    timeoutMs: timeoutMs || 6000,
  });
  const body = res && res.body != null ? String(res.body) : "";
  const status = res && typeof res.status === "number" ? res.status : 0;
  const gzip = body.length > 2 && body.charCodeAt(0) === 0x1f && body.charCodeAt(1) === 0x8b;
  return { body, status, blocked: !!(res && res.blocked), gzip };
}
function httpGet(url, referer, timeoutMs) {
  const r = httpGetRaw(url, referer, timeoutMs);
  if (r.blocked) throw new Error("请求被拦截（域名未声明？）");
  if (r.status && (r.status < 200 || r.status >= 300)) throw new Error("HTTP " + r.status);
  return r.body;
}

// ---------- base64 / utf8 解码 ----------
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function b64Bytes(s) {
  const out = [];
  let buf = 0, bits = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charAt(i);
    if (c === "=") break;
    const v = B64.indexOf(c);
    if (v < 0) continue;
    buf = (buf << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 0xff); }
  }
  return out;
}
function utf8Decode(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i];
    if (b < 0x80) { out += String.fromCharCode(b); i++; }
    else if (b >= 0xc0 && b < 0xe0 && i + 1 < bytes.length) {
      out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f)); i += 2;
    } else if (b >= 0xe0 && b < 0xf0 && i + 2 < bytes.length) {
      out += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f)); i += 3;
    } else if (b >= 0xf0 && i + 3 < bytes.length) {
      const cp = ((b & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f);
      const v = cp - 0x10000;
      out += String.fromCharCode(0xd800 + (v >> 10), 0xdc00 + (v & 0x3ff)); i += 4;
    } else { i++; }
  }
  return out;
}

// 整页编码解码：var blob="..."; var key="16位"; var map={...};
function decodeEncPage(html) {
  const s = String(html || "");
  const blobM = /var \w+="([A-Za-z0-9+/=]{500,})";/.exec(s);
  const keyM = /var \w+="([^"]{8,32})";\s*var \w+=\{/.exec(s);
  const mapM = /var \w+=(\{[\s\S]*?\});/.exec(s);
  if (!blobM || !keyM || !mapM) return s;
  let map;
  try { map = JSON.parse(mapM[1]); } catch (e) { return s; }
  let b64 = "";
  for (let i = 0; i < blobM[1].length; i++) {
    const c = blobM[1].charAt(i);
    b64 += map[c] || c;
  }
  const raw = b64Bytes(b64);
  const key = keyM[1];
  const dec = raw.map((b, i) => b ^ key.charCodeAt(i % key.length));
  return utf8Decode(dec);
}

// 发布页抓当前线路：jqdizhi234.com/get_dm.php 双重 base64（盐见 jm.js jjmm）
function discoverHosts() {
  const found = [];
  for (const base of ["https://www.jqdizhi234.com", "https://91jq366.com"]) {
    try {
      const enc = httpGet(base + "/get_dm.php", base + "/", 6000).trim();
      const step1 = utf8Decode(b64Bytes(enc)).replace("UMNNtgrUTUeUSEHT", "");
      const ym = utf8Decode(b64Bytes(step1)).replace("MP7goNfyl0IMG8DR", "").trim();
      if (/^[a-zA-Z0-9.-]+(?::\d+)?$/.test(ym)) {
        found.push({ h: "https://" + ym, enc: true });
        break;
      }
    } catch (e) { /* 试下一个 */ }
  }
  return found;
}

// pathFor(enc) 给出该线路的路径；总预算约 14 秒，当前线路排最前
function fetchPage(pathFor, validate) {
  const st = loadState();
  const diag = [];
  const tried = {};
  const deadline = Date.now() + 14000;
  const attempt = (hosts) => {
    for (const entry of hosts) {
      if (tried[entry.h] || Date.now() > deadline) continue;
      tried[entry.h] = 1;
      const path = pathFor(entry.enc);
      const variants = [
        { tag: "std", url: entry.h + path },
        { tag: "bust", url: entry.h + path + (path.indexOf("?") > -1 ? "&" : "?") + "_=" + Date.now() },
      ];
      for (const v of variants) {
        if (Date.now() > deadline) break;
        try {
          const r = httpGetRaw(v.url, entry.h + "/", 6000);
          const html = (!r.blocked && r.status >= 200 && r.status < 300 && !r.gzip)
            ? decodeEncPage(r.body) : "";
          const ok = html.length > 1000 && (!validate || validate(html));
          diag.push(v.tag + ":" + (r.blocked ? "blocked" : r.status) + "/" + r.body.length + (r.gzip ? "/gzip" : ""));
          if (ok) {
            if (st.hosts[0].h !== entry.h) {
              st.hosts = [entry].concat(st.hosts.filter((x) => x.h !== entry.h));
              saveState();
            }
            return { host: entry.h, enc: entry.enc, html };
          }
          if (!r.gzip && r.status >= 200 && r.status < 300) break; // 内容不对换线路，不必 bust
        } catch (e) {
          diag.push(v.tag + ":err-" + String(e && e.name || "Error"));
        }
      }
    }
    return null;
  };
  let got = attempt(st.hosts);
  if (!got && Date.now() < deadline) {
    const fresh = discoverHosts();
    if (fresh.length) {
      st.hosts = fresh.concat(st.hosts.filter((x) => fresh.every((f) => f.h !== x.h)));
      saveState();
      got = attempt(fresh);
    }
  }
  if (!got) throw new Error(SOURCE_NAME + "站点打不开 [" + diag.join(" ") + "]");
  return got;
}

// ---------- 列表解析 ----------
function parseList(html) {
  const items = [];
  const seen = {};
  const re = /<a[^>]+href="\/(?:Html-enc|Html)\/(\d+)\/(\d+)\.html"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const cat = m[1], vid = m[2], inner = m[3];
    if (seen[vid] || EXCLUDED_CATS[cat]) continue;
    const titleM = /<h3[^>]*>([\s\S]*?)<\/h3>/i.exec(inner) ||
      /<p[^>]*>([\s\S]*?)<\/p>/i.exec(inner);
    const title = titleM ? clean(titleM[1]) : "";
    if (!title || title.length < 2 || TITLE_BLOCK.test(title)) continue;
    const imgM = /get_local\("([^"]+)"\)/.exec(inner) ||
      /get_img_url\("([^"]+)"\)/.exec(inner);
    const cover = imgM ? IMG_HOST + imgM[1] : "";
    const dateM = /movie_date">(\d{4}-\d{2}-\d{2})/.exec(inner) ||
      /(\d{4}-\d{2}-\d{2})/.exec(inner);
    seen[vid] = 1;
    items.push({ cat, vid, title, cover, date: dateM ? dateM[1] : "" });
  }
  return items;
}

function itemToDrama(it, categoryName) {
  const sourceId = it.cat + "/" + it.vid;
  const drama = {
    id: host.dramaId(sourceId),
    source: host.source,
    sourceId,
    title: truncate(it.title, 512),
    name: truncate(it.title, 512),
    desc: "",
    intro: "",
    cover: it.cover || "",
    coverUrl: it.cover || "",
    poster: it.cover || "",
    channelName: SOURCE_NAME,
    categoryName: categoryName || "",
    remark: it.date || "",
    totalEpisode: 1,
  };
  if (it.cover) {
    const st = loadState();
    st.cards[sourceId] = { title: drama.title, cover: it.cover, date: it.date || "" };
    const keys = Object.keys(st.cards);
    if (keys.length > 120) delete st.cards[keys[0]];
    saveState();
  }
  return drama;
}

function listPathFor(cat, p) {
  return (enc) => {
    const seg = enc ? "Html-enc" : "Html";
    if (cat.num === "latest") return enc ? "/index-enc.html" : "/index.html";
    return p <= 1 ? "/" + seg + "/" + cat.num + "/"
      : "/" + seg + "/" + cat.num + "/index-" + p + ".html";
  };
}

// ---------- 模块导出 ----------
function validCategory(category) {
  if (category == null || category === "") return true;
  const key = String(category).trim();
  return CATEGORIES.some((c) => c.id === key || c.num === key || c.name === key);
}

module.exports = {
  validCategory,

  categories() {
    return CATEGORIES.map((c) => ({ id: c.id, name: c.name }));
  },

  catalogPage(page, category) {
    const p = Math.max(1, Number(page) || 1);
    let key = category;
    if (key && typeof key === "object") key = key.id || key.name || "";
    key = String(key == null ? "" : key).trim();
    const cat = CATEGORIES.filter((c) =>
      c.id === key || c.num === key || c.name === key)[0] || CATEGORIES[0];
    let got;
    try {
      got = fetchPage(listPathFor(cat, p),
        (h) => h.indexOf("/Html-enc/") > -1 || h.indexOf("/Html/") > -1);
    } catch (e) {
      return {
        items: [{
          id: host.dramaId(cat.num + "/0"),
          source: host.source,
          sourceId: cat.num + "/0",
          title: "[分类" + cat.name + "加载失败：" + String(e && e.message || e).slice(0, 80) + "]",
          name: "[诊断] 分类加载失败",
          cover: "", remark: "", totalEpisode: 1,
        }],
        hasMore: false,
      };
    }
    const items = parseList(got.html);
    return {
      items: items.map((it) => itemToDrama(it, cat.name)),
      hasMore: cat.num !== "latest" && items.length >= 8,
    };
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    const hits = [];
    const seen = {};
    for (const cat of CATEGORIES.slice(1, 8)) {
      try {
        const got = fetchPage(listPathFor(cat, 1),
          (h) => h.indexOf("/Html-enc/") > -1 || h.indexOf("/Html/") > -1);
        for (const it of parseList(got.html)) {
          if (seen[it.vid]) continue;
          if (it.title.indexOf(kw) > -1) { seen[it.vid] = 1; hits.push(it); }
        }
      } catch (e) { /* 跳过 */ }
      if (hits.length >= 30) break;
    }
    return { items: hits.map((it) => itemToDrama(it, "")), hasMore: false };
  },

  detail(sourceId) {
    const sid = String(sourceId || "").trim();
    const m = /^(\d+)\/(\d+)$/.exec(sid);
    if (!m || m[2] === "0") throw new Error(SOURCE_NAME + "影片 ID 无效，请返回列表刷新");
    if (EXCLUDED_CATS[m[1]]) throw new Error("该内容属于不提供的分类，请换一篇");
    const page = fetchPage(
      (enc) => "/" + (enc ? "Html-enc" : "Html") + "/" + m[1] + "/" + m[2] + ".html",
      (h) => h.indexOf("play-" + m[2]) > -1 || h.indexOf("更新") > -1);
    const html = page.html;
    const titleM = /<title>([\s\S]*?)<\/title>/i.exec(html);
    let title = titleM ? clean(titleM[1]).replace(/高清在线观看.*$/, "").replace(/[-－]91JQ.*$/, "") : "";
    if (TITLE_BLOCK.test(title)) throw new Error("该内容属于不提供的分类，请换一篇");
    const dateM = /更新[时间時間][：:]\s*(\d{4}-\d{2}-\d{2})/.exec(html);
    let date = dateM ? dateM[1] : "";
    const imgM = /get_local\("([^"]+)"\)/.exec(html);
    let cover = imgM ? IMG_HOST + imgM[1] : "";
    const saved = loadState().cards[sid];
    if (saved) {
      if (!title) title = saved.title || "";
      if (!cover) cover = saved.cover || "";
      if (!date) date = saved.date || "";
    }

    const play = fetchPage(
      (enc) => "/" + (enc ? "Html-enc" : "Html") + "/player/play-" + m[2] + "-0-1.html",
      (h) => h.indexOf("u2_initPlayer") > -1 || h.indexOf(".m3u8") > -1);
    const pm = /mp4\("([^"]+\.m3u8)"\)/.exec(play.html) ||
      /u2_initPlayer\([^)]*'([^']+\.m3u8)'/.exec(play.html);
    if (!pm) throw new Error(SOURCE_NAME + "未找到播放地址，请刷新重试");
    const playPath = pm[1].charAt(0) === "/" ? pm[1] : "/" + pm[1];
    if (!date) {
      const dm = /\/(20\d\d)(\d\d)(\d\d)\//.exec(playPath);
      if (dm) date = dm[1] + "-" + dm[2] + "-" + dm[3];
    }
    const desc = date ? "更新：" + date : "";
    const pageUrl = page.host + "/" + (page.enc ? "Html-enc" : "Html") +
      "/" + m[1] + "/" + m[2] + ".html";
    const chapters = PLAY_HOSTS.map((ph, i) => ({
      id: host.chapterId(sid, String(i)), source: host.source,
      title: "线路" + (i + 1), currentEpisode: i + 1,
      videoUrl: ph + playPath, pageUrl, referer: page.host + "/",
    }));
    chapters.push({
      id: host.chapterId(sid, "3"), source: host.source, title: "签名线路",
      currentEpisode: 4, videoUrl: "sign:" + playPath,
      pageUrl, referer: page.host + "/",
    });
    const drama = {
      id: host.dramaId(sid),
      source: host.source,
      sourceId: sid,
      title: truncate(title || sid, 512),
      name: truncate(title || sid, 512),
      desc,
      intro: desc,
      cover,
      coverUrl: cover,
      poster: cover,
      channelName: SOURCE_NAME,
      categoryName: "",
      remark: date,
      totalEpisode: chapters.length,
      episodeCount: chapters.length,
    };
    return { drama, chapters };
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    let url = String(chapter.videoUrl || "");
    if (url.indexOf("sign:") === 0) {
      const path = url.slice(5);
      let signed = "";
      for (const api of SIGN_APIS) {
        try {
          const body = httpGet(api + "?path=" + encodeURIComponent(path),
            loadState().hosts[0].h + "/", 6000);
          const data = JSON.parse(body);
          if (data && data.url) { signed = data.url; break; }
        } catch (e) { /* 试下一个 */ }
      }
      url = signed || (PLAY_HOSTS[2] + path);
    }
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "播放地址无效，请刷新详情");
    return {
      url,
      type: /\.m3u8(?:$|[?#&])/i.test(url) ? "hls" : undefined,
      referer: loadState().hosts[0].h + "/",
      headers: { "User-Agent": UA },
      parser: false,
    };
  },
};
