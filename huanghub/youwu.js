// 尤物百科 — HGhub 插件（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 youwu.js（单文件直导入）；
// mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果尤物百科 v1.0.0（真机确认可用）转写：Typecho 结构，
// /page/{p}/、/category/{slug}/page/{p}/、/author/{id}/page/{p}/、
// /posts/search/{kw}/page/{p}/、/archives/{id}/。详情播放脚本 packer
// 打包，解包得 /api/player/{token}/{ts}，再解包响应得 m3u8（站内
// api.php 清单，分片/密钥 cloudfront）；播放每次现取 token 并声明
// 短时效 expiresAt，宿主到期刷新重取，不复用旧地址。
// 线路 big.zkdmig.com + cloudfront 备用 + u5book.com 永久，全挂抓
// 发布页 u5book17.com -> 回家的路 ybml 解析最新/备用/永久地址自动
// 换线，成功线路 hg.storage 落盘记住。
// 分类 263 = 最新+7 分类+255 UP主专栏（作者表写源，敏感名已过滤）；
// 首页只拉最新+推特两栏，分类页按单个分类分页拉取，不并发拉全部
// 作者。无成类敏感分类，敏感标题在列表/搜索阶段过滤、详情拒绝兜底。
// 封面站内 /og/img/ 直链正规 JPEG，ImageRef 带 Referer/UA 由宿主
// 直接拉图，不预抓、不声明 transform。列表/详情带 publishedAt 日期。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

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
const CATEGORIES = BASE_CATS.map(([id, label]) => ({ id, label }))
  .concat(AUTHORS.filter((a) => !TITLE_BLOCK.test(a[1]))
    .map((a) => ({
      id: "author:" + a[0],
      label: "UP·" + a[1].replace(/\s*\(\d+粉\)\s*$/, ""),
    })));

export const meta = {
  id: "youwu",
  name: "尤物百科",
  version: "1.0.0",
  protocol: 1,
  description: "尤物百科 · 最新+7 分类+255 UP主专栏 · 搜索 · 发布页自动换线 · 封面直链 · 详情更新日期",
  kind: "source",
  mature: true,
  linkDomains: [
    "big.zkdmig.com",
    "d36dd4dzj5s9up.cloudfront.net",
    "u5book.com",
    "u5book17.com",
  ],
  defaultHeaders: { "User-Agent": UA, Referer: "https://big.zkdmig.com/" },
  timeouts: { read: 25, playback: 30 },
};

