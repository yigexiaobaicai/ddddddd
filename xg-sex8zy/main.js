const siteCandidates = [
  "https://xingbazy.com",
  "https://www.sex8zy.com",
  "https://www.sex8zy1.com",
  "https://www.sex8zy2.com",
  "https://www.sex8zy3.com",
  "https://www.sex8zy4.com",
  "https://www.sex8zy5.com",
  "https://www.sex8zy6.com",
  "https://www.sex8zy7.com",
  "https://www.sex8zy8.com",
  "https://www.sex8zy9.com",
];

const canonicalHostMap = {
  "xingbazy.com": "https://xingbazy.com",
  "www.xingbazy.com": "https://xingbazy.com",
  "www.sex8zy.com": "https://www.sex8zy.com",
  "sex8zy.com": "https://www.sex8zy.com",
  "www.sex8zy1.com": "https://www.sex8zy1.com",
  "sex8zy1.com": "https://www.sex8zy1.com",
  "www.sex8zy2.com": "https://www.sex8zy2.com",
  "sex8zy2.com": "https://www.sex8zy2.com",
  "www.sex8zy3.com": "https://www.sex8zy3.com",
  "sex8zy3.com": "https://www.sex8zy3.com",
  "www.sex8zy4.com": "https://www.sex8zy4.com",
  "sex8zy4.com": "https://www.sex8zy4.com",
  "www.sex8zy5.com": "https://www.sex8zy5.com",
  "sex8zy5.com": "https://www.sex8zy5.com",
  "www.sex8zy6.com": "https://www.sex8zy6.com",
  "sex8zy6.com": "https://www.sex8zy6.com",
  "www.sex8zy7.com": "https://www.sex8zy7.com",
  "sex8zy7.com": "https://www.sex8zy7.com",
  "www.sex8zy8.com": "https://www.sex8zy8.com",
  "sex8zy8.com": "https://www.sex8zy8.com",
  "www.sex8zy9.com": "https://www.sex8zy9.com",
  "sex8zy9.com": "https://www.sex8zy9.com",
};

const apiPath = "/api.php/provide/vod/";
const channel = "杏吧资源";
const userAgent =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36";

const numericIdPattern = /^[1-9][0-9]{0,17}$/;
const categoryIdPattern = /^[1-9][0-9]{0,5}$/;
const singleTimeoutMs = 10000;
const totalBudgetMs = 45000;
const activeBaseTtlMs = 10 * 60 * 1000;
const cooldownTtlMs = 60 * 1000;
const categoriesTtlMs = 30 * 60 * 1000;
const detailTtlMs = 5 * 60 * 1000;
const maxDetailCacheKeys = 128;

const fallbackCategories = [
  { id: "54", name: "日韩无码" },
  { id: "55", name: "国产主播" },
  { id: "57", name: "日韩精品" },
  { id: "58", name: "欧美劲爆" },
  { id: "59", name: "成人动漫" },
  { id: "60", name: "自拍偷拍" },
  { id: "61", name: "伦理影片" },
  { id: "62", name: "中文字幕" },
  { id: "63", name: "人妻系列" },
  { id: "64", name: "制服诱惑" },
  { id: "65", name: "强奸乱伦" },
  { id: "66", name: "AV明星" },
  { id: "68", name: "SM重味" },
  { id: "70", name: "巨乳尤物" },
  { id: "71", name: "颜射系列" },
  { id: "72", name: "口交视频" },
  { id: "73", name: "自慰系列" },
  { id: "74", name: "教师学生" },
  { id: "75", name: "群P换妻" },
  { id: "76", name: "AI换脸" },
  { id: "78", name: "AV解说" },
  { id: "80", name: "吃瓜黑料" },
  { id: "81", name: "酒店探花" },
  { id: "82", name: "直播裸聊" },
  { id: "83", name: "反差母狗" },
  { id: "84", name: "颜值正义" },
  { id: "85", name: "熟女少妇" },
  { id: "86", name: "人兽乱交" },
  { id: "89", name: "国产传媒" },
  { id: "91", name: "野战车震" },
  { id: "92", name: "SM调教" },
  { id: "93", name: "家庭乱伦" },
  { id: "94", name: "百合女同" },
  { id: "95", name: "学生空姐" },
  { id: "96", name: "撸管必看" },
  { id: "97", name: "偷情少妇" },
  { id: "114", name: "成人黄剧" },
];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function asString(value) {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value).trim();
}

