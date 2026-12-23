// 老炮 — HGhub 插件 v1.0.0（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 laopao.js（单文件直导入）；
// mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果老炮 v1.0.0 转写：Nuxt 站，接口同域 /api/web/*，请求体
// AES-256-CBC 加密 + X-Post-Signature HMAC-SHA256 签名，响应同密钥
// 加密（密钥在前端包内）。列表/分类/搜索免登录；播放需游客 token
// （register/temp，hg.storage 落盘复用、过期重注册）。
// 线路发布页 laopao01.com 两条，全挂抓发布页解析新线路，成功线路落盘。
// 封面是尾部带密钥的 AES 加密图（密文 + 尾 48 字节 key32+iv16），
// key/iv 每图不同、列表时未知，无法用 aes-cbc transform 预先声明；
// 用 ImageRef transform {type:"plugin"} 由宿主取图后回调
// transformResource 纯计算解密（不预抓、不回 data URI）。
// 最新+160 栏目，排除探花/偷拍/学生/乱伦/泄密流出等 34 栏目（未纳入
// 分类表），敏感标题/标签在列表和搜索阶段过滤，详情拒绝兜底。
// publishedAt 取 created_time，详情简介带更新日期。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const DEFAULT_HOSTS = [
  "https://nhiknbh.jingdongddaf.com",
  "https://dadfcv.fwqesfdfzzaf.com",
];
const RELEASE = "https://laopao01.com/";
const API_KEY_HEX = "11059a4c989dd9d4837778b013d164baa0ad4d7b0076e722369f6f085814293f";
const API_IV_HEX = "dd3ea319024c649d2ebcd1bda551a307";
const HMAC_KEY_HEX = "51c5b55800a7efd1";
const CATEGORIES = [["latest", "最新"],
  ["ai_domestic", "国剧秘事"], ["ai_overseas", "海外迷情"], ["ai_urban", "都市迷情"], ["ai_fantasy", "奇幻艳遇"],
  ["ai_animation", "国漫绮梦"], ["f5_brand_madou", "麻豆传媒"], ["f5_brand_tangxin", "糖心Vlog"], ["f5_brand_tianmei", "天美传媒"],
  ["f5_brand_jelly", "果冻传媒"], ["r26_col_001", "星空传媒"], ["column_fbb4a9721efd4f06ab6038efb67932aa", "蜜桃影像"], ["f5_brand_jingdong", "精东影业"],
  ["v13_domestic_royal_chinese", "皇家华人"], ["f5_brand_91", "91制片厂"], ["v13_domestic_swag", "SWAG"], ["v13_domestic_taiwan_jvid", "台湾JVID"],
  ["v13_domestic_mr_rabbit", "兔子先生"], ["f5_brand_elephant", "大象传媒"], ["r26_col_002", "爱豆传媒"], ["r26_col_003", "杏吧传媒"],
  ["r26_col_004", "香蕉视频"], ["v13_domestic_sa_international", "SA国际传媒"], ["f5_brand_xkg", "XKG传媒"], ["f5_brand_xk", "XK传媒"],
  ["f5_brand_xj", "XJ传媒"], ["v15_cn_tw_hk", "台湾港粤"], ["f5_cn_story", "精品剧情"], ["f5_cn_private", "真实自拍"],
  ["f5_private_couple", "情侣自拍"], ["v15_cn_yujie", "极品御姐"], ["v15_cn_large_bust", "巨乳丰满"], ["v15_uniform_legs", "蜜桃美臀"],
  ["v15_private_model", "颜值模特"], ["v15_private_tattoo", "纹身社会妹"], ["f5_private_amateur", "素人初拍"], ["r26_col_007", "足浴会所"],
  ["v15_scene_spa", "SPA技师"], ["r26_col_008", "良家少妇"], ["f5_private_hotel", "酒店约拍"], ["f5_scene_street", "街头搭讪"],
  ["r26_col_010", "夜店酒吧"], ["r26_col_012", "翻车实录"], ["column_8f910d44fae44950bc74ec9e377c7d4f", "热门网黄合集"], ["f5_cn_creator", "福利姬"],
  ["r26_col_013", "半糖直播"], ["r26_col_014", "小妲己直播"], ["v15_private_live", "直播大秀"], ["v15_private_dance", "裸舞热舞"],
  ["r26_col_015", "推特网红"], ["r26_col_016", "OnlyFans中文"], ["r26_col_017", "粉丝私定制"], ["r26_col_018", "江南第一深情"],
  ["r26_col_019", "牛奶秋刀姨"], ["r26_col_020", "小二先生"], ["v12_wanghuang_wanoujiejie", "玩偶姐姐"], ["v12_wanghuang_youzimao", "柚子猫"],
  ["v12_wanghuang_taibeinana", "台北娜娜"], ["r26_col_021", "小欣奈"], ["v12_wanghuang_yinghuaxiaomao", "樱花小猫"], ["v12_wanghuang_daisybaby", "Daisybaby"],
  ["r26_col_022", "御梦子"], ["column_471cd7a6ca1f4f45a696819843998444", "吴梦梦/苏畅"], ["r26_col_023", "反差女博主"], ["v12_wanghuang_xinyouli", "辛尤里"],
  ["f5_wife_all", "人妻精选"], ["f5_wife_mature", "熟女阿姨"], ["f5_wife_large_bust", "巨乳人妻"], ["f5_wife_affair", "出轨偷情"],
  ["f5_wife_ntr", "绿帽NTR"], ["f5_wife_date", "人妻私约"], ["r26_col_029", "寂寞少妇"], ["v15_wife_pregnant", "孕期哺乳"],
  ["r26_col_030", "离婚少妇"], ["v15_private_baihu", "白虎嫩妹"], ["v15_training_fancha", "反差母狗"], ["r26_col_031", "反差婊"],
  ["f5_uniform_glasses", "眼镜反差"], ["r26_col_034", "甜美初恋"], ["r26_col_035", "高颜值清纯"], ["r26_col_036", "极品美腿"],
  ["r26_col_038", "微胖嫩妹"], ["f5_uniform_black", "黑丝诱惑"], ["r26_col_041", "情趣内衣"], ["v15_uniform_fishnet", "渔网丝袜"],
  ["f5_uniform_flight", "空姐制服"], ["f5_uniform_nurse", "护士诱惑"], ["f5_uniform_office", "秘书OL"], ["f5_uniform_maid", "女仆装扮"],
  ["f5_uniform_qipao", "旗袍古风"], ["f5_uniform_cosplay", "Cosplay"], ["r26_col_042", "警花军装"], ["v16_uniform_wedding", "婚纱新娘"],
  ["v16_uniform_swimsuit", "泳装比基尼"], ["f5_uniform_heels", "高跟鞋控"], ["r26_col_043", "开档连体丝"], ["f5_uniform_sports", "运动瑜伽裤"],
  ["f5_training_bondage", "SM捆绑"], ["f5_training_all", "支配臣服"], ["v15_private_masturbate", "自慰抠逼"], ["v15_training_squirt", "高潮潮吹"],
  ["f5_training_toy", "道具玩具"], ["r26_col_044", "震动棒跳蛋"], ["r26_col_045", "口交深喉"], ["v15_cn_cumshot", "口爆颜射"],
  ["v15_cn_creampie", "内射无套"], ["v15_cn_doggy", "后入狂操"], ["v15_cn_cowgirl", "女上位骑乘"], ["f5_training_foot", "足交恋足"],
  ["r26_col_046", "乳交胸推"], ["v15_training_anal", "肛交开发"], ["r26_col_047", "羞辱调教"], ["r26_col_048", "电击滴蜡"],
  ["f5_training_black", "黑丝调教"], ["v15_ts_cd", "TS/伪娘"], ["v15_group_sisters", "3P双飞"], ["f5_group_all", "多人淫趴"],
  ["f5_group_swap", "换妻俱乐部"], ["r26_col_049", "轮流群交"], ["f5_training_group", "群P调教"], ["v15_scene_exhibition", "户外野战"],
  ["f5_scene_car", "车震刺激"], ["f5_scene_public", "公共露出"], ["r26_col_050", "公园楼道"], ["f5_scene_ktv", "KTV商K"],
  ["f5_scene_workplace", "办公室偷情"], ["f5_scene_camping", "露营帐篷"], ["v12_domestic_lesbian", "女同百合"], ["f5_jp_uncensored", "日本无码"],
  ["f5_jp_censored", "日本有码"], ["r26_col_051", "日本中出"], ["f5_jp_performers", "女优合集"], ["r26_col_052", "FC2素人"],
  ["f5_jp_long", "日本长片"], ["f5_jp_wife", "日本人妻"], ["f5_jp_uniform", "日本制服"], ["f5_jp_training", "日本调教"],
  ["f5_jp_group", "日本多人"], ["f5_jp_debut", "日本新人"], ["v16_jp_commentary", "AV解说"], ["f5_jp_story", "日本剧情"],
  ["v14_korea_adult_film", "韩国三级"], ["r26_col_053", "韩国网红"], ["v14_korea_streamer", "韩国主播"], ["v14_korea_private", "韩国私约"],
  ["v14_korea_talent", "韩国达人"], ["r26_col_054", "欧美长片"], ["r26_col_055", "欧美自拍"], ["f5_west_blonde", "金发碧眼"],
  ["r26_col_056", "拉丁蜜臀"], ["f5_west_interracial", "黑人巨根"], ["f5_west_large_bust", "丰满大胸"], ["f5_west_wife", "欧美人妻"],
  ["r26_col_057", "欧美制服"], ["f5_west_training", "欧美调教"], ["f5_west_group", "欧美多人"], ["f5_west_couple", "欧美情侣"],
  ["f5_west_single", "欧美单女"], ["f5_anime_2d", "里番"], ["f5_anime_3d", "同人"], ["f5_anime_cn", "国漫"],
].map(([id, label]) => ({ id, label }));
const TITLE_BLOCK = /偷拍|探花|学生|校园|校花|萝莉|乱伦|迷奸|强奸|下药|破处|未成年|私拍|泄密|流出|处女|少女|幼女|初中|高中|小学|母子|父女|兄妹|姐弟|嫂子|弟媳|表妹|侄女|岳母|丈母娘|师生|猎奇|重口|人兽|AI换脸|换脸|厕拍|隐蔽拍摄|约炮|外围|空降/;

