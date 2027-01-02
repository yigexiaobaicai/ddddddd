// 5G天天爽 — 小果影视站源模块（API 1）
// 入口域名 302 跳到随机子域名站点，内容在 /{seg}/ 前缀下（seg 藏在 app.js 的 atob 里，
// 每条线路不同）；入口域名跳转保留路径，所以用入口域名+seg 也能抓内容。
// 列表/详情服务端渲染：/{seg}/category/{id}/、/{seg}/tags/{名}/、/{seg}/vd/{id}/，
// 分页 /page/{n}/。搜索接口 /api/search/video?keyword=&page=（需 Referer）。
// 封面 webp 直链（pic 域名 :1443）；播放 data-route1..3 + data-m3u8 拼三线路 m3u8，
// 清单含 500kb/300kb 两档，分片同域 :32902、AES-128 密钥相对路径。
// 线路全挂时逐个入口域名抓 shell→app.js 解析新 seg 自动换线。
// v1.0.1：被排除标签条目在列表阶段过滤（标签页黑名单落盘缓存+深页扩展+标题关键词）。
// v1.0.2：资源域名轮换到新后缀+seg 变化，更新线路/白名单、丢弃存的旧线路、收紧总预算。
// v1.0.3：seg 又轮换（wbpt2/ij8abf 失效）致详情串行试死线路一直加载；只用入口域名线路、
// 先试前两条不行立刻抓新 seg、总预算封顶、分类失败直接报错不出假条目。
// v1.0.4：真机详情仍转圈。实测入口 302 跳资源域名共两跳、每跳约 1.7 秒，
// 单请求 3.5 秒上限正好把详情掐死、再串行试线+抓 seg 超宿主时限被取消。
// 改：单请求放宽 7 秒、总预算 12 秒封顶；详情快路——封面 pic/{hash}/ 与
// m3u8 {hash}/ 同 hash，卡片 hash + 落盘的播放线路直接出章节、零请求；
// 慢路抓到详情页时把 route 线路落盘供后续快路用。
const SOURCE_NAME = "5G天天爽";
const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const ENTRIES = ["www.qmcjb9q.com", "www.2gh8ebcdz.com", "www.8a65kwbm.com", "www.cmm56g3.com", "www.vfwvy586q.com"];
// v1.0.2（2026-12-27 探活）：资源域名已轮换到新后缀、seg 部分变化，旧线路只剩空壳。
// 资源子域名后缀轮换很快，只用入口域名（跳转保留路径）；seg 2026-12-27 下午探活
const DEFAULT_LINES = [
  { host: "www.qmcjb9q.com", seg: "98c8ixz" },
  { host: "www.2gh8ebcdz.com", seg: "vqob4" },
  { host: "www.8a65kwbm.com", seg: "q8xys4a" },
  { host: "www.cmm56g3.com", seg: "figmew" },
];
const PIC_BASE = "https://4keqz4.j5nw3bt7.com:1443/";
// 排除敏感标签分类；详情/搜索命中也拒绝
const EXCLUDED_TAGS = ["探花系列", "自拍偷拍", "年轻萝莉", "教师学生", "家庭乱伦", "下药迷奸", "强奸虐待", "厕所偷拍", "破处"];
// 标题强关键词兜底（黑名单未覆盖的深页条目）；只放指向明确的词
const EXCLUDED_TITLE_WORDS = ["探花", "偷拍", "私拍泄密", "萝莉", "乱伦", "迷奸", "强奸", "破处", "下药"];
const CATEGORIES = [
  ["c1", "大陆", "/category/1/"], ["c2", "日韩", "/category/2/"],
  ["c3", "欧美", "/category/3/"], ["c4", "动漫", "/category/4/"],
  ["c5", "三级", "/category/5/"],
  ["t-人妻熟女", "人妻熟女", "/tags/人妻熟女/"], ["t-网红主播", "网红主播", "/tags/网红主播/"],
  ["t-中文字幕", "中文字幕", "/tags/中文字幕/"], ["t-国产AV", "国产AV", "/tags/国产AV/"],
  ["t-SWAG", "SWAG", "/tags/SWAG/"], ["t-香港三级", "香港三级", "/tags/香港三级/"],
  ["t-韩国三级", "韩国三级", "/tags/韩国三级/"], ["t-欧美三级", "欧美三级", "/tags/欧美三级/"],
  ["t-角色扮演", "角色扮演", "/tags/角色扮演/"], ["t-丝袜", "丝袜", "/tags/丝袜/"],
  ["t-制服", "制服", "/tags/制服/"],
].map(([id, name, path]) => ({ id, name, path }));