function firstNonEmpty() {
  for (let i = 0; i < arguments.length; i++) {
    const text = asString(arguments[i]);
    if (text !== "") {
      return text;
    }
  }
  return "";
}

function truncate(text, limit) {
  const trimmed = asString(text);
  const chars = Array.from(trimmed);
  return chars.length <= limit ? trimmed : chars.slice(0, limit).join("") + "...";
}

function parsePositiveInt(value) {
  if (typeof value === "number") {
    return isFinite(value) && value >= 1 && Math.floor(value) === value ? value : 0;
  }
  const text = asString(value);
  if (!/^[1-9][0-9]{0,11}$/.test(text)) {
    return 0;
  }
  const num = parseInt(text, 10);
  return isFinite(num) && num >= 1 ? num : 0;
}

function parseNonNegativeInt(value) {
  if (typeof value === "number") {
    return isFinite(value) && value >= 0 ? Math.floor(value) : 0;
  }
  const text = asString(value);
  if (!/^[0-9]{1,12}$/.test(text)) {
    return 0;
  }
  const num = parseInt(text, 10);
  return isFinite(num) && num >= 0 ? num : 0;
}

function htmlUnescape(text) {
  const named = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
  };
  return String(text || "").replace(
    /&(#[xX][0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g,
    function (entity, body) {
      if (body[0] === "#") {
        const code =
          body[1] === "x" || body[1] === "X"
            ? parseInt(body.slice(2), 16)
            : parseInt(body.slice(1), 10);
        if (code > 0 && code <= 0x10ffff) {
          return String.fromCodePoint(code);
        }
        return entity;
      }
      return Object.prototype.hasOwnProperty.call(named, body) ? named[body] : entity;
    }
  );
}

function cleanText(raw) {
  const text = htmlUnescape(String(raw || ""))
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/p>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  return text;
}

function pad2(num) {
  return num < 10 ? "0" + num : String(num);
}

function validCalendarDate(year, month, day) {
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function extractDate(raw) {
  const text = asString(raw);
  const match = text.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!match) {
    return "";
  }
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);
  if (!validCalendarDate(year, month, day)) {
    return "";
  }
  return year + "-" + pad2(month) + "-" + pad2(day);
}

function formatScore(raw) {
  const text = asString(raw);
  if (text === "") {
    return "";
  }
  const num = parseFloat(text);
  if (!isFinite(num) || num <= 0 || num > 10) {
    return "";
  }
  return num.toFixed(1);
}

function formatViews(raw) {
  const hits = parseNonNegativeInt(raw);
  if (hits <= 0) {
    return "";
  }
  if (hits >= 10000) {
    return (hits / 10000).toFixed(1).replace(/\.0$/, "") + "万";
  }
  return String(hits);
}

function parseUrlSafe(raw) {
  try {
    return host.parseUrl(raw);
  } catch (error) {
    return null;
  }
}

