// Lvmao影院 — 小果影视站源模块（模块 API 1）v1.0.3
// 由用户提供的现成插件 v1.0.2 改版。站点结构（2026-12-24 联网核对）：
// 入口 scojtb.vip / z5jxmb.vip 302 跳当前线路（当日 gkuojc.vip / vmp83z.vip），
// 列表卡片 a.card（/vd/{id}/ + img data-src + .card-title），分类/标签
// /category/{id}/、/tags/{名}/，翻页 page/{n}/；搜索 /api/search/video；
// 详情 #player-wrap 的 data-m3u8 / data-mp4 + data-dl-base，tag-badge 为
// 分类+标签。封面为普通 webp/jpg 直链（笔盒写法），播放 m3u8 为
// 240/480 双码率主清单。站点列表/详情/搜索均不提供更新日期。
// 排除校园吃瓜/偷窥偷拍/猎奇重口/御姐萝莉/处男处女/AI换脸/教师学生/
// 家庭乱伦/强奸迷奸：黑名单（排除标签页 id 落盘）+标题词在列表阶段过滤，
// 搜索按标签过滤，详情按 badge 拒绝兜底。
'use strict';

var SOURCE_NAME = 'Lvmao影院';
var UA = 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
// 活线排前，入口域名作自动换线兜底（跟随重定向到当前线路）
var DEFAULT_HOSTS = [
  'https://www.gkuojc.vip',
  'https://www.vmp83z.vip',
  'https://www.scojtb.vip',
  'https://www.z5jxmb.vip',
];
var CATEGORIES = [
  { id: 'list:latest', name: '最新', path: '/' },
  { id: 'cat:1', name: '大陆', path: '/category/1/' },
  { id: 'cat:2', name: '日韩', path: '/category/2/' },
  { id: 'cat:3', name: '欧美', path: '/category/3/' },
  { id: 'cat:4', name: '动画', path: '/category/4/' },
  { id: 'cat:5', name: '三级', path: '/category/5/' },
  { id: 'tag:绿帽怪癖', name: '绿帽怪癖', path: '/tags/%e7%bb%bf%e5%b8%bd%e6%80%aa%e7%99%96/' },
  { id: 'tag:高清无码', name: '高清无码', path: '/tags/%e9%ab%98%e6%b8%85%e6%97%a0%e7%a0%81/' },
  { id: 'tag:国产AV', name: '国产AV', path: '/tags/%e5%9b%bd%e4%ba%a7AV/' },
  { id: 'tag:男同女同', name: '男同女同', path: '/tags/%e7%94%b7%e5%90%8c%e5%a5%b3%e5%90%8c/' },
  { id: 'tag:人妻偷情', name: '人妻偷情', path: '/tags/%e4%ba%ba%e5%a6%bb%e5%81%b7%e6%83%85/' },
  { id: 'tag:老头老妇', name: '老头老妇', path: '/tags/%e8%80%81%e5%a4%b4%e8%80%81%e5%a6%87/' },
  { id: 'tag:热门黑料', name: '热门黑料', path: '/tags/%e7%83%ad%e9%97%a8%e9%bb%91%e6%96%99/' },
  { id: 'tag:黑人巨鸟', name: '黑人巨鸟', path: '/tags/%e9%bb%91%e4%ba%ba%e5%b7%a8%e9%b8%9f/' },
  { id: 'tag:户外车震', name: '户外车震', path: '/tags/%e6%88%b7%e5%a4%96%e8%bd%a6%e9%9c%87/' },
  { id: 'tag:中文字幕', name: '中文字幕', path: '/tags/%e4%b8%ad%e6%96%87%e5%ad%97%e5%b9%95/' },
  { id: 'tag:网红主播', name: '网红主播', path: '/tags/%e7%bd%91%e7%ba%a2%e4%b8%bb%e6%92%ad/' },
  { id: 'tag:性爱课堂', name: '性爱课堂', path: '/tags/%e6%80%a7%e7%88%b1%e8%af%be%e5%a0%82/' },
  { id: 'tag:医生护士', name: '医生护士', path: '/tags/%e5%8c%bb%e7%94%9f%e6%8a%a4%e5%a3%ab/' },
  { id: 'tag:名模空姐', name: '名模空姐', path: '/tags/%e5%90%8d%e6%a8%a1%e7%a9%ba%e5%a7%90/' },
  { id: 'tag:自慰喷水', name: '自慰喷水', path: '/tags/%e8%87%aa%e6%85%b0%e5%96%b7%e6%b0%b4/' },
  { id: 'tag:多人群P', name: '多人群P', path: '/tags/%e5%a4%9a%e4%ba%ba%e7%be%a4P/' },
  { id: 'tag:催情调情', name: '催情调情', path: '/tags/%e5%82%ac%e6%83%85%e8%b0%83%e6%83%85/' },
  { id: 'tag:情趣内衣', name: '情趣内衣', path: '/tags/%e6%83%85%e8%b6%a3%e5%86%85%e8%a1%a3/' },
  { id: 'tag:肛交足交', name: '肛交足交', path: '/tags/%e8%82%9b%e4%ba%a4%e8%b6%b3%e4%ba%a4/' },
  { id: 'tag:二次元', name: '二次元', path: '/tags/%e4%ba%8c%e6%ac%a1%e5%85%83/' },
  { id: 'tag:母狗公狗', name: '母狗公狗', path: '/tags/%e6%af%8d%e7%8b%97%e5%85%ac%e7%8b%97/' },
  { id: 'tag:领导下属', name: '领导下属', path: '/tags/%e9%a2%86%e5%af%bc%e4%b8%8b%e5%b1%9e/' },
  { id: 'tag:口爆舔逼', name: '口爆舔逼', path: '/tags/%e5%8f%a3%e7%88%86%e8%88%94%e9%80%bc/' },
  { id: 'tag:巨乳肥臀', name: '巨乳肥臀', path: '/tags/%e5%b7%a8%e4%b9%b3%e8%82%a5%e8%87%80/' },
  { id: 'tag:嫖娼约炮', name: '嫖娼约炮', path: '/tags/%e5%ab%96%e5%a8%bc%e7%ba%a6%e7%82%ae/' },
  { id: 'tag:素人下海', name: '素人下海', path: '/tags/%e7%b4%a0%e4%ba%ba%e4%b8%8b%e6%b5%b7/' },
  { id: 'tag:白浆爆射', name: '白浆爆射', path: '/tags/%e7%99%bd%e6%b5%86%e7%88%86%e5%b0%84/' },
  { id: 'tag:按摩技师', name: '按摩技师', path: '/tags/%e6%8c%89%e6%91%a9%e6%8a%80%e5%b8%88/' },
  { id: 'tag:丝袜美腿', name: '丝袜美腿', path: '/tags/%e4%b8%9d%e8%a2%9c%e7%be%8e%e8%85%bf/' },
  { id: 'tag:知名女优', name: '知名女优', path: '/tags/%e7%9f%a5%e5%90%8d%e5%a5%b3%e4%bc%98/' },
  { id: 'tag:白领制服', name: '白领制服', path: '/tags/%e7%99%bd%e9%a2%86%e5%88%b6%e6%9c%8d/' },
  { id: 'tag:电话做爱', name: '电话做爱', path: '/tags/%e7%94%b5%e8%af%9d%e5%81%9a%e7%88%b1/' },
  { id: 'tag:电动玩具', name: '电动玩具', path: '/tags/%e7%94%b5%e5%8a%a8%e7%8e%a9%e5%85%b7/' },
  { id: 'tag:勾引诱惑', name: '勾引诱惑', path: '/tags/%e5%8b%be%e5%bc%95%e8%af%b1%e6%83%91/' },
];
var EXCLUDED_TAGS = ['校园吃瓜', '偷窥偷拍', '猎奇重口', '御姐萝莉', '处男处女',
  'AI换脸', '教师学生', '家庭乱伦', '强奸迷奸'];
