/*
 * 短剧聚合 · 小果影视站源模块（api 1）
 * 由影视仓采集脚本《短剧聚合_修复版.py》移植，双站：橙子(cz) + 禁果(jg)
 *
 * 映射关系：
 *   homeContent.class        -> categories()
 *   categoryContent          -> catalogPage(page, category)
 *   searchContent            -> search(page, query)
 *   detailContent            -> detail(sourceId)
 *   playerContent            -> resolveMedia(task)
 *
 * 小果是同步 goja 环境（无线程/无定时器），并发两站改为顺序请求 + 各自 try，
 * token 用 host.cacheGet/cacheSet 进程内共享缓存，行为等价。
 */

/* ==================================================================== */
/* 一、常量                                                               */
/* ==================================================================== */

var SRC_CZ = "cz";
var SRC_JG = "jg";

var NAME_CZ = "橙子短剧";
var SITE_CZ = "https://czfxa.com";
var API_CZ = "https://api.cztvapp.com/api/v1";
var UA_CZ = "Mozilla/5.0 (Linux; Android 13; SM-S9080) AppleWebKit/537.36 " +
            "(KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";
var CATS_CZ = [
  ["0183979e-f639-42be-921e-9b03f5f8df0a", "AI短剧"],
  ["72203b87-ebd8-45ef-b9d0-163ab538859b", "AI漫剧"],
  ["c140726b-0c62-4e64-a260-032854c71f40", "AI魔改"]
];
var ALL_CZ = "all";

var NAME_JG = "禁果短剧";
var SITE_JG = "https://jinguoduanju.app";
var API_JG = "https://jinguoduanju.app/api/v1";
var UA_JG = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 " +
            "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
var CATS_JG = [
  ["latest", "最新上线"],
  ["heat", "热度排行"],
  ["landing", "精选推荐"],
  ["nav_2", "全部短剧"],
  ["nav_7", "原创精品"],
  ["nav_3", "单体作品"],
  ["nav_6", "动漫改编"],
  ["nav_5", "影视改编"]
];

var LIMIT = 20;

/* ==================================================================== */
/* 二、内容脱敏（与原脚本逐字等价，命中即丢弃条目）                        */
/* ==================================================================== */

var BLOCK_KW = [
  "幼女", "幼齿", "萝莉", "未成年", "小学生", "中学生", "儿童", "小孩子", "女童", "男童",
  "正太", "少男", "童装", "稚嫩", "学生妹", "幼态", "童颜", "萝莉控", "幼幼", "幼交",
  "强奸", "轮奸", "迷奸", "下药", "迷药", "迷晕", "昏迷", "捡尸", "偷拍", "偷窥",
  "针孔", "试衣间", "更衣室", "厕所偷", "迷魂", "催情", "春药", "听话水", "乖乖水",
  "非自愿", "强上", "强暴", "霸王硬上弓",
  "乱伦", "母子", "父女", "兄妹", "姐弟", "近亲",
  "兽交", "人兽", "动物交", "兽奸",
  "门事件", "艳照门", "艳照",
  "鸡巴", "肉棒", "阳具", "大屌", "龟头", "小穴", "骚穴", "肉缝", "后穴",
  "淫水", "爱液", "精液", "白浊", "奶子", "巨乳", "爆乳", "阴蒂",
  "口交", "肛交", "深喉", "口活", "口爆", "内射", "颜射", "射精",
  "潮吹", "打飞机", "自慰", "抽插", "乳交", "足交", "群交", "轮交",
  "发骚", "发浪", "浪叫", "娇喘",
  "跳蛋", "按摩棒", "假阳具", "肛塞", "情趣用品", "无码", "里番",
  "福利姬", "母狗", "性奴", "成人综艺", "鬼父", "淫母", "嫂子诱惑", "小姨子",
  "爷孙", "臀后", "拳交", "凌辱", "调教", "媚黑", "骚逼", "人妖", "伪娘",
  "禁漫", "性爱", "淫娃", "淫欲", "情趣", "骚播"
];
var BLOCK_VAR = [
  "骨科", "近亲相奸", "母子乱", "父女乱", "兄妹乱", "姐弟乱",
  "视奸", "迷魂水", "苍蝇水", "厕所偷窥", "走光偷拍",
  "牛头人", "绿帽", "群p", "多p", "双飞",
  "几把", "牛子", "品玉", "舔穴", "观音坐莲", "毒龙钻",
  "制服诱惑", "原味内裤", "开档", "成人片", "成人影片", "成人视频", "av女优"
];
var ZW_CHARS = ["\u200b", "\u200c", "\u200d", "\ufeff", "\u2060", "\u00ad"];
var SEP_CHARS = ["\u00b7", "\u2022", ".", "*", "-", "_", "=", "~", "|", "/", "\\", "+",
                 " ", "\t", "\r", "\n", "\u3000", "\u3001", "\u3002"];
