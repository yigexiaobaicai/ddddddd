// 618精品 — 小果影视站源模块（模块 API 1）
// v1.1.2: 移除一区空分类(精品三区/动漫中字/日本无码/中文字幕/国产传媒
// 站方无内容); 五/八/九区 cloudfront 清单只有广告段, 真实清单在
// 6180011.xyz/m3u8/...; 六区 qrtuv 403, 真实清单 6180011.xyz/dddd/...;
// 加密封面只 XOR 前100字节(全文件异或损坏), 解密结果内存缓存。
// v1.1.1: 一区封面 aqsmimg*.sbs 非标端口直连空白，改写到
// aqsmimg4823.sbs:443 同路径；四/五/七/八/九区封面加密
// (XOR 0x5a / XOR "2019ysapp7527" / AES 同吃瓜站密钥)，
// coverAddress 预抓解密转 data URI；reqplay 备用
// h5.xxoo474/476.org 依次重试；补日期解析与 hosts。
// 618788.xyz 是网址导航页：加载 6180067.xyz 的脚本，脚本内 zuArr
// 数组随机拼 618{数字}.xyz 线路域名（2026-12-22 实测）。插件线路
// 全挂时回导航页抓脚本解析 zuArr 刷新线路。
// 结构：/index.php/vod/type/id/{cat}[/page/{p}].html 列表、
// /index.php/vod/type/id/1/wd/{kw}/page/{p}.html 搜索。标题与分类名
// 用 km-script 编码（每字 charCode XOR 128），插件内解码。
// 列表条目 href 带 v=m3u8 直链、b=封面 jpg 直链，详情由列表缓存
// 构造（saveState 落盘），简介显示更新日期（m3u8 路径日期）。
// v1.1.0 补齐九区：导航脚本 zuArr[10] 为各区域名池，t/i 给入口类型与 id
// （一区 vod13、二区 vod1、三区 vod1、四区 art5、五区 vod2、六区 vod43、
// 七区 art30、八区 vod66、九区 vod35、漫画 art27）。各区是独立分类体系
// （同 type id 不同区含义不同），分类名带区前缀、按区路由域名池。
// 四区条目 ?m=/hash.m3u8 拼 61879x.xyz/web|wee；七区 AI 短剧详情
// episodes 明文 m3u8、封面 AES 加密（直链空白，保留原图）；漫画区为
// 图片章节非视频，不纳入。敏感分类排除：清纯少女、JK、探花。