var TITLE_BLOCK = /偷拍|偷窥|探花|学生|校园|萝莉|乱伦|迷奸|强奸|下药|泄密|换脸|未成年|幼女|少女|处女|破处|私拍|猎奇|重口|人兽|母子|父女|兄妹|姐弟|师生|初中|高中|小学/;

function decodeEntities(s) {
  var out = String(s == null ? '' : s);
  for (var i = 0; i < 2; i++) {
    var before = out;
    out = out
      .replace(/&#x([0-9a-fA-F]+);/g, function (m, h) {
        var n = parseInt(h, 16);
        return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
      })
      .replace(/&#(\d+);/g, function (m, d) {
        var n = parseInt(d, 10);
        return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
      })
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ');
    if (out === before) break;
  }
  return out;
}
function clean(s) {
  return decodeEntities(String(s == null ? '' : s).replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ').trim();
}
function isBlocked(title, tags) {
  if (TITLE_BLOCK.test(String(title || ''))) return true;
  var list = Array.isArray(tags) ? tags : [];
  for (var i = 0; i < list.length; i++) {
    var t = clean(list[i]);
    if (EXCLUDED_TAGS.indexOf(t) > -1 || TITLE_BLOCK.test(t)) return true;
  }
  return false;
}

var stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  var s = {};
  try {
    var raw = host.loadState && host.loadState('state');
    if (raw) s = JSON.parse(raw) || {};
  } catch (e) { /* 忽略 */ }
  var hosts = [];
  var saved = Array.isArray(s.hosts) ? s.hosts : [];
  saved.concat(DEFAULT_HOSTS).forEach(function (h) {
    if (typeof h === 'string' && /^https?:\/\/[^/]+$/i.test(h) && hosts.indexOf(h) < 0) hosts.push(h);
  });
  stateCache = {
    hosts: hosts,
    cards: s.cards && typeof s.cards === 'object' ? s.cards : {},
    deny: s.deny && typeof s.deny === 'object' && s.deny.ids
      ? s.deny : { ids: {}, ts: 0 },
  };
  return stateCache;
}
function saveState() {
  try { if (host.saveState) host.saveState('state', JSON.stringify(stateCache)); } catch (e) { /* 忽略 */ }
}

