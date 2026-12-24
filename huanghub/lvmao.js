// Lvmao影院 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 lvmao.js（单文件直导入）；
// mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果 Lvmao影院 v1.0.3 转写：入口 scojtb.vip / z5jxmb.vip 302 跳
// 当前线路（gkuojc.vip / vmp83z.vip），列表卡片 a.card（/vd/{id}/ +
// img data-src + .card-title），分类/标签 /category/{id}/、/tags/{名}/，
// 翻页 page/{n}/；搜索 /api/search/video；详情 #player-wrap 的
// data-m3u8 / data-mp4 + data-dl-base，tag-badge 为分类+标签。
// 最新/大陆/日韩/欧美/动画/三级 + 34 标签共 40 分类；排除校园吃瓜/
// 偷窥偷拍/猎奇重口/御姐萝莉/处男处女/AI换脸/教师学生/家庭乱伦/
// 强奸迷奸 9 个敏感标签：黑名单（排除标签前两页 id 落盘）+标题词在
// 列表阶段过滤，搜索按标签过滤，详情按 badge 拒绝兜底。
// 封面普通 webp/jpg 直链 ImageRef 带头宿主自己拉图（笔盒写法），
// 不预抓、不声明 transform。播放 hls 双码率主清单 + mp4 备用，
// servers 表达、resolvePlayback 现取详情，expiresAt 短时效声明。
// 站点列表/详情/搜索均不提供更新日期，故不填 publishedAt。
// 自动换线：逐线路试同一路径、跟随重定向学新线路，活线 hg.storage
// 落盘排前，入口域名作兜底；总预算收在 deadline 内，首页只顺序拉
// 最新+大陆两栏，黑名单 4 并发排队建、不并发扇出全部 40 分类防超时。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36";
const DEFAULT_HOSTS = [
  "https://www.gkuojc.vip",
  "https://www.vmp83z.vip",
  "https://www.scojtb.vip",
  "https://www.z5jxmb.vip",
];
const CATEGORIES = [
  { id: "list:latest", label: "最新", path: "/" },
  { id: "cat:1", label: "大陆", path: "/category/1/" },
  { id: "cat:2", label: "日韩", path: "/category/2/" },
  { id: "cat:3", label: "欧美", path: "/category/3/" },
  { id: "cat:4", label: "动画", path: "/category/4/" },
  { id: "cat:5", label: "三级", path: "/category/5/" },
  { id: "tag:绿帽怪癖", label: "绿帽怪癖", path: "/tags/%e7%bb%bf%e5%b8%bd%e6%80%aa%e7%99%96/" },
  { id: "tag:高清无码", label: "高清无码", path: "/tags/%e9%ab%98%e6%b8%85%e6%97%a0%e7%a0%81/" },
  { id: "tag:国产AV", label: "国产AV", path: "/tags/%e5%9b%bd%e4%ba%a7AV/" },
  { id: "tag:男同女同", label: "男同女同", path: "/tags/%e7%94%b7%e5%90%8c%e5%a5%b3%e5%90%8c/" },
  { id: "tag:人妻偷情", label: "人妻偷情", path: "/tags/%e4%ba%ba%e5%a6%bb%e5%81%b7%e6%83%85/" },
  { id: "tag:老头老妇", label: "老头老妇", path: "/tags/%e8%80%81%e5%a4%b4%e8%80%81%e5%a6%87/" },
  { id: "tag:热门黑料", label: "热门黑料", path: "/tags/%e7%83%ad%e9%97%a8%e9%bb%91%e6%96%99/" },
  { id: "tag:黑人巨鸟", label: "黑人巨鸟", path: "/tags/%e9%bb%91%e4%ba%ba%e5%b7%a8%e9%b8%9f/" },
  { id: "tag:户外车震", label: "户外车震", path: "/tags/%e6%88%b7%e5%a4%96%e8%bd%a6%e9%9c%87/" },
  { id: "tag:中文字幕", label: "中文字幕", path: "/tags/%e4%b8%ad%e6%96%87%e5%ad%97%e5%b9%95/" },
  { id: "tag:网红主播", label: "网红主播", path: "/tags/%e7%bd%91%e7%ba%a2%e4%b8%bb%e6%92%ad/" },
  { id: "tag:性爱课堂", label: "性爱课堂", path: "/tags/%e6%80%a7%e7%88%b1%e8%af%be%e5%a0%82/" },
  { id: "tag:医生护士", label: "医生护士", path: "/tags/%e5%8c%bb%e7%94%9f%e6%8a%a4%e5%a3%ab/" },
  { id: "tag:名模空姐", label: "名模空姐", path: "/tags/%e5%90%8d%e6%a8%a1%e7%a9%ba%e5%a7%90/" },
  { id: "tag:自慰喷水", label: "自慰喷水", path: "/tags/%e8%87%aa%e6%85%b0%e5%96%b7%e6%b0%b4/" },
  { id: "tag:多人群P", label: "多人群P", path: "/tags/%e5%a4%9a%e4%ba%ba%e7%be%a4P/" },
  { id: "tag:催情调情", label: "催情调情", path: "/tags/%e5%82%ac%e6%83%85%e8%b0%83%e6%83%85/" },
  { id: "tag:情趣内衣", label: "情趣内衣", path: "/tags/%e6%83%85%e8%b6%a3%e5%86%85%e8%a1%a3/" },
  { id: "tag:肛交足交", label: "肛交足交", path: "/tags/%e8%82%9b%e4%ba%a4%e8%b6%b3%e4%ba%a4/" },
  { id: "tag:二次元", label: "二次元", path: "/tags/%e4%ba%8c%e6%ac%a1%e5%85%83/" },
  { id: "tag:母狗公狗", label: "母狗公狗", path: "/tags/%e6%af%8d%e7%8b%97%e5%85%ac%e7%8b%97/" },
  { id: "tag:领导下属", label: "领导下属", path: "/tags/%e9%a2%86%e5%af%bc%e4%b8%8b%e5%b1%9e/" },
  { id: "tag:口爆舔逼", label: "口爆舔逼", path: "/tags/%e5%8f%a3%e7%88%86%e8%88%94%e9%80%bc/" },
  { id: "tag:巨乳肥臀", label: "巨乳肥臀", path: "/tags/%e5%b7%a8%e4%b9%b3%e8%87%80/" },
  { id: "tag:嫖娼约炮", label: "嫖娼约炮", path: "/tags/%e5%ab%96%e5%a8%bc%e7%ba%a6%e7%82%ae/" },
  { id: "tag:素人下海", label: "素人下海", path: "/tags/%e7%b4%a0%e4%ba%ba%e4%b8%8b%e6%b5%b7/" },
  { id: "tag:白浆爆射", label: "白浆爆射", path: "/tags/%e7%99%bd%e6%b5%86%e7%88%86%e5%b0%84/" },
  { id: "tag:按摩技师", label: "按摩技师", path: "/tags/%e6%8c%89%e6%91%a9%e6%8a%80%e5%b8%88/" },
  { id: "tag:丝袜美腿", label: "丝袜美腿", path: "/tags/%e4%b8%9d%e8%a2%9c%e7%be%8e%e8%85%bf/" },
  { id: "tag:知名女优", label: "知名女优", path: "/tags/%e7%9f%a5%e5%90%8d%e5%a5%b3%e4%bc%98/" },
  { id: "tag:白领制服", label: "白领制服", path: "/tags/%e7%99%bd%e9%a2%86%e5%88%b6%e6%9c%8d/" },
  { id: "tag:电话做爱", label: "电话做爱", path: "/tags/%e7%94%b5%e8%af%9d%e5%81%9a%e7%88%b1/" },
  { id: "tag:电动玩具", label: "电动玩具", path: "/tags/%e7%94%b5%e5%8a%a8%e7%8e%a9%e5%85%b7/" },
  { id: "tag:勾引诱惑", label: "勾引诱惑", path: "/tags/%e5%8b%be%e5%bc%95%e8%af%b1%e6%83%91/" },
];
const EXCLUDED_TAGS = ["校园吃瓜", "偷窥偷拍", "猎奇重口", "御姐萝莉", "处男处女",
  "AI换脸", "教师学生", "家庭乱伦", "强奸迷奸"];
