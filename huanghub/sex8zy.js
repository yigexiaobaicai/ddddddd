// 杏吧资源 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 sex8zy.js（单文件直导入）；
// 或与 manifest.json 放同一专用目录，用「选择列表所在目录」授权后点 manifest.json。
// 本插件 mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果杏吧资源 v1.0.0 转写：MacCMS 采集接口
// /api.php/provide/vod/，xingbazy.com + sex8zy/sex8zy1–9 共 11 个
// 镜像自动切换（2026-12-23 实测抽查镜像均 200 同数据），成功镜像
// 与失败冷却 hg.storage 落盘记住，单次请求与总预算按 ctx.deadline
// 收紧，不串行拖爆。分类最新+30：接口 class 动态拉取过滤、失败
// 用内置快照，排除自拍偷拍(60)/强奸乱伦(65)/教师学生(74)/
// 酒店探花(81)/人兽乱交(86)/家庭乱伦(93)/学生空姐(95)，被排除
// 条目按 type_id + 敏感标题词在列表/搜索阶段过滤，详情拒绝兜底。
// 封面 vod_pic 为明文 JPEG 直链（实测 HGhub 默认 UA 亦 200），
// ImageRef 带浏览器 UA/Referer、不声明 transform。详情多播放源
// 用 servers 表达（默认 m3u8 源），resolvePlayback 按 serverId
// 切换现取详情；地址无已知过期时间，不编造 expiresAt。
// 列表/详情带 publishedAt（vod_time 更新日期）。

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36";
const TITLE_BLOCK =
  /偷拍|偷窥|学生|校园|萝莉|乱伦|迷奸|强奸|下药|未成年|未满十八|未满18|18岁以下|幼女|儿童|痴汉|性骚扰|童颜|探花|隐摄|少女|初中|高中生|小学生|人兽|兽交|underage|loli|schoolgirl/i;
const CAT_NAME_BLOCK = /偷拍|学生|校园|萝莉|乱伦|强奸|探花|人兽|未成年|幼女/;

const MIRRORS = [
  "https://xingbazy.com",
  "https://www.sex8zy.com",
  "https://www.sex8zy1.com",
  "https://www.sex8zy2.com",
  "https://www.sex8zy3.com",
  "https://www.sex8zy4.com",
  "https://www.sex8zy5.com",
  "https://www.sex8zy6.com",
  "https://www.sex8zy7.com",
  "https://www.sex8zy8.com",
  "https://www.sex8zy9.com",
];

export const meta = {
  id: "sex8zy",
  name: "杏吧资源",
  version: "1.0.0",
  protocol: 1,
  description: "杏吧资源 · 最新+30 分类 · 搜索 · 11 镜像自动切换 · 多线路播放",
  kind: "source",
  mature: true,
  allowInsecureHttp: true,
  linkDomains: [
    "xingbazy.com", "www.xingbazy.com",
    "sex8zy.com", "www.sex8zy.com",
    "sex8zy1.com", "www.sex8zy1.com",
    "sex8zy2.com", "www.sex8zy2.com",
    "sex8zy3.com", "www.sex8zy3.com",
    "sex8zy4.com", "www.sex8zy4.com",
    "sex8zy5.com", "www.sex8zy5.com",
    "sex8zy6.com", "www.sex8zy6.com",
    "sex8zy7.com", "www.sex8zy7.com",
    "sex8zy8.com", "www.sex8zy8.com",
    "sex8zy9.com", "www.sex8zy9.com",
  ],
  defaultHeaders: { "User-Agent": UA, Referer: "https://xingbazy.com/" },
  timeouts: { read: 25, playback: 30 },
};

const API_PATH = "/api.php/provide/vod/";