var ASCII_WORDS = ["j8", "jb", "3p", "4p", "5p", "ntr", "lolita", "loli"];

function hasAny(text, chars) {
  for (var i = 0; i < chars.length; i++) {
    if (text.indexOf(chars[i]) >= 0) return true;
  }
  return false;
}

function removeChars(text, chars) {
  var out = "";
  for (var i = 0; i < text.length; i++) {
    var ch = text.charAt(i);
    var skip = false;
    for (var j = 0; j < chars.length; j++) {
      if (ch === chars[j]) { skip = true; break; }
    }
    if (!skip) out += ch;
  }
  return out;
}

function normText(t) {
  var s = String(t == null ? "" : t);
  try { if (s.normalize) s = s.normalize("NFKC"); } catch (e) {}
  s = removeChars(s, ZW_CHARS);
  return s.toLowerCase();
}

function hasWord(text, w) {
  var i = text.indexOf(w);
  while (i >= 0) {
    var b = i > 0 ? text.charAt(i - 1) : "";
    var a = i + w.length < text.length ? text.charAt(i + w.length) : "";
    if (!/[a-z0-9]/.test(b) && !/[a-z0-9]/.test(a)) return true;
    i = text.indexOf(w, i + 1);
  }
  return false;
}

function blocked(text) {
  if (!text) return false;
  var raw = String(text);
  if (hasAny(raw, ZW_CHARS)) return true;
  var t = normText(raw);
  var sq = removeChars(t, SEP_CHARS);
  var i;
  for (i = 0; i < BLOCK_KW.length; i++) {
    if (t.indexOf(BLOCK_KW[i]) >= 0 || sq.indexOf(BLOCK_KW[i]) >= 0) return true;
  }
  for (i = 0; i < BLOCK_VAR.length; i++) {
    if (t.indexOf(BLOCK_VAR[i]) >= 0 || sq.indexOf(BLOCK_VAR[i]) >= 0) return true;
  }
  for (i = 0; i < ASCII_WORDS.length; i++) {
    if (hasWord(t, ASCII_WORDS[i])) return true;
  }
  return false;
}

/* ==================================================================== */
/* 三、通用工具                                                           */
/* ==================================================================== */

function parseJSON(s) {
  try { return JSON.parse(String(s == null ? "" : s)); } catch (e) { return null; }
}

function pick(o, names) {
  if (!o || typeof o !== "object") return "";
  for (var i = 0; i < names.length; i++) {
    var v = o[names[i]];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return "";
}

function randHex() {
  try {
    var b = host.randomBytes(16);
    return String(host.hexEncode(b)).toLowerCase();
  } catch (e) {
    var a = ("0000000000000000" + Math.floor(Date.now() / 1000).toString(16)).slice(-16);
    var c = ("0000000000000000" + Math.floor(Math.random() * 4294967296).toString(16)).slice(-16);
    return a + c;
  }
}

/*
 * 小果禁止分类 id 含 | / \ 等字符（app_categories.go），故内部来源编码统一用 ~。
 * 为兼容旧版本地缓存里可能残留的 | 编码，解码时两种分隔符都认。
 */
var SEP = "~";

function enc(src) {
  var vals = [src];
  for (var i = 1; i < arguments.length; i++) {
    var v = arguments[i];
    if (v !== undefined && v !== null && v !== "") vals.push(String(v));
  }
  return vals.join(SEP);
}

function decStr(s) {
  var raw = String(s == null ? "" : s);
  var sep = raw.indexOf(SEP) >= 0 ? SEP : "|";
  var p = raw.split(sep);
  return [p[0] || "", p.slice(1).join(sep)];
}

function decParts(s) {
  var raw = String(s == null ? "" : s);
  var sep = raw.indexOf(SEP) >= 0 ? SEP : "|";
  return raw.split(sep);
}

function fixCover(u, src) {
  var raw = String(u == null ? "" : u).trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.indexOf("//") === 0) return "https:" + raw;
  var base = src === SRC_JG ? SITE_JG : SITE_CZ;
  return base + "/" + raw.replace(/^\/+/, "");
}

