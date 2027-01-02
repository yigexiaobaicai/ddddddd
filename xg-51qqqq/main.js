// 51青青青青 — 小果影视站源模块（模块 API 1）
// MacCMS 结构（据 2026-12-23 用户保存的首页/详情/播放页源码，与
// Miss中文站同一套程序）：/topic/ 首页、/vodtype/{id}.html 分类、
// /voddetail/{id}.html 详情、/vodplay/{id}-{sid}-{nid}.html 播放
// （player_aaaa，encrypt=1 为 unescape 编码的 m3u8）、
// /vodsearch/-------------.html?wd= 搜索。
// 真实域名按日期拼子域名跳 51qqqq10/11/12.cc，只放国内 IP；
// 全挂时抓落地页解析新域名。封面笔盒写法直链（cover/coverUrl
// 同一 http 地址、不预抓、不声明 cover）。
// 排除学生合集/乱伦精品/强奸乱伦/探花约炮/偷拍偷窥/重口激情/
// 换脸明星，黑名单+标题词在列表/搜索阶段过滤。详情显示更新日期。

const SOURCE_NAME = "51青青青青";
const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
// 日期→子域名映射表（2026-12-23 抓落地页 JS 核对，1-31 日、无月份维度，
// 两站同一张表；23 日 k9l0m1n2 与真机可用域名一致）。启动按当天日期拼域名排最前，
// 落地页抓取保留作映射表变更时的兜底。
const HOST_NAMES = ["51qqqq12.cc", "51qqqq10.cc", "51qqqq11.cc"];
const DAY_TOKENS = {
  1: "a1b2c3d4", 2: "e5f6g7h8", 3: "i9j0k1l2", 4: "m3n4o5p6", 5: "q7r8s9t0",
  6: "u1v2w3x4", 7: "y5z6a7b8", 8: "c9d0e1f2", 9: "g3h4i5j6", 10: "k7l8m9n0",
  11: "o1p2q3r4", 12: "s5t6u7v8", 13: "w9x0y1z2", 14: "a3b4c5d6", 15: "e7f8g9h0",
  16: "i1j2k3l4", 17: "m5n6o7p8", 18: "q9r0s1t2", 19: "u3v4w5x6", 20: "y7z8a9b0",
  21: "c1d2e3f4", 22: "g5h6i7j8", 23: "k9l0m1n2", 24: "o3p4q5r6", 25: "s7t8u9v0",
  26: "w1x2y3z4", 27: "a5b6c7d8", 28: "e9f0g1h2", 29: "i3j4k5l6", 30: "m7n8o9p0",
  31: "q1r2s3t4",
};
function todayHosts(saved) {
  const token = DAY_TOKENS[new Date().getDate()];
  if (!token) return [];
  // 保留存档里上次能用的主域名顺序（如 misszh19 在前），只换当天子域名
  const names = [];
  for (const h of saved || []) {
    const m = /^https?:\/\/[^.]+\.([^/]+)$/i.exec(String(h || ""));
    if (m && HOST_NAMES.indexOf(m[1].toLowerCase()) > -1 &&
        names.indexOf(m[1].toLowerCase()) < 0) names.push(m[1].toLowerCase());
  }
  for (const n of HOST_NAMES) if (names.indexOf(n) < 0) names.push(n);
  return names.map((n) => "https://" + token + "." + n);
}
function mergeHosts(saved) {
  const today = todayHosts(saved);
  const rest = (Array.isArray(saved) ? saved : []).filter((h) => {
    if (typeof h !== "string" || today.indexOf(h) > -1) return false;
    // 已过期的日期子域名（映射表内其他日期的 token）直接丢弃，不挡当天域名；
    // 映射表外发现的新域名保留在当天域名之后作兜底
    const m = /^https?:\/\/([a-z0-9]+)\.([^/]+)$/i.exec(h);
    if (m && HOST_NAMES.indexOf(m[2].toLowerCase()) > -1 &&
        Object.values(DAY_TOKENS).indexOf(m[1].toLowerCase()) > -1) return false;
    return true;
  });
  return today.concat(rest);
}
const DEFAULT_HOSTS = todayHosts([]);
const LANDING = [
  "https://8cpj7h.51qqqq6.com/%E6%9A%96%E9%98%B3/",
];
const CATEGORIES = [
  ["latest", "最新"], ["1", "国产传媒"], ["6", "麻豆视频"],
  ["7", "91制片厂"], ["8", "天美传媒"], ["9", "蜜桃传媒"],
  ["10", "皇家华人"], ["11", "星空传媒"], ["12", "精东影业"],
  ["20", "乐播传媒"], ["2", "国产剧情"], ["57", "兔子先生"],
  ["21", "杏吧原创"], ["22", "糖心Vlog"], ["24", "玩偶姐姐"],
  ["25", "mini传媒"], ["26", "大象传媒"], ["30", "成人头条"],
  ["31", "乌鸦传媒"], ["58", "网曝黑料"], ["60", "国产精品"],
  ["61", "华语AV"], ["62", "黑料吃瓜"], ["66", "日本无码"],
  ["67", "主播网红"], ["3", "特色仓库"], ["37", "国产自拍"],
  ["33", "女优明星"], ["34", "欧美激情"], ["29", "三级伦理"],
  ["35", "剧情动漫"], ["15", "SM调教"], ["69", "精品资源"],
  ["70", "女同性恋"], ["71", "日韩无码"], ["72", "网曝吃瓜"],
  ["75", "日韩主播"], ["76", "中文字幕"], ["77", "主播诱惑"],
  ["78", "热播片库"], ["79", "传媒剧情"], ["80", "抖阴短片"],
  ["81", "AV解说"], ["83", "VR视角"],
].map(([id, name]) => ({ id, name }));
const EXCLUDED_IDS = ["63", "64", "32", "65", "73", "74", "28", "82"];
const EXCLUDED_NAMES = ["学生合集", "乱伦精品", "强奸乱伦", "探花约炮", "偷拍偷窥", "重口激情", "换脸明星"];
const TITLE_BLOCK = /偷拍|探花|学生|校园|萝莉|乱伦|迷奸|强奸|轮奸|下药|破处|未成年|私拍|泄密|处女|少女|幼女|初中|高中|小学|母子|父女|兄妹|姐弟|师生|猎奇|重口|人兽|换脸/;