function httpGet(url, referer, timeoutMs) {
  var res = host.fetch({
    method: 'GET',
    url: url,
    headers: { 'User-Agent': UA, Referer: referer, Accept: '*/*', 'Accept-Encoding': 'identity' },
    timeoutMs: timeoutMs,
    limit: 2 * 1024 * 1024,
    followRedirects: true,
  });
  var body = res && res.body != null ? String(res.body) : '';
  var status = res && typeof res.status === 'number' ? res.status : 0;
  var gzip = body.length > 2 && body.charCodeAt(0) === 0x1f && body.charCodeAt(1) === 0x8b;
  return { body: body, status: status, blocked: !!(res && res.blocked), gzip: gzip };
}

// 逐条线路试同一路径，总预算约 14 秒；活线排前并落盘。
function fetchPath(path, validate) {
  var st = loadState();
  var deadline = Date.now() + 14000;
  for (var i = 0; i < st.hosts.length; i++) {
    var h = st.hosts[i];
    var remain = deadline - Date.now();
    if (remain < 800) break;
    try {
      var r = httpGet(h + path, h + '/', Math.min(5000, remain));
      var ok = !r.blocked && r.status >= 200 && r.status < 300 && !r.gzip &&
        r.body.length > 200 && (!validate || validate(r.body));
      if (!ok && r.gzip && path.indexOf('?') < 0 && deadline - Date.now() > 800) {
        r = httpGet(h + path + '?_t=' + Date.now(), h + '/',
          Math.min(5000, deadline - Date.now()));
        ok = !r.blocked && r.status >= 200 && r.status < 300 && !r.gzip &&
          r.body.length > 200 && (!validate || validate(r.body));
      }
      if (ok) {
        if (st.hosts[0] !== h) {
          st.hosts = [h].concat(st.hosts.filter(function (x) { return x !== h; }));
          saveState();
        }
        return { host: h, body: r.body };
      }
    } catch (e) { /* 试下一条线路 */ }
  }
  throw new Error(SOURCE_NAME + '站点打不开，请稍后重试');
}