const SOURCE_NAME = "618精品";
const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const NAV_PAGES = [
  "https://618788.xyz/",
  "https://618014.xyz/index.php",
  "https://618208.xyz/",
  "https://6180043.xyz/kk/",
];
// 各区默认域名池（导航脚本 zuArr 每区前 4 个，2026-12-22 实测）
const ZONE_SUFFIX = [
  ["1029", "1030", "041", "1028"], ["877", "302", "303", "304"],
  ["333", "099", "090", "336"], ["0140", "144", "169", "170"],
  ["193", "194", "195", "196"], ["236", "237", "238", "239"],
  ["600", "601", "602", "603"], ["679", "680", "681", "682"],
  ["712", "713", "714", "715"],
];
const ZONE_NAMES = ["一区", "二区", "三区", "四区", "五区", "六区", "七区", "八区", "九区"];
function zoneHosts(z) {
  return ZONE_SUFFIX[z].map((n) => "https://618" + n + ".xyz");
}
// [区, 类型, typeId, 分类名]；敏感分类不放（清纯少女/JK/探花）
const CAT_ROWS = [
  [0, "vod", "13", "香蕉精品"], [0, "vod", "1", "全部视频"],
  [0, "vod", "22", "制服诱惑"], [0, "vod", "6", "国产视频"],
  [0, "vod", "9", "辣妹大奶"], [0, "vod", "10", "女同专属"],
  [0, "vod", "11", "素人出演"], [0, "vod", "12", "角色扮演"],
  [0, "vod", "20", "人妻熟女"], [0, "vod", "23", "日韩剧情"],
  [0, "vod", "21", "经典伦理"], [0, "vod", "7", "成人动漫"],
  [0, "vod", "14", "精品二区"], [0, "vod", "32", "国产自拍"],
  [1, "vod", "1", "全部"], [1, "vod", "6", "推荐"], [1, "vod", "9", "动漫"],
  [1, "vod", "31", "黑料"], [1, "vod", "56", "无码"], [1, "vod", "7", "字幕"],
  [1, "vod", "8", "欧美"], [1, "vod", "10", "传媒"], [1, "vod", "55", "网黄"],
  [1, "vod", "54", "国产"], [1, "vod", "5", "热门"],
  [2, "vod", "1", "全部"], [2, "vod", "35", "网黄"], [2, "vod", "9", "国产"],
  [2, "vod", "7", "字幕"], [2, "vod", "8", "无码"], [2, "vod", "26", "动漫"],
  [2, "vod", "11", "欧美"], [2, "vod", "12", "FC2"], [2, "vod", "6", "传媒"],
  [2, "vod", "10", "热门"],
  [3, "art", "5", "番号"],
  [4, "vod", "2", "全部"], [4, "vod", "12", "韩国"], [4, "vod", "11", "欧美"],
  [4, "vod", "16", "无码"], [4, "vod", "23", "直播"], [4, "vod", "14", "字幕"],
  [4, "vod", "58", "传媒"], [4, "vod", "32", "网黄"], [4, "vod", "15", "国产"],
  [4, "vod", "13", "热门"],
  [5, "vod", "43", "全部"], [5, "vod", "48", "韩国"], [5, "vod", "59", "网黄"],
  [5, "vod", "46", "中文"], [5, "vod", "45", "无码"], [5, "vod", "44", "传媒"],
  [5, "vod", "60", "国产"], [5, "vod", "47", "精品"],
  [6, "art", "4", "全部"], [6, "art", "30", "AI成人视频"],
  [6, "art", "31", "AI成人短剧"], [6, "art", "51", "AI成人漫剧"],
  [7, "vod", "66", "全部"], [7, "vod", "63", "日欧"], [7, "vod", "64", "动漫"],
  [7, "vod", "65", "无码"], [7, "vod", "69", "字幕"], [7, "vod", "70", "P站"],
  [7, "vod", "68", "厂牌"], [7, "vod", "71", "网黄"], [7, "vod", "72", "国产"],
  [7, "vod", "73", "热门"],
  [8, "vod", "35", "全部"], [8, "vod", "30", "韩国"], [8, "vod", "27", "欧美"],
  [8, "vod", "40", "无码"], [8, "vod", "39", "字幕"], [8, "vod", "36", "传媒"],
  [8, "vod", "37", "网黄"], [8, "vod", "28", "黑料"], [8, "vod", "38", "国产"],
  [8, "vod", "41", "推荐"],
];
const CATEGORIES = CAT_ROWS.map(([z, type, num, name]) => ({
  id: "z" + z + "c" + num, zone: z, type, num,
  name: ZONE_NAMES[z] + "·" + name,
}));

function truncate(text, limit) {
  const s = String(text == null ? "" : text).trim();
  const chars = Array.from(s);
  return chars.length <= limit ? s : chars.slice(0, limit).join("") + "…";
}
function decKm(t) {
  let s = "";
  const str = String(t || "");
  for (let i = 0; i < str.length; i++) s += String.fromCharCode(128 ^ str.charCodeAt(i));
  return s;
}
function clean(html) {
  return String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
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
    hosts: Array.isArray(s.hosts) && s.hosts.length ? s.hosts : zoneHosts(0),
    zoneHosts: s.zoneHosts && typeof s.zoneHosts === "object" ? s.zoneHosts : {},
    cards: s.cards && typeof s.cards === "object" ? s.cards : {},
  };
  return stateCache;
}
function saveState() {
  try { host.saveState("state", JSON.stringify(loadState())); } catch (e) { /* 忽略 */ }
}