function normalizeHttpUrl(raw, baseUrl) {
  let value = htmlUnescape(asString(raw)).replace(/\\\//g, "/");
  if (value === "") {
    return "";
  }
  if (value.startsWith("//")) {
    value = "https:" + value;
  }
  let parsed = parseUrlSafe(value);
  if (!parsed) {
    return "";
  }
  let resolved = value;
  if (!parsed.scheme) {
    try {
      resolved = host.resolveUrl(baseUrl, value);
    } catch (error) {
      return "";
    }
    parsed = parseUrlSafe(resolved);
    if (!parsed) {
      return "";
    }
  }
  const scheme = String(parsed.scheme || "").toLowerCase();
  if ((scheme !== "http" && scheme !== "https") || !parsed.hostname) {
    return "";
  }
  return resolved;
}

function canonicalBaseFromUrl(rawUrl) {
  const parsed = parseUrlSafe(asString(rawUrl));
  if (!parsed || !parsed.hostname) {
    return "";
  }
  const hostName = String(parsed.hostname).toLowerCase().replace(/\.$/, "");
  if (Object.prototype.hasOwnProperty.call(canonicalHostMap, hostName)) {
    return canonicalHostMap[hostName];
  }
  return "";
}

function formatQuery(params) {
  const pairs = [];
  const keys = Object.keys(params);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const value = params[key];
    if (value === undefined || value === null || value === "") {
      continue;
    }
    pairs.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(value)));
  }
  return pairs.join("&");
}

function sanitizeJsonText(raw) {
  let text = String(raw || "");
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }
  const out = [];
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const code = text.charCodeAt(i);
    if (inString) {
      if (escaped) {
        out.push(ch);
        escaped = false;
        continue;
      }
      if (ch === "\\") {
        out.push(ch);
        escaped = true;
        continue;
      }
      if (ch === '"') {
        out.push(ch);
        inString = false;
        continue;
      }
      if (code < 0x20) {
        if (code === 0x0a) {
          out.push("\\n");
        } else if (code === 0x0d) {
          out.push("\\r");
        } else if (code === 0x09) {
          out.push("\\t");
        } else {
          out.push(" ");
        }
        continue;
      }
      out.push(ch);
      continue;
    }
    if (ch === '"') {
      inString = true;
      out.push(ch);
      continue;
    }
    if (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) {
      continue;
    }
    out.push(ch);
  }
  return out.join("");
}

function parseJsonSafely(raw) {
  const text = String(raw || "").trim();
  if (text === "") {
    throw new Error("响应内容为空");
  }
  try {
    return JSON.parse(text);
  } catch (firstError) {
    const cleaned = sanitizeJsonText(text).trim();
    return JSON.parse(cleaned);
  }
}

function runExclusive(fn) {
  if (typeof host.exclusive === "function") {
    return host.exclusive(fn);
  }
  return fn();
}

function readCooldowns() {
  const raw = host.cacheGet("mirrorCooldowns");
  if (!raw) {
    return {};
  }
  try {
    const parsed = JSON.parse(raw);
    return isRecord(parsed) ? parsed : {};
  } catch (error) {
    return {};
  }
}

function markMirrorCooldown(baseUrl, failed) {
  runExclusive(function () {
    const now = Date.now();
    const map = readCooldowns();
    const cleaned = {};
    const keys = Object.keys(map);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const until = Number(map[key]) || 0;
      if (until > now) {
        cleaned[key] = until;
      }
    }
    if (failed) {
      cleaned[baseUrl] = now + cooldownTtlMs;
    } else {
      delete cleaned[baseUrl];
    }
    host.cacheSet("mirrorCooldowns", JSON.stringify(cleaned), cooldownTtlMs * 2);
  });
}

function orderedSites() {
  const now = Date.now();
  const cooldowns = readCooldowns();
  const priority = [];
  const cached = canonicalBaseFromUrl(host.cacheGet("activeBaseUrl"));
  if (cached !== "") {
    priority.push(cached);
  }
  if (typeof host.preferredSite === "function") {
    const preferred = canonicalBaseFromUrl(host.preferredSite());
    if (preferred !== "" && !priority.includes(preferred)) {
      priority.push(preferred);
    }
  }
  for (let i = 0; i < siteCandidates.length; i++) {
    const candidate = siteCandidates[i];
    if (!priority.includes(candidate)) {
      priority.push(candidate);
    }
  }
  const healthy = [];
  const cooling = [];
  for (let i = 0; i < priority.length; i++) {
    const site = priority[i];
    const until = Number(cooldowns[site]) || 0;
    if (until > now) {
      cooling.push(site);
    } else {
      healthy.push(site);
    }
  }
  return healthy.concat(cooling);
}