// 排除标签前两页的 id 黑名单，落盘缓存 2 小时（只建第一页会漏掉
// 更新较慢分类首页的老条目，如日韩首页的教师学生标签条目在该标签第二页）。
// 单次建名单预算 9 秒，没建完的下次打开列表时接着建（done 落盘），
// 漏网较多的标签排前面先建，不让首屏无限等。
var DENY_ORDER = ['教师学生', '偷窥偷拍', '御姐萝莉', '家庭乱伦', '强奸迷奸',
  '校园吃瓜', '猎奇重口', '处男处女', 'AI换脸'];
function denylist() {
  var st = loadState();
  if (st.deny.ts && Date.now() - st.deny.ts < 2 * 3600 * 1000) return st.deny.ids;
  if (!Array.isArray(st.deny.done)) st.deny.done = [];
  var host0 = st.hosts[0];
  var deadline = Date.now() + 9000;
  var units = [];
  DENY_ORDER.forEach(function (tag) { units.push(tag + ':1'); units.push(tag + ':2'); });
  for (var i = 0; i < units.length; i++) {
    var unit = units[i];
    if (st.deny.done.indexOf(unit) > -1) continue;
    var remain = deadline - Date.now();
    if (remain < 600) break;
    var parts = unit.split(':');
    try {
      var path = '/tags/' + encodeURIComponent(parts[0]) + '/' +
        (parts[1] === '2' ? 'page/2/' : '');
      var r = httpGet(host0 + path, host0 + '/', Math.min(3000, remain));
      if (r.blocked || r.status < 200 || r.status >= 300 || r.gzip) continue;
      var re = /\/vd\/(\d+)\//g;
      var m;
      var n = 0;
      while ((m = re.exec(r.body)) !== null) { st.deny.ids[m[1]] = 1; n++; }
      if (n) st.deny.done.push(unit);
    } catch (e) { /* 下次再建该页 */ }
  }
  var keys = Object.keys(st.deny.ids);
  while (keys.length > 1200) { delete st.deny.ids[keys.shift()]; }
  if (st.deny.done.length >= units.length) {
    st.deny.ts = Date.now();
    st.deny.done = [];
  }
  saveState();
  return st.deny.ids;
}

function coverUrlOf(value, base) {
  var v = clean(value);
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  try {
    var resolved = host.resolveUrl(base + '/', v);
    return /^https?:\/\//i.test(resolved) ? resolved : '';
  } catch (e) {
    return v.charAt(0) === '/' ? base + v : '';
  }
}

function toDrama(item, base) {
  var cover = coverUrlOf(item.cover, base || loadState().hosts[0]);
  var drama = {
    id: host.dramaId(item.sourceId),
    source: host.source,
    sourceId: item.sourceId,
    title: item.title,
    name: item.title,
    desc: item.desc || '',
    intro: item.desc || '',
    cover: cover,
    coverUrl: cover,
    badge: item.badge || '',
    remark: item.badge || '',
    episodeCount: 1,
    totalEpisode: 1,
    categoryName: item.categoryName || '',
    channelName: SOURCE_NAME,
    tags: item.tags || [],
    actors: [],
  };
  if (cover) {
    var st = loadState();
    st.cards[item.sourceId] = { title: item.title, cover: cover };
    var keys = Object.keys(st.cards);
    while (keys.length > 120) delete st.cards[keys.shift()];
    saveState();
  }
  return drama;
}

function parseCards(html) {
  var items = [];
  var seen = {};
  var re = /<a[^>]+href="?\/vd\/(\d+)\/"?[^>]*>([\s\S]*?)<\/a>/g;
  var m;
  while ((m = re.exec(html)) !== null && items.length < 80) {
    var sid = m[1];
    if (seen[sid]) continue;
    var inner = m[2];
    var coverM = inner.match(/data-src="?([^"\s>]+)/) || inner.match(/<img[^>]+src="?([^"\s>]+)/);
    var titleM = inner.match(/card-title[^>]*>([^<]+)</) || inner.match(/alt="?([^">]+)/);
    var title = clean(titleM ? titleM[1] : '');
    if (!title) continue;
    seen[sid] = true;
    items.push({ sourceId: sid, title: title, cover: coverM ? coverM[1] : '' });
  }
  return items;
}

