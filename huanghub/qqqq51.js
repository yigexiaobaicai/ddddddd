// 51青青青青 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 qqqq51.js；看不到先查设置→内容范围选「完整」（mature）。
// 由小果 51青青青青 v1.0.1 转写（与 Miss中文站同一套程序）：MacCMS 结构
// /topic/、/vodtype/{id}.html、/voddetail/{id}.html、/vodplay/{id}-{sid}-{nid}.html
// （player_aaaa encrypt=1 unescape m3u8）、/vodsearch 搜索。
// 真实域名按日期映射表拼子域名跳 51qqqq10/11/12.cc（只放国内 IP，电脑侧 403，
// 只能模拟结构验证）；全挂抓落地页解析新域名。最新+43 分类，排除学生合集/
// 乱伦精品/强奸乱伦/探花约炮/偷拍偷窥/重口激情/换脸明星，黑名单+标题词
// 列表阶段过滤；封面 *.jhtu168.top 直链 ImageRef，详情带更新日期。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

export const meta = {
  "id": "qqqq51",
  "name": "51青青青青",
  "version": "1.0.0",
  "protocol": 1,
  "description": "51青青青青 · 最新+43 分类 · 搜索 · 日期拼域名/落地页自动换线 · 封面直链 · 详情更新日期",
  "kind": "source",
  "mature": true,
  "linkDomains": [
    "51qqqq10.cc",
    "51qqqq11.cc",
    "51qqqq12.cc",
    "51qqqq6.com"
  ],
  "defaultHeaders": {
    "User-Agent": "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
    "Referer": "https://51qqqq12.cc/"
  },
  "timeouts": {
    "read": 25,
    "playback": 30
  }
};

const SITE_NAME = "51青青青青";

const DEFAULT_REFERER = "https://51qqqq12.cc";

const COVER_HTTP_OK = false;

const HOST_NAMES = ["51qqqq12.cc", "51qqqq10.cc", "51qqqq11.cc"];
const HOST_RE = "51qqqq\\d+\\.cc";
const LANDING = ["https://8cpj7h.51qqqq6.com/%E6%9A%96%E9%98%B3/"];
const EXCLUDED_IDS = ["63", "64", "32", "65", "73", "74", "28", "82"];
const EXCLUDED_NAMES = ["学生合集", "乱伦精品", "强奸乱伦", "探花约炮", "偷拍偷窥", "重口激情", "换脸明星"];
const TITLE_BLOCK = /偷拍|探花|学生|校园|萝莉|乱伦|迷奸|强奸|轮奸|下药|破处|未成年|私拍|泄密|处女|少女|幼女|初中|高中|小学|母子|父女|兄妹|姐弟|师生|猎奇|重口|人兽|换脸/;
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
    // 已过期的日期子域名直接丢弃，不挡当天域名；映射表外新域名留作兜底
    const m = /^https?:\/\/([a-z0-9]+)\.([^/]+)$/i.exec(h);
    if (m && HOST_NAMES.indexOf(m[2].toLowerCase()) > -1 &&
        Object.values(DAY_TOKENS).indexOf(m[1].toLowerCase()) > -1) return false;
    return true;
  });
  return today.concat(rest);
}

