// 老炮官网 — 小果影视站源模块（模块 API 1）
// Nuxt 前端站，接口同域 /api/web/*，请求体 AES-256-CBC 加密 +
// X-Post-Signature HMAC-SHA256 签名，响应同密钥加密（密钥在前端包内）。
// 列表/分类/搜索免登录；详情播放需游客 token（register/temp，落盘复用）。
// 封面是尾部带密钥的 AES 加密图：cover 给 http 原图，coverAddress
// 现抓现解密回 data URI（列表不预抓，不拖慢首屏）。
// 线路：发布页 laopao01.com 两条线路，全挂抓发布页解析新线路。
// 排除探花/偷拍/学生/乱伦/泄密流出等敏感栏目，敏感标题/标签在
// 列表和搜索阶段过滤。详情显示更新日期（created_time）。

const SOURCE_NAME = "老炮";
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
].map(([id, name]) => ({ id, name }));
const TITLE_BLOCK = /偷拍|探花|学生|校园|校花|萝莉|乱伦|迷奸|强奸|下药|破处|未成年|私拍|泄密|流出|处女|少女|幼女|初中|高中|小学|母子|父女|兄妹|姐弟|嫂子|弟媳|表妹|侄女|岳母|丈母娘|师生|猎奇|重口|人兽|AI换脸|换脸|厕拍|隐蔽拍摄|约炮|外围|空降/;

// ---------- 字节/编码工具 ----------
function hexBytes(hex) {
  const out = [];
  for (let i = 0; i < hex.length; i += 2) out.push(parseInt(hex.substr(i, 2), 16));
  return out;
}
function utf8Bytes(str) {
  const s = unescape(encodeURIComponent(String(str)));
  const out = [];
  for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i) & 255);
  return out;
}
function utf8String(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    s += String.fromCharCode.apply(null, bytes.slice(i, i + 8192));
  }
  try { return decodeURIComponent(escape(s)); } catch (e) { return s; }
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
    let [a,b,c,d,e,f,g,h] = H;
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