function truncate(text, limit) {
  const s = String(text == null ? "" : text).trim();
  const chars = Array.from(s);
  return chars.length <= limit ? s : chars.slice(0, limit).join("") + "…";
}
function decodeEntities(s) {
  let out = String(s == null ? "" : s);
  for (let i = 0; i < 2; i++) {
    const before = out;
    out = out
      .replace(/&#x([0-9a-fA-F]+);/g, (m, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch (e) { return m; } })
      .replace(/&#(\d+);/g, (m, n) => { try { return String.fromCodePoint(parseInt(n, 10)); } catch (e) { return m; } })
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, " ");
    if (out === before) break;
  }
  return out;
}
function clean(s) {
  return decodeEntities(String(s == null ? "" : s).replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ").trim();
}

let stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  let s = {};
  try {
    const raw = host.loadState("state");
    if (raw) s = JSON.parse(raw) || {};
  } catch (e) { /* 忽略 */ }
  const hosts = mergeHosts(
    Array.isArray(s.hosts) && s.hosts.length && typeof s.hosts[0] === "string"
      ? s.hosts : DEFAULT_HOSTS);
  stateCache = {
    hosts,
    cards: s.cards && typeof s.cards === "object" ? s.cards : {},
    deny: s.deny && typeof s.deny === "object" ? s.deny : { ids: {}, ts: 0 },
  };
  return stateCache;
}
function saveState() {
  try { host.saveState("state", JSON.stringify(stateCache)); } catch (e) { /* 忽略 */ }
}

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

function discoverHosts(deadline) {
  const found = [];
  for (const url of LANDING) {
    if (Date.now() > deadline) break;
    try {
      const r = httpGetRaw(url, url, 5000);
      if (r.blocked || r.status < 200 || r.status >= 400) continue;
      let m;
      const re = /https?:\/\/([a-z0-9-]+\.51qqqq\d+\.cc)/gi;
      while ((m = re.exec(r.body)) !== null) {
        const h = "https://" + m[1].toLowerCase();
        if (found.indexOf(h) < 0) found.push(h);
      }
      // 落地页脚本按日期映射子域名：抓映射表里的子域名串拼 51qqqq10/11/12
      if (!found.length) {
        const tokens = [];
        const tre = /["']([A-Za-z0-9]{8})["']/g;
        while ((m = tre.exec(r.body)) !== null) {
          const t = m[1].toLowerCase();
          if (/[a-z]/.test(t) && /[0-9]/.test(t) && tokens.indexOf(t) < 0) tokens.push(t);
        }
        // 优先找日期映射表里今天对应的子域名串
        const day = new Date().getDate();
        const dayRe = new RegExp('["\']?' + day + '["\']?\\s*[:=]\\s*["\']([A-Za-z0-9]{8})["\']');
        const dm = dayRe.exec(r.body);
        if (dm) {
          const t = dm[1].toLowerCase();
          const i = tokens.indexOf(t);
          if (i > 0) { tokens.splice(i, 1); tokens.unshift(t); }
          else if (i < 0) tokens.unshift(t);
        }
        for (const t of tokens.slice(0, 4)) {
          for (const n of [12, 10, 11]) found.push("https://" + t + ".51qqqq" + n + ".cc");
        }
      }
      if (found.length) break;
    } catch (e) { /* 试下一个 */ }
  }
  return found.slice(0, 6);
}

function fetchPaths(paths, validate) {
  const st = loadState();
  st.hosts = mergeHosts(st.hosts);
  const diag = [];
  const tried = {};
  const deadline = Date.now() + 14000;
  const attempt = (hosts) => {
    for (const h of hosts) {
      if (tried[h] || Date.now() > deadline) continue;
      tried[h] = 1;
      for (const path of paths) {
        if (Date.now() > deadline) break;
        try {
          const r = httpGetRaw(h + path, h + "/topic/", 7000);
          const ok = !r.blocked && r.status >= 200 && r.status < 300 && !r.gzip &&
            r.body.length > 1000 && (!validate || validate(r.body));
          diag.push(h.replace("https://", "") + path.split("?")[0] + ":" +
            (r.blocked ? "blocked" : r.status) + "/" + r.body.length + (r.gzip ? "/gzip" : ""));
          if (ok) {
            if (st.hosts[0] !== h) {
              st.hosts = [h].concat(st.hosts.filter((x) => x !== h));
              saveState();
            }
            return { host: h, html: r.body };
          }
          if (r.gzip && path.indexOf("?") < 0 && Date.now() < deadline) {
            const r2 = httpGetRaw(h + path + "?_t=" + Date.now(), h + "/topic/", 7000);
            if (!r2.blocked && r2.status >= 200 && r2.status < 300 && !r2.gzip &&
                r2.body.length > 1000 && (!validate || validate(r2.body))) {
              if (st.hosts[0] !== h) { st.hosts = [h].concat(st.hosts.filter((x) => x !== h)); saveState(); }
              return { host: h, html: r2.body };
            }
          }
          // 地区拦截说明该域名不对，换下一个域名；404/其他状态换下一条路径
          if (r.status === 403) break;
        } catch (e) {
          diag.push("err-" + String(e && e.name || "Error"));
          // 单路径抛错（如 GoError/超时）不放弃整域名，继续试下一条路径
          continue;
        }
      }
    }
    return null;
  };
  let got = attempt(st.hosts);
  if (!got && Date.now() < deadline) {
    const fresh = discoverHosts(deadline);
    if (fresh.length) {
      st.hosts = fresh.concat(st.hosts.filter((x) => fresh.indexOf(x) < 0));
      saveState();
      got = attempt(fresh);
    }
  }
  if (!got) throw new Error(SOURCE_NAME + "站点打不开 [" + diag.join(" ") + "]");
  return got;
}

function denylist() {
  const st = loadState();
  if (st.deny.ts && Date.now() - st.deny.ts < 2 * 3600 * 1000) return st.deny.ids;
  const ids = {};
  const deadline = Date.now() + 9000;
  for (const cid of EXCLUDED_IDS) {
    if (Date.now() > deadline) break;
    try {
      const got = fetchPaths(["/vodtype/" + cid + ".html"],
        (h) => h.indexOf("/voddetail/") > -1);
      const re = /\/voddetail\/(\d+)\.html/g;
      let m;
      while ((m = re.exec(got.html)) !== null) ids[m[1]] = 1;
    } catch (e) { /* 跳过 */ }
  }
  if (Object.keys(ids).length) {
    st.deny = { ids, ts: Date.now() };
    saveState();
    return ids;
  }
  return st.deny.ids || {};
}

function parseList(html) {
  const items = [];
  const seen = {};
  const deny = denylist();
  const re = /<a[^>]+href="[^"]*?\/voddetail\/(\d+)\.html"[^>]*?(?:title="([^"]*)")?[^>]*>[\s\S]{0,400}?data-original="([^"]+)"[\s\S]{0,600}?(?:<strong class="title">([\s\S]*?)<\/strong>|<h3>([\s\S]*?)<\/h3>)(?:[\s\S]{0,200}?class="added"><em>(\d{4}-\d{2}-\d{2})<\/em>)?/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const vid = m[1];
    const title = clean(m[4] || m[5] || m[2] || "");
    if (seen[vid] || !title) continue;
    if (deny[vid] || TITLE_BLOCK.test(title)) continue;
    seen[vid] = 1;
    items.push({ vid, title, cover: m[3], date: m[6] || "" });
  }
  if (items.length < 3) {
    const re2 = /<a[^>]+href="[^"]*?\/voddetail\/(\d+)\.html"[^>]*?(?:title="([^"]*)")?[^>]*>([\s\S]{0,600}?)<\/a>/g;
    while ((m = re2.exec(html)) !== null) {
      const vid = m[1];
      const inner = m[3] || "";
      const h3 = /<h3>([\s\S]*?)<\/h3>/.exec(inner);
      const alt = /alt="([^"]*)"/.exec(inner);
      const img = /(?:data-original|data-src|src)="([^"]+)"/.exec(inner);
      const title = clean(m[2] || (h3 && h3[1]) || (alt && alt[1]) || "");
      if (seen[vid] || !title || deny[vid] || TITLE_BLOCK.test(title)) continue;
      seen[vid] = 1;
      items.push({ vid, title, cover: img ? img[1] : "", date: "" });
    }
  }
  return items;
}