// 最新 + 30 个保留分类（接口 class 快照，已排除 7 个敏感分类）
const CATEGORIES = [
  ["latest", "最新"], ["54", "日韩无码"], ["55", "国产主播"],
  ["57", "日韩精品"], ["58", "欧美劲爆"], ["59", "成人动漫"],
  ["61", "伦理影片"], ["62", "中文字幕"], ["63", "人妻系列"],
  ["64", "制服诱惑"], ["66", "AV明星"], ["68", "SM重味"],
  ["70", "巨乳尤物"], ["71", "颜射系列"], ["72", "口交视频"],
  ["73", "自慰系列"], ["75", "群P换妻"], ["76", "AI换脸"],
  ["78", "AV解说"], ["80", "吃瓜黑料"], ["82", "直播裸聊"],
  ["83", "反差母狗"], ["84", "颜值正义"], ["85", "熟女少妇"],
  ["89", "国产传媒"], ["91", "野战车震"], ["92", "SM调教"],
  ["94", "百合女同"], ["96", "撸管必看"], ["97", "偷情少妇"],
  ["114", "成人黄剧"],
].map(([id, label]) => ({ id, label }));
const CATEGORY_MAP = {};
for (const c of CATEGORIES) CATEGORY_MAP[c.id] = c.label;
// 60 自拍偷拍 / 65 强奸乱伦 / 74 教师学生 / 81 酒店探花 /
// 86 人兽乱交 / 93 家庭乱伦 / 95 学生空姐
const EXCLUDED_IDS = { 60: 1, 65: 1, 74: 1, 81: 1, 86: 1, 93: 1, 95: 1 };

