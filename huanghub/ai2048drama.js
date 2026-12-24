// 2048AI短剧 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 ai2048drama.js（单文件直导入）；
// mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果 2048AI短剧 v1.0.0 转写：接口 mdaiapi.2346dv1m.work/api/v1
// （前端 baseURL 写死，无游客 token）：/short-dramas 短剧列表/详情分集、
// /videos 分类列表/详情、/videos/search 搜索。
// AI短剧热播/最新 + 14 视频分类共 16 分类；排除探花/偷拍/乱伦/少女/
// 流出/重口/黑料吃瓜等 9 个敏感分类，被排除条目按 categoryId+标题/标签
// 词在列表和搜索阶段过滤，详情拒绝兜底。
// 封面：视频封面走明文代理 /image/proxy 小图直链（ImageRef 带头、
// 宿主自己拉图）；短剧 hr-ai/ 封面为 XOR 加密图（前 100 字节、
// key="2020-zq3-888"），ImageRef transform {type:"plugin"} 由宿主取图
// 后回调 transformResource 纯计算解密（按路径判加密、明文原样放行，
// 不预抓、不回 data URI）。
// 播放：videoUrl 经接口 /m3u8/proxy?path= 转发（直链清单密钥是假地址），
// resolvePlayback 现取详情拼代理地址，servers/expiresAt 短时效声明。
// 自动换线：接口全挂时抓 7 个同站域名首页 index JS 解析新 baseURL
// 接口域名，活接口/站点 hg.storage 落盘排前；总预算收在 deadline 内，
// 首页只顺序拉热播+每日更新两栏，不并发扇出全部 16 分类。
// publishedAt 取 publishedAt，详情简介带更新日期。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const DEFAULT_API = "https://mdaiapi.2346dv1m.work/api/v1";
const DEFAULT_SITE = "https://mdcmai4.xyz";
const SITE_HOSTS = [
  "https://mdcmai4.xyz",
  "https://2048ai.vip",
  "https://2048ai.xyz",
  "https://2048ai1.com",
  "https://h5.w0f50nmh.work",
  "https://2048ai3.com",
  "https://2048ai4.com",
];
const IMG_HOST = "https://madou.ymkizv84.work";
const XOR_KEY = "2020-zq3-888";
const XOR_LEN = 100;
const EXCLUDED_CATS = { 4: 1, 20: 1, 23: 1, 13: 1, 18: 1, 22: 1, 8: 1, 14: 1, 19: 1 };
const CATEGORIES = [
  ["drama-heat", "AI短剧热播", 0],
  ["drama-latest", "AI短剧最新", 0],
  ["c27", "每日更新", 27],
  ["c1", "国产自拍", 1],
  ["c6", "麻豆原创AI", 6],
  ["c10", "麻豆x性吧原创", 10],
  ["c9", "麻豆传媒", 9],
  ["c2", "AV-中文字幕", 2],
  ["c7", "91大神", 7],
  ["c25", "网黄原创", 25],
  ["c16", "网红主播", 16],
  ["c15", "直播大秀", 15],
  ["c21", "反差母狗", 21],
  ["c17", "媚黑母狗", 17],
  ["c24", "熟女偷情", 24],
  ["c28", "世界杯专栏", 28],
].map(([id, label, num]) => ({ id, label, num }));
const TITLE_BLOCK = /偷拍|探花|学生|校园|校花|萝莉|少女|嫩妹|幼女|未成年|初中|高中|高三|高考|小学|青少年|乱伦|迷奸|强奸|下药|泄密|泄露|换脸|流出|破解|私拍|厕拍|处女|破处|母子|父女|兄妹|姐弟|师生|公公|儿媳|岳母|人兽|猎奇|重口/;