const CATEGORIES = [
  {"id": "latest", "label": "最新"}, {"id": "1", "label": "国产传媒"}, {"id": "6", "label": "麻豆视频"},
  {"id": "7", "label": "91制片厂"}, {"id": "8", "label": "天美传媒"}, {"id": "9", "label": "蜜桃传媒"},
  {"id": "10", "label": "皇家华人"}, {"id": "11", "label": "星空传媒"}, {"id": "12", "label": "精东影业"},
  {"id": "20", "label": "乐播传媒"}, {"id": "2", "label": "国产剧情"}, {"id": "57", "label": "兔子先生"},
  {"id": "21", "label": "杏吧原创"}, {"id": "22", "label": "糖心Vlog"}, {"id": "24", "label": "玩偶姐姐"},
  {"id": "25", "label": "mini传媒"}, {"id": "26", "label": "大象传媒"}, {"id": "30", "label": "成人头条"},
  {"id": "31", "label": "乌鸦传媒"}, {"id": "58", "label": "网曝黑料"}, {"id": "60", "label": "国产精品"},
  {"id": "61", "label": "华语AV"}, {"id": "62", "label": "黑料吃瓜"}, {"id": "66", "label": "日本无码"},
  {"id": "67", "label": "主播网红"}, {"id": "3", "label": "特色仓库"}, {"id": "37", "label": "国产自拍"},
  {"id": "33", "label": "女优明星"}, {"id": "34", "label": "欧美激情"}, {"id": "29", "label": "三级伦理"},
  {"id": "35", "label": "剧情动漫"}, {"id": "15", "label": "SM调教"}, {"id": "69", "label": "精品资源"},
  {"id": "70", "label": "女同性恋"}, {"id": "71", "label": "日韩无码"}, {"id": "72", "label": "网曝吃瓜"},
  {"id": "75", "label": "日韩主播"}, {"id": "76", "label": "中文字幕"}, {"id": "77", "label": "主播诱惑"},
  {"id": "78", "label": "热播片库"}, {"id": "79", "label": "传媒剧情"}, {"id": "80", "label": "抖阴短片"},
  {"id": "81", "label": "AV解说"}, {"id": "83", "label": "VR视角"},
];

const HOME_SECTIONS = [{"id": "latest", "label": "最新"}, {"id": "1", "label": "国产传媒"}];