function requestApi(params) {
  const query = formatQuery(params);
  const sites = orderedSites();
  const startedAt = Date.now();
  let lastError = null;

  for (let i = 0; i < sites.length; i++) {
    const base = sites[i];
    const elapsed = Date.now() - startedAt;
    if (i > 0 && elapsed >= totalBudgetMs - 2500) {
      break;
    }
    const remaining = totalBudgetMs - elapsed;
    const timeoutMs = Math.min(singleTimeoutMs, Math.max(3000, remaining));
    const url = base + apiPath + (query ? "?" + query : "");

    let response;
    try {
      response = host.fetch({
        url,
        method: "GET",
        headers: {
          "User-Agent": userAgent,
          Accept: "application/json, text/plain, */*",
          Referer: base + "/",
        },
        timeoutMs,
        followRedirects: true,
      });
    } catch (error) {
      lastError = error;
      markMirrorCooldown(base, true);
      continue;
    }

    if (!response || response.status < 200 || response.status >= 300) {
      const status = response ? response.status : 0;
      lastError = new Error("接口状态异常 (" + status + ")");
      markMirrorCooldown(base, true);
      continue;
    }

    let data;
    try {
      data = parseJsonSafely(response.body);
    } catch (error) {
      lastError = new Error("接口返回的不是有效 JSON");
      markMirrorCooldown(base, true);
      continue;
    }

    const validPayload =
      isRecord(data) &&
      (Number(data.code) === 1 || Array.isArray(data.list) || Array.isArray(data.class));
    if (!validPayload) {
      const msg = isRecord(data) ? asString(data.msg) : "";
      lastError = new Error(msg || "接口返回结构无效");
      markMirrorCooldown(base, true);
      continue;
    }

    const effectiveBase = canonicalBaseFromUrl(response.url) || base;
    host.cacheSet("activeBaseUrl", effectiveBase, activeBaseTtlMs);
    markMirrorCooldown(base, false);
    if (effectiveBase !== base) {
      markMirrorCooldown(effectiveBase, false);
    }
    return { data, baseUrl: effectiveBase };
  }

  const reason = lastError && lastError.message ? lastError.message : "全部镜像均无法连接";
  throw new Error(channel + "请求失败：" + reason);
}

function cloneFallbackCategories() {
  return fallbackCategories.map(function (entry) {
    return { id: entry.id, name: entry.name };
  });
}

function extractCategories(rawClass) {
  if (!Array.isArray(rawClass)) {
    return [];
  }
  const leaves = [];
  const all = [];
  const seenLeaf = new Set();
  const seenAll = new Set();

  for (let i = 0; i < rawClass.length; i++) {
    const entry = rawClass[i];
    if (!isRecord(entry)) {
      continue;
    }
    const id = asString(entry.type_id);
    const name = truncate(cleanText(entry.type_name), 48);
    if (!categoryIdPattern.test(id) || name === "") {
      continue;
    }
    const pid = parseNonNegativeInt(entry.type_pid);
    if (!seenAll.has(id)) {
      seenAll.add(id);
      all.push({ id, name });
    }
    if (pid > 0 && !seenLeaf.has(id)) {
      seenLeaf.add(id);
      leaves.push({ id, name });
    }
  }
  return leaves.length > 0 ? leaves : all;
}

function parseTags(item) {
  const rawParts = [
    asString(item.vod_tag),
    asString(item.vod_class),
    asString(item.type_name),
  ];
  const tags = [];
  const seen = new Set();
  for (let i = 0; i < rawParts.length; i++) {
    if (rawParts[i] === "") {
      continue;
    }
    const pieces = rawParts[i].split(/[,，、/|]+/);
    for (let j = 0; j < pieces.length; j++) {
      const value = truncate(cleanText(pieces[j]), 32);
      if (value === "" || seen.has(value)) {
        continue;
      }
      seen.add(value);
      tags.push(value);
      if (tags.length >= 16) {
        return tags;
      }
    }
  }
  return tags;
}