function cleanText(v) {
  return String(v == null ? "" : v).replace(/\s+/g, " ").trim();
}

/* ==================================================================== */
/* 四、鉴权与请求                                                         */
/* ==================================================================== */

function tokCz(force) {
  var now = Date.now();
  var t = host.cacheGet("djjh_cz_tok");
  var e = host.cacheGet("djjh_cz_exp");
  if (!force && t && now < (e || 0)) return t;
  for (var i = 0; i < 3; i++) {
    var body = { install_id: "czd" + randHex().slice(0, 20), platform: "android" };
    var r = null;
    try {
      r = host.fetch({
        url: API_CZ + "/auth/guest",
        method: "POST",
        body: JSON.stringify(body),
        headers: {
          "User-Agent": UA_CZ,
          "Referer": SITE_CZ + "/",
          "Accept": "application/json, text/plain, */*",
          "Content-Type": "application/json; charset=utf-8"
        },
        timeoutMs: 6000
      });
    } catch (ex) { r = null; }
    if (r && r.status === 200 && r.body) {
      var d = parseJSON(r.body);
      var token = d && d.data ? String(d.data.access_token || "") : "";
      if (token) {
        var expSec = parseInt(d.data.access_expires_in, 10) || 900;
        var expAt = now + Math.max(60, expSec - 60) * 1000;
        host.cacheSet("djjh_cz_tok", token, 0);
        host.cacheSet("djjh_cz_exp", expAt, 0);
        return token;
      }
    }
  }
  return "";
}

function apiCz(path, body, auth, retry) {
  if (retry === undefined) retry = true;
  if (auth === undefined) auth = true;
  var url = API_CZ + "/" + String(path).replace(/^\/+/, "");
  var headers = {
    "User-Agent": UA_CZ,
    "Referer": SITE_CZ + "/",
    "Accept": "application/json, text/plain, */*"
  };
  if (auth) {
    var t = tokCz(false);
    if (!t) {
      if (retry) { host.cacheSet("djjh_cz_tok", "", 0); return apiCz(path, body, auth, false); }
      return null;
    }
    headers["Authorization"] = "Bearer " + t;
  }
  var req = { url: url, method: body ? "POST" : "GET", headers: headers, timeoutMs: 10000 };
  if (body) {
    req.body = JSON.stringify(body);
    headers["Content-Type"] = "application/json; charset=utf-8";
  }
  var r = null;
  try { r = host.fetch(req); } catch (ex) { r = null; }
  if (r && r.status === 401 && auth && retry) {
    host.cacheSet("djjh_cz_tok", "", 0);
    return apiCz(path, body, auth, false);
  }
  if (!r || r.status !== 200 || !r.body) {
    if (auth && retry) { host.cacheSet("djjh_cz_tok", "", 0); return apiCz(path, body, auth, false); }
    return null;
  }
  var j = parseJSON(r.body);
  if (!j || typeof j !== "object" || j.code !== 0) return null;
  return j.data;
}

function tokJg(force) {
  var now = Date.now();
  var t = host.cacheGet("djjh_jg_tok");
  var e = host.cacheGet("djjh_jg_exp");
  if (!force && t && now < (e || 0)) return t;
  for (var i = 0; i < 3; i++) {
    var body = { deviceId: "h5:" + randHex(), channelCode: "", attributionToken: "" };
    var r = null;
    try {
      r = host.fetch({
        url: API_JG + "/auth/device",
        method: "POST",
        body: JSON.stringify(body),
        headers: {
          "User-Agent": UA_JG,
          "Content-Type": "application/json",
          "Referer": SITE_JG + "/",
          "Origin": SITE_JG
        },
        timeoutMs: 6000
      });
    } catch (ex) { r = null; }
    if (r && r.status === 200 && r.body) {
      var d = parseJSON(r.body);
      var token = d ? String(d.token || "").trim() : "";
      if (token) {
        var expAt = now + 1800 * 1000;
        host.cacheSet("djjh_jg_tok", token, 0);
        host.cacheSet("djjh_jg_exp", expAt, 0);
        return token;
      }
    }
    if (i < 2) { try { host.sleep(150); } catch (ex) {} }
  }
  return "";
}