function coverUrlOf(value, pageUrl) {
  if (typeof value !== "string" || value.trim() === "") return "";
  let resolved;
  try { resolved = host.resolveUrl(pageUrl, value.trim()); } catch (e) { return ""; }
  return /^https?:\/\//i.test(resolved) ? resolved : "";
}

function itemToDrama(it, categoryName, siteHost) {
  const cover = coverUrlOf(it.cover, (siteHost || loadState().hosts[0]) + "/");
  const drama = {
    id: host.dramaId(it.vid),
    source: host.source,
    sourceId: it.vid,
    title: truncate(clean(it.title), 512),
    name: truncate(clean(it.title), 512),
    desc: "",
    intro: "",
    cover,
    coverUrl: cover,
    channelName: SOURCE_NAME,
    categoryName: categoryName || "",
    remark: it.date || "",
    totalEpisode: 1,
  };
  if (cover) {
    const st = loadState();
    st.cards[it.vid] = { title: drama.title, cover, date: it.date || "" };
    const keys = Object.keys(st.cards);
    if (keys.length > 120) delete st.cards[keys[0]];
    saveState();
  }
  return drama;
}

function listPaths(cat, p) {
  if (cat.id === "latest") {
    return p <= 1 ? ["/topic/"]
      : ["/vodtype/1-" + p + ".html", "/vodshow/1--------" + p + "---.html", "/topic/"];
  }
  return p <= 1 ? ["/vodtype/" + cat.id + ".html",
                   "/vodshow/" + cat.id + "--------1---.html",
                   "/vodtype/" + cat.id + "-1.html"]
    : ["/vodtype/" + cat.id + "-" + p + ".html",
       "/vodshow/" + cat.id + "--------" + p + "---.html"];
}