function mapDrama(item, baseUrl, episodeTotal) {
  const sourceId = asString(item.vod_id);
  const title = truncate(cleanText(item.vod_name), 512);
  if (!numericIdPattern.test(sourceId) || title === "") {
    return null;
  }
  const cover = normalizeHttpUrl(
    firstNonEmpty(item.vod_pic, item.vod_pic_thumb),
    baseUrl
  );
  const description = truncate(
    cleanText(firstNonEmpty(item.vod_content, item.vod_blurb)),
    4000
  );
  const badge = truncate(
    cleanText(firstNonEmpty(item.vod_remarks, item.vod_duration)),
    64
  );
  const categoryName = truncate(
    cleanText(firstNonEmpty(item.type_name, item.vod_class, "综合")),
    48
  );
  const drama = {
    id: host.dramaId(sourceId),
    source: host.source,
    sourceId,
    title,
    name: title,
    channelName: channel,
    categoryName,
  };
  if (cover !== "") {
    drama.cover = cover;
    drama.coverUrl = cover;
  }
  if (description !== "") {
    drama.desc = description;
    drama.intro = description;
  }
  if (badge !== "") {
    drama.badge = badge;
    drama.remark = badge;
  }
  const tags = parseTags(item);
  if (tags.length > 0) {
    drama.tags = tags;
  }
  const score = formatScore(item.vod_score);
  if (score !== "") {
    drama.score = score;
  }
  const onlineDate = firstNonEmpty(
    extractDate(item.vod_time),
    extractDate(item.vod_pubdate)
  );
  if (onlineDate !== "") {
    drama.onlineDate = onlineDate;
  }
  const views = formatViews(item.vod_hits);
  if (views !== "") {
    drama.views = views;
    drama.heat = views;
  }
  const serial = parsePositiveInt(item.vod_serial);
  const total = episodeTotal > 0 ? episodeTotal : serial > 1 ? serial : 0;
  if (total > 0) {
    drama.totalEpisode = total;
    drama.episodeCount = total;
  }
  return drama;
}

function mapDramaList(rawList, baseUrl) {
  if (!Array.isArray(rawList)) {
    return [];
  }
  const items = [];
  const seen = new Set();
  for (let i = 0; i < rawList.length; i++) {
    const entry = rawList[i];
    if (!isRecord(entry)) {
      continue;
    }
    const drama = mapDrama(entry, baseUrl, 0);
    if (!drama || seen.has(drama.sourceId)) {
      continue;
    }
    seen.add(drama.sourceId);
    items.push(drama);
  }
  return items;
}

function computeHasMore(data, requestedPage, itemCount) {
  if (itemCount === 0) {
    return false;
  }
  const currentPage = parsePositiveInt(data.page) || requestedPage;
  const pageCount = parseNonNegativeInt(data.pagecount);
  if (pageCount > 0) {
    return currentPage < pageCount;
  }
  const total = parseNonNegativeInt(data.total);
  const limit = parsePositiveInt(data.limit);
  if (total > 0 && limit > 0) {
    return currentPage * limit < total;
  }
  return false;
}

function isHlsAddress(address, playFrom) {
  const parsed = parseUrlSafe(address);
  const path = parsed ? String(parsed.path || "").toLowerCase() : "";
  if (/\.m3u8$/i.test(path) || path.includes(".m3u8")) {
    return true;
  }
  if (/\.(mp4|webm|flv|mkv|mov)$/i.test(path)) {
    return false;
  }
  return /m3u8|hls/i.test(String(playFrom || ""));
}