function apiJg(path, query, retry) {
  if (retry === undefined) retry = true;
  var tok = tokJg(false);
  var url = API_JG + path;
  if (query) {
    var parts = [];
    for (var k in query) {
      if (!Object.prototype.hasOwnProperty.call(query, k)) continue;
      if (query[k] === undefined || query[k] === null || query[k] === "") continue;
      parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(query[k])));
    }
    if (parts.length) url += "?" + parts.join("&");
  }
  var headers = {
    "User-Agent": UA_JG,
    "Referer": SITE_JG + "/",
    "Origin": SITE_JG,
    "Accept": "application/json, text/plain, */*"
  };
  if (tok) headers["Authorization"] = "Bearer " + tok;
  var r = null;
  try { r = host.fetch({ url: url, headers: headers, timeoutMs: 10000 }); } catch (ex) { r = null; }
  if (r && r.status === 401 && retry) {
    host.cacheSet("djjh_jg_tok", "", 0);
    return apiJg(path, query, false);
  }
  if (r && r.status === 429 && retry) {
    // 禁果对 IP 限流较凶：退避后换 token 重试
    try { host.sleep(400); } catch (ex) {}
    host.cacheSet("djjh_jg_tok", "", 0);
    return apiJg(path, query, false);
  }
  if (!r || r.status !== 200 || !r.body) {
    if (retry) { host.cacheSet("djjh_jg_tok", "", 0); return apiJg(path, query, false); }
    return null;
  }
  return parseJSON(r.body);
}

/* ==================================================================== */
/* 五、数据解析                                                           */
/* ==================================================================== */

function dramaCz(d) {
  if (!d || typeof d !== "object") return null;
  var title = cleanText(d.title);
  var desc = cleanText(d.description);
  var tags = d.tags || [];
  var tagParts = [];
  for (var i = 0; i < tags.length; i++) {
    if (tags[i] && tags[i].name) tagParts.push(String(tags[i].name));
  }
  var tagsStr = tagParts.join(",");
  var cat = d.category || {};
  var area = (cat && cat.name) ? cleanText(cat.name) : "";
  if (blocked(title) || blocked(desc) || blocked(tagsStr)) return null;
  var vid = cleanText(d.id);
  if (!vid) return null;
  var cnt = parseInt(d.published_episode_count || d.total_episodes, 10) || 0;
  var status = cleanText(d.serial_status);
  var year = "";
  var up = String(d.updated_at || "");
  if (up.length >= 4 && /^\d{4}/.test(up)) year = up.slice(0, 4);
  var vodId = enc(SRC_CZ, vid);
  return {
    id: host.dramaId(vodId),
    source: host.source,
    sourceId: vodId,
    title: title,
    name: title,
    desc: desc,
    intro: desc,
    cover: fixCover(d.cover_url || d.cover_thumb_url || "", SRC_CZ),
    totalEpisode: cnt,
    categoryName: area,
    tags: tagParts,
    actor: tagsStr,
    area: area,
    year: year,
    releaseStatus: status === "ongoing" ? "ongoing" : "finished"
  };
}

function dramaJg(it) {
  if (!it || typeof it !== "object") return null;
  var vid = cleanText(it.id);
  if (!vid) return null;
  var title = cleanText(it.title);
  var desc = cleanText(it.description || it.subtitle || it.synopsis);
  var tagsList = Array.isArray(it.tags) ? it.tags : [];
  var tagParts = [];
  for (var i = 0; i < tagsList.length; i++) tagParts.push(String(tagsList[i]));
  var tagsStr = tagParts.join(" ");
  if (blocked(title) || blocked(desc) || blocked(tagsStr)) return null;
  var ep = it.episodeCount || "";
  var vodId = enc(SRC_JG, vid);
  return {
    id: host.dramaId(vodId),
    source: host.source,
    sourceId: vodId,
    title: title,
    name: title,
    desc: desc,
    intro: desc,
    cover: fixCover(it.coverUrl || it.cover || "", SRC_JG),
    totalEpisode: parseInt(ep, 10) || 0,
    tags: tagParts,
    actor: tagsStr,
    releaseStatus: ""
  };
}

