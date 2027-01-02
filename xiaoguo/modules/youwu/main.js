// 尤物百科 — 小果影视站源模块（模块 API 1）
// Typecho 结构：/page/{p}/、/category/{slug}/page/{p}/、/author/{id}/page/{p}/、
// /posts/search/{kw}/page/{p}/、/archives/{id}/。详情播放脚本 packer 打包，
// 解包得 /api/player/{token}/{ts}，再解包响应得 m3u8（站内 api.php 清单，
// 分片/密钥 cloudfront）。线路：big.zkdmig.com + cloudfront 备用 + u5book.com 永久，
// 全挂抓发布页 u5book17.com -> 回家的路 ybml 解析最新/备用/永久地址自动换线。
// 分类：最新+7 分类+UP主专栏（写源作者表，敏感名过滤）；无成类敏感分类，
// 敏感标题在列表/搜索阶段过滤、详情拒绝兜底。
// 封面笔盒写法：cover/coverUrl 同一 http 直链（站内 /og/img/ 正规 JPEG），
// 不预抓、不声明 cover。详情简介显示更新日期。

const SOURCE_NAME = "尤物百科";
const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const DEFAULT_HOSTS = [
  "https://big.zkdmig.com",
  "https://d36dd4dzj5s9up.cloudfront.net",
  "https://u5book.com",
];
const PUBLISH = "https://u5book17.com";
const BASE_CATS = [
  ["latest", "最新推荐"], ["twitter", "推特"], ["onlyfans", "onlyfans"],
  ["tangxin", "糖心vlog"], ["madou", "麻豆女神"], ["duanju", "尤物短剧"],
  ["hunjian", "尤物混剪"], ["chigua", "尤物吃瓜"],
];
const AUTHORS = [["3", "小小绘 (2284粉)"], ["595", "Velevt8800 (1836粉)"], ["657", "小野整活部 (802粉)"], ["372", "季雨 (1930粉)"], ["14", "困困狗 (2239粉)"], ["160", "林婉婉 (505粉)"], ["18512", "凉仔 (306粉)"], ["24", "元元 (205粉)"], ["635", "纲手 (681粉)"], ["636", "热宝 (636粉)"], ["300", "九九橙 (1642粉)"], ["367", "咬耳朵 (376粉)"], ["672", "美奈 (598粉)"], ["274", "徐婉 (918粉)"], ["272", "nide xiaogou (587粉)"], ["12442", "坏小狗 (310粉)"], ["5", "小野猫kiki (1540粉)"], ["707", "嘿嘿蝴蝶 (104粉)"], ["17193", "曾强 (69粉)"], ["478", "一个ren (545粉)"], ["62", "cocopie (451粉)"], ["8", "懒懒猪 (794粉)"], ["1416", "小月喵 (288粉)"], ["7", "NPXVIP (1328粉)"], ["575", "一只顶美 (1230粉)"], ["6", "是小桃呢 (1211粉)"], ["201", "跳跳羊 (1303粉)"], ["4", "兔崽爱喷水 (425粉)"], ["1289", "尤物合集 (353粉)"], ["709", "桃乃沐香奈 (246粉)"], ["46", "莎弥拉 (303粉)"], ["712", "白虎喵 (482粉)"], ["192", "星野兔 (457粉)"], ["33", "全世界最好的酒 (204粉)"], ["58", "linjianvhai (374粉)"], ["593", "梓怡学妹 (464粉)"], ["1", "噗噗 (1153粉)"], ["11", "悠宝三岁 (481粉)"], ["48", "宅小咪 (173粉)"], ["693", "我是你的小猫啊 (73粉)"], ["28264", "尤物瓜哥 (335粉)"], ["1237", "kuzu_v0 (114粉)"], ["12", "小狗pro (569粉)"], ["159", "情深叉喔 (806粉)"], ["732", "温温兔 (245粉)"], ["26", "干干小鱼干 (220粉)"], ["606", "小远ovo (653粉)"], ["54", "是皂皂呀 (178粉)"], ["31145", "Zhen祯 (196粉)"], ["20", "肥嘟嘟右门卫 (223粉)"], ["83", "许愿 (153粉)"], ["626", "黑宫 (123粉)"], ["11515", "muchitinasub (246粉)"], ["368", "深情叉喔 (240粉)"], ["117", "辛尤里 (752粉)"], ["82", "Miuzxc (523粉)"], ["176", "菜菜最花 (89粉)"], ["11341", "阿九儿baby (56粉)"], ["858", "snpsdpyx (75粉)"], ["565", "短发加禾 (258粉)"], ["204", "三岁小宝宝 (237粉)"], ["188", "小Q小K (208粉)"], ["17192", "manekinekoluvu (234粉)"], ["18843", "夏次健 (140粉)"], ["15", "软软是小猪 (81粉)"], ["655", "玫瑰 (36粉)"], ["245", "Abiutmm (167粉)"], ["18184", "黑尾酱 (53粉)"], ["24557", "ICICIS (101粉)"], ["28", "小美miyoki (416粉)"], ["7383", "醋溜老师 (300粉)"], ["637", "Ellie (142粉)"], ["63538", "小狗比比 (70粉)"], ["200", "猫猫碎冰冰 (1084粉)"], ["75", "台北娜娜 (1034粉)"], ["70", "夏晴子 (154粉)"], ["22879", "伊藤诚 (186粉)"], ["37901", "SelenS (95粉)"], ["673", "姚曼川 (284粉)"], ["156", "鳗鱼烧 (231粉)"], ["867", "柚子猫 (282粉)"], ["853", "口巾sang (160粉)"], ["687", "Chloe (154粉)"], ["68", "菜菜不菜 (191粉)"], ["170", "兮兮baby (123粉)"], ["5152", "nidexiaogou (336粉)"], ["189", "小欣奈 (500粉)"], ["11356", "韩善月 (289粉)"], ["1395", "asialynn (81粉)"], ["191", "揉月 (109粉)"], ["670", "Hime_tsu (134粉)"], ["573", "黄玲奈 (40粉)"], ["20703", "瑶瑶又失眠了 (46粉)"], ["276", "菠萝啤beer (440粉)"], ["7884", "奶妹 (79粉)"], ["18", "兔宝大人 (156粉)"], ["42031", "Gattouz (35粉)"], ["596", "肉臀果儿 (244粉)"], ["691", "唐伯虎 (435粉)"], ["9", "犬九 (421粉)"], ["362", "jennie洁妮 (227粉)"], ["22959", "LINLIN_CPP (178粉)"], ["88056", "金币崽 (36粉)"], ["42077", "尤物短剧 (674粉)"], ["814", "room103 (222粉)"], ["744", "Kitty (236粉)"], ["169", "兔美酱 (261粉)"], ["66", "柚子 (52粉)"], ["320", "namprikk (54粉)"], ["782", "默默酱 (23粉)"], ["31", "奶凶大人 (180粉)"], ["629", "小二先生 (58粉)"], ["244", "捅主任 (607粉)"], ["88", "狐不妖 (228粉)"], ["733", "yaya (138粉)"], ["50", "桔梗 (126粉)"], ["63513", "xiaoxiababy (36粉)"], ["49", "鸡教练 (149粉)"], ["7876", "lovechuu (249粉)"], ["17", "洛宝 (192粉)"], ["785", "醋溜醋溜 (19粉)"], ["621", "jenny pinky (44粉)"], ["7898", "情场花蝴蝶 (142粉)"], ["275", "苏小涵 (225粉)"], ["363", "沉芯语 (33粉)"], ["13961", "RoseWu (334粉)"], ["16", "饼饼大王 (112粉)"], ["168", "饼干姐姐 (714粉)"], ["623", "工藤静香 (105粉)"], ["1439", "辞宝 (67粉)"], ["205", "爹咪 (196粉)"], ["364", "九条南无 (95粉)"], ["18197", "小羊爱吃草 (264粉)"], ["16517", "香月怜 (90粉)"], ["298", "欣欣子 (73粉)"], ["85", "王zu贤 (58粉)"], ["71", "苏畅 (230粉)"], ["3642", "九烟桃桃 (86粉)"], ["56", "呆呆萝 (103粉)"], ["158", "nina小蜜桃 (123粉)"], ["20460", "一杆钢枪 (26粉)"], ["22063", "姬子猫 (146粉)"], ["863", "默默是olive呀 (50粉)"], ["19470", "KpKpR (112粉)"], ["64", "露露 (34粉)"], ["549", "svj798ds (232粉)"], ["22060", "YoShiE冰块 (120粉)"], ["36724", "Luckybaby (45粉)"], ["1259", "yoyo (31粉)"], ["86", "小鸢宝宝 (137粉)"], ["46430", "高乔尤美 (44粉)"], ["14664", "qingyueyue (34粉)"], ["14960", "沅沅 (44粉)"], ["37897", "Yamisung (45粉)"], ["21041", "一条肌肉狗 (160粉)"], ["72", "桥本香菜 (490粉)"], ["475", "小小桃 (177粉)"], ["16884", "ssrpeach (47粉)"], ["2", "玉米 (115粉)"], ["47", "铃木美咲 (90粉)"], ["27", "你的KK (71粉)"], ["649", "和爱 (35粉)"], ["280", "yunatamago_zz (91粉)"], ["175", "嫩小兔 (101粉)"], ["39040", "仙仙桃 (72粉)"], ["37677", "AmGia (33粉)"], ["15944", "Gattouz0 (65粉)"], ["29", "孙禾颐 (677粉)"], ["16509", "kaori_xoxo (54粉)"], ["11391", "艾希 (199粉)"], ["620", "Make性专家 (33粉)"], ["658", "易鸣夫妻 (40粉)"], ["254", "bbyelalin (17粉)"], ["155", "小米粥 (57粉)"], ["171", "菠萝包 (107粉)"], ["758", "yui (19粉)"], ["190", "爱吃雪糕 (72粉)"], ["706", "斑斑 (56粉)"], ["22", "一口白桃七 (65粉)"], ["862", "萌崽儿 (65粉)"], ["27257", "雪狐 (24粉)"], ["1402", "meriochan (69粉)"], ["53", "白日梦想鸭 (60粉)"], ["1061", "林千夜 (39粉)"], ["360", "下面有根棒棒糖 (125粉)"], ["13", "沈思缪 (341粉)"], ["654", "黑猫露娜酱 (121粉)"], ["854", "奶酪 (32粉)"], ["81", "米胡桃 (238粉)"], ["669", "AlinaMei (23粉)"], ["476", "小羊妹妹 (49粉)"], ["26307", "Sexy_Yuki (94粉)"], ["16349", "月野兔 (61粉)"], ["1216", "潘潘 (143粉)"], ["57", "饱饱咪 (53粉)"], ["534", "顶级碧螺春 (95粉)"], ["22970", "铃木奈雪 (105粉)"], ["16878", "Dainty Wilder (74粉)"], ["47474", "Sherry_niko (67粉)"], ["18183", "冉冉学姐 (131粉)"], ["38187", "露娜妈妈 (30粉)"], ["708", "蓝色浪漫 (15粉)"], ["1018", "西野加奈 (230粉)"], ["246", "周慕云 (47粉)"], ["16895", "pittyswg (14粉)"], ["1396", "meriolchan (144粉)"], ["173", "白日梦想家 (28粉)"], ["80", "一颗甜桃 (76粉)"], ["12501", "Deerlong (109粉)"], ["40552", "母狗俱乐部 (36粉)"], ["47472", "烈 (39粉)"], ["690", "美杜莎 (68粉)"], ["12460", "Himetsu (78粉)"], ["174", "喵叽小糯 (173粉)"], ["203", "创可贴贴 (260粉)"], ["52", "Kittyxkum (334粉)"], ["813", "kitty2002102 (13粉)"], ["86006", "萌宅卡 (33粉)"], ["730", "andmlove (112粉)"], ["1022", "宋雨川 (48粉)"], ["18824", "babysexnitynine (40粉)"], ["743", "极限反差团 (17粉)"], ["14952", "蜡笔甜心 (126粉)"], ["16511", "yuumeilyn (105粉)"], ["13970", "砂糖 (59粉)"], ["4125", "纯纯是纯爱 (28粉)"], ["15826", "Dom深渊 (69粉)"], ["23664", "Big烟枪 (76粉)"], ["69", "李蓉蓉 (44粉)"], ["8526", "DUDU (38粉)"], ["269", "汐梦瑶 (197粉)"], ["32", "御梦子 (284粉)"], ["18841", "汉生 (65粉)"], ["1246", "玩偶姐姐 (387粉)"], ["1176", "李露丝 (47粉)"], ["91370", "LuckyDog77 (6粉)"], ["16513", "TWIN双胞胎 (52粉)"], ["692", "微微安 (24粉)"], ["1411", "蜜汁猫裘 (14粉)"], ["1177", "北野爱 (60粉)"], ["73", "明纱芽衣 (28粉)"], ["299", "浵卡 (46粉)"], ["656", "夏水水 (18粉)"], ["10280", "小兔牙 (27粉)"], ["400", "温凉 (30粉)"], ["29133", "Azu (14粉)"], ["23985", "小千 (74粉)"], ["369", "yurinslittlepeach (19粉)"], ["314", "优娜 (42粉)"], ["7391", "好大的爆米花 (26粉)"], ["634", "ruthlee (25粉)"], ["20455", "highsstn (102粉)"], ["16512", "naomiiichannel (58粉)"], ["742", "恩凯 (12粉)"], ["161", "妍熙 (18粉)"], ["713", "miuzxc (25粉)"]];
const TITLE_BLOCK = /偷拍|探花|学生|校园|萝莉|乱伦|迷奸|强奸|下药|破处|未成年|私拍|泄密|处女|少女|幼女|初中|高中|小学|母子|父女|兄妹|姐弟|师生|猎奇|重口|换脸|厕拍|学妹/;
const CATEGORIES = BASE_CATS.map(([id, name]) => ({ id, name }))
  .concat(AUTHORS.filter((a) => !TITLE_BLOCK.test(a[1]))
    .map((a) => ({ id: "author:" + a[0], name: "UP·" + a[1].replace(/\s*\(\d+粉\)\s*$/, "") })));