function validCategory(category) {
  if (category == null || category === "") return true;
  const key = String(category).trim();
  return CATEGORIES.some((c) => c.id === key || c.name === key);
}

function parseDetail(html) {
  const h1 = /<h1>([\s\S]*?)<\/h1>/.exec(html);
  const title = h1 ? clean(h1[1]) : "";
  const dateM = /id="addtime">(\d{4}-\d{2}-\d{2})/.exec(html) ||
    /(?:上傳時間|上传时间|更新时间)[:：]\s*(?:<em>)?(\d{4}-\d{2}-\d{2})/.exec(html);
  const catM = /位置：[\s\S]*?\/vodtype\/(\d+)\.html/.exec(html);
  const catNameM = /(?:分類|分类)[:：]\s*([^<\s]+)/.exec(clean(html));
  const coverM = /detail_left[\s\S]*?data-original="([^"]+)"/.exec(html) ||
    /\/vodplay\/\d+-\d+-\d+\.html"[^>]*>\s*<img[^>]+src="([^"]+)"/.exec(html);
  const episodes = [];
  const seen = {};
  const re = /\/vodplay\/\d+-(\d+)-(\d+)\.html"[^>]*>([^<]*)</g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const key = m[1] + "-" + m[2];
    if (seen[key]) continue;
    seen[key] = 1;
    episodes.push({ sid: m[1], nid: m[2], label: clean(m[3]) });
  }
  return {
    title,
    date: dateM ? dateM[1] : "",
    catId: catM ? catM[1] : "",
    catName: catNameM ? catNameM[1] : "",
    cover: coverM ? coverM[1] : "",
    episodes,
  };
}

