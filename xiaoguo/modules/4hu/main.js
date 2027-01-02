"use strict";
// 四虎 1.0.0：基于前端静态 JSON + AES-256-CBC 解密的原生 guoapp api:1 插件
// 静态数据：https://portal.instruno.com/public1/json/
// 动态接口回退：https://dy9h62.com/api/v2/
// 封面图：按官方视频详情页逻辑将 .txt 替换为 .jpg（原 .txt 为明文 data:image/jpg;base64,...）

var SITE_ORIGIN = "https://dy9h62.com";
var ALT_ORIGINS = ["https://dy9h62.com", "https://www.4hu.tv"];
var JSON_BASE = "https://portal.instruno.com/public1/json";

var CRYPTO_KEY = "22946bc50fd63164b79df55070a85a92";
var CRYPTO_IV = "kaixin1234567890";

var CDN_POOLS = {
  self: ["https://tdmt9rb9o7z0euxd.ybfzsb.com"],
  actor: ["https://m3u8.73cdn.com", "https://m3u8.74cdn.com"],
  movie: [
    "https://m3u8.41cdn.com",
    "https://m3u8.44cdn.com",
    "https://m3u8.46cdn.com",
    "https://m3u8.47cdn.com",
    "https://m3u8.48cdn.com",
    "https://m3u8.34cdn.com"
  ]
};

var MOBILE_UA = "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
var DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
var PROFILES = [
  { id: "p1", label: "档案1", ua: MOBILE_UA, direct: true },
  { id: "p2", label: "档案2", ua: DESKTOP_UA, direct: false },
  { id: "p3", label: "档案3", ua: MOBILE_UA, direct: false }
];
var currentProfile = PROFILES[0];
var currentCookie = "";

// 由站点 topMenu (la.data) 解密得到的视频分类（已排除图文/小说及广告项）
var CATEGORIES = [
  { id: "0", name: "最新" },
  { id: "4", name: "自拍视频" },
  { id: "5", name: "淫妻作乐" },
  { id: "142", name: "热门探花" },
  { id: "64", name: "国产传媒" },
  { id: "6", name: "开放青年" },
  { id: "119", name: "JVID专区" },
  { id: "139", name: "SWAG专区" },
  { id: "60", name: "直播录屏" },
  { id: "158", name: "AI 黄剧" },
  { id: "9", name: "手机视频" },
  { id: "140", name: "无码破解" },
  { id: "39", name: "动漫卡通" },
  { id: "58", name: "女性向純愛" },
  { id: "65", name: "GIGA女战士" },
  { id: "141", name: "男男视频" },
  { id: "40", name: "无码中字" },
  { id: "43", name: "熟女人妻" },
  { id: "44", name: "美颜巨乳" },
  { id: "41", name: "SM系列" },
  { id: "45", name: "丝袜制服" },
  { id: "118", name: "蕾丝边" },
  { id: "46", name: "中文有码" },
  { id: "47", name: "欧美系列" },
  { id: "28", name: "热门女优" }
];

var BLOCKED_TYPES = {
  "10": true, "11": true, "13": true, "14": true,
  "16": true, "17": true, "18": true, "20": true
};
var BLOCKED_CAT_WORDS = ["娱乐", "娛樂", "博彩", "彩票", "棋牌", "游戏", "遊戲", "广告", "廣告"];
var BLOCKED = [
  "未成年", "未满十八", "未满18", "18岁以下", "幼女", "萝莉",
  "小学生", "初中生", "儿童", "underage", "loli", "schoolgirl"
];

function blockedTitle(t) {
  var s = String(t || "").toLowerCase();
  for (var i = 0; i < BLOCKED.length; i++) {
    if (s.indexOf(BLOCKED[i]) >= 0) return true;
  }
  return false;
}

function blockedCatName(name) {
  var s = String(name || "");
  for (var i = 0; i < BLOCKED_CAT_WORDS.length; i++) {
    if (s.indexOf(BLOCKED_CAT_WORDS[i]) >= 0) return true;
  }
  return false;
}

// ---------- 纯 JS UTF-8 / Base64 / AES-256-CBC (PKCS7) ----------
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
        s[i]     = gmul(a0, 2) ^ gmul(a1, 3) ^ a2 ^ a3;
        s[i + 1] = a0 ^ gmul(a1, 2) ^ gmul(a2, 3) ^ a3;
        s[i + 2] = a0 ^ a1 ^ gmul(a2, 2) ^ gmul(a3, 3);
        s[i + 3] = gmul(a0, 3) ^ a1 ^ a2 ^ gmul(a3, 2);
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
        s[i]     = gmul(a0, 14) ^ gmul(a1, 11) ^ gmul(a2, 13) ^ gmul(a3, 9);
        s[i + 1] = gmul(a0, 9)  ^ gmul(a1, 14) ^ gmul(a2, 11) ^ gmul(a3, 13);
        s[i + 2] = gmul(a0, 13) ^ gmul(a1, 9)  ^ gmul(a2, 14) ^ gmul(a3, 11);
        s[i + 3] = gmul(a0, 11) ^ gmul(a1, 13) ^ gmul(a2, 9)  ^ gmul(a3, 14);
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