const DENY_ORDER = ["教师学生", "偷窥偷拍", "御姐萝莉", "家庭乱伦", "强奸迷奸",
  "校园吃瓜", "猎奇重口", "处男处女", "AI换脸"];
const TITLE_BLOCK = /偷拍|偷窥|探花|学生|校园|萝莉|乱伦|迷奸|强奸|下药|泄密|换脸|未成年|幼女|少女|处女|破处|私拍|猎奇|重口|人兽|母子|父女|兄妹|姐弟|师生|初中|高中|小学/;

export const meta = {
  id: "lvmao",
  name: "Lvmao影院",
  version: "1.0.0",
  protocol: 1,
  description: "Lvmao影院 · 最新/大陆/日韩/欧美/动画/三级+34标签 · 搜索 · 入口域名自动换线 · 封面直链 · hls双码率+mp4备用",
  kind: "source",
  mature: true,
  linkDomains: ["gkuojc.vip", "vmp83z.vip", "scojtb.vip", "z5jxmb.vip"],
  defaultHeaders: { "User-Agent": UA, Referer: "https://www.gkuojc.vip/" },
  timeouts: { read: 25, playback: 30 },
};

export default function (hg) {
  // ---------- 状态落盘 ----------
  let state = null;
  let statePromise = null;
  function validHost(h) {
    return typeof h === "string" && /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h);
  }
  async function loadState() {
    if (state) return state;
    if (!statePromise) {
      statePromise = (async () => {
        let s = {};
        try {
          const saved = await hg.storage.get("state");
          if (saved && typeof saved === "object") s = saved;
        } catch (e) { /* 存储不可用时用内置线路 */ }
        const hosts = [];
        (Array.isArray(s.hosts) ? s.hosts : []).concat(DEFAULT_HOSTS).forEach((h) => {
          if (validHost(h) && hosts.indexOf(h) < 0) hosts.push(h);
        });
        const current = hg.endpoint && hg.endpoint.current;
        if (current && validHost(current.url) && hosts.indexOf(current.url) >= 0) {
          hosts.splice(hosts.indexOf(current.url), 1);
          hosts.unshift(current.url);
        }
        state = {
          hosts: hosts.slice(0, 8),
          cards: s.cards && typeof s.cards === "object" ? s.cards : {},
          deny: s.deny && typeof s.deny === "object" && s.deny.ids
            ? s.deny : { ids: {}, ts: 0, done: [] },
        };
        if (!Array.isArray(state.deny.done)) state.deny.done = [];
        return state;
      })();
    }
    return statePromise;
  }
  async function saveState() {
    try { await hg.storage.set("state", state); } catch (e) { /* 忽略 */ }
  }

  // ---------- 文本工具 ----------
  function decodeEntities(s) {
    let out = String(s == null ? "" : s);
    for (let i = 0; i < 2; i++) {
      const before = out;
      out = out
        .replace(/&#x([0-9a-fA-F]+);/g, (m, h) => {
          const n = parseInt(h, 16);
          return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
        })
        .replace(/&#(\d+);/g, (m, d) => {
          const n = parseInt(d, 10);
          return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
        })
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
  function isBlocked(title, tags) {
    if (TITLE_BLOCK.test(String(title || ""))) return true;
    const list = Array.isArray(tags) ? tags : [];
    for (const t0 of list) {
      const t = clean(t0);
      if (EXCLUDED_TAGS.indexOf(t) > -1 || TITLE_BLOCK.test(t)) return true;
    }
    return false;
  }

  // ---------- 线路请求 ----------
  async function fetchText(url, ctx, timeoutMs, referer) {
    const res = await hg.http.fetch({
      url,
      method: "GET",
      headers: { "User-Agent": UA, Accept: "*/*", Referer: referer || url },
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
      url: String((res && res.url) || ""),
    };
  }
  function isGzip(body) {
    return body.length > 2 && body.charCodeAt(0) === 0x1f && body.charCodeAt(1) === 0x8b;
  }
  // 逐条线路试同一路径，总预算收在 deadline 内；活线（含重定向学到
  // 的新线路）排前并落盘。gzip 缓存体带时间戳绕缓存重试一次。
  async function fetchPath(path, validate, ctx, budgetMs) {
    const st = await loadState();
    const startedAt = Date.now();
    const budget = budgetMs || 22000;
    const deadline = ctx && typeof ctx.deadline === "number"
      ? Math.min(ctx.deadline, startedAt + budget) : startedAt + budget;
    let lastErr = null;
    for (const h of st.hosts.slice()) {
      if (deadline - Date.now() < 2500) break;
      const variants = [h + path];
      if (path.indexOf("?") < 0) variants.push(h + path + "?_t=" + Date.now());
      for (let vi = 0; vi < variants.length; vi++) {
        if (deadline - Date.now() < 2000) break;
        try {
          const r = await fetchText(variants[vi], ctx,
            Math.min(6000, deadline - Date.now() - 500), h + "/");
          if (r.ok && isGzip(r.text) && vi === 0 && variants.length > 1) continue;
          const ok = r.ok && !isGzip(r.text) && r.text.length > 200 &&
            (!validate || validate(r.text));
          if (!ok) {
            lastErr = new hg.PluginError("UPSTREAM_ERROR",
              "Lvmao影院线路返回 HTTP " + r.status);
            break;
          }
          let learned = h;
          const originM = /^(https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+)(\/|$)/.exec(r.url);
          if (originM && validHost(originM[1]) &&
              r.url.indexOf(path.split("?")[0]) > -1) {
            learned = originM[1];
          }
          const hosts = [learned].concat(
            st.hosts.filter((x) => x !== learned && x !== h));
          if (hosts.join() !== st.hosts.join()) {
            st.hosts = hosts.slice(0, 8);
            await saveState();
          }
          return { host: learned, body: r.text };
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          lastErr = e;
          break;
        }
      }
    }
    throw lastErr && lastErr.code ? lastErr
      : new hg.PluginError("NETWORK", "Lvmao影院站点打不开，请稍后重试");
  }

  // ---------- 敏感黑名单 ----------
  // 排除标签前两页的 id 黑名单，落盘缓存 2 小时；4 并发排队建、
  // 单次预算 9 秒，没建完的下次打开列表时接着建（done 落盘）。
  async function denylist(ctx) {
    const st = await loadState();
    if (st.deny.ts && Date.now() - st.deny.ts < 2 * 3600 * 1000) return st.deny.ids;
    const host0 = st.hosts[0];
    const deadline = Date.now() + 9000;
    const units = [];
    DENY_ORDER.forEach((tag) => { units.push(tag + ":1"); units.push(tag + ":2"); });
    const todo = units.filter((u) => st.deny.done.indexOf(u) < 0);
    let idx = 0;
    async function worker() {
      while (idx < todo.length) {
        const unit = todo[idx++];
        const remain = deadline - Date.now();
        if (remain < 800) return;
        const parts = unit.split(":");
        try {
          const path = "/tags/" + encodeURIComponent(parts[0]) + "/" +
            (parts[1] === "2" ? "page/2/" : "");
          const r = await fetchText(host0 + path, ctx,
            Math.min(3000, remain), host0 + "/");
          if (!r.ok || isGzip(r.text)) continue;
          const re = /\/vd\/(\d+)\//g;
          let m;
          let n = 0;
          while ((m = re.exec(r.text)) !== null) { st.deny.ids[m[1]] = 1; n++; }
          if (n && st.deny.done.indexOf(unit) < 0) st.deny.done.push(unit);
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          /* 下次再建该页 */
        }
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
    const keys = Object.keys(st.deny.ids);
    while (keys.length > 1200) delete st.deny.ids[keys.shift()];
    if (st.deny.done.length >= units.length) {
      st.deny.ts = Date.now();
      st.deny.done = [];
    }
    await saveState();
    return st.deny.ids;
  }

  // ---------- 列表解析 ----------
  function coverRef(value, base) {
    let v = clean(value);
    if (!v) return undefined;
    if (v.indexOf("//") === 0) v = "https:" + v;
    else if (v.charAt(0) === "/") v = base + v;
    if (!/^https?:\/\//i.test(v)) return undefined;
    return { url: v, headers: { "User-Agent": UA, Referer: base + "/" } };
  }
  function parseCards(html) {
    const items = [];
    const seen = {};
    const re = /<a[^>]+href="?\/vd\/(\d+)\/"?[^>]*>([\s\S]*?)<\/a>/g;
    let m;
    while ((m = re.exec(html)) !== null && items.length < 80) {
      const sid = m[1];
      if (seen[sid]) continue;
      const inner = m[2];
      const coverM = inner.match(/data-src="?([^"\s>]+)/) ||
        inner.match(/<img[^>]+src="?([^"\s>]+)/);
      const titleM = inner.match(/card-title[^>]*>([^<]+)</) ||
        inner.match(/alt="?([^">]+)/);
      const title = clean(titleM ? titleM[1] : "");
      if (!title) continue;
      seen[sid] = true;
      items.push({ sid, title, cover: coverM ? coverM[1] : "" });
    }
    return items;
  }
  async function toItems(raw, base, categoryLabel) {
    const st = await loadState();
    const items = raw.map((it) => {
      const cover = coverRef(it.cover, base);
      const item = {
        id: it.sid,
        title: it.title.slice(0, 200),
        type: "movie",
        cover,
        backdrop: cover,
        episodeCount: 1,
        entryEpisodeId: "ep-1",
      };
      const tag = categoryLabel || it.categoryName || "";
      if (tag) item.tags = [tag];
      if (it.tags && it.tags.length) {
        item.tags = (item.tags || []).concat(it.tags.map(clean).filter(Boolean)).slice(0, 8);
      }
      st.cards[it.sid] = { title: it.title, cover: cover ? cover.url : "" };
      return item;
    });
    const keys = Object.keys(st.cards);
    while (keys.length > 120) delete st.cards[keys.shift()];
    await saveState();
    return items;
  }
  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }
  async function catalogList(catId, page, ctx) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    if (!cat) {
      throw new hg.PluginError("INVALID_ARGUMENT", "Lvmao影院没有分类 " + catId);
    }
    if (cat.id === "list:latest" && page > 1) return { items: [], next: null };
    const path = cat.path + (page > 1 ? "page/" + page + "/" : "");
    const got = await fetchPath(path, (h) => h.indexOf("/vd/") > -1, ctx);
    const deny = await denylist(ctx);
    const raw = parseCards(got.body).filter((it) =>
      !deny[it.sid] && !isBlocked(it.title, []));
    const items = await toItems(raw, got.host, cat.label);
    const hasMore = cat.id !== "list:latest" &&
      got.body.indexOf("page/" + (page + 1) + "/") > -1;
    return { items, next: hasMore ? String(page + 1) : null };
  }

  // ---------- 详情与播放 ----------
  function attr(html, name) {
    const m = html.match(new RegExp(name + '="?([^"\\s>]+)'));
    return m ? decodeEntities(m[1]) : "";
  }
  function parseDetail(html, sid, base) {
    const titleM = html.match(/text-lg font-bold[^>]*>([^<]+)</) ||
      html.match(/<title>([^<]+)</);
    const title = clean(titleM ? titleM[1] : "").replace(/\s*-\s*Lvmao影院.*$/, "");
    const badges = [];
    const re = /class="?tag-badge"?[^>]*>([^<]+)</g;
    let m;
    while ((m = re.exec(html)) !== null) {
      const b = clean(m[1]);
      if (b && badges.indexOf(b) < 0) badges.push(b);
    }
    const mp4File = attr(html, "data-mp4");
    const dlBase = attr(html, "data-dl-base");
    return {
      title,
      badges,
      cover: attr(html, "data-poster"),
      m3u8: attr(html, "data-m3u8"),
      mp4: mp4File && dlBase ? dlBase + mp4File : "",
      base,
      sid,
    };
  }
  async function fetchDetail(sid, ctx) {
    const st = await loadState();
    if (st.deny.ids[sid]) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    const got = await fetchPath("/vd/" + sid + "/",
      (h) => h.indexOf("data-m3u8") > -1 || h.indexOf("data-mp4") > -1, ctx, 24000);
    const info = parseDetail(got.body, sid, got.host);
    if (isBlocked(info.title, info.badges)) {
      st.deny.ids[sid] = 1;
      await saveState();
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    if (!info.m3u8 && !info.mp4) {
      throw new hg.PluginError("CONTENT_LOCKED", "Lvmao影院未找到播放地址，请刷新重试");
    }
    return info;
  }
  async function mediaDetail(sid, ctx) {
    const info = await fetchDetail(sid, ctx);
    const st = await loadState();
    const saved = st.cards[sid] || {};
    const title = (info.title || saved.title || sid).slice(0, 200);
    const cover = coverRef(info.cover || saved.cover || "", info.base);
    return {
      id: sid,
      title,
      type: "movie",
      cover,
      backdrop: cover,
      description: info.badges.join(" · ") || undefined,
      tags: info.badges.slice(0, 8),
      episodeCount: 1,
      playlists: [
        {
          id: "main",
          label: "正片",
          kind: "main",
          episodes: [
            { id: "ep-1", index: 1, label: "正片", title, thumbnail: cover },
          ],
        },
      ],
    };
  }
  async function resolvePlayback(params, ctx) {
    const sid = String((params && params.mediaId) || "").trim();
    if (!/^\d+$/.test(sid)) {
      throw new hg.PluginError("INVALID_ARGUMENT", "Lvmao影院影片 ID 无效");
    }
    // 播放现取详情，不复用旧地址
    const info = await fetchDetail(sid, ctx);
    const servers = [];
    if (info.m3u8) servers.push({ id: "hls", label: "线路1·HLS" });
    if (info.mp4) servers.push({ id: "mp4", label: "线路2·MP4备用" });
    let serverId = params && params.serverId ? String(params.serverId) : "";
    if (!servers.some((s) => s.id === serverId)) serverId = servers[0].id;
    const url = serverId === "mp4" ? info.mp4 : (info.m3u8 || info.mp4);
    if (!/^https?:\/\//i.test(url)) {
      throw new hg.PluginError("CONTENT_LOCKED", "Lvmao影院播放地址取不到，请刷新重试");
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
          format: serverId === "mp4" ? "progressive" : "hls",
          label: serverId === "mp4" ? "MP4备用" : "正片",
          serverId,
          headers: {
            "User-Agent": UA,
            Referer: info.base + "/vd/" + sid + "/",
          },
        },
      ],
      servers,
      expiresAt,
    };
  }

  // ---------- 能力 ----------
  return {
    home: {
      async getSections(params, ctx) {
        // 只顺序拉最新+大陆两栏，不并发扇出全部 40 分类防超时
        const latest = await catalogList("list:latest", 1, ctx);
        const sections = [
          {
            id: "list:latest",
            title: "最新",
            layout: "row",
            imageAspect: "landscape",
            items: latest.items.slice(0, 20),
            more: true,
          },
        ];
        try {
          const mainland = await catalogList("cat:1", 1, ctx);
          if (mainland.items.length) {
            sections.push({
              id: "cat:1",
              title: "大陆",
              layout: "row",
              imageAspect: "landscape",
              items: mainland.items.slice(0, 20),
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
          String(params.sectionId || "list:latest"), pageOf(params.cursor), ctx);
      },
    },

    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        return catalogList(
          String(params.categoryId || "list:latest"), pageOf(params.cursor), ctx);
      },
    },

    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw || TITLE_BLOCK.test(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        const path = "/api/search/video?keyword=" + encodeURIComponent(kw) +
          "&page=" + page;
        const got = await fetchPath(path, (h) => h.indexOf('"code"') > -1, ctx);
        let data;
        try { data = JSON.parse(got.body); } catch (e) {
          throw new hg.PluginError("UPSTREAM_CHANGED", "Lvmao影院搜索结果异常");
        }
        const d = (data && data.data) || {};
        const list = Array.isArray(d.list) ? d.list : [];
        const st = await loadState();
        const raw = list.filter((it) =>
          it && /^\d+$/.test(String(it.id)) && !st.deny.ids[String(it.id)] &&
          !isBlocked(it.title, it.tags))
          .map((it) => ({
            sid: String(it.id),
            title: clean(it.title || ""),
            cover: it.litpic || "",
            categoryName: clean(it.typename || ""),
            tags: Array.isArray(it.tags) ? it.tags : [],
          }))
          .filter((it) => it.title);
        const items = await toItems(raw, got.host, "");
        const hasMore = page < (parseInt(d.total_pages, 10) || 1);
        return { items, next: hasMore ? String(page + 1) : null };
      },
    },

    media: {
      async getDetail(params, ctx) {
        const sid = String((params && params.id) || "").trim();
        if (!/^\d+$/.test(sid)) {
          throw new hg.PluginError("INVALID_ARGUMENT", "Lvmao影院影片 ID 无效");
        }
        return mediaDetail(sid, ctx);
      },
      resolvePlayback,
      async matchUrl(params) {
        const m = /\/vd\/(\d+)\/?/.exec(String((params && params.url) || ""));
        return m ? { mediaId: m[1], episodeId: "ep-1" } : null;
      },
    },

    endpoints: {
      async list(params, ctx) {
        const st = await loadState();
        if (params && params.refresh) {
          try {
            // 抓入口域名跟随重定向学当前线路，失败保留已知线路
            await fetchPath("/", (h) => h.indexOf("/vd/") > -1, ctx, 12000);
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
          }
        }
        return st.hosts.map((url) => ({
          id: url.replace("https://", ""),
          label: url.replace("https://", ""),
          url,
        }));
      },
    },
  };
}