function categoryOf(category) {
  var key = category;
  if (key && typeof key === 'object') key = key.id || key.name || '';
  key = String(key == null ? '' : key).trim();
  if (!key || key === '全部' || key === 'all') return CATEGORIES[0];
  for (var i = 0; i < CATEGORIES.length; i++) {
    if (CATEGORIES[i].id === key || CATEGORIES[i].name === key) return CATEGORIES[i];
  }
  return CATEGORIES[0];
}
function validCategory(category) {
  if (category == null || category === '') return true;
  var key = category;
  if (key && typeof key === 'object') key = key.id || key.name || '';
  key = String(key).trim();
  if (!key || key === '全部' || key === 'all') return true;
  return CATEGORIES.some(function (c) { return c.id === key || c.name === key; });
}

function attr(html, name) {
  var m = html.match(new RegExp(name + '="?([^"\\s>]+)'));
  return m ? decodeEntities(m[1]) : '';
}
function parseDetail(html, sid, base) {
  var titleM = html.match(/text-lg font-bold[^>]*>([^<]+)</) || html.match(/<title>([^<]+)</);
  var title = clean(titleM ? titleM[1] : '').replace(/\s*-\s*Lvmao影院.*$/, '');
  var badges = [];
  var re = /class="?tag-badge"?[^>]*>([^<]+)</g;
  var m;
  while ((m = re.exec(html)) !== null) {
    var b = clean(m[1]);
    if (b && badges.indexOf(b) < 0) badges.push(b);
  }
  var mp4File = attr(html, 'data-mp4');
  var dlBase = attr(html, 'data-dl-base');
  return {
    title: title,
    badges: badges,
    cover: attr(html, 'data-poster'),
    m3u8: attr(html, 'data-m3u8'),
    mp4: mp4File && dlBase ? dlBase + mp4File : '',
    base: base,
    sid: sid,
  };
}
function fetchDetail(sid) {
  var got = fetchPath('/vd/' + sid + '/', function (h) {
    return h.indexOf('data-m3u8') > -1 || h.indexOf('data-mp4') > -1;
  });
  return parseDetail(got.body, sid, got.host);
}

