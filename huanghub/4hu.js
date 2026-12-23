// 四虎 — HGhub 插件 v1.0.1（HPP protocol 1，单文件 ES 模块）
// 导入：插件中心→导入与订阅→直接选本文件 4hu.js（单文件直导入）；
// 或与 manifest.json 放同一专用目录，用「选择列表所在目录」授权后点 manifest.json。
// 本插件 mature=true，导入后若不显示：设置→内容范围选「完整」。
// 由小果四虎 v1.0.0 转写：前端静态 JSON（portal.instruno.com）优先、
// 动态接口 /api/v2/ 回退，响应 data 为 AES-256-CBC 加密的
// base64url 文本。HGhub 无 atob 等浏览器全局，解密/加密关键词用
// 纯 JS 手动实现（不依赖 hg.crypto 未公开签名）。动态域名
// dy9h62.com 会 302 跳到轮换域名（2026-12-23 实测 5cx932.com /
// edyx3h.com，搜索接口可通），成功域名从最终 URL 学下并
// hg.storage 落盘排最前；www.4hu.tv 有 Cloudflare 验证只作兜底。
// 封面 titlepic 的 .txt 是明文 data:image 文本，同路径换 .jpg 为
// 明文 JPEG 直链（实测 200 image/jpeg），故 ImageRef 只带浏览器
// UA/Referer 头、不声明 transform。播放 m3u8 相对路径按面包屑
// 分区拼 CDN 池（国产/女优/电影三池），多 CDN + MP4 直链用
// servers 表达；地址无已知过期时间，不编造 expiresAt。
// v1.0.1 修复分类页超时：分类页会并发调用全部 24 个分类，
// v1.0.0 每类串行等静态源(8s)+多个动态域名，总预算 22s 贴着
// 宿主 25s 上限，手机网络慢即超时且运行时被重建。现改为全局
// 最多 4 个请求并发+同 URL 合并、单请求上限 6s、分类总预算
// 13s、动态回退只试 1 条活线路、分类第一页结果落盘缓存
// 30 分钟(10 分钟内直接返回)、黑名单只拉 1 页、AES 查表加速。
// 分类最新+23，排除热门探花(142)及图文/小说/广告类
// (10/11/13/14/16/17/18/20)：分类栏不展示，最新列表用排除
// 分类前两页 id 黑名单（落盘 2 小时）+ 敏感标题词过滤，搜索按
// classid 过滤，详情拒绝兜底。列表/详情带 publishedAt 更新日期。

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const TITLE_BLOCK =
  /偷拍|偷窥|学生|校园|萝莉|乱伦|迷奸|强奸|下药|未成年|未满十八|未满18|18岁以下|幼女|儿童|痴汉|性骚扰|童颜|探花|隐摄|少女|初中|高中生|小学生|人兽|兽交|underage|loli|schoolgirl/i;

export const meta = {
  id: "4hu",
  name: "四虎",
  version: "1.0.1",
  protocol: 1,
  description: "四虎 · 最新+23 分类 · 加密关键词搜索 · 静态 JSON 优先+动态域名自动学习 · 多 CDN 线路播放",
  kind: "source",
  mature: true,
  allowInsecureHttp: true,
  linkDomains: ["dy9h62.com", "www.4hu.tv", "4hu.tv", "portal.instruno.com"],
  defaultHeaders: { "User-Agent": UA, Referer: "https://dy9h62.com/" },
  timeouts: { read: 25, playback: 30 },
};

const SITE_ORIGIN = "https://dy9h62.com";
const ALT_ORIGIN = "https://www.4hu.tv";
const JSON_BASE = "https://portal.instruno.com/public1/json";

const CDN_POOLS = {
  self: ["https://tdmt9rb9o7z0euxd.ybfzsb.com"],
  actor: ["https://m3u8.73cdn.com", "https://m3u8.74cdn.com"],
  movie: [
    "https://m3u8.41cdn.com",
    "https://m3u8.44cdn.com",
    "https://m3u8.46cdn.com",
    "https://m3u8.47cdn.com",
    "https://m3u8.48cdn.com",
    "https://m3u8.34cdn.com",
  ],
};

// 最新 + 23 个视频分类（已排除热门探花 142 与图文/小说/广告类）
const CATEGORIES = [
  ["latest", "最新"], ["4", "自拍视频"], ["5", "淫妻作乐"],
  ["64", "国产传媒"], ["6", "开放青年"], ["119", "JVID专区"],
  ["139", "SWAG专区"], ["60", "直播录屏"], ["158", "AI 黄剧"],
  ["9", "手机视频"], ["140", "无码破解"], ["39", "动漫卡通"],
  ["58", "女性向純愛"], ["65", "GIGA女战士"], ["141", "男男视频"],
  ["40", "无码中字"], ["43", "熟女人妻"], ["44", "美颜巨乳"],
  ["41", "SM系列"], ["45", "丝袜制服"], ["118", "蕾丝边"],
  ["46", "中文有码"], ["47", "欧美系列"], ["28", "热门女优"],
].map(([id, label]) => ({ id, label }));
const CATEGORY_MAP = {};
for (const c of CATEGORIES) CATEGORY_MAP[c.id] = c.label;
// 142 热门探花；其余为源插件标注的图文/小说/广告类
const EXCLUDED_IDS = {
  142: 1, 10: 1, 11: 1, 13: 1, 14: 1, 16: 1, 17: 1, 18: 1, 20: 1,
};

