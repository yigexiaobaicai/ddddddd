// 992KP快乐看片 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 kp992.js（单文件直导入）；
// 或与 manifest.json 放同一专用目录，用「选择列表所在目录」授权后点 manifest.json。
// 本插件 mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果992KP快乐看片 v1.0.0 转写。当前线路 992.992kp749.com:8443
// （2026-12-23 发布页实测）+ fp0 同族 + 旧 992kp746 线路兜底；发布页
// 992kp2028.com/index_fby_jump.html 经 sigojs.com/getIp2.php 双重
// base64 解码得当前线路，线路全挂时自动抓取换线，成功线路落盘。
// 页面整页编码：字符替换表 + base64 + XOR 16 位 key，插件内解码
// （手动 base64/UTF-8，不依赖 atob）。封面 kp-i26919.com webp 直链
// ImageRef 带 UA/Referer。播放页 u2_initPlayer 给 mp4("/路径.m3u8")，
// 普通线路 kp-p*.com 免签名直拉清单双线路 + 签名线路（sign API 现签），
// 用 servers 表达。分类保留 13 个，排除自拍隐摄（偷拍）、图片、小说、
// 微涩；敏感标题词列表/搜索过滤、详情拒绝兜底。更新日期取详情页
// 更新时间/播放路径日期 → publishedAt + 简介顶部。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const DEFAULT_HOSTS = [
  "https://992.992kp749.com:8443",
  "https://fp0.992kp749.com:7443",
  "https://992.992kp747.com:9443",
  "https://fp0.992kp747.com:7443",
  "https://992.992kp746.com:8443",
  "https://fp0.992kp746.com:7443",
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
const TITLE_BLOCK = /偷拍|偷窥|学生|校园|萝莉|乱伦|迷奸|强奸|下药|未成年|隐摄|自拍隐摄|少女/;
const CATEGORIES = [
  ["latest", "最新"], ["60", "国产"], ["110", "亚洲精品"],
  ["100", "S级女优"], ["101", "成人动漫"], ["62", "欧美巨龙"],
  ["111", "熟女人妻"], ["112", "美颜巨乳"], ["113", "颜射吃精"],
  ["114", "丝袜制服"], ["90", "换妻游戏"], ["91", "网红主播"],
  ["109", "经典三级"],
].map(([num, name]) => ({ id: num === "latest" ? "latest" : "c" + num, num, label: name }));
const CAT_BY_ID = {};
for (const c of CATEGORIES) CAT_BY_ID[c.id] = c;

export const meta = {
  id: "kp992",
  name: "992KP快乐看片",
  version: "1.0.0",
  protocol: 1,
  description: "992KP快乐看片 · 最新+12 分类 · 搜索 · 发布页自动换线 · 双线路+签名线路",
  kind: "source",
  mature: true,
  linkDomains: ["992.992kp749.com", "fp0.992kp749.com", "992.992kp747.com", "992kp2028.com"],
  defaultHeaders: { "User-Agent": UA, Referer: DEFAULT_HOSTS[0] + "/" },
  timeouts: { read: 25, playback: 30 },
};

function clean(s) {
  return String(s == null ? "" : s)
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim();
}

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


function parseDateMs(s) {
  const m = /(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ""));
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) - 8 * 3600000 : undefined;
}