function fetchText(url, referer) {
  const res = host.fetch({
    url,
    method: "GET",
    headers: {
      "User-Agent": UA,
      "Accept": "text/html,application/xhtml+xml,*/*",
      "Accept-Encoding": "identity",
      "Referer": referer || NAV_PAGES[0],
    },
    timeoutMs: 12000,
    limit: 8 * 1024 * 1024,
    followRedirects: true,
    anyStatus: true,
  });
  const body = String(res.body || "");
  if (res.blocked || res.status < 200 || res.status >= 300) return null;
  if (body.charCodeAt(0) === 0x1f && body.charCodeAt(1) === 0x8b) return null; // gzip 二进制
  return body;
}

// 导航页抓新线路：逐个试发布/中转页，脚本 zuArr[区] 数字拼 618{n}.xyz
function discoverHosts(zone) {
  for (const navUrl of NAV_PAGES) {
    const nav = fetchText(navUrl, navUrl);
    if (!nav) continue;
    const sm = /<script[^>]+src="(https?:\/\/[^"]+\.js[^"]*)"/i.exec(nav);
    if (!sm) continue;
    const js = fetchText(sm[1], navUrl);
    if (!js) continue;
    const zm = /zuArr\s*=\s*(\[[\s\S]*?\]);/.exec(js);
    if (!zm) continue;
    const pools = [];
    const pre = /\[((?:'\d{3,4}',?)+)\]/g;
    let pm;
    while ((pm = pre.exec(zm[1])) !== null) {
      pools.push(pm[1].match(/\d{3,4}/g) || []);
    }
    const pool = pools[zone] || [];
    if (!pool.length) continue;
    const hosts = [];
    const seen = {};
    for (const n of pool) {
      const h = "https://618" + n + ".xyz";
      if (!seen[h]) { seen[h] = 1; hosts.push(h); }
      if (hosts.length >= 6) break;
    }
    if (hosts.length) return hosts;
  }
  return [];
}

function fetchList(path, zone, marker) {
  const z = zone || 0;
  const st = loadState();
  const cur = (st.zoneHosts[z] && st.zoneHosts[z].length)
    ? st.zoneHosts[z] : (z === 0 ? st.hosts : zoneHosts(z));
  const tried = {};
  const tryHosts = (hosts) => {
    for (const h of hosts) {
      if (tried[h]) continue;
      tried[h] = 1;
      const variants = [h + path, h + path + (path.indexOf("?") > -1 ? "&" : "?") + "_=" + Date.now()];
      for (const u of variants) {
        try {
          const body = fetchText(u, h + "/");
          if (body && body.indexOf(marker || "km-script") > -1) {
            st.zoneHosts[z] = [h].concat(cur.filter((x) => x !== h)).slice(0, 8);
            if (z === 0) st.hosts = st.zoneHosts[z];
            saveState();
            return { html: body, host: h };
          }
        } catch (e) { /* 试下一条 */ }
      }
    }
    return null;
  };
  let got = tryHosts(cur);
  if (!got) {
    const fresh = discoverHosts(z);
    if (fresh.length) {
      got = tryHosts(fresh);
      if (got) { st.zoneHosts[z] = fresh; saveState(); }
    }
  }
  if (!got) throw new Error(SOURCE_NAME + "站点打不开，请稍后重试");
  return got;
}