function truncate(text, limit) {
  const s = String(text == null ? "" : text).trim();
  const chars = Array.from(s);
  return chars.length <= limit ? s : chars.slice(0, limit).join("") + "…";
}
function clean(s) {
  let t = String(s == null ? "" : s);
  for (let i = 0; i < 2; i++) {
    t = t.replace(/&#(\d+);/g, (m, n) => { try { return String.fromCodePoint(Number(n)); } catch (e) { return m; } })
      .replace(/&#x([0-9a-fA-F]+);/g, (m, n) => { try { return String.fromCodePoint(parseInt(n, 16)); } catch (e) { return m; } });
  }
  return t.replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim();
}

let stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  let s = {};
  try { const raw = host.loadState("state"); if (raw) s = JSON.parse(raw) || {}; } catch (e) {}
  const hosts = Array.isArray(s.hosts) && s.hosts.length && typeof s.hosts[0] === "string" ? s.hosts : DEFAULT_HOSTS.slice();
  stateCache = { hosts, cards: s.cards && typeof s.cards === "object" ? s.cards : {} };
  return stateCache;
}
function saveState() { try { host.saveState("state", JSON.stringify(stateCache)); } catch (e) {} }

function httpGetRaw(url, referer, timeoutMs) {
  const headers = { "User-Agent": UA, Accept: "*/*", "Accept-Encoding": "identity" };
  if (referer) headers.Referer = referer;
  const res = host.fetch({ method: "GET", url, headers, followRedirects: true, timeoutMs: timeoutMs || 7000 });
  const body = res && res.body != null ? String(res.body) : "";
  const status = res && typeof res.status === "number" ? res.status : 0;
  const gzip = body.length > 2 && body.charCodeAt(0) === 0x1f && body.charCodeAt(1) === 0x8b;
  return { body, status, blocked: !!(res && res.blocked), gzip };
}

function discoverHosts(deadline) {
  const found = [];
  const add = (u) => { u = String(u || "").replace(/\/$/, ""); if (u && found.indexOf(u) < 0) found.push(u); };
  const parseYbml = (html) => {
    const re = /(?:最新地址|备用地址|永久地址)[^h]{0,20}(https:\/\/[a-z0-9.-]+)/g;
    let m; while ((m = re.exec(html)) !== null) add(m[1]);
  };
  // 发布页 -> 回家的路 -> 最新/备用/永久地址
  try {
    if (Date.now() < deadline) {
      const r = httpGetRaw(PUBLISH + "/", PUBLISH + "/", 5000);
      if (!r.blocked && r.status >= 200 && r.status < 300) {
        const m = /https:\\?\/\\?\/u5book\.com\\?\/ybml/.exec(r.body);
        const ybml = m ? "https://u5book.com/ybml" : null;
        if (ybml && Date.now() < deadline) {
          const r2 = httpGetRaw(ybml, PUBLISH + "/", 5000);
          if (!r2.blocked && r2.status >= 200 && r2.status < 300) parseYbml(r2.body);
        }
        const re2 = /https:\/\/[a-z0-9]+\.cloudfront\.net/g; let m2;
        while ((m2 = re2.exec(r.body)) !== null) add(m2[0]);
      }
    }
  } catch (e) {}
  if (!found.length) {
    for (const h of DEFAULT_HOSTS) {
      if (Date.now() > deadline) break;
      try {
        const r = httpGetRaw(h + "/ybml", h + "/", 5000);
        if (!r.blocked && r.status >= 200 && r.status < 300) { parseYbml(r.body); if (found.length) break; }
      } catch (e) {}
    }
  }
  return found.slice(0, 3);
}

function fetchPage(path, validate) {
  const st = loadState();
  const diag = []; const tried = {};
  const deadline = Date.now() + 14000;
  const attempt = (hosts) => {
    for (const h of hosts) {
      if (tried[h] || Date.now() > deadline) continue;
      tried[h] = 1;
      const variants = [h + path, h + path + (path.indexOf("?") > -1 ? "&" : "?") + "_=" + Date.now()];
      for (let vi = 0; vi < variants.length; vi++) {
        if (Date.now() > deadline) break;
        try {
          const r = httpGetRaw(variants[vi], h + "/", 7000);
          const ok = !r.blocked && r.status >= 200 && r.status < 300 && !r.gzip &&
            r.body.length > 1000 && (!validate || validate(r.body));
          diag.push((vi ? "bust" : "std") + ":" + (r.blocked ? "blocked" : r.status) + "/" + r.body.length + (r.gzip ? "/gzip" : ""));
          if (ok) {
            if (st.hosts[0] !== h) { st.hosts = [h].concat(st.hosts.filter((x) => x !== h)); saveState(); }
            return { host: h, html: r.body };
          }
          if (!r.gzip && r.status >= 200 && r.status < 300) break;
        } catch (e) { diag.push("err-" + String(e && e.name || "Error")); }
      }
    }
    return null;
  };
  let got = attempt(st.hosts);
  if (!got && Date.now() < deadline) {
    const fresh = discoverHosts(deadline);
    if (fresh.length) {
      st.hosts = fresh.concat(st.hosts.filter((x) => fresh.indexOf(x) < 0));
      saveState();
      got = attempt(fresh);
    }
  }
  if (!got) throw new Error(SOURCE_NAME + "站点打不开 [" + diag.join(" ") + "]");
  return got;
}

function formatPoster(raw, siteHost) {
  let url = String(raw || "").trim().replace(/&amp;/g, "&");
  if (!url) return "";
  if (url.indexOf("//") === 0) url = "https:" + url;
  else if (url.charAt(0) === "/") url = siteHost + url;
  if (!/^https?:\/\//i.test(url)) return "";
  const pm = /[?&]p=([^&]+)/.exec(url);
  if (url.indexOf("/og/img") > -1 && pm && pm[1]) {
    let dec = pm[1]; try { dec = decodeURIComponent(pm[1]); } catch (e) {}
    return siteHost + "/og/img/?p=" + encodeURIComponent(dec);
  }
  const um = /^https?:\/\/[^/]+(\/upload_[^?#]+)/.exec(url);
  if (um && um[1]) return siteHost + "/og/img/?p=" + encodeURIComponent(um[1]);
  return url;
}

function parseList(html, siteHost) {
  const items = []; const seen = {};
  const cleanHtml = html.replace(/<script[^>]*ld\+json[^>]*>[\s\S]*?<\/script>/gi, "");
  const blocks = cleanHtml.split(/<li[^>]*post-list-item[^>]*>/i);
  for (let i = 1; i < blocks.length; i++) {
    const b = blocks[i].split(/<\/li>/i)[0];
    const idM = /\/archives\/(\d+)\//.exec(b);
    if (!idM || seen[idM[1]]) continue;
    const h2 = /<h2[^>]*>([\s\S]{1,300}?)<\/h2>/i.exec(b) ||
      /<h3[^>]*>([\s\S]{1,300}?)<\/h3>/i.exec(b);
    let title = h2 ? clean(h2[1]) : "";
    if (!title) { const alt = /alt="([^"]{1,300})"/i.exec(b); title = alt ? clean(alt[1]) : ""; }
    if (!title || TITLE_BLOCK.test(title)) continue;
    seen[idM[1]] = 1;
    const ds = /data-src="(https?:\/\/[^"]+)"/i.exec(b) || /src="(https?:\/\/[^"]+)"/i.exec(b);
    const tm = /<time[^>]*(?:datetime|datatime)="(\d{4}-\d{2}-\d{2})/i.exec(b) ||
      /(\d{4})年(\d{1,2})月(\d{1,2})日/.exec(b);
    let date = "";
    if (tm) date = tm[2] ? tm[1] + "-" + ("0" + tm[2]).slice(-2) + "-" + ("0" + tm[3]).slice(-2) : tm[1];
    items.push({ vid: idM[1], title, cover: formatPoster(ds ? ds[1] : "", siteHost), date });
  }
  return items;
}

function coverUrlOf(value, pageUrl) {
  if (typeof value !== "string" || value.trim() === "") return "";
  let resolved;
  try { resolved = host.resolveUrl(pageUrl, value.trim()); } catch (e) { return ""; }
  return /^https?:\/\//i.test(resolved) ? resolved : "";
}

function itemToDrama(it, categoryName, siteHost) {
  const cover = coverUrlOf(it.cover, siteHost + "/");
  const drama = {
    id: host.dramaId(it.vid), source: host.source, sourceId: it.vid,
    title: truncate(it.title, 512), name: truncate(it.title, 512),
    desc: "", intro: "", cover, coverUrl: cover,
    channelName: SOURCE_NAME, categoryName: categoryName || "",
    remark: it.date || "", totalEpisode: 1,
  };
  if (cover) {
    const st = loadState();
    st.cards[it.vid] = { title: drama.title, cover, date: it.date || "" };
    const keys = Object.keys(st.cards);
    if (keys.length > 120) delete st.cards[keys[0]];
    saveState();
  }
  return drama;
}

function listPath(cat, p) {
  if (cat.id === "latest") return p <= 1 ? "/" : "/page/" + p + "/";
  if (cat.id.indexOf("author:") === 0) {
    const aid = cat.id.slice(7);
    return p <= 1 ? "/author/" + aid + "/" : "/author/" + aid + "/page/" + p + "/";
  }
  return p <= 1 ? "/category/" + cat.id + "/" : "/category/" + cat.id + "/page/" + p + "/";
}

function validCategory(category) {
  if (category == null || category === "") return true;
  let key = category;
  if (key && typeof key === "object") key = key.id || key.name || "";
  key = String(key).trim();
  if (key === "全部" || key === "all") return true;
  return CATEGORIES.some((c) => c.id === key || c.name === key);
}

// packer 解包（同写源 unpack_packer）
function unpackPacker(src) {
  const text = String(src || "");
  const m = /\}\('([\s\S]*)',(\d+),(\d+),'([\s\S]*)'\.split\('\|'\)/.exec(text);
  if (!m) return "";
  let payload = m[1];
  const radix = Number(m[2]), count = Number(m[3]), keywords = m[4].split("|");
  const encodeBase = (n) => n < radix
    ? (n < 10 ? String(n) : String.fromCharCode(n + 87))
    : encodeBase(Math.floor(n / radix)) + encodeBase(n % radix);
  const table = {};
  for (let i = count - 1; i >= 0; i--) {
    const key = encodeBase(i);
    table[key] = keywords[i] ? keywords[i] : key;
  }
  payload = payload.replace(/\\\\/g, "\\").replace(/\\"/g, '"').replace(/\\'/g, "'");
  return payload.replace(/[A-Za-z0-9_]+/g, (w) => table[w] || w);
}

function extractTokens(html) {
  const tokens = []; const seen = {};
  const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    if (m[1].indexOf("eval(function(p,a,c,k,e,d)") < 0) continue;
    const tm = /\/api\/player\/([A-Za-z0-9_-]+)\//.exec(unpackPacker(m[1]));
    if (tm && !seen[tm[1]]) { seen[tm[1]] = 1; tokens.push(tm[1]); }
  }
  return tokens;
}

function episodeTitles(html) {
  const out = [];
  const re = /id="youwu-player-shell-([0-9a-z]+)"/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const seg = html.slice(Math.max(0, m.index - 4000), m.index);
    let last = "";
    const hre = /<h2[^>]*>([\s\S]{1,200}?)<\/h2>/gi; let hm;
    while ((hm = hre.exec(seg)) !== null) last = clean(hm[1]);
    out.push(last);
  }
  return out;
}

function parseDetail(html, siteHost) {
  const h1 = /<h1[^>]*>([\s\S]{1,300}?)<\/h1>/i.exec(html);
  let title = h1 ? clean(h1[1]) : "";
  if (!title) {
    const og = /property="og:title" content="([^"]+)"/i.exec(html);
    title = og ? clean(og[1]) : "";
  }
  const tm = /<time[^>]*(?:datatime|datetime)="(\d{4}-\d{2}-\d{2})/i.exec(html);
  const ogImg = /property="og:image" content="([^"]+)"/i.exec(html);
  let cover = "";
  if (ogImg && ogImg[1] && ogImg[1].indexOf("social-default") < 0) cover = formatPoster(ogImg[1], siteHost);
  if (!cover) {
    const ds = /data-src="(https?:\/\/[^"]+)"/i.exec(html.replace(/<script[^>]*ld\+json[^>]*>[\s\S]*?<\/script>/gi, ""));
    if (ds) cover = formatPoster(ds[1], siteHost);
  }
  const dm = /name="description" content="([^"]*)"/i.exec(html) ||
    /property="og:description" content="([^"]*)"/i.exec(html);
  return {
    title, date: tm ? tm[1] : "", cover,
    desc: dm ? clean(dm[1]) : "",
    tokens: extractTokens(html), epTitles: episodeTitles(html),
  };
}