export default function (hg) {
  let stateCache = null;
  async function loadState() {
    if (stateCache) return stateCache;
    let s = {};
    try { s = (await hg.storage.get("state")) || {}; } catch (e) { /* 用默认 */ }
    stateCache = {
      hosts: Array.isArray(s.hosts) && s.hosts.length ? s.hosts : DEFAULT_HOSTS.slice(),
      cards: s.cards && typeof s.cards === "object" ? s.cards : {},
    };
    if (stateCache.hosts.indexOf(DEFAULT_HOSTS[0]) < 0) {
      stateCache.hosts = [DEFAULT_HOSTS[0]].concat(stateCache.hosts);
    }
    return stateCache;
  }
  async function saveState() {
    try { await hg.storage.set("state", stateCache); } catch (e) { /* 忽略 */ }
  }

  async function httpGetRaw(url, referer, ctx, timeoutMs) {
    const headers = { "User-Agent": UA, Accept: "*/*", "Accept-Encoding": "identity" };
    if (referer) headers.Referer = referer;
    const res = await hg.http.fetch({
      url, method: "GET", headers,
      responseType: "text",
      timeoutMs: timeoutMs || 8000,
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
    const body = String(res.data || "");
    const gzip = body.length > 2 && body.charCodeAt(0) === 0x1f && body.charCodeAt(1) === 0x8b;
    return { body, status: res.status, ok: res.ok, gzip };
  }
  async function httpGet(url, referer, ctx, timeoutMs) {
    const r = await httpGetRaw(url, referer, ctx, timeoutMs);
    if (!r.ok) throw new hg.PluginError("UPSTREAM_ERROR", "992KP HTTP " + r.status);
    return r.body;
  }

  // 发布页抓当前线路：sigojs.com/getIp2.php 双重 base64
  async function discoverHosts(ctx) {
    const found = [];
    try {
      const jump = await httpGet("https://992kp2028.com/index_fby_jump.html", null, ctx, 6000);
      const bases = [];
      const re = /"(https:\/\/[a-zA-Z0-9.-]+)\/?"/g;
      let m;
      while ((m = re.exec(jump))) {
        if (m[1].indexOf("992kp2028") < 0 && bases.indexOf(m[1]) < 0) bases.push(m[1]);
      }
      if (!bases.length) bases.push("https://sigojs.com");
      for (const base of bases) {
        try {
          const enc = (await httpGet(base + "/getIp2.php", "https://992kp2028.com/", ctx, 6000)).trim();
          const step1 = utf8Decode(b64Bytes(enc)).replace("DLHkNk958mvZEEq5", "");
          const ym = utf8Decode(b64Bytes(step1)).replace("QRQEfZdKybvsRw82", "").trim();
          if (/^[a-zA-Z0-9.-]+(?::\d+)?$/.test(ym)) {
            found.push("https://" + ym);
            const dm = ym.replace(/^[^.]+\./, "");
            found.push("https://fp0." + dm.replace(/:\d+$/, "") + ":7443");
            break;
          }
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
        }
      }
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
    }
    return found;
  }

  async function fetchPage(path, validate, ctx) {
    const st = await loadState();
    const startedAt = Date.now();
    const budget = ctx && typeof ctx.deadline === "number"
      ? Math.max(6000, ctx.deadline - Date.now() - 1000) : 22000;
    const tried = {};
    async function attempt(hosts) {
      for (const h of hosts) {
        if (tried[h]) continue;
        tried[h] = 1;
        const variants = [
          h + path,
          h + path + (path.indexOf("?") > -1 ? "&" : "?") + "_=" + Date.now(),
        ];
        for (const url of variants) {
          if (Date.now() - startedAt > budget) return null;
          try {
            const r = await httpGetRaw(url, h + "/", ctx, 8000);
            const html = r.ok && !r.gzip ? decodeEncPage(r.body) : "";
            const ok = html.length > 1000 && (!validate || validate(html));
            if (ok) {
              if (st.hosts[0] !== h) {
                st.hosts = [h].concat(st.hosts.filter((x) => x !== h));
                await saveState();
              }
              return { host: h, html };
            }
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
          }
        }
      }
      return null;
    }
    let got = await attempt(st.hosts);
    if (!got && Date.now() - startedAt < budget) {
      const fresh = await discoverHosts(ctx);
      if (fresh.length) {
        st.hosts = fresh.concat(st.hosts.filter((x) => fresh.indexOf(x) < 0));
        await saveState();
        got = await attempt(fresh);
      }
    }
    if (!got) throw new hg.PluginError("NETWORK", "992KP站点打不开，请稍后重试");
    return got;
  }

  function coverRef(cover, hostBase) {
    return cover
      ? { url: cover, headers: { "User-Agent": UA, Referer: (hostBase || DEFAULT_HOSTS[0]) + "/" } }
      : undefined;
  }
  async function toItem(it, categoryName, hostBase) {
    const sourceId = it.cat + "/" + it.vid;
    const publishedAt = parseDateMs(it.date);
    const item = {
      id: sourceId,
      title: it.title.slice(0, 200),
      type: "movie",
      cover: coverRef(it.cover, hostBase),
      backdrop: coverRef(it.cover, hostBase),
      tags: [categoryName || ""].filter(Boolean),
      publishedAt,
      updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      episodeCount: 1,
      entryEpisodeId: "main",
    };
    if (it.cover) {
      const st = await loadState();
      st.cards[sourceId] = { title: item.title, cover: it.cover, date: it.date || "" };
      const keys = Object.keys(st.cards);
      while (keys.length > 300) delete st.cards[keys.shift()];
      await saveState();
    }
    return item;
  }
  function listPath(cat, p) {
    if (cat.num === "latest") return "/index-enc.html";
    return p <= 1 ? "/Html-enc/" + cat.num + "/" : "/Html-enc/" + cat.num + "/index-" + p + ".html";
  }
  async function catalogList(cat, page, ctx) {
    const got = await fetchPage(listPath(cat, page), (h) => h.indexOf("/Html-enc/") > -1, ctx);
    const raw = parseList(got.html).filter((it) => !TITLE_BLOCK.test(it.title));
    const items = [];
    for (const it of raw) items.push(await toItem(it, cat.label, got.host));
    return {
      items,
      next: cat.num !== "latest" && raw.length >= 10 ? String(page + 1) : null,
    };
  }
  const pageOf = (c) => { const p = parseInt(c, 10); return isFinite(p) && p > 0 ? p : 1; };

  const detailCache = new Map();
  async function fetchDetail(sid, ctx) {
    const hit = detailCache.get(sid);
    if (hit && Date.now() - hit.t < 300000) return hit.v;
    const m = /^(\d+)\/(\d+)$/.exec(sid);
    const page = await fetchPage("/Html-enc/" + m[1] + "/" + m[2] + ".html",
      (h) => h.indexOf("play-" + m[2]) > -1 || h.indexOf("更新") > -1, ctx);
    const html = page.html;
    const titleM = /<title>([\s\S]*?)<\/title>/i.exec(html);
    let title = titleM
      ? clean(titleM[1]).replace(/高清在线观看.*$/, "").replace(/[-－]992KP.*$/, "") : "";
    const dateM = /更新[时间時間][：:]\s*(\d{4}-\d{2}-\d{2})/.exec(html);
    let date = dateM ? dateM[1] : "";
    const imgM = /get_img_url\("([^"]+)"\)/.exec(html);
    let cover = imgM ? IMG_HOST + imgM[1] : "";
    const st = await loadState();
    const saved = st.cards[sid];
    if (saved) {
      if (!title) title = saved.title || "";
      if (!cover) cover = saved.cover || "";
      if (!date) date = saved.date || "";
    }
    if (TITLE_BLOCK.test(title)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容不在本插件提供范围内");
    }
    const play = await fetchPage("/Html-enc/player/play-" + m[2] + "-0-1.html",
      (h) => h.indexOf("u2_initPlayer") > -1 || h.indexOf(".m3u8") > -1, ctx);
    const pm = /mp4\("([^"]+\.m3u8)"\)/.exec(play.html) ||
      /u2_initPlayer\([^)]*'([^']+\.m3u8)'/.exec(play.html);
    if (!pm) throw new hg.PluginError("CONTENT_LOCKED", "992KP未找到播放地址，请刷新重试");
    const playPath = pm[1].charAt(0) === "/" ? pm[1] : "/" + pm[1];
    if (!date) {
      const dm = /\/(20\d\d)(\d\d)(\d\d)\//.exec(playPath);
      if (dm) date = dm[1] + "-" + dm[2] + "-" + dm[3];
    }
    const out = { title, cover, date, playPath, host: page.host };
    detailCache.set(sid, { t: Date.now(), v: out });
    return out;
  }

  return {
    home: {
      async getSections(params, ctx) {
        const latest = await catalogList(CATEGORIES[0], 1, ctx);
        const sections = [{
          id: "latest", title: "最新", layout: "row",
          imageAspect: "landscape", items: latest.items.slice(0, 20), more: false,
        }];
        try {
          const guochan = await catalogList(CAT_BY_ID.c60, 1, ctx);
          if (guochan.items.length) {
            sections.push({
              id: "c60", title: "国产", layout: "row",
              imageAspect: "landscape", items: guochan.items.slice(0, 20), more: true,
            });
          }
        } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        const cat = CAT_BY_ID[String(params.sectionId || "")] || CATEGORIES[0];
        return catalogList(cat, pageOf(params.cursor), ctx);
      },
    },
    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        const cat = CAT_BY_ID[String(params.categoryId || "")];
        if (!cat) throw new hg.PluginError("INVALID_ARGUMENT", "992KP没有这个分类");
        return catalogList(cat, pageOf(params.cursor), ctx);
      },
    },
    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw || TITLE_BLOCK.test(kw)) return { items: [], next: null };
        // 照原写源：扫前 6 个分类第一页按标题匹配，命中 30 条停
        const hits = [];
        const seen = {};
        for (const cat of CATEGORIES.slice(1, 7)) {
          try {
            const got = await fetchPage(listPath(cat, 1), (h) => h.indexOf("/Html-enc/") > -1, ctx);
            for (const it of parseList(got.html)) {
              if (seen[it.vid] || TITLE_BLOCK.test(it.title)) continue;
              if (it.title.indexOf(kw) > -1) {
                seen[it.vid] = 1;
                hits.push(await toItem(it, "", got.host));
              }
            }
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
          }
          if (hits.length >= 30) break;
        }
        return { items: hits.slice(0, 30), next: null };
      },
    },
    media: {
      async getDetail(params, ctx) {
        const sid = String(params.id || "").trim();
        if (!/^\d+\/\d+$/.test(sid)) throw new hg.PluginError("INVALID_ARGUMENT", "992KP影片 ID 无效");
        const d = await fetchDetail(sid, ctx);
        const publishedAt = parseDateMs(d.date);
        return {
          id: sid,
          title: (d.title || sid).slice(0, 200),
          type: "movie",
          cover: coverRef(d.cover, d.host),
          backdrop: coverRef(d.cover, d.host),
          description: d.date ? "更新：" + d.date : undefined,
          publishedAt,
          updatedAt: publishedAt,
          year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
          episodeCount: 1,
          playlists: [{
            id: "main",
            label: "正片",
            kind: "main",
            episodes: [{
              id: "main",
              index: 1,
              label: "正片",
              title: (d.title || sid).slice(0, 200),
              airDate: publishedAt,
              thumbnail: coverRef(d.cover, d.host),
            }],
          }],
        };
      },
      async resolvePlayback(params, ctx) {
        const sid = String(params.mediaId || "").trim();
        if (!/^\d+\/\d+$/.test(sid)) throw new hg.PluginError("INVALID_ARGUMENT", "992KP播放参数无效");
        const d = await fetchDetail(sid, ctx);
        const serverId = String(params.serverId || "line1");
        let url;
        let label = "线路一";
        if (serverId === "line2") {
          url = PLAY_HOSTS[1] + d.playPath;
          label = "线路二";
        } else if (serverId === "sign") {
          label = "签名线路";
          url = "";
          for (const api of SIGN_APIS) {
            try {
              const body = await httpGet(
                api + "?path=" + encodeURIComponent(d.playPath), d.host + "/", ctx, 8000);
              const data = JSON.parse(body);
              if (data && data.url) { url = data.url; break; }
            } catch (e) {
              if (e && e.code === "CANCELLED") throw e;
            }
          }
          if (!url) url = PLAY_HOSTS[2] + d.playPath;
        } else {
          url = PLAY_HOSTS[0] + d.playPath;
        }
        return {
          streams: [{
            url,
            kind: "media",
            format: "hls",
            label,
            serverId: serverId === "line2" || serverId === "sign" ? serverId : "line1",
            headers: { "User-Agent": UA, Referer: d.host + "/" },
          }],
          servers: [
            { id: "line1", label: "线路一" },
            { id: "line2", label: "线路二" },
            { id: "sign", label: "签名线路" },
          ],
        };
      },
      async matchUrl(params) {
        const url = String(params.url || "");
        const m = /\/Html-enc\/(\d+)\/(\d+)\.html/i.exec(url);
        return m ? { mediaId: m[1] + "/" + m[2], episodeId: "main" } : null;
      },
    },
    endpoints: {
      async list(params, ctx) {
        const st = await loadState();
        let hosts = st.hosts.slice();
        if (params && params.refresh) {
          try {
            const fresh = await discoverHosts(ctx);
            if (fresh.length) {
              hosts = fresh.concat(hosts.filter((x) => fresh.indexOf(x) < 0));
              st.hosts = hosts;
              await saveState();
            }
          } catch (e) { if (e && e.code === "CANCELLED") throw e; }
        }
        return hosts.map((url) => ({
          id: url.replace("https://", ""),
          label: url.replace("https://", ""),
          url,
        }));
      },
    },
  };
}
