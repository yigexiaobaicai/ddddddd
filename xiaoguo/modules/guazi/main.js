// 瓜子视频（瓜子TV）站源模块
// 接口协议：RSA 加密的会话参数 + AES-CBC 加密的请求/响应 + MD5 签名

const BASE_DOMAINS = [
  "https://api.p76mu6jj.com",
  "https://api.anctjd.com",
  "https://sdapi.r4u3kw.com",
];

const CATEGORIES = [
  { id: "1", name: "电影" },
  { id: "2", name: "电视剧" },
  { id: "3", name: "综艺" },
  { id: "4", name: "动漫" },
];

const UA = "okhttp/3.12.0";
const PHONE_MODEL = "oneplus-oneplusa6000";
const SIGN_SALT = "*&zvdvdvddbfikkkumtmdwqppp?|4Y!s!2br";
const API_HOSTS = BASE_DOMAINS.map(function (u) { return u.replace(/^https?:\/\//, ""); });

// 服务端 RSA 公钥（用于加密请求里的 {"iv","key"}）
const PUB_N = BigInt("0xd4339fbfcbcb0fb1691dd7f4504bae17db9f44530c455c51391e503ae4caabc673ecd09aa8491a23483cb9421c2f44e95a0fa4f04501ca318d8e019e929d079426c0a14c414847da94930aecdff31550cc63b2fe894ba39efe3b9c9722464e05660e1079e4469f5ec0f44906158ff4175ecc51e9ec11e44da42f9db20000f8c9");
const PUB_E = BigInt(65537);

// 应用内嵌 RSA 私钥（用于解密响应里的 keys 字段）
const PRIV_N = BigInt("0x7ba84aad62e2d734268d34f5a336c4e1074578918dc6e6f195de86ac51b18a6c5f32c301e81a49869713a2e02acb0005a6988a7ad50105b5f062c614d7036beb8f175663e608c0b2e2b63cbdd9621676cc523d3ce8353a67efe85c1756537fdbd46d0337713dc142d14b070a653df08ff702235bec0a6de08f64794aa900f58d");
const PRIV_D = BigInt("0x247fb80b1574ff305570b881087bd200d9b497b1deb726d387f8f6a74635b135eba3800bc006824d47aa7418d688b4a8f653700c7172abccd7f74fa03716bb73912a71657d1669555ebf1585f073719a359d778d757153eed436c9a87fa1db5d731faf44c48625dd6dff99396c377dc00bd87480db94c020fb088a299e4a71d");

const RSA_BYTES = 128;

function modPow(base, exp, mod) {
  let result = BigInt(1);
  let b = base % mod;
  let e = exp;
  while (e > BigInt(0)) {
    if ((e & BigInt(1)) === BigInt(1)) result = (result * b) % mod;
    e = e >> BigInt(1);
    b = (b * b) % mod;
  }
  return result;
}

function bytesToBigInt(bytes) {
  let hex = "";
  for (let i = 0; i < bytes.length; i++) hex += (bytes[i] & 255).toString(16).padStart(2, "0");
  return BigInt("0x" + (hex || "0"));
}

function bigIntToBytes(value, length) {
  let hex = value.toString(16);
  if (hex.length > length * 2) throw new Error("RSA 数值溢出");
  hex = hex.padStart(length * 2, "0");
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function rsaEncrypt(text) {
  const msg = host.utf8Encode(text);
  if (msg.length > RSA_BYTES - 11) throw new Error("RSA 明文过长");
  const psLen = RSA_BYTES - 3 - msg.length;
  const block = new Uint8Array(RSA_BYTES);
  block[0] = 0;
  block[1] = 2;
  let filled = 0;
  while (filled < psLen) {
    const random = host.randomBytes(psLen - filled + 8);
    for (let i = 0; i < random.length && filled < psLen; i++) {
      if (random[i] !== 0) {
        block[2 + filled] = random[i];
        filled++;
      }
    }
  }
  block[2 + psLen] = 0;
  for (let i = 0; i < msg.length; i++) block[3 + psLen + i] = msg[i];
  const encrypted = modPow(bytesToBigInt(block), PUB_E, PUB_N);
  return host.base64Encode(bigIntToBytes(encrypted, RSA_BYTES)).replace(/=+$/, "");
}

function rsaDecryptToString(base64Text) {
  let raw = host.base64Decode(String(base64Text || "").trim());
  if (raw.length < RSA_BYTES) {
    // 某些响应会省略 base64 填充，尝试统一补齐
    let text = String(base64Text || "").trim();
    while (text.length % 4 !== 0) text += "=";
    raw = host.base64Decode(text);
  }
  if (raw.length !== RSA_BYTES) throw new Error("RSA 密文长度异常");
  const decrypted = modPow(bytesToBigInt(raw), PRIV_D, PRIV_N);
  const block = bigIntToBytes(decrypted, RSA_BYTES);
  if (block[0] !== 0 || block[1] !== 2) throw new Error("RSA 解密失败");
  let index = 2;
  while (index < block.length && block[index] !== 0) index++;
  if (index >= block.length) throw new Error("RSA 填充无效");
  return host.utf8Decode(block.slice(index + 1));
}

function pkcs7Pad(bytes) {
  const pad = 16 - (bytes.length % 16);
  const out = new Uint8Array(bytes.length + pad);
  out.set(bytes, 0);
  for (let i = bytes.length; i < out.length; i++) out[i] = pad;
  return out;
}

function pkcs7Unpad(bytes) {
  if (!bytes || bytes.length === 0 || bytes.length % 16 !== 0) throw new Error("AES 密文长度异常");
  const pad = bytes[bytes.length - 1];
  if (pad < 1 || pad > 16) throw new Error("AES 填充无效");
  for (let i = bytes.length - pad; i < bytes.length; i++) {
    if (bytes[i] !== pad) throw new Error("AES 填充无效");
  }
  return bytes.slice(0, bytes.length - pad);
}

function aesCbcEncryptHex(text, key, iv) {
  const padded = pkcs7Pad(host.utf8Encode(text));
  const encrypted = host.aesCbcEncrypt(host.utf8Encode(key), host.utf8Encode(iv), padded);
  return host.hexEncode(encrypted);
}

function aesCbcDecryptHex(hexText, key, iv) {
  const bytes = host.hexDecode(String(hexText || "").replace(/[^0-9a-fA-F]/g, ""));
  const decrypted = host.aesCbcDecrypt(host.utf8Encode(key), host.utf8Encode(iv), bytes);
  return host.utf8Decode(pkcs7Unpad(decrypted));
}

function md5Upper(text) {
  return host.hexEncode(host.md5(text)).toUpperCase();
}

function randomFromAlphabet(length, alphabet) {
  const out = [];
  while (out.length < length) {
    const bytes = host.randomBytes(length - out.length + 8);
    for (let i = 0; i < bytes.length && out.length < length; i++) {
      if (bytes[i] >= 256 - (256 % alphabet.length)) continue;
      out.push(alphabet[bytes[i] % alphabet.length]);
    }
  }
  return out.join("");
}

function randomKey() {
  return randomFromAlphabet(16, "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789");
}

function randomHex(byteLength) {
  return host.hexEncode(host.randomBytes(byteLength)).toUpperCase();
}

function formEncode(value) {
  return encodeURIComponent(String(value));
}

function deviceInfo() {
  try {
    const saved = JSON.parse(host.loadState("device") || "null");
    if (saved && typeof saved.old_key === "string" && saved.old_key && typeof saved.new_key === "string" && saved.new_key) {
      return saved;
    }
  } catch (error) {}
  const info = {
    old_key: randomFromAlphabet(24, "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"),
    new_key: randomHex(20),
  };
  try { host.saveState("device", JSON.stringify(info)); } catch (error) {}
  return info;
}

function decryptEnvelope(bodyText) {
  let json;
  try {
    json = JSON.parse(String(bodyText || ""));
  } catch (error) {
    throw new Error("瓜子接口返回内容无法解析");
  }
  const dataField = json && json.data;
  let data = {};
  if (dataField && dataField.keys && dataField.response_key) {
    try {
      const keyInfo = JSON.parse(rsaDecryptToString(dataField.keys));
      const plain = aesCbcDecryptHex(String(dataField.response_key || "").replace(/\\/g, ""), keyInfo.key, keyInfo.iv);
      data = plain ? JSON.parse(plain) : {};
    } catch (error) {
      data = {};
    }
  }
  return { code: Number(json && json.code), msg: String((json && json.msg) || ""), data: data || {} };
}

function requestToken(base, path, payload, token) {
  const key = randomKey();
  const iv = randomKey();
  const encryptedKeys = rsaEncrypt("{\"iv\":\"" + iv + "\",\"key\":\"" + key + "\"}");
  let requestKey = aesCbcEncryptHex(payload, key, iv).toUpperCase();
  const time = String(Math.floor(Date.now() / 1000));
  const signText = "token_id=,token=" + (token || "") + ",phone_type=1,request_key=" + requestKey +
    ",app_id=1,time=" + time + ",keys=" + encryptedKeys + SIGN_SALT;
  const signature = md5Upper(signText);
  const form = [
    ["token", token || ""],
    ["token_id", ""],
    ["phone_type", "1"],
    ["time", time],
    ["phone_model", PHONE_MODEL],
    ["keys", encryptedKeys],
    ["request_key", requestKey],
    ["signature", signature],
    ["app_id", "1"],
    ["ad_version", "1"],
  ].map(function (pair) { return formEncode(pair[0]) + "=" + formEncode(pair[1]); }).join("&");
  const response = host.fetch({
    url: base + path,
    method: "POST",
    headers: {
      "User-Agent": UA,
      "Content-Type": "application/x-www-form-urlencoded",
      "code": "GZ0007",
      "PackageName": "com.kf66ad5d22.i7afec1e3f.e79b5f0c0720261215",
      "Ver": "3.0.6.5",
      "lang": "zh_cn",
      "Referer": base + "/",
    },
    body: form,
    timeoutMs: 20000,
  });
  if (response.status !== 200) throw new Error("瓜子接口 HTTP " + response.status);
  return decryptEnvelope(response.body);
}

function pickBase() {
  const cached = host.cacheGet("base");
  if (cached && API_HOSTS.indexOf(String(cached).replace(/^https?:\/\//, "")) >= 0) return cached;
  for (let i = 0; i < BASE_DOMAINS.length; i++) {
    const base = BASE_DOMAINS[i];
    try {
      const response = host.fetch({
        url: base + "/domain/check",
        method: "GET",
        headers: { "User-Agent": UA },
        timeoutMs: 8000,
      });
      if (response.status === 200) {
        host.cacheSet("base", base, 600000);
        return base;
      }
    } catch (error) {}
  }
  throw new Error("瓜子接口域名均无法访问，请检查网络或稍后再试");
}

function apiSession() {
  const cached = host.cacheGet("session");
  if (cached && typeof cached === "object" && cached.token && cached.base) return cached;
  const base = pickBase();
  const device = deviceInfo();
  let token = "";
  let lastMessage = "";
  try {
    const signedIn = requestToken(base, "/App/Authentication/Device/signIn", JSON.stringify({
      new_key: device.new_key,
      old_key: device.old_key,
    }), "");
    if (signedIn.code === 200 && signedIn.data && signedIn.data.token) {
      token = String(signedIn.data.token);
    } else {
      lastMessage = signedIn.msg || "";
    }
  } catch (error) {
    lastMessage = error && error.message ? error.message : String(error);
  }
  if (!token) {
    const registered = requestToken(base, "/App/Authentication/Device/signUp", JSON.stringify({
      new_key: device.new_key,
      phone_type: "1",
      code: "",
      old_key: device.old_key,
    }), "");
    if (registered.code === 200 && registered.data && registered.data.token) {
      token = String(registered.data.token);
    } else {
      throw new Error("瓜子设备登录失败：" + (registered.msg || lastMessage || "未知错误"));
    }
  }
  const session = { base: base, token: token };
  host.cacheSet("session", session, 1800000);
  return session;
}

function apiPost(path, payload, retried) {
  const session = apiSession();
  const payloadText = JSON.stringify(payload || {});
  let result;
  try {
    result = requestToken(session.base, path, payloadText, session.token);
  } catch (error) {
    if (!retried) {
      host.cacheSet("session", null, 0);
      host.cacheSet("base", null, 0);
      return apiPost(path, payload, true);
    }
    throw error;
  }
  if (result.code === 200) return result.data || {};
  const message = result.msg || "未知错误";
  if (!retried && (result.code === 401 || /登录|token|过期|失效/i.test(message))) {
    host.cacheSet("session", null, 0);
    return apiPost(path, payload, true);
  }
  throw new Error("瓜子接口错误（" + result.code + "）：" + message);
}

function loginOnBase(base) {
  const device = deviceInfo();
  let token = "";
  try {
    const signedIn = requestToken(base, "/App/Authentication/Device/signIn", JSON.stringify({
      new_key: device.new_key,
      old_key: device.old_key,
    }), "");
    if (signedIn.code === 200 && signedIn.data && signedIn.data.token) token = String(signedIn.data.token);
  } catch (error) {}
  if (!token) {
    try {
      const registered = requestToken(base, "/App/Authentication/Device/signUp", JSON.stringify({
        new_key: device.new_key,
        phone_type: "1",
        code: "",
        old_key: device.old_key,
      }), "");
      if (registered.code === 200 && registered.data && registered.data.token) token = String(registered.data.token);
    } catch (error) {}
  }
  return token;
}

// CDN 播放地址中的时间戳过期（服务端节点时钟偏差时会返回已过期地址），需要换域名重试
function isFreshMediaUrl(address) {
  const match = String(address || "").match(/\/(\d{14})\//);
  if (!match) return true;
  const s = match[1];
  const issued = Date.UTC(
    parseInt(s.slice(0, 4), 10), parseInt(s.slice(4, 6), 10) - 1, parseInt(s.slice(6, 8), 10),
    parseInt(s.slice(8, 10), 10), parseInt(s.slice(10, 12), 10), parseInt(s.slice(12, 14), 10)
  ) - 8 * 3600 * 1000;
  return issued > Date.now() - 120000;
}

function normalizeMediaAddress(value) {
  let address = String(value || "").trim();
  if (address.indexOf("//") === 0) address = "https:" + address;
  return address;
}

function normalizeTags(list, fallbackText) {
  const tags = [];
  function add(value) {
    const text = String(value === undefined || value === null ? "" : value).trim();
    if (text && tags.indexOf(text) < 0 && tags.length < 12) tags.push(text);
  }
  if (Array.isArray(list)) {
    for (let i = 0; i < list.length; i++) add(list[i]);
  } else if (fallbackText) {
    const parts = String(fallbackText).split(/[,，/|\s]+/);
    for (let i = 0; i < parts.length; i++) add(parts[i]);
  }
  return tags;
}

const CATEGORY_BY_TID = { "1": "电影", "2": "电视剧", "3": "综艺", "4": "动漫" };

function categoryLabel(item) {
  if (!item) return "其他";
  const tid = String(item.t_id !== undefined && item.t_id !== null && item.t_id !== "" ? item.t_id : (item.tid !== undefined && item.tid !== null ? item.tid : "")).trim();
  if (CATEGORY_BY_TID[tid]) return CATEGORY_BY_TID[tid];
  const rawTags = item.tags || item.videoTag || item.vod_class || item.vod_category || "";
  const text = Array.isArray(rawTags) ? rawTags.join(",") : String(rawTags);
  const names = ["电影", "电视剧", "综艺", "动漫"];
  for (let i = 0; i < names.length; i++) {
    if (text.indexOf(names[i]) >= 0) return names[i];
  }
  return "其他";
}

function toDrama(item) {
  if (!item || item.vod_id === undefined || item.vod_id === null) return null;
  const sourceId = String(item.vod_id).trim();
  if (!sourceId) return null;
  const name = String(item.vod_name || item.vod_title || "").trim() || ("瓜子视频 " + sourceId);
  const pic = String(item.vod_pic || "").trim();
  const remark = String(item.new_continue || item.vod_title || "").trim().slice(0, 64);
  const score = String(item.vod_scroe || "").trim();
  const tags = normalizeTags(item.tags, item.vod_class);
  const drama = {
    id: host.dramaId(sourceId),
    source: host.source,
    sourceId: sourceId,
    title: name,
    name: name,
    category: categoryLabel(item),
    desc: "",
    intro: "",
    cover: pic,
    coverUrl: pic,
    remark: remark,
    score: score,
    tags: tags,
  };
  const total = parseInt(String(item.d_total || item.vod_total || "0"), 10);
  if (total > 0) {
    drama.totalEpisode = total;
    drama.episodeCount = total;
  }
  return drama;
}

function pickPlayParam(item) {
  if (!item) return "";
  const prefer = String(item.default_resolution || "1080");
  const resolutions = [prefer, "1080", "720", "480"];
  const zone = item.play;
  if (zone && typeof zone === "object") {
    for (let i = 0; i < resolutions.length; i++) {
      const cell = zone[resolutions[i]];
      if (cell && String(cell.show_type) === "0" && cell.param) return String(cell.param);
    }
    for (const res in zone) {
      if (!Object.prototype.hasOwnProperty.call(zone, res)) continue;
      const cell = zone[res];
      if (cell && String(cell.show_type) === "0" && cell.param) return String(cell.param);
    }
  }
  const fallback = String(item.default_param || "");
  return fallback.replace(/type=board/i, "type=play");
}

function parseQuery(text) {
  const result = {};
  const parts = String(text || "").split("&");
  for (let i = 0; i < parts.length; i++) {
    if (!parts[i]) continue;
    const index = parts[i].indexOf("=");
    const key = index >= 0 ? parts[i].slice(0, index) : parts[i];
    const value = index >= 0 ? parts[i].slice(index + 1) : "";
    result[decodeURIComponent(key)] = decodeURIComponent(value);
  }
  return result;
}

function validCategory(category) {
  if (category === undefined || category === null || category === "") return true;
  const id = String(category).trim();
  return CATEGORIES.some(function (entry) { return entry.id === id; });
}

function categories() {
  return CATEGORIES.map(function (entry) { return { id: entry.id, name: entry.name }; });
}

function catalogPage(page, category) {
  let currentPage = parseInt(page, 10);
  if (!isFinite(currentPage) || currentPage < 1) currentPage = 1;
  let tid = category === undefined || category === null ? "" : String(category).trim();
  if (!tid) tid = "1";
  if (!validCategory(tid)) throw new Error("瓜子没有分类 " + tid);
  const data = apiPost("/App/IndexList/indexList", {
    tid: tid,
    page: String(currentPage),
    pageSize: 30,
    sort: "d_id",
  });
  const list = Array.isArray(data.list) ? data.list : [];
  const items = [];
  for (let i = 0; i < list.length; i++) {
    const drama = toDrama(list[i]);
    if (drama) items.push(drama);
  }
  const total = parseInt(String(data.total || "0"), 10) || 0;
  const hasMore = total > currentPage * 30;
  return { items: items, hasMore: hasMore };
}

function search(page, query) {
  const keyword = String(query === undefined || query === null ? "" : query).trim();
  if (!keyword) return { items: [], hasMore: false };
  let currentPage = parseInt(page, 10);
  if (!isFinite(currentPage) || currentPage < 1) currentPage = 1;
  const size = 30;
  const data = apiPost("/App/Index/findMoreVod", { keywords: keyword, order_val: "1" });
  const all = Array.isArray(data.list) ? data.list : [];
  const start = (currentPage - 1) * size;
  const slice = all.slice(start, start + size);
  const items = [];
  for (let i = 0; i < slice.length; i++) {
    const drama = toDrama(slice[i]);
    if (drama) items.push(drama);
  }
  return { items: items, hasMore: start + size < all.length };
}

function detail(sourceId) {
  const id = String(sourceId === undefined || sourceId === null ? "" : sourceId).trim();
  if (!/^\d+$/.test(id)) throw new Error("瓜子剧集 ID 无效");
  const session = apiSession();
  const info = apiPost("/App/IndexPlay/playInfo", {
    token_id: "",
    vod_id: id,
    mobile_time: String(Math.floor(Date.now() / 1000)),
    token: session.token,
  });
  const vod = info.vodInfo;
  if (!vod || typeof vod !== "object") throw new Error("瓜子未返回剧集详情");
  const vurl = apiPost("/App/Resource/Vurl/show", { vurl_cloud_id: "2", vod_d_id: id });
  const rawList = Array.isArray(vurl.list) ? vurl.list : [];
  const chapters = [];
  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i] || {};
    const param = pickPlayParam(item);
    if (!param) continue;
    let title = String(item.title || "").trim();
    if (!title) title = "第 " + (chapters.length + 1) + " 集";
    chapters.push({
      id: host.chapterId(id, param),
      source: host.source,
      title: title.slice(0, 128),
      currentEpisode: chapters.length + 1,
      videoUrl: "guazi://play?" + param,
      pageUrl: "guazi://play?" + param,
      referer: session.base + "/",
    });
  }
  if (chapters.length === 0) throw new Error("瓜子暂无可用播放线路");
  const name = String(vod.vod_name || vod.vod_title || "").trim() || ("瓜子视频 " + id);
  const pic = String(vod.vod_pic || "").trim();
  const desc = String(vod.vod_use_content || "").trim().slice(0, 12000);
  const remark = String(vod.new_continue || vod.vod_title || "").trim().slice(0, 64);
  const tags = normalizeTags(vod.videoTag, "");
  const extra = [vod.vod_area, vod.vod_year ? String(vod.vod_year).slice(0, 4) : ""];
  for (let i = 0; i < extra.length; i++) {
    const text = String(extra[i] || "").trim();
    if (text && tags.indexOf(text) < 0 && tags.length < 12) tags.push(text);
  }
  const drama = {
    id: host.dramaId(id),
    source: host.source,
    sourceId: id,
    title: name,
    name: name,
    category: categoryLabel(vod),
    desc: desc,
    intro: desc,
    cover: pic,
    coverUrl: pic,
    remark: remark,
    score: String(vod.vod_scroe || "").trim(),
    tags: tags,
    totalEpisode: chapters.length,
    episodeCount: chapters.length,
  };
  const vodTotal = parseInt(String(vod.vod_total || "0"), 10);
  if (vodTotal > chapters.length) drama.totalEpisode = vodTotal;
  return { drama: drama, chapters: chapters };
}

function resolveMedia(task) {
  const prefix = host.source + ":";
  const dramaId = task && task.dramaId ? String(task.dramaId) : "";
  const sourceId = dramaId.indexOf(prefix) === 0 ? dramaId.slice(prefix.length).trim() : "";
  if (!/^\d+$/.test(sourceId)) throw new Error("瓜子播放任务无效，请重新获取详情");
  const chapter = task && task.chapter ? task.chapter : null;
  let key = "";
  if (chapter && typeof chapter.id === "string") {
    const chapterPrefix = host.chapterId(sourceId, "");
    if (chapter.id.indexOf(chapterPrefix) === 0) key = chapter.id.slice(chapterPrefix.length);
  }
  if (!key && chapter && typeof chapter.pageUrl === "string") key = chapter.pageUrl;
  key = String(key || "").replace(/^guazi:\/\/play\?/, "");
  const params = parseQuery(key);
  if (!params.vurl_id || !params.vod_d_id) throw new Error("瓜子播放参数无效，请刷新详情后重试");
  const resolution = params.resolution || "1080";
  const payload = {
    domain_type: params.domain_type || "8",
    vod_id: params.vod_d_id || sourceId,
    vurl_id: params.vurl_id,
    resolution: resolution,
    type: params.type || "play",
  };
  const payloadText = JSON.stringify(payload);
  const session = apiSession();
  let data = apiPost("/App/Resource/VurlDetail/showOne", payload);
  let address = normalizeMediaAddress(data.url);
  if (address && !isFreshMediaUrl(address)) {
    // 当前域名返回的 CDN 地址已过期，轮询其他域名重试
    const order = [session.base].concat(BASE_DOMAINS.filter(function (b) { return b !== session.base; }));
    for (let round = 0; round < 2 && !isFreshMediaUrl(address); round++) {
      for (let i = 0; i < order.length; i++) {
        const base = order[i];
        if (base === session.base && round === 0) continue;
        try {
          let token = session.token;
          let result = requestToken(base, "/App/Resource/VurlDetail/showOne", payloadText, token);
          if (result.code !== 200 && (result.code === 401 || /登录|token|过期|失效/i.test(result.msg || ""))) {
            token = loginOnBase(base);
            if (token) result = requestToken(base, "/App/Resource/VurlDetail/showOne", payloadText, token);
          }
          if (result.code === 200 && result.data && result.data.url) {
            const candidate = normalizeMediaAddress(result.data.url);
            if (!address || isFreshMediaUrl(candidate)) {
              data = result.data;
              address = candidate;
              if (token && token !== session.token) {
                const updated = { base: base, token: token };
                host.cacheSet("session", updated, 1800000);
                host.cacheSet("base", base, 600000);
              }
              if (isFreshMediaUrl(candidate)) break;
            }
          }
        } catch (error) {}
      }
    }
  }
  if (!/^https?:\/\//i.test(address)) {
    const state = data && data.state ? "（" + data.state + "）" : "";
    throw new Error("瓜子未返回可播放地址" + state);
  }
  const media = {
    url: address,
    quality: parseInt(resolution, 10) || 0,
    credentials: {
      // 播放 CDN 带 Referer/Origin 会 302/403，仅保留 UA
      userAgent: UA,
    },
  };
  return media;
}

module.exports = {
  validCategory: validCategory,
  categories: categories,
  catalogPage: catalogPage,
  search: search,
  detail: detail,
  resolveMedia: resolveMedia,
};
