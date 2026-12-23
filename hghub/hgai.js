// 黄瓜AI — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 hgai.js（单文件直导入）。
// 本插件 mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果黄瓜AI v1.0.0 转写：接口 AES-128-CBC 加密返回 {cipher: base64}
// （key/iv 在前端脚本内，本插件内嵌纯 JS AES 解密，不依赖宿主 crypto
// 签名）；/api/videos 列表、kw 搜索、/api/movie 详情 play_url 多集
// 「第01集$m3u8#第02集$m3u8」。封面明文 jpg 直链，播放 m3u8 明文。
// 线路 e6fc5.hgai8.cyou / hgai8.cc / www.hgai8.cc，全挂去 hgai8.cc
// 抓新子域名自动换线，成功线路落盘。排除 7 个敏感分类，列表/搜索
// 按 category_id 过滤、详情拒绝兜底。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const NAME = "黄瓜AI";
const API_KEY = "a9yX32LpQvUt7wBc";
const API_IV = "N7cPk2Bv38hWqFzM";
const DEFAULT_LINES = ["https://e6fc5.hgai8.cyou", "https://hgai8.cc", "https://www.hgai8.cc"];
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
].map(([num, label]) => ({ id: "c" + num, num, label }));

export const meta = {
  id: "hgai",
  name: "黄瓜AI",
  version: "1.0.0",
  protocol: 1,
  description: "黄瓜AI · 最新+33 分类 · 搜索 · 多集播放 · 自动换线",
  kind: "source",
  mature: true,
  allowInsecureHttp: true,
  linkDomains: ["e6fc5.hgai8.cyou", "hgai8.cc", "www.hgai8.cc"],
  defaultHeaders: { "User-Agent": UA, Referer: "https://hgai8.cc/" },
  timeouts: { read: 25, playback: 30 },
};

