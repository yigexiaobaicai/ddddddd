// 618精品 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 jp618.js（单文件直导入）。
// 本插件 mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果 618精品 v1.1.2（已停修版）照最新版转写：九区共 78 分类
// （分类按区分组、children 两层），各区独立域名池，线路全挂回导航页
// 618788.xyz 抓脚本 zuArr 解析 618{数字}.xyz 自动换线。标题 km-script
// 编码插件内解码；列表条目带 m3u8 直链，详情由列表卡片缓存构造、
// 简介带更新日期。五/八/九区 cloudfront 广告清单改 6180011.xyz/m3u8、
// 六区 qrtuv 改 6180011.xyz/dddd、四区 ?m= 拼 618791.xyz/web|wee、
// 七区 AI 短剧详情 episodes 取流、一区封面改 aqsmimg4823.sbs 同路径。
// 加密封面：lkkwip.cn XOR「2019ysapp7527」前 100 字节、yidi.la XOR
// 0x5a 前 100 字节，走 ImageRef plugin transform 由 transformResource
// 解密；biacea.cn 整文件 AES-128-CBC 走 aes-cbc transform 宿主解密。
// 注意：618 已停修，部分区可能播不了（小果版真机亦然），能播的区先用。
// 敏感分类清纯少女/JK/探花不纳入，标题词列表/搜索过滤、详情拒绝。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const NAME = "618精品";
const NAV_PAGES = [
  "https://618788.xyz/",
  "https://618014.xyz/index.php",
  "https://618208.xyz/",
  "https://6180043.xyz/kk/",
];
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
  id: "z" + z + "c" + num, zone: z, type, num, label: name,
}));
const TITLE_BLOCK = /清纯少女|探花|学生|偷拍|萝莉|JK/i;
// biacea.cn 封面 AES-128-CBC 密钥/IV 的 Base64（16 字节 ASCII，同族共享）
const COVER_KEY_B64 = "ZjVkOTY1ZGY3NTMzNjI3MA==";
const COVER_IV_B64 = "OTdiNjAzOTRhYmMyZmJlMQ==";

export const meta = {
  id: "jp618",
  name: "618精品",
  version: "1.0.0",
  protocol: 1,
  description: "618精品 · 九区78分类 · 搜索 · 导航页自动换线 · 部分区可能播不了",
  kind: "source",
  mature: true,
  allowInsecureHttp: true,
  linkDomains: ["618788.xyz", "6181029.xyz", "618877.xyz", "618333.xyz"],
  defaultHeaders: { "User-Agent": UA }, // lkkwip 图床带 Referer 返回 403，媒体头不带 Referer
  timeouts: { read: 25, playback: 30 },
};