function truncate(t, n) { const s = String(t == null ? "" : t).trim(); const c = Array.from(s); return c.length <= n ? s : c.slice(0, n).join("") + "…"; }
function unescapeHtml(s) {
  return String(s || "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ").trim();
}
let stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  let s = {};
  try { const raw = host.loadState("state"); if (raw) s = JSON.parse(raw) || {}; } catch (e) {}
  // v1.0.2 前存的旧线路已轮换失效，丢弃（黑名单/卡片保留）
  const saved = (s.ver >= 3 && Array.isArray(s.lines)) ? s.lines.filter((l) => l && l.host && l.seg) : [];
  const lines = saved.slice();
  DEFAULT_LINES.forEach((l) => { if (!lines.some((x) => x.host === l.host)) lines.push(l); });
  stateCache = { ver: 3, lines, cards: s.cards && typeof s.cards === "object" ? s.cards : {},
    routes: Array.isArray(s.routes) ? s.routes.filter((r) => /^https?:\/\//.test(r)) : [],
    excl: s.excl && typeof s.excl === "object" ? s.excl : null };
  return stateCache;
}
function saveState() { try { host.saveState("state", JSON.stringify(stateCache)); } catch (e) {} }
function httpGet(url, referer, timeoutMs) {
  const headers = { "User-Agent": UA, Accept: "*/*", "Accept-Encoding": "identity" };
  if (referer) headers.Referer = referer;
  const res = host.fetch({ method: "GET", url, headers, followRedirects: true, timeoutMs: timeoutMs || 4000 });
  return { body: res && res.body != null ? String(res.body) : "", status: res && typeof res.status === "number" ? res.status : 0, blocked: !!(res && res.blocked) };
}
function b64decode(s) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "", buf = 0, bits = 0;
  for (const ch of String(s).replace(/=+$/, "")) {
    const v = chars.indexOf(ch);
    if (v < 0) continue;
    buf = (buf << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out += String.fromCharCode((buf >> bits) & 0xff); }
  }
  return out;
}
// 入口域名抓 shell -> app.js -> seg；入口跳转保留路径，入口域名本身即可作线路 host
function discoverLines(deadline) {
  const found = [];
  for (const entry of ENTRIES) {
    if (Date.now() > deadline || found.length >= 2) break;
    try {
      const shell = httpGet("https://" + entry + "/", "");
      if (!shell.body) continue;
      let seg = "";
      const bodyUrl = /data-body-url=\/?([a-z0-9]+)/i.exec(shell.body);
      if (bodyUrl) seg = bodyUrl[1];
      if (!seg) {
        const inline = /atob\("([A-Za-z0-9+/=]+)"\)/.exec(shell.body);
        if (inline) seg = b64decode(inline[1]);
      }
      if (!seg) {
        const m = /src=\/?((?:assets|js)\/app\.[a-z0-9]+\.js)/.exec(shell.body);
        if (!m) continue;
        const app = httpGet("https://" + entry + "/" + m[1], "https://" + entry + "/");
        const am = /atob\("([A-Za-z0-9+/=]+)"\)/.exec(app.body);
        if (am) seg = b64decode(am[1]);
      }
      if (seg && /^[a-z0-9]+$/i.test(seg)) found.push({ host: entry, seg });
    } catch (e) {}
  }
  return found;
}
// path 以 / 开头（不含 seg）；validate(body) 判断是否拿到真内容
function fetchContent(path, validate) {
  const st = loadState();
  const deadline = Date.now() + 12000;
  const tried = {};
  const attempt = (lines) => {
    for (const line of lines) {
      const remain = deadline - Date.now();
      if (remain < 800) break;
      const key = line.host + "/" + line.seg;
      if (tried[key]) continue;
      tried[key] = 1;
      try {
        const url = "https://" + line.host + "/" + line.seg + path;
        const r = httpGet(url, "https://" + line.host + "/", Math.min(7000, remain));
        if (r.blocked || r.status < 200 || r.status >= 300 || !r.body) continue;
        if (!validate(r.body)) continue;
        if (st.lines[0] !== line) { st.lines = [line].concat(st.lines.filter((x) => x !== line)); saveState(); }
        return { body: r.body, line };
      } catch (e) {}
    }
    return null;
  };
  // 先试最可能活的前两条；不行立刻抓新 seg（seg 轮换是主因），别串行试完所有死线路
  let got = attempt(st.lines.slice(0, 2));
  if (!got && Date.now() < deadline - 3000) {
    const fresh = discoverLines(deadline - 2500);
    if (fresh.length) {
      got = attempt(fresh);
      if (got) { st.lines = fresh.concat(st.lines.filter((x) => !fresh.some((f) => f.host === x.host))); saveState(); }
    }
  }
  if (!got) got = attempt(st.lines.slice(2));
  if (!got) throw new Error(SOURCE_NAME + "站点打不开，请稍后重试");
  return got;
}