module.exports = {
  validCategory,
  categories() { return CATEGORIES.map((c) => ({ id: c.id, name: c.name })); },

  catalogPage(page, category) {
    const p = Math.max(1, Number(page) || 1);
    let key = category;
    if (key && typeof key === "object") key = key.id || key.name || "";
    key = String(key == null ? "" : key).trim();
    const cat = CATEGORIES.filter((c) => c.id === key || c.name === key)[0] || CATEGORIES[0];
    try {
      const got = fetchPage(listPath(cat, p), (h) => h.indexOf("/archives/") > -1);
      const items = parseList(got.html, got.host);
      return { items: items.map((it) => itemToDrama(it, cat.name, got.host)), hasMore: items.length >= 8 };
    } catch (e) {
      return { items: [], hasMore: false };
    }
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw || TITLE_BLOCK.test(kw)) return { items: [], hasMore: false };
    const p = Math.max(1, Number(page) || 1);
    const path = "/posts/search/" + encodeURIComponent(kw) + "/" + (p > 1 ? "page/" + p + "/" : "");
    try {
      const got = fetchPage(path, (h) => h.indexOf("/archives/") > -1);
      const items = parseList(got.html, got.host);
      return { items: items.map((it) => itemToDrama(it, "", got.host)), hasMore: items.length >= 8 };
    } catch (e) { return { items: [], hasMore: false }; }
  },

  detail(sourceId) {
    const sid = String(sourceId || "").trim();
    if (!/^\d+$/.test(sid) || sid === "0") throw new Error(SOURCE_NAME + "影片 ID 无效，请返回列表刷新");
    const page = fetchPage("/archives/" + sid + "/", (h) => h.indexOf("youwu-player-shell") > -1 || h.indexOf("/api/player/") > -1 || h.indexOf("eval(function(p,a,c,k,e,d)") > -1);
    const info = parseDetail(page.html, page.host);
    if (TITLE_BLOCK.test(info.title)) throw new Error("该内容属于不提供的分类，请换一篇");
    if (!info.tokens.length) throw new Error(SOURCE_NAME + "未找到播放地址，请刷新重试");
    const saved = loadState().cards[sid];
    const title = info.title || (saved && saved.title) || sid;
    const date = info.date || (saved && saved.date) || "";
    const cover = coverUrlOf(info.cover || (saved && saved.cover) || "", page.host + "/");
    const chapters = info.tokens.map((tok, i) => ({
      id: host.chapterId(sid, String(i)), source: host.source,
      title: info.epTitles[i] || (info.tokens.length > 1 ? "第" + (i + 1) + "集" : "正片"),
      currentEpisode: i + 1,
      videoUrl: "youwu:" + sid + ":" + i,
      pageUrl: page.host + "/archives/" + sid + "/", referer: page.host + "/",
    }));
    const desc = (date ? "更新：" + date + "\n" : "") + info.desc;
    const drama = {
      id: host.dramaId(sid), source: host.source, sourceId: sid,
      title: truncate(title, 512), name: truncate(title, 512),
      desc, intro: desc, cover, coverUrl: cover,
      channelName: SOURCE_NAME, categoryName: "", remark: date,
      totalEpisode: chapters.length, episodeCount: chapters.length,
    };
    return { drama, chapters };
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    const url0 = String(chapter.videoUrl || "");
    if (url0.indexOf("youwu:") !== 0) throw new Error(SOURCE_NAME + "播放参数无效，请刷新详情");
    const parts = url0.split(":");
    const sid = parts[1], idx = Number(parts[2]) || 0;
    const page = fetchPage("/archives/" + sid + "/", (h) => h.indexOf("eval(function(p,a,c,k,e,d)") > -1);
    const tokens = extractTokens(page.html);
    if (!tokens.length) throw new Error(SOURCE_NAME + "未找到播放地址，请刷新重试");
    const token = tokens[idx < tokens.length ? idx : 0];
    const ts = Math.floor(Date.now() / 2000);
    let videoUrl = "";
    for (let attempt = 0; attempt < 2 && !videoUrl; attempt++) {
      try {
        const r = httpGetRaw(page.host + "/api/player/" + token + "/" + (ts + attempt), page.host + "/", 7000);
        if (r.blocked || r.status < 200 || r.status >= 300) continue;
        const up = unpackPacker(r.body);
        const vm = /"video"\s*:\s*\{[\s\S]{0,400}?"url"\s*:\s*"([^"]+)"/.exec(up) ||
          /"(https?:[^"]*?\.m3u8[^"]*)"/.exec(up);
        if (vm && vm[1]) videoUrl = vm[1].replace(/\\+\//g, "/").replace(/&amp;/g, "&");
      } catch (e) {}
    }
    if (!/^https?:\/\//i.test(videoUrl)) throw new Error(SOURCE_NAME + "播放地址取不到，请刷新重试");
    return {
      url: videoUrl,
      type: /\.m3u8(?:$|[?#&])/i.test(videoUrl) ? "hls" : undefined,
      referer: page.host + "/",
      headers: { "User-Agent": UA, Origin: page.host },
      parser: false,
    };
  },
};
