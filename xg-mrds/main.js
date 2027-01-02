// 每日大赛 — 小果影视站源模块（模块 API 2）
// Typecho/Mirages 结构（与 51吃瓜同族）：/category/{slug}/{p}/、/page/{p}/、
// /search/{kw}/{p}/、/archives/{id}/。详情 data-config 明文 JSON，
// video(H264)+video_h265 双编码 m3u8（hls.wobiuy.cn，auth_key 时效，现取）。
// v1.1.2：子域名轮换收割11线多线轮换+列表缓存18分钟兜底+403防封停；v1.1.1：详情零请求快路，列表卡片直接出1集，resolveMedia才抓详情页；
// v1.0.3：预算封顶9秒/最多4线/黑名单增量不堵列表，新线路 qzkvfzbir/xttkmujx；v1.0.2：线路轮换到 tsqwnizsh/lwfmmrvm 且加 JS 验证（403 页面给
// 挑战串 c，算 sha256(c+":"+n) 前缀 000 后带 Cookie mdv=n 重试，
// cookie 落盘复用 12 小时）；旧家族存档线路直接丢弃；发布页
// mrdsc3/mrds114 跳 www.rbohoiult.cc 再抓线路；封面 pic.ljsjlr.cn、
// 分片 doudou520.online 补白名单。
// 全挂去 mrdsc3.com/mrds114.com 跳转页与回家的路 ybml.html 抓新线路。
// 分类保留 17 + 最新；排除校园学生/反差泄密/猎奇重口，被排除条目用
// 黑名单（排除分类第一页 id，缓存 2 小时）+ 敏感标题词在列表/搜索阶段过滤。
// 封面按笔盒写法：cover/coverUrl 同一 http 直链、不预抓、不声明 cover 能力
//（封面图本身 AES 加密，宿主不解密时可能空白，等小果正式版自带解密）。
// 详情简介显示更新日期。

const SOURCE_NAME = "每日大赛";
const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const DEFAULT_HOSTS = [
  "https://brand.lfverpdq.cc",
  "https://anger.lfverpdq.cc",
  "https://black.lfverpdq.cc",
  "https://affair.lfverpdq.cc",
  "https://campus.lfverpdq.cc",
  "https://belief.accgbdui.cc",
  "https://cabinet.accgbdui.cc",
  "https://body.accgbdui.cc",
  "https://budget.accgbdui.cc",
  "https://bit.accgbdui.cc",
  "https://brother.accgbdui.cc",
];
const DEAD_FAMILY = /(vxrdtsfw|faulslfji|achwsqdn|nasohdlnc|qzpzfpesf|egpramzzx|napbtmmqm|zvpxyyql|xpygypdkd|qzkvfzbir|xttkmujx|tsqwnizsh|lwfmmrvm)\.cc/;
const PUBLISH = ["https://mrdsc3.com", "https://mrds114.com", "https://mrdsk.com"];
const CATEGORIES = [
  ["latest", "最新"], ["mrds", "每日大赛"], ["ztds", "主题大赛"],
  ["rstt", "热搜吃瓜"], ["blyp", "必撸大赛"], ["mhds", "网红黑料"],
  ["jdsj", "AV看片"], ["mxwh", "明星大赛"], ["smdh", "动漫之家"],
  ["dypd", "影视国漫"], ["mtds", "cos写真"], ["ysds", "声控ASMR"],
  ["czds", "寸止挑战"], ["hjds", "混剪PMV"], ["tgds", "原创投稿"],
  ["omjp", "欧美精品"], ["qwcs", "全网参赛"], ["aijc", "AI剧场"],
].map(([id, name]) => ({ id, name }));
const EXCLUDED_SLUGS = ["xazd", "fctg", "lqdp"]; // 校园学生/反差泄密/猎奇重口
const TITLE_BLOCK = /偷拍|探花|学生|校园|萝莉|乱伦|迷奸|强奸|下药|破处|未成年|私拍|泄密|处女|少女|幼女|初中|高中|小学|母子|父女|兄妹|姐弟|师生|猎奇|重口/;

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

let stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  let s = {};
  try {
    const raw = host.loadState("state");
    if (raw) s = JSON.parse(raw) || {};
  } catch (e) { /* 忽略 */ }
  const savedHosts = Array.isArray(s.hosts)
    ? s.hosts.filter((h) => typeof h === "string" && /^https:\/\//.test(h)) : [];
  // 新版内置活线路排最前；存档死家族丢弃，其余学到的线路排后面兜底
  const hosts = DEFAULT_HOSTS.concat(savedHosts
    .filter((h) => DEFAULT_HOSTS.indexOf(h) < 0 && !DEAD_FAMILY.test(h)));
  stateCache = {
    hosts,
    cookies: s.cookies && typeof s.cookies === "object" ? s.cookies : {},
    cards: s.cards && typeof s.cards === "object" ? s.cards : {},
    deny: s.deny && typeof s.deny === "object" ? s.deny : { ids: {}, ts: 0 },
    lists: s.lists && typeof s.lists === "object" ? s.lists : {},
  };
  return stateCache;
}
function saveState() {
  try { host.saveState("state", JSON.stringify(stateCache)); } catch (e) { /* 忽略 */ }
}


// 纯 JS sha256（宿主 Goja 无 crypto/atob），只算 ASCII 挑战串
const SHA_K = [
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function sha256Hex(str) {
  const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const msg = [];
  for (let i = 0; i < str.length; i++) msg.push(str.charCodeAt(i) & 255);
  const bitLen = msg.length * 8;
  msg.push(0x80);
  while (msg.length % 64 !== 56) msg.push(0);
  for (let i = 7; i >= 0; i--) msg.push(Math.floor(bitLen / Math.pow(2, i * 8)) & 255);
  const rotr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;
  for (let off = 0; off < msg.length; off += 64) {
    const w = new Array(64);
    for (let i = 0; i < 16; i++) w[i] = ((msg[off+i*4]<<24)|(msg[off+i*4+1]<<16)|(msg[off+i*4+2]<<8)|msg[off+i*4+3]) >>> 0;
    for (let i = 16; i < 64; i++) {
      const s0 = (rotr(w[i-15],7) ^ rotr(w[i-15],18) ^ (w[i-15]>>>3)) >>> 0;
      const s1 = (rotr(w[i-2],17) ^ rotr(w[i-2],19) ^ (w[i-2]>>>10)) >>> 0;
      w[i] = (w[i-16] + s0 + w[i-7] + s1) >>> 0;
    }
    let a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = (rotr(e,6) ^ rotr(e,11) ^ rotr(e,25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const t1 = (h + S1 + ch + SHA_K[i] + w[i]) >>> 0;
      const S0 = (rotr(a,2) ^ rotr(a,13) ^ rotr(a,22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const t2 = (S0 + maj) >>> 0;
      h=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0;
    }
    H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
    H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
  }
  return H.map((x) => ("0000000" + x.toString(16)).slice(-8)).join("");
}
function hostOf(url) {
  const m = /^https?:\/\/([^/]+)/.exec(url);
  return m ? m[1] : "";
}
// JS 验证：403 页面 var c="挑战串"，找 n 使 sha256(c+":"+n) 以 000 开头
function solveChallenge(body) {
  const m = /var c="([0-9a-f]+)"/.exec(body || "");
  if (!m) return "";
  for (let n = 0; n < 500000; n++) {
    if (sha256Hex(m[1] + ":" + n).slice(0, 3) === "000") return String(n);
  }
  return "";
}

function httpGetRaw(url, referer, timeoutMs) {
  const headers = { "User-Agent": UA, Accept: "*/*", "Accept-Encoding": "identity" };
  if (referer) headers.Referer = referer;
  const st = loadState();
  const ck = st.cookies._global || st.cookies[hostOf(url)];
  if (ck && ck.v && Date.now() - ck.ts < 12 * 3600 * 1000) headers.Cookie = "mdv=" + ck.v;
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
  // 回家的路页（在任一已知线路上）含最新/备用网址；跳转页含新线路域名
  const probes = ["https://mrdsk.com/", "https://www.sjxqokcwt.cc/"];
  for (const p of PUBLISH) probes.push(p + "/");
  probes.push("https://www.agdsveou.cc/");
  probes.push("https://www.rbohoiult.cc/");
  for (let pi = 0; pi < probes.length && pi < 6; pi++) {
    const url = probes[pi];
    if (Date.now() > deadline) break;
    try {
      const r = httpGetRaw(url, url, Math.max(800, Math.min(2500, deadline - Date.now())));
      if (r.blocked || r.status < 200 || r.status >= 300) continue;
      const push = (u) => {
        u = String(u || "").replace(/\/+$/, "");
        if (/^https:\/\/(mrdsc3\.com|mrds114\.com|www\.[a-z0-9-]+\.cc)$/.test(u)) {
          if (probes.indexOf(u + "/") < 0) probes.push(u + "/");
          return;
        }
        if (DEAD_FAMILY.test(u)) return;
        if (found.indexOf(u) < 0 && DEFAULT_HOSTS.indexOf(u) < 0) found.push(u);
      };
      // 发布页锚文本「线路一：army.<新家族>.cc」通用抓取
      const anchorRe = /href="(https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.(?:cc|com))\/?"[^>]*>[^<]*线路/g;
      let m;
      while ((m = anchorRe.exec(r.body)) !== null) push(m[1]);
      const re = /https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.cc|https:\/\/mrds[a-z0-9]*\.(com|cc)/g;
      while ((m = re.exec(r.body)) !== null) push(m[0]);
      if (found.length >= 12) break;
    } catch (e) { /* 试下一个 */ }
  }
  return found.slice(0, 12);
}

// 总预算封顶必返回（默认 9 秒），最多试 4 条线；gzip 时才加时间戳绕缓存
function fetchPage(path, validate, budgetMs) {
  const st = loadState();
  const diag = [];
  const tried = {};
  const deadline = Date.now() + (budgetMs || 12000);
  let plain403 = 0, contentFail = 0;
  const attempt = (hosts) => {
    for (const h of hosts.slice(0, 6)) {
      if (plain403 >= 2 || contentFail >= 2) break; // 防封/图文无播放：停刷走缓存兜底
      if (tried[h] || Date.now() > deadline) continue;
      tried[h] = 1;
      const variants = [{ tag: "std", url: h + path }];
      for (const v of variants) {
        if (Date.now() > deadline) break;
        try {
          let r = httpGetRaw(v.url, h + "/", Math.max(800, Math.min(4500, deadline - Date.now())));
          if (r.status === 403 && r.body.indexOf('var c="') > -1) {
            const n = solveChallenge(r.body);
            if (n && deadline - Date.now() > 1200) {
              st.cookies._global = { v: n, ts: Date.now() }; st.cookies[hostOf(h)] = st.cookies._global;
              saveState();
              r = httpGetRaw(v.url, h + "/", Math.max(800, Math.min(4500, deadline - Date.now())));
            }
          }
          const ok = !r.blocked && r.status >= 200 && r.status < 300 && !r.gzip &&
            r.body.length > 1000 && (!validate || validate(r.body));
          if (r.status === 403 && r.body.indexOf('var c="') < 0) plain403++;
          if (!ok && r.status >= 200 && r.status < 300 && r.body.length > 1000) contentFail++;
          diag.push(hostOf(h) + ":" + (r.blocked ? "blocked" : r.status) + "/" + r.body.length + (r.gzip ? "/gzip" : ""));
          if (ok) {
            if (st.hosts[0] !== h) {
              st.hosts = [h].concat(st.hosts.filter((x) => x !== h));
              saveState();
            }
            return { host: h, html: r.body };
          }
          if (r.gzip && deadline - Date.now() > 2000) {
            try {
              const bust = h + path + (path.indexOf("?") > -1 ? "&" : "?") + "_=" + Date.now();
              const r2 = httpGetRaw(bust, h + "/", Math.max(800, Math.min(3500, deadline - Date.now())));
              if (!r2.blocked && r2.status >= 200 && r2.status < 300 && !r2.gzip && r2.body.length > 1000 && (!validate || validate(r2.body))) {
                if (st.hosts[0] !== h) { st.hosts = [h].concat(st.hosts.filter((x) => x !== h)); saveState(); }
                return { host: h, html: r2.body };
              }
            } catch (e) { /* 换线 */ }
          }
        } catch (e) {
          diag.push(hostOf(h) + ":err-" + String(e && e.name || "Error"));
        }
      }
    }
    return null;
  };
  let got = attempt(st.hosts);
  if (!got && Date.now() < deadline) {
    const fresh = deadline - Date.now() > 2500 ? discoverHosts(deadline - 1500) : [];
    if (fresh.length) {
      st.hosts = fresh.concat(st.hosts.filter((x) => fresh.indexOf(x) < 0));
      saveState();
      got = attempt(fresh);
    }
  }
  if (!got) throw new Error(SOURCE_NAME + "站点打不开 [" + diag.join(" ") + "]");
  return got;
}

// 被排除分类黑名单：只读缓存，绝不堵列表；每次列表后增量补一个分类
function denylist() {
  const st = loadState();
  return (st.deny && st.deny.ids) || {};
}
function refreshDenylistOne(startedAt) {
  const st = loadState();
  if (st.deny.ts && Date.now() - st.deny.ts < 2 * 3600 * 1000) return;
  if (Date.now() - startedAt > 1200) return;
  if (!st.deny.slugs) st.deny.slugs = {};
  const slug = EXCLUDED_SLUGS.filter((x) => !st.deny.slugs[x])[0];
  if (!slug) { st.deny.ts = Date.now(); st.deny.slugs = {}; saveState(); return; }
  try {
    const got = fetchPage("/category/" + slug + "/", (h) => h.indexOf("/archives/") > -1, 3000);
    const re = /\/archives\/(\d+)\//g;
    let m;
    while ((m = re.exec(got.html)) !== null) st.deny.ids[m[1]] = 1;
    st.deny.slugs[slug] = 1;
    if (EXCLUDED_SLUGS.every((x) => st.deny.slugs[x])) { st.deny.ts = Date.now(); st.deny.slugs = {}; }
    saveState();
  } catch (e) { /* 下次再补 */ }
}

function parseList(html) {
  const items = [];
  const seen = {};
  const deny = denylist();
  const blocks = html.split(/<article[^>]*BlogPosting/);
  for (let i = 1; i < blocks.length; i++) {
    const b = blocks[i];
    const idM = /\/archives\/(\d+)\//.exec(b);
    const titleM = /post-card-title[^>]*>([\s\S]*?)<\/h2>/.exec(b);
    if (!idM || !titleM) continue;
    const vid = idM[1];
    let title = clean(titleM[1].replace(/<div class="wrap">[\s\S]*?<\/div>/g, ""));
    if (seen[vid] || !title) continue;
    if (deny[vid] || TITLE_BLOCK.test(title)) continue;
    seen[vid] = 1;
    const coverM = /[a-z]-bg-loader-url="([^"]+)"/.exec(b) ||
      /[a-z]-image-loader-url="([^"]+)"/.exec(b) ||
      /itemprop="image" content="([^"]+)"/.exec(b);
    const dateM = /dateModified" content="(\d{4}-\d{2}-\d{2})/.exec(b);
    items.push({ vid, title, cover: coverM ? coverM[1] : "", date: dateM ? dateM[1] : "" });
  }
  return items;
}

