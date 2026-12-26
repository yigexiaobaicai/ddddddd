// 吃瓜全家桶 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 由 xiang 2026-12-26 发来的 FongMi 爬虫「吃瓜全家桶 v1.1.0」转写：
// 聚合吃瓜网/1024吃瓜/51吃瓜/91吃瓜/718吃瓜/抖音吃瓜/爱黑料/57吃瓜
// 8 站，Typecho 结构 /category/{slug}/{p}/、/archives/{id}/（57 为
// /events/{id}/）。分类页会并发加载每个分类，113 个专区全放会挤爆，
// HGhub 版每站取前 5 个分类共 40 个（小果/海阔版为全部专区）；
// 乱伦/偷拍/探花/校园学生/猎奇/师生等敏感专区已排除，敏感标题
// 在列表/搜索阶段过滤、详情拒绝兜底。封面走原爬虫的图片代理
// worker 直链，宿主自己拉图。详情提取 data-url/data-config 播放
// 地址，多片段逐段成集。全局 4 并发+分类第一页落盘缓存，防分类页
// 一窝蜂把连接拖垮。2026-12-26 电脑测：6 站列表通，1024吃瓜
// 返回 403、57吃瓜超时（真机网络可能不同）。

const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) " +
  "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

const PLATFORMS = [{"id": "cgw", "name": "吃瓜网", "host": "https://cgw666.com", "cgHost": "", "picCdn": "https://pic.gyezbp.cn", "worker": "https://chigua-img-proxy.yishengheqiu7679.workers.dev", "type": "b2", "sections": [["全部最新", ""], ["今日吃瓜", "jrxw1"], ["吃瓜排行榜", "mrcg"], ["热搜吃瓜", "rsbl"], ["每日大赛", "ztds"]]}, {"id": "cg1024", "name": "1024吃瓜", "host": "https://1024cg.com", "cgHost": "", "picCdn": "https://pic.gyezbp.cn", "worker": "https://1024chigua.yishengheqiu7679.workers.dev", "type": "b2", "sections": [["全部最新", ""], ["吃瓜日报", "cgkx"], ["每日大赛", "mrds"], ["AI短剧", "aidj"], ["AV剧场", "crxs"]]}, {"id": "cg51", "name": "51吃瓜", "host": "https://51cg1.com", "cgHost": "", "picCdn": "https://pic.gyezbp.cn", "worker": "https://chigua-img-proxy.yishengheqiu7679.workers.dev", "type": "b2", "sections": [["全部最新", ""], ["今日吃瓜", "wpcz"], ["AI成人短剧", "cbdj"], ["每日大赛", "mrds"], ["网黄合集", "whhj"]]}, {"id": "cg91", "name": "91吃瓜", "host": "https://www.91cg1.com", "cgHost": "", "picCdn": "https://pic.hdhwqx.cn", "worker": "https://chigua-img-proxy.yishengheqiu7679.workers.dev", "type": "b2", "sections": [["全部最新", ""], ["今日吃瓜", "zxcghl"], ["AI短剧", "dydj"], ["ST精选", "stjx"], ["每日大赛", "mrds"]]}, {"id": "cg718", "name": "718吃瓜", "host": "https://www.718yule.com", "cgHost": "", "picCdn": "", "worker": "https://718haibao.peiqi192192.workers.dev/img", "type": "b2_718", "sections": [["全部最新", ""], ["每日吃瓜", "daily-gossip"], ["热门吃瓜", "top-stories"], ["反差婊曝光", "contrast-reveal"], ["吃瓜TOP榜", "week-top"]]}, {"id": "dycg", "name": "抖音吃瓜", "host": "https://dychigua.com", "cgHost": "", "picCdn": "https://pic.gyezbp.cn", "worker": "https://1024chigua.yishengheqiu7679.workers.dev", "type": "b2", "sections": [["全部最新", ""], ["今日推荐", "newUpdate"], ["混剪PMV", "rmdg"], ["主题大赛", "hwcg"], ["热搜吃瓜", "hjll"]]}, {"id": "ahl", "name": "爱黑料", "host": "https://aiheiliao1.com", "cgHost": "", "picCdn": "", "worker": "", "type": "b2", "sections": [["全部最新", ""], ["今日吃瓜", "newUpdate"], ["热门大瓜", "rmdg"], ["黑料大事件", "hwcg"], ["网红明星", "whmx"]]}, {"id": "dj57", "name": "57吃瓜", "host": "https://57duanju.org", "cgHost": "https://57cg4.com", "picCdn": "", "worker": "", "type": "dj57", "sections": [["全部最新", ""], ["成人AI短剧", "aichengduanju"], ["热门精选", "hot"], ["今日吃瓜", "jrcg"], ["每日大赛", "mrds"]]}];
const TITLE_BLOCK =
  /偷拍|探花|学生|校园|萝莉|乱伦|迷奸|强奸|下药|破处|未成年|私拍|泄密|处女|少女|幼女|初中|高中|小学|母子|父女|兄妹|姐弟|师生|猎奇|重口|换脸/;