export default function (hg) {
  // ---------- 文本工具 ----------

  function clean(s) {
    return String(s == null ? "" : s)
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<br\s*\/?>/gi, " ").replace(/<\/p>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ").trim();
  }

  function parseTime(v) {
    const m = /(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/
      .exec(String(v || ""));
    if (!m) return undefined;
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0),
      +(m[6] || 0)) - 8 * 3600000;
    return t > 0 ? t : undefined;
  }

  function fixUrl(raw, base) {
    let u = clean(raw).replace(/\\\//g, "/");
    if (!u) return "";
    if (u.indexOf("//") === 0) u = "https:" + u;
    else if (u.charAt(0) === "/") u = (base || MIRRORS[0]) + u;
    return /^https?:\/\//i.test(u) ? u : "";
  }

  function coverRef(raw, base) {
    const url = fixUrl(raw, base);
    return url
      ? { url, headers: { "User-Agent": UA, Referer: (base || MIRRORS[0]) + "/" } }
      : undefined;
  }

  function isM3u8(url) {
    return /\.m3u8(?:$|[?#&])/i.test(String(url || ""));
  }

  function isBlockedItem(item) {
    if (!item || typeof item !== "object") return true;
    if (EXCLUDED_IDS[String(item.type_id || "")]) return true;
    if (CAT_NAME_BLOCK.test(clean(item.type_name))) return true;
    if (TITLE_BLOCK.test(clean(item.vod_name))) return true;
    return false;
  }

  // ---------- storage（成功镜像 / 冷却 / 分类 / 详情落盘） ----------

  async function storageGet(key) {
    try { return await hg.storage.get(key); } catch (e) { return null; }
  }
  async function storageSet(key, value, ttlSec) {
    try {
      await hg.storage.set(key, value, ttlSec ? { ttlSec } : undefined);
    } catch (e) { /* 落盘失败不影响本次结果 */ }
  }

  function canonicalMirror(rawUrl) {
    const m = /^https?:\/\/([^/]+)/i.exec(String(rawUrl || ""));
    if (!m) return "";
    const host = m[1].toLowerCase();
    for (const mirror of MIRRORS) {
      const mh = mirror.replace("https://", "");
      if (host === mh || host === mh.replace(/^www\./, "") ||
          "www." + host === mh) return mirror;
    }
    return "";
  }

  // 镜像顺序：宿主当前线路 → 落盘成功镜像 → 其余镜像，冷却中的排最后
  async function orderedMirrors() {
    const cooldowns = (await storageGet("cooldowns")) || {};
    const now = Date.now();
    const priority = [];
    const push = (u) => {
      const c = canonicalMirror(u);
      if (c && priority.indexOf(c) < 0) priority.push(c);
    };
    const current = hg.endpoint && hg.endpoint.current;
    if (current) push(current.url);
    push(await storageGet("mirror"));
    for (const m of MIRRORS) push(m);
    const healthy = priority.filter((m) => !(Number(cooldowns[m]) > now));
    const cooling = priority.filter((m) => Number(cooldowns[m]) > now);
    return healthy.concat(cooling);
  }

  async function markCooldown(mirror, failed) {
    const now = Date.now();
    const map = (await storageGet("cooldowns")) || {};
    const cleaned = {};
    for (const k of Object.keys(map)) {
      if (Number(map[k]) > now) cleaned[k] = Number(map[k]);
    }
    if (failed) cleaned[mirror] = now + 60000;
    else delete cleaned[mirror];
    await storageSet("cooldowns", cleaned, 300);
  }

  // ---------- 接口请求（多镜像回退，总预算收紧） ----------

  function buildQuery(params) {
    const parts = [];
    for (const k of Object.keys(params)) {
      const v = params[k];
      if (v == null || v === "") continue;
      parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(v)));
    }
    return parts.length ? "?" + parts.join("&") : "";
  }

  function parseJsonLoose(body) {
    let text = String(body || "").trim();
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    try {
      return JSON.parse(text);
    } catch (e) {
      // 个别条目含裸控制字符，清理字符串内控制符后重试
      let out = "", inStr = false, esc = false;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i], code = text.charCodeAt(i);
        if (inStr) {
          if (esc) { out += ch; esc = false; continue; }
          if (ch === "\\") { out += ch; esc = true; continue; }
          if (ch === '"') { out += ch; inStr = false; continue; }
          if (code < 0x20) {
            out += code === 0x0a ? "\\n" : code === 0x0d ? "\\r"
              : code === 0x09 ? "\\t" : " ";
            continue;
          }
          out += ch;
        } else {
          if (ch === '"') inStr = true;
          if (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) continue;
          out += ch;
        }
      }
      return JSON.parse(out);
    }
  }

  async function requestApi(params, ctx, budgetMs) {
    const startedAt = Date.now();
    const budget = budgetMs || 22000;
    const deadline =
      ctx && typeof ctx.deadline === "number" ? ctx.deadline : startedAt + budget;
    let lastError = null;
    for (const mirror of await orderedMirrors()) {
      const remain = Math.min(deadline, startedAt + budget) - Date.now();
      if (remain < 2500) break;
      try {
        const res = await hg.http.fetch({
          url: mirror + API_PATH + buildQuery(params),
          method: "GET",
          headers: {
            "User-Agent": UA,
            Accept: "application/json, text/plain, */*",
            Referer: mirror + "/",
          },
          responseType: "text",
          timeoutMs: Math.max(2000, Math.min(7000, remain - 1000)),
          credentials: "omit",
          signal: ctx && ctx.signal,
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = parseJsonLoose(res.data);
        const valid = data && typeof data === "object" &&
          (Number(data.code) === 1 || Array.isArray(data.list) ||
           Array.isArray(data.class));
        if (!valid) throw new Error(clean(data && data.msg) || "接口返回结构无效");
        if (!Array.isArray(data.list)) data.list = [];
        data.page = parseInt(data.page, 10) || 1;
        data.pagecount = parseInt(data.pagecount, 10) || 1;
        data.total = parseInt(data.total, 10) || 0;
        const effective = canonicalMirror(res.url) || mirror;
        await storageSet("mirror", effective);
        await markCooldown(mirror, false);
        if (effective !== mirror) await markCooldown(effective, false);
        return { data, base: effective };
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        lastError = e;
        await markCooldown(mirror, true);
      }
    }
    throw new hg.PluginError(
      "NETWORK",
      "杏吧资源全部镜像不可用，请稍后重试" +
        (lastError && lastError.message ? "（" + lastError.message + "）" : "")
    );
  }

  // ---------- 分类（动态拉取过滤，失败用内置快照） ----------

  let catMemo = null;
  async function liveCategories(ctx) {
    if (catMemo && Date.now() - catMemo.t < 1800000) return catMemo.cats;
    const saved = await storageGet("cats");
    if (saved && Array.isArray(saved.cats) && saved.cats.length &&
        Date.now() - (saved.t || 0) < 1800000) {
      catMemo = { t: saved.t, cats: saved.cats };
      return saved.cats;
    }
    try {
      const { data } = await requestApi({ ac: "list", pg: 1 }, ctx, 15000);
      const leaves = [];
      const seen = {};
      for (const entry of data.class || []) {
        if (!entry || typeof entry !== "object") continue;
        const id = String(entry.type_id || "").trim();
        const label = clean(entry.type_name).slice(0, 48);
        const pid = parseInt(entry.type_pid, 10) || 0;
        if (!/^[1-9]\d{0,5}$/.test(id) || !label || pid <= 0 || seen[id]) continue;
        seen[id] = 1;
        if (EXCLUDED_IDS[id] || CAT_NAME_BLOCK.test(label)) continue;
        leaves.push({ id, label });
      }
      if (leaves.length) {
        const cats = [{ id: "latest", label: "最新" }].concat(leaves);
        catMemo = { t: Date.now(), cats };
        await storageSet("cats", { t: catMemo.t, cats }, 1800);
        return cats;
      }
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
    }
    return CATEGORIES;
  }

  // ---------- 数据映射 ----------

  function toItem(item, base, fallbackLabel) {
    const cid = String(item.vod_id || "").trim();
    if (!/^[1-9]\d{0,17}$/.test(cid) || !clean(item.vod_name)) return null;
    const publishedAt = parseTime(item.vod_time) || parseTime(item.vod_pubdate);
    const catName = clean(item.type_name) ||
      CATEGORY_MAP[String(item.type_id || "")] || fallbackLabel || "";
    const tags = [];
    for (const raw of [item.vod_tag, item.vod_class, catName]) {
      for (const piece of String(raw || "").split(/[,，、/|]+/)) {
        const t = clean(piece).slice(0, 32);
        if (t && !CAT_NAME_BLOCK.test(t) && tags.indexOf(t) < 0 && tags.length < 10) {
          tags.push(t);
        }
      }
    }
    const cover = coverRef(item.vod_pic || item.vod_pic_thumb, base);
    const score = parseFloat(item.vod_score);
    const hits = parseInt(item.vod_hits, 10) || 0;
    return {
      id: cid,
      title: clean(item.vod_name).slice(0, 200),
      type: "movie",
      cover,
      backdrop: cover,
      description: clean(item.vod_content || item.vod_blurb).slice(0, 2000) || undefined,
      tags: tags.length ? tags : undefined,
      score: isFinite(score) && score > 0 && score <= 10 ? score : undefined,
      badge: clean(item.vod_remarks).slice(0, 8) || undefined,
      stats: hits > 0 ? { plays: hits } : undefined,
      episodeCount: 1,
      entryEpisodeId: "ep-0",
      publishedAt,
      updatedAt: publishedAt,
      year: parseInt(item.vod_year, 10) || undefined,
    };
  }

  function mapList(list, base, fallbackLabel) {
    const items = [];
    const seen = {};
    for (const raw of list || []) {
      if (isBlockedItem(raw)) continue;
      const it = toItem(raw, base, fallbackLabel);
      if (it && !seen[it.id]) {
        seen[it.id] = 1;
        items.push(it);
      }
    }
    return items;
  }

  const pageOf = (c) => {
    const p = parseInt(c, 10);
    return isFinite(p) && p > 0 ? p : 1;
  };

  const listCache = new Map();
  async function listPage(params, page, fallbackLabel, ctx) {
    const ck = JSON.stringify(params);
    const hit = listCache.get(ck);
    if (hit && Date.now() - hit.t < 180000) return hit.v;
    const { data, base } = await requestApi(params, ctx);
    const v = {
      items: mapList(data.list, base, fallbackLabel),
      next: data.page < data.pagecount ? String(page + 1) : null,
      total: data.total || undefined,
    };
    listCache.set(ck, { t: Date.now(), v });
    if (listCache.size > 100) listCache.delete(listCache.keys().next().value);
    return v;
  }

  async function catalogList(catId, page, ctx) {
    if (catId === "latest") {
      return listPage({ ac: "list", pg: page }, page, "最新", ctx);
    }
    if (EXCLUDED_IDS[catId]) {
      throw new hg.PluginError("INVALID_ARGUMENT", "杏吧资源没有分类 " + catId);
    }
    let label = CATEGORY_MAP[catId];
    if (!label) {
      // 内置快照外的新分类：动态分类表确认存在且不敏感才放行
      const cats = await liveCategories(ctx);
      const hit = cats.filter((c) => c.id === catId)[0];
      if (!hit) {
        throw new hg.PluginError("INVALID_ARGUMENT", "杏吧资源没有分类 " + catId);
      }
      label = hit.label;
    }
    return listPage({ ac: "list", pg: page, t: catId }, page, label, ctx);
  }

  // ---------- 详情与播放 ----------

  function parsePlaySources(item, base) {
    const fromArr = String(item.vod_play_from || "").split("$$$");
    const urlArr = String(item.vod_play_url || "").split("$$$");
    const sources = [];
    urlArr.forEach((rawSource, i) => {
      if (!String(rawSource).trim()) return;
      const name = clean(fromArr[i]) || "线路" + (i + 1);
      const episodes = [];
      let m3u8Count = 0;
      for (const seg of String(rawSource).split("#")) {
        const s = seg.trim();
        if (!s) continue;
        const dollar = s.lastIndexOf("$");
        let title = "";
        let url = "";
        if (dollar >= 0 && /^(https?:|\/\/|\/)/i.test(s.slice(dollar + 1).trim())) {
          title = clean(s.slice(0, dollar));
          url = fixUrl(s.slice(dollar + 1), base);
        } else {
          url = fixUrl(s, base);
        }
        if (!url) continue;
        if (isM3u8(url)) m3u8Count++;
        episodes.push({ title: title || "正片", url });
      }
      if (episodes.length) {
        episodes.forEach((ep, j) => {
          if (ep.title === "正片" && episodes.length > 1) {
            ep.title = "第" + (j + 1) + "集";
          }
        });
        sources.push({ name, episodes, m3u8Count });
      }
    });
    sources.sort((a, b) =>
      b.m3u8Count - a.m3u8Count || b.episodes.length - a.episodes.length);
    return sources;
  }

  const detailCache = new Map();
  async function fetchDetail(cid, ctx, fresh) {
    const hit = detailCache.get(cid);
    if (!fresh && hit && Date.now() - hit.t < 300000) return hit.v;
    if (!fresh) {
      const saved = await storageGet("detail:" + cid);
      if (saved && saved.item && saved.base) {
        const sources = parsePlaySources(saved.item, saved.base);
        if (sources.length) {
          const out = { item: saved.item, base: saved.base, sources };
          detailCache.set(cid, { t: Date.now(), v: out });
          return out;
        }
      }
    }
    const { data, base } = await requestApi({ ac: "detail", ids: cid }, ctx);
    const item = (data.list || []).filter(
      (v) => v && String(v.vod_id) === cid)[0] || (data.list || [])[0];
    if (!item) {
      throw new hg.PluginError("NOT_FOUND", "杏吧资源未找到视频 " + cid);
    }
    if (isBlockedItem(item)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一个");
    }
    const sources = parsePlaySources(item, base);
    if (!sources.length) {
      throw new hg.PluginError("CONTENT_LOCKED", "杏吧资源该视频暂无播放源");
    }
    // 只落盘详情必需字段，模块重载后播放免再请求
    const slim = {};
    for (const k of ["vod_id", "vod_name", "type_id", "type_name", "vod_pic",
      "vod_content", "vod_blurb", "vod_remarks", "vod_tag", "vod_class",
      "vod_score", "vod_hits", "vod_time", "vod_pubdate", "vod_year",
      "vod_actor", "vod_director", "vod_area", "vod_play_from", "vod_play_url"]) {
      if (item[k] != null) slim[k] = item[k];
    }
    await storageSet("detail:" + cid, { item: slim, base }, 3600);
    const out = { item, base, sources };
    detailCache.set(cid, { t: Date.now(), v: out });
    if (detailCache.size > 100) detailCache.delete(detailCache.keys().next().value);
    return out;
  }

  async function mediaDetail(cid, ctx) {
    const { item, base, sources } = await fetchDetail(cid, ctx, false);
    const item0 = toItem(item, base, "");
    const title = item0 ? item0.title : cid;
    const publishedAt = parseTime(item.vod_time) || parseTime(item.vod_pubdate);
    const dateText = publishedAt
      ? new Date(publishedAt + 8 * 3600 * 1000).toISOString().slice(0, 10) : "";
    const descParts = [];
    if (dateText) descParts.push("更新：" + dateText);
    if (clean(item.vod_actor)) descParts.push("演员：" + clean(item.vod_actor));
    const body = clean(item.vod_content || item.vod_blurb);
    if (body) descParts.push(body);
    const people = [];
    if (clean(item.vod_actor)) {
      clean(item.vod_actor).split(/[,，、\/]/).filter(Boolean).slice(0, 10)
        .forEach((n) => people.push({ name: n.trim(), role: "演员" }));
    }
    if (clean(item.vod_director)) {
      people.push({ name: clean(item.vod_director), role: "导演" });
    }
    const episodes = sources[0].episodes;
    return {
      id: cid,
      title,
      type: episodes.length > 1 ? "series" : "movie",
      cover: item0 && item0.cover,
      backdrop: item0 && item0.backdrop,
      description: descParts.join("\n").slice(0, 5000) || undefined,
      tags: item0 && item0.tags,
      score: item0 && item0.score,
      stats: item0 && item0.stats,
      people: people.length ? people : undefined,
      episodeCount: episodes.length,
      publishedAt,
      updatedAt: publishedAt,
      year: parseInt(item.vod_year, 10) || undefined,
      playlists: [{
        id: "main",
        label: sources[0].name,
        kind: "main",
        episodes: episodes.map((ep, i) => ({
          id: "ep-" + i,
          index: i + 1,
          label: ep.title,
          title,
          airDate: publishedAt,
          thumbnail: item0 && item0.cover,
        })),
      }],
    };
  }

  async function resolvePlayback(params, ctx) {
    const cid = String((params && params.mediaId) || "").trim();
    if (!/^[1-9]\d{0,17}$/.test(cid)) {
      throw new hg.PluginError("INVALID_ARGUMENT", "杏吧资源影片 ID 无效");
    }
    const { base, sources } = await fetchDetail(
      cid, ctx, params && params.reason === "refresh");
    let srcIndex = 0;
    if (params && params.serverId) {
      const sm = /^src-(\d+)$/.exec(String(params.serverId));
      if (sm && sources[parseInt(sm[1], 10)]) srcIndex = parseInt(sm[1], 10);
    }
    const source = sources[srcIndex];
    const epM = /^ep-(\d+)$/.exec(String((params && params.episodeId) || ""));
    const epIndex = epM ? parseInt(epM[1], 10) : 0;
    const ep = source.episodes[epIndex] || source.episodes[0];
    const headers = { "User-Agent": UA, Referer: base + "/" };
    const format = isM3u8(ep.url) ? "hls"
      : /\.(mp4|webm|mov)(?:$|[?#&])/i.test(ep.url) ? "progressive" : null;
    const servers = sources.map((s, i) => ({ id: "src-" + i, label: s.name }));
    if (!format) {
      // 非直链走解析页，交宿主/解析器插件
      return {
        streams: [{
          url: ep.url, kind: "page", label: source.name,
          serverId: "src-" + srcIndex, headers,
        }],
        servers: servers.length > 1 ? servers : undefined,
      };
    }
    return {
      streams: [{
        url: ep.url, kind: "media", format, label: source.name,
        serverId: "src-" + srcIndex, headers,
      }],
      servers: servers.length > 1 ? servers : undefined,
      // 播放地址无已知过期时间，不编造 expiresAt
    };
  }

  // ---------- 能力 ----------

  return {
    home: {
      async getSections(params, ctx) {
        const latest = await catalogList("latest", 1, ctx);
        const sections = [{
          id: "latest", title: "最新", layout: "row",
          imageAspect: "landscape", items: latest.items.slice(0, 20), more: true,
        }];
        try {
          const hot = await catalogList("89", 1, ctx);
          if (hot.items.length) {
            sections.push({
              id: "89", title: "国产传媒", layout: "row",
              imageAspect: "landscape", items: hot.items.slice(0, 20), more: true,
            });
          }
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
        }
        return { items: sections, next: null };
      },
      async listSection(params, ctx) {
        return catalogList(String(params.sectionId || "latest"), pageOf(params.cursor), ctx);
      },
    },

    catalog: {
      async getCategories(params, ctx) {
        const cats = await liveCategories(ctx);
        return cats.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        return catalogList(String(params.categoryId || "latest"), pageOf(params.cursor), ctx);
      },
    },

    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw || TITLE_BLOCK.test(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        return listPage({ ac: "list", pg: page, wd: kw }, page, "搜索", ctx);
      },
    },

    media: {
      async getDetail(params, ctx) {
        const cid = String((params && params.id) || "").trim();
        if (!/^[1-9]\d{0,17}$/.test(cid)) {
          throw new hg.PluginError("INVALID_ARGUMENT", "杏吧资源影片 ID 无效");
        }
        return mediaDetail(cid, ctx);
      },
      resolvePlayback,
      async matchUrl(params) {
        const url = String((params && params.url) || "");
        const m = /[?&]ids?=(\d+)/.exec(url) ||
          /\/detail\/id\/(\d+)/.exec(url) ||
          /\/(\d+)\.html/.exec(url);
        return m ? { mediaId: m[1], episodeId: "ep-0" } : null;
      },
    },

    endpoints: {
      async list() {
        const mirrors = await orderedMirrors();
        return mirrors.map((url) => ({
          id: url.replace("https://", ""),
          label: url.replace("https://", ""),
          url,
        }));
      },
    },
  };
}