function parseEpisodeSegment(segment, baseUrl, playFrom) {
  const raw = asString(segment);
  if (raw === "") {
    return null;
  }
  let label = "";
  let rawUrl = raw;
  const splitIndex = raw.lastIndexOf("$");
  if (splitIndex >= 0) {
    const after = raw.slice(splitIndex + 1).trim();
    if (/^(https?:|\/\/|\/)/i.test(after)) {
      label = raw.slice(0, splitIndex).trim();
      rawUrl = after;
    }
  }
  const url = normalizeHttpUrl(rawUrl, baseUrl);
  if (url === "") {
    return null;
  }
  return {
    label: truncate(cleanText(label), 128),
    url,
    from: asString(playFrom),
    isHls: isHlsAddress(url, playFrom),
  };
}

function parsePlayGroups(item, baseUrl) {
  const rawUrlText = asString(item.vod_play_url);
  if (rawUrlText === "") {
    return [];
  }
  const fromParts = asString(item.vod_play_from).split("$$$");
  const urlGroups = rawUrlText.split("$$$");
  const groups = [];

  for (let i = 0; i < urlGroups.length; i++) {
    const fromName = asString(fromParts[i]);
    const segments = urlGroups[i].split("#");
    const episodes = [];
    for (let j = 0; j < segments.length; j++) {
      const parsed = parseEpisodeSegment(segments[j], baseUrl, fromName);
      if (parsed) {
        episodes.push(parsed);
      }
    }
    if (episodes.length === 0) {
      continue;
    }
    const hlsPreferred =
      episodes.some(function (ep) {
        return ep.isHls;
      }) || /m3u8/i.test(fromName);
    groups.push({
      index: i,
      from: fromName,
      hlsPreferred,
      episodes,
    });
  }

  groups.sort(function (left, right) {
    if (left.hlsPreferred !== right.hlsPreferred) {
      return left.hlsPreferred ? -1 : 1;
    }
    if (left.episodes.length !== right.episodes.length) {
      return right.episodes.length - left.episodes.length;
    }
    return left.index - right.index;
  });

  return groups;
}

function buildEpisodeLines(groups, baseUrl) {
  if (groups.length === 0) {
    return [];
  }
  const primary = groups[0].episodes;
  const referer = baseUrl + "/";
  const result = [];

  for (let i = 0; i < primary.length; i++) {
    const lines = [];
    const seenUrls = new Set();
    for (let g = 0; g < groups.length; g++) {
      const candidate = groups[g].episodes[i];
      if (!candidate || seenUrls.has(candidate.url)) {
        continue;
      }
      seenUrls.add(candidate.url);
      lines.push({
        url: candidate.url,
        referer,
        isHls: candidate.isHls,
        label: candidate.label,
      });
    }
    const title = primary[i].label || "第 " + (i + 1) + " 集";
    result.push({
      episodeIndex: i + 1,
      title,
      lines,
    });
  }
  return result;
}

function readDetailCache(sourceId) {
  const raw = host.cacheGet("detail:" + sourceId);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw);
    if (isRecord(parsed) && isRecord(parsed.item) && typeof parsed.baseUrl === "string") {
      return parsed;
    }
  } catch (error) {
    return null;
  }
  return null;
}

function writeDetailCache(sourceId, record) {
  runExclusive(function () {
    let keys = [];
    const rawKeys = host.cacheGet("detailKeys");
    if (rawKeys) {
      try {
        const parsed = JSON.parse(rawKeys);
        if (Array.isArray(parsed)) {
          keys = parsed;
        }
      } catch (error) {
        keys = [];
      }
    }
    if (keys.length >= maxDetailCacheKeys) {
      const evictCount = Math.max(1, keys.length - maxDetailCacheKeys + 1);
      const removed = keys.splice(0, evictCount);
      for (let i = 0; i < removed.length; i++) {
        host.cacheSet("detail:" + removed[i], null, 0);
      }
    }
    host.cacheSet("detail:" + sourceId, JSON.stringify(record), detailTtlMs);
    if (!keys.includes(sourceId)) {
      keys.push(sourceId);
    }
    host.cacheSet("detailKeys", JSON.stringify(keys), 0);
  });
}