// ---------- 网络请求与缓存 ----------
function mergeCookie(existing, headers) {
  var map = {}, order = [];
  function put(pair) {
    var i = pair.indexOf("=");
    if (i <= 0) return;
    var n = pair.slice(0, i).trim(), v = pair.slice(i + 1).trim();
    if (!n) return;
    if (!map.hasOwnProperty(n)) order.push(n);
    map[n] = v;
  }
  String(existing || "").split(";").forEach(function (p) { put(p.trim()); });
  if (headers) {
    Object.keys(headers).forEach(function (key) {
      if (key.toLowerCase() !== "set-cookie") return;
      var values = headers[key];
      if (!Array.isArray(values)) values = [values];
      values.forEach(function (v) { put(String(v || "").split(";")[0].trim()); });
    });
  }
  return order.map(function (n) { return n + "=" + map[n]; }).join("; ");
}

function fetchOnce(url, referer, timeoutMs, profile) {
  profile = profile || currentProfile;
  var headers = {
    "User-Agent": profile.ua,
    "Referer": referer || (SITE_ORIGIN + "/"),
    "Origin": SITE_ORIGIN,
    "Accept": "application/json,text/plain,*/*",
    "Accept-Language": "zh-CN,zh;q=0.9"
  };
  if (currentCookie) headers["Cookie"] = currentCookie;
  var resp = host.fetch({
    url: url,
    followRedirects: true,
    anyStatus: true,
    direct: !!profile.direct,
    timeoutMs: Math.max(800, timeoutMs || 8000),
    headers: headers
  });
  var body = resp && resp.body;
  if (typeof body !== "string") body = host.utf8Decode(body);
  var status = (resp && resp.status) || 0;
  var rh = (resp && resp.headers) || {};
  currentCookie = mergeCookie(currentCookie, rh);
  return { status: status, body: String(body || ""), headers: rh };
}

function fetchDecrypted(urls, cacheKey, cacheTtlMs) {
  if (cacheKey) {
    try {
      var hit = host.cacheGet(cacheKey);
      if (hit) return JSON.parse(hit);
    } catch (e) {}
  }
  var errors = [];
  for (var u = 0; u < urls.length; u++) {
    var targetUrl = urls[u];
    for (var p = 0; p < PROFILES.length; p++) {
      try {
        var r = fetchOnce(targetUrl, SITE_ORIGIN + "/", 8000, PROFILES[p]);
        if (r.status === 404) {
          errors.push(targetUrl + ":HTTP 404");
          break;
        }
        if (r.status >= 200 && r.status < 300 && r.body) {
          var env = JSON.parse(r.body);
          if (env && typeof env.data === "string" && env.data) {
            var parsed = decryptJsonBase64(env.data);
            currentProfile = PROFILES[p];
            if (cacheKey && cacheTtlMs) {
              try { host.cacheSet(cacheKey, JSON.stringify(parsed), cacheTtlMs); } catch (e) {}
            }
            return parsed;
          }
          errors.push(targetUrl + ":响应缺少 data 字段");
        } else {
          errors.push(targetUrl + ":HTTP " + (r.status || 0));
        }
      } catch (e) {
        errors.push(targetUrl + ":" + String((e && e.message) || e));
      }
    }
  }
  throw new Error("四虎数据加载失败（" + errors.slice(0, 4).join("；") + "）");
}

// ---------- 数据映射 ----------
function normalizeCover(url) {
  var u = String(url || "").trim();
  if (!u) return "";
  if (/\.txt(\?|$)/i.test(u)) return u.replace(/\.txt(\?|$)/i, ".jpg$1");
  return u;
}

function isAdItem(item) {
  if (!item || typeof item !== "object") return true;
  // 官方前端中广告位使用 name/url/imgs 字段，正常视频使用 id/title/titlepic
  if (item.name && !item.title) return true;
  if (!item.id) return true;
  if (BLOCKED_TYPES[String(item.classid || "")]) return true;
  if (blockedTitle(item.title)) return true;
  return false;
}

function catNameById(classid) {
  var id = String(classid || "");
  for (var i = 0; i < CATEGORIES.length; i++) {
    if (CATEGORIES[i].id === id) return CATEGORIES[i].name;
  }
  return "";
}