// ---------- 纯 JS AES-128-CBC 解密（S 盒由 GF(2^8) 运算生成） ----------
function gfMul(a, b) {
  let r = 0;
  while (b) {
    if (b & 1) r ^= a;
    a = (a << 1) ^ ((a & 0x80) ? 0x11b : 0);
    b >>= 1;
  }
  return r & 0xff;
}
let invSBox = null;
function buildInvSBox() {
  const sbox = new Array(256);
  for (let i = 0; i < 256; i++) {
    let inv = 0;
    if (i) {
      inv = 1;
      for (let e = 0; e < 254; e++) inv = gfMul(inv, i); // i^254 = 逆元
    }
    let s = inv;
    for (let r = 1; r <= 4; r++) s ^= ((inv << r) | (inv >> (8 - r))) & 0xff;
    sbox[i] = (s ^ 0x63) & 0xff;
  }
  invSBox = new Array(256);
  for (let i = 0; i < 256; i++) invSBox[sbox[i]] = i;
  return { sbox, invSBox };
}
let sboxCache = null;
function aes128CbcDecrypt(keyBytes, ivBytes, data) {
  if (!sboxCache) sboxCache = buildInvSBox();
  const sbox = sboxCache.sbox;
  const inv = sboxCache.invSBox;
  // 密钥扩展（44 字）
  const w = new Array(176);
  for (let i = 0; i < 16; i++) w[i] = keyBytes[i];
  const rcon = [1, 2, 4, 8, 16, 32, 64, 128, 27, 54];
  for (let i = 4; i < 44; i++) {
    let t0 = w[(i - 1) * 4], t1 = w[(i - 1) * 4 + 1], t2 = w[(i - 1) * 4 + 2], t3 = w[(i - 1) * 4 + 3];
    if (i % 4 === 0) {
      const rot = [sbox[t1] ^ rcon[i / 4 - 1], sbox[t2], sbox[t3], sbox[t0]];
      t0 = rot[0]; t1 = rot[1]; t2 = rot[2]; t3 = rot[3];
    }
    w[i * 4] = w[(i - 4) * 4] ^ t0;
    w[i * 4 + 1] = w[(i - 4) * 4 + 1] ^ t1;
    w[i * 4 + 2] = w[(i - 4) * 4 + 2] ^ t2;
    w[i * 4 + 3] = w[(i - 4) * 4 + 3] ^ t3;
  }
  const out = new Uint8Array(data.length);
  const st = new Array(16);
  for (let off = 0; off + 16 <= data.length; off += 16) {
    for (let i = 0; i < 16; i++) st[i] = data[off + i];
    // AddRoundKey(10)
    for (let i = 0; i < 16; i++) st[i] ^= w[160 + i];
    for (let round = 9; round >= 1; round--) {
      // InvShiftRows + InvSubBytes
      const t = st.slice();
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 4; c++)
          st[r + 4 * c] = inv[t[r + 4 * ((c - r + 4) % 4)]];
      for (let i = 0; i < 16; i++) st[i] ^= w[round * 16 + i];
      // InvMixColumns
      for (let c = 0; c < 4; c++) {
        const a0 = st[4 * c], a1 = st[4 * c + 1], a2 = st[4 * c + 2], a3 = st[4 * c + 3];
        st[4 * c] = gfMul(a0, 14) ^ gfMul(a1, 11) ^ gfMul(a2, 13) ^ gfMul(a3, 9);
        st[4 * c + 1] = gfMul(a0, 9) ^ gfMul(a1, 14) ^ gfMul(a2, 11) ^ gfMul(a3, 13);
        st[4 * c + 2] = gfMul(a0, 13) ^ gfMul(a1, 9) ^ gfMul(a2, 14) ^ gfMul(a3, 11);
        st[4 * c + 3] = gfMul(a0, 11) ^ gfMul(a1, 13) ^ gfMul(a2, 9) ^ gfMul(a3, 14);
      }
    }
    const t = st.slice();
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++)
        st[r + 4 * c] = inv[t[r + 4 * ((c - r + 4) % 4)]];
    for (let i = 0; i < 16; i++) {
      const prev = off === 0 ? ivBytes[i] : data[off - 16 + i];
      out[off + i] = st[i] ^ w[i] ^ prev;
    }
  }
  return out;
}
function b64Decode(s) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const cleanStr = String(s).replace(/[^A-Za-z0-9+/]/g, "");
  const out = [];
  let buf = 0, bits = 0;
  for (const ch of cleanStr) {
    buf = (buf << 6) | chars.indexOf(ch);
    bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 0xff); }
  }
  return new Uint8Array(out);
}
function utf8Decode(bytes) {
  let out = "";
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i];
    let cp, n;
    if (b < 0x80) { cp = b; n = 1; }
    else if ((b & 0xe0) === 0xc0) { cp = b & 0x1f; n = 2; }
    else if ((b & 0xf0) === 0xe0) { cp = b & 0x0f; n = 3; }
    else if ((b & 0xf8) === 0xf0) { cp = b & 0x07; n = 4; }
    else { i++; continue; }
    for (let j = 1; j < n && i + j < bytes.length; j++) cp = (cp << 6) | (bytes[i + j] & 0x3f);
    i += n;
    out += String.fromCodePoint(cp);
  }
  return out;
}
function asciiBytes(s) {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
  return out;
}
function decryptCipher(cipher) {
  let plain = aes128CbcDecrypt(asciiBytes(API_KEY), asciiBytes(API_IV), b64Decode(cipher));
  if (!plain.length) throw new Error("decrypt empty");
  const pad = plain[plain.length - 1];
  if (pad >= 1 && pad <= 16 && pad <= plain.length) {
    let ok = true;
    for (let i = plain.length - pad; i < plain.length; i++) if (plain[i] !== pad) { ok = false; break; }
    if (ok) plain = plain.slice(0, plain.length - pad);
  }
  const obj = JSON.parse(utf8Decode(plain));
  return obj && obj.data !== undefined ? obj.data : obj;
}