// 笔盒式封面地址：相对地址按当前站点解析，只放行 http(s) 绝对地址
function coverUrlOf(value, pageUrl) {
  if (typeof value !== "string" || value.trim() === "") return "";
  let resolved;
  try { resolved = host.resolveUrl(pageUrl, value.trim()); } catch (e) { return ""; }
  return /^https?:\/\//i.test(resolved) ? resolved : "";
}

const COVER_KEY = "f5d965df75336270";
const COVER_IV = "97b60394abc2fbe1";
function hexText(t){let o="";for(let i=0;i<t.length;i++)o+=("0"+t.charCodeAt(i).toString(16)).slice(-2);return o;}
const COVER_TRANSFORM = { type:"aes", key:COVER_KEY, iv:COVER_IV, keyEncoding:"utf8", ivEncoding:"utf8", mode:"cbc", padding:"pkcs7" };
const COVER_DECRYPT_SPEC = { type:"aes-cbc", key:hexText(COVER_KEY), iv:hexText(COVER_IV), padding:"pkcs7" };
function isEncryptedImageUrl(u){return /\/(upload_01|upload-images|uploads)\//i.test(String(u||""));}
function attachCover(drama){
  if(drama.cover && isEncryptedImageUrl(drama.cover)){
    drama.poster=drama.cover;
    drama.coverTransform=COVER_TRANSFORM; drama.transform=COVER_TRANSFORM;
    drama.coverHeaders={"User-Agent":UA, Referer:loadState().hosts[0]+"/"};
  }
  return drama;
}
function itemToDrama(it, categoryName, siteHost) {
  const cover = coverUrlOf(it.cover, (siteHost || loadState().hosts[0]) + "/");
  const drama = {
    id: host.dramaId(it.vid),
    source: host.source,
    sourceId: it.vid,
    title: truncate(it.title, 512),
    name: truncate(it.title, 512),
    desc: "",
    intro: "",
    cover,
    coverUrl: cover,
    channelName: SOURCE_NAME,
    categoryName: categoryName || "",
    remark: it.date || "",
    totalEpisode: 1,
  };
  {
    const st = loadState();
    const prev = st.cards[it.vid] || {};
    st.cards[it.vid] = Object.assign({}, prev, { title: drama.title, cover: cover || prev.cover || "", date: it.date || prev.date || "" });
    const keys = Object.keys(st.cards);
    if (keys.length > 120) delete st.cards[keys[0]];
    saveState();
  }
  return attachCover(drama);
}

function listPath(cat, p) {
  if (cat.id === "latest") return p <= 1 ? "/" : "/page/" + p + "/";
  return p <= 1 ? "/category/" + cat.id + "/" : "/category/" + cat.id + "/" + p + "/";
}

function validCategory(category) {
  if (category == null || category === "") return true;
  let key = category;
  if (typeof key === "object") key = key.id || key.name || "";
  key = String(key).trim();
  if (key === "" || key === "全部" || key === "all") return true;
  return CATEGORIES.some((c) => c.id === key || c.name === key);
}

function parseDetail(html) {
  const titleM = /<title>([\s\S]*?)<\/title>/i.exec(html);
  let title = titleM ? clean(titleM[1]).replace(/\s*-\s*每日大赛.*$/, "") : "";
  const dateM = /datePublished" content="(\d{4}-\d{2}-\d{2})/.exec(html) ||
    /dateModified" content="(\d{4}-\d{2}-\d{2})/.exec(html);
  const segments = [];
  const re = /data-config='([^']+)'/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    try {
      const cfg = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
      const v = cfg.video && cfg.video.url ? String(cfg.video.url) : "";
      const h265 = cfg.video_h265 && cfg.video_h265.url ? String(cfg.video_h265.url) : "";
      if (v || h265) segments.push({ v, h265 });
    } catch (e) { /* 跳过 */ }
  }
  let desc = "";
  const kwM = /关键词：([^\n<]{0,200})/.exec(html);
  if (kwM) desc = "关键词：" + clean(kwM[1]);
  return { title, date: dateM ? dateM[1] : "", segments, desc };
}