function formatDate(ts) {
  var n = Number(ts) || 0;
  if (!n) return "";
  if (n < 1e12) n *= 1000;
  var d = new Date(n);
  var y = d.getFullYear();
  var m = d.getMonth() + 1;
  var day = d.getDate();
  return y + "-" + (m < 10 ? "0" + m : m) + "-" + (day < 10 ? "0" + day : day);
}

function toDrama(item) {
  var sourceId = String(item.id);
  var title = String(item.title || "").trim();
  var cover = normalizeCover(item.titlepic || "");
  var typeName = String(item.classname || catNameById(item.classid) || "");
  var tags = [];
  if (typeName && !blockedCatName(typeName)) tags.push(typeName);
  if (item.keyboard) {
    String(item.keyboard).split(",").forEach(function (k) {
      k = k.trim();
      if (k && tags.length < 5 && tags.indexOf(k) < 0) tags.push(k);
    });
  }
  return {
    id: host.dramaId(sourceId),
    source: host.source,
    sourceId: sourceId,
    title: title,
    name: title,
    desc: title,
    intro: title,
    cover: cover,
    coverUrl: cover,
    totalEpisode: 1,
    categoryName: typeName,
    remark: item.newstime ? formatDate(item.newstime) : "",
    score: "",
    onlineDate: item.newstime ? formatDate(item.newstime) : "",
    tags: tags
  };
}

function selectCdnPool(video) {
  var bc = video && video.breadcrumb;
  var top = (Array.isArray(bc) && bc[0] && bc[0].title) ? String(bc[0].title) : "";
  if (top === "国产") return CDN_POOLS.self;
  if (top === "女优") return CDN_POOLS.actor;
  return CDN_POOLS.movie;
}