function decodePlayUrl(cfg) {
  let url = String(cfg.url || "");
  if (cfg.encrypt === 1) {
    try { url = decodeURIComponent(url); } catch (e) { /* 原样 */ }
  } else if (cfg.encrypt === 2) {
    try { url = decodeURIComponent(host.base64Decode(url)); } catch (e) { /* 原样 */ }
  }
  return url;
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
    const cat = CATEGORIES.filter((c) => c.id === key || c.name === key)[0] || CATEGORIES[0];
    let got;
    try {
      got = fetchPaths(listPaths(cat, p), (h) => h.indexOf("/voddetail/") > -1);
    } catch (e) {
      // 加载失败返回空列表（manifest allowEmptyCatalog），不生成可点开的假条目
      return { items: [], hasMore: false };
    }
    const items = parseList(got.html);
    return {
      items: items.map((it) => itemToDrama(it, cat.name, got.host)),
      hasMore: items.length >= 8,
    };
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    const p = Math.max(1, Number(page) || 1);
    const paths = p <= 1
      ? ["/vodsearch/-------------.html?wd=" + encodeURIComponent(kw)]
      : ["/vodsearch/-------------" + p + ".html?wd=" + encodeURIComponent(kw),
         "/vodsearch/-------------.html?wd=" + encodeURIComponent(kw) + "&page=" + p];
    try {
      const got = fetchPaths(paths, (h) => h.indexOf("/voddetail/") > -1);
      const items = parseList(got.html);
      return { items: items.map((it) => itemToDrama(it, "", got.host)), hasMore: items.length >= 8 };
    } catch (e) {
      return { items: [], hasMore: false };
    }
  },

  detail(sourceId) {
    const sid = String(sourceId || "").trim();
    if (!/^\d+$/.test(sid) || sid === "0") {
      throw new Error(SOURCE_NAME + "影片 ID 无效，请返回列表刷新");
    }
    if (denylist()[sid]) throw new Error("该内容属于不提供的分类，请换一篇");
    const page = fetchPaths(["/voddetail/" + sid + ".html"],
      (h) => h.indexOf("/vodplay/") > -1);
    const info = parseDetail(page.html);
    if (EXCLUDED_IDS.indexOf(info.catId) > -1 || EXCLUDED_NAMES.indexOf(info.catName) > -1 || TITLE_BLOCK.test(info.title)) {
      const st = loadState();
      st.deny.ids[sid] = 1;
      saveState();
      throw new Error("该内容属于不提供的分类，请换一篇");
    }
    if (!info.episodes.length) throw new Error(SOURCE_NAME + "未找到播放地址，请刷新重试");
    const saved = loadState().cards[sid];
    const title = clean(info.title || (saved && saved.title) || sid);
    const date = info.date || (saved && saved.date) || "";
    const cover = coverUrlOf(info.cover, page.host + "/") || (saved && saved.cover) || "";
    const chapters = info.episodes.map((ep, i) => ({
      id: host.chapterId(sid, ep.sid + "-" + ep.nid),
      source: host.source,
      title: info.episodes.length > 1 ? "第" + (i + 1) + "集" : "正片",
      currentEpisode: i + 1,
      videoUrl: "51qqqq:" + sid + ":" + ep.sid + ":" + ep.nid,
      pageUrl: page.host + "/voddetail/" + sid + ".html",
      referer: page.host + "/",
    }));
    const desc = date ? "更新：" + date : "";
    const drama = {
      id: host.dramaId(sid), source: host.source, sourceId: sid,
      title: truncate(title, 512), name: truncate(title, 512),
      desc, intro: desc, cover, coverUrl: cover,
      channelName: SOURCE_NAME, categoryName: "", remark: date,
      totalEpisode: chapters.length, episodeCount: chapters.length,
    };
    return { drama, chapters };
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    let url = String(chapter.videoUrl || "");
    let referer = loadState().hosts[0] + "/";
    if (url.indexOf("51qqqq:") === 0) {
      const parts = url.split(":");
      const path = "/vodplay/" + parts[1] + "-" + parts[2] + "-" + parts[3] + ".html";
      const page = fetchPaths([path], (h) => h.indexOf("player_aaaa") > -1);
      referer = page.host + path;
      const m = /player_aaaa=(\{[\s\S]*?\})<\/script>/.exec(page.html) ||
        /player_aaaa=(\{[^<]*\})/.exec(page.html);
      if (!m) throw new Error(SOURCE_NAME + "播放页解析失败，请刷新详情");
      url = decodePlayUrl(JSON.parse(m[1]));
    }
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "播放地址无效，请刷新详情");
    return {
      url,
      type: /\.m3u8(?:$|[?#&])/i.test(url) ? "hls" : undefined,
      referer,
      headers: { "User-Agent": UA },
      parser: false,
    };
  },
};