// ---------- AES-256-CBC 加密（纯 JS，请求体用；解密走宿主） ----------
const AES_SBOX = (() => {
  const p = [], q = [];
  let x = 1;
  for (let i = 0; i < 255; i++) {
    p[i] = x; q[x] = i;
    x ^= (x << 1) & 255; if (x & 256) x ^= 0x11b; x &= 255;
    // 生成元 3: x = x*2 ^ x
    // 上面已乘 2，再异或原值需在乘前保存，改用查表法重算见下
  }
  // 用标准构造重算：逆元 + 仿射变换
  const sbox = new Array(256);
  const gfMul = (a, b) => {
    let r = 0;
    while (b) { if (b & 1) r ^= a; a = (a << 1) ^ ((a & 128) ? 0x11b : 0); a &= 255; b >>= 1; }
    return r;
  };
  const gfInv = (a) => {
    if (!a) return 0;
    let r = 1;
    for (let i = 0; i < 254; i++) r = gfMul(r, a);
    return r;
  };
  for (let i = 0; i < 256; i++) {
    const inv = gfInv(i);
    let s = inv;
    for (let n = 1; n <= 4; n++) s ^= ((inv << n) | (inv >> (8 - n))) & 255;
    sbox[i] = (s ^ 0x63) & 255;
  }
  return sbox;
})();
function aesEncryptBlock(block, roundKeys) {
  const s = block.slice();
  const addKey = (round) => { for (let i = 0; i < 16; i++) s[i] ^= roundKeys[round * 16 + i]; };
  const xtime = (a) => ((a << 1) ^ ((a & 128) ? 0x1b : 0)) & 255;
  addKey(0);
  for (let round = 1; round <= 14; round++) {
    for (let i = 0; i < 16; i++) s[i] = AES_SBOX[s[i]];
    // ShiftRows（列主序：s[col*4+row]）
    const t = s.slice();
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) s[c * 4 + r] = t[((c + r) % 4) * 4 + r];
    if (round < 14) {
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
function aesCbcEncrypt(keyBytes, ivBytes, plainBytes) {
  // 密钥扩展（AES-256，Nk=8，Nr=14）
  const w = keyBytes.slice();
  const rcon = [1,2,4,8,16,32,64];
  for (let i = 8; i < 60; i++) {
    let t = w.slice((i - 1) * 4, i * 4);
    if (i % 8 === 0) {
      t = [AES_SBOX[t[1]] ^ rcon[i / 8 - 1], AES_SBOX[t[2]], AES_SBOX[t[3]], AES_SBOX[t[0]]];
    } else if (i % 8 === 4) {
      t = t.map((b) => AES_SBOX[b]);
    }
    for (let j = 0; j < 4; j++) w.push(w[(i - 8) * 4 + j] ^ t[j]);
  }
  const pad = 16 - (plainBytes.length % 16);
  const data = plainBytes.concat(new Array(pad).fill(pad));
  const out = [];
  let prev = ivBytes.slice();
  for (let off = 0; off < data.length; off += 16) {
    const block = data.slice(off, off + 16).map((b, i) => b ^ prev[i]);
    prev = aesEncryptBlock(block, w);
    for (const b of prev) out.push(b);
  }
  return out;
}
function aesCbcDecryptBytes(keyBytes, ivBytes, cipherBytes) {
  let plain = host.aesCbcDecrypt(keyBytes, ivBytes, cipherBytes);
  if (!plain || !plain.length) return null;
  plain = Array.prototype.slice.call(plain);
  const pad = plain[plain.length - 1];
  if (pad >= 1 && pad <= 16 && pad <= plain.length) {
    let ok = true;
    for (let i = plain.length - pad; i < plain.length; i++) if (plain[i] !== pad) { ok = false; break; }
    if (ok) plain = plain.slice(0, plain.length - pad);
  }
  return plain;
}

// ---------- 状态 ----------
let stateCache = null;
function loadState() {
  if (stateCache) return stateCache;
  let s = {};
  try {
    const raw = host.loadState("state");
    if (raw) s = JSON.parse(raw) || {};
  } catch (e) { /* 忽略 */ }
  stateCache = {
    hosts: Array.isArray(s.hosts) && s.hosts.length ? s.hosts : DEFAULT_HOSTS.slice(),
    cards: s.cards && typeof s.cards === "object" ? s.cards : {},
    guest: s.guest && typeof s.guest === "object" ? s.guest : {},
  };
  return stateCache;
}
function saveState() {
  try { host.saveState("state", JSON.stringify(stateCache)); } catch (e) { /* 忽略 */ }
}
function uuid() {
  const rnd = () => Math.floor(Math.random() * 65536).toString(16).padStart(4, "0");
  return rnd() + rnd() + "-" + rnd() + "-4" + rnd().slice(1) + "-" +
    (8 + Math.floor(Math.random() * 4)).toString(16) + rnd().slice(1) + "-" +
    rnd() + rnd() + rnd();
}

// ---------- 接口请求 ----------
function apiPost(hostBase, path, data, token, timeoutMs) {
  const st = loadState();
  if (!st.guest.uuid) { st.guest.uuid = uuid(); saveState(); }
  const body = Object.assign({}, data || {}, {
    device_id: st.guest.uuid, brand: "BROWSER", model: "Chrome",
    appVer: "124", osVer: "1", timestamp: Math.floor(Date.now() / 1000),
  });
  const enc = b64Encode(aesCbcEncrypt(hexBytes(API_KEY_HEX), hexBytes(API_IV_HEX),
    utf8Bytes(JSON.stringify(body))));
  const headers = {
    "Content-Type": "text/plain",
    "X-Post-Signature": b64Encode(hmacSha256(hexBytes(HMAC_KEY_HEX), utf8Bytes(enc))),
    "User-Agent": UA, Referer: hostBase + "/",
  };
  if (token) headers.Authorization = "Bearer " + token;
  const res = host.fetch({
    method: "POST", url: hostBase + "/api" + path, headers,
    body: enc, followRedirects: true, timeoutMs: timeoutMs || 8000,
  });
  const text = res && res.body != null ? String(res.body).trim() : "";
  if (!text) throw new Error("empty");
  const plain = aesCbcDecryptBytes(hexBytes(API_KEY_HEX), hexBytes(API_IV_HEX), b64Decode(text));
  if (!plain) throw new Error("decrypt");
  return JSON.parse(utf8String(plain));
}
function discoverHosts(deadline) {
  const found = [];
  try {
    const res = host.fetch({
      method: "GET", url: RELEASE,
      headers: { "User-Agent": UA, "Accept-Encoding": "identity" },
      followRedirects: true, timeoutMs: 6000,
    });
    const body = res && res.body ? String(res.body) : "";
    const re = /href="(https:\/\/[a-z0-9.-]+\.[a-z]{2,})\/?"/gi;
    let m;
    while ((m = re.exec(body)) !== null) {
      const h = m[1].toLowerCase();
      if (h.indexOf("laopao01.com") > -1 || h.indexOf("cnzz.com") > -1) continue;
      if (found.indexOf(h) < 0) found.push(h);
    }
  } catch (e) { /* 忽略 */ }
  return found.slice(0, 4);
}
function api(path, data, token) {
  const st = loadState();
  const deadline = Date.now() + 14000;
  const tried = {};
  let lastErr = null;
  const attempt = (hosts) => {
    for (const h of hosts) {
      if (tried[h] || Date.now() > deadline) continue;
      tried[h] = 1;
      try {
        const out = apiPost(h, path, data, token, 8000);
        if (st.hosts[0] !== h) {
          st.hosts = [h].concat(st.hosts.filter((x) => x !== h));
          saveState();
        }
        return out;
      } catch (e) { lastErr = e; }
    }
    return null;
  };
  let out = attempt(st.hosts);
  if (!out && Date.now() < deadline) {
    const fresh = discoverHosts(deadline);
    if (fresh.length) {
      st.hosts = fresh.concat(st.hosts.filter((x) => fresh.indexOf(x) < 0));
      saveState();
      out = attempt(fresh);
    }
  }
  if (!out) throw new Error(SOURCE_NAME + "站点打不开" + (lastErr ? " [" + String(lastErr.message || lastErr).slice(0, 60) + "]" : ""));
  return out;
}
function guestToken(force) {
  const st = loadState();
  const g = st.guest;
  if (!force && g.token && g.expireOn && g.expireOn * 1000 > Date.now() + 3600 * 1000) {
    return g.token;
  }
  if (!g.uuid) g.uuid = uuid();
  const out = api("/web/user/register/temp", {}, "");
  const data = out && out.data;
  if (!data || !data.tokens || !data.tokens.accessToken) {
    throw new Error(SOURCE_NAME + "游客登录失败，请稍后再试");
  }
  st.guest = {
    uuid: g.uuid, token: data.tokens.accessToken,
    expireOn: Number(data.tokens.expireOn) || 0,
  };
  saveState();
  return st.guest.token;
}

// ---------- 条目 ----------
function cleanTitle(s) {
  return String(s == null ? "" : s)
    .replace(/&(?:#\d+|#x[0-9a-fA-F]+|[a-zA-Z]+);/g, " ")
    .replace(/\s+/g, " ").trim();
}
function fmtDate(ts) {
  let n = Number(ts) || 0;
  if (!n) return "";
  if (n < 10000000000) n *= 1000;
  const d = new Date(n);
  if (isNaN(d.getTime())) return "";
  const p = (x) => String(x).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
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
function itemToDrama(it, categoryName) {
  const cover = /^https?:\/\//i.test(String(it.cover || "")) ? String(it.cover) : "";
  const date = fmtDate(it.created_time);
  const title = cleanTitle(it.title) || String(it.id);
  const drama = {
    id: host.dramaId(String(it.id)),
    source: host.source,
    sourceId: String(it.id),
    title, name: title, desc: "", intro: "",
    cover, coverUrl: cover,
    channelName: SOURCE_NAME, categoryName: categoryName || "",
    remark: date, totalEpisode: 1,
  };
  const st = loadState();
  st.cards[String(it.id)] = { title, cover, date, type: it.type || "long" };
  const keys = Object.keys(st.cards);
  if (keys.length > 150) delete st.cards[keys[0]];
  saveState();
  return drama;
}
function listItems(out) {
  const data = out && out.data;
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.videos)) return data.videos;
  if (data && Array.isArray(data.list)) return data.list;
  return [];
}
function validCategory(category) {
  if (category == null || category === "") return true;
  const key = String(category && typeof category === "object" ? (category.id || category.name || "") : category).trim();
  return CATEGORIES.some((c) => c.id === key || c.name === key);
}
function categoryOf(category) {
  let key = category;
  if (key && typeof key === "object") key = key.id || key.name || "";
  key = String(key == null ? "" : key).trim();
  return CATEGORIES.filter((c) => c.id === key || c.name === key)[0] || CATEGORIES[0];
}

// ---------- 封面解密（coverAddress 现抓现解，列表不预抓） ----------
function decryptedCoverDataUri(coverUrl) {
  const url = String(coverUrl || "").replace(/([?&])zbv=\d+&?/, "$1").replace(/[?&]$/, "");
  if (!/^https?:\/\//i.test(url)) return "";
  const key = "coverdata:" + url.replace(/^https?:\/\/[^/]+/, "");
  try {
    const hit = host.cacheGet(key);
    if (hit && hit.indexOf("data:") === 0) return hit;
  } catch (e) { /* 忽略 */ }
  const res = host.fetch({
    method: "GET", url,
    headers: { "User-Agent": UA, Referer: loadState().hosts[0] + "/" },
    followRedirects: true, binary: true, timeoutMs: 8000,
  });
  const body = res && res.body;
  if (!body || typeof body.length !== "number" || body.length <= 64) return "";
  const bytes = Array.prototype.slice.call(body);
  // 已是明文图直接回原地址
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return url;
  const cipher = bytes.slice(0, bytes.length - 48);
  const keyBytes = bytes.slice(bytes.length - 48, bytes.length - 16);
  const ivBytes = bytes.slice(bytes.length - 16);
  const plain = aesCbcDecryptBytes(keyBytes, ivBytes, cipher);
  if (!plain || plain.length < 100 || plain[0] !== 0xff || plain[1] !== 0xd8) return "";
  const dataUri = "data:image/jpeg;base64," + host.base64Encode(plain);
  try { host.cacheSet(key, dataUri, 7 * 24 * 3600 * 1000); } catch (e) { /* 忽略 */ }
  return dataUri;
}

module.exports = {
  validCategory,

  categories() {
    return CATEGORIES.map((c) => ({ id: c.id, name: c.name }));
  },

  catalogPage(page, category) {
    const p = Math.max(1, Number(page) || 1);
    const cat = categoryOf(category || "latest");
    let out;
    if (cat.id === "latest") {
      out = api("/web/video/list", { page: p, pageSize: 24, video_fields: "card_v1" }, "");
    } else {
      out = api("/web/video/browse/column",
        { id: cat.id, page: p, pageSize: 24, video_fields: "card_v1" }, "");
    }
    const items = listItems(out).filter((it) => !isBlocked(it));
    return {
      items: items.map((it) => itemToDrama(it, cat.name)),
      hasMore: Number(out && out.totalPages) > p || items.length >= 12,
    };
  },

  search(page, query) {
    const kw = String(query || "").trim();
    if (!kw) return { items: [], hasMore: false };
    const p = Math.max(1, Number(page) || 1);
    const out = api("/web/video/search",
      { content: kw, page: p, pageSize: 24, video_fields: "card_v1" }, "");
    const items = listItems(out).filter((it) => !isBlocked(it));
    return {
      items: items.map((it) => itemToDrama(it, "")),
      hasMore: Number(out && out.totalPages) > p || items.length >= 12,
    };
  },

  detail(sourceId) {
    const sid = String(sourceId || "").trim();
    if (!sid) throw new Error(SOURCE_NAME + "影片 ID 无效，请返回列表刷新");
    const saved = loadState().cards[sid] || {};
    if (TITLE_BLOCK.test(String(saved.title || ""))) {
      throw new Error("该内容属于不提供的分类，请换一篇");
    }
    let out = api("/web/video/detail",
      { id: sid, type: saved.type || "long", media_purpose: "browse" }, "");
    let data = out && out.data;
    if (!data) throw new Error(SOURCE_NAME + "详情加载失败，请刷新重试");
    if (isBlocked(data)) throw new Error("该内容属于不提供的分类，请换一篇");
    const title = cleanTitle(data.title) || saved.title || sid;
    const date = fmtDate(data.created_time) || saved.date || "";
    const cover = /^https?:\/\//i.test(String(data.cover || "")) ? String(data.cover) : (saved.cover || "");
    const st = loadState();
    st.cards[sid] = { title, cover, date, type: data.type || saved.type || "long" };
    saveState();
    const labels = (Array.isArray(data.labels) ? data.labels : [])
      .map((l) => String((l && (l.name || l.title)) || "")).filter(Boolean);
    const desc = (date ? "更新：" + date : "") +
      (labels.length ? (date ? "\n" : "") + "标签：" + labels.join("、") : "");
    const drama = {
      id: host.dramaId(sid), source: host.source, sourceId: sid,
      title, name: title, desc, intro: desc,
      cover, coverUrl: cover,
      channelName: SOURCE_NAME, categoryName: "", remark: date,
      totalEpisode: 1, episodeCount: 1,
    };
    const chapters = [{
      id: host.chapterId(sid, "1"),
      source: host.source,
      title: "正片",
      currentEpisode: 1,
      videoUrl: "laopao:" + sid + ":" + (data.type || saved.type || "long"),
      pageUrl: loadState().hosts[0] + "/play/" + sid + "/" + (data.type || "long"),
      referer: loadState().hosts[0] + "/",
    }];
    return { drama, chapters };
  },

  resolveMedia(task) {
    const chapter = (task && task.chapter) || {};
    const url0 = String(chapter.videoUrl || "");
    if (url0.indexOf("laopao:") !== 0) {
      if (!/^https?:\/\//i.test(url0)) throw new Error(SOURCE_NAME + "播放地址无效，请刷新详情");
      return { url: url0, type: /\.m3u8/i.test(url0) ? "hls" : undefined,
        referer: loadState().hosts[0] + "/", headers: { "User-Agent": UA }, parser: false };
    }
    const parts = url0.split(":");
    const sid = parts[1], type = parts[2] || "long";
    let out = api("/web/video/detail", { id: sid, type }, guestToken(false));
    if (!out || out.code === 401 || !(out.data && out.data.url)) {
      out = api("/web/video/detail", { id: sid, type }, guestToken(true));
    }
    const data = out && out.data;
    if (data && data.permission && Number(data.permission.code) !== 200) {
      throw new Error(String(data.permission.message || "该视频暂时无法播放"));
    }
    const url = data && String(data.url || "");
    if (!/^https?:\/\//i.test(url)) throw new Error(SOURCE_NAME + "未取到播放地址，请刷新详情重试");
    return {
      url,
      type: /\.m3u8(?:$|[?#&])/i.test(url) ? "hls" : undefined,
      referer: loadState().hosts[0] + "/",
      headers: { "User-Agent": UA },
      parser: false,
    };
  },

  coverAddress(drama, sourceId) {
    let cover = "";
    if (typeof drama === "string") cover = drama;
    else if (drama) cover = drama.cover || drama.coverUrl || "";
    if (!cover && sourceId) {
      const saved = loadState().cards[String(sourceId)];
      if (saved) cover = saved.cover || "";
    }
    if (!cover) return "";
    if (String(cover).indexOf("data:") === 0) return String(cover);
    try {
      return decryptedCoverDataUri(cover) || cover;
    } catch (e) {
      return cover;
    }
  },
};