// ---- 被排除标签黑名单：列表页不带标签，靠 9 个被排除标签页的条目 id 建黑名单，
// 落盘缓存；深页时在时间预算内逐页扩展。标题关键词+详情拒绝作兜底。
function exclState() {
  const st = loadState();
  if (!st.excl || typeof st.excl !== "object") st.excl = { ids: {}, ts: 0, seenMax: 0, tagPage: {}, tagMin: {} };
  if (!st.excl.ids) st.excl.ids = {};
  if (!st.excl.tagPage) st.excl.tagPage = {};
  if (!st.excl.tagMin) st.excl.tagMin = {};
  return st.excl;
}
function fetchTagPageIds(line, tag, page) {
  const path = "/tags/" + encodeURIComponent(tag) + "/" + (page > 1 ? "page/" + page + "/" : "");
  const r = httpGet("https://" + line.host + "/" + line.seg + path, "https://" + line.host + "/", 4500);
  if (r.blocked || r.status < 200 || r.status >= 300 || !r.body) return null;
  const ids = [];
  const re = /<a href=\/vd\/(\d+)\/ class="card group">/g;
  let m;
  while ((m = re.exec(r.body))) ids.push(m[1]);
  return ids.length ? ids : null;
}
function mergeExclIds(ex, ids) {
  ids.forEach((id) => { ex.ids[id] = 1; });
  const keys = Object.keys(ex.ids);
  if (keys.length > 3000) {
    keys.sort((a, b) => Number(a) - Number(b));
    keys.slice(0, keys.length - 3000).forEach((k) => delete ex.ids[k]);
  }
}
// 刷新 9 个标签第一页（新条目/缓存过期时）；deadline 内尽量跑完
function refreshBlacklist(line, deadline, catalogMax) {
  const ex = exclState();
  let ok = 0;
  for (const tag of EXCLUDED_TAGS) {
    if (Date.now() > deadline - 2000) break;
    try {
      const ids = fetchTagPageIds(line, tag, 1);
      if (!ids) continue;
      mergeExclIds(ex, ids);
      ex.tagPage[tag] = 2;
      ex.tagMin[tag] = Math.min.apply(null, ids.map(Number));
      ok++;
    } catch (e) {}
  }
  if (ok) { ex.ts = Date.now(); ex.seenMax = Math.max(ex.seenMax || 0, catalogMax || 0); saveState(); }
  return ok;
}
// 深页扩展：某标签已抓到的最小 id 还高于本页最小 id 时，逐页往后抓直到覆盖或预算用完
function extendBlacklist(line, deadline, catalogMin) {
  const ex = exclState();
  let guard = 0;
  while (Date.now() < deadline - 2000 && guard++ < 24) {
    let target = null, bestGap = Infinity;
    for (const tag of EXCLUDED_TAGS) {
      const min = ex.tagMin[tag];
      const next = ex.tagPage[tag] || 2;
      if (min == null || min <= catalogMin || next > 40) continue;
      const gap = min - catalogMin;
      if (gap < bestGap) { bestGap = gap; target = tag; }
    }
    if (!target) break;
    try {
      const page = ex.tagPage[target] || 2;
      const ids = fetchTagPageIds(line, target, page);
      if (!ids) { ex.tagPage[target] = 41; continue; }
      mergeExclIds(ex, ids);
      ex.tagPage[target] = page + 1;
      ex.tagMin[target] = Math.min.apply(null, ids.map(Number));
    } catch (e) { ex.tagPage[target] = 41; }
  }
  saveState();
}
function isExcludedItem(v) {
  const ex = exclState();
  if (ex.ids[String(v.id)]) return true;
  const title = String(v.title || "");
  return EXCLUDED_TITLE_WORDS.some((w) => title.indexOf(w) >= 0);
}
function filterExcluded(items) { return items.filter((v) => !isExcludedItem(v)); }
function parseCards(html) {
  const items = [];
  const re = /<a href=\/vd\/(\d+)\/ class="card group">[\s\S]*?<img class="card-img lazy" data-src=([^\s>]+)[\s\S]*?<div class=card-title>([\s\S]*?)<\/div>/g;
  let m;
  while ((m = re.exec(html))) items.push({ id: m[1], cover: m[2], title: unescapeHtml(m[3]) });
  return items;
}
function itemToDrama(v) {
  const sid = String(v.id);
  const st = loadState();
  const hashM = /\/pic\/([a-f0-9]{32})\//.exec(v.cover || "");
  st.cards[sid] = { title: v.title || "", cover: v.cover || "", hash: hashM ? hashM[1] : "" };
  const keys = Object.keys(st.cards);
  if (keys.length > 120) keys.slice(0, keys.length - 120).forEach((k) => delete st.cards[k]);
  saveState();
  return {
    id: host.dramaId(sid), source: host.source, sourceId: sid,
    title: truncate(v.title, 512), name: truncate(v.title, 512),
    cover: v.cover || "", coverUrl: v.cover || "",
    remark: "", categoryName: v.typename || "",
    totalEpisode: 1, episodeCount: 1,
  };
}
function validCategory(category) {
  if (category == null || category === "") return true;
  let key = category;
  if (typeof key === "object") key = key.id || key.name || "";
  key = String(key).trim();
  if (!key || key === "全部" || key.toLowerCase() === "all") return true;
  return CATEGORIES.some((c) => c.id === key || c.name === key);
}