function itemsCz(data) {
  var out = [], seen = {};
  if (!data || typeof data !== "object") return out;
  var arr = data.items || [];
  for (var i = 0; i < arr.length; i++) {
    var d = (arr[i] && arr[i].drama) ? arr[i].drama : arr[i];
    var v = dramaCz(d);
    if (v && !seen[v.sourceId]) { seen[v.sourceId] = 1; out.push(v); }
  }
  return out;
}

function itemsJg(data) {
  var out = [], seen = {};
  var arr = Array.isArray(data) ? data : ((data && data.dramas) || []);
  for (var i = 0; i < arr.length; i++) {
    var v = dramaJg(arr[i]);
    if (v && !seen[v.sourceId]) { seen[v.sourceId] = 1; out.push(v); }
  }
  return out;
}

function mergeDramas(groups) {
  var out = [], seen = {};
  for (var g = 0; g < groups.length; g++) {
    var arr = groups[g] || [];
    for (var i = 0; i < arr.length; i++) {
      var v = arr[i], k = v.sourceId;
      if (k && !seen[k]) { seen[k] = 1; out.push(v); }
    }
  }
  return out;
}

/* ==================================================================== */
/* 六、小果模块入口                                                       */
/* ==================================================================== */

function categories() {
  var out = [];
  out.push({ id: enc(SRC_CZ, ALL_CZ), name: "橙·全部" });
  for (var i = 0; i < CATS_CZ.length; i++) {
    out.push({ id: enc(SRC_CZ, CATS_CZ[i][0]), name: "橙·" + CATS_CZ[i][1] });
  }
  for (var j = 0; j < CATS_JG.length; j++) {
    out.push({ id: enc(SRC_JG, CATS_JG[j][0]), name: "禁·" + CATS_JG[j][1] });
  }
  return out;
}

function validCategory(category) {
  if (!category) return true;
  var c = String(category);
  var cats = categories();
  for (var i = 0; i < cats.length; i++) {
    if (cats[i].id === c) return true;
  }
  // 双保险：识别本模块的任意来源前缀（含新旧分隔符），避免个别分类漏判
  if (/^(cz|jg)[~|]/.test(c)) return true;
  return false;
}

function catalogPage(page, category) {
  var p = parseInt(page, 10) || 1;
  var dec = decStr(category || "");
  var src = dec[0], real = dec[1] || "";
  if (src !== SRC_CZ && src !== SRC_JG) { src = SRC_CZ; real = ALL_CZ; }
  var items = [], hasMore = false;

  if (src === SRC_CZ) {
    var path = (!real || real === ALL_CZ)
      ? "dramas?page=" + p + "&sort=latest"
      : "dramas?category_id=" + encodeURIComponent(real) + "&page=" + p + "&sort=latest";
    var d = apiCz(path);
    if (d) {
      items = itemsCz(d);
      var total = parseInt(d.total, 10) || 0;
      var size = parseInt(d.page_size, 10) || LIMIT;
      var pc = total > 0 ? Math.ceil(total / size) : p;
      hasMore = p < pc;
    }
  } else {
    var arr = [];
    if (real === "landing") {
      var land = apiJg("/landing");
      arr = (land && land.dramas) || [];
    } else {
      var q = { sort: "latest" };
      if (real.indexOf("nav_") === 0) q.navigationId = real.split("_")[1];
      else if (real === "heat") q = { sort: "heat" };
      var lst = apiJg("/dramas", q);
      arr = Array.isArray(lst) ? lst : [];
    }
    var start = (p - 1) * LIMIT;
    items = itemsJg(arr.slice(start, start + LIMIT));
    hasMore = (start + LIMIT < arr.length);
  }
  // 缓存兜底：本模块所有分类共用一份"最后成功结果"，限流/空时回退，避免整页空白
  var ck = "djjh_cat_" + src + "_" + real + "_" + p;
  if (items.length) {
    host.cacheSet(ck, { items: items, hasMore: hasMore }, 0);
  } else {
    var cached = host.cacheGet(ck);
    if (cached && cached.items && cached.items.length) {
      return { items: cached.items, hasMore: cached.hasMore, warning: "使用缓存" };
    }
  }
  return { items: items, hasMore: hasMore, warning: items.length ? "" : "暂无数据" };
}