function fetchDetailRecord(sourceId, forceRefresh) {
  if (!forceRefresh) {
    const cached = readDetailCache(sourceId);
    if (cached) {
      return cached;
    }
  }
  const response = requestApi({ ac: "detail", ids: sourceId });
  const list = Array.isArray(response.data.list) ? response.data.list : [];
  let matched = null;
  for (let i = 0; i < list.length; i++) {
    if (isRecord(list[i]) && asString(list[i].vod_id) === sourceId) {
      matched = list[i];
      break;
    }
  }
  if (!matched) {
    throw new Error(channel + "未找到该视频详情");
  }
  const record = { item: matched, baseUrl: response.baseUrl };
  writeDetailCache(sourceId, record);
  return record;
}

function validCategory(category) {
  if (typeof category !== "string") {
    return false;
  }
  return category === "" || categoryIdPattern.test(category);
}

function parseTaskEpisode(task) {
  const dramaPrefix = host.source + ":";
  const dramaId = asString(task && task.dramaId);
  const sourceId = dramaId.startsWith(dramaPrefix)
    ? dramaId.slice(dramaPrefix.length).trim()
    : "";
  if (!numericIdPattern.test(sourceId)) {
    throw new Error(channel + "视频 ID 无效，请刷新详情");
  }
  const chapter = isRecord(task && task.chapter) ? task.chapter : {};
  const chapterId = asString(chapter.id);
  const chapterPrefix = host.chapterId(sourceId, "");
  let episodeIndex = 0;
  if (chapterId.startsWith(chapterPrefix)) {
    episodeIndex = parsePositiveInt(chapterId.slice(chapterPrefix.length));
  }
  if (episodeIndex <= 0) {
    episodeIndex = parsePositiveInt(task && task.index);
  }
  if (episodeIndex <= 0) {
    episodeIndex = parsePositiveInt(chapter.currentEpisode);
  }
  if (episodeIndex <= 0) {
    throw new Error(channel + "播放分集信息无效，请刷新详情");
  }
  return { sourceId, episodeIndex, chapter };
}

function resolveCandidateMedia(candidates) {
  let primary = null;
  let primaryIndex = -1;
  let lastError = null;

  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    const baseMedia = { url: candidate.url, referer: candidate.referer };
    if (!candidate.isHls) {
      primary = baseMedia;
      primaryIndex = i;
      break;
    }
    try {
      primary = host.prepareWebMedia(baseMedia, channel);
      primaryIndex = i;
      break;
    } catch (error) {
      lastError = error;
    }
  }

  if (!primary) {
    const msg = lastError && lastError.message ? lastError.message : "播放地址不可用";
    throw new Error(channel + "播放解析失败：" + msg);
  }

  if (candidates.length > 1) {
    const variants = [];
    const seen = new Set();
    const pushVariant = function (entry) {
      const address = asString(entry && entry.url);
      if (address === "" || seen.has(address)) {
        return;
      }
      seen.add(address);
      variants.push(entry);
    };
    const primaryCopy = Object.assign({}, primary);
    delete primaryCopy.variants;
    pushVariant(primaryCopy);
    for (let i = 0; i < candidates.length; i++) {
      if (i === primaryIndex) {
        continue;
      }
      pushVariant({
        url: candidates[i].url,
        referer: candidates[i].referer,
      });
    }
    if (variants.length > 1) {
      return Object.assign({}, primary, { variants });
    }
  }

  return primary;
}

