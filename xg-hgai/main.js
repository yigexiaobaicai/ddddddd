// 黄瓜AI短剧 — 小果影视站源模块（API 1）
// 接口 AES-128-CBC 加密返回 {cipher: base64}，key/iv 在前端脚本内；
// /api/videos?category_id=&page=&ps= 列表，kw 搜索，/api/movie?id= 详情
// play_url 形如 第01集$m3u8#第02集$m3u8（首集名前可能带 localhost 前缀）。
// 封面明文 jpg 直链（多图片域名），播放 m3u8 明文。
// 线路 e6fc5.hgai8.cyou / hgai8.cc / www.hgai8.cc，全挂去 hgai8.cc 抓新子域名。
const SOURCE_NAME = "黄瓜AI";
const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const API_KEY = "a9yX32LpQvUt7wBc";
const API_IV = "N7cPk2Bv38hWqFzM";
const DEFAULT_HOSTS = ["https://e6fc5.hgai8.cyou", "https://hgai8.cc", "https://www.hgai8.cc"];
// 排除 7 个敏感分类：萝莉少女61 学生空姐50 人兽乱交44 直播裸聊40 酒店探花39 AI换脸36 教师学生34
const EXCLUDED = { 61: 1, 50: 1, 44: 1, 40: 1, 39: 1, 36: 1, 34: 1 };
const CATEGORIES = [
  [0, "最新"], [4, "Ai短剧"], [73, "动漫精品"], [72, "欧美精品"], [71, "国产精品"],
  [70, "女优明星"], [69, "欧美无码"], [68, "网爆黑料"], [67, "网红头条"], [66, "韩国主播"],
  [65, "抖阴视频"], [64, "美乳巨乳"], [63, "多人群交"], [62, "女同性爱"], [60, "熟女人妻"],
  [59, "国产自拍"], [58, "美女主播"], [57, "欧美系列"], [56, "卡通动漫"], [55, "三级伦理"],
  [54, "麻豆传媒"], [49, "百合女同"], [43, "熟女少妇"], [42, "颜值正义"], [41, "反差母狗"],
  [38, "吃瓜黑料"], [37, "AV解说"], [35, "群P换妻"], [33, "自慰系列"], [32, "口交视频"],
  [31, "颜射系列"], [30, "巨乳尤物"], [29, "SM重味"], [23, "伦理影片"],
].map(([id, name]) => ({ id: "c" + id, num: id, name }));

function truncate(t, n) { const s = String(t == null ? "" : t).trim(); const c = Array.from(s); return c.length <= n ? s : c.slice(0, n).join("") + "…"; }
let stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  let s = {};
  try { const raw = host.loadState("state"); if (raw) s = JSON.parse(raw) || {}; } catch (e) {}
  stateCache = {
    hosts: Array.isArray(s.hosts) && s.hosts.length ? s.hosts : DEFAULT_HOSTS.slice(),
    cards: s.cards && typeof s.cards === "object" ? s.cards : {},
  };
  return stateCache;
}
function saveState() { try { host.saveState("state", JSON.stringify(stateCache)); } catch (e) {} }

function decryptCipher(cipher) {
  let plain = host.aesCbcDecrypt(host.utf8Encode(API_KEY), host.utf8Encode(API_IV), host.base64Decode(cipher));
  if (!plain || !plain.length) throw new Error("decrypt empty");
  const pad = plain[plain.length - 1];
  if (pad >= 1 && pad <= 16 && pad <= plain.length) {
    let ok = true;
    for (let i = plain.length - pad; i < plain.length; i++) if (plain[i] !== pad) { ok = false; break; }
    if (ok) plain = plain.slice(0, plain.length - pad);
  }
  const obj = JSON.parse(host.utf8Decode(plain));
  return obj && obj.data !== undefined ? obj.data : obj;
}
function httpGet(url, referer) {
  const headers = { "User-Agent": UA, Accept: "*/*", "Accept-Encoding": "identity" };
  if (referer) headers.Referer = referer;
  const res = host.fetch({ method: "GET", url, headers, followRedirects: true, timeoutMs: 10000 });
  return { body: res && res.body != null ? String(res.body) : "", status: res && typeof res.status === "number" ? res.status : 0, blocked: !!(res && res.blocked) };
}
function discoverHosts() {
  const found = [];
  for (const rp of ["https://hgai8.cc/", "https://www.hgai8.cc/"]) {
    try {
      const r = httpGet(rp, null);
      const re = /(?:https?:\/\/)?((?:[a-z0-9-]+\.)*hgai8\.(?:cc|cyou))/gi;
      let m;
      while ((m = re.exec(r.body)) !== null) {
        const h = "https://" + m[1].toLowerCase();
        if (found.indexOf(h) < 0 && DEFAULT_HOSTS.indexOf(h) < 0) found.push(h);
      }
    } catch (e) {}
  }
  return found.slice(0, 6);
}
function apiGet(path) {
  const st = loadState();
  const tried = {};
  const attempt = (hosts) => {
    for (const h of hosts) {
      if (tried[h]) continue;
      tried[h] = 1;
      try {
        const r = httpGet(h + path, h + "/");
        if (r.blocked || r.status < 200 || r.status >= 300 || !r.body) continue;
        const j = JSON.parse(r.body);
        const data = j && j.cipher ? decryptCipher(j.cipher) : (j && j.data !== undefined ? j.data : j);
        if (st.hosts[0] !== h) { st.hosts = [h].concat(st.hosts.filter((x) => x !== h)); saveState(); }
        return data;
      } catch (e) {}
    }
    return null;
  };
  let got = attempt(st.hosts);
  if (!got) {
    const fresh = discoverHosts();
    if (fresh.length) got = attempt(fresh);
    if (got) saveState();
  }
  if (!got) throw new Error(SOURCE_NAME + "站点打不开，请稍后重试");
  return got;
}
function itemToDrama(v) {
  const sid = String(v.id);
  const date = String(v.created_at || "").slice(0, 10);
  const st = loadState();
  st.cards[sid] = { title: v.title || "", cover: v.cover_url || "", date, cat: v.category || "" };
  const keys = Object.keys(st.cards);
  if (keys.length > 120) keys.slice(0, keys.length - 120).forEach((k) => delete st.cards[k]);
  saveState();
  return {
    id: host.dramaId(sid), source: host.source, sourceId: sid,
    title: truncate(v.title, 512), name: truncate(v.title, 512),
    cover: v.cover_url || "", coverUrl: v.cover_url || "",
    remark: date, categoryName: v.category || "",
    totalEpisode: 1, episodeCount: 1,
  };
}
function listVideos(params) {
  const qs = Object.keys(params).map((k) => k + "=" + encodeURIComponent(params[k])).join("&");
  const data = apiGet("/api/videos?" + qs);
  const list = (data && data.list) || [];
  return { items: list.filter((v) => !EXCLUDED[v.category_id]), total: data && data.total, pages: data && data.pages };
}
function validCategory(category) {
  if (category == null || category === "") return true;
  const key = String(category).trim();
  return CATEGORIES.some((c) => c.id === key || c.name === key || String(c.num) === key);
}