function search(page, query) {
  var p = parseInt(page, 10) || 1;
  var kw = String(query || "").trim();
  if (kw.indexOf(" ") > 0) kw = kw.split(" ")[0];
  if (kw.length > 100) kw = kw.slice(0, 100);
  if (!kw) return { items: [], hasMore: false };

  var czItems = [], jgItems = [];
  try {
    var d = apiCz("dramas?q=" + encodeURIComponent(kw) + "&page=" + p);
    czItems = itemsCz(d);
  } catch (e) {}
  try {
    var l = apiJg("/dramas", { sort: "latest", q: kw });
    jgItems = itemsJg(l);
  } catch (e) {}
  return { items: mergeDramas([czItems, jgItems]), hasMore: false };
}

function episodesCz(vid) {
  var out = [];
  for (var page = 1; page <= 20; page++) {
    var d = apiCz("dramas/" + encodeURIComponent(vid) + "/episodes?page=" + page);
    if (!d) break;
    var items = Array.isArray(d.items) ? d.items : [];
    for (var i = 0; i < items.length; i++) {
      if (items[i] && typeof items[i] === "object") out.push(items[i]);
    }
    var total = parseInt(d.total, 10) || 0;
    var size = parseInt(d.page_size, 10) || LIMIT;
    if (!items.length || (total && out.length >= total) || (!total && items.length < size)) break;
  }
  out.sort(function (a, b) {
    return (parseInt(a.episode_number, 10) || 0) - (parseInt(b.episode_number, 10) || 0);
  });
  return out;
}