export default function (hg) {
  function validLine(u) {
    return typeof u === "string" && /^https:\/\/618[a-z0-9]*\.xyz$/.test(u);
  }
  async function readZoneLines(z) {
    let lines = zoneHosts(z);
    try {
      const saved = await hg.storage.get("zoneLines");
      const clean = saved && Array.isArray(saved[z]) ? saved[z].filter(validLine) : [];
      if (clean.length) lines = clean.concat(lines.filter((l) => clean.indexOf(l) < 0));
    } catch (e) { /* 用内置域名池 */ }
    if (z === 0) {
      const current = hg.endpoint && hg.endpoint.current;
      if (current && validLine(current.url) && lines.indexOf(current.url) >= 0) {
        lines = [current.url].concat(lines.filter((l) => l !== current.url));
      }
    }
    return lines;
  }
  async function writeZoneLines(z, lines) {
    try {
      const saved = (await hg.storage.get("zoneLines")) || {};
      saved[z] = lines.filter(validLine).slice(0, 8);
      await hg.storage.set("zoneLines", saved);
    } catch (e) { /* 忽略 */ }
  }
  function remainingMs(ctx, startedAt, budgetMs) {
    const deadline = ctx && typeof ctx.deadline === "number" ? ctx.deadline : startedAt + budgetMs;
    return deadline - Date.now();
  }
  async function fetchText(url, ctx, timeoutMs, referer) {
    return hg.http.fetch({
      url, method: "GET",
      headers: {
        "User-Agent": UA, Accept: "text/html,application/xhtml+xml,*/*",
        "Accept-Language": "zh-CN,zh;q=0.9", Referer: referer || NAV_PAGES[0],
      },
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(9000, timeoutMs || 8000)),
      credentials: "omit", signal: ctx && ctx.signal,
    });
  }
  // 导航页抓新线路：脚本 zuArr[区] 数字拼 618{n}.xyz
  async function discoverHosts(zone, ctx) {
    for (const navUrl of NAV_PAGES) {
      try {
        const nav = await fetchText(navUrl, ctx, 7000, navUrl);
        if (!nav.ok) continue;
        const sm = /<script[^>]+src="(https?:\/\/[^"]+\.js[^"]*)"/i.exec(String(nav.data || ""));
        if (!sm) continue;
        const js = await fetchText(sm[1], ctx, 7000, navUrl);
        if (!js.ok) continue;
        const zm = /zuArr\s*=\s*(\[[\s\S]*?\]);/.exec(String(js.data || ""));
        if (!zm) continue;
        const pools = [];
        const pre = /\[((?:'\d{3,4}',?)+)\]/g;
        let pm;
        while ((pm = pre.exec(zm[1]))) pools.push(pm[1].match(/\d{3,4}/g) || []);
        const pool = pools[zone] || [];
        if (!pool.length) continue;
        const hosts = [];
        for (const n of pool) {
          const h = "https://618" + n + ".xyz";
          if (hosts.indexOf(h) < 0) hosts.push(h);
          if (hosts.length >= 6) break;
        }
        if (hosts.length) return hosts;
      } catch (e) { if (e && e.code === "CANCELLED") throw e; }
    }
    return [];
  }
  async function fetchZone(path, zone, marker, ctx, budgetMs) {
    const startedAt = Date.now();
    const budget = budgetMs || 22000;
    let lines = await readZoneLines(zone);
    let lastError = null;
    for (let round = 0; round < 2; round++) {
      for (const line of lines) {
        const variants = [path, path + (path.indexOf("?") > -1 ? "&" : "?") + "_=" + Date.now()];
        for (const p of variants) {
          const remain = remainingMs(ctx, startedAt, budget);
          if (remain < 2500) break;
          try {
            const res = await fetchText(line + p, ctx, Math.min(8000, remain - 1000), line + "/");
            if (!res.ok) {
              lastError = new hg.PluginError("UPSTREAM_ERROR", NAME + " 线路返回 HTTP " + res.status);
              break; // HTTP 层失败换线路，缓存变体只救内容异常/gzip
            }
            const body = String(res.data || "");
            const gzip = body.length > 2 && body.charCodeAt(0) === 0x1f && body.charCodeAt(1) === 0x8b;
            if (gzip || body.indexOf(marker || "km-script") < 0) {
              lastError = new hg.PluginError("UPSTREAM_CHANGED", NAME + " 线路内容异常");
              continue;
            }
            await writeZoneLines(zone, [line].concat(lines.filter((l) => l !== line)));
            return { line, body };
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
            lastError = e;
          }
        }
      }
      if (round === 0 && remainingMs(ctx, startedAt, budget) > 6000) {
        const fresh = await discoverHosts(zone, ctx);
        const novel = fresh.filter((l) => lines.indexOf(l) < 0);
        if (!novel.length) break;
        lines = novel.concat(lines);
      }
    }
    throw lastError && typeof lastError.code === "string" ? lastError
      : new hg.PluginError("NETWORK", NAME + " 站点打不开，请稍后重试");
  }

  function trunc(t, n) {
    const s = String(t == null ? "" : t).trim();
    const c = Array.from(s);
    return c.length <= n ? s : c.slice(0, n).join("") + "…";
  }
  function clean(html) {
    return String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }
  function decKm(t) {
    let s = "";
    const str = String(t || "");
    for (let i = 0; i < str.length; i++) s += String.fromCharCode(128 ^ str.charCodeAt(i));
    return s;
  }
  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }
  function dateMs(d) {
    if (!d || String(d).length < 10) return undefined;
    const t = Date.parse(String(d).slice(0, 10) + "T00:00:00+08:00");
    return isFinite(t) && t > 0 ? t : undefined;
  }
  function fixCover(u) {
    return String(u || "").replace(
      /^(https?:\/\/[^/]*\.)aqsmimg\d+\.sbs(?::\d+)?/i, "$1aqsmimg4823.sbs");
  }
  function fixPlayUrl(u) {
    const url = String(u || "");
    let m = /^https?:\/\/[^/]+\/api\/app\/vid\/h5(\/m3u8\/.+)$/i.exec(url);
    if (m) return "https://6180011.xyz" + m[1];
    m = /^https?:\/\/[^/]*qrtuv\.com(\/.+)$/i.exec(url);
    if (m) return "https://6180011.xyz/dddd" + m[1].replace("/video/index", "");
    return url;
  }
  // 封面 ImageRef：加密图床声明 transform（plugin XOR / aes-cbc），明文直链
  function coverRef(rawUrl) {
    const url = fixCover(rawUrl);
    if (!/^https?:\/\//i.test(url)) return undefined;
    const ref = { url, headers: { "User-Agent": UA } }; // 不带 Referer：lkkwip 带 Referer 403
    if (/biacea\.cn/i.test(url)) {
      ref.transform = { type: "aes-cbc", key: COVER_KEY_B64, iv: COVER_IV_B64, padding: "pkcs7" };
    } else if (/lkkwip\.cn/i.test(url)) {
      ref.transform = { type: "plugin", name: "cover-xor", state: { variant: "key" } };
    } else if (/yidi\.la/i.test(url)) {
      ref.transform = { type: "plugin", name: "cover-xor", state: { variant: "5a" } };
    }
    return ref;
  }

  function parseList(html, zone) {
    const items = [];
    const seen = {};
    if (zone === 6) {
      const re7 = /<a href="\/index\.php\/art\/detail\/id\/(\d+)\.html"[^>]*>[\s\S]*?<img data-original="([^"]+)"[\s\S]*?<h3[^>]*>([^<]+)<\/h3>/g;
      let m7;
      while ((m7 = re7.exec(html))) {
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
      const re4 = /href="[^"]*[?&]m=(\/[^"&]+\.m3u8)"[^>]*>\s*<img[^>]*data-cover="(https?:\/\/[^"]+)"[\s\S]*?class="xowe-thumb-name km-script">([^<]+)</g;
      let m4;
      while ((m4 = re4.exec(html))) {
        const mp = decodeURIComponent(m4[1]);
        const folder = (mp.length > 20 || mp.indexOf("k") > -1) ? "/web" : "/wee";
        const videoUrl = "https://618791.xyz" + folder + mp;
        if (seen[videoUrl]) continue;
        seen[videoUrl] = 1;
        items.push({ title: decKm(clean(m4[3])), cover: m4[2], videoUrl, date: "" });
      }
      return items;
    }
    const re = /<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
    let m;
    while ((m = re.exec(html))) {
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

  // 条目 id：短地址直接用 videoUrl（自包含）；超长用哈希+卡片落盘
  function hashId(s) {
    let h1 = 5381, h2 = 52711;
    for (let i = 0; i < s.length; i++) {
      h1 = ((h1 << 5) + h1 + s.charCodeAt(i)) >>> 0;
      h2 = ((h2 << 5) + h2 + s.charCodeAt(i)) >>> 0;
    }
    return "h:" + h1.toString(36) + h2.toString(36);
  }
  function normalize(it) {
    const out = Object.assign({}, it, {
      cover: fixCover(it.cover), videoUrl: fixPlayUrl(it.videoUrl),
    });
    if (!out.date || out.date.length < 10) {
      const dm = /\/(20\d\d)(\d\d)\/(\d\d)\//.exec(out.cover) ||
        /\/(20\d\d)(\d\d)(\d\d)[-/]/.exec(out.cover) ||
        /\/(20\d\d)-(\d\d)-(\d\d)\//.exec(out.videoUrl);
      if (dm) out.date = dm[1] + "-" + dm[2] + "-" + dm[3];
    }
    out.id = out.videoUrl.length <= 200 ? out.videoUrl : hashId(out.videoUrl);
    return out;
  }
  async function saveCards(items) {
    try {
      const cards = (await hg.storage.get("cards")) || {};
      for (const it of items) {
        cards[it.id] = { title: it.title, cover: it.cover, date: it.date, videoUrl: it.videoUrl };
      }
      const keys = Object.keys(cards);
      if (keys.length > 200) keys.slice(0, keys.length - 200).forEach((k) => delete cards[k]);
      await hg.storage.set("cards", cards);
    } catch (e) { /* 忽略 */ }
  }
  async function readCard(id) {
    try {
      const cards = (await hg.storage.get("cards")) || {};
      return cards[id] || {};
    } catch (e) { return {}; }
  }
  function toItem(it) {
    const publishedAt = dateMs(it.date);
    return {
      id: it.id, title: trunc(it.title, 200), type: "movie",
      cover: coverRef(it.cover), backdrop: coverRef(it.cover),
      publishedAt, year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      episodeCount: 1, entryEpisodeId: "main",
    };
  }
  async function listPage(path, zone, page, ctx) {
    const got = await fetchZone(path, zone, zone === 6 ? "art/detail" : "km-script", ctx);
    const raw = parseList(got.body, zone)
      .filter((it) => !TITLE_BLOCK.test(it.title))
      .map(normalize);
    await saveCards(raw);
    const tm = /totalPages='(\d+)'/.exec(got.body);
    const totalPages = tm ? Number(tm[1]) : 0;
    return {
      items: raw.map(toItem),
      next: raw.length && (totalPages ? page < totalPages : raw.length >= 10)
        ? String(page + 1) : null,
    };
  }
  async function catalogList(cat, page, ctx) {
    const path = "/index.php/" + cat.type + "/type/id/" + cat.num +
      (page > 1 ? "/page/" + page : "") + ".html";
    return listPage(path, cat.zone, page, ctx);
  }

  const detailCache = new Map();
  async function detailInfo(id, ctx, budgetMs, forceFresh) {
    const hit = detailCache.get(id);
    if (!forceFresh && hit && Date.now() - hit.t < 300000) return hit.v;
    const card = await readCard(id);
    const sid = card.videoUrl || id;
    const isM = /^m:\d+$/.test(sid);
    const isArt7 = /^art7:\d+$/.test(sid);
    if (!isM && !isArt7 && !/^https?:\/\/.+\.m3u8/i.test(sid)) {
      throw new hg.PluginError("INVALID_ARGUMENT", NAME + " 影片 ID 无效，请从列表重新进入");
    }
    if (card.title && TITLE_BLOCK.test(card.title)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    }
    let playUrl = fixPlayUrl(sid);
    let artTitle = "";
    let artCover = "";
    if (isArt7) {
      const got = await fetchZone(
        "/index.php/art/detail/id/" + sid.slice(5) + ".html", 6, "episodes", ctx, budgetMs);
      const em = /"number":"(https?:\/\/[^"]+\.m3u8[^"]*)"/.exec(got.body);
      if (!em) throw new hg.PluginError("CONTENT_LOCKED", NAME + " 未取到播放地址，请稍后重试");
      playUrl = em[1];
      const tm2 = /<h1[^>]*>([^<]+)<\/h1>/.exec(got.body);
      if (tm2) artTitle = clean(tm2[1]);
      const cm2 = /<img data-original="(https?:\/\/[^"]+)"/.exec(got.body);
      if (cm2) artCover = cm2[1];
    } else if (isM) {
      let data = null;
      const zone0 = await readZoneLines(0);
      for (const apiHost of ["h5.xxoo475.org", "h5.xxoo474.org", "h5.xxoo476.org"]) {
        try {
          const res = await fetchText(
            "https://" + apiHost + "/api/v2/vod/reqplay/" + sid.slice(2),
            ctx, 8000, zone0[0] + "/");
          if (!res.ok) continue;
          const parsed = JSON.parse(String(res.data || "{}"));
          if (parsed && parsed.data && (parsed.data.httpurl || parsed.data.httpurl_preview)) {
            data = parsed; break;
          }
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
      }
      const d = (data && data.data) || {};
      playUrl = String(
        (data && data.retcode === 3 ? d.httpurl_preview : d.httpurl) || ""
      ).replace("?300", "");
      if (!/^https?:\/\//i.test(playUrl)) {
        throw new hg.PluginError("CONTENT_LOCKED", NAME + " 未取到播放地址，请稍后重试");
      }
    }
    const dm = /\/(20\d\d)(\d\d)(\d\d)\//.exec(playUrl);
    const date = (dm ? dm[1] + "-" + dm[2] + "-" + dm[3] : "") || card.date || "";
    const out = {
      playUrl: fixPlayUrl(playUrl),
      title: card.title || artTitle || NAME,
      cover: card.cover || artCover || "",
      date,
    };
    detailCache.set(id, { t: Date.now(), v: out });
    return out;
  }

  return {
    home: {
      async getSections(params, ctx) {
        const first = await catalogList(CATEGORIES[0], 1, ctx);
        const sections = [{
          id: CATEGORIES[0].id, title: "一区·香蕉精品", layout: "row",
          imageAspect: "landscape", items: first.items.slice(0, 20), more: true,
        }];
        try {
          const second = await catalogList(
            CATEGORIES.filter((c) => c.id === "z1c1")[0], 1, ctx);
          if (second.items.length) sections.push({
            id: "z1c1", title: "二区·全部", layout: "row",
            imageAspect: "landscape", items: second.items.slice(0, 20), more: true,
          });
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        const cat = CATEGORIES.filter((c) => c.id === params.sectionId)[0] || CATEGORIES[0];
        return catalogList(cat, pageOf(params.cursor), ctx);
      },
    },
    catalog: {
      async getCategories() {
        return ZONE_NAMES.map((zoneName, z) => ({
          id: "zone" + z, label: zoneName,
          children: CATEGORIES.filter((c) => c.zone === z)
            .map((c) => ({ id: c.id, label: c.label })),
        }));
      },
      async list(params, ctx) {
        const cat = CATEGORIES.filter((c) => c.id === params.categoryId)[0];
        if (!cat) throw new hg.PluginError("INVALID_ARGUMENT", NAME + " 没有分类 " + params.categoryId);
        return catalogList(cat, pageOf(params.cursor), ctx);
      },
    },
    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw) return { items: [], next: null };
        const page = pageOf(params.cursor);
        const path = "/index.php/vod/type/id/1/wd/" +
          encodeURIComponent(kw) + "/page/" + page + ".html";
        return listPage(path, 0, page, ctx);
      },
    },
    media: {
      async getDetail(params, ctx) {
        const id = String(params.id || "").trim();
        if (!id) throw new hg.PluginError("INVALID_ARGUMENT", NAME + " 影片 ID 无效");
        const m = await detailInfo(id, ctx);
        const publishedAt = dateMs(m.date);
        return {
          id, title: trunc(m.title, 200), type: "movie",
          cover: coverRef(m.cover), backdrop: coverRef(m.cover),
          description: (m.date ? "更新：" + m.date + "\n" : "") +
            "618 已停修，部分区可能播不了。",
          publishedAt, year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
          episodeCount: 1,
          playlists: [{
            id: "main", label: "正片", kind: "main",
            episodes: [{
              id: "main", index: 1, label: "正片", title: trunc(m.title, 200),
              airDate: publishedAt, thumbnail: coverRef(m.cover),
            }],
          }],
        };
      },
      async resolvePlayback(params, ctx) {
        const id = String(params.mediaId || "").trim();
        if (!id) throw new hg.PluginError("INVALID_ARGUMENT", NAME + " 播放参数无效");
        const m = await detailInfo(id, ctx, 26000, params.reason === "refresh");
        const zone0 = await readZoneLines(0);
        return {
          streams: [{
            url: m.playUrl, kind: "media",
            format: /\.m3u8(?:$|[?#&])/i.test(m.playUrl) ? "hls" : "progressive",
            label: "正片",
            headers: { "User-Agent": UA, Referer: zone0[0] + "/" },
          }],
        };
      },
      async matchUrl() { return null; },
    },
    endpoints: {
      async list(params, ctx) {
        let lines = await readZoneLines(0);
        if (params && params.refresh) {
          try {
            const fresh = await discoverHosts(0, ctx);
            if (fresh.length) {
              lines = fresh.concat(lines.filter((l) => fresh.indexOf(l) < 0));
              await writeZoneLines(0, lines);
            }
          } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        }
        return lines.map((url) => ({
          id: url.replace("https://", ""),
          label: "一区 " + url.replace("https://", ""), url,
        }));
      },
    },
    // 加密封面 XOR 解密（只加密前 100 字节）：lkkwip 密钥串 / yidi 0x5a，
    // 按图片魔数自动判别，明文图原样返回
    async transformResource(params) {
      const data = params && params.data;
      if (!data || typeof data.length !== "number") return { data };
      const mimeOf = (b) => b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg"
        : b[0] === 0x89 && b[1] === 0x50 ? "image/png"
        : b[0] === 0x47 && b[1] === 0x49 ? "image/gif"
        : (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57) ? "image/webp" : "";
      if (mimeOf(data)) return { data, contentType: mimeOf(data) };
      const xor = (key) => {
        const out = new Uint8Array(data);
        const n = Math.min(100, out.length);
        for (let i = 0; i < n; i++) {
          out[i] = data[i] ^ (typeof key === "number" ? key : key.charCodeAt(i % key.length));
        }
        return out;
      };
      const variant = params.state && params.state.variant;
      const order = variant === "5a" ? [0x5a, "2019ysapp7527"] : ["2019ysapp7527", 0x5a];
      for (const key of order) {
        const plain = xor(key);
        if (mimeOf(plain)) return { data: plain, contentType: mimeOf(plain) };
      }
      return { data };
    },
  };
}