function buildDetail(sid, info, pageHost) {
  const saved = loadState().cards[sid];
  const title = info.title || (saved && saved.title) || sid;
  const date = info.date || (saved && saved.date) || "";
  const cover = (saved && saved.cover) || "";
  const chapters = [];
  info.segments.forEach((seg, i) => {
    const label = info.segments.length > 1 ? "第" + (i + 1) + "段" : "正片";
    if (seg.v) chapters.push({
      id: host.chapterId(sid, i + "-h264"), source: host.source,
      title: label, currentEpisode: chapters.length + 1,
      videoUrl: "mrds:" + sid + ":" + i + ":h264",
      pageUrl: pageHost + "/archives/" + sid + "/", referer: pageHost + "/",
    });
    if (seg.h265) chapters.push({
      id: host.chapterId(sid, i + "-h265"), source: host.source,
      title: label + " H265", currentEpisode: chapters.length + 1,
      videoUrl: "mrds:" + sid + ":" + i + ":h265",
      pageUrl: pageHost + "/archives/" + sid + "/", referer: pageHost + "/",
    });
  });
  const desc = (date ? "更新：" + date + "\n" : "") + (info.desc || "");
  const drama = attachCover({
    id: host.dramaId(sid), source: host.source, sourceId: sid,
    title: truncate(title, 512), name: truncate(title, 512),
    desc, intro: desc, cover, coverUrl: cover,
    channelName: SOURCE_NAME, categoryName: "", remark: date,
    totalEpisode: chapters.length, episodeCount: chapters.length,
  });
  return { drama, chapters };
}