function detail(sourceId) {
  var raw = String(sourceId || "");
  var dec = decStr(raw);
  var src = dec[0], real = dec[1] || "";
  if (src !== SRC_CZ && src !== SRC_JG) { src = SRC_CZ; real = raw; }
  if (src === SRC_CZ) {
    var m = real.match(/[0-9a-fA-F-]{36}/);
    if (m) real = m[0];
  }

  var dObj = null, chapters = [];

  if (src === SRC_CZ) {
    var d = apiCz("dramas/" + encodeURIComponent(real));
    if (!d) return { drama: null, chapters: [] };
    dObj = dramaCz(d);
    if (!dObj) return { drama: null, chapters: [] };
    var eps = episodesCz(real);
    for (var i = 0; i < eps.length; i++) {
      var e = eps[i], eid = cleanText(e.id);
      if (!eid) continue;
      var n = e.episode_number || (i + 1);
      chapters.push({
        id: host.chapterId(dObj.sourceId, enc(SRC_CZ, eid)),
        source: host.source,
        title: "第" + n + "集",
        currentEpisode: parseInt(n, 10) || (i + 1),
        _src: SRC_CZ,
        _eid: eid
      });
    }
  } else {
    var det = apiJg("/dramas/" + encodeURIComponent(real));
    if (!det) return { drama: null, chapters: [] };
    var drama = det.drama || {};
    var dObj2 = dramaJg(drama.id ? drama : { id: real, title: real });
    if (!dObj2) return { drama: null, chapters: [] };
    var topDesc = cleanText(det.description);
    if (topDesc) { dObj2.desc = topDesc; dObj2.intro = topDesc; }
    dObj = dObj2;
    var eps2 = Array.isArray(det.episodes) ? det.episodes : [];
    for (var j = 0; j < eps2.length; j++) {
      var e2 = eps2[j], eid2 = cleanText(e2.id);
      if (!eid2) continue;
      var n2 = String(e2.number || (j + 1));
      var tname = String(e2.title || ("第" + n2 + "集")).replace(/[$#]/g, "");
      chapters.push({
        id: host.chapterId(dObj.sourceId, enc(SRC_JG, real, n2, eid2)),
        source: host.source,
        title: tname,
        currentEpisode: parseInt(n2, 10) || (j + 1),
        _src: SRC_JG,
        _dramaId: real,
        _epNum: n2,
        _eid: eid2
      });
    }
  }
  dObj.totalEpisode = dObj.totalEpisode || chapters.length;
  return { drama: dObj, chapters: chapters };
}

/*
 * 小果的 Chapter 是强类型结构体，detail 时塞入的自定义字段(_src/_eid等)
 * 会在 JSON 往返时被丢弃。可靠的信息来源是：
 *   task.chapter.id = "djjh:<sourceId>:<chapterKey>"（host.chapterId 生成）
 *   chapterKey 即 detail 里 enc(src,...) 的结果，如 "cz~<eid>" / "jg~<dramaId>~<ep>~<eid>"
 * 另外 task.dramaId = "djjh:<sourceId>"，sourceId 也带来源前缀。
 * 这里从这几处重建来源与分集信息，逐层兜底。
 */
function chapterKey(task) {
  var ch = (task && task.chapter) ? task.chapter : {};
  // 1) 自定义字段（若宿主原样透传）
  if (ch._eid) return ch;
  // 2) 从 chapter.id 的末段取 chapterKey
  var id = String(ch.id || "");
  var parts = id.split(":");
  if (parts.length >= 3) {
    var key = parts.slice(2).join(":");
    var kp = decParts(key);
    var out = { id: ch.id, source: ch.source, title: ch.title, currentEpisode: ch.currentEpisode };
    if (kp[0] === SRC_CZ) {
      out._src = SRC_CZ; out._eid = kp[1] || "";
    } else if (kp[0] === SRC_JG) {
      out._src = SRC_JG; out._dramaId = kp[1] || ""; out._epNum = kp[2] || "1"; out._eid = kp[3] || "";
    }
    if (out._src) return out;
  }
  // 3) 从 dramaId 的 sourceId 取来源前缀，配合 raw url 兜底
  var did = String((task && task.dramaId) || "");
  var dp = did.split(":");
  var sid = dp.length >= 2 ? dp.slice(1).join(":") : "";
  var sp = decParts(sid);
  if (sp[0] === SRC_CZ || sp[0] === SRC_JG) {
    var raw = String(pick(ch, ["videoUrl", "playUrl", "url", "src"]) || "").split("$").pop();
    var rp = decParts(raw);
    var out2 = { id: ch.id, title: ch.title, currentEpisode: ch.currentEpisode, _src: sp[0] };
    if (sp[0] === SRC_CZ) out2._eid = rp[0] === SRC_CZ ? rp[1] : (rp[1] || "");
    else { out2._dramaId = sp[1] || ""; out2._epNum = rp[2] || "1"; out2._eid = rp[3] || ""; }
    return out2;
  }
  return ch;
}

function resolveMedia(task) {
  var ch = chapterKey(task);
  var src = ch._src || "";
  var purl = "", site = "", ua = "";

  if (src === SRC_CZ) {
    site = SITE_CZ; ua = UA_CZ;
    var eid = cleanText(ch._eid);
    if (!eid) throw new Error("短剧聚合：缺少橙子分集 ID");
    var d = apiCz("playback/episodes/" + encodeURIComponent(eid));
    purl = (d && String(d.playback_url || "")) || "";
  } else if (src === SRC_JG) {
    site = SITE_JG; ua = UA_JG;
    var dramaId = cleanText(ch._dramaId);
    var epNum = ch._epNum || "1";
    var eid2 = cleanText(ch._eid);
    if (!eid2 && dramaId) {
      var det = apiJg("/dramas/" + encodeURIComponent(dramaId));
      var eps = (det && det.episodes) || [];
      for (var i = 0; i < eps.length; i++) {
        if (String(eps[i].number || "") === String(epNum) || String(eps[i].id || "") === String(epNum)) {
          eid2 = cleanText(eps[i].id); break;
        }
      }
      if (!eid2 && eps.length) eid2 = cleanText(eps[0].id);
    }
    if (!eid2) throw new Error("短剧聚合：缺少禁果分集 ID");
    var p = apiJg("/episodes/" + encodeURIComponent(eid2) + "/play");
    purl = (p && String(p.videoUrl || "")) || "";
  } else {
    purl = String(pick(ch, ["videoUrl", "playUrl", "url"]) || "");
    if (/^https?:\/\//i.test(purl)) return { url: purl, quality: 1080 };
    throw new Error("短剧聚合：未知来源，无法解析播放地址");
  }

  if (!purl) throw new Error("短剧聚合：无法获取播放地址");
  return {
    url: purl,
    referer: site,
    userAgent: ua,
    quality: 1080,
    credentials: { referer: site, userAgent: ua, origin: site }
  };
}

module.exports = {
  categories: categories,
  validCategory: validCategory,
  catalogPage: catalogPage,
  search: search,
  detail: detail,
  resolveMedia: resolveMedia
};
