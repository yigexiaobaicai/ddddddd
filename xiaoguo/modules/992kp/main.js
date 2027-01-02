// 992KP快乐看片 — 小果影视站源模块（模块 API 1）
// 当前线路 992.992kp746.com:8443 / fp0.992kp746.com:7443（2026-12-22 实测）；
// 发布页 992kp2028.com/index_fby_jump.html 经 sigojs.com/getIp2.php
// 双重 base64 解码得当前线路，线路全挂时自动抓取换线。
// 页面整页编码：字符替换表 + base64 + XOR 16 位 key，插件内解码。
// 封面：kp-i26919.com + /Uploads/...webp 直链直接给 cover。
// 播放：播放页 u2_initPlayer 给 mp4("/路径.m3u8")，普通线路
// kp-p*.com 免签名直拉清单（实测 200），另备签名线路走 sign API。
// 分类保留 13 个；排除自拍隐摄（偷拍）、图片、小说、微涩（未知）。
// 详情简介显示更新日期。

const SOURCE_NAME = "992KP快乐看片";
const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const DEFAULT_HOSTS = [
  "https://992.992kp746.com:8443",
  "https://fp0.992kp746.com:7443",
  "https://fby19.992kp746.com:7443",
];
const IMG_HOST = "https://kp-i26919.com";
const PLAY_HOSTS = [
  "https://kp-p26101.com",
  "https://kp-p26333.com",
  "https://kp-p26502.com",
  "https://kp-p26888.com",
];
const SIGN_APIS = [
  "https://s1.huirui68.com/api/cdn/sign",
  "https://2ply0527cngbyyfqc3pkxjg7.jinanrqz.com/api/cdn/sign",
];
const CATEGORIES = [
  ["latest", "最新"], ["60", "国产"], ["110", "亚洲精品"],
  ["100", "S级女优"], ["101", "成人动漫"], ["62", "欧美巨龙"],
  ["111", "熟女人妻"], ["112", "美颜巨乳"], ["113", "颜射吃精"],
  ["114", "丝袜制服"], ["90", "换妻游戏"], ["91", "网红主播"],
  ["109", "经典三级"],
].map(([id, name]) => ({ id: id === "latest" ? "latest" : "c" + id, num: id, name }));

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
  stateCache = {
    hosts: Array.isArray(s.hosts) && s.hosts.length ? s.hosts : DEFAULT_HOSTS.slice(),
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
    timeoutMs: timeoutMs || 8000,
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

// ---------- base64 / utf8 解码（不依赖 atob） ----------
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
  if (s.indexOf("/Html-enc/") > -1 && s.length > 5000 && !/var \w+="[A-Za-z0-9+/=]{500,}";/.test(s)) return s;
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

// 发布页抓当前线路：sigojs.com/getIp2.php 双重 base64
function discoverHosts() {
  const found = [];
  try {
    const jump = httpGet("https://992kp2028.com/index_fby_jump.html", null, 6000);
    const bases = [];
    const re = /"(https:\/\/[a-zA-Z0-9.-]+)\/?"/g;
    let m;
    while ((m = re.exec(jump)) !== null) {
      if (m[1].indexOf("992kp2028") < 0 && bases.indexOf(m[1]) < 0) bases.push(m[1]);
    }
    if (!bases.length) bases.push("https://sigojs.com");
    for (const base of bases) {
      try {
        const enc = httpGet(base + "/getIp2.php", "https://992kp2028.com/", 6000).trim();
        const step1 = utf8Decode(b64Bytes(enc)).replace("DLHkNk958mvZEEq5", "");
        const ym = utf8Decode(b64Bytes(step1)).replace("QRQEfZdKybvsRw82", "").trim();
        if (/^[a-zA-Z0-9.-]+(?::\d+)?$/.test(ym)) {
          found.push("https://" + ym);
          // 同基础域换常用子域前缀兜底
          const dm = ym.replace(/^[^.]+\./, "");
          found.push("https://fp0." + dm.replace(/:\d+$/, "") + ":7443");
          break;
        }
      } catch (e) { /* 试下一个 */ }
    }
  } catch (e) { /* 忽略 */ }
  return found;
}

function fetchPage(path, validate) {
  const st = loadState();
  const diag = [];
  const tried = {};
  const attempt = (hosts) => {
    for (const h of hosts) {
      if (tried[h]) continue;
      tried[h] = 1;
      const variants = [
        { tag: "std", url: h + path },
        { tag: "bust", url: h + path + (path.indexOf("?") > -1 ? "&" : "?") + "_=" + Date.now() },
      ];
      for (const v of variants) {
        try {
          const r = httpGetRaw(v.url, h + "/", 8000);
          const html = (!r.blocked && r.status >= 200 && r.status < 300 && !r.gzip)
            ? decodeEncPage(r.body) : "";
          const ok = html.length > 1000 && (!validate || validate(html));
          diag.push(v.tag + ":" + (r.blocked ? "blocked" : r.status) + "/" + r.body.length + (r.gzip ? "/gzip" : ""));
          if (ok) {
            if (st.hosts[0] !== h) {
              st.hosts = [h].concat(st.hosts.filter((x) => x !== h));
              saveState();
            }
            return { host: h, html };
          }
        } catch (e) {
          diag.push(v.tag + ":err-" + String(e && e.name || "Error"));
        }
      }
    }
    return null;
  };
  let got = attempt(st.hosts);
  if (!got) {
    const fresh = discoverHosts();
    if (fresh.length) {
      st.hosts = fresh.concat(st.hosts.filter((x) => fresh.indexOf(x) < 0));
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
  const re = /<a[^>]+href="\/Html-enc\/(\d+)\/(\d+)\.html"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const cat = m[1], vid = m[2], inner = m[3];
    if (seen[vid]) continue;
    const titleM = /<p[^>]*>([\s\S]*?)<\/p>/i.exec(inner);
    const title = titleM ? clean(titleM[1]) : "";
    if (!title || title.length < 2) continue;
    const imgM = /get_img_url\("([^"]+)"\)/.exec(inner);
    const cover = imgM ? IMG_HOST + imgM[1] : "";
    const dateM = /(\d{4}-\d{2}-\d{2})/.exec(inner);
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

function listPath(cat, p) {
  if (cat.num === "latest") return "/index-enc.html";
  return p <= 1 ? "/Html-enc/" + cat.num + "/" : "/Html-enc/" + cat.num + "/index-" + p + ".html";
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
      got = fetchPage(listPath(cat, p), (h) => h.indexOf("/Html-enc/") > -1);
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
      hasMore: cat.num !== "latest" && items.length >= 10,
    };
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    const hits = [];
    const seen = {};
    for (const cat of CATEGORIES.slice(1, 7)) {
      try {
        const got = fetchPage(listPath(cat, 1), (h) => h.indexOf("/Html-enc/") > -1);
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
    if (!m) throw new Error(SOURCE_NAME + "影片 ID 无效");
    const page = fetchPage("/Html-enc/" + m[1] + "/" + m[2] + ".html",
      (h) => h.indexOf("play-" + m[2]) > -1 || h.indexOf("更新") > -1);
    const html = page.html;
    const titleM = /<title>([\s\S]*?)<\/title>/i.exec(html);
    let title = titleM ? clean(titleM[1]).replace(/高清在线观看.*$/, "").replace(/[-－]992KP.*$/, "") : "";
    const dateM = /更新[时间時間][：:]\s*(\d{4}-\d{2}-\d{2})/.exec(html);
    let date = dateM ? dateM[1] : "";
    const imgM = /get_img_url\("([^"]+)"\)/.exec(html);
    let cover = imgM ? IMG_HOST + imgM[1] : "";
    const saved = loadState().cards[sid];
    if (saved) {
      if (!title) title = saved.title || "";
      if (!cover) cover = saved.cover || "";
      if (!date) date = saved.date || "";
    }

    // 播放页取 mp4("/路径.m3u8")
    const play = fetchPage("/Html-enc/player/play-" + m[2] + "-0-1.html",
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
    const chapters = [
      {
        id: host.chapterId(sid, "0"), source: host.source, title: "线路一",
        currentEpisode: 1, videoUrl: PLAY_HOSTS[0] + playPath,
        pageUrl: page.host + "/Html-enc/" + m[1] + "/" + m[2] + ".html",
        referer: page.host + "/",
      },
      {
        id: host.chapterId(sid, "1"), source: host.source, title: "线路二",
        currentEpisode: 2, videoUrl: PLAY_HOSTS[1] + playPath,
        pageUrl: page.host + "/Html-enc/" + m[1] + "/" + m[2] + ".html",
        referer: page.host + "/",
      },
      {
        id: host.chapterId(sid, "2"), source: host.source, title: "签名线路",
        currentEpisode: 3, videoUrl: "sign:" + playPath,
        pageUrl: page.host + "/Html-enc/" + m[1] + "/" + m[2] + ".html",
        referer: page.host + "/",
      },
    ];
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
          const body = httpGet(api + "?path=" + encodeURIComponent(path), loadState().hosts[0] + "/", 8000);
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
      referer: loadState().hosts[0] + "/",
      headers: { "User-Agent": UA },
      parser: false,
    };
  },
};