module.exports = {
  validCategory,
  categories() { return CATEGORIES.map((c) => ({ id: c.id, name: c.name })); },

  catalogPage(page, category) {
    const p = Math.max(1, Number(page) || 1);
    let key = category;
    if (key && typeof key === "object") key = key.id || key.name || "";
    key = String(key == null ? "" : key).trim();
    const cat = CATEGORIES.filter((c) => c.id === key || c.name === key || String(c.num) === key)[0] || CATEGORIES[0];
    try {
      const params = { page: p, ps: 21 };
      if (cat.num) params.category_id = cat.num;
      const got = listVideos(params);
      return { items: got.items.map(itemToDrama), hasMore: got.pages ? p < got.pages : got.items.length >= 10 };
    } catch (e) {
      return { items: [{
        id: host.dramaId("diag/0"), source: host.source, sourceId: "diag/0",
        title: "[分类" + cat.name + "加载失败：" + String(e && e.message || e).slice(0, 80) + "]",
        name: "[诊断] 分类加载失败", cover: "", remark: "", totalEpisode: 1,
      }], hasMore: false };
    }
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    const p = Math.max(1, Number(page) || 1);
    const got = listVideos({ kw, page: p, ps: 21 });
    return { items: got.items.map(itemToDrama), hasMore: got.pages ? p < got.pages : got.items.length >= 10 };
  },

  detail(sourceId) {
    const sid = String(sourceId || "").trim();
    if (!/^\d+$/.test(sid)) throw new Error(SOURCE_NAME + "影片 ID 无效");
    const data = apiGet("/api/movie?id=" + sid);
    const info = (data && data.info) || {};
    const card = loadState().cards[sid] || {};
    const title = info.title || card.title || sid;
    const cover = info.cover_url || card.cover || "";
    const date = String(info.created_at || card.date || "").slice(0, 10);
    const desc = date ? "更新：" + date : "";
    const chapters = [];
    String(info.play_url || "").split("#").forEach((part, i) => {
      const seg = part.split("$");
      const url = seg.length > 1 ? seg[seg.length - 1].trim() : "";
      if (!/^https?:\/\//i.test(url)) return;
      let name = seg.slice(0, -1).join("$").replace(/^https?:\/\/[^/]+\//, "").trim();
      chapters.push({
        id: host.chapterId(sid, String(i)), source: host.source,
        title: name || ("第" + (i + 1) + "集"),
        currentEpisode: i + 1, videoUrl: url,
        pageUrl: loadState().hosts[0] + "/", referer: loadState().hosts[0] + "/",
      });
    });
    if (!chapters.length) throw new Error(SOURCE_NAME + "未找到播放地址，请刷新重试");
    const drama = {
      id: host.dramaId(sid), source: host.source, sourceId: sid,
      title: truncate(title, 512), name: truncate(title, 512),
      desc, intro: desc, cover, coverUrl: cover,
      channelName: SOURCE_NAME, categoryName: info.category || card.cat || "", remark: date,
      totalEpisode: chapters.length, episodeCount: chapters.length,
    };
    return { drama, chapters };
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    const url = String(chapter.videoUrl || "");
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "播放地址无效，请刷新详情");
    return {
      url, type: /\.m3u8(?:$|[?#&])/i.test(url) ? "hls" : undefined,
      referer: loadState().hosts[0] + "/",
      headers: { "User-Agent": UA }, parser: false,
    };
  },
};