function parseList(html, zone) {
  const items = [];
  const seen = {};
  if (zone === 6) {
    // 七区 AI 短剧：art/detail 链接 + data-original 封面 + h3 标题
    const re7 = /<a href="\/index\.php\/art\/detail\/id\/(\d+)\.html"[^>]*>[\s\S]*?<img data-original="([^"]+)"[\s\S]*?<h3[^>]*>([^<]+)<\/h3>/g;
    let m7;
    while ((m7 = re7.exec(html)) !== null) {
      const sid = "art7:" + m7[1];
      if (seen[sid]) continue;
      seen[sid] = 1;
      const dm = /\/(20\d\d)(\d\d)(\d\d)\//.exec(m7[2]);
      items.push({
        title: clean(m7[3]), cover: m7[2], videoUrl: sid,
        date: dm ? dm[1] + "-" + dm[2] + "-" + dm[3] : "",
      });
    }
    return items;
  }
  if (zone === 3) {
    // 四区番号：标题 div 在锚点外，?m=/hash.m3u8 拼 61879x.xyz/web|wee
    const re4 = /href="[^"]*[?&]m=(\/[^"&]+\.m3u8)"[^>]*>\s*<img[^>]*data-cover="(https?:\/\/[^"]+)"[\s\S]*?class="xowe-thumb-name km-script">([^<]+)</g;
    let m4;
    while ((m4 = re4.exec(html)) !== null) {
      const mp = decodeURIComponent(m4[1]);
      const folder = (mp.length > 20 || mp.indexOf("k") > -1) ? "/web" : "/wee";
      const videoUrl = "https://618791.xyz" + folder + mp;
      if (seen[videoUrl]) continue;
      seen[videoUrl] = 1;
      items.push({ title: decKm(clean(m4[3])), cover: m4[2], videoUrl, date: "" });
    }
    return items;
  }
  // 通用：锚点 href 带 v/kd/id=m3u8 或 m=id|/hash.m3u8，标题 km-script，
  // 封面 b= 参数或 img data-original/data-cover
  const re = /<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const href = m[1].replace(/&amp;/g, "&");
    const chunk = m[2];
    const tm = /class="[^"]*km-script[^"]*"[^>]*>([^<]+)</.exec(chunk);
    if (!tm) continue;
    let videoUrl = "";
    const vm = /[?&](?:v|kd|id)=(https?:\/\/[^&]+\.m3u8[^&]*)/.exec(href);
    const mm = /[?&]m=(\d+)(?:&|$)/.exec(href);
    const hm = /[?&]m=(\/[^&]+\.m3u8)/.exec(href);
    if (vm) videoUrl = decodeURIComponent(vm[1]);
    else if (mm) videoUrl = "m:" + mm[1];
    else if (hm) {
      const mp = decodeURIComponent(hm[1]);
      const folder = (mp.length > 20 || mp.indexOf("k") > -1) ? "/web" : "/wee";
      videoUrl = "https://618791.xyz" + folder + mp;
    }
    if (!videoUrl || seen[videoUrl]) continue;
    const bm = /[?&]b=([^&]+)/.exec(href);
    const im = /(?:data-original|data-cover)="(https?:\/\/[^"]+)"/.exec(chunk);
    const cover = bm ? decodeURIComponent(bm[1]) : (im ? im[1] : "");
    const title = decKm(clean(tm[1]));
    if (!title) continue;
    seen[videoUrl] = 1;
    const dm = /\/(20\d\d)(\d\d)(\d\d)\//.exec(videoUrl) ||
      /\/(20\d\d)-(\d\d)-(\d\d)\//.exec(videoUrl);
    const cm = /\/(20\d\d)(\d\d)\//.exec(cover) ||
      /\/(20\d\d)(\d\d)(\d\d)/.exec(cover);
    const date = dm ? dm[1] + "-" + dm[2] + "-" + dm[3]
      : (cm ? cm[1] + "-" + cm[2] + (cm[3] ? "-" + cm[3] : "") : "");
    items.push({ title, cover, videoUrl, date });
  }
  return items;
}

function fixCover(u) {
  // aqsmimg1654.sbs:33443 等非标端口/死域名 -> aqsmimg4823.sbs:443 同路径实测通
  return String(u || "").replace(
    /^(https?:\/\/[^/]*\.)aqsmimg\d+\.sbs(?::\d+)?/i, "$1aqsmimg4823.sbs");
}
function fixPlayUrl(u) {
  const url = String(u || "");
  // 五/八/九区: cloudfront 清单只有广告段, 播放页脚本改到 618001x.xyz/m3u8/...
  let m = /^https?:\/\/[^/]+\/api\/app\/vid\/h5(\/m3u8\/.+)$/i.exec(url);
  if (m) return "https://6180011.xyz" + m[1];
  // 六区: qrtuv 直链 403, 播放页脚本改到 618001x.xyz/dddd{path 去 /video/index}
  m = /^https?:\/\/[^/]*qrtuv\.com(\/.+)$/i.exec(url);
  if (m) return "https://6180011.xyz/dddd" + m[1].replace("/video/index", "");
  return url;
}
function itemToDrama(it, categoryName) {
  it = Object.assign({}, it, { cover: fixCover(it.cover), videoUrl: fixPlayUrl(it.videoUrl) });
  if (!it.date || it.date.length < 10) {
    const dm = /\/(20\d\d)(\d\d)\/(\d\d)\//.exec(it.cover) ||
      /\/(20\d\d)(\d\d)(\d\d)[-/]/.exec(it.cover) ||
      /\/(20\d\d)-(\d\d)-(\d\d)\//.exec(it.videoUrl);
    if (dm) it.date = dm[1] + "-" + dm[2] + "-" + dm[3];
  }
  const sourceId = it.videoUrl;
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
    onlineDate: it.date || "",
    totalEpisode: 1,
  };
  const st = loadState();
  st.cards[sourceId] = { title: it.title, cover: it.cover, date: it.date };
  const keys = Object.keys(st.cards);
  if (keys.length > 200) {
    keys.slice(0, keys.length - 200).forEach((k) => delete st.cards[k]);
  }
  saveState();
  return drama;
}