export default function (hg) {
  // ---------- 文本工具 ----------

  function clean(s) {
    return String(s == null ? "" : s)
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ").trim();
  }

  function parseTs(v) {
    let n = Number(v) || 0;
    if (!n) return undefined;
    if (n < 1e12) n *= 1000;
    return n > 0 ? n : undefined;
  }

  function dateText(ms) {
    return ms ? new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10) : "";
  }

  // 封面 .txt 是明文 data:image 文本，同路径 .jpg 是明文 JPEG 直链
  function coverRef(raw) {
    let url = clean(raw);
    if (!url) return undefined;
    if (url.indexOf("//") === 0) url = "https:" + url;
    if (!/^https?:\/\//i.test(url)) return undefined;
    url = url.replace(/\.txt(\?|$)/i, ".jpg$1");
    return { url, headers: { "User-Agent": UA, Referer: SITE_ORIGIN + "/" } };
  }

  function isBlockedItem(item, denylist) {
    if (!item || typeof item !== "object") return true;
    if (item.name && !item.title) return true; // 广告位
    if (!item.id) return true;
    if (item.tbname && item.tbname !== "movie") return true;
    if (EXCLUDED_IDS[String(item.classid || "")]) return true;
    if (denylist && denylist[String(item.id)]) return true;
    if (TITLE_BLOCK.test(clean(item.title))) return true;
    return false;
  }

  // ---------- 纯 JS UTF-8 / Base64 / AES-256-CBC (PKCS7) ----------
    // HGhub 无 atob/TextEncoder 等浏览器全局，手动实现；密钥为站点前端公开值
    var CRYPTO_KEY = "22946bc50fd63164b79df55070a85a92";
    var CRYPTO_IV = "kaixin1234567890";
  var B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var B64_MAP = {};
  (function () {
    for (var i = 0; i < B64_CHARS.length; i++) B64_MAP[B64_CHARS.charAt(i)] = i;
  })();

  function utf8ToBytes(str) {
    var out = [];
    str = String(str || "");
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        var c2 = str.charCodeAt(++i);
        var cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
        out.push(
          0xf0 | (cp >> 18),
          0x80 | ((cp >> 12) & 0x3f),
          0x80 | ((cp >> 6) & 0x3f),
          0x80 | (cp & 0x3f)
        );
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return out;
  }

  function bytesToUtf8(bytes) {
    var out = [];
    var i = 0;
    var len = bytes.length;
    while (i < len) {
      var b1 = bytes[i++];
      if (b1 < 0x80) {
        out.push(String.fromCharCode(b1));
      } else if ((b1 & 0xe0) === 0xc0 && i < len) {
        var b2 = bytes[i++];
        out.push(String.fromCharCode(((b1 & 0x1f) << 6) | (b2 & 0x3f)));
      } else if ((b1 & 0xf0) === 0xe0 && i + 1 < len) {
        var b2 = bytes[i++], b3 = bytes[i++];
        out.push(String.fromCharCode(((b1 & 0x0f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f)));
      } else if ((b1 & 0xf8) === 0xf0 && i + 2 < len) {
        var b2 = bytes[i++], b3 = bytes[i++], b4 = bytes[i++];
        var cp = ((b1 & 0x07) << 18) | ((b2 & 0x3f) << 12) | ((b3 & 0x3f) << 6) | (b4 & 0x3f);
        cp -= 0x10000;
        out.push(String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff)));
      }
    }
    return out.join("");
  }

  function base64UrlToBytes(input) {
    var s = String(input || "").replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var out = [];
    for (var i = 0; i < s.length; i += 4) {
      var c1 = B64_MAP[s.charAt(i)];
      var c2 = B64_MAP[s.charAt(i + 1)];
      var ch3 = s.charAt(i + 2);
      var ch4 = s.charAt(i + 3);
      var c3 = ch3 === "=" ? 0 : B64_MAP[ch3];
      var c4 = ch4 === "=" ? 0 : B64_MAP[ch4];
      var n = (c1 << 18) | (c2 << 12) | (c3 << 6) | c4;
      out.push((n >> 16) & 0xff);
      if (ch3 !== "=") out.push((n >> 8) & 0xff);
      if (ch4 !== "=") out.push(n & 0xff);
    }
    return out;
  }

  function bytesToBase64Url(bytes) {
    var out = "";
    for (var i = 0; i < bytes.length; i += 3) {
      var b1 = bytes[i];
      var has2 = i + 1 < bytes.length;
      var has3 = i + 2 < bytes.length;
      var b2 = has2 ? bytes[i + 1] : 0;
      var b3 = has3 ? bytes[i + 2] : 0;
      var n = (b1 << 16) | (b2 << 8) | b3;
      out += B64_CHARS.charAt((n >> 18) & 63);
      out += B64_CHARS.charAt((n >> 12) & 63);
      out += has2 ? B64_CHARS.charAt((n >> 6) & 63) : "";
      out += has3 ? B64_CHARS.charAt(n & 63) : "";
    }
    return out.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  var AES_SBOX = [
    0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,
    0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,
    0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,
    0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,
    0x09,0x83,0x2c,0x1a,0x1b,0x6e,0x5a,0xa0,0x52,0x3b,0xd6,0xb3,0x29,0xe3,0x2f,0x84,
    0x53,0xd1,0x00,0xed,0x20,0xfc,0xb1,0x5b,0x6a,0xcb,0xbe,0x39,0x4a,0x4c,0x58,0xcf,
    0xd0,0xef,0xaa,0xfb,0x43,0x4d,0x33,0x85,0x45,0xf9,0x02,0x7f,0x50,0x3c,0x9f,0xa8,
    0x51,0xa3,0x40,0x8f,0x92,0x9d,0x38,0xf5,0xbc,0xb6,0xda,0x21,0x10,0xff,0xf3,0xd2,
    0xcd,0x0c,0x13,0xec,0x5f,0x97,0x44,0x17,0xc4,0xa7,0x7e,0x3d,0x64,0x5d,0x19,0x73,
    0x60,0x81,0x4f,0xdc,0x22,0x2a,0x90,0x88,0x46,0xee,0xb8,0x14,0xde,0x5e,0x0b,0xdb,
    0xe0,0x32,0x3a,0x0a,0x49,0x06,0x24,0x5c,0xc2,0xd3,0xac,0x62,0x91,0x95,0xe4,0x79,
    0xe7,0xc8,0x37,0x6d,0x8d,0xd5,0x4e,0xa9,0x6c,0x56,0xf4,0xea,0x65,0x7a,0xae,0x08,
    0xba,0x78,0x25,0x2e,0x1c,0xa6,0xb4,0xc6,0xe8,0xdd,0x74,0x1f,0x4b,0xbd,0x8b,0x8a,
    0x70,0x3e,0xb5,0x66,0x48,0x03,0xf6,0x0e,0x61,0x35,0x57,0xb9,0x86,0xc1,0x1d,0x9e,
    0xe1,0xf8,0x98,0x11,0x69,0xd9,0x8e,0x94,0x9b,0x1e,0x87,0xe9,0xce,0x55,0x28,0xdf,
    0x8c,0xa1,0x89,0x0d,0xbf,0xe6,0x42,0x68,0x41,0x99,0x2d,0x0f,0xb0,0x54,0xbb,0x16
  ];
  var AES_INV_SBOX = new Array(256);
  var AES_RCON = [0x00,0x01,0x02,0x04,0x08,0x10,0x20,0x40,0x80,0x1b,0x36];
  (function () {
    for (var i = 0; i < 256; i++) AES_INV_SBOX[AES_SBOX[i]] = i;
  })();

  function xtime(a) { return ((a << 1) ^ ((a & 0x80) ? 0x1b : 0)) & 0xff; }
  function gmul(a, b) {
    var p = 0;
    for (var i = 0; i < 8; i++) {
      if (b & 1) p ^= a;
      a = xtime(a);
      b >>= 1;
    }
    return p & 0xff;
  }

  var MUL = {};
  (function () {
    for (const m of [2, 3, 9, 11, 13, 14]) {
      const tab = new Array(256);
      for (let i = 0; i < 256; i++) tab[i] = gmul(i, m);
      MUL[m] = tab;
    }
  })();

  function aes256KeySchedule(keyBytes) {
    var nk = 8, nr = 14, totalWords = 4 * (nr + 1);
    var w = new Array(totalWords * 4);
    for (var i = 0; i < keyBytes.length; i++) w[i] = keyBytes[i];
    var t = [0, 0, 0, 0];
    for (var word = nk; word < totalWords; word++) {
      var base = (word - 1) * 4;
      t[0] = w[base]; t[1] = w[base + 1]; t[2] = w[base + 2]; t[3] = w[base + 3];
      if (word % nk === 0) {
        var tmp = t[0];
        t[0] = AES_SBOX[t[1]] ^ AES_RCON[word / nk];
        t[1] = AES_SBOX[t[2]];
        t[2] = AES_SBOX[t[3]];
        t[3] = AES_SBOX[tmp];
      } else if (word % nk === 4) {
        t[0] = AES_SBOX[t[0]];
        t[1] = AES_SBOX[t[1]];
        t[2] = AES_SBOX[t[2]];
        t[3] = AES_SBOX[t[3]];
      }
      var prev = (word - nk) * 4;
      var cur = word * 4;
      w[cur] = w[prev] ^ t[0];
      w[cur + 1] = w[prev + 1] ^ t[1];
      w[cur + 2] = w[prev + 2] ^ t[2];
      w[cur + 3] = w[prev + 3] ^ t[3];
    }
    return w;
  }

  var AES_ROUND_KEYS = aes256KeySchedule(utf8ToBytes(CRYPTO_KEY));
  var AES_IV_BYTES = utf8ToBytes(CRYPTO_IV);

  function addRoundKey(s, rk, round) {
    var off = round * 16;
    for (var i = 0; i < 16; i++) s[i] ^= rk[off + i];
  }

  function aesEncryptBlock(block, rk) {
    var s = block.slice(0, 16);
    var i, t, r, a0, a1, a2, a3;
    addRoundKey(s, rk, 0);
    for (r = 1; r <= 14; r++) {
      for (i = 0; i < 16; i++) s[i] = AES_SBOX[s[i]];
      // ShiftRows (column-major)
      t = s[1]; s[1] = s[5]; s[5] = s[9]; s[9] = s[13]; s[13] = t;
      t = s[2]; s[2] = s[10]; s[10] = t; t = s[6]; s[6] = s[14]; s[14] = t;
      t = s[15]; s[15] = s[11]; s[11] = s[7]; s[7] = s[3]; s[3] = t;
      if (r < 14) {
        for (i = 0; i < 16; i += 4) {
          a0 = s[i]; a1 = s[i + 1]; a2 = s[i + 2]; a3 = s[i + 3];
          s[i]     = MUL[2][a0] ^ MUL[3][a1] ^ a2 ^ a3;
          s[i + 1] = a0 ^ MUL[2][a1] ^ MUL[3][a2] ^ a3;
          s[i + 2] = a0 ^ a1 ^ MUL[2][a2] ^ MUL[3][a3];
          s[i + 3] = MUL[3][a0] ^ a1 ^ a2 ^ MUL[2][a3];
        }
      }
      addRoundKey(s, rk, r);
    }
    return s;
  }

  function aesDecryptBlock(block, rk) {
    var s = block.slice(0, 16);
    var i, t, r, a0, a1, a2, a3;
    addRoundKey(s, rk, 14);
    for (r = 13; r >= 0; r--) {
      // InvShiftRows
      t = s[13]; s[13] = s[9]; s[9] = s[5]; s[5] = s[1]; s[1] = t;
      t = s[2]; s[2] = s[10]; s[10] = t; t = s[6]; s[6] = s[14]; s[14] = t;
      t = s[3]; s[3] = s[7]; s[7] = s[11]; s[11] = s[15]; s[15] = t;
      for (i = 0; i < 16; i++) s[i] = AES_INV_SBOX[s[i]];
      addRoundKey(s, rk, r);
      if (r > 0) {
        for (i = 0; i < 16; i += 4) {
          a0 = s[i]; a1 = s[i + 1]; a2 = s[i + 2]; a3 = s[i + 3];
          s[i]     = MUL[14][a0] ^ MUL[11][a1] ^ MUL[13][a2] ^ MUL[9][a3];
          s[i + 1] = MUL[9][a0]  ^ MUL[14][a1] ^ MUL[11][a2] ^ MUL[13][a3];
          s[i + 2] = MUL[13][a0] ^ MUL[9][a1]  ^ MUL[14][a2] ^ MUL[11][a3];
          s[i + 3] = MUL[11][a0] ^ MUL[13][a1] ^ MUL[9][a2]  ^ MUL[14][a3];
        }
      }
    }
    return s;
  }

  function aesEncryptUrlSafe(plainText) {
    var data = utf8ToBytes(plainText);
    var pad = 16 - (data.length % 16);
    for (var p = 0; p < pad; p++) data.push(pad);
    var prev = AES_IV_BYTES;
    var out = [];
    for (var i = 0; i < data.length; i += 16) {
      var blk = new Array(16);
      for (var j = 0; j < 16; j++) blk[j] = data[i + j] ^ prev[j];
      var enc = aesEncryptBlock(blk, AES_ROUND_KEYS);
      for (var k = 0; k < 16; k++) out.push(enc[k]);
      prev = enc;
    }
    return bytesToBase64Url(out);
  }

  function aesDecryptUrlSafe(b64Str) {
    var data = base64UrlToBytes(b64Str);
    if (!data.length || data.length % 16 !== 0) {
      throw new Error("密文长度无效");
    }
    var prev = AES_IV_BYTES;
    var out = [];
    for (var i = 0; i < data.length; i += 16) {
      var cblk = data.slice(i, i + 16);
      var dec = aesDecryptBlock(cblk, AES_ROUND_KEYS);
      for (var j = 0; j < 16; j++) out.push(dec[j] ^ prev[j]);
      prev = cblk;
    }
    var pad = out[out.length - 1];
    if (pad > 0 && pad <= 16) {
      var valid = true;
      for (var p = 1; p <= pad; p++) {
        if (out[out.length - p] !== pad) { valid = false; break; }
      }
      if (valid) out = out.slice(0, out.length - pad);
    }
    return bytesToUtf8(out);
  }

  function decryptJsonBase64(b64Str) {
    var txt = aesDecryptUrlSafe(b64Str);
    return JSON.parse(txt);
  }

  // ---------- storage（成功线路 / 黑名单 / 播放信息落盘） ----------

  async function storageGet(key) {
    try { return await hg.storage.get(key); } catch (e) { return null; }
  }
  async function storageSet(key, value, ttlSec) {
    try {
      await hg.storage.set(key, value, ttlSec ? { ttlSec } : undefined);
    } catch (e) { /* 落盘失败不影响本次结果 */ }
  }

  function validOrigin(u) {
    return /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(String(u || ""));
  }

  // 动态接口域名顺序：宿主当前线路 → 落盘成功域名 → dy9h62 跳转入口 → 4hu.tv 兜底
  async function dynamicOrigins() {
    const out = [];
    const push = (u) => {
      u = String(u || "").replace(/\/+$/, "");
      if (validOrigin(u) && u !== JSON_BASE.replace(/\/public1\/json$/, "") &&
          out.indexOf(u) < 0) out.push(u);
    };
    const current = hg.endpoint && hg.endpoint.current;
    if (current) push(current.url);
    push(await storageGet("line"));
    push(SITE_ORIGIN);
    // www.4hu.tv 实测空响应/Cloudflare，只会白等一个超时，不再试
    return out;
  }

  // ---------- 接口请求（信封解密，成功域名学习落盘） ----------

  const payloadCache = new Map();
  const inflight = new Map();
  // 分类页并发调用全部 24 个分类：全局最多 4 个请求在飞，
  // 其余排队；排队超 12s 直接快速失败让用户点重试，
  // 好过撞宿主超时把运行时拖重建。
  let fetchActive = 0;
  const fetchQueue = [];
  function acquireFetchSlot() {
    if (fetchActive < 4) { fetchActive++; return Promise.resolve(); }
    return new Promise((resolve, reject) => {
      const waiter = { resolve, reject, timer: null };
      waiter.timer = setTimeout(() => {
        const i = fetchQueue.indexOf(waiter);
        if (i > -1) fetchQueue.splice(i, 1);
        const e = new Error("加载排队超时，请点重试");
        e.code = "BUSY";
        reject(e);
      }, 12000);
      fetchQueue.push(waiter);
    });
  }
  function releaseFetchSlot() {
    const waiter = fetchQueue.shift();
    if (waiter) {
      clearTimeout(waiter.timer);
      waiter.resolve(); // 槽位直接转交，fetchActive 不变
    } else if (fetchActive > 0) {
      fetchActive--;
    }
  }

  async function fetchEnvelope(url, ctx, timeoutMs) {
    const hit = payloadCache.get(url);
    if (hit && Date.now() - hit.t < hit.ttl) return hit.v;
    const flying = inflight.get(url);
    if (flying) return flying;
    const job = fetchEnvelopeOnce(url, ctx, timeoutMs);
    inflight.set(url, job);
    try { return await job; } finally { inflight.delete(url); }
  }

  async function fetchEnvelopeOnce(url, ctx, timeoutMs) {
    await acquireFetchSlot();
    try {
      return await fetchEnvelopeInner(url, ctx, timeoutMs);
    } finally {
      releaseFetchSlot();
    }
  }

  async function fetchEnvelopeInner(url, ctx, timeoutMs) {
    const res = await hg.http.fetch({
      url,
      method: "GET",
      headers: {
        "User-Agent": UA,
        Referer: SITE_ORIGIN + "/",
        Origin: SITE_ORIGIN,
        Accept: "application/json,text/plain,*/*",
        "Accept-Language": "zh-CN,zh;q=0.9",
      },
      responseType: "text",
      timeoutMs: Math.max(2000, Math.min(6000, timeoutMs || 6000)),
      credentials: "omit",
      signal: ctx && ctx.signal,
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    let env;
    try { env = JSON.parse(String(res.data || "")); } catch (e) {
      throw new Error("响应不是 JSON（可能撞上反爬页）");
    }
    if (!env || typeof env.data !== "string" || !env.data) {
      throw new Error("响应缺少 data 字段");
    }
    const parsed = decryptJsonBase64(env.data);
    // 动态接口最终 URL 的 origin 即当前轮换域名，学下来排最前
    const finalUrl = String(res.url || "");
    const om = /^(https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+)(\/|$)/i.exec(finalUrl);
    if (om && finalUrl.indexOf("/api/v2/") > -1 && validOrigin(om[1])) {
      await storageSet("line", om[1]);
    }
    const ttl = url.indexOf("/video/") > -1 || url.indexOf("avkey=") > -1
      ? 120000 : 300000;
    payloadCache.set(url, { t: Date.now(), ttl, v: parsed });
    if (payloadCache.size > 200) payloadCache.delete(payloadCache.keys().next().value);
    return parsed;
  }

  async function fetchDecrypted(urls, ctx, budgetMs) {
    const startedAt = Date.now();
    const budget = budgetMs || 13000;
    const deadline =
      ctx && typeof ctx.deadline === "number" ? ctx.deadline : startedAt + budget;
    let lastError = null;
    for (const url of urls) {
      const remain = Math.min(deadline, startedAt + budget) - Date.now();
      if (remain < 2000) break;
      try {
        return await fetchEnvelope(url, ctx, Math.min(6000, remain - 500));
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
        if (e && e.code === "BUSY") {
          throw new hg.PluginError("NETWORK", "四虎加载忙，请点重试");
        }
        lastError = e;
      }
    }
    throw new hg.PluginError(
      "NETWORK",
      "四虎数据加载失败，请稍后重试" +
        (lastError && lastError.message ? "（" + lastError.message + "）" : "")
    );
  }

  // 排除分类（热门探花）前两页 id 黑名单：最新列表条目无 classid，
  // 靠黑名单 + 标题词在列表阶段过滤；落盘 2 小时，建失败不挡列表
  let denyMemo = null;
  async function denylist(ctx) {
    if (denyMemo && Date.now() - denyMemo.t < 7200000) return denyMemo.ids;
    const saved = await storageGet("deny142");
    if (saved && Array.isArray(saved.ids) && Date.now() - (saved.t || 0) < 7200000) {
      const ids = {};
      for (const id of saved.ids) ids[String(id)] = 1;
      denyMemo = { t: saved.t, ids };
      return ids;
    }
    const ids = {};
    try {
      const pages = await Promise.all([1].map(async (p) => {
        try {
          return await fetchEnvelope(
            JSON_BASE + "/category/142-" + p + ".json", ctx, 5000);
        } catch (e) {
          if (e && e.code === "CANCELLED") throw e;
          return null;
        }
      }));
      for (const data of pages) {
        for (const it of (data && data.data) || []) {
          if (it && it.id) ids[String(it.id)] = 1;
        }
      }
    } catch (e) {
      if (e && e.code === "CANCELLED") throw e;
    }
    denyMemo = { t: Date.now(), ids };
    await storageSet("deny142", { t: denyMemo.t, ids: Object.keys(ids) }, 7200);
    return ids;
  }

  // ---------- 数据映射 ----------

  function toItem(item, fallbackLabel) {
    const cid = String(item.id);
    const publishedAt = parseTs(item.newstime);
    const catName = clean(item.classname) ||
      CATEGORY_MAP[String(item.classid || "")] || fallbackLabel || "";
    const tags = [];
    if (catName) tags.push(catName);
    if (item.keyboard) {
      for (const k of String(item.keyboard).split(",")) {
        const t = clean(k);
        if (t && tags.length < 5 && tags.indexOf(t) < 0) tags.push(t);
      }
    }
    const cover = coverRef(item.titlepic);
    return {
      id: cid,
      title: clean(item.title).slice(0, 200) || "视频 " + cid,
      type: "movie",
      cover,
      backdrop: cover,
      tags: tags.length ? tags : undefined,
      episodeCount: 1,
      entryEpisodeId: "ep-0",
      publishedAt,
      updatedAt: publishedAt,
    };
  }

  function mapList(list, fallbackLabel, deny) {
    const items = [];
    const seen = {};
    for (const raw of list || []) {
      if (isBlockedItem(raw, deny) || seen[String(raw.id)]) continue;
      seen[String(raw.id)] = 1;
      items.push(toItem(raw, fallbackLabel));
    }
    return items;
  }

  const pageOf = (c) => {
    const p = parseInt(c, 10);
    return isFinite(p) && p > 0 ? p : 1;
  };

  // 分类第一页落盘缓存：运行时重建后内存缓存全丢，落盘的
  // 还在；10 分钟内直接返回，过期先拉新、拉不到用旧的兜底。
  async function catalogList(catId, page, ctx) {
    if (page !== 1) return catalogListFresh(catId, page, ctx);
    const saved = await storageGet("catcache:" + catId);
    const usable = saved && Array.isArray(saved.items) && saved.items.length;
    if (usable && Date.now() - (saved.t || 0) < 600000) {
      return { items: saved.items, next: saved.next || null, total: saved.total };
    }
    try {
      const result = await catalogListFresh(catId, page, ctx);
      if (result.items.length) {
        await storageSet("catcache:" + catId, {
          t: Date.now(), items: result.items,
          next: result.next || null, total: result.total,
        }, 1800);
      }
      return result;
    } catch (e) {
      if (usable && !(e && e.code === "CANCELLED")) {
        return { items: saved.items, next: saved.next || null, total: saved.total };
      }
      throw e;
    }
  }

  async function catalogListFresh(catId, page, ctx) {
    const cat = CATEGORIES.filter((c) => c.id === catId)[0];
    if (!cat) {
      throw new hg.PluginError("INVALID_ARGUMENT", "四虎没有分类 " + catId);
    }
    if (cat.id === "latest") {
      if (page > 1) return { items: [], next: null };
      const [data, deny] = await Promise.all([
        fetchDecrypted([JSON_BASE + "/latest.json"], ctx),
        denylist(ctx),
      ]);
      let combined = [];
      if (Array.isArray(data)) combined = data;
      else if (data && typeof data === "object") {
        for (const k of ["latest", "latest2", "movie", "data"]) {
          if (Array.isArray(data[k])) combined = combined.concat(data[k]);
        }
      }
      return { items: mapList(combined, "最新", deny), next: null };
    }
    const urls = [JSON_BASE + "/category/" + cat.id + "-" + page + ".json"];
    // 动态回退只试最靠前的一条活线路，避免串行等多个超时
    const origins = await dynamicOrigins();
    if (origins.length) {
      urls.push(origins[0] + "/api/v2/category?category=" + cat.id + "&page=" + page);
    }
    const data = await fetchDecrypted(urls, ctx);
    const list = data && Array.isArray(data.data) ? data.data
      : Array.isArray(data) ? data : [];
    const perPage = Number(data && data.per_page) || 28;
    const total = Number(data && data.total) || 0;
    const lastPage = Number(data && data.last_page) || 0;
    const hasMore = lastPage > 0 ? page < lastPage
      : total > 0 ? page * perPage < total : list.length >= perPage;
    return {
      items: mapList(list, cat.label, null),
      next: hasMore ? String(page + 1) : null,
      total: total || undefined,
    };
  }

  async function searchList(kw, page, ctx) {
    if (!kw || TITLE_BLOCK.test(kw)) return { items: [], next: null };
    const encKw = aesEncryptUrlSafe(kw);
    const origins = await dynamicOrigins();
    const urls = [];
    for (const origin of origins) {
      // dy9h62 是跳转入口，每次跳的轮换域名不同，多试两次提高命中
      const tries = origin === SITE_ORIGIN ? 3 : 1;
      for (let i = 0; i < tries; i++) {
        urls.push(origin + "/api/v2/search?keyword=" +
          encodeURIComponent(encKw) + "&classid=0&page=" + page);
      }
    }
    const data = await fetchDecrypted(urls, ctx, 18000);
    const list = data && Array.isArray(data.data) ? data.data : [];
    const kept = list.filter((it) => !isBlockedItem(it, null));
    // 搜索结果无 titlepic，给前 6 条并行补详情封面（静态站并行较慢，
    // 补多了拖搜索；失败保留无图条目，详情页仍有封面）
    await Promise.all(kept.slice(0, 6).map(async (it) => {
      if (it.titlepic) return;
      try {
        const detail = await fetchEnvelope(
          JSON_BASE + "/video/" + encodeURIComponent(String(it.id)) + ".json",
          ctx, 7000);
        if (detail && detail.titlepic) it.titlepic = detail.titlepic;
      } catch (e) {
        if (e && e.code === "CANCELLED") throw e;
      }
    }));
    const perPage = Number(data && data.per_page) || 50;
    const total = Number(data && data.total) || 0;
    return {
      items: mapList(kept, "搜索", null),
      next: total > 0 && page * perPage < total ? String(page + 1) : null,
      total: total || undefined,
    };
  }

  // ---------- 详情与播放 ----------

  function cdnPool(video) {
    const bc = video && video.breadcrumb;
    const top = Array.isArray(bc) && bc[0] && bc[0].title
      ? String(bc[0].title) : "";
    if (top === "国产") return CDN_POOLS.self;
    if (top === "女优") return CDN_POOLS.actor;
    return CDN_POOLS.movie;
  }

  // 播放服务器清单：m3u8 每 CDN 一条 + MP4 直链一条
  function playServers(video) {
    const servers = [];
    const m3u8 = clean(video.m3u8);
    if (m3u8) {
      if (/^https?:\/\//i.test(m3u8)) {
        servers.push({ id: "cdn-0", label: "线路 1", url: m3u8, format: "hls" });
      } else {
        cdnPool(video).forEach((pool, i) => {
          servers.push({
            id: "cdn-" + i,
            label: "线路 " + (i + 1),
            url: pool + (m3u8.charAt(0) === "/" ? "" : "/") + m3u8,
            format: "hls",
          });
        });
      }
    }
    const mp4 = clean(video.mp4);
    if (mp4 && /^https?:\/\//i.test(mp4)) {
      servers.push({ id: "mp4", label: "MP4 直链", url: mp4, format: "progressive" });
    }
    return servers;
  }

  async function fetchVideo(cid, ctx, fresh) {
    if (!fresh) {
      const saved = await storageGet("play:" + cid);
      if (saved && saved.video && saved.video.title) return saved.video;
    }
    const urls = [JSON_BASE + "/video/" + encodeURIComponent(cid) + ".json"];
    for (const origin of (await dynamicOrigins()).slice(0, 2)) {
      urls.push(origin + "/api/v2/video?avkey=" + encodeURIComponent(cid));
    }
    const video = await fetchDecrypted(urls, ctx);
    if (!video || !video.title) {
      throw new hg.PluginError("NOT_FOUND", "四虎未找到视频 " + cid);
    }
    if (EXCLUDED_IDS[String(video.classid || "")] ||
        TITLE_BLOCK.test(clean(video.title))) {
      throw new hg.PluginError("CONTENT_LOCKED", "该内容属于不提供的分类，请换一个");
    }
    if (!video.id) video.id = cid;
    // 只落盘播放必需字段，模块重载后 resolvePlayback 免再请求
    await storageSet("play:" + cid, {
      video: {
        id: video.id, title: video.title, titlepic: video.titlepic,
        m3u8: video.m3u8, mp4: video.mp4, keyboard: video.keyboard,
        classid: video.classid, classname: video.classname || video.category_name,
        newstime: video.newstime, breadcrumb: video.breadcrumb,
      },
    }, 3600);
    return video;
  }

  async function mediaDetail(cid, ctx) {
    const video = await fetchVideo(cid, ctx, false);
    const servers = playServers(video);
    if (!servers.length) {
      throw new hg.PluginError("CONTENT_LOCKED", "四虎该视频暂无可播放地址");
    }
    const base = toItem(video, "");
    const publishedAt = parseTs(video.newstime);
    const descParts = [];
    if (publishedAt) descParts.push("更新：" + dateText(publishedAt));
    if (clean(video.category_name)) descParts.push("分类：" + clean(video.category_name));
    return {
      id: cid,
      title: base.title,
      type: "movie",
      cover: base.cover,
      backdrop: base.backdrop,
      description: descParts.join("\n") || undefined,
      tags: base.tags,
      episodeCount: 1,
      publishedAt,
      updatedAt: publishedAt,
      playlists: [{
        id: "main",
        label: "正片",
        kind: "main",
        episodes: [{
          id: "ep-0", index: 1, label: "正片", title: base.title,
          airDate: publishedAt, thumbnail: base.cover,
        }],
      }],
    };
  }

  async function resolvePlayback(params, ctx) {
    const cid = String((params && params.mediaId) || "").trim();
    if (!/^[A-Za-z0-9_-]+$/.test(cid)) {
      throw new hg.PluginError("INVALID_ARGUMENT", "四虎影片 ID 无效");
    }
    const video = await fetchVideo(cid, ctx, params && params.reason === "refresh");
    const servers = playServers(video);
    if (!servers.length) {
      throw new hg.PluginError("CONTENT_LOCKED", "四虎该视频暂无可播放地址");
    }
    let chosen = servers[0];
    if (params && params.serverId) {
      const hit = servers.filter((s) => s.id === params.serverId)[0];
      if (hit) chosen = hit;
    }
    return {
      streams: [{
        url: chosen.url,
        kind: "media",
        format: chosen.format,
        label: chosen.label,
        serverId: chosen.id,
        headers: {
          "User-Agent": UA,
          Referer: SITE_ORIGIN + "/",
          Origin: SITE_ORIGIN,
        },
      }],
      servers: servers.length > 1
        ? servers.map((s) => ({ id: s.id, label: s.label })) : undefined,
      // m3u8/mp4 地址无已知过期时间，不编造 expiresAt
    };
  }

  // ---------- 能力 ----------

  return {
    home: {
      async getSections(params, ctx) {
        const [latest, hot] = await Promise.all([
          catalogList("latest", 1, ctx),
          catalogList("64", 1, ctx).catch((e) => {
            if (e && e.code === "CANCELLED") throw e;
            return null;
          }),
        ]);
        const sections = [{
          id: "latest", title: "最新", layout: "row",
          imageAspect: "landscape", items: latest.items.slice(0, 20), more: true,
        }];
        if (hot && hot.items.length) {
          sections.push({
            id: "64", title: "国产传媒", layout: "row",
            imageAspect: "landscape", items: hot.items.slice(0, 20), more: true,
          });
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
        return searchList(String(params.query || "").trim(), pageOf(params.cursor), ctx);
      },
    },

    media: {
      async getDetail(params, ctx) {
        const cid = String((params && params.id) || "").trim();
        if (!/^[A-Za-z0-9_-]+$/.test(cid)) {
          throw new hg.PluginError("INVALID_ARGUMENT", "四虎影片 ID 无效");
        }
        return mediaDetail(cid, ctx);
      },
      resolvePlayback,
      async matchUrl(params) {
        const url = String((params && params.url) || "");
        const m = /[?&]avkey=([A-Za-z0-9_-]+)/.exec(url) ||
          /\/(?:video|movie)\/([A-Za-z0-9_-]+)/.exec(url);
        return m ? { mediaId: m[1], episodeId: "ep-0" } : null;
      },
    },

    endpoints: {
      async list(params, ctx) {
        const origins = await dynamicOrigins();
        const all = origins.concat(["https://portal.instruno.com"]);
        return all.map((url) => ({
          id: url.replace("https://", ""),
          label: url === "https://portal.instruno.com"
            ? "portal.instruno.com（静态数据）" : url.replace("https://", ""),
          url,
        }));
      },
    },
  };
}