module.exports = {
  validCategory,
  categories() { return CATEGORIES.map((c) => ({ id: c.id, name: c.name })); },

  catalogPage(page, category) {
    const p = Math.max(1, Number(page) || 1);
    let key = category;
    if (key && typeof key === "object") key = key.id || key.name || "";
    key = String(key == null ? "" : key).trim();
    const cat = CATEGORIES.filter((c) => c.id === key || c.name === key)[0] || CATEGORIES[0];
    try {
      const started = Date.now();
      const path = encodeURI(cat.path) + (p > 1 ? "page/" + p + "/" : "");
      const got = fetchContent(path, (b) => b.indexOf("/vd/") >= 0);
      const rawItems = parseCards(got.body);
      if (!rawItems.length) throw new Error(SOURCE_NAME + "列表为空，请稍后重试");
      // 黑名单：无缓存/过期(2h)/出现一批新条目时刷新标签第一页；深页在预算内扩展
      const idsNum = rawItems.map((v) => Number(v.id) || 0);
      const catalogMax = Math.max.apply(null, idsNum);
      const catalogMin = Math.min.apply(null, idsNum);
      const ex = exclState();
      const deadline = started + 9000;
      let refreshed = false;
      if (!ex.ts || Date.now() - ex.ts > 2 * 3600 * 1000 || catalogMax > (ex.seenMax || 0) + 30) {
        refreshed = refreshBlacklist(got.line, deadline, catalogMax) > 0;
      } else if (catalogMax > (ex.seenMax || 0)) {
        ex.seenMax = catalogMax; saveState();
      }
      if (!refreshed) extendBlacklist(got.line, deadline, catalogMin);
      const items = filterExcluded(rawItems);
      return { items: items.map(itemToDrama), hasMore: got.body.indexOf("/page/" + (p + 1) + "/") >= 0 || rawItems.length >= 20 };
    } catch (e) {
      throw new Error(SOURCE_NAME + "分类" + cat.name + "加载失败，请下拉重试");
    }
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    const p = Math.max(1, Number(page) || 1);
    const st = loadState();
    const deadline = Date.now() + 10000;
    for (const line of st.lines) {
      if (Date.now() > deadline) break;
      try {
        const url = "https://" + line.host + "/api/search/video?keyword=" + encodeURIComponent(kw) + "&page=" + p;
        const r = httpGet(url, "https://" + line.host + "/search/");
        const j = JSON.parse(r.body);
        if (!j || j.code !== 0 || !j.data) continue;
        const list = (j.data.list || []).filter((v) => v && v.id &&
          !(Array.isArray(v.tags) && v.tags.some((t) => EXCLUDED_TAGS.indexOf(t) >= 0)) &&
          !isExcludedItem(v));
        return {
          items: list.map((v) => itemToDrama({
            id: v.id, title: v.title || "", typename: v.typename || "",
            cover: v.litpic ? PIC_BASE + String(v.litpic).replace(/^\/+/, "") : "",
          })),
          hasMore: p < (Number(j.data.total_pages) || 0),
        };
      } catch (e) {}
    }
    throw new Error(SOURCE_NAME + "搜索失败，请稍后重试");
  },

  detail(sourceId) {
    const sid = String(sourceId || "").trim();
    if (!/^\d+$/.test(sid)) throw new Error("这是加载失败的诊断条目，不是影片；请返回列表下拉刷新，或换个分类再试");
    // 快路：条目来自已过滤的列表/搜索，卡片封面 hash 即 m3u8 目录 hash，
    // 加上落盘的播放线路直接出章节，零请求、不会转圈
    const st0 = loadState();
    const card0 = st0.cards[sid];
    if (card0 && card0.hash && st0.routes.length && !isExcludedItem({ id: sid, title: card0.title })) {
      const chapters = st0.routes.map((route, i) => ({
        id: host.chapterId(sid, String(i + 1)), source: host.source,
        title: "线路" + (i + 1), currentEpisode: i + 1,
        videoUrl: route.replace(/\/+$/, "") + "/" + card0.hash + "/m3u8/index.m3u8",
        pageUrl: "https://" + st0.lines[0].host + "/vd/" + sid + "/",
        referer: "https://" + st0.lines[0].host + "/",
      }));
      return {
        drama: {
          id: host.dramaId(sid), source: host.source, sourceId: sid,
          title: truncate(card0.title || sid, 512), name: truncate(card0.title || sid, 512),
          desc: "", intro: "", cover: card0.cover || "", coverUrl: card0.cover || "",
          channelName: SOURCE_NAME, categoryName: "", remark: "",
          totalEpisode: chapters.length, episodeCount: chapters.length,
        },
        chapters,
      };
    }
    const got = fetchContent("/vd/" + sid + "/", (b) => b.indexOf("data-m3u8=") >= 0);
    const html = got.body;
    const tags = [];
    const tagRe = /<a href=\/tags\/[^>]*class=tag-badge>([^<]+)<\/a>/g;
    let tm;
    while ((tm = tagRe.exec(html))) tags.push(unescapeHtml(tm[1]));
    const catM = /<a href=\/category\/[^>]*class=tag-badge>([^<]+)<\/a>/.exec(html);
    const typename = catM ? unescapeHtml(catM[1]) : "";
    if (tags.some((t) => EXCLUDED_TAGS.indexOf(t) >= 0)) {
      const ex = exclState(); ex.ids[sid] = 1; saveState();
      throw new Error(SOURCE_NAME + "该内容属于学生/偷拍/探花等分类，插件不提供，请换一篇");
    }
    const titleM = /<div class="text-lg font-bold mb-2">([\s\S]*?)<\/div>/.exec(html);
    const card = loadState().cards[sid] || {};
    const title = (titleM && unescapeHtml(titleM[1])) || card.title || sid;
    const posterM = /data-poster=([^\s>]+)/.exec(html);
    const cover = (posterM && posterM[1]) || card.cover || "";
    const m3u8M = /data-m3u8=([^\s>]+)/.exec(html);
    const m3u8Path = m3u8M ? m3u8M[1] : "";
    const chapters = [];
    for (let i = 1; i <= 3; i++) {
      const rm = new RegExp("data-route" + i + "=([^\\s>]+)").exec(html);
      if (!rm || !m3u8Path) continue;
      const url = rm[1].replace(/\/+$/, "") + "/" + m3u8Path.replace(/^\/+/, "");
      chapters.push({
        id: host.chapterId(sid, String(i)), source: host.source,
        title: "线路" + i, currentEpisode: chapters.length + 1,
        videoUrl: url, pageUrl: "https://" + got.line.host + "/vd/" + sid + "/",
        referer: "https://" + got.line.host + "/",
      });
    }
    if (!chapters.length) throw new Error(SOURCE_NAME + "未找到播放地址，请刷新重试");
    // 落盘播放线路+本条 hash，后续详情走快路零请求
    const st1 = loadState();
    st1.routes = chapters.map((c) => c.videoUrl.replace(/\/[a-f0-9]{32}\/m3u8\/index\.m3u8$/, ""));
    const hashM2 = /^([a-f0-9]{32})\//.exec(m3u8Path);
    st1.cards[sid] = { title, cover, hash: hashM2 ? hashM2[1] : (card.hash || "") };
    saveState();
    const desc = [typename].concat(tags).filter(Boolean).join(" · ");
    const drama = {
      id: host.dramaId(sid), source: host.source, sourceId: sid,
      title: truncate(title, 512), name: truncate(title, 512),
      desc, intro: desc, cover, coverUrl: cover,
      channelName: SOURCE_NAME, categoryName: typename, remark: "",
      totalEpisode: chapters.length, episodeCount: chapters.length,
    };
    return { drama, chapters };
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    const url = String(chapter.videoUrl || "");
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "播放地址无效，请刷新详情");
    return {
      url, type: "hls",
      referer: chapter.referer || ("https://" + loadState().lines[0].host + "/"),
      headers: { "User-Agent": UA }, parser: false,
    };
  },
};