export const meta = {
  id: "laopao",
  name: "老炮",
  version: "1.0.0",
  protocol: 1,
  description: "老炮 · 最新+160 分类 · 搜索 · 发布页自动换线 · 封面宿主解密 · 详情更新日期",
  kind: "source",
  mature: true,
  linkDomains: [
    "nhiknbh.jingdongddaf.com",
    "dadfcv.fwqesfdfzzaf.com",
    "laopao01.com",
    "laopao.tv",
  ],
  defaultHeaders: { "User-Agent": UA, Referer: DEFAULT_HOSTS[0] + "/" },
  timeouts: { read: 25, playback: 30, transform: 10 },
};

// ---------- 字节/编码工具（不用 atob/unescape 等浏览器全局） ----------
function hexBytes(hex) {
  const out = [];
  for (let i = 0; i < hex.length; i += 2) out.push(parseInt(hex.substr(i, 2), 16));
  return out;
}
function utf8Bytes(str) {
  const s = String(str);
  const out = [];
  for (let i = 0; i < s.length; i++) {
    let cp = s.charCodeAt(i);
    if (cp >= 0xd800 && cp < 0xdc00 && i + 1 < s.length) {
      const lo = s.charCodeAt(i + 1);
      if (lo >= 0xdc00 && lo < 0xe000) { cp = 0x10000 + ((cp - 0xd800) << 10) + (lo - 0xdc00); i++; }
    }
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
  }
  return out;
}
function utf8String(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i] & 255;
    if (b < 0x80) { out += String.fromCharCode(b); i += 1; }
    else if (b >= 0xc2 && b < 0xe0 && i + 1 < bytes.length) {
      out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f)); i += 2;
    } else if (b >= 0xe0 && b < 0xf0 && i + 2 < bytes.length) {
      out += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f)); i += 3;
    } else if (b >= 0xf0 && b < 0xf5 && i + 3 < bytes.length) {
      let cp = ((b & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f);
      cp -= 0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff)); i += 4;
    } else { out += String.fromCharCode(b); i += 1; }
  }
  return out;
}
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function b64Encode(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0,
      c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)] +
      (i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : "=") +
      (i + 2 < bytes.length ? B64[c & 63] : "=");
  }
  return out;
}
function b64Decode(str) {
  const s = String(str || "").replace(/[^A-Za-z0-9+/=]/g, "");
  const out = [];
  for (let i = 0; i < s.length; i += 4) {
    const a = B64.indexOf(s[i]), b = B64.indexOf(s[i + 1]);
    const c = s[i + 2] === "=" ? -1 : B64.indexOf(s[i + 2]);
    const d = s[i + 3] === "=" ? -1 : B64.indexOf(s[i + 3]);
    if (a < 0 || b < 0) break;
    out.push(((a << 2) | (b >> 4)) & 255);
    if (c >= 0) out.push((((b & 15) << 4) | (c >> 2)) & 255);
    if (d >= 0) out.push((((c & 3) << 6) | d) & 255);
  }
  return out;
}