function listPage(path, categoryName, zone) {
  const got = fetchList(path, zone || 0, zone === 6 ? "art/detail" : "km-script");
  const items = parseList(got.html, zone || 0);
  const tm = /totalPages='(\d+)'/.exec(got.html);
  return { items, totalPages: tm ? Number(tm[1]) : 1, categoryName };
}

function validCategory(category) {
  if (category == null || category === "") return true;
  const key = String(category).trim();
  return CATEGORIES.some((c) => c.id === key || c.num === key || c.name === key);
}

const coverCache = {};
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
    const cat = CATEGORIES.filter((c) => c.id === key || c.name === key)[0] ||
      CATEGORIES[0];
    const path = "/index.php/" + cat.type + "/type/id/" + cat.num +
      (p > 1 ? "/page/" + p : "") + ".html";
    const got = listPage(path, cat.name, cat.zone);
    return {
      items: got.items.map((it) => itemToDrama(it, cat.name)),
      hasMore: got.items.length >= 10,
    };
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    const p = Math.max(1, Number(page) || 1);
    const path = "/index.php/vod/type/id/1/wd/" +
      encodeURIComponent(kw) + "/page/" + p + ".html";
    const got = listPage(path, "");
    return {
      items: got.items.map((it) => itemToDrama(it, "")),
      hasMore: p < got.totalPages && got.items.length > 0,
    };
  },

  detail(sourceId) {
    const sid = String(sourceId || "").trim();
    const isM = /^m:\d+$/.test(sid);
    const isArt7 = /^art7:\d+$/.test(sid);
    if (!isM && !isArt7 && !/^https?:\/\/.+\.m3u8/i.test(sid)) {
      throw new Error(SOURCE_NAME + "影片 ID 无效，请从列表重新进入");
    }
    let playUrl = fixPlayUrl(sid);
    let artTitle = "";
    let artCover = "";
    if (isArt7) {
      const got = fetchList(
        "/index.php/art/detail/id/" + sid.slice(5) + ".html", 6, "episodes");
      const em = /"number":"(https?:\/\/[^"]+\.m3u8[^"]*)"/.exec(got.html);
      if (!em) throw new Error(SOURCE_NAME + "未取到播放地址，请稍后重试");
      playUrl = em[1];
      const tm2 = /<h1[^>]*>([^<]+)<\/h1>/.exec(got.html);
      if (tm2) artTitle = clean(tm2[1]);
      const cm2 = /<img data-original="(https?:\/\/[^"]+)"/.exec(got.html);
      if (cm2) artCover = cm2[1];
    } else if (isM) {
      let data = null;
      for (const apiHost of ["h5.xxoo475.org", "h5.xxoo474.org", "h5.xxoo476.org"]) {
        try {
          const body = fetchText(
            "https://" + apiHost + "/api/v2/vod/reqplay/" + sid.slice(2),
            loadState().hosts[0] + "/");
          const parsed = JSON.parse(body || "{}");
          if (parsed && parsed.data && (parsed.data.httpurl || parsed.data.httpurl_preview)) {
            data = parsed; break;
          }
        } catch (e) { /* 试备用接口 */ }
      }
      const d = (data && data.data) || {};
      playUrl = String(
        (data && data.retcode === 3 ? d.httpurl_preview : d.httpurl) || ""
      ).replace("?300", "");
      if (!/^https?:\/\//i.test(playUrl)) {
        throw new Error(SOURCE_NAME + "未取到播放地址，请稍后重试");
      }
    }
    const card = loadState().cards[sid] || {};
    const dm = /\/(20\d\d)(\d\d)(\d\d)\//.exec(playUrl);
    const date = (dm ? dm[1] + "-" + dm[2] + "-" + dm[3] : "") || card.date || "";
    const desc = date ? "更新：" + date : "";
    const title = card.title || artTitle || SOURCE_NAME;
    const chapters = [{
      id: host.chapterId(sid, "0"),
      source: host.source,
      title: "正片",
      currentEpisode: 1,
      videoUrl: playUrl,
      pageUrl: loadState().hosts[0] + "/",
      referer: loadState().hosts[0] + "/",
    }];
    const drama = {
      id: host.dramaId(sid),
      source: host.source,
      sourceId: sid,
      title: truncate(title, 512),
      name: truncate(title, 512),
      desc,
      intro: desc,
      cover: card.cover || artCover || "",
      coverUrl: card.cover || artCover || "",
      channelName: SOURCE_NAME,
      categoryName: "",
      remark: date,
      onlineDate: date,
      totalEpisode: 1,
      episodeCount: 1,
    };
    return { drama, chapters };
  },

  // cover 能力：加密封面预抓解密；明文封面直给原址不抓
  coverAddress(drama, sourceId) {
    let cover = (drama && (drama.coverUrl || drama.cover)) || "";
    if (!cover && sourceId) {
      const card = loadState().cards[String(sourceId)] || {};
      cover = card.cover || "";
    }
    cover = fixCover(cover);
    if (!cover || cover.indexOf("data:") === 0) return cover;
    if (!/lkkwip\.cn|yidi\.la|biacea\.cn/i.test(cover)) return cover;
    if (coverCache[cover]) return coverCache[cover];
    try {
      const res = host.fetch({
        method: "GET", url: cover,
        headers: { "User-Agent": UA, Accept: "image/*" },
        followRedirects: true, timeoutMs: 12000, binary: true,
      });
      let body = res && res.body;
      if (!body || typeof body.length !== "number" || body.length < 100 ||
          body.length > 4000000) return cover;
      const mimeOf = (b) => b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg"
        : b[0] === 0x89 && b[1] === 0x50 ? "image/png"
        : b[0] === 0x47 && b[1] === 0x49 ? "image/gif" : "";
      if (!mimeOf(body)) {
        const xor = (key) => {
          // 站方只加密前 100 字节, 全文件异或会损坏图片
          const out = new Uint8Array(body);
          const n = Math.min(100, out.length);
          for (let i = 0; i < n; i++) {
            out[i] = body[i] ^ (typeof key === "number" ? key : key.charCodeAt(i % key.length));
          }
          return out;
        };
        let plain = xor("2019ysapp7527");
        if (!mimeOf(plain)) plain = xor(0x5a);
        if (!mimeOf(plain) && host.aesCbcDecrypt) {
          try {
            let dec = host.aesCbcDecrypt(
              host.utf8Encode("f5d965df75336270"),
              host.utf8Encode("97b60394abc2fbe1"), body);
            const pad = dec[dec.length - 1];
            if (pad >= 1 && pad <= 16) dec = dec.slice(0, dec.length - pad);
            plain = dec;
          } catch (e) { /* 忽略 */ }
        }
        if (!mimeOf(plain)) return cover;
        body = plain;
      }
      const uri = "data:" + mimeOf(body) + ";base64," + host.base64Encode(body);
      if (body.length <= 600000) {
        const keys = Object.keys(coverCache);
        if (keys.length >= 30) delete coverCache[keys[0]];
        coverCache[cover] = uri;
      }
      return uri;
    } catch (e) { return cover; }
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    const url = String(chapter.videoUrl || "");
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "播放地址无效，请刷新详情");
    const isHls = /\.m3u8(?:$|[?#&])/i.test(url);
    return {
      url,
      type: isHls ? "hls" : undefined,
      referer: loadState().hosts[0] + "/",
      headers: { "User-Agent": UA },
      parser: false,
    };
  },
};