function clean(s) {
  let out = String(s == null ? "" : s).replace(/<[^>]+>/g, " ");
  for (let i = 0; i < 2; i++) {
    const before = out;
    out = out
      .replace(/&#x([0-9a-fA-F]+);/g, (m, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch (e) { return m; } })
      .replace(/&#(\d+);/g, (m, n) => { try { return String.fromCodePoint(parseInt(n, 10)); } catch (e) { return m; } })
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ");
    if (out === before) break;
  }
  return out.replace(/\s+/g, " ").trim();
}
function trunc(s, n) {
  const t = String(s == null ? "" : s).trim();
  const c = Array.from(t);
  return c.length <= n ? t : c.slice(0, n).join("");
}
// 日期 -> Unix 毫秒；无时区的时间按北京时间（站点时间）解释
function parseTime(v) {
  if (v == null || v === "") return undefined;
  if (typeof v === "number" && v > 0) return v > 1e12 ? Math.floor(v) : Math.floor(v * 1000);
  const s = String(v).trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  if (m) {
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - 8 * 3600 * 1000;
    return t > 0 ? t : undefined;
  }
  const t = Date.parse(s);
  return isFinite(t) && t > 0 ? t : undefined;
}
function dateText(ms) {
  if (!ms) return "";
  return new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10);
}
function durationSecOf(v) {
  if (v == null || v === "") return undefined;
  if (typeof v === "number" && v > 0) return Math.floor(v);
  const s = String(v).trim();
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/.exec(s);
  if (m) return (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) || undefined;
  const n = parseInt(s, 10);
  return isFinite(n) && n > 0 ? n : undefined;
}
function pageOf(cursor) {
  const p = parseInt(cursor, 10);
  return isFinite(p) && p > 0 ? p : 1;
}
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function b64Bytes(s) {
  const out = [];
  let buf = 0, bits = 0;
  const str = String(s || "");
  for (let i = 0; i < str.length; i++) {
    const c = str.charAt(i);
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
function b64ToText(s) { return utf8Decode(b64Bytes(s)); }

export default function (hg) {

  // ---------- 状态落盘（线路/token/黑名单/卡片，跨重载复用） ----------
  let stateMem = null;
  let stateLoading = null;
  async function loadState() {
    if (stateMem) return stateMem;
    if (!stateLoading) {
      stateLoading = (async () => {
        let saved = null;
        try { saved = await hg.storage.get("state"); } catch (e) { /* 用默认 */ }
        stateMem = normalizeState(saved && typeof saved === "object" ? saved : {});
        return stateMem;
      })();
    }
    return stateLoading;
  }
  async function saveState() {
    if (!stateMem) return;
    try { await hg.storage.set("state", stateMem); } catch (e) { /* 忽略 */ }
  }
  function err(code, msg, extra) { return new hg.PluginError(code, msg, extra); }
  function remainingMs(ctx, startedAt, budgetMs) {
    const deadline = ctx && typeof ctx.deadline === "number" ? ctx.deadline : startedAt + budgetMs;
    return deadline - Date.now();
  }
  async function fetchText(url, ctx, timeoutMs, referer, extraHeaders) {
    const headers = {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml,application/json,*/*;q=0.8",
      "Accept-Language": "zh-CN,zh;q=0.9",
    };
    if (referer) headers.Referer = referer;
    if (extraHeaders) for (const k of Object.keys(extraHeaders)) headers[k] = extraHeaders[k];
    return hg.http.fetch({
      url, method: "GET", headers, responseType: "text",
      timeoutMs: Math.max(2000, Math.min(9000, timeoutMs || 8000)),
      credentials: "omit", signal: ctx && ctx.signal,
    });
  }
  // 封面 ImageRef：直链 + 浏览器 UA/Referer 头，宿主自己拉图（笔盒写法）
  function resolveCoverUrl(value, line) {
    let u = String(value == null ? "" : value).trim().replace(/&amp;/g, "&");
    if (!u) return "";
    if (u.indexOf("//") === 0) u = "https:" + u;
    if (/^https:\/\//i.test(u)) return u;
    if (/^http:\/\//i.test(u)) return COVER_HTTP_OK ? u : "https://" + u.slice(7);
    if (u.charAt(0) === "/" && line) return line + u;
    if (line && !/^[a-z]+:/i.test(u)) return line + "/" + u;
    return "";
  }
  function coverRef(value, line) {
    const url = resolveCoverUrl(value, line);
    if (!url) return undefined;
    const ref = { url, headers: { "User-Agent": UA, Referer: (line || DEFAULT_REFERER) + "/" } };
    if (typeof coverTransformFor === "function") {
      const tr = coverTransformFor(url);
      if (tr) ref.transform = tr;
    }
    return ref;
  }
  async function saveCard(id, card) {
    const st = await loadState();
    st.cards[String(id)] = card;
    const keys = Object.keys(st.cards);
    while (keys.length > 150) delete st.cards[keys.shift()];
    await saveState();
  }
  async function getCard(id) {
    const st = await loadState();
    return st.cards[String(id)] || null;
  }
  function makeItem(o) {
    const cover = coverRef(o.cover, o.line);
    const publishedAt = parseTime(o.date);
    const item = {
      id: String(o.id), title: trunc(clean(o.title), 200), type: "movie",
      cover, backdrop: cover, episodeCount: 1,
      entryEpisodeId: o.entryEpisodeId || "main",
      publishedAt, updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt + 8 * 3600 * 1000).getUTCFullYear() : undefined,
      durationSec: durationSecOf(o.duration),
    };
    if (o.tags && o.tags.length) item.tags = o.tags.slice(0, 10);
    if (o.badge) item.badge = o.badge;
    return item;
  }
  function makeDetail(o) {
    const cover = coverRef(o.cover, o.line);
    const publishedAt = parseTime(o.date);
    const episodes = o.episodes.map((ep, i) => ({
      id: String(ep.id), index: i + 1, label: ep.label || String(i + 1),
      title: trunc(clean(ep.title || o.title), 200),
      durationSec: durationSecOf(o.duration), airDate: publishedAt, thumbnail: cover,
    }));
    const detail = {
      id: String(o.id), title: trunc(clean(o.title), 200), type: "movie",
      cover, backdrop: cover,
      description: o.description || undefined,
      tags: o.tags && o.tags.length ? o.tags.slice(0, 20) : undefined,
      durationSec: durationSecOf(o.duration),
      publishedAt, updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt + 8 * 3600 * 1000).getUTCFullYear() : undefined,
      episodeCount: episodes.length,
      playlists: [{ id: "main", label: "正片", kind: "main", episodes }],
    };
    return detail;
  }
  function hlsStream(url, label, serverId, referer) {
    return {
      url, kind: "media", format: /\.m3u8(?:$|[?#&])/i.test(url) ? "hls" : "progressive",
      label, serverId,
      headers: { "User-Agent": UA, Referer: referer || DEFAULT_REFERER + "/" },
    };
  }
  // 签名地址里的过期时间（exp/expires/auth_key 时间戳），取不到就不报
  function expiryOf(url) {
    const m = /[?&](?:exp|expires|expire|e)=(\d{10,13})/i.exec(url) ||
      /auth_key=(\d{10})-/i.exec(url);
    if (!m) return undefined;
    let t = Number(m[1]);
    if (t < 1e12) t *= 1000;
    return t > Date.now() ? t : undefined;
  }

  function normalizeState(s) {
    return {
      hosts: mergeHosts(Array.isArray(s.hosts) ? s.hosts : []),
      cards: s.cards && typeof s.cards === "object" ? s.cards : {},
      deny: s.deny && typeof s.deny === "object" ? s.deny : { ids: {}, ts: 0 },
    };
  }
  async function readLines() {
    const st = await loadState();
    st.hosts = mergeHosts(st.hosts); // 跨天不重启也换当天子域名
    return st.hosts.slice();
  }
  async function refreshLines(ctx) {
    const fresh = await discoverHosts(ctx);
    if (!fresh.length) return readLines();
    const st = await loadState();
    st.hosts = fresh.concat(mergeHosts(st.hosts).filter((h) => fresh.indexOf(h) < 0));
    await saveState();
    return st.hosts.slice();
  }
  async function discoverHosts(ctx) {
    const found = [];
    for (const url of LANDING) {
      try {
        const res = await fetchText(url, ctx, 6000, url);
        if (res.status < 200 || res.status >= 400) continue;
        const body = String(res.data || "");
        let m;
        const re = new RegExp("https?://([a-z0-9-]+\\." + HOST_RE + ")", "gi");
        while ((m = re.exec(body)) !== null) {
          const h = "https://" + m[1].toLowerCase();
          if (found.indexOf(h) < 0) found.push(h);
        }
        // 落地页脚本按日期映射子域名：抓映射表子域名串拼主域名
        if (!found.length) {
          const tokens = [];
          const tre = /["']([A-Za-z0-9]{8})["']/g;
          while ((m = tre.exec(body)) !== null) {
            const t = m[1].toLowerCase();
            if (/[a-z]/.test(t) && /[0-9]/.test(t) && tokens.indexOf(t) < 0) tokens.push(t);
          }
          const day = new Date().getDate();
          const dayRe = new RegExp('["\']?' + day + '["\']?\\s*[:=]\\s*["\']([A-Za-z0-9]{8})["\']');
          const dm = dayRe.exec(body);
          if (dm) {
            const t = dm[1].toLowerCase();
            const i = tokens.indexOf(t);
            if (i > 0) { tokens.splice(i, 1); tokens.unshift(t); }
            else if (i < 0) tokens.unshift(t);
          }
          for (const t of tokens.slice(0, 4)) {
            for (const n of HOST_NAMES) found.push("https://" + t + "." + n);
          }
        }
        if (found.length) break;
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }
    return found.slice(0, 6);
  }
  async function fetchPaths(paths, validate, ctx, budgetMs) {
    const st = await loadState();
    st.hosts = mergeHosts(st.hosts);
    const startedAt = Date.now();
    const budget = budgetMs || 22000;
    const tried = {};
    let sawRateLimit = false;
    const attempt = async (hosts) => {
      for (const h of hosts) {
        if (tried[h] || remainingMs(ctx, startedAt, budget) < 2500) continue;
        tried[h] = 1;
        for (const path of paths) {
          if (remainingMs(ctx, startedAt, budget) < 2500) break;
          try {
            const res = await fetchText(h + path, ctx,
              Math.min(7000, remainingMs(ctx, startedAt, budget) - 1000), h + "/topic/");
            if (res.status === 429) sawRateLimit = true;
            const body = String(res.data || "");
            const gzip = body.length > 2 && body.charCodeAt(0) === 0x1f && body.charCodeAt(1) === 0x8b;
            const ok = res.ok && !gzip && body.length > 1000 && (!validate || validate(body));
            if (ok) {
              if (st.hosts[0] !== h) {
                st.hosts = [h].concat(st.hosts.filter((x) => x !== h));
                await saveState();
              }
              return { host: h, html: body };
            }
            if (gzip && path.indexOf("?") < 0 && remainingMs(ctx, startedAt, budget) > 3000) {
              const r2 = await fetchText(h + path + "?_t=" + Date.now(), ctx, 7000, h + "/topic/");
              const b2 = String(r2.data || "");
              const gz2 = b2.length > 2 && b2.charCodeAt(0) === 0x1f && b2.charCodeAt(1) === 0x8b;
              if (r2.ok && !gz2 && b2.length > 1000 && (!validate || validate(b2))) {
                if (st.hosts[0] !== h) {
                  st.hosts = [h].concat(st.hosts.filter((x) => x !== h));
                  await saveState();
                }
                return { host: h, html: b2 };
              }
            }
            // 地区拦截说明该域名不对，换下一个域名；404/其他状态换下一条路径
            if (res.status === 403) break;
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
            continue; // 单路径抛错不放弃整域名
          }
        }
      }
      return null;
    };
    let got = await attempt(st.hosts);
    if (!got && remainingMs(ctx, startedAt, budget) > 4000) {
      const fresh = await discoverHosts(ctx);
      if (fresh.length) {
        st.hosts = fresh.concat(st.hosts.filter((x) => fresh.indexOf(x) < 0));
        await saveState();
        got = await attempt(fresh);
      }
    }
    if (!got) {
      if (sawRateLimit) throw err("RATE_LIMITED", SITE_NAME + "暂时限流，请稍后再试", { retryAfterSec: 60 });
      throw err("NETWORK", SITE_NAME + "站点打不开（域名按日期轮换、只放国内 IP），请关代理后重试");
    }
    return got;
  }
  let denyFailTs = 0;
  async function denylist(ctx) {
    const st = await loadState();
    if (st.deny.ts && Date.now() - st.deny.ts < 2 * 3600 * 1000) return st.deny.ids || {};
    if (Date.now() - denyFailTs < 5 * 60 * 1000) return st.deny.ids || {};
    const ids = {};
    await Promise.all(EXCLUDED_IDS.map(async (cid) => {
      try {
        const got = await fetchPaths(["/vodtype/" + cid + ".html"],
          (h) => h.indexOf("/voddetail/") > -1, ctx, 16000);
        const re = /\/voddetail\/(\d+)\.html/g;
        let m;
        while ((m = re.exec(got.html)) !== null) ids[m[1]] = 1;
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }));
    if (Object.keys(ids).length) {
      st.deny = { ids, ts: Date.now() };
      await saveState();
      return ids;
    }
    denyFailTs = Date.now();
    return st.deny.ids || {};
  }
  function parseList(html, deny) {
    const items = [];
    const seen = {};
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
  async function toItems(list, host, categoryLabel) {
    const items = [];
    for (const it of list) {
      await saveCard(it.vid, { title: it.title, cover: resolveCoverUrl(it.cover, host), date: it.date });
      items.push(makeItem({
        id: it.vid, title: it.title, cover: it.cover, line: host, date: it.date,
        tags: categoryLabel ? [categoryLabel] : undefined,
      }));
    }
    return items;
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
  async function listCategory(catId, page, ctx) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    const pair = await Promise.all([
      fetchPaths(listPaths(cat, page), (h) => h.indexOf("/voddetail/") > -1, ctx),
      denylist(ctx),
    ]);
    const list = parseList(pair[0].html, pair[1]);
    return {
      items: await toItems(list, pair[0].host, cat.label),
      next: list.length >= 8 ? String(page + 1) : null,
    };
  }
  async function searchItems(kw, page, ctx) {
    const paths = page <= 1
      ? ["/vodsearch/-------------.html?wd=" + encodeURIComponent(kw)]
      : ["/vodsearch/-------------" + page + ".html?wd=" + encodeURIComponent(kw),
         "/vodsearch/-------------.html?wd=" + encodeURIComponent(kw) + "&page=" + page];
    try {
      const pair = await Promise.all([
        fetchPaths(paths, (h) => h.indexOf("/voddetail/") > -1, ctx),
        denylist(ctx),
      ]);
      const list = parseList(pair[0].html, pair[1]);
      return { items: await toItems(list, pair[0].host, ""), next: list.length >= 8 ? String(page + 1) : null };
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
      return { items: [], next: null };
    }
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
      title, date: dateM ? dateM[1] : "", catId: catM ? catM[1] : "",
      catName: catNameM ? catNameM[1] : "", cover: coverM ? coverM[1] : "", episodes,
    };
  }
  async function detailOf(id, ctx) {
    if (!/^\d+$/.test(id) || id === "0") throw err("INVALID_ARGUMENT", SITE_NAME + "影片 ID 无效");
    const st = await loadState();
    if (st.deny.ids && st.deny.ids[id]) throw err("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    const page = await fetchPaths(["/voddetail/" + id + ".html"],
      (h) => h.indexOf("/vodplay/") > -1, ctx);
    const info = parseDetail(page.html);
    if (EXCLUDED_IDS.indexOf(info.catId) > -1 ||
        EXCLUDED_NAMES.indexOf(info.catName) > -1 || TITLE_BLOCK.test(info.title)) {
      if (!st.deny.ids) st.deny.ids = {};
      st.deny.ids[id] = 1;
      await saveState();
      throw err("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    if (!info.episodes.length) throw err("CONTENT_LOCKED", SITE_NAME + "未找到播放地址，请刷新重试");
    const saved = await getCard(id);
    const title = clean(info.title || (saved && saved.title) || id);
    const date = info.date || (saved && saved.date) || "";
    const cover = resolveCoverUrl(info.cover, page.host) || (saved && saved.cover) || "";
    const episodes = info.episodes.map((ep, i) => ({
      id: ep.sid + "-" + ep.nid,
      label: info.episodes.length > 1 ? "第" + (i + 1) + "集" : "正片",
      title,
    }));
    return makeDetail({
      id, title, cover, line: page.host, date,
      description: date ? "更新：" + date : "", episodes,
    });
  }
  async function resolveOf(params, ctx) {
    const id = String(params.mediaId || "");
    if (!/^\d+$/.test(id)) throw err("INVALID_ARGUMENT", SITE_NAME + "播放参数无效");
    let ep = String(params.episodeId || "");
    if (!/^\d+-\d+$/.test(ep)) ep = "1-1";
    const parts = ep.split("-");
    const path = "/vodplay/" + id + "-" + parts[0] + "-" + parts[1] + ".html";
    const page = await fetchPaths([path], (h) => h.indexOf("player_aaaa") > -1, ctx, 26000);
    const m = /player_aaaa=(\{[\s\S]*?\})<\/script>/.exec(page.html) ||
      /player_aaaa=(\{[^<]*\})/.exec(page.html);
    if (!m) throw err("CONTENT_LOCKED", SITE_NAME + "播放页解析失败，请刷新详情");
    let cfg;
    try { cfg = JSON.parse(m[1]); } catch (e) { throw err("UPSTREAM_CHANGED", SITE_NAME + "播放页结构已变化"); }
    let url = String(cfg.url || "");
    if (cfg.encrypt === 1) {
      try { url = decodeURIComponent(url); } catch (e) { /* 原样 */ }
    } else if (cfg.encrypt === 2) {
      try { url = decodeURIComponent(b64ToText(url)); } catch (e) { /* 原样 */ }
    }
    if (!/^https?:\/\//i.test(url)) throw err("CONTENT_LOCKED", SITE_NAME + "播放地址无效，请刷新详情");
    return {
      streams: [hlsStream(url, "正片", "main", page.host + path)],
      servers: [{ id: "main", label: "正片" }],
      expiresAt: expiryOf(url),
    };
  }
  function matchUrlOf(url) {
    let m = /\/vodplay\/(\d+)-(\d+)-(\d+)\.html/.exec(url);
    if (m) return { mediaId: m[1], episodeId: m[2] + "-" + m[3] };
    m = /\/voddetail\/(\d+)\.html/.exec(url);
    return m ? { mediaId: m[1] } : null;
  }

  return {
    home: {
      async getSections(params, ctx) {
        const sections = [];
        for (let i = 0; i < HOME_SECTIONS.length; i++) {
          const sec = HOME_SECTIONS[i];
          try {
            const got = await listCategory(sec.id, 1, ctx);
            if (got.items.length) {
              sections.push({
                id: sec.id, title: sec.label, layout: "row",
                imageAspect: "landscape", items: got.items.slice(0, 20), more: true,
              });
            }
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
            if (i === 0 && sections.length === 0 && HOME_SECTIONS.length === 1) throw e;
          }
        }
        if (!sections.length) throw err("NETWORK", SITE_NAME + "站点打不开，请稍后重试");
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        const sec = HOME_SECTIONS.filter((s) => s.id === String(params.sectionId || ""))[0] || HOME_SECTIONS[0];
        return listCategory(sec.id, pageOf(params.cursor), ctx);
      },
    },
    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        const catId = String(params.categoryId || CATEGORIES[0].id);
        if (!CATEGORIES.some((c) => c.id === catId)) {
          throw err("INVALID_ARGUMENT", SITE_NAME + "没有分类 " + catId);
        }
        return listCategory(catId, pageOf(params.cursor), ctx);
      },
    },
    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw) return { items: [], next: null };
        return searchItems(kw, pageOf(params.cursor), ctx);
      },
    },
    media: {
      async getDetail(params, ctx) {
        const id = String(params.id || "").trim();
        if (!id) throw err("INVALID_ARGUMENT", SITE_NAME + "影片 ID 无效");
        return detailOf(id, ctx);
      },
      async resolvePlayback(params, ctx) {
        return resolveOf(params, ctx);
      },
      async matchUrl(params) {
        return matchUrlOf(String(params.url || ""));
      },
    },
    endpoints: {
      async list(params, ctx) {
        let lines = await readLines();
        if (params && params.refresh) {
          try {
            const fresh = await refreshLines(ctx);
            if (fresh && fresh.length) lines = fresh;
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
            /* 刷新失败保留已知线路 */
          }
        }
        const seen = {};
        const out = [];
        for (const url of lines) {
          if (!url || seen[url]) continue;
          seen[url] = 1;
          out.push({ id: url.replace(/^https?:\/\//, ""), label: url.replace(/^https?:\/\//, ""), url });
        }
        return out;
      },
    },
  };
}