export const meta = {
  id: "ai2048drama",
  name: "2048AI短剧",
  version: "1.0.0",
  protocol: 1,
  description: "2048AI短剧 · AI短剧热播/最新+14分类 · 搜索 · 接口自动换线 · 视频封面明文代理、短剧封面宿主解密 · m3u8代理多集 · 详情更新日期",
  kind: "source",
  mature: true,
  linkDomains: [
    "mdcmai4.xyz", "2048ai.vip", "2048ai.xyz", "2048ai1.com",
    "2048ai3.com", "2048ai4.com", "2048ai5.com", "2048dj01.com",
  ],
  defaultHeaders: { "User-Agent": UA, Referer: DEFAULT_SITE + "/" },
  timeouts: { read: 25, playback: 30, transform: 10 },
};

export default function (hg) {
  // ---------- 状态落盘 ----------
  let state = null;
  let statePromise = null;
  async function loadState() {
    if (state) return state;
    if (!statePromise) {
      statePromise = (async () => {
        let s = {};
        try {
          const saved = await hg.storage.get("state");
          if (saved && typeof saved === "object") s = saved;
        } catch (e) { /* 存储不可用时用内置线路 */ }
        state = {
          api: typeof s.api === "string" && /^https:\/\/[a-z0-9.-]+\/api\/v1$/.test(s.api)
            ? s.api : DEFAULT_API,
          site: typeof s.site === "string" && /^https:\/\/[a-z0-9.-]+$/.test(s.site)
            ? s.site : DEFAULT_SITE,
          cards: s.cards && typeof s.cards === "object" ? s.cards : {},
        };
        return state;
      })();
    }
    return statePromise;
  }
  async function saveState() {
    try { await hg.storage.set("state", state); } catch (e) { /* 忽略 */ }
  }

  // ---------- 文本工具 ----------
  function clean(s) {
    let out = String(s == null ? "" : s).replace(/<[^>]+>/g, " ");
    for (let i = 0; i < 2; i++) {
      out = out
        .replace(/&#x([0-9a-fA-F]+);/g, (m, h) => {
          const cp = parseInt(h, 16);
          return cp > 0 && cp < 0x110000 ? String.fromCodePoint(cp) : m;
        })
        .replace(/&#(\d+);/g, (m, d) => {
          const cp = Number(d);
          return cp > 0 && cp < 0x110000 ? String.fromCodePoint(cp) : m;
        })
        .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ");
    }
    return out.replace(/\s+/g, " ").trim();
  }
  function dateText(v) {
    const m = /(\d{4}-\d{2}-\d{2})/.exec(String(v == null ? "" : v));
    return m ? m[1] : "";
  }
  function parseDate(v) {
    const d = dateText(v);
    if (!d) return undefined;
    const t = Date.parse(d + "T00:00:00+08:00");
    return isFinite(t) && t > 0 ? t : undefined;
  }
  function isBlocked(title, tags, categoryId, categoryName) {
    if (categoryId != null && EXCLUDED_CATS[Number(categoryId)]) return true;
    const text = [title || "", categoryName || "",
      Array.isArray(tags) ? tags.join("#") : (tags || "")].join(" ");
    return TITLE_BLOCK.test(clean(text));
  }

  // ---------- 接口请求与自动换线 ----------
  async function fetchText(url, ctx, timeoutMs, site) {
    const res = await hg.http.fetch({
      url,
      method: "GET",
      headers: {
        "User-Agent": UA, Accept: "*/*",
        Referer: (site || DEFAULT_SITE) + "/", Origin: site || DEFAULT_SITE,
      },
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(9000, timeoutMs || 6000)),
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
    const data = res && res.data != null ? res.data
      : res && res.body != null ? res.body : "";
    return {
      ok: res && (typeof res.ok === "boolean" ? res.ok : res.status >= 200 && res.status < 300),
      status: res && res.status,
      text: String(data),
    };
  }
  async function apiOnce(apiBase, path, ctx, timeoutMs, site) {
    const res = await fetchText(apiBase + path, ctx, timeoutMs, site);
    if (!res.ok || !res.text) throw new Error("http " + res.status);
    const json = JSON.parse(res.text);
    if (!json || json.code !== 200 || json.data == null) {
      throw new Error((json && json.message) || ("code " + (json && json.code)));
    }
    return json.data;
  }
  // 接口全挂时抓同站域名首页 + index JS，解析新 baseURL 接口域名
  async function discoverApi(ctx, deadline) {
    const st = await loadState();
    const sites = [st.site].concat(SITE_HOSTS.filter((h) => h !== st.site));
    for (const site of sites) {
      if (Date.now() > deadline - 2000) break;
      try {
        const home = await fetchText(site + "/", ctx,
          Math.min(3500, deadline - Date.now()), site);
        if (!home.text) continue;
        let m = /baseURL\s*:\s*"(https:\/\/[^"]+\/api\/v1)"/.exec(home.text);
        if (!m) {
          const entry = /\/assets\/index-[A-Za-z0-9_-]+\.js/.exec(home.text);
          if (!entry || Date.now() > deadline - 1500) continue;
          const js = await fetchText(site + entry[0], ctx,
            Math.min(4500, deadline - Date.now()), site);
          m = /baseURL\s*:\s*"(https:\/\/[^"]+\/api\/v1)"/.exec(js.text) ||
              /"(https:\/\/[a-z0-9.-]+\/api\/v1)"/.exec(js.text);
        }
        if (m && /^https:\/\/[a-z0-9.-]+\/api\/v1$/.test(m[1])) {
          return { api: m[1], site };
        }
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }
    return null;
  }
  async function apiGet(path, ctx, budgetMs) {
    const st = await loadState();
    const startedAt = Date.now();
    const budget = budgetMs || 22000;
    const deadline = ctx && typeof ctx.deadline === "number"
      ? Math.min(ctx.deadline, startedAt + budget) : startedAt + budget;
    let lastErr = null;
    try {
      return await apiOnce(st.api, path, ctx,
        Math.min(6000, Math.max(2000, deadline - Date.now() - 500)), st.site);
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
      lastErr = e;
    }
    if (Date.now() < deadline - 4000) {
      const found = await discoverApi(ctx, deadline - 2500);
      if (found && (found.api !== st.api || found.site !== st.site)) {
        try {
          // 先换 Referer/Origin 到发现的活站点，否则接口按来源域名 403
          const data = await apiOnce(found.api, path, ctx,
            Math.max(2000, deadline - Date.now() - 300), found.site);
          st.api = found.api;
          st.site = found.site;
          await saveState();
          return data;
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          lastErr = e;
        }
      }
    }
    throw lastErr && lastErr.code ? lastErr
      : new hg.PluginError("NETWORK", "2048AI短剧接口打不开，请稍后重试");
  }

  // ---------- 封面 ----------
  function coverPathOf(raw) {
    let s = String(raw || "").trim().split("@")[0];
    if (!s) return "";
    const m = /^https?:\/\/(?:madou|madou-test)\.ymkizv84\.work\/(.+)$/i.exec(s) ||
              /^https?:\/\/[a-z0-9]+\.cloudfront\.net\/(.+)$/i.exec(s);
    if (m) return m[1].split("?")[0];
    if (/^https?:\/\//i.test(s)) return "";
    return s.replace(/^\//, "").split("?")[0];
  }
  async function coverRef(raw) {
    const st = await loadState();
    const path = coverPathOf(raw);
    const headers = { "User-Agent": UA, Referer: st.site + "/" };
    if (!path) {
      const url = /^https?:\/\//i.test(String(raw || "")) ? String(raw).split("@")[0] : "";
      return url ? { url, headers } : undefined;
    }
    if (path.indexOf("hr-ai/") === 0) {
      // 短剧加密封面：原图直链 + plugin transform，宿主取图后回调解密
      return {
        url: IMG_HOST + "/" + path,
        headers,
        transform: { type: "plugin", name: "ai2048-cover", state: { v: 1 } },
      };
    }
    // 视频封面明文代理小图直链，宿主自己拉图，不声明 transform
    return {
      url: st.api + "/image/proxy?path=" + encodeURIComponent(path) + "&size=small",
      headers,
    };
  }
  function playUrlOf(raw, api) {
    const s = String(raw || "").trim();
    if (!s) return "";
    if (s.indexOf("/api/v1/m3u8/proxy") === 0) {
      return api.replace(/\/api\/v1$/, "") + s;
    }
    const m = /^https?:\/\/(?:madou|madou-test)\.ymkizv84\.work\/(.+\.m3u8(?:\?.*)?)$/i.exec(s);
    if (m) return api + "/m3u8/proxy?path=" + encodeURIComponent(m[1].split("?")[0]);
    if (/^https?:\/\//i.test(s)) return s;
    return api + "/m3u8/proxy?path=" + encodeURIComponent(s.replace(/^\//, "").split("?")[0]);
  }

  // ---------- 列表 ----------
  async function saveCards(items) {
    const st = await loadState();
    let changed = false;
    for (const it of items) {
      st.cards[it.id] = { title: it.title, date: it.date || "", eps: it.eps || 1 };
      changed = true;
    }
    if (!changed) return;
    const keys = Object.keys(st.cards);
    while (keys.length > 150) delete st.cards[keys.shift()];
    await saveState();
  }
  async function toItem(it, kind, categoryLabel) {
    const sid = (kind === "d" ? "d" : "v") + String(it.id);
    const title = (clean(it.title) || sid).slice(0, 200);
    const date = dateText(it.publishedAt || it.updatedAt);
    const publishedAt = parseDate(date);
    const cover = await coverRef(it.coverUrl);
    const eps = kind === "d" ? (Number(it.episodeCount) || 1) : 1;
    const item = {
      id: sid,
      title,
      type: kind === "d" ? "series" : "movie",
      cover,
      backdrop: cover,
      episodeCount: eps,
      entryEpisodeId: "ep-1",
      publishedAt,
      updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      date,
      eps,
    };
    const tag = categoryLabel || clean(it.categoryName || "");
    if (tag) item.tags = [tag];
    return item;
  }
  function stripInternal(items) {
    return items.map((it) => {
      const out = Object.assign({}, it);
      delete out.date;
      delete out.eps;
      return out;
    });
  }
  async function catalogList(catId, page, ctx) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    if (!cat) {
      throw new hg.PluginError("INVALID_ARGUMENT", "2048AI短剧没有分类 " + catId);
    }
    let data;
    let kind = "v";
    if (cat.id === "drama-heat" || cat.id === "drama-latest") {
      kind = "d";
      const sort = cat.id === "drama-latest" ? "latest" : "heat";
      data = await apiGet(
        "/short-dramas?productId=1&sortBy=" + sort + "&page=" + page + "&size=24", ctx);
    } else {
      data = await apiGet(
        "/videos?page=" + page + "&size=24&categoryId=" + cat.num + "&sortBy=latest", ctx);
    }
    const raw = (data.items || []).filter((it) =>
      it && it.id && !isBlocked(it.title, it.tags, it.categoryId, it.categoryName));
    const items = [];
    for (const it of raw) items.push(await toItem(it, kind, cat.label));
    await saveCards(items);
    const hasMore = data.totalPages ? page < data.totalPages : raw.length >= 12;
    return { items: stripInternal(items), next: hasMore ? String(page + 1) : null };
  }
  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }

  // ---------- 详情与播放 ----------
  async function fetchDetail(sid, ctx) {
    const m = /^([dv])(\d+)$/.exec(sid);
    if (!m) throw new hg.PluginError("INVALID_ARGUMENT", "2048AI短剧影片 ID 无效");
    const st = await loadState();
    const saved = st.cards[sid] || {};
    if (saved.title && TITLE_BLOCK.test(saved.title)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    if (m[1] === "d") {
      const data = await apiGet("/short-dramas/" + m[2] + "?productId=1", ctx, 24000);
      if (isBlocked(data.title, data.tags, null, "")) {
        throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
      }
      const episodes = (data.episodes || []).slice()
        .sort((a, b) => (Number(a.episodeNo) || 0) - (Number(b.episodeNo) || 0))
        .filter((ep) => ep && ep.videoUrl);
      if (!episodes.length) {
        throw new hg.PluginError("CONTENT_LOCKED", "2048AI短剧暂无可播集数，请刷新重试");
      }
      return { kind: "d", data, episodes, saved };
    }
    const data = await apiGet("/videos/" + m[2], ctx, 24000);
    if (isBlocked(data.title, data.tags, data.categoryId, data.categoryName)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    if (!data.videoUrl) {
      throw new hg.PluginError("CONTENT_LOCKED", "2048AI短剧暂无播放地址，请刷新重试");
    }
    return { kind: "v", data, episodes: [{ episodeNo: 1, videoUrl: data.videoUrl }], saved };
  }
  async function mediaDetail(sid, ctx) {
    const { kind, data, episodes, saved } = await fetchDetail(sid, ctx);
    const title = (clean(data.title) || saved.title || sid).slice(0, 200);
    const date = dateText(data.publishedAt || data.updatedAt) || saved.date || "";
    const publishedAt = parseDate(date);
    const cover = await coverRef(data.coverUrl);
    const catName = kind === "d" ? "AI短剧" : clean(data.categoryName || "");
    const parts = [];
    if (date) parts.push("更新：" + date);
    parts.push("分类：" + (catName || "视频") +
      (kind === "d" ? " · 全" + episodes.length + "集" : "") +
      (data.rating ? " · 评分 " + data.rating : ""));
    const intro = clean(data.description);
    if (intro && intro !== title) parts.push(intro);
    return {
      id: sid,
      title,
      type: kind === "d" ? "series" : "movie",
      cover,
      backdrop: cover,
      description: parts.join("\n").slice(0, 5000),
      episodeCount: episodes.length,
      publishedAt,
      updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      tags: catName ? [catName] : undefined,
      playlists: [
        {
          id: "main",
          label: "正片",
          kind: "main",
          episodes: episodes.map((ep, i) => {
            const no = Number(ep.episodeNo) || (i + 1);
            return {
              id: "ep-" + no,
              index: i + 1,
              label: episodes.length > 1 ? "第" + no + "集" : "正片",
              title,
              airDate: publishedAt,
              thumbnail: cover,
            };
          }),
        },
      ],
    };
  }
  async function resolvePlayback(params, ctx) {
    const sid = String((params && params.mediaId) || "").trim();
    if (!/^[dv]\d+$/.test(sid)) {
      throw new hg.PluginError("INVALID_ARGUMENT", "2048AI短剧影片 ID 无效");
    }
    const epM = /^ep-(\d+)$/.exec(String((params && params.episodeId) || ""));
    const wantNo = epM ? parseInt(epM[1], 10) : 1;
    // 播放现取详情拼代理地址，不复用旧地址
    const { episodes } = await fetchDetail(sid, ctx);
    const st = await loadState();
    const ep = episodes.filter((e) => (Number(e.episodeNo) || 0) === wantNo)[0] ||
      episodes[Math.min(Math.max(wantNo - 1, 0), episodes.length - 1)];
    const url = playUrlOf(ep && ep.videoUrl, st.api);
    if (!/^https?:\/\//i.test(url)) {
      throw new hg.PluginError("CONTENT_LOCKED", "2048AI短剧播放地址取不到，请刷新重试");
    }
    let expiresAt = Date.now() + 30 * 60 * 1000;
    const expM = /[?&](?:auth_key|expires|expire|exp)=(\d{10})/.exec(url);
    if (expM) {
      const t = parseInt(expM[1], 10) * 1000;
      if (t > Date.now() && t < Date.now() + 7 * 24 * 3600 * 1000) expiresAt = t;
    }
    return {
      streams: [
        {
          url,
          kind: "media",
          format: /\.m3u8(?:$|[?#&])/i.test(url) || url.indexOf("/m3u8/proxy") >= 0
            ? "hls" : "progressive",
          label: "正片",
          serverId: "main",
          headers: { "User-Agent": UA, Referer: st.site + "/", Origin: st.site },
        },
      ],
      servers: [{ id: "main", label: "线路1" }],
      expiresAt,
    };
  }

  // ---------- 封面 transform（宿主取图后回调，纯计算不联网） ----------
  // 格式：前 100 字节 XOR key="2020-zq3-888"；明文图原样放行。
  async function transformResource(params) {
    const data = params && params.data;
    if (!data || typeof data.length !== "number" || data.length <= 100) {
      return { data, contentType: (params && params.contentType) || "image/jpeg" };
    }
    const bytes = Array.prototype.slice.call(data);
    const mimeOf = (b) => {
      if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
      if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
      if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "image/gif";
      if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46) return "image/webp";
      return "";
    };
    const plainMime = mimeOf(bytes);
    if (plainMime) return { data, contentType: plainMime };
    const n = Math.min(XOR_LEN, bytes.length);
    for (let i = 0; i < n; i++) bytes[i] ^= XOR_KEY.charCodeAt(i % XOR_KEY.length);
    const mime = mimeOf(bytes);
    if (!mime) {
      return { data, contentType: (params && params.contentType) || "image/jpeg" };
    }
    return { data: new Uint8Array(bytes), contentType: mime };
  }

  // ---------- 能力 ----------
  return {
    home: {
      async getSections(params, ctx) {
        // 只顺序拉热播+每日更新两栏，不并发扇出全部 16 分类防超时
        const heat = await catalogList("drama-heat", 1, ctx);
        const sections = [
          {
            id: "drama-heat",
            title: "AI短剧热播",
            layout: "row",
            imageAspect: "landscape",
            items: heat.items.slice(0, 20),
            more: true,
          },
        ];
        try {
          const daily = await catalogList("c27", 1, ctx);
          if (daily.items.length) {
            sections.push({
              id: "c27",
              title: "每日更新",
              layout: "row",
              imageAspect: "landscape",
              items: daily.items.slice(0, 20),
              more: true,
            });
          }
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
        }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        return catalogList(
          String(params.sectionId || "drama-heat"), pageOf(params.cursor), ctx);
      },
    },

    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        return catalogList(
          String(params.categoryId || "drama-heat"), pageOf(params.cursor), ctx);
      },
    },

    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw || TITLE_BLOCK.test(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        const data = await apiGet(
          "/videos/search?page=" + page + "&size=24&q=" + encodeURIComponent(kw), ctx);
        const raw = (data.items || []).filter((it) =>
          it && it.id && !isBlocked(it.title, it.tags, it.categoryId, it.categoryName));
        const items = [];
        for (const it of raw) items.push(await toItem(it, "v", ""));
        await saveCards(items);
        const hasMore = data.totalPages ? page < data.totalPages : raw.length >= 12;
        return { items: stripInternal(items), next: hasMore ? String(page + 1) : null };
      },
    },

    media: {
      async getDetail(params, ctx) {
        const sid = String((params && params.id) || "").trim();
        if (!/^[dv]\d+$/.test(sid)) {
          throw new hg.PluginError("INVALID_ARGUMENT", "2048AI短剧影片 ID 无效");
        }
        return mediaDetail(sid, ctx);
      },
      resolvePlayback,
      async matchUrl(params) {
        const url = String((params && params.url) || "");
        const dm = /short-?dramas?\/(\d+)/i.exec(url);
        if (dm) return { mediaId: "d" + dm[1], episodeId: "ep-1" };
        const vm = /videos?\/(\d+)/i.exec(url);
        return vm ? { mediaId: "v" + vm[1], episodeId: "ep-1" } : null;
      },
    },

    endpoints: {
      async list(params, ctx) {
        const st = await loadState();
        let sites = [st.site].concat(SITE_HOSTS.filter((h) => h !== st.site));
        if (params && params.refresh) {
          try {
            const found = await discoverApi(ctx, Date.now() + 9000);
            if (found) {
              st.api = found.api;
              st.site = found.site;
              await saveState();
              sites = [st.site].concat(SITE_HOSTS.filter((h) => h !== st.site));
            }
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
            // 刷新失败保留已知线路，不让初始化失败
          }
        }
        return sites.map((url) => ({
          id: url.replace("https://", ""),
          label: url.replace("https://", ""),
          url,
        }));
      },
    },

    transformResource,
  };
}