// ---------- SHA-256 / HMAC（纯 JS，签名用） ----------
const SHA_K = [
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function sha256(bytes) {
  const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const msg = bytes.slice();
  const bitLen = msg.length * 8;
  msg.push(0x80);
  while (msg.length % 64 !== 56) msg.push(0);
  for (let i = 7; i >= 0; i--) msg.push(Math.floor(bitLen / Math.pow(2, i * 8)) & 255);
  const rotr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;
  for (let off = 0; off < msg.length; off += 64) {
    const w = new Array(64);
    for (let i = 0; i < 16; i++) {
      w[i] = ((msg[off + i * 4] << 24) | (msg[off + i * 4 + 1] << 16) |
        (msg[off + i * 4 + 2] << 8) | msg[off + i * 4 + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = (rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)) >>> 0;
      const s1 = (rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)) >>> 0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = (rotr(e,6) ^ rotr(e,11) ^ rotr(e,25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const t1 = (h + S1 + ch + SHA_K[i] + w[i]) >>> 0;
      const S0 = (rotr(a,2) ^ rotr(a,13) ^ rotr(a,22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const t2 = (S0 + maj) >>> 0;
      h=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0;
    }
    H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
    H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
  }
  const out = [];
  for (const x of H) out.push((x>>>24)&255,(x>>>16)&255,(x>>>8)&255,x&255);
  return out;
}
function hmacSha256(keyBytes, msgBytes) {
  let key = keyBytes.slice();
  if (key.length > 64) key = sha256(key);
  while (key.length < 64) key.push(0);
  const ipad = key.map((b) => b ^ 0x36), opad = key.map((b) => b ^ 0x5c);
  return sha256(opad.concat(sha256(ipad.concat(msgBytes))));
}

// ---------- AES-CBC 加解密（纯 JS：请求体加密、响应/封面解密） ----------
const AES_SBOX = (() => {
  const gfMul = (a, b) => {
    let r = 0;
    while (b) { if (b & 1) r ^= a; a = (a << 1) ^ ((a & 128) ? 0x11b : 0); a &= 255; b >>= 1; }
    return r;
  };
  const sbox = new Array(256);
  for (let i = 0; i < 256; i++) {
    let inv = 0;
    if (i) { inv = 1; for (let n = 0; n < 254; n++) inv = gfMul(inv, i); }
    let s = inv;
    for (let n = 1; n <= 4; n++) s ^= ((inv << n) | (inv >> (8 - n))) & 255;
    sbox[i] = (s ^ 0x63) & 255;
  }
  return sbox;
})();
const AES_INV_SBOX = (() => {
  const inv = new Array(256);
  for (let i = 0; i < 256; i++) inv[AES_SBOX[i]] = i;
  return inv;
})();
function aesRoundKeys(keyBytes) {
  const Nk = keyBytes.length / 4, Nr = Nk + 6;
  const w = keyBytes.slice();
  const rcon = [1,2,4,8,16,32,64,128,27,54];
  for (let i = Nk; i < 4 * (Nr + 1); i++) {
    let t = w.slice((i - 1) * 4, i * 4);
    if (i % Nk === 0) {
      t = [AES_SBOX[t[1]] ^ rcon[i / Nk - 1], AES_SBOX[t[2]], AES_SBOX[t[3]], AES_SBOX[t[0]]];
    } else if (Nk > 6 && i % Nk === 4) {
      t = t.map((b) => AES_SBOX[b]);
    }
    for (let j = 0; j < 4; j++) w.push(w[(i - Nk) * 4 + j] ^ t[j]);
  }
  return { w, Nr };
}
function aesEncryptBlock(block, rk) {
  const s = block.slice();
  const xtime = (a) => ((a << 1) ^ ((a & 128) ? 0x1b : 0)) & 255;
  const addKey = (round) => { for (let i = 0; i < 16; i++) s[i] ^= rk.w[round * 16 + i]; };
  addKey(0);
  for (let round = 1; round <= rk.Nr; round++) {
    for (let i = 0; i < 16; i++) s[i] = AES_SBOX[s[i]];
    const t = s.slice();
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) s[c * 4 + r] = t[((c + r) % 4) * 4 + r];
    if (round < rk.Nr) {
      for (let c = 0; c < 4; c++) {
        const a0=s[c*4],a1=s[c*4+1],a2=s[c*4+2],a3=s[c*4+3];
        s[c*4]   = xtime(a0) ^ (xtime(a1)^a1) ^ a2 ^ a3;
        s[c*4+1] = a0 ^ xtime(a1) ^ (xtime(a2)^a2) ^ a3;
        s[c*4+2] = a0 ^ a1 ^ xtime(a2) ^ (xtime(a3)^a3);
        s[c*4+3] = (xtime(a0)^a0) ^ a1 ^ a2 ^ xtime(a3);
      }
    }
    addKey(round);
  }
  return s;
}
function aesDecryptBlock(block, rk) {
  const s = block.slice();
  const gfMul = (a, b) => {
    let r = 0;
    while (b) { if (b & 1) r ^= a; a = ((a << 1) ^ ((a & 128) ? 0x11b : 0)) & 255; b >>= 1; }
    return r;
  };
  const addKey = (round) => { for (let i = 0; i < 16; i++) s[i] ^= rk.w[round * 16 + i]; };
  addKey(rk.Nr);
  for (let round = rk.Nr; round >= 1; round--) {
    const t = s.slice();
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) s[c * 4 + r] = t[(((c - r) % 4) + 4) % 4 * 4 + r];
    for (let i = 0; i < 16; i++) s[i] = AES_INV_SBOX[s[i]];
    addKey(round - 1);
    if (round > 1) {
      for (let c = 0; c < 4; c++) {
        const a0=s[c*4],a1=s[c*4+1],a2=s[c*4+2],a3=s[c*4+3];
        s[c*4]   = gfMul(a0,14) ^ gfMul(a1,11) ^ gfMul(a2,13) ^ gfMul(a3,9);
        s[c*4+1] = gfMul(a0,9) ^ gfMul(a1,14) ^ gfMul(a2,11) ^ gfMul(a3,13);
        s[c*4+2] = gfMul(a0,13) ^ gfMul(a1,9) ^ gfMul(a2,14) ^ gfMul(a3,11);
        s[c*4+3] = gfMul(a0,11) ^ gfMul(a1,13) ^ gfMul(a2,9) ^ gfMul(a3,14);
      }
    }
  }
  return s;
}
function aesCbcEncrypt(keyBytes, ivBytes, plainBytes) {
  const rk = aesRoundKeys(keyBytes);
  const pad = 16 - (plainBytes.length % 16);
  const data = plainBytes.concat(new Array(pad).fill(pad));
  const out = [];
  let prev = ivBytes.slice();
  for (let off = 0; off < data.length; off += 16) {
    const block = data.slice(off, off + 16).map((b, i) => b ^ prev[i]);
    prev = aesEncryptBlock(block, rk);
    for (const b of prev) out.push(b);
  }
  return out;
}
function aesCbcDecrypt(keyBytes, ivBytes, cipherBytes) {
  if (!cipherBytes || !cipherBytes.length || cipherBytes.length % 16) return null;
  const rk = aesRoundKeys(keyBytes);
  const out = [];
  let prev = ivBytes.slice();
  for (let off = 0; off < cipherBytes.length; off += 16) {
    const block = cipherBytes.slice(off, off + 16);
    const plain = aesDecryptBlock(block, rk);
    for (let i = 0; i < 16; i++) out.push(plain[i] ^ prev[i]);
    prev = block;
  }
  const pad = out[out.length - 1];
  if (pad >= 1 && pad <= 16 && pad <= out.length) {
    let ok = true;
    for (let i = out.length - pad; i < out.length; i++) if (out[i] !== pad) { ok = false; break; }
    if (ok) return out.slice(0, out.length - pad);
  }
  return out;
}

export default function (hg) {
  // ---------- 状态（hg.storage 落盘：线路/游客 token/卡片） ----------
  let state = null;
  let statePromise = null;
  function validHost(u) {
    return typeof u === "string" && /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(u);
  }
  async function loadState() {
    if (state) return state;
    if (!statePromise) {
      statePromise = (async () => {
        let s = {};
        try {
          const saved = await hg.storage.get("state");
          if (saved && typeof saved === "object") s = saved;
        } catch (e) { /* 存储不可用用默认 */ }
        const hosts = Array.isArray(s.hosts) ? s.hosts.filter(validHost) : [];
        state = {
          hosts: hosts.length
            ? hosts.concat(DEFAULT_HOSTS.filter((h) => hosts.indexOf(h) < 0))
            : DEFAULT_HOSTS.slice(),
          cards: s.cards && typeof s.cards === "object" ? s.cards : {},
          guest: s.guest && typeof s.guest === "object" ? s.guest : {},
        };
        const current = hg.endpoint && hg.endpoint.current;
        if (current && validHost(current.url) && state.hosts.indexOf(current.url) >= 0) {
          state.hosts = [current.url].concat(state.hosts.filter((h) => h !== current.url));
        }
        return state;
      })();
    }
    return statePromise;
  }
  async function saveState() {
    try { await hg.storage.set("state", state); } catch (e) { /* 忽略 */ }
  }
  function uuid() {
    const rnd = () => Math.floor(Math.random() * 65536).toString(16).padStart(4, "0");
    return rnd() + rnd() + "-" + rnd() + "-4" + rnd().slice(1) + "-" +
      (8 + Math.floor(Math.random() * 4)).toString(16) + rnd().slice(1) + "-" +
      rnd() + rnd() + rnd();
  }

  // ---------- 接口请求 ----------
  async function fetchText(url, headers, body, ctx, timeoutMs) {
    const res = await hg.http.fetch({
      url,
      method: body == null ? "GET" : "POST",
      headers,
      body: body == null ? undefined : body,
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(9000, timeoutMs || 8000)),
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
    const data = res && res.data != null ? res.data
      : res && res.body != null ? res.body : "";
    return {
      ok: res && (typeof res.ok === "boolean" ? res.ok : res.status >= 200 && res.status < 300),
      status: res && res.status,
      text: String(data),
      url: res && res.url,
    };
  }

  async function apiPost(hostBase, path, data, token, ctx, timeoutMs) {
    const st = await loadState();
    if (!st.guest.uuid) { st.guest.uuid = uuid(); await saveState(); }
    const bodyObj = Object.assign({}, data || {}, {
      device_id: st.guest.uuid, brand: "BROWSER", model: "Chrome",
      appVer: "124", osVer: "1", timestamp: Math.floor(Date.now() / 1000),
    });
    const enc = b64Encode(aesCbcEncrypt(
      hexBytes(API_KEY_HEX), hexBytes(API_IV_HEX),
      utf8Bytes(JSON.stringify(bodyObj))));
    const headers = {
      "Content-Type": "text/plain",
      "X-Post-Signature": b64Encode(hmacSha256(hexBytes(HMAC_KEY_HEX), utf8Bytes(enc))),
      "User-Agent": UA, Referer: hostBase + "/",
    };
    if (token) headers.Authorization = "Bearer " + token;
    const res = await fetchText(hostBase + "/api" + path, headers, enc, ctx, timeoutMs);
    const text = res.text.trim();
    if (!res.ok || !text) throw new Error("http " + res.status);
    const plain = aesCbcDecrypt(hexBytes(API_KEY_HEX), hexBytes(API_IV_HEX), b64Decode(text));
    if (!plain) throw new Error("decrypt");
    return JSON.parse(utf8String(plain));
  }

  async function discoverHosts(ctx, timeoutMs) {
    const found = [];
    try {
      const res = await fetchText(RELEASE,
        { "User-Agent": UA, "Accept-Encoding": "identity" }, null, ctx, timeoutMs || 6000);
      const re = /href="(https:\/\/[a-z0-9.-]+\.[a-z]{2,})\/?"/gi;
      let m;
      while ((m = re.exec(res.text)) !== null) {
        const h = m[1].toLowerCase();
        if (h.indexOf("laopao01.com") > -1 || h.indexOf("cnzz.com") > -1) continue;
        if (validHost(h) && found.indexOf(h) < 0) found.push(h);
      }
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
    }
    return found.slice(0, 4);
  }

  // 逐线路请求；全挂抓发布页新线路重试一轮；成功线路落盘排最前。
  // 总预算收在 ctx.deadline 内，单次 ≤8 秒。
  async function api(path, data, token, ctx, budgetMs) {
    const st = await loadState();
    const startedAt = Date.now();
    const budget = budgetMs || 22000;
    const deadline = ctx && typeof ctx.deadline === "number"
      ? Math.min(ctx.deadline, startedAt + budget) : startedAt + budget;
    const tried = {};
    let lastErr = null;
    async function attempt(hosts) {
      for (const h of hosts) {
        if (tried[h] || Date.now() > deadline - 2000) continue;
        tried[h] = 1;
        try {
          const out = await apiPost(h, path, data, token, ctx,
            Math.min(8000, deadline - Date.now() - 500));
          if (st.hosts[0] !== h) {
            st.hosts = [h].concat(st.hosts.filter((x) => x !== h));
            await saveState();
          }
          return out;
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          lastErr = e;
        }
      }
      return null;
    }
    let out = await attempt(st.hosts);
    if (!out && Date.now() < deadline - 3000) {
      const fresh = await discoverHosts(ctx, Math.min(6000, deadline - Date.now() - 1000));
      if (fresh.length) {
        st.hosts = fresh.concat(st.hosts.filter((x) => fresh.indexOf(x) < 0));
        await saveState();
        out = await attempt(fresh);
      }
    }
    if (!out) {
      throw new hg.PluginError("NETWORK",
        "老炮线路不可用，请稍后重试" +
        (lastErr ? "（" + String(lastErr.message || lastErr).slice(0, 40) + "）" : ""));
    }
    return out;
  }

  async function guestToken(force, ctx) {
    const st = await loadState();
    const g = st.guest;
    if (!force && g.token && g.expireOn && g.expireOn * 1000 > Date.now() + 3600 * 1000) {
      return g.token;
    }
    if (!g.uuid) g.uuid = uuid();
    const out = await api("/web/user/register/temp", {}, "", ctx);
    const data = out && out.data;
    if (!data || !data.tokens || !data.tokens.accessToken) {
      throw new hg.PluginError("UPSTREAM_ERROR", "老炮游客登录失败，请稍后再试");
    }
    st.guest = {
      uuid: g.uuid, token: data.tokens.accessToken,
      expireOn: Number(data.tokens.expireOn) || 0,
    };
    await saveState();
    return st.guest.token;
  }

  // ---------- 条目 ----------
  function cleanTitle(s) {
    return String(s == null ? "" : s)
      .replace(/&(?:#\d+|#x[0-9a-fA-F]+|[a-zA-Z]+);/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  function parseTime(v) {
    let n = Number(v) || 0;
    if (!n) {
      const t = Date.parse(String(v || ""));
      return isFinite(t) && t > 0 ? t : undefined;
    }
    if (n < 10000000000) n *= 1000;
    return n > 0 ? n : undefined;
  }
  function dateText(ms) {
    if (!ms) return "";
    return new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10);
  }
  function isBlocked(it) {
    if (!it || !it.id) return true;
    if (it.is_vip_video || Number(it.price) > 0) return true;
    if (TITLE_BLOCK.test(String(it.title || ""))) return true;
    const labels = Array.isArray(it.labels) ? it.labels : [];
    for (const l of labels) {
      if (TITLE_BLOCK.test(String((l && (l.name || l.title)) || ""))) return true;
    }
    return false;
  }
  // 封面 ImageRef：尾部密钥加密图，plugin transform 由宿主取图后回调解密
  function coverRef(value, line) {
    const url = String(value || "").trim();
    if (!/^https?:\/\//i.test(url)) return undefined;
    return {
      url: url.replace(/^http:\/\//i, "https://"),
      headers: { "User-Agent": UA, Referer: (line || DEFAULT_HOSTS[0]) + "/" },
      transform: { type: "plugin", name: "laopao-cover", state: { v: 1 } },
    };
  }
  async function toItems(rawItems, categoryLabel) {
    const st = await loadState();
    const line = st.hosts[0];
    const items = [];
    for (const it of rawItems) {
      const cover = coverRef(it.cover, line);
      const publishedAt = parseTime(it.created_time);
      const title = (cleanTitle(it.title) || String(it.id)).slice(0, 200);
      const labels = (Array.isArray(it.labels) ? it.labels : [])
        .map((l) => String((l && (l.name || l.title)) || "")).filter(Boolean);
      const item = {
        id: String(it.id),
        title,
        type: "movie",
        cover,
        backdrop: cover,
        episodeCount: 1,
        entryEpisodeId: "ep-1",
        publishedAt,
        updatedAt: publishedAt,
        year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      };
      const tags = categoryLabel ? [categoryLabel].concat(labels) : labels;
      if (tags.length) item.tags = tags.slice(0, 8);
      items.push(item);
      st.cards[String(it.id)] = {
        title, cover: String(it.cover || ""),
        date: dateText(publishedAt), type: it.type || "long",
      };
    }
    const keys = Object.keys(st.cards);
    while (keys.length > 150) delete st.cards[keys.shift()];
    await saveState();
    return items;
  }
  function listItems(out) {
    const data = out && out.data;
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.videos)) return data.videos;
    if (data && Array.isArray(data.list)) return data.list;
    return [];
  }
  function pageOf(cursor) {
    const p = parseInt(cursor, 10);
    return isFinite(p) && p > 0 ? p : 1;
  }
  async function catalogList(catId, page, ctx) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    if (!cat) throw new hg.PluginError("INVALID_ARGUMENT", "老炮没有分类 " + catId);
    let out;
    if (cat.id === "latest") {
      out = await api("/web/video/list",
        { page, pageSize: 24, video_fields: "card_v1" }, "", ctx);
    } else {
      out = await api("/web/video/browse/column",
        { id: cat.id, page, pageSize: 24, video_fields: "card_v1" }, "", ctx);
    }
    const raw = listItems(out).filter((it) => !isBlocked(it));
    const items = await toItems(raw, cat.label);
    const hasMore = Number(out && out.totalPages) > page || raw.length >= 12;
    return { items, next: hasMore ? String(page + 1) : null };
  }

  // ---------- 详情与播放 ----------
  const detailCache = new Map();
  async function fetchDetail(sid, ctx, fresh) {
    const hit = detailCache.get(sid);
    if (!fresh && hit && Date.now() - hit.t < 120000) return hit.v;
    const st = await loadState();
    const saved = st.cards[sid] || {};
    if (TITLE_BLOCK.test(String(saved.title || ""))) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    const out = await api("/web/video/detail",
      { id: sid, type: saved.type || "long", media_purpose: "browse" }, "", ctx, 24000);
    const data = out && out.data;
    if (!data) throw new hg.PluginError("UPSTREAM_CHANGED", "老炮详情加载失败，请刷新重试");
    if (isBlocked(data)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    const out2 = { data, saved };
    detailCache.set(sid, { t: Date.now(), v: out2 });
    return out2;
  }

  async function mediaDetail(sid, ctx) {
    const { data, saved } = await fetchDetail(sid, ctx, false);
    const st = await loadState();
    const title = (cleanTitle(data.title) || saved.title || sid).slice(0, 200);
    const publishedAt = parseTime(data.created_time) ||
      parseTime(saved.date ? saved.date + "T00:00:00+08:00" : "");
    const coverRaw = /^https?:\/\//i.test(String(data.cover || ""))
      ? String(data.cover) : (saved.cover || "");
    st.cards[sid] = {
      title, cover: coverRaw, date: dateText(publishedAt),
      type: data.type || saved.type || "long",
    };
    await saveState();
    const labels = (Array.isArray(data.labels) ? data.labels : [])
      .map((l) => String((l && (l.name || l.title)) || "")).filter(Boolean);
    const descParts = [];
    if (publishedAt) descParts.push("更新：" + dateText(publishedAt));
    if (labels.length) descParts.push("标签：" + labels.join("、"));
    const cover = coverRef(coverRaw, st.hosts[0]);
    return {
      id: sid,
      title,
      type: "movie",
      cover,
      backdrop: cover,
      description: descParts.join("\n").slice(0, 5000) || undefined,
      tags: labels.slice(0, 8),
      episodeCount: 1,
      publishedAt,
      updatedAt: publishedAt,
      year: publishedAt ? new Date(publishedAt).getFullYear() : undefined,
      playlists: [
        {
          id: "main",
          label: "正片",
          kind: "main",
          episodes: [
            { id: "ep-1", index: 1, label: "正片", title, airDate: publishedAt, thumbnail: cover },
          ],
        },
      ],
    };
  }

  async function resolvePlayback(params, ctx) {
    const sid = String((params && params.mediaId) || "").trim();
    if (!sid) throw new hg.PluginError("INVALID_ARGUMENT", "老炮影片 ID 无效");
    const st = await loadState();
    const saved = st.cards[sid] || {};
    const type = saved.type || "long";
    // reason=refresh 只现取播放地址，不强制重注册（免触发注册限流）；
    // token 失效走下面 401/无 url 时的重注册
    let token = await guestToken(false, ctx);
    let out = await api("/web/video/detail", { id: sid, type }, token, ctx, 26000);
    if (!out || out.code === 401 || !(out.data && out.data.url)) {
      token = await guestToken(true, ctx);
      out = await api("/web/video/detail", { id: sid, type }, token, ctx, 26000);
    }
    const data = out && out.data;
    if (data && isBlocked(data)) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一篇");
    }
    if (data && data.permission && Number(data.permission.code) !== 200) {
      throw new hg.PluginError("CONTENT_LOCKED",
        String(data.permission.message || "该视频暂时无法播放"));
    }
    const url = data && String(data.url || "");
    if (!/^https?:\/\//i.test(url)) {
      throw new hg.PluginError("CONTENT_LOCKED", "老炮未取到播放地址，请刷新详情重试");
    }
    let expiresAt;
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
          format: /\.m3u8(?:$|[?#&])/i.test(url) ? "hls" : "progressive",
          label: "正片",
          serverId: "main",
          headers: { "User-Agent": UA, Referer: st.hosts[0] + "/" },
        },
      ],
      servers: [{ id: "main", label: "线路1" }],
      expiresAt,
    };
  }

  // ---------- 封面 transform（宿主取图后回调，纯计算不联网） ----------
  // 格式：密文 + 尾 48 字节（key32 + iv16）；明文图原样返回。
  async function transformResource(params) {
    const data = params && params.data;
    if (!data || typeof data.length !== "number" || data.length <= 64) {
      return { data, contentType: (params && params.contentType) || "image/jpeg" };
    }
    const bytes = Array.prototype.slice.call(data);
    if (bytes[0] === 0xff && bytes[1] === 0xd8) {
      return { data, contentType: "image/jpeg" };
    }
    const cipher = bytes.slice(0, bytes.length - 48);
    const keyBytes = bytes.slice(bytes.length - 48, bytes.length - 16);
    const ivBytes = bytes.slice(bytes.length - 16);
    const plain = aesCbcDecrypt(keyBytes, ivBytes, cipher);
    if (!plain || plain.length < 100 || plain[0] !== 0xff || plain[1] !== 0xd8) {
      return { data, contentType: (params && params.contentType) || "image/jpeg" };
    }
    return { data: new Uint8Array(plain), contentType: "image/jpeg" };
  }

  // ---------- 能力 ----------
  return {
    home: {
      async getSections(params, ctx) {
        const latest = await catalogList("latest", 1, ctx);
        const sections = [
          {
            id: "latest", title: "最新", layout: "row",
            imageAspect: "landscape", items: latest.items.slice(0, 20), more: true,
          },
        ];
        try {
          const madou = await catalogList("f5_brand_madou", 1, ctx);
          if (madou.items.length) {
            sections.push({
              id: "f5_brand_madou", title: "麻豆传媒", layout: "row",
              imageAspect: "landscape", items: madou.items.slice(0, 20), more: true,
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
      async getCategories() {
        return CATEGORIES.map((c) => ({ id: c.id, label: c.label }));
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
        const out = await api("/web/video/search",
          { content: kw, page, pageSize: 24, video_fields: "card_v1" }, "", ctx);
        const raw = listItems(out).filter((it) => !isBlocked(it));
        const items = await toItems(raw, "");
        const hasMore = Number(out && out.totalPages) > page || raw.length >= 12;
        return { items, next: hasMore ? String(page + 1) : null };
      },
    },

    media: {
      async getDetail(params, ctx) {
        const sid = String((params && params.id) || "").trim();
        if (!sid) throw new hg.PluginError("INVALID_ARGUMENT", "老炮影片 ID 无效");
        return mediaDetail(sid, ctx);
      },
      resolvePlayback,
      async matchUrl(params) {
        const m = /\/play\/([A-Za-z0-9_-]+)(?:\/|$)/.exec(String((params && params.url) || ""));
        return m ? { mediaId: m[1], episodeId: "ep-1" } : null;
      },
    },

    endpoints: {
      async list(params, ctx) {
        const st = await loadState();
        if (params && params.refresh) {
          try {
            const fresh = await discoverHosts(ctx, 7000);
            if (fresh.length) {
              st.hosts = fresh.concat(st.hosts.filter((h) => fresh.indexOf(h) < 0));
              await saveState();
            }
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

    transformResource,
  };
}