export default function (hg) {
  function validLine(u) {
    return typeof u === "string" && /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(u);
  }
  async function readLines() {
    let lines = DEFAULT_LINES.slice();
    try {
      const saved = await hg.storage.get("lines");
      if (Array.isArray(saved)) {
        const clean = saved.filter(validLine);
        if (clean.length) lines = clean.concat(DEFAULT_LINES.filter((l) => clean.indexOf(l) < 0));
      }
    } catch (e) { /* 用内置线路 */ }
    const current = hg.endpoint && hg.endpoint.current;
    if (current && validLine(current.url) && lines.indexOf(current.url) >= 0) {
      lines = [current.url].concat(lines.filter((l) => l !== current.url));
    }
    return lines;
  }
  async function writeLines(lines) {
    try { await hg.storage.set("lines", lines.filter(validLine).slice(0, 8)); } catch (e) { /* 忽略 */ }
  }
  function remainingMs(ctx, startedAt, budgetMs) {
    const deadline = ctx && typeof ctx.deadline === "number" ? ctx.deadline : startedAt + budgetMs;
    return deadline - Date.now();
  }
  async function fetchText(url, ctx, timeoutMs, referer) {
    return hg.http.fetch({
      url, method: "GET",
      headers: { "User-Agent": UA, Accept: "*/*", Referer: referer || url },
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(9000, timeoutMs || 8000)),
      credentials: "omit", signal: ctx && ctx.signal,
    });
  }
  async function discoverLines(ctx) {
    const found = [];
    for (const rp of ["https://hgai8.cc/", "https://www.hgai8.cc/"]) {
      try {
        const res = await fetchText(rp, ctx, 6000, rp);
        if (!res.ok) continue;
        const re = /(?:https?:\/\/)?((?:[a-z0-9-]+\.)*hgai8\.(?:cc|cyou))/gi;
        let m;
        while ((m = re.exec(String(res.data || "")))) {
          const h = "https://" + m[1].toLowerCase();
          if (found.indexOf(h) < 0 && DEFAULT_LINES.indexOf(h) < 0) found.push(h);
        }
        if (found.length >= 4) break;
      } catch (e) { if (e && e.code === "CANCELLED") throw e; }
    }
    return found.slice(0, 6);
  }
  // 逐线路调接口并解密；全挂抓新子域名重试一轮
  async function apiGet(path, ctx, budgetMs) {
    const startedAt = Date.now();
    const budget = budgetMs || 22000;
    let lines = await readLines();
    let lastError = null;
    for (let round = 0; round < 2; round++) {
      for (const line of lines) {
        const remain = remainingMs(ctx, startedAt, budget);
        if (remain < 2500) break;
        try {
          const res = await fetchText(line + path, ctx, Math.min(9000, remain - 1000), line + "/");
          if (!res.ok) {
            lastError = new hg.PluginError("UPSTREAM_ERROR", NAME + " 线路返回 HTTP " + res.status);
            continue;
          }
          const j = JSON.parse(String(res.data || ""));
          const data = j && j.cipher ? decryptCipher(j.cipher)
            : (j && j.data !== undefined ? j.data : j);
          if (!data || typeof data !== "object") {
            lastError = new hg.PluginError("UPSTREAM_CHANGED", NAME + " 接口内容异常");
            continue;
          }
          await writeLines([line].concat(lines.filter((l) => l !== line)));
          return { line, data };
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          lastError = e;
        }
      }
      if (round === 0 && remainingMs(ctx, startedAt, budget) > 5000) {
        const fresh = await discoverLines(ctx);
        const novel = fresh.filter((l) => lines.indexOf(l) < 0);
        if (!novel.length) break;
        lines = novel.concat(lines);
      }
    }
    throw lastError && typeof lastError.code === "string" ? lastError
      : new hg.PluginError("NETWORK", NAME + " 线路不可用，请稍后重试");
  }

  function trunc(t, n) {
    const s = String(t == null ? "" : t).trim();
    const c = Array.from(s);
    return c.length <= n ? s : c.slice(0, n).join("") + "…";
  }
  function dateMs(v) {
    if (!v) return undefined;
    const s = String(v).trim().replace(" ", "T");
    const t = Date.parse(/T/.test(s) ? s + "+08:00" : s.slice(0, 10) + "T00:00:00+08:00");
    return isFinite(t) && t > 0 ? t : undefined;
  }
  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }
  function coverRef(url, line) {
    const u = String(url || "").trim();
    if (!/^https?:\/\//i.test(u)) return undefined;
    return { url: u, headers: { "User-Agent": UA, Referer: (line || DEFAULT_LINES[0]) + "/" } };
  }
  async function saveCards(list) {
    try {
      const cards = (await hg.storage.get("cards")) || {};
      for (const v of list) {
        cards[String(v.id)] = {
          title: v.title || "", cover: v.cover_url || "",
          date: String(v.created_at || "").slice(0, 10), cat: v.category || "",
        };
      }
      const keys = Object.keys(cards);
      if (keys.length > 150) keys.slice(0, keys.length - 150).forEach((k) => delete cards[k]);
      await hg.storage.set("cards", cards);
    } catch (e) { /* 忽略 */ }
  }
  function toItem(v, line) {
    const publishedAt = dateMs(v.created_at);
    return {
      id: String(v.id), title: trunc(v.title, 200), type: "movie",
      cover: coverRef(v.cover_url, line), backdrop: coverRef(v.cover_url, line),
      publishedAt, year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      tags: v.category ? [String(v.category).slice(0, 30)] : undefined,
      episodeCount: 1, entryEpisodeId: "main",
    };
  }
  async function listVideos(params, page, ctx) {
    const qs = Object.keys(params).map((k) => k + "=" + encodeURIComponent(params[k])).join("&");
    const got = await apiGet("/api/videos?" + qs, ctx);
    const list = ((got.data && got.data.list) || []).filter((v) => v && v.id && !EXCLUDED[v.category_id]);
    await saveCards(list);
    const pages = got.data && got.data.pages;
    return {
      items: list.map((v) => toItem(v, got.line)),
      next: pages ? (page < pages ? String(page + 1) : null)
        : (list.length >= 10 ? String(page + 1) : null),
      total: got.data && typeof got.data.total === "number" ? got.data.total : undefined,
    };
  }
  async function catalogList(cat, page, ctx) {
    const params = { page, ps: 21 };
    if (cat.num) params.category_id = cat.num;
    return listVideos(params, page, ctx);
  }

  const detailCache = new Map();
  async function movieInfo(sid, ctx, budgetMs) {
    const hit = detailCache.get(sid);
    if (hit && Date.now() - hit.t < 300000) return hit.v;
    const got = await apiGet("/api/movie?id=" + sid, ctx, budgetMs);
    const info = (got.data && got.data.info) || {};
    if (EXCLUDED[info.category_id]) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    }
    let card = {};
    try {
      const cards = (await hg.storage.get("cards")) || {};
      card = cards[sid] || {};
    } catch (e) { /* 忽略 */ }
    const episodes = [];
    String(info.play_url || "").split("#").forEach((part) => {
      const seg = part.split("$");
      const url = seg.length > 1 ? seg[seg.length - 1].trim() : "";
      if (!/^https?:\/\//i.test(url)) return;
      let name = seg.slice(0, -1).join("$").replace(/^https?:\/\/[^/]+\//, "").trim();
      episodes.push({ label: name || ("第" + (episodes.length + 1) + "集"), url });
    });
    if (!episodes.length) {
      throw new hg.PluginError("CONTENT_LOCKED", NAME + " 未找到播放地址，请刷新重试");
    }
    const out = {
      line: got.line, info, episodes,
      title: info.title || card.title || sid,
      cover: info.cover_url || card.cover || "",
      date: String(info.created_at || card.date || "").slice(0, 10),
      category: info.category || card.cat || "",
    };
    detailCache.set(sid, { t: Date.now(), v: out });
    return out;
  }
  function checkSid(id) {
    const sid = String(id || "").trim();
    if (!/^\d+$/.test(sid)) throw new hg.PluginError("INVALID_ARGUMENT", NAME + " 影片 ID 无效");
    return sid;
  }

  return {
    home: {
      async getSections(params, ctx) {
        const latest = await catalogList(CATEGORIES[0], 1, ctx);
        const sections = [{
          id: "c0", title: "最新", layout: "row", imageAspect: "landscape",
          items: latest.items.slice(0, 20), more: true,
        }];
        try {
          const ai = await catalogList(CATEGORIES[1], 1, ctx);
          if (ai.items.length) sections.push({
            id: CATEGORIES[1].id, title: CATEGORIES[1].label, layout: "row",
            imageAspect: "landscape", items: ai.items.slice(0, 20), more: true,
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
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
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
        return listVideos({ kw, page, ps: 21 }, page, ctx);
      },
    },
    media: {
      async getDetail(params, ctx) {
        const sid = checkSid(params.id);
        const m = await movieInfo(sid, ctx);
        const publishedAt = dateMs(m.date);
        return {
          id: sid, title: trunc(m.title, 200), type: m.episodes.length > 1 ? "series" : "movie",
          cover: coverRef(m.cover, m.line), backdrop: coverRef(m.cover, m.line),
          description: m.date ? "更新：" + m.date : undefined,
          tags: m.category ? [String(m.category).slice(0, 30)] : undefined,
          publishedAt, year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
          episodeCount: m.episodes.length,
          playlists: [{
            id: "main", label: "正片", kind: "main",
            episodes: m.episodes.map((ep, i) => ({
              id: String(i), index: i + 1, label: ep.label.slice(0, 30),
              title: trunc(m.title, 200), airDate: publishedAt,
              thumbnail: coverRef(m.cover, m.line),
            })),
          }],
        };
      },
      async resolvePlayback(params, ctx) {
        const sid = checkSid(params.mediaId);
        const m = await movieInfo(sid, ctx, 26000);
        const idx = parseInt(params.episodeId, 10);
        const ep = m.episodes[isFinite(idx) && idx >= 0 ? idx : 0] || m.episodes[0];
        return {
          streams: [{
            url: ep.url, kind: "media",
            format: /\.m3u8(?:$|[?#&])/i.test(ep.url) ? "hls" : "progressive",
            label: ep.label,
            headers: { "User-Agent": UA, Referer: m.line + "/" },
          }],
        };
      },
      async matchUrl(params) {
        const m = /[?&]id=(\d+)/.exec(String(params.url || ""));
        return m ? { mediaId: m[1], episodeId: "0" } : null;
      },
    },
    endpoints: {
      async list(params, ctx) {
        let lines = await readLines();
        if (params && params.refresh) {
          try {
            const fresh = await discoverLines(ctx);
            if (fresh.length) {
              lines = fresh.concat(lines.filter((l) => fresh.indexOf(l) < 0));
              await writeLines(lines);
            }
          } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        }
        return lines.map((url) => ({
          id: url.replace("https://", ""), label: url.replace("https://", ""), url,
        }));
      },
    },
  };
}