module.exports = {
  validCategory,

  categories() {
    return CATEGORIES.map((c) => ({ id: c.id, name: c.name }));
  },

  catalogPage(page, category) {
    const startedAt = Date.now();
    const p = Math.max(1, Number(page) || 1);
    let key = category;
    if (key && typeof key === "object") key = key.id || key.name || "";
    key = String(key == null ? "" : key).trim();
    const cat = CATEGORIES.filter((c) => c.id === key || c.name === key)[0] || CATEGORIES[0];
    const st = loadState();
    const cacheKey = cat.id + ":" + p;
    const cachedList = st.lists[cacheKey];
    if (cachedList && cachedList.items && cachedList.items.length && Date.now() - cachedList.ts < 18 * 60 * 1000) {
      return { items: cachedList.items.map((it) => itemToDrama(it, cat.name, cachedList.host)), hasMore: cachedList.items.length >= 8 };
    }
    let got;
    try {
      got = fetchPage(listPath(cat, p), (h) => h.indexOf("/archives/") > -1);
    } catch (e) {
      if (cachedList && cachedList.items && cachedList.items.length) {
        return { items: cachedList.items.map((it) => itemToDrama(it, cat.name, cachedList.host)), hasMore: cachedList.items.length >= 8 };
      }
      throw new Error("分类" + cat.name + "加载失败：" + String(e && e.message || e).slice(0, 120));
    }
    const items = parseList(got.html);
    if (items.length) {
      st.lists[cacheKey] = { ts: Date.now(), host: got.host, items };
      const lk = Object.keys(st.lists);
      if (lk.length > 40) delete st.lists[lk[0]];
      saveState();
    }
    refreshDenylistOne(startedAt);
    return {
      items: items.map((it) => itemToDrama(it, cat.name, got.host)),
      hasMore: items.length >= 8,
    };
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    const p = Math.max(1, Number(page) || 1);
    const path = "/search/" + encodeURIComponent(kw) + "/" + (p > 1 ? p + "/" : "");
    try {
      const got = fetchPage(path, (h) => h.indexOf("/archives/") > -1);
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
    const cached = loadState().cards[sid] || {};
    if (cached.title && TITLE_BLOCK.test(cached.title)) throw new Error("该内容属于不提供的分类，请换一篇");
    // 缓存命中才多段；否则零请求：卡片数据直接出1集，播放时再抓详情页
    if (cached.segments && cached.segments.length && Date.now() - (cached.segTs||0) < 30*60*1000) {
      return buildDetail(sid, { title: cached.title||"", date: cached.date||"", segments: cached.segments, desc: cached.desc||"" }, loadState().hosts[0]);
    }
    return buildDetail(sid, { title: cached.title||"", date: cached.date||"", segments: [{v:"pending", h265:""}], desc: cached.desc||"" }, loadState().hosts[0]);
  },

  coverDecrypt(address) {
    const text = typeof address === "string" ? address
      : String((address && (address.url || address.cover || address.address)) || "");
    if (!/^https?:\/\//i.test(text) || !isEncryptedImageUrl(text)) return null;
    return COVER_DECRYPT_SPEC;
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    let url = String(chapter.videoUrl || "");
    let seg = null, pageHost = loadState().hosts[0];
    if (url.indexOf("mrds:") === 0) {
      const parts = url.split(":");
      const cached = loadState().cards[parts[1]];
      if (cached && cached.segments && cached.segments.length && Date.now() - (cached.segTs||0) < 20*60*1000) {
        seg = cached.segments[Number(parts[2]) || 0] || cached.segments[0];
      } else {
        const page = fetchPage("/archives/" + parts[1] + "/", (h) => h.indexOf("data-config") > -1, 10000);
        pageHost = page.host;
        const info = parseDetail(page.html);
        seg = info.segments[Number(parts[2]) || 0] || info.segments[0];
        if (!seg) throw new Error(SOURCE_NAME + "未找到播放地址（可能是图文条目），请换一篇");
        if (TITLE_BLOCK.test(info.title)) { const stx=loadState(); stx.deny.ids[parts[1]]=1; saveState(); throw new Error("该内容属于不提供的分类，请换一篇"); }
        const st3 = loadState();
        if (!st3.cards[parts[1]]) st3.cards[parts[1]] = {};
        st3.cards[parts[1]].segments = info.segments; st3.cards[parts[1]].segTs = Date.now();
        saveState();
      }
      url = seg ? (parts[3] === "h265" ? (seg.h265 || seg.v) : (seg.v || seg.h265)) : "";
    }
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "播放地址无效，请刷新详情");
    const headers = { "User-Agent": UA, Referer: pageHost + "/", Origin: pageHost };
    const options = [];
    const addOpt = (u, q) => { if (u && !options.some((o)=>o.url===u)) options.push({url:u, referer:pageHost+"/", kind:"hls", type:"hls", quality:q, headers}); };
    if (seg) { addOpt(seg.v, 720); addOpt(seg.h265, 1080); }
    if (!options.length) addOpt(url, 720);
    const media = Object.assign({}, options[0], { variants: options, parser: false });
    if (host.prepareWebMedia) {
      try { return host.prepareWebMedia(media, SOURCE_NAME); } catch (e) { /* 回退直链 */ }
    }
    return media;
  },
};