function buildChapters(sourceId, video) {
  var chapters = [];
  var m3u8 = String(video.m3u8 || "").trim();
  var mp4 = String(video.mp4 || "").trim();
  if (m3u8) {
    var pool = selectCdnPool(video);
    for (var i = 0; i < pool.length; i++) {
      var full = /^https?:\/\//i.test(m3u8) ? m3u8 : (pool[i] + (m3u8.charAt(0) === "/" ? "" : "/") + m3u8);
      var idx = chapters.length + 1;
      chapters.push({
        id: host.chapterId(sourceId, String(idx)),
        source: host.source,
        title: pool.length > 1 ? ("线路 " + idx) : "播放",
        videoUrl: full,
        currentEpisode: idx
      });
      if (/^https?:\/\//i.test(m3u8)) break;
    }
  }
  if (mp4 && /^https?:\/\//i.test(mp4)) {
    var mp4Idx = chapters.length + 1;
    chapters.push({
      id: host.chapterId(sourceId, String(mp4Idx)),
      source: host.source,
      title: "MP4 直链",
      videoUrl: mp4,
      currentEpisode: mp4Idx
    });
  }
  return chapters;
}

// ---------- 导出接口 ----------
module.exports = {
  validCategory: function (category) {
    var c = String(category || "").trim();
    if (c === "" || c === "all" || c === "全部" || c === "latest" || c === "0") return true;
    return CATEGORIES.some(function (it) { return it.id === c; });
  },

  categories: function (force) {
    if (!force) {
      try {
        var hit = host.cacheGet("4hu:cats-v1");
        if (hit) {
          var arr = JSON.parse(hit);
          if (Array.isArray(arr) && arr.length) return arr;
        }
      } catch (e) {}
    }
    var result = CATEGORIES.filter(function (c) { return !blockedCatName(c.name) && !BLOCKED_TYPES[c.id]; });
    try { host.cacheSet("4hu:cats-v1", JSON.stringify(result), 86400000); } catch (e) {}
    return result;
  },

  catalogPage: function (page, category) {
    page = Math.max(1, Number(page) || 1);
    var cat = String(category || "").trim();
    if (cat === "" || cat === "all" || cat === "全部" || cat === "latest") cat = "0";
    if (BLOCKED_TYPES[cat]) return { items: [], hasMore: false };

    if (cat === "0") {
      var latestUrls = [JSON_BASE + "/latest.json"];
      for (var o = 0; o < ALT_ORIGINS.length; o++) {
        latestUrls.push(ALT_ORIGINS[o] + "/api/v2/latest?page=" + page);
      }
      var homeData = fetchDecrypted(latestUrls, "4hu:latest:p" + page, 300000);
      var combined = [];
      if (Array.isArray(homeData)) {
        combined = homeData;
      } else if (homeData && typeof homeData === "object") {
        ["latest", "latest2", "movie", "data"].forEach(function (k) {
          if (Array.isArray(homeData[k])) combined = combined.concat(homeData[k]);
        });
      }
      var seen = {}, items = [];
      for (var i = 0; i < combined.length; i++) {
        var it = combined[i];
        if (isAdItem(it) || seen[String(it.id)]) continue;
        // 仅保留视频条目
        if (it.tbname && it.tbname !== "movie") continue;
        seen[String(it.id)] = true;
        items.push(toDrama(it));
      }
      return { items: items, hasMore: false };
    }

    var catUrls = [JSON_BASE + "/category/" + encodeURIComponent(cat) + "-" + page + ".json"];
    for (var j = 0; j < ALT_ORIGINS.length; j++) {
      catUrls.push(ALT_ORIGINS[j] + "/api/v2/category?category=" + encodeURIComponent(cat) + "&page=" + page);
    }
    var catData = fetchDecrypted(catUrls, "4hu:cat:" + cat + ":p" + page, 300000);
    var list = (catData && Array.isArray(catData.data)) ? catData.data : (Array.isArray(catData) ? catData : []);
    var perPage = Number((catData && catData.per_page) || 20) || 20;
    var total = Number((catData && catData.total) || 0) || 0;
    var out = [];
    for (var k = 0; k < list.length; k++) {
      var item = list[k];
      if (isAdItem(item)) continue;
      if (item.tbname && item.tbname !== "movie") continue;
      out.push(toDrama(item));
    }
    var hasMore = total > 0 ? (page * perPage < total) : (out.length >= perPage);
    return { items: out, hasMore: hasMore };
  },

  search: function (page, query) {
    page = Math.max(1, Number(page) || 1);
    query = String(query || "").trim();
    if (!query || blockedTitle(query)) return { items: [], hasMore: false };
    var encKw = aesEncryptUrlSafe(query);
    var urls = [];
    for (var i = 0; i < ALT_ORIGINS.length; i++) {
      urls.push(
        ALT_ORIGINS[i] + "/api/v2/search?keyword=" + encodeURIComponent(encKw) +
        "&classid=0&page=" + page
      );
    }
    var data = fetchDecrypted(urls, "4hu:search:" + encKw + ":p" + page, 120000);
    var list = (data && Array.isArray(data.data)) ? data.data : [];
    var perPage = Number((data && data.per_page) || 50) || 50;
    var total = Number((data && data.total) || 0) || 0;
    var out = [];
    for (var j = 0; j < list.length; j++) {
      var item = list[j];
      if (isAdItem(item)) continue;
      if (item.tbname && item.tbname !== "movie") continue;
      out.push(toDrama(item));
    }
    return { items: out, hasMore: total > 0 ? (page * perPage < total) : false };
  },

  detail: function (sourceId) {
    sourceId = String(sourceId || "").trim();
    if (!/^[A-Za-z0-9_-]+$/.test(sourceId)) throw new Error("四虎视频 ID 无效");
    var urls = [JSON_BASE + "/video/" + encodeURIComponent(sourceId) + ".json"];
    for (var i = 0; i < ALT_ORIGINS.length; i++) {
      urls.push(ALT_ORIGINS[i] + "/api/v2/video?avkey=" + encodeURIComponent(sourceId));
    }
    var video = fetchDecrypted(urls, "4hu:detail:" + sourceId, 120000);
    if (!video || !video.title || blockedTitle(video.title)) {
      throw new Error("该内容不可用");
    }
    if (!video.id) video.id = sourceId;
    var drama = toDrama(video);
    var chapters = buildChapters(sourceId, video);
    if (!chapters.length) throw new Error("该内容暂无可播放地址");
    drama.totalEpisode = chapters.length;
    return { drama: drama, chapters: chapters };
  },

  resolveMedia: function (task) {
    var chapter = (task && task.chapter) || {};
    var url = String(chapter.videoUrl || chapter.video_url || "").trim();
    if (!/^https?:\/\//i.test(url)) throw new Error("播放地址无效，请重新打开详情页");
    var cacheKey = "4hu:play:" + url;
    try {
      var hit = host.cacheGet(cacheKey);
      if (hit && /^https?:\/\//.test(hit)) url = hit;
    } catch (e) {}
    try { host.cacheSet(cacheKey, url, 1200000); } catch (e) {}
    var media = {
      url: url,
      referer: SITE_ORIGIN + "/",
      credentials: {
        cookie: currentCookie,
        referer: SITE_ORIGIN + "/",
        origin: SITE_ORIGIN,
        userAgent: currentProfile.ua,
        omitFetchMetadata: true
      }
    };
    try {
      if (host.prepareWebMedia) return host.prepareWebMedia(media, "四虎");
    } catch (e) {}
    return media;
  },

  _crypto: {
    encrypt: aesEncryptUrlSafe,
    decrypt: aesDecryptUrlSafe,
    decryptJsonBase64: decryptJsonBase64
  }
};