module.exports = {
  validCategory,

  categories(force) {
    if (!force) {
      const cached = host.cacheGet("categories");
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed;
          }
        } catch (error) {
          // Ignore malformed cache and refresh from network.
        }
      }
    }
    try {
      const response = requestApi({ ac: "list", pg: "1" });
      const items = extractCategories(response.data.class);
      if (items.length > 0) {
        host.cacheSet("categories", JSON.stringify(items), categoriesTtlMs);
        return items;
      }
    } catch (error) {
      // Fall back to built-in category snapshot and mark incomplete for retry.
    }
    return { items: cloneFallbackCategories(), incomplete: true };
  },

  catalogPage(page, category) {
    const pageNum = parsePositiveInt(page);
    const cat = category === undefined || category === null ? "" : String(category).trim();
    if (pageNum < 1 || pageNum > 100000 || !validCategory(cat)) {
      throw new Error(channel + "目录查询参数无效");
    }
    const params = { ac: "list", pg: String(pageNum) };
    if (cat !== "") {
      params.t = cat;
    }
    const response = requestApi(params);
    const items = mapDramaList(response.data.list, response.baseUrl);
    return {
      items,
      hasMore: computeHasMore(response.data, pageNum, items.length),
    };
  },

  search(page, query) {
    const pageNum = parsePositiveInt(page);
    const keyword = asString(query);
    if (keyword === "") {
      return { items: [], hasMore: false };
    }
    if (pageNum < 1 || pageNum > 100000 || keyword.length > 256) {
      throw new Error(channel + "搜索参数无效");
    }
    const response = requestApi({
      ac: "list",
      pg: String(pageNum),
      wd: keyword,
    });
    const items = mapDramaList(response.data.list, response.baseUrl);
    return {
      items,
      hasMore: computeHasMore(response.data, pageNum, items.length),
    };
  },

  detail(sourceId) {
    const id = asString(sourceId);
    if (!numericIdPattern.test(id)) {
      throw new Error(channel + "视频 ID 无效");
    }
    const record = fetchDetailRecord(id, false);
    const groups = parsePlayGroups(record.item, record.baseUrl);
    const episodes = buildEpisodeLines(groups, record.baseUrl);
    if (episodes.length === 0) {
      throw new Error(channel + "该视频暂无可播放分集");
    }
    const drama = mapDrama(record.item, record.baseUrl, episodes.length);
    if (!drama) {
      throw new Error(channel + "视频详情数据无效");
    }
    const chapters = episodes.map(function (entry) {
      const firstLine = entry.lines[0];
      return {
        id: host.chapterId(id, String(entry.episodeIndex)),
        source: host.source,
        title: entry.title,
        currentEpisode: entry.episodeIndex,
        videoUrl: firstLine.url,
        referer: firstLine.referer,
      };
    });
    return { drama, chapters };
  },

  resolveMedia(task) {
    const info = parseTaskEpisode(task);
    const candidates = [];
    const seen = new Set();

    const addCandidate = function (url, referer, isHls) {
      const normalized = normalizeHttpUrl(url, referer || siteCandidates[0]);
      if (normalized === "" || seen.has(normalized)) {
        return;
      }
      seen.add(normalized);
      candidates.push({
        url: normalized,
        referer: referer || siteCandidates[0] + "/",
        isHls: typeof isHls === "boolean" ? isHls : isHlsAddress(normalized, ""),
      });
    };

    try {
      const record = fetchDetailRecord(info.sourceId, false);
      const groups = parsePlayGroups(record.item, record.baseUrl);
      const episodes = buildEpisodeLines(groups, record.baseUrl);
      const target = episodes[info.episodeIndex - 1];
      if (target) {
        for (let i = 0; i < target.lines.length; i++) {
          const line = target.lines[i];
          addCandidate(line.url, line.referer, line.isHls);
        }
      }
    } catch (error) {
      // Fall back to cached chapter.videoUrl below when detail endpoint is unreachable.
    }

    const fallbackReferer =
      normalizeHttpUrl(info.chapter.referer, siteCandidates[0]) ||
      siteCandidates[0] + "/";
    if (asString(info.chapter.videoUrl) !== "") {
      addCandidate(info.chapter.videoUrl, fallbackReferer);
    }

    if (candidates.length === 0) {
      throw new Error(channel + "该集暂无可用播放地址");
    }
    return resolveCandidateMedia(candidates);
  },
};