const AD_BLOCK =
  /重金求稿|高价收购|商务合作|吃瓜导航|我要投稿|关于我们|博业体育|澳门威尼斯|约炮|成人直播|同城交友/;
const SKIP_AIDS = { "139553": 1, "14": 1, "22245": 1, "22877": 1, "22747": 1, "20261": 1 };

const CATEGORIES = [];
for (const p of PLATFORMS) {
  for (const [name, slug] of p.sections) {
    CATEGORIES.push({
      id: p.id + ":" + slug,
      label: p.name + "·" + name,
      pid: p.id,
      slug,
    });
  }
}

export const meta = {
  id: "cgqjt",
  name: "吃瓜全家桶",
  version: "1.0.0",
  protocol: 1,
  description: "吃瓜全家桶 · 8 站聚合 · 40 分类 · 搜索 · 封面代理直链 · 多片段播放",
  kind: "source",
  mature: true,
  linkDomains: PLATFORMS.map((p) => p.host.replace("https://", "")),
  defaultHeaders: { "User-Agent": UA, Referer: "https://cgw666.com/" },
  timeouts: { read: 25, playback: 30 },
};

export default function (hg) {
  const platById = {};
  for (const p of PLATFORMS) platById[p.id] = p;

  // ---------- 并发上限 ----------
  let fetchActive = 0;
  const fetchQueue = [];
  function acquireSlot() {
    if (fetchActive < 4) { fetchActive++; return Promise.resolve(); }
    return new Promise((resolve, reject) => {
      const waiter = { resolve, reject, timer: null };
      waiter.timer = setTimeout(() => {
        const i = fetchQueue.indexOf(waiter);
        if (i > -1) fetchQueue.splice(i, 1);
        const e = new Error("加载排队超时，请点重试");
        e.code = "BUSY";
        reject(e);
      }, 15000);
      fetchQueue.push(waiter);
    });
  }
  function releaseSlot() {
    const waiter = fetchQueue.shift();
    if (waiter) { clearTimeout(waiter.timer); waiter.resolve(); }
    else if (fetchActive > 0) fetchActive--;
  }

  async function fetchText(url, referer, timeoutMs) {
    await acquireSlot();
    try {
      const res = await hg.http.fetch({
        url,
        method: "GET",
        headers: {
          "User-Agent": UA,
          Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
          "Accept-Language": "zh-CN,zh;q=0.9",
          Referer: referer || url,
        },
        responseType: "text",
        timeoutMs: Math.max(2000, Math.min(7000, timeoutMs || 6000)),
        credentials: "omit",
      });
      if (!res.ok) return "";
      return String(res.data || "");
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
      return "";
    } finally {
      releaseSlot();
    }
  }

  // ---------- 文本与封面 ----------
  function clean(s) {
    return String(s == null ? "" : s)
      .replace(/<[^>]+>/g, " ")
      .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => {
        try { return String.fromCodePoint(parseInt(h, 16)); } catch (e) { return " "; }
      })
      .replace(/&#(\d+);/g, (_, d) => {
        try { return String.fromCodePoint(parseInt(d, 10)); } catch (e) { return " "; }
      })
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  function cleanTitle(raw) {
    return clean(raw).replace(/\s*(?:热搜\s*HOT|HOT|置顶|独家|NEW|吃瓜\s*HOT|爆料\s*HOT|\|\s*吃瓜718)\s*$/i, "").trim();
  }
  function entityDecode(s) {
    return String(s || "")
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
      .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  }
  function picOk(v) {
    const s = String(v || "").trim();
    if (!s || s.indexOf("img-placeholder") > -1 || s.indexOf("logo") > -1 ||
        s.indexOf("avatar") > -1 || s.indexOf(".svg") > -1 ||
        s.indexOf("${") > -1 || /\s/.test(s)) return false;
    return true;
  }
  function formatPoster(raw, plat) {
    let p = String(raw || "").trim().replace(/^['"]|['"]$/g, "").replace(/&amp;/g, "&");
    if (!p) return "";
    if (plat.type === "b2_718") {
      p = p.replace(/^https?:\/\/[^/]+\//, "").replace(/^\/+/, "");
      return (plat.worker || "") + "/" + p;
    }
    const picCdn = plat.picCdn || "https://pic.gyezbp.cn";
    if (p.indexOf("//") === 0) p = "https:" + p;
    else if (/^https?:\/\//i.test(p)) { /* keep */ }
    else if (/^\/?(upload|image|hc)/.test(p)) p = picCdn + (p.charAt(0) === "/" ? p : "/" + p);
    else if (p.charAt(0) === "/") p = plat.host + p;
    else return "";
    if (plat.worker && plat.id !== "ahl" && plat.id !== "dj57") {
      return plat.worker + "/?url=" + encodeURIComponent(p);
    }
    return p;
  }
  function extractCardPic(inner) {
    let m;
    const pats = [
      /loadBannerDirect\s*\(\s*['"]([^'"]+)['"]/i,
      /loadImage\s*\(\s*['"]([^'"]+)['"]/i,
    ];
    for (const re of pats) {
      m = re.exec(inner);
      if (m && picOk(m[1])) return m[1].trim();
    }
    for (const attr of ["data-banner", "data-src", "data-original", "data-bg", "data-pic", "content"]) {
      const re = new RegExp(attr + "=[\"']([^\"']+)[\"']", "gi");
      while ((m = re.exec(inner)) !== null) {
        const v = m[1].trim();
        if (!picOk(v)) continue;
        if (attr === "content" && !/\.(jpg|jpeg|png|webp|gif)/i.test(v)) continue;
        return v;
      }
    }
    m = /<img[^>]+src=["']([^"']+)["']/i.exec(inner);
    if (m && picOk(m[1])) return m[1].trim();
    return "";
  }

  // ---------- 列表解析 ----------
  function parseCards(html, plat) {
    const items = [];
    if (!html) return items;
    const seen = {};
    if (plat.type === "dj57") {
      const re = /<a[^>]+href=["'](?:https?:\/\/[^/]+)?\/events\/(\d+)\/?["'][^>]*>([\s\S]*?)<\/a>/gi;
      let m;
      while ((m = re.exec(html)) !== null) {
        const aid = m[1];
        if (seen[aid]) continue;
        seen[aid] = 1;
        const tm = /<h[23][^>]*>([\s\S]*?)<\/h[23]>/i.exec(m[2]);
        const name = cleanTitle(tm ? tm[1] : m[2]) || ("短剧热点 " + aid);
        if (TITLE_BLOCK.test(name) || AD_BLOCK.test(name)) continue;
        const im = /<img[^>]+src=["']([^"']+)["']/i.exec(m[2]);
        items.push({ pid: plat.id, aid, title: name, coverRaw: im ? im[1] : "", date: "" });
      }
      return items;
    }
    const bannerMap = {};
    let bm;
    const bannerRe = /loadBannerDirect\(['"]([^'"]+)['"]\s*,\s*['"][^'"]*['"]\s*,\s*document\.querySelector\(['"]#post-card-(\d+)['"]\)\)/g;
    while ((bm = bannerRe.exec(html)) !== null) bannerMap[bm[2]] = bm[1];
    const cleaned = html
      .replace(/<div[^>]+class=["'][^"']*xqbj-recommand[^"']*["'][\s\S]*?<\/div>\s*<\/div>\s*<\/div>/gi, " ")
      .replace(/<aside[\s\S]*?<\/aside>/gi, " ")
      .replace(/<div[^>]+class=["'][^"']*(?:widget|sidebar)[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, " ");
    let blocks = [];
    let am;
    const articleRe = /<article[^>]*>([\s\S]*?)<\/article>/gi;
    while ((am = articleRe.exec(cleaned)) !== null) blocks.push(am[1]);
    if (!blocks.length) {
      const pcRe = /<div[^>]+class=["'][^"']*post-card[^"']*["'][^>]*>[\s\S]*?<\/div>\s*<\/div>/gi;
      while ((am = pcRe.exec(cleaned)) !== null) blocks.push(am[0]);
    }
    for (const inner of blocks) {
      if (inner.indexOf("post-card-ads") > -1 || inner.indexOf("ad-card") > -1 ||
          inner.indexOf("ad-item") > -1 || inner.indexOf('itemprop="sponsor"') > -1 ||
          inner.indexOf("post-sticky") > -1) continue;
      const idm = /id=["']post-card-(\d+)["']/.exec(inner) || /\/archives\/(\d+)\//.exec(inner);
      if (!idm) continue;
      const aid = idm[1];
      if (seen[aid] || SKIP_AIDS[aid]) continue;
      const tm = /<h[234][^>]*class=["'][^"']*post-card-title[^"']*["'][^>]*>([\s\S]*?)<\/h[234]>/i.exec(inner) ||
                 /<h[234][^>]*>([\s\S]*?)<\/h[234]>/i.exec(inner);
      let rawTitle = tm ? tm[1] : "";
      const cut = rawTitle.search(/<div|<span|<p/i);
      if (cut > -1) rawTitle = rawTitle.slice(0, cut);
      const name = cleanTitle(rawTitle);
      if (!name || name.indexOf("display-none") > -1) continue;
      if (TITLE_BLOCK.test(name) || AD_BLOCK.test(name) || AD_BLOCK.test(inner)) continue;
      seen[aid] = 1;
      const dm = /itemprop=["'](?:datePublished|dateModified)["'][^>]+content=["'](\d{4}-\d{2}-\d{2})/i.exec(inner) ||
                 /(\d{4}[-/]\d{1,2}[-/]\d{1,2})/.exec(inner);
      let pic = extractCardPic(inner);
      if (!pic && bannerMap[aid]) pic = bannerMap[aid];
      items.push({ pid: plat.id, aid, title: name, coverRaw: pic, date: dm ? dm[1] : "" });
    }
    return items;
  }

  function toItem(it) {
    const plat = platById[it.pid];
    const coverUrl = formatPoster(it.coverRaw, plat);
    const cover = coverUrl
      ? { url: coverUrl, headers: { "User-Agent": UA, Referer: plat.host + "/" } }
      : undefined;
    const publishedAt = it.date ? Date.parse(it.date + "T00:00:00+08:00") : undefined;
    return {
      id: it.pid + ":" + it.aid,
      title: it.title.slice(0, 200),
      type: "movie",
      cover,
      backdrop: cover,
      episodeCount: 1,
      entryEpisodeId: "seg-0",
      publishedAt: isFinite(publishedAt) ? publishedAt : undefined,
      updatedAt: isFinite(publishedAt) ? publishedAt : undefined,
      tags: [plat.name],
    };
  }

  function listUrl(plat, slug, page) {
    if (plat.type === "dj57") {
      const host = (slug === "" || slug === "aichengduanju" || slug === "hot")
        ? plat.host : (plat.cgHost || plat.host);
      if (!slug) return page > 1 ? host + "/page/" + page + "/" : host + "/";
      return page > 1 ? host + "/" + slug + "/" + page + "/" : host + "/" + slug + "/";
    }
    if (!slug) return page > 1 ? plat.host + "/page/" + page + "/" : plat.host + "/";
    return page > 1
      ? plat.host + "/category/" + slug + "/" + page + "/"
      : plat.host + "/category/" + slug + "/";
  }

  const listMem = new Map();
  async function catalogList(catId, page) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    if (!cat) throw new hg.PluginError("INVALID_ARGUMENT", "吃瓜全家桶没有分类 " + catId);
    const plat = platById[cat.pid];
    const ck = catId + "@" + page;
    const hit = listMem.get(ck);
    if (hit && Date.now() - hit.t < 180000) return hit.v;
    let saved = null;
    if (page === 1) {
      try { saved = await hg.storage.get("catcache:" + catId); } catch (e) { /* 忽略 */ }
      if (saved && Array.isArray(saved.items) && saved.items.length &&
          Date.now() - (saved.t || 0) < 600000) {
        return { items: saved.items, next: saved.next || null };
      }
    }
    const html = await fetchText(listUrl(plat, cat.slug, page), plat.host + "/", 6000);
    const raw = parseCards(html, plat);
    if (!raw.length) {
      if (saved && Array.isArray(saved.items) && saved.items.length) {
        return { items: saved.items, next: saved.next || null };
      }
      throw new hg.PluginError("NETWORK", plat.name + "列表打不开，请点重试");
    }
    const result = {
      items: raw.map(toItem),
      next: raw.length >= 8 ? String(page + 1) : null,
    };
    listMem.set(ck, { t: Date.now(), v: result });
    if (page === 1) {
      try {
        await hg.storage.set("catcache:" + catId,
          { t: Date.now(), items: result.items, next: result.next }, { ttlSec: 1800 });
      } catch (e) { /* 忽略 */ }
    }
    return result;
  }

  // ---------- 详情与播放 ----------
  function cleanStreamUrl(v) {
    let s = entityDecode(String(v || "")).trim().replace(/\\\//g, "/");
    if (s.indexOf("//") === 0) s = "https:" + s;
    return /^https?:\/\//i.test(s) ? s : "";
  }
  function extractVideoUrls(html) {
    const seen = {};
    const out = [];
    const push = (v) => {
      const c = cleanStreamUrl(v);
      if (c && !seen[c] && c.toLowerCase().indexOf("logo") < 0) { seen[c] = 1; out.push(c); }
    };
    if (!html) return out;
    let m = /id=["']article-videos["'][^>]+data-url=(["'])([\s\S]*?)\1/i.exec(html) ||
            /data-url=(["'])([\s\S]*?)\1/i.exec(html);
    if (m && m[2]) {
      const raw = entityDecode(m[2]).trim();
      if (raw.charAt(0) === "[") {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) parsed.forEach((v) => { if (typeof v === "string") push(v); });
        } catch (e) {
          (raw.match(/https?:\/\/[^\s"'<>]+/g) || []).forEach(push);
        }
      } else if (raw) push(raw);
    }
    if (!out.length) {
      const cfgRe = /data-config=(["'])([\s\S]*?)\1/gi;
      while ((m = cfgRe.exec(html)) !== null) {
        const raw = entityDecode(m[2]);
        let v = "";
        try {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.video && parsed.video.url) v = parsed.video.url;
          if (!v && parsed && parsed.url) v = parsed.url;
          if (!v && parsed && parsed.url2) v = parsed.url2;
          if (!v && parsed && parsed.video_h265 && parsed.video_h265.url) v = parsed.video_h265.url;
        } catch (e) {
          const um = /["']url2?["']\s*:\s*["']([^"']+)["']/i.exec(raw);
          if (um) v = um[1];
        }
        if (v) push(v);
      }
    }
    if (!out.length) {
      const vRe = /<video([^>]+)>/gi;
      while ((m = vRe.exec(html)) !== null) {
        const hm = /(?:data-hls-src|data-src|src)=["']([^"']+)["']/i.exec(m[1]);
        if (hm) push(hm[1]);
      }
    }
    if (!out.length) {
      const sRe = /["'](https?:[\\/]+[^"'\s]+\.(?:m3u8|mp4)[^"'\s]*)["']/gi;
      while ((m = sRe.exec(html)) !== null) push(m[1]);
    }
    return out;
  }

  function detailUrl(plat, aid) {
    return plat.type === "dj57"
      ? plat.host + "/events/" + aid + "/"
      : plat.host + "/archives/" + aid + "/";
  }
  const detailMem = new Map();
  async function fetchDetail(id) {
    const hit = detailMem.get(id);
    if (hit && Date.now() - hit.t < 120000) return hit.v;
    const parts = String(id || "").split(":");
    const plat = platById[parts[0]];
    const aid = parts[1] || "";
    if (!plat || !/^\d+$/.test(aid)) {
      throw new hg.PluginError("INVALID_ARGUMENT", "吃瓜全家桶影片 ID 无效");
    }
    let html = await fetchText(detailUrl(plat, aid), plat.host + "/", 7000);
    if (!html && plat.type === "dj57" && plat.cgHost) {
      html = await fetchText(plat.cgHost + "/events/" + aid + "/", plat.host + "/", 7000);
    }
    if (!html) throw new hg.PluginError("NETWORK", plat.name + "详情打不开，请重试");
    const tm = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
    const title = tm ? cleanTitle(tm[1]) : plat.name + " " + aid;
    if (TITLE_BLOCK.test(title)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    let urls = extractVideoUrls(html);
    if (!urls.length) {
      // 合集篇：正文里子篇链接逐个取播放地址（最多 6 篇）
      const bodyM = /<div[^>]+class=["'][^"']*post-content[^"']*["'][^>]*>([\s\S]*?)(?:<div[^>]+class=["'][^"']*(?:post-footer|post-tags|comments)["'][^>]*>|<\/article>)/i.exec(html);
      const body = bodyM ? bodyM[1] : html;
      const subIds = [];
      const seenSub = {};
      let sm;
      const subRe = /<a[^>]+href=["'](?:https?:\/\/[^/]+)?\/(?:archives|events)\/(\d+)\/?["'][^>]*>/gi;
      while ((sm = subRe.exec(body)) !== null && subIds.length < 6) {
        if (sm[1] !== aid && !seenSub[sm[1]] && sm[1] !== "139553") {
          seenSub[sm[1]] = 1;
          subIds.push(sm[1]);
        }
      }
      for (const sid of subIds) {
        const subHtml = await fetchText(detailUrl(plat, sid), plat.host + "/", 6000);
        urls = urls.concat(extractVideoUrls(subHtml));
        if (urls.length >= 10) break;
      }
    }
    if (!urls.length) {
      throw new hg.PluginError("CONTENT_LOCKED", "该篇暂无播放地址，请换一篇");
    }
    const dm = /itemprop=["'](?:datePublished|dateModified)["'][^>]+content=["'](\d{4}-\d{2}-\d{2})/i.exec(html);
    const coverUrl = formatPoster(extractCardPic(html), plat);
    const out = { plat, aid, title, urls, date: dm ? dm[1] : "", coverUrl };
    detailMem.set(id, { t: Date.now(), v: out });
    return out;
  }

  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }

  return {
    home: {
      async getSections() {
        const picks = ["cgw:", "cg51:", "cg718:", "dycg:"];
        const sections = [];
        await Promise.all(picks.map(async (catId) => {
          try {
            const got = await catalogList(catId, 1);
            if (got.items.length) {
              const cat = CATEGORIES.filter((c) => c.id === catId)[0];
              sections.push({
                id: catId, title: cat.label, layout: "row",
                imageAspect: "landscape", items: got.items.slice(0, 20), more: true,
              });
            }
          } catch (e) { /* 单站失败不挡首页 */ }
        }));
        if (!sections.length) {
          throw new hg.PluginError("NETWORK", "吃瓜全家桶站点打不开，请重试");
        }
        return { items: sections, next: null };
      },
      async listSection(params) {
        return catalogList(String(params.sectionId || "cgw:"), pageOf(params.cursor));
      },
    },
    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params) {
        return catalogList(String(params.categoryId || "cgw:"), pageOf(params.cursor));
      },
    },
    search: {
      async search(params) {
        const kw = String(params.query || "").trim();
        if (!kw || TITLE_BLOCK.test(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        const enc = encodeURIComponent(kw);
        const all = [];
        const seenTitles = {};
        await Promise.all(PLATFORMS.map(async (plat) => {
          const url = plat.host + "/search/" + enc + "/" + (page > 1 ? page + "/" : "");
          const html = await fetchText(url, plat.host + "/", 6000);
          for (const it of parseCards(html, plat)) {
            if (!seenTitles[it.title]) {
              seenTitles[it.title] = 1;
              all.push(toItem(it));
            }
          }
        }));
        return { items: all.slice(0, 60), next: all.length >= 20 ? String(page + 1) : null };
      },
    },
    media: {
      async getDetail(params) {
        const id = String((params && params.id) || "").trim();
        const d = await fetchDetail(id);
        const cover = d.coverUrl
          ? { url: d.coverUrl, headers: { "User-Agent": UA, Referer: d.plat.host + "/" } }
          : undefined;
        const publishedAt = d.date ? Date.parse(d.date + "T00:00:00+08:00") : undefined;
        return {
          id,
          title: d.title.slice(0, 200),
          type: "movie",
          cover,
          backdrop: cover,
          description: (d.date ? "更新：" + d.date + "\n" : "") + "来源：" + d.plat.name,
          episodeCount: d.urls.length,
          publishedAt: isFinite(publishedAt) ? publishedAt : undefined,
          updatedAt: isFinite(publishedAt) ? publishedAt : undefined,
          playlists: [{
            id: "main",
            label: "正片",
            kind: "main",
            episodes: d.urls.map((u, i) => ({
              id: "seg-" + i,
              index: i + 1,
              label: d.urls.length > 1 ? "片段 " + (i + 1) : "正片",
              title: d.title,
              thumbnail: cover,
            })),
          }],
        };
      },
      async resolvePlayback(params) {
        const id = String((params && params.mediaId) || "").trim();
        const epM = /^seg-(\d+)$/.exec(String((params && params.episodeId) || ""));
        const idx = epM ? parseInt(epM[1], 10) : 0;
        const d = await fetchDetail(id);
        const url = d.urls[idx] || d.urls[0];
        return {
          streams: [{
            url,
            kind: "media",
            format: /\.mp4(?:$|[?#&])/i.test(url) ? "mp4" : "hls",
            label: "正片",
            headers: { "User-Agent": UA, Referer: d.plat.host + "/" },
          }],
        };
      },
      async matchUrl(params) {
        const u = String((params && params.url) || "");
        for (const p of PLATFORMS) {
          if (u.indexOf(p.host) === 0) {
            const m = /\/(?:archives|events)\/(\d+)\/?/.exec(u);
            if (m) return { mediaId: p.id + ":" + m[1], episodeId: "seg-0" };
          }
        }
        return null;
      },
    },
    endpoints: {
      async list() {
        return PLATFORMS.map((p) => ({
          id: p.host.replace("https://", ""),
          label: p.name + " " + p.host.replace("https://", ""),
          url: p.host,
        }));
      },
    },
  };
}