export default function (hg) {
  // ---------- 线路与请求 ----------

  function validLine(u) {
    return typeof u === "string" && /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(u);
  }

  async function readLines() {
    let lines = DEFAULT_HOSTS.slice();
    try {
      const saved = await hg.storage.get("lines");
      if (Array.isArray(saved)) {
        const clean = saved.filter(validLine);
        if (clean.length) {
          lines = clean.concat(DEFAULT_HOSTS.filter((l) => clean.indexOf(l) < 0));
        }
      }
    } catch (e) { /* 存储不可用时用内置线路 */ }
    const current = hg.endpoint && hg.endpoint.current;
    if (current && validLine(current.url) && lines.indexOf(current.url) >= 0) {
      lines = [current.url].concat(lines.filter((l) => l !== current.url));
    }
    return lines;
  }

  async function writeLines(lines) {
    try {
      await hg.storage.set("lines", lines.filter(validLine).slice(0, 8));
    } catch (e) { /* 忽略 */ }
  }

  function remainingMs(ctx, startedAt, budgetMs) {
    const deadline =
      ctx && typeof ctx.deadline === "number" ? ctx.deadline : startedAt + budgetMs;
    return deadline - Date.now();
  }

  async function fetchText(url, ctx, timeoutMs, referer) {
    return hg.http.fetch({
      url,
      method: "GET",
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9",
        Referer: referer || url,
      },
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(9000, timeoutMs || 8000)),
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
  }

  // 发布页 u5book17.com -> 回家的路 ybml -> 最新/备用/永久地址；
  // 发布页本体里的 cloudfront 域名也收。发布页不通时逐个已知线路
  // 试 /ybml。只收形状合法的 https 域名，发布页自身不进线路表。
  async function discoverLines(ctx, timeoutMs) {
    const found = [];
    const add = (u) => {
      u = String(u || "").replace(/\/$/, "");
      if (validLine(u) && u !== PUBLISH && found.indexOf(u) < 0) found.push(u);
    };
    const parseYbml = (html) => {
      const re = /(?:最新地址|备用地址|永久地址)[^h]{0,20}(https:\/\/[a-z0-9.-]+)/g;
      let m;
      while ((m = re.exec(html)) !== null) add(m[1]);
    };
    try {
      const r = await fetchText(PUBLISH + "/", ctx, timeoutMs || 6000, PUBLISH + "/");
      if (r.ok) {
        const body = String(r.data || "");
        if (/https:\\?\/\\?\/u5book\.com\\?\/ybml/.test(body)) {
          try {
            const r2 = await fetchText(
              "https://u5book.com/ybml", ctx, timeoutMs || 6000, PUBLISH + "/"
            );
            if (r2.ok) parseYbml(String(r2.data || ""));
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
          }
        }
        const re2 = /https:\/\/[a-z0-9]+\.cloudfront\.net/g;
        let m2;
        while ((m2 = re2.exec(body)) !== null) add(m2[0]);
      }
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
    }
    if (!found.length) {
      for (const h of DEFAULT_HOSTS) {
        try {
          const r = await fetchText(h + "/ybml", ctx, timeoutMs || 6000, h + "/");
          if (r.ok) {
            parseYbml(String(r.data || ""));
            if (found.length) break;
          }
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
        }
      }
    }
    return found.slice(0, 3);
  }

  // 逐线路请求 path；validate(body) 不过视为线路失效。分类页偶有
  // gzip 缓存体（宿主未解压时以 1f8b 开头），带时间戳绕缓存重试
  // 一次。全部失败时发布页抓新线路重试一轮。成功线路（含重定向
  // 学到的新线路）落盘排最前。
  async function request(path, validate, ctx, budgetMs) {
    const startedAt = Date.now();
    const budget = budgetMs || 22000;
    let lines = await readLines();
    let lastError = null;
    let sawRateLimit = false;
    let saw404 = false;
    for (let round = 0; round < 2; round++) {
      for (const line of lines) {
        const remain = remainingMs(ctx, startedAt, budget);
        if (remain < 2500) break;
        const variants = [
          line + path,
          line + path + (path.indexOf("?") > -1 ? "&" : "?") + "_=" + Date.now(),
        ];
        for (let vi = 0; vi < variants.length; vi++) {
          if (remainingMs(ctx, startedAt, budget) < 2500) break;
          try {
            const res = await fetchText(
              variants[vi], ctx,
              Math.min(8000, remainingMs(ctx, startedAt, budget) - 1000),
              line + "/"
            );
            if (res.status === 404 && path.indexOf("/archives/") === 0) {
              saw404 = true;
              break;
            }
            if (!res.ok) {
              if (res.status === 403 || res.status === 429) sawRateLimit = true;
              lastError = new hg.PluginError(
                "UPSTREAM_ERROR", "尤物百科线路返回 HTTP " + res.status
              );
              break;
            }
            const body = String(res.data || "");
            const gzip = body.length > 2 &&
              body.charCodeAt(0) === 0x1f && body.charCodeAt(1) === 0x8b;
            if (gzip && vi === 0) continue; // 绕缓存再试一次
            if (body.length <= 1000 || gzip || (validate && !validate(body))) {
              lastError = new hg.PluginError(
                "UPSTREAM_CHANGED", "尤物百科线路内容异常"
              );
              break;
            }
            let learned = line;
            const finalUrl = String(res.url || "");
            const originM = /^(https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+)(\/|$)/.exec(finalUrl);
            if (originM && validLine(originM[1]) &&
                finalUrl.indexOf(path.split("?")[0]) > -1) {
              learned = originM[1];
            }
            await writeLines(
              [learned].concat(lines.filter((l) => l !== learned && l !== line))
            );
            return { line: learned, body };
          } catch (e) {
            if (e && (e.code === "NOT_FOUND" || e.code === "CANCELLED")) throw e;
            lastError = e;
            break;
          }
        }
      }
      if (round === 0 && remainingMs(ctx, startedAt, budget) > 5000) {
        try {
          const fresh = await discoverLines(ctx, 6000);
          const novel = fresh.filter((l) => lines.indexOf(l) < 0);
          if (!novel.length) break;
          lines = novel.concat(lines);
          await writeLines(lines);
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          lastError = e;
          break;
        }
      }
    }
    if (saw404 && !lastError) {
      throw new hg.PluginError("NOT_FOUND", "尤物百科没有这篇文章");
    }
    if (sawRateLimit) {
      throw new hg.PluginError("RATE_LIMITED", "尤物百科暂时限流，请稍后再试", {
        retryAfterSec: 60,
      });
    }
    throw lastError && lastError.code
      ? lastError
      : new hg.PluginError("NETWORK", "尤物百科线路不可用，请稍后重试");
  }

  // ---------- 文本与封面 ----------

  function clean(s) {
    let t = String(s == null ? "" : s);
    for (let i = 0; i < 2; i++) {
      t = t.replace(/&#(\d+);/g, (m, n) => {
        try { return String.fromCodePoint(Number(n)); } catch (e) { return m; }
      }).replace(/&#x([0-9a-fA-F]+);/g, (m, n) => {
        try { return String.fromCodePoint(parseInt(n, 16)); } catch (e) { return m; }
      });
    }
    return t.replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
      .replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  }

  function parseDate(v) {
    if (!v) return undefined;
    const s = String(v);
    const t = /^\d{4}-\d{2}-\d{2}$/.test(s)
      ? Date.parse(s + "T00:00:00+08:00")
      : Date.parse(s);
    return isFinite(t) && t > 0 ? t : undefined;
  }

  function formatPoster(raw, line) {
    let url = String(raw || "").trim().replace(/&amp;/g, "&");
    if (!url) return "";
    if (url.indexOf("//") === 0) url = "https:" + url;
    else if (url.charAt(0) === "/") url = line + url;
    if (!/^https?:\/\//i.test(url)) return "";
    const pm = /[?&]p=([^&]+)/.exec(url);
    if (url.indexOf("/og/img") > -1 && pm && pm[1]) {
      let dec = pm[1];
      try { dec = decodeURIComponent(pm[1]); } catch (e) { /* 原样 */ }
      return line + "/og/img/?p=" + encodeURIComponent(dec);
    }
    const um = /^https?:\/\/[^/]+(\/upload_[^?#]+)/.exec(url);
    if (um && um[1]) return line + "/og/img/?p=" + encodeURIComponent(um[1]);
    return url;
  }

  // 封面 ImageRef：站内 /og/img/ 明文 JPEG 直链，带 Referer/UA
  function coverRef(value, line) {
    const url = formatPoster(value, line || DEFAULT_HOSTS[0]);
    if (!url) return undefined;
    return {
      url,
      headers: { "User-Agent": UA, Referer: (line || DEFAULT_HOSTS[0]) + "/" },
    };
  }

  // ---------- 卡片缓存（落盘：详情封面/日期回填） ----------

  let cardsMem = null;
  async function loadCards() {
    if (cardsMem) return cardsMem;
    cardsMem = {};
    try {
      const saved = await hg.storage.get("cards");
      if (saved && typeof saved === "object") cardsMem = saved;
    } catch (e) { /* 忽略 */ }
    return cardsMem;
  }
  async function saveCards(items) {
    const cards = await loadCards();
    let changed = false;
    for (const it of items) {
      if (!it.coverRaw) continue;
      cards[it.vid] = { title: it.title, cover: it.coverRaw, date: it.date || "" };
      changed = true;
    }
    if (!changed) return;
    const keys = Object.keys(cards);
    while (keys.length > 120) delete cards[keys.shift()];
    try { await hg.storage.set("cards", cards); } catch (e) { /* 忽略 */ }
  }

  // ---------- 列表解析 ----------

  function parseList(html, line) {
    const items = [];
    const seen = {};
    let rawCount = 0;
    const cleanHtml = String(html || "")
      .replace(/<script[^>]*ld\+json[^>]*>[\s\S]*?<\/script>/gi, "");
    const blocks = cleanHtml.split(/<li[^>]*post-list-item[^>]*>/i);
    for (let i = 1; i < blocks.length; i++) {
      const b = blocks[i].split(/<\/li>/i)[0];
      const idM = /\/archives\/(\d+)\//.exec(b);
      if (!idM || seen[idM[1]]) continue;
      rawCount++;
      const h2 = /<h2[^>]*>([\s\S]{1,300}?)<\/h2>/i.exec(b) ||
        /<h3[^>]*>([\s\S]{1,300}?)<\/h3>/i.exec(b);
      let title = h2 ? clean(h2[1]) : "";
      if (!title) {
        const alt = /alt="([^"]{1,300})"/i.exec(b);
        title = alt ? clean(alt[1]) : "";
      }
      if (!title || TITLE_BLOCK.test(title)) continue;
      seen[idM[1]] = 1;
      const ds = /data-src="(https?:\/\/[^"]+)"/i.exec(b) ||
        /src="(https?:\/\/[^"]+)"/i.exec(b);
      const tm = /<time[^>]*(?:datetime|datatime)="(\d{4}-\d{2}-\d{2})/i.exec(b) ||
        /(\d{4})年(\d{1,2})月(\d{1,2})日/.exec(b);
      let date = "";
      if (tm) {
        date = tm[2]
          ? tm[1] + "-" + ("0" + tm[2]).slice(-2) + "-" + ("0" + tm[3]).slice(-2)
          : tm[1];
      }
      items.push({
        vid: idM[1],
        title,
        coverRaw: formatPoster(ds ? ds[1] : "", line),
        date,
      });
    }
    return { items, rawCount };
  }

  function toItem(it, line, categoryLabel) {
    const cover = coverRef(it.coverRaw, line);
    const publishedAt = parseDate(it.date);
    const item = {
      id: it.vid,
      title: it.title.slice(0, 200),
      type: "movie",
      cover,
      backdrop: cover,
      episodeCount: 1,
      entryEpisodeId: "seg-0",
      publishedAt,
      updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
    };
    if (categoryLabel) item.tags = [categoryLabel];
    return item;
  }

  const listCache = new Map();
  async function listPage(path, categoryLabel, ctx, allowEmpty) {
    const hit = listCache.get(path);
    if (hit && Date.now() - hit.t < 180000) return hit.v;
    const got = await request(
      path,
      (h) => h.indexOf("/archives/") > -1 ||
        (allowEmpty && /没有找到|暂无|搜索结果|尤物百科/.test(h)),
      ctx
    );
    const parsed = parseList(got.body, got.line);
    await saveCards(parsed.items);
    const items = parsed.items.map((it) => toItem(it, got.line, categoryLabel));
    const v = { items, hasMore: parsed.rawCount >= 8 };
    listCache.set(path, { t: Date.now(), v });
    return v;
  }

  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }

  function listPath(catId, page) {
    if (catId === "latest") return page <= 1 ? "/" : "/page/" + page + "/";
    if (catId.indexOf("author:") === 0) {
      const aid = catId.slice(7);
      return page <= 1
        ? "/author/" + aid + "/"
        : "/author/" + aid + "/page/" + page + "/";
    }
    return page <= 1
      ? "/category/" + catId + "/"
      : "/category/" + catId + "/page/" + page + "/";
  }

  async function catalogList(catId, page, ctx) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    if (!cat) {
      throw new hg.PluginError("INVALID_ARGUMENT", "尤物百科没有分类 " + catId);
    }
    const got = await listPage(listPath(cat.id, page), cat.label, ctx, false);
    return { items: got.items, next: got.hasMore ? String(page + 1) : null };
  }

  // ---------- 详情与播放 ----------

  // packer 解包（同小果版 unpackPacker）
  function unpackPacker(src) {
    const text = String(src || "");
    const m = /\}\('([\s\S]*)',(\d+),(\d+),'([\s\S]*)'\.split\('\|'\)/.exec(text);
    if (!m) return "";
    let payload = m[1];
    const radix = Number(m[2]), count = Number(m[3]);
    const keywords = m[4].split("|");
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
    const tokens = [];
    const seen = {};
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
      const hre = /<h2[^>]*>([\s\S]{1,200}?)<\/h2>/gi;
      let hm;
      while ((hm = hre.exec(seg)) !== null) last = clean(hm[1]);
      out.push(last);
    }
    return out;
  }

  function parseDetail(html, line) {
    const h1 = /<h1[^>]*>([\s\S]{1,300}?)<\/h1>/i.exec(html);
    let title = h1 ? clean(h1[1]) : "";
    if (!title) {
      const og = /property="og:title" content="([^"]+)"/i.exec(html);
      title = og ? clean(og[1]) : "";
    }
    const tm = /<time[^>]*(?:datatime|datetime)="(\d{4}-\d{2}-\d{2})/i.exec(html);
    const ogImg = /property="og:image" content="([^"]+)"/i.exec(html);
    let coverRaw = "";
    if (ogImg && ogImg[1] && ogImg[1].indexOf("social-default") < 0) {
      coverRaw = formatPoster(ogImg[1], line);
    }
    if (!coverRaw) {
      const ds = /data-src="(https?:\/\/[^"]+)"/i.exec(
        html.replace(/<script[^>]*ld\+json[^>]*>[\s\S]*?<\/script>/gi, "")
      );
      if (ds) coverRaw = formatPoster(ds[1], line);
    }
    const dm = /name="description" content="([^"]*)"/i.exec(html) ||
      /property="og:description" content="([^"]*)"/i.exec(html);
    return {
      title,
      date: tm ? tm[1] : "",
      coverRaw,
      desc: dm ? clean(dm[1]) : "",
      tokens: extractTokens(html),
      epTitles: episodeTitles(html),
    };
  }

  const detailCache = new Map();
  async function fetchDetail(vid, ctx, fresh) {
    const hit = detailCache.get(vid);
    if (!fresh && hit && Date.now() - hit.t < 120000) return hit.v;
    const cards = await loadCards();
    const saved = cards[vid] || {};
    if (TITLE_BLOCK.test(String(saved.title || ""))) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    const got = await request(
      "/archives/" + vid + "/",
      (h) => h.indexOf("youwu-player-shell") > -1 ||
        h.indexOf("/api/player/") > -1 ||
        h.indexOf("eval(function(p,a,c,k,e,d)") > -1 ||
        (/<h1[^>]*>/.test(h) && h.indexOf("og:title") > -1),
      ctx, 24000
    );
    const info = parseDetail(got.body, got.line);
    if (TITLE_BLOCK.test(info.title)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    if (!info.tokens.length) {
      throw new hg.PluginError("CONTENT_LOCKED", "尤物百科该篇暂无播放地址，请刷新重试");
    }
    const out = { line: got.line, info, saved };
    detailCache.set(vid, { t: Date.now(), v: out });
    return out;
  }

  async function mediaDetail(vid, ctx) {
    const { line, info, saved } = await fetchDetail(vid, ctx, false);
    const title = (info.title || saved.title || vid).slice(0, 200);
    const date = info.date || saved.date || "";
    const publishedAt = parseDate(date);
    const cover = coverRef(info.coverRaw || saved.cover || "", line);
    const description =
      ((date ? "更新：" + date + "\n" : "") + info.desc).slice(0, 5000) ||
      undefined;
    return {
      id: vid,
      title,
      type: "movie",
      cover,
      backdrop: cover,
      description,
      episodeCount: info.tokens.length,
      publishedAt,
      updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      playlists: [
        {
          id: "main",
          label: "正片",
          kind: "main",
          episodes: info.tokens.map((tok, i) => ({
            id: "seg-" + i,
            index: i + 1,
            label: info.epTitles[i] ||
              (info.tokens.length > 1 ? "第" + (i + 1) + "集" : "正片"),
            title,
            airDate: publishedAt,
            thumbnail: cover,
          })),
        },
      ],
    };
  }

  async function resolvePlayback(params, ctx) {
    const vid = String((params && params.mediaId) || "").trim();
    if (!/^\d+$/.test(vid)) {
      throw new hg.PluginError("INVALID_ARGUMENT", "尤物百科影片 ID 无效");
    }
    const epM = /^seg-(\d+)$/.exec(String((params && params.episodeId) || ""));
    const segIndex = epM ? parseInt(epM[1], 10) : 0;
    // 播放现取：详情页重新拉取拿新 token，不用缓存里的旧 token
    const { line, info } = await fetchDetail(vid, ctx, true);
    const token = info.tokens[segIndex < info.tokens.length ? segIndex : 0];
    const ts = Math.floor(Date.now() / 2000);
    let videoUrl = "";
    let lastError = null;
    for (let attempt = 0; attempt < 2 && !videoUrl; attempt++) {
      try {
        const res = await fetchText(
          line + "/api/player/" + token + "/" + (ts + attempt),
          ctx, 8000, line + "/"
        );
        if (!res.ok) continue;
        const up = unpackPacker(String(res.data || ""));
        const vm = /"video"\s*:\s*\{[\s\S]{0,400}?"url"\s*:\s*"([^"]+)"/.exec(up) ||
          /"(https?:[^"]*?\.m3u8[^"]*)"/.exec(up);
        if (vm && vm[1]) {
          videoUrl = vm[1].replace(/\\+\//g, "/").replace(/&amp;/g, "&");
        }
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        lastError = e;
      }
    }
    if (!/^https?:\/\//i.test(videoUrl)) {
      throw lastError && lastError.code
        ? lastError
        : new hg.PluginError("CONTENT_LOCKED", "尤物百科播放地址取不到，请刷新重试");
    }
    // token 带时效：地址自带过期时间戳就用它，否则声明 10 分钟
    // 短时效让宿主到期刷新现取，不长期复用
    let expiresAt = Date.now() + 10 * 60 * 1000;
    const expM = /[?&](?:auth_key|expires|expire|exp)=(\d{10})/.exec(videoUrl);
    if (expM) {
      const t = parseInt(expM[1], 10) * 1000;
      if (t > Date.now() && t < Date.now() + 7 * 24 * 3600 * 1000) expiresAt = t;
    }
    return {
      streams: [
        {
          url: videoUrl,
          kind: "media",
          format: /\.m3u8(?:$|[?#&])/i.test(videoUrl) ? "hls" : "progressive",
          label: "正片",
          serverId: "main",
          headers: { "User-Agent": UA, Referer: line + "/", Origin: line },
        },
      ],
      servers: [{ id: "main", label: "线路1" }],
      expiresAt,
    };
  }

  // ---------- 能力 ----------

  return {
    home: {
      async getSections(params, ctx) {
        // 263 分类只拉最新+推特两栏顺序取，不并发扇出全部作者
        const latest = await catalogList("latest", 1, ctx);
        const sections = [
          {
            id: "latest",
            title: "最新推荐",
            layout: "row",
            imageAspect: "landscape",
            items: latest.items.slice(0, 20),
            more: true,
          },
        ];
        try {
          const tw = await catalogList("twitter", 1, ctx);
          if (tw.items.length) {
            sections.push({
              id: "twitter",
              title: "推特",
              layout: "row",
              imageAspect: "landscape",
              items: tw.items.slice(0, 20),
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
          String(params.sectionId || "latest"), pageOf(params.cursor), ctx
        );
      },
    },

    catalog: {
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
      },
      async list(params, ctx) {
        return catalogList(
          String(params.categoryId || "latest"), pageOf(params.cursor), ctx
        );
      },
    },

    search: {
      async search(params, ctx) {
        const kw = String(params.query || "").trim();
        if (!kw) return { items: [], next: null };
        if (TITLE_BLOCK.test(kw)) return { items: [], next: null };
        const page = pageOf(params.cursor);
        const path = "/posts/search/" + encodeURIComponent(kw) + "/" +
          (page > 1 ? "page/" + page + "/" : "");
        const got = await listPage(path, "", ctx, true);
        return { items: got.items, next: got.hasMore ? String(page + 1) : null };
      },
    },

    media: {
      async getDetail(params, ctx) {
        const vid = String((params && params.id) || "").trim();
        if (!/^\d+$/.test(vid)) {
          throw new hg.PluginError("INVALID_ARGUMENT", "尤物百科影片 ID 无效");
        }
        return mediaDetail(vid, ctx);
      },
      resolvePlayback,
      async matchUrl(params) {
        const m = /\/archives\/(\d+)\/?/.exec(String((params && params.url) || ""));
        return m ? { mediaId: m[1], episodeId: "seg-0" } : null;
      },
    },

    endpoints: {
      async list(params, ctx) {
        let lines = await readLines();
        if (params && params.refresh) {
          try {
            const fresh = await discoverLines(ctx, 7000);
            if (fresh.length) {
              lines = fresh.concat(lines.filter((l) => fresh.indexOf(l) < 0));
              await writeLines(lines);
            }
          } catch (e) {
            if (e && e.code === "CANCELLED") throw e;
            // 刷新失败保留已知线路，不让初始化失败
          }
        }
        return lines.map((url) => ({
          id: url.replace("https://", ""),
          label: url.replace("https://", ""),
          url,
        }));
      },
    },
  };
}