module.exports = {
  validCategory: validCategory,

  categories: function () {
    return CATEGORIES.map(function (c) { return { id: c.id, name: c.name }; });
  },

  catalogPage: function (page, category) {
    var p = Math.max(1, parseInt(page, 10) || 1);
    var cat = categoryOf(category);
    if (cat.id === 'list:latest' && p > 1) return { items: [], hasMore: false };
    var path = cat.path + (p > 1 ? 'page/' + p + '/' : '');
    var got;
    try {
      got = fetchPath(path, function (h) { return h.indexOf('/vd/') > -1; });
    } catch (e) {
      return { items: [], hasMore: false };
    }
    var deny = denylist();
    var items = parseCards(got.body).filter(function (it) {
      return !deny[it.sourceId] && !isBlocked(it.title, []);
    }).map(function (it) {
      it.categoryName = cat.name;
      it.badge = cat.name;
      return toDrama(it, got.host);
    });
    var hasMore = cat.id !== 'list:latest' &&
      got.body.indexOf('page/' + (p + 1) + '/') > -1;
    return { items: items, hasMore: hasMore };
  },

  search: function (page, query) {
    var q = String(query || '').trim();
    if (!q) return { items: [], hasMore: false };
    var p = Math.max(1, parseInt(page, 10) || 1);
    var path = '/api/search/video?keyword=' + encodeURIComponent(q) + '&page=' + p;
    var got;
    try {
      got = fetchPath(path, function (h) { return h.indexOf('"code"') > -1; });
    } catch (e) {
      return { items: [], hasMore: false };
    }
    var data;
    try { data = JSON.parse(got.body); } catch (e) { return { items: [], hasMore: false }; }
    var d = (data && data.data) || {};
    var list = Array.isArray(d.list) ? d.list : [];
    var deny = loadState().deny.ids;
    var items = list.filter(function (it) {
      return it && /^\d+$/.test(String(it.id)) && !deny[String(it.id)] &&
        !isBlocked(it.title, it.tags);
    }).map(function (it) {
      return toDrama({
        sourceId: String(it.id),
        title: clean(it.title || ''),
        cover: it.litpic || '',
        categoryName: clean(it.typename || ''),
        badge: clean(it.typename || ''),
        tags: Array.isArray(it.tags) ? it.tags : [],
      }, got.host);
    });
    return { items: items, hasMore: p < (parseInt(d.total_pages, 10) || 1) };
  },

  detail: function (sourceId) {
    var sid = String(sourceId || '').trim();
    if (!/^\d+$/.test(sid) || sid === '0') {
      throw new Error(SOURCE_NAME + '影片 ID 无效，请返回列表刷新');
    }
    if (loadState().deny.ids[sid]) throw new Error('该内容属于不提供的分类，请换一篇');
    var info = fetchDetail(sid);
    if (isBlocked(info.title, info.badges)) {
      var st = loadState();
      st.deny.ids[sid] = 1;
      saveState();
      throw new Error('该内容属于不提供的分类，请换一篇');
    }
    if (!info.m3u8 && !info.mp4) throw new Error(SOURCE_NAME + '未找到播放地址，请刷新重试');
    var saved = loadState().cards[sid] || {};
    var title = info.title || saved.title || sid;
    var desc = info.badges.join(' · ');
    var drama = toDrama({
      sourceId: sid,
      title: title,
      cover: info.cover || saved.cover || '',
      desc: desc,
      categoryName: info.badges.length ? info.badges[0] : '',
      badge: info.badges.length ? info.badges[0] : '',
      tags: info.badges.slice(1),
    }, info.base);
    var chapters = [{
      id: host.chapterId(sid, '1'),
      source: host.source,
      title: '正片',
      currentEpisode: 1,
      videoUrl: JSON.stringify({ m3u8: info.m3u8, mp4: info.mp4 }),
      pageUrl: info.base + '/vd/' + sid + '/',
      referer: info.base + '/',
    }];
    return { drama: drama, chapters: chapters };
  },

  resolveMedia: function (task) {
    var chapter = (task && task.chapter) || {};
    var videoUrl = String(chapter.videoUrl || '');
    var pageUrl = String(chapter.pageUrl || '');
    var m3u8 = '';
    var mp4 = '';
    var base = loadState().hosts[0];
    if (/^https?:\/\//i.test(videoUrl)) {
      if (/\.m3u8(?:$|[?#&])/i.test(videoUrl)) m3u8 = videoUrl; else mp4 = videoUrl;
    } else {
      try {
        var info = JSON.parse(videoUrl);
        m3u8 = info.m3u8 || '';
        mp4 = info.mp4 || '';
      } catch (e) { /* 下面按详情页重取 */ }
    }
    var sidM = (pageUrl + ' ' + videoUrl).match(/\/vd\/(\d+)\//);
    if (!m3u8 && !mp4) {
      if (!sidM) throw new Error('无法识别播放页，请刷新详情');
      var detail = fetchDetail(sidM[1]);
      if (isBlocked(detail.title, detail.badges)) {
        throw new Error('该内容属于不提供的分类，请换一篇');
      }
      m3u8 = detail.m3u8;
      mp4 = detail.mp4;
      base = detail.base;
    }
    var referer = sidM ? base + '/vd/' + sidM[1] + '/' : base + '/';
    var url = m3u8 || mp4;
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + '播放地址无效，请刷新详情');
    return {
      url: url,
      type: m3u8 ? 'hls' : undefined,
      referer: referer,
      headers: { Referer: referer, 'User-Agent': UA },
      parser: false,
    };
  },
};
