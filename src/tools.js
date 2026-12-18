/**
 * udda (formerly @6afe/dev-toolkit-mcp) — deterministic developer
 * utilities exposed as MCP tools. Self-contained, zero dependencies.
 */
import { createHash, randomUUID } from "node:crypto";

const DIACRITICS = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL = /\u0640/g;
const EXTENDED = { "ک":"ك","ی":"ي","ے":"ي","ھ":"ه","ہ":"ه","گ":"ك","چ":"ج","پ":"ب","ڤ":"ف","ژ":"ز","ڭ":"ك","ݢ":"ك","ڨ":"ق","ۏ":"و" };

function requireString(value, name) {
  if (typeof value !== "string") throw new TypeError(`${name} must be a string`);
  return value;
}
function toWesternDigits(text) {
  return text
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function normalizeArabic(text) {
  return toWesternDigits(
    requireString(text, "text")
      .replace(/[کیےھہگچپڤژڭݢڨۏ]/g, (c) => EXTENDED[c] ?? c)
      .replace(DIACRITICS, "")
      .replace(TATWEEL, "")
      .replace(/[إأآٱ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي"),
  ).toLowerCase().replace(/\s+/g, " ").trim();
}

const TRANSLITERATION = {
  "ا":"a","أ":"a","إ":"i","آ":"a","ب":"b","ت":"t","ث":"th","ج":"j","ح":"h","خ":"kh",
  "د":"d","ذ":"dh","ر":"r","ز":"z","س":"s","ش":"sh","ص":"s","ض":"d","ط":"t","ظ":"z",
  "ع":"a","غ":"gh","ف":"f","ق":"q","ك":"k","ل":"l","م":"m","ن":"n","ه":"h","ة":"h",
  "و":"w","ؤ":"w","ي":"y","ى":"a","ئ":"y","ء":"",
};
export function slugifyArabic(text) {
  const normalized = toWesternDigits(requireString(text, "text").replace(DIACRITICS, ""))
    .toLowerCase().replace(/لا/g, "la");
  let slug = "";
  for (const char of normalized) {
    if (char in TRANSLITERATION) slug += TRANSLITERATION[char];
    else if (/[a-z0-9]/.test(char)) slug += char;
    else slug += "-";
  }
  return slug.replace(/-+/g, "-").replace(/^-|-$/g, "");
}

/* ---------------- tafqeet ---------------- */
const ONES = ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة"];
const TEENS = ["عشرة", "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر", "خمسة عشر", "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر"];
const TENS = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
const HUNDREDS = ["", "مئة", "مئتان", "ثلاثمئة", "أربعمئة", "خمسمئة", "ستمئة", "سبعمئة", "ثمانمئة", "تسعمئة"];
const SCALES = [
  { value: 1_000_000_000, one: "مليار", two: "ملياران", few: "مليارات", many: "مليارًا" },
  { value: 1_000_000, one: "مليون", two: "مليونان", few: "ملايين", many: "مليونًا" },
  { value: 1_000, one: "ألف", two: "ألفان", few: "آلاف", many: "ألفًا" },
];
function underThousand(n) {
  const parts = [];
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  if (hundreds) parts.push(HUNDREDS[hundreds]);
  if (rest >= 10 && rest <= 19) parts.push(TEENS[rest - 10]);
  else {
    const ones = rest % 10, tens = Math.floor(rest / 10);
    if (ones && tens) parts.push(`${ONES[ones]} و${TENS[tens]}`);
    else if (ones) parts.push(ONES[ones]);
    else if (tens) parts.push(TENS[tens]);
  }
  return parts.join(" و");
}
function scaleWords(count, scale) {
  if (count === 1) return scale.one;
  if (count === 2) return scale.two;
  if (count >= 3 && count <= 10) return `${underThousand(count)} ${scale.few}`;
  if (count >= 100) return `${underThousand(count)} ${scale.one}`;
  return `${underThousand(count)} ${scale.many}`;
}
export function numberToArabicWords(value) {
  if (!Number.isInteger(value)) throw new TypeError("amount must be an integer");
  if (Math.abs(value) >= 1_000_000_000_000) throw new RangeError("amount is too large");
  if (value === 0) return "صفر";
  if (value < 0) return `سالب ${numberToArabicWords(-value)}`;
  const parts = [];
  let remaining = value;
  for (const scale of SCALES) {
    const count = Math.floor(remaining / scale.value);
    if (count) { parts.push(scaleWords(count, scale)); remaining %= scale.value; }
  }
  if (remaining) parts.push(underThousand(remaining));
  return parts.join(" و");
}
export function tafqeet(amount, currency = "ريالًا") {
  return `${numberToArabicWords(amount)} ${currency}`;
}

/* ---------------- Hijri (arithmetic/civil) ---------------- */
const HIJRI_MONTHS = ["Muharram","Safar","Rabiʻ I","Rabiʻ II","Jumada I","Jumada II","Rajab","Shaʻban","Ramadan","Shawwal","Dhu al-Qaʻdah","Dhu al-Hijjah"];
const HIJRI_MONTHS_AR = ["محرم","صفر","ربيع الأول","ربيع الآخر","جمادى الأولى","جمادى الآخرة","رجب","شعبان","رمضان","شوال","ذو القعدة","ذو الحجة"];
function gregorianToJdn(y, m, d) {
  const a = Math.floor((14 - m) / 12);
  const y2 = y + 4800 - a;
  const m2 = m + 12 * a - 3;
  return d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 +
    Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
}
function jdnToIslamic(jdn) {
  let l = jdn - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const month = Math.floor((24 * l) / 709);
  const day = l - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { year, month, day };
}
export function hijriConvert(date) {
  requireString(date, "date");
  const match = date.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) throw new TypeError("date must be an ISO date like 2026-12-16");
  const [y, m, d] = match.slice(1).map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) {
    throw new TypeError("date is not a valid calendar date");
  }
  const hijri = jdnToIslamic(gregorianToJdn(y, m, d));
  return {
    ...hijri,
    monthName: HIJRI_MONTHS[hijri.month - 1],
    monthNameAr: HIJRI_MONTHS_AR[hijri.month - 1],
    iso: `${hijri.year}-${String(hijri.month).padStart(2, "0")}-${String(hijri.day).padStart(2, "0")}`,
    calendar: "islamic-civil (arithmetic; may differ by a day from sighting-based calendars)",
  };
}

function islamicToJdn(year, month, day) {
  return day + Math.ceil(29.5 * (month - 1)) + (year - 1) * 354 +
    Math.floor((3 + 11 * year) / 30) + 1948439;
}
function jdnToGregorian(jdn) {
  let l = jdn + 68569;
  const n = Math.floor((4 * l) / 146097);
  l = l - Math.floor((146097 * n + 3) / 4);
  const i = Math.floor((4000 * (l + 1)) / 1461001);
  l = l - Math.floor((1461 * i) / 4) + 31;
  const j = Math.floor((80 * l) / 2447);
  const day = l - Math.floor((2447 * j) / 80);
  l = Math.floor(j / 11);
  const month = j + 2 - 12 * l;
  const year = 100 * (n - 49) + i + l;
  return { year, month, day };
}
function isIslamicLeapYear(year) {
  return ((11 * year + 14) % 30) < 11;
}
/** Convert a Hijri date (arithmetic/civil calendar) to Gregorian. */
export function hijriToGregorian(year, month, day) {
  for (const [name, value] of [["year", year], ["month", month], ["day", day]]) {
    if (!Number.isInteger(value)) throw new TypeError(`${name} must be an integer`);
  }
  if (year < 1) throw new RangeError("year must be at least 1");
  if (month < 1 || month > 12) throw new RangeError("month must be between 1 and 12");
  const monthLength = month === 12
    ? (isIslamicLeapYear(year) ? 30 : 29)
    : (month % 2 === 1 ? 30 : 29);
  if (day < 1 || day > monthLength) {
    throw new RangeError(`day must be between 1 and ${monthLength} for ${HIJRI_MONTHS[month - 1]} ${year}`);
  }
  const g = jdnToGregorian(islamicToJdn(year, month, day));
  const pad = (n) => String(n).padStart(2, "0");
  return {
    ...g,
    iso: `${g.year}-${pad(g.month)}-${pad(g.day)}`,
    hijri: { year, month, day, monthName: HIJRI_MONTHS[month - 1], monthNameAr: HIJRI_MONTHS_AR[month - 1] },
    calendar: "islamic-civil (arithmetic; may differ by a day from sighting-based calendars)",
  };
}
/**
 * Today's date in both calendars. `timezone` is an IANA name
 * (e.g. "Asia/Riyadh"); defaults to the server's local timezone.
 */
export function hijriToday(timezone, now = new Date()) {
  let gregorianIso;
  if (timezone !== undefined) {
    requireString(timezone, "timezone");
    try {
      gregorianIso = new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
      }).format(now);
    } catch {
      throw new TypeError(`unknown timezone: ${timezone} (use an IANA name like Asia/Riyadh)`);
    }
  } else {
    const pad = (n) => String(n).padStart(2, "0");
    gregorianIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }
  return {
    gregorian: gregorianIso,
    hijri: hijriConvert(gregorianIso),
    timezone: timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

/* ---------------- Cron ---------------- */
const MONTH_NAMES = { JAN:1,FEB:2,MAR:3,APR:4,MAY:5,JUN:6,JUL:7,AUG:8,SEP:9,OCT:10,NOV:11,DEC:12 };
const DOW_NAMES = { SUN:0,MON:1,TUE:2,WED:3,THU:4,FRI:5,SAT:6 };
const DOW_LABELS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const SHORTCUTS = {
  "@hourly":"0 * * * *", "@daily":"0 0 * * *", "@midnight":"0 0 * * *",
  "@weekly":"0 0 * * 0", "@monthly":"0 0 1 * *", "@yearly":"0 0 1 1 *", "@annually":"0 0 1 1 *",
};
function parseField(field, min, max, names, label) {
  const values = new Set();
  for (const part of field.split(",")) {
    const [range, stepText] = part.split("/");
    const step = stepText === undefined ? 1 : Number(stepText);
    if (!Number.isInteger(step) || step < 1) throw new TypeError(`invalid step in ${label}: ${part}`);
    const resolve = (token) => {
      const upper = token.toUpperCase();
      if (names && upper in names) return names[upper];
      const num = Number(token);
      if (!Number.isInteger(num)) throw new TypeError(`invalid ${label} value: ${token}`);
      return num;
    };
    let lo, hi;
    if (range === "*") { lo = min; hi = max; }
    else if (range.includes("-")) { [lo, hi] = range.split("-").map(resolve); }
    else { lo = resolve(range); hi = stepText === undefined ? lo : max; }
    if (lo < min || hi > max || lo > hi) throw new TypeError(`${label} out of range (${min}-${max}): ${part}`);
    for (let v = lo; v <= hi; v += step) values.add(v === 7 && label === "day-of-week" ? 0 : v);
  }
  return [...values].sort((a, b) => a - b);
}
export function parseCron(expression) {
  requireString(expression, "expression");
  const expr = SHORTCUTS[expression.trim().toLowerCase()] ?? expression.trim();
  const fields = expr.split(/\s+/);
  if (fields.length !== 5) throw new TypeError("cron expression must have 5 fields (minute hour day-of-month month day-of-week)");
  return {
    minute: parseField(fields[0], 0, 59, null, "minute"),
    hour: parseField(fields[1], 0, 23, null, "hour"),
    dayOfMonth: parseField(fields[2], 1, 31, null, "day-of-month"),
    month: parseField(fields[3], 1, 12, MONTH_NAMES, "month"),
    dayOfWeek: parseField(fields[4], 0, 7, DOW_NAMES, "day-of-week"),
    rawFields: fields,
  };
}
function cronMatches(parsed, date) {
  if (!parsed.minute.includes(date.getMinutes())) return false;
  if (!parsed.hour.includes(date.getHours())) return false;
  if (!parsed.month.includes(date.getMonth() + 1)) return false;
  const domRestricted = parsed.rawFields[2] !== "*";
  const dowRestricted = parsed.rawFields[4] !== "*";
  const domMatch = parsed.dayOfMonth.includes(date.getDate());
  const dowMatch = parsed.dayOfWeek.includes(date.getDay());
  if (domRestricted && dowRestricted) return domMatch || dowMatch;
  if (domRestricted) return domMatch;
  if (dowRestricted) return dowMatch;
  return true;
}
export function nextCronRuns(expression, { from = new Date(), count = 3 } = {}) {
  const parsed = parseCron(expression);
  const runs = [];
  const cursor = new Date(from);
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);
  const limit = new Date(from.getTime() + 5 * 366 * 24 * 3600 * 1000);
  while (runs.length < count && cursor <= limit) {
    if (!parsed.month.includes(cursor.getMonth() + 1)) {
      cursor.setMonth(cursor.getMonth() + 1, 1); cursor.setHours(0, 0, 0, 0); continue;
    }
    if (cronMatches(parsed, cursor)) runs.push(new Date(cursor));
    cursor.setMinutes(cursor.getMinutes() + 1);
  }
  if (runs.length < count) throw new RangeError("no upcoming runs found within 5 years");
  return runs;
}
export function explainCron(expression) {
  const parsed = parseCron(expression);
  const [minuteF, hourF, domF, monthF, dowF] = parsed.rawFields;
  const pad = (n) => String(n).padStart(2, "0");
  let timePart;
  if (minuteF === "*" && hourF === "*") timePart = "Every minute";
  else if (/^\*\/\d+$/.test(minuteF) && hourF === "*") timePart = `Every ${minuteF.slice(2)} minutes`;
  else if (parsed.minute.length === 1 && parsed.hour.length === 1) timePart = `At ${pad(parsed.hour[0])}:${pad(parsed.minute[0])}`;
  else if (parsed.minute.length === 1 && hourF === "*") timePart = `At minute ${parsed.minute[0]} of every hour`;
  else timePart = `At minute(s) ${parsed.minute.join(", ")} of hour(s) ${parsed.hour.join(", ")}`;

  const dayParts = [];
  const dowText = () => {
    const days = parsed.dayOfWeek;
    if (days.length >= 2 && days.every((d, i) => i === 0 || d === days[i - 1] + 1)) {
      return `${DOW_LABELS[days[0]]} through ${DOW_LABELS[days[days.length - 1]]}`;
    }
    return days.map((d) => DOW_LABELS[d]).join(", ");
  };
  if (domF !== "*" && dowF !== "*") dayParts.push(`on day ${parsed.dayOfMonth.join(", ")} of the month or ${dowText()}`);
  else if (domF !== "*") dayParts.push(`on day ${parsed.dayOfMonth.join(", ")} of the month`);
  else if (dowF !== "*") dayParts.push(dowText());
  if (monthF !== "*") {
    const names = ["January","February","March","April","May","June","July","August","September","October","November","December"];
    dayParts.push(`in ${parsed.month.map((m) => names[m - 1]).join(", ")}`);
  }
  return dayParts.length ? `${timePart}, ${dayParts.join(", ")}` : timePart;
}

/* ---------------- Seeded RNG, dice, loot ---------------- */
function hashSeed(seed) {
  const text = String(seed);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15;
  return h >>> 0;
}
export function createRng(seed = "dev-toolkit-mcp") {
  let state = typeof seed === "number" ? seed >>> 0 : hashSeed(seed);
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) { return min + Math.floor(this.next() * (max - min + 1)); },
  };
}
export function rollDice(notation, seed) {
  requireString(notation, "notation");
  const match = notation.trim().toLowerCase().match(/^(\d*)d(\d+)(kh1|kl1)?([+-]\d+)?$/);
  if (!match) throw new TypeError("notation must look like 2d6+3, d20, or 2d20kh1");
  const count = match[1] === "" ? 1 : Number(match[1]);
  const sides = Number(match[2]);
  if (count < 1 || count > 1000 || sides < 2 || sides > 10000) throw new RangeError("dice count/sides out of supported range");
  const modifier = match[4] ? Number(match[4]) : 0;
  const rng = createRng(seed ?? `dice:${notation}:${Date.now()}`);
  const rolls = Array.from({ length: count }, () => rng.int(1, sides));
  let kept = rolls;
  if (match[3] === "kh1") kept = [Math.max(...rolls)];
  if (match[3] === "kl1") kept = [Math.min(...rolls)];
  const total = kept.reduce((a, b) => a + b, 0) + modifier;
  return { notation, rolls, kept, modifier, total, seed: seed ?? null };
}
export function simulateLoot(entries, rolls = 1000, seed) {
  if (!Array.isArray(entries) || entries.length === 0) throw new TypeError("entries must be a non-empty array");
  if (!Number.isInteger(rolls) || rolls < 1 || rolls > 1_000_000) throw new RangeError("rolls must be an integer between 1 and 1000000");
  let totalWeight = 0;
  for (const entry of entries) {
    if (!entry || typeof entry.item !== "string" || typeof entry.weight !== "number" || !(entry.weight >= 0)) {
      throw new TypeError("each entry needs {item: string, weight: non-negative number}");
    }
    totalWeight += entry.weight;
  }
  if (totalWeight <= 0) throw new RangeError("total weight must be positive");
  const rng = createRng(seed ?? "loot");
  const counts = new Map(entries.map((e) => [e.item, 0]));
  for (let i = 0; i < rolls; i++) {
    let pick = rng.next() * totalWeight;
    for (const entry of entries) {
      pick -= entry.weight;
      if (pick < 0) { counts.set(entry.item, counts.get(entry.item) + 1); break; }
    }
  }
  return {
    rolls,
    seed: seed ?? null,
    results: entries.map((e) => ({
      item: e.item,
      weight: e.weight,
      expectedPercent: Math.round((e.weight / totalWeight) * 10000) / 100,
      count: counts.get(e.item),
      simulatedPercent: Math.round((counts.get(e.item) / rolls) * 10000) / 100,
    })),
  };
}

/* ---------------- Saudi IBAN + ZATCA ---------------- */
export function validateSaudiIban(iban) {
  requireString(iban, "iban");
  const compact = toWesternDigits(iban).replace(/\s+/g, "").toUpperCase();
  const formatValid = /^SA\d{22}$/.test(compact);
  let valid = false;
  if (formatValid) {
    const rearranged = compact.slice(4) + compact.slice(0, 4);
    let remainder = 0;
    for (const char of rearranged) {
      const digits = /[A-Z]/.test(char) ? String(char.charCodeAt(0) - 55) : char;
      for (const digit of digits) remainder = (remainder * 10 + Number(digit)) % 97;
    }
    valid = remainder === 1;
  }
  return {
    iban: compact,
    valid,
    formatValid,
    bankCode: formatValid ? compact.slice(4, 6) : null,
    accountNumber: formatValid ? compact.slice(6) : null,
  };
}
export function zatcaQrPayload({ sellerName, vatNumber, timestamp, total, vatTotal }) {
  requireString(sellerName, "sellerName");
  requireString(vatNumber, "vatNumber");
  requireString(timestamp, "timestamp");
  if (!/^\d{15}$/.test(vatNumber)) throw new TypeError("vatNumber must be 15 digits");
  if (typeof total !== "number" || typeof vatTotal !== "number") throw new TypeError("total and vatTotal must be numbers");
  const when = new Date(timestamp);
  if (Number.isNaN(when.getTime())) throw new TypeError("timestamp must be a valid ISO date-time");
  const fields = [
    [1, sellerName],
    [2, vatNumber],
    [3, when.toISOString().replace(/\.\d{3}Z$/, "Z")],
    [4, total.toFixed(2)],
    [5, vatTotal.toFixed(2)],
  ];
  const chunks = [];
  for (const [tag, value] of fields) {
    const bytes = Buffer.from(value, "utf8");
    if (bytes.length > 255) throw new RangeError(`field ${tag} is too long`);
    chunks.push(Buffer.from([tag, bytes.length]), bytes);
  }
  return Buffer.concat(chunks).toString("base64");
}

/* ---------------- Env secret scanning ---------------- */
const SECRET_PATTERNS = [
  ["OpenAI-style key", /\bsk-(?:proj-)?[A-Za-z0-9_-]{16,}/g],
  ["GitHub token", /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}|\bgithub_pat_[A-Za-z0-9_]{20,}/g],
  ["AWS access key", /\bAKIA[0-9A-Z]{16}\b/g],
  ["Slack token", /\bxox[baprs]-[A-Za-z0-9-]{10,}/g],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{20,}/g],
  ["npm token", /\bnpm_[A-Za-z0-9]{20,}/g],
  ["Stripe key", /\b[rs]k_(?:live|test)_[A-Za-z0-9]{16,}/g],
  ["JWT", /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g],
  ["Private key", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g],
];
function mask(value) {
  if (value.length <= 6) return `${value.slice(0, 2)}… (${value.length} chars)`;
  return `${value.slice(0, 4)}… (${value.length} chars)`;
}
function shannonEntropy(text) {
  const freq = new Map();
  for (const char of text) freq.set(char, (freq.get(char) ?? 0) + 1);
  let entropy = 0;
  for (const count of freq.values()) {
    const p = count / text.length;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}
const PLACEHOLDER = /^(your[-_ ]|<[^>]+>$|changeme|change-me|example|placeholder|xxx+|\$\{[^}]+\}|todo)/i;
export function scanEnvSecrets(text) {
  requireString(text, "text");
  const findings = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    for (const [kind, pattern] of SECRET_PATTERNS) {
      pattern.lastIndex = 0;
      for (const match of line.matchAll(pattern)) {
        findings.push({ line: lineNumber, kind, preview: mask(match[0]) });
      }
    }
    const assignment = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+?)\s*$/);
    if (assignment) {
      const [, key, rawValue] = assignment;
      const value = rawValue.replace(/^["']|["']$/g, "");
      const alreadyFound = findings.some((f) => f.line === lineNumber);
      if (!alreadyFound && !PLACEHOLDER.test(value) && value.length >= 32 &&
          shannonEntropy(value) >= 4.2 && /[a-z]/.test(value) && /[A-Z0-9]/.test(value)) {
        findings.push({ line: lineNumber, kind: `high-entropy value for ${key}`, preview: mask(value) });
      } else if (!alreadyFound && /(SECRET|TOKEN|PASSWORD|PRIVATE|API_?KEY)/i.test(key) &&
                 !PLACEHOLDER.test(value) && value.length >= 16) {
        findings.push({ line: lineNumber, kind: `secret-looking value for ${key}`, preview: mask(value) });
      }
    }
  });
  return { findings, count: findings.length, note: "Heuristic scan; previews are masked. Rotate anything that was ever committed." };
}

/**
 * Redact secret values from .env text so it is safe to paste into an
 * issue, chat, or log. Keys, comments, ordering and non-secret values
 * are preserved; secret-looking assignments and known key formats
 * anywhere on a line become [REDACTED]. Placeholders are left alone.
 * Original values are never included in the result.
 */
export function redactEnv(text) {
  requireString(text, "text");
  const redactedKeys = [];
  const lines = text.split(/\r?\n/).map((line) => {
    let out = line;
    for (const [, pattern] of SECRET_PATTERNS) {
      pattern.lastIndex = 0;
      out = out.replace(pattern, "[REDACTED]");
    }
    const assignment = out.match(/^(\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*)(.+?)\s*$/);
    if (assignment) {
      const [, prefix, key, rawValue] = assignment;
      const value = rawValue.replace(/^["']|["']$/g, "");
      const secretKey = /(SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE|API_?KEY|CREDENTIAL|AUTH)/i.test(key);
      const highEntropy = value.length >= 32 && shannonEntropy(value) >= 4.2 &&
        /[a-z]/.test(value) && /[A-Z0-9]/.test(value);
      if (!PLACEHOLDER.test(value) && value !== "[REDACTED]" &&
          ((secretKey && value.length >= 8) || highEntropy)) {
        redactedKeys.push(key);
        return `${prefix}[REDACTED]`;
      }
      if (out !== line) redactedKeys.push(key);
    }
    return out;
  });
  return { redacted: lines.join("\n"), count: redactedKeys.length, keys: redactedKeys };
}

/* ---------------- Bayan normalize, UUID, JSON, hash (v1.2.0) ---------------- */

/**
 * Bayan-style Arabic normalization (inline implementation): stronger
 * than normalizeArabic — Unicode NFKC folds presentation forms and
 * ligatures, hamza carriers unify (ؤ→و, ئ→ي, ء dropped optionally),
 * Arabic punctuation and tatweel/diacritics are stripped, digits
 * fold to Western, and whitespace collapses. Options let callers
 * keep ة distinct (for display) or strip punctuation entirely
 * (for search indexing).
 */
export function bayanNormalize(text, options = {}) {
  const {
    keepTaMarbuta = false,
    stripPunctuation = false,
    foldDigits = true,
  } = options ?? {};
  let out = requireString(text, "text").normalize("NFKC");
  out = out
    .replace(/[کیےھہگچپڤژڭݢڨۏ]/g, (c) => EXTENDED[c] ?? c)
    .replace(DIACRITICS, "")
    .replace(TATWEEL, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ى/g, "ي")
    .replace(/ـ/g, "");
  if (!keepTaMarbuta) out = out.replace(/ة/g, "ه");
  if (foldDigits) out = toWesternDigits(out);
  // Arabic punctuation to ASCII equivalents (or out entirely).
  out = out.replace(/،/g, ",").replace(/؛/g, ";").replace(/؟/g, "?")
    .replace(/[«»“”]/g, '"').replace(/[‘’]/g, "'");
  if (stripPunctuation) out = out.replace(/[^\p{L}\p{N}\s]/gu, " ");
  return out.toLowerCase().replace(/\s+/g, " ").trim();
}

/** Generate RFC 4122 version-4 UUIDs (crypto-grade randomness). */
export function generateUuid(count = 1, options = {}) {
  if (!Number.isInteger(count) || count < 1 || count > 1000) {
    throw new RangeError("count must be an integer between 1 and 1000");
  }
  const uuids = Array.from({ length: count }, () => randomUUID());
  return options.uppercase ? uuids.map((u) => u.toUpperCase()) : uuids;
}

function sortKeysDeep(value) {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value).sort().map((key) => [key, sortKeysDeep(value[key])]),
    );
  }
  return value;
}

/**
 * Validate and pretty-print JSON. Options: indent (0-8 spaces,
 * default 2; 0 = minify), sortKeys (stable key order for diffs).
 * Errors name the parse problem instead of returning partial output.
 */
export function formatJson(text, options = {}) {
  requireString(text, "text");
  const { indent = 2, sortKeys = false } = options ?? {};
  if (!Number.isInteger(indent) || indent < 0 || indent > 8) {
    throw new RangeError("indent must be an integer between 0 and 8");
  }
  let value;
  try {
    value = JSON.parse(text);
  } catch (error) {
    throw new TypeError(`invalid JSON: ${error.message}`);
  }
  const prepared = sortKeys ? sortKeysDeep(value) : value;
  const formatted = indent === 0
    ? JSON.stringify(prepared)
    : JSON.stringify(prepared, null, indent);
  return {
    formatted,
    valid: true,
    type: Array.isArray(value) ? "array" : value === null ? "null" : typeof value,
    keys: value && typeof value === "object" && !Array.isArray(value)
      ? Object.keys(value).length
      : null,
    bytes: Buffer.byteLength(formatted, "utf8"),
  };
}

const HASH_ALGORITHMS = new Set(["sha256", "sha512", "sha1", "md5"]);

/**
 * Hash text (UTF-8) with sha256 (default), sha512, sha1, or md5.
 * sha1/md5 are for checksums and legacy interop only — the result
 * says so. Encoding: hex (default) or base64.
 */
export function hashText(text, options = {}) {
  requireString(text, "text");
  const { algorithm = "sha256", encoding = "hex" } = options ?? {};
  const algo = String(algorithm).toLowerCase().replace("-", "");
  if (!HASH_ALGORITHMS.has(algo)) {
    throw new TypeError(`algorithm must be one of: ${[...HASH_ALGORITHMS].join(", ")}`);
  }
  if (encoding !== "hex" && encoding !== "base64") {
    throw new TypeError("encoding must be \"hex\" or \"base64\"");
  }
  const digest = createHash(algo).update(text, "utf8").digest(encoding);
  return {
    algorithm: algo,
    encoding,
    digest,
    ...(algo === "md5" || algo === "sha1"
      ? { warning: `${algo} is broken for security use; fine for checksums/legacy interop only` }
      : {}),
  };
}

/* ---------------- encode_decode / jwt_decode ---------------- */
export function encodeDecode(text, format, direction = "encode") {
  requireString(text, "text");
  if (!["base64", "base64url", "url", "hex"].includes(format)) throw new RangeError("format must be base64, base64url, url or hex");
  if (!["encode", "decode"].includes(direction)) throw new RangeError("direction must be encode or decode");
  let output;
  if (direction === "encode") {
    output = format === "url" ? encodeURIComponent(text) : Buffer.from(text, "utf8").toString(format);
  } else if (format === "url") {
    try { output = decodeURIComponent(text); } catch { throw new RangeError("input is not valid percent-encoding"); }
  } else {
    const pattern = format === "hex" ? /^(?:[0-9a-f]{2})*$/i : format === "base64" ? /^[A-Za-z0-9+/]*={0,2}$/ : /^[A-Za-z0-9_-]*$/;
    const compact = text.replace(/\s+/g, "");
    if (!pattern.test(compact) || (format !== "hex" && compact.replace(/=+$/, "").length % 4 === 1)) {
      throw new RangeError(`input is not valid ${format}`);
    }
    try { output = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.from(compact, format)); }
    catch { throw new RangeError("decoded bytes are not valid UTF-8 text"); }
  }
  return { format, direction, output };
}

function b64urlJson(part, label) {
  if (!/^[A-Za-z0-9_-]+$/.test(part)) throw new RangeError(`JWT ${label} is not base64url`);
  try { return JSON.parse(Buffer.from(part, "base64url").toString("utf8")); }
  catch { throw new RangeError(`JWT ${label} is not valid JSON`); }
}

/** Decode only. The signature is NOT verified. */
export function jwtDecode(token, now = new Date()) {
  requireString(token, "token");
  if (Number.isNaN(now.getTime())) throw new TypeError("now must be a valid ISO date-time");
  const parts = token.trim().replace(/^Bearer\s+/i, "").split(".");
  if (parts.length !== 3) throw new RangeError("a JWT has 3 dot-separated parts");
  const header = b64urlJson(parts[0], "header");
  const payload = b64urlJson(parts[1], "payload");
  const iso = (v) => (typeof v === "number" && Number.isFinite(v) ? new Date(v * 1000).toISOString() : undefined);
  const result = { header, payload, signatureVerified: false, hasSignature: parts[2].length > 0 };
  if (iso(payload.exp)) { result.expiresAt = iso(payload.exp); result.expired = now.getTime() >= payload.exp * 1000; }
  if (iso(payload.nbf)) { result.notBefore = iso(payload.nbf); result.notYetValid = now.getTime() < payload.nbf * 1000; }
  if (iso(payload.iat)) result.issuedAt = iso(payload.iat);
  if (header.alg === "none") result.warning = "alg is none: the token is unsigned";
  return result;
}

/* ---------------- Argument validation (JSON Schema subset) ---------------- */
function typeOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (Number.isInteger(value)) return "integer";
  return typeof value;
}
function matchesType(value, type) {
  const actual = typeOf(value);
  return type === "number" ? actual === "number" || actual === "integer" : actual === type;
}
/** Returns a list of readable problems ([] when valid). */
export function validateArgs(schema, value, path = "") {
  const problems = [];
  const label = path || "arguments";
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((t) => matchesType(value, t))) return [`${label} must be ${types.join(" or ")} (got ${typeOf(value)})`];
  }
  if (schema.enum && !schema.enum.includes(value)) problems.push(`${label} must be one of: ${schema.enum.join(", ")}`);
  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) problems.push(`${label} must be >= ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) problems.push(`${label} must be <= ${schema.maximum}`);
  }
  if (Array.isArray(value) && schema.items) {
    value.forEach((item, i) => problems.push(...validateArgs(schema.items, item, `${label}[${i}]`)));
  }
  if (typeOf(value) === "object" && schema.properties) {
    const prefix = path ? `${path}.` : "";
    for (const key of schema.required ?? []) {
      if (value[key] === undefined) problems.push(`${prefix}${key} is required`);
    }
    for (const [key, v] of Object.entries(value)) {
      const sub = schema.properties[key];
      if (sub === undefined) {
        if (!path) problems.push(`unknown argument: ${key}`);
      } else if (v !== undefined) {
        problems.push(...validateArgs(sub, v, `${prefix}${key}`));
      }
    }
  }
  return problems;
}

/* ---------------- Tool registry ---------------- */
function textResult(text, structuredContent) {
  const result = { content: [{ type: "text", text }] };
  if (structuredContent !== undefined) result.structuredContent = structuredContent;
  return result;
}

export const TOOLS = [
  {
    name: "normalize_arabic",
    description: "Normalize Arabic text for search: unify alef forms, ة/ه, ى/ي, strip diacritics/tatweel, fold Persian/Urdu letters, convert Arabic digits.",
    inputSchema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
    handler: ({ text }) => textResult(normalizeArabic(text), { normalized: normalizeArabic(text) }),
  },
  {
    name: "tafqeet",
    description: "Convert an integer amount to Arabic words (tafqeet), as used on invoices and cheques. Example: 1250 -> ألف ومئتان وخمسون ريالًا.",
    inputSchema: { type: "object", properties: { amount: { type: "integer" }, currency: { type: "string", default: "ريالًا" } }, required: ["amount"] },
    handler: ({ amount, currency }) => {
      const words = numberToArabicWords(amount);
      const withCurrency = tafqeet(amount, currency ?? "ريالًا");
      return textResult(withCurrency, { amount, words, tafqeet: withCurrency });
    },
  },
  {
    name: "hijri_convert",
    description: "Convert a Gregorian ISO date (YYYY-MM-DD) to the Hijri date using the arithmetic (civil) Islamic calendar.",
    inputSchema: { type: "object", properties: { date: { type: "string", description: "ISO date, e.g. 2026-12-16" } }, required: ["date"] },
    handler: ({ date }) => {
      const hijri = hijriConvert(date);
      return textResult(`${date} = ${hijri.day} ${hijri.monthNameAr} ${hijri.year} هـ (${hijri.iso})`, hijri);
    },
  },
  {
    name: "explain_cron",
    description: "Explain a 5-field cron expression in plain English and list the next 3 run times (local time).",
    inputSchema: { type: "object", properties: { expression: { type: "string", example: "0 9 * * 1-5" } }, required: ["expression"] },
    handler: ({ expression }) => {
      const explanation = explainCron(expression);
      const nextRuns = nextCronRuns(expression, { count: 3 }).map((d) => d.toISOString());
      return textResult(`${explanation}\nNext runs: ${nextRuns.join(", ")}`, { expression, explanation, nextRuns });
    },
  },
  {
    name: "roll_dice",
    annotations: { idempotentHint: false },
    description: "Roll dice notation like 2d6+3, d20, 2d20kh1 (advantage) or 2d20kl1 (disadvantage). Pass a seed for reproducible rolls.",
    inputSchema: { type: "object", properties: { notation: { type: "string" }, seed: { type: ["string", "number"] } }, required: ["notation"] },
    handler: ({ notation, seed }) => {
      const result = rollDice(notation, seed);
      return textResult(`${notation}: rolled [${result.rolls.join(", ")}]${result.modifier ? ` ${result.modifier > 0 ? "+" : ""}${result.modifier}` : ""} = ${result.total}`, result);
    },
  },
  {
    name: "simulate_loot",
    description: "Simulate weighted loot-table drops and report expected vs simulated percentages. Pass a seed for reproducibility.",
    inputSchema: {
      type: "object",
      properties: {
        entries: { type: "array", items: { type: "object", properties: { item: { type: "string" }, weight: { type: "number" } }, required: ["item", "weight"] } },
        rolls: { type: "integer", default: 1000 },
        seed: { type: ["string", "number"] },
      },
      required: ["entries"],
    },
    handler: ({ entries, rolls, seed }) => {
      const result = simulateLoot(entries, rolls ?? 1000, seed);
      const lines = result.results.map((r) => `${r.item}: expected ${r.expectedPercent}%, simulated ${r.simulatedPercent}% (${r.count}/${result.rolls})`);
      return textResult(lines.join("\n"), result);
    },
  },
  {
    name: "validate_saudi_iban",
    description: "Validate a Saudi IBAN (SA + 22 digits, ISO mod-97 checksum) and extract its bank code.",
    inputSchema: { type: "object", properties: { iban: { type: "string" } }, required: ["iban"] },
    handler: ({ iban }) => {
      const result = validateSaudiIban(iban);
      return textResult(result.valid ? `Valid Saudi IBAN (bank code ${result.bankCode})` : "Invalid Saudi IBAN", result);
    },
  },
  {
    name: "zatca_qr_payload",
    description: "Build the ZATCA Phase 1 e-invoice QR payload (TLV, base64) from seller name, 15-digit VAT number, timestamp, total and VAT total.",
    inputSchema: {
      type: "object",
      properties: {
        sellerName: { type: "string" }, vatNumber: { type: "string" },
        timestamp: { type: "string", description: "ISO date-time" },
        total: { type: "number" }, vatTotal: { type: "number" },
      },
      required: ["sellerName", "vatNumber", "timestamp", "total", "vatTotal"],
    },
    handler: (args) => {
      const payload = zatcaQrPayload(args);
      return textResult(payload, { payload });
    },
  },
  {
    name: "scan_env_secrets",
    description: "Scan .env file text for suspicious committed secrets (known key formats, high-entropy values). Previews are masked; full values are never returned.",
    inputSchema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
    handler: ({ text }) => {
      const result = scanEnvSecrets(text);
      const summary = result.count === 0
        ? "No suspicious secrets found."
        : result.findings.map((f) => `Line ${f.line}: ${f.kind} — ${f.preview}`).join("\n");
      return textResult(summary, result);
    },
  },
  {
    name: "slugify_arabic",
    description: "Create a URL-safe Latin slug from Arabic or mixed text. Example: مرحبا بالعالم -> mrhba-balaalm.",
    inputSchema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
    handler: ({ text }) => textResult(slugifyArabic(text), { slug: slugifyArabic(text) }),
  },
  {
    name: "hijri_today",
    description: "Today's date in Gregorian and Hijri (arithmetic/civil calendar). Optional IANA timezone, e.g. Asia/Riyadh; defaults to the server's local timezone.",
    annotations: { idempotentHint: false },
    inputSchema: { type: "object", properties: { timezone: { type: "string", description: "IANA timezone, e.g. Asia/Riyadh" } } },
    handler: ({ timezone }) => {
      const result = hijriToday(timezone);
      const h = result.hijri;
      return textResult(
        `${result.gregorian} (${result.timezone}) = ${h.day} ${h.monthNameAr} ${h.year} هـ (${h.iso})`,
        result,
      );
    },
  },
  {
    name: "hijri_to_gregorian",
    description: "Convert a Hijri date (year, month, day) to Gregorian using the arithmetic (civil) Islamic calendar. Inverse of hijri_convert.",
    inputSchema: {
      type: "object",
      properties: {
        year: { type: "integer", description: "Hijri year, e.g. 1448" },
        month: { type: "integer", minimum: 1, maximum: 12 },
        day: { type: "integer", minimum: 1, maximum: 30 },
      },
      required: ["year", "month", "day"],
    },
    handler: ({ year, month, day }) => {
      const result = hijriToGregorian(year, month, day);
      return textResult(`${day} ${result.hijri.monthNameAr} ${year} هـ = ${result.iso}`, result);
    },
  },
  {
    name: "cron_next_runs",
    description: "List the next N run times of a 5-field cron expression (local time). count 1-50 (default 5); optional ISO `from` start time.",
    inputSchema: {
      type: "object",
      properties: {
        expression: { type: "string", example: "30 8 * * 1-5" },
        count: { type: "integer", minimum: 1, maximum: 50, default: 5 },
        from: { type: "string", description: "ISO date-time to start from (default: now)" },
      },
      required: ["expression"],
    },
    handler: ({ expression, count = 5, from }) => {
      if (!Number.isInteger(count) || count < 1 || count > 50) {
        throw new RangeError("count must be an integer between 1 and 50");
      }
      const start = from === undefined ? new Date() : new Date(from);
      if (Number.isNaN(start.getTime())) throw new TypeError("from must be a valid ISO date-time");
      const runs = nextCronRuns(expression, { from: start, count }).map((d) => d.toISOString());
      return textResult(runs.join("\n"), { expression, count, runs });
    },
  },
  {
    name: "redact_env",
    description: "Redact secret values from .env text so it is safe to paste into an issue or chat. Keys, comments and non-secret values are preserved; originals are never returned.",
    inputSchema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
    handler: ({ text }) => {
      const result = redactEnv(text);
      return textResult(result.redacted, result);
    },
  },
  {
    name: "bayan_normalize",
    description: "Bayan-style Arabic normalization for search/indexing: NFKC presentation-form folding, hamza carriers (ؤ/ئ), alef forms, ة/ه, ى/ي, diacritics/tatweel stripped, Arabic digits and punctuation folded. Options: keepTaMarbuta, stripPunctuation, foldDigits.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string" },
        keepTaMarbuta: { type: "boolean", default: false },
        stripPunctuation: { type: "boolean", default: false },
        foldDigits: { type: "boolean", default: true },
      },
      required: ["text"],
    },
    handler: ({ text, keepTaMarbuta, stripPunctuation, foldDigits }) => {
      const normalized = bayanNormalize(text, { keepTaMarbuta, stripPunctuation, foldDigits });
      return textResult(normalized, { normalized });
    },
  },
  {
    name: "generate_uuid",
    annotations: { idempotentHint: false },
    description: "Generate RFC 4122 version-4 UUIDs using cryptographic randomness. count 1-1000 (default 1); uppercase optional.",
    inputSchema: {
      type: "object",
      properties: {
        count: { type: "integer", minimum: 1, maximum: 1000, default: 1 },
        uppercase: { type: "boolean", default: false },
      },
    },
    handler: ({ count = 1, uppercase = false }) => {
      const uuids = generateUuid(count, { uppercase });
      return textResult(uuids.join("\n"), { uuids, count: uuids.length, version: 4 });
    },
  },
  {
    name: "format_json",
    description: "Validate and pretty-print JSON text. indent 0-8 (default 2; 0 minifies); sortKeys gives stable key order for diffs. Invalid JSON returns a clear error.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string" },
        indent: { type: "integer", minimum: 0, maximum: 8, default: 2 },
        sortKeys: { type: "boolean", default: false },
      },
      required: ["text"],
    },
    handler: ({ text, indent, sortKeys }) => {
      const result = formatJson(text, { indent, sortKeys });
      return textResult(result.formatted, result);
    },
  },
  {
    name: "hash_text",
    description: "Hash UTF-8 text with sha256 (default), sha512, sha1, or md5; hex or base64 output. sha1/md5 are checksum-only and the result warns about it.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string" },
        algorithm: { type: "string", enum: ["sha256", "sha512", "sha1", "md5"], default: "sha256" },
        encoding: { type: "string", enum: ["hex", "base64"], default: "hex" },
      },
      required: ["text"],
    },
    handler: ({ text, algorithm, encoding }) => {
      const result = hashText(text, { algorithm, encoding });
      return textResult(result.digest, result);
    },
  },
  {
    name: "encode_decode",
    description: "Encode or decode UTF-8 text as base64, base64url, url (percent-encoding) or hex. Decoding invalid input returns a clear error instead of garbage.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string" },
        format: { type: "string", enum: ["base64", "base64url", "url", "hex"] },
        direction: { type: "string", enum: ["encode", "decode"], default: "encode" },
      },
      required: ["text", "format"],
    },
    handler: ({ text, format, direction }) => {
      const result = encodeDecode(text, format, direction);
      return textResult(result.output, result);
    },
  },
  {
    name: "jwt_decode",
    description: "Decode a JWT's header and payload WITHOUT verifying the signature (inspection only; never trust the claims). Reports exp/nbf/iat as ISO times and whether it is expired.",
    annotations: { idempotentHint: false },
    inputSchema: {
      type: "object",
      properties: {
        token: { type: "string" },
        now: { type: "string", description: "ISO date-time for the expiry check (default: current time)" },
      },
      required: ["token"],
    },
    handler: ({ token, now }) => {
      const result = jwtDecode(token, now === undefined ? new Date() : new Date(now));
      const lines = [`alg: ${result.header.alg ?? "?"}`, "signatureVerified: false"];
      if (result.expiresAt) lines.push(`expires: ${result.expiresAt} (${result.expired ? "EXPIRED" : "not expired"})`);
      return textResult(lines.join("\n"), result);
    },
  },
];

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };

export function listTools() {
  return TOOLS.map(({ name, description, inputSchema, annotations }) => ({
    name,
    title: name.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" "),
    description,
    inputSchema: { ...inputSchema, additionalProperties: false },
    annotations: { ...READ_ONLY, idempotentHint: true, ...(annotations ?? {}) },
  }));
}

export function callTool(name, args = {}) {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) {
    return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
  }
  const input = args ?? {};
  if (typeof input !== "object" || Array.isArray(input)) {
    return { content: [{ type: "text", text: `Error: arguments for ${name} must be an object` }], isError: true };
  }
  // MCP: bad arguments are tool execution errors (isError), so the model
  // can read the message and retry.
  const problems = validateArgs(tool.inputSchema, input);
  if (problems.length) {
    const missingOnly = problems.every((p) => p.endsWith(" is required"));
    const text = missingOnly
      ? `Error: ${name} is missing required argument(s): ${problems.map((p) => p.replace(" is required", "")).join(", ")}`
      : `Error: invalid arguments for ${name}: ${problems.join("; ")}`;
    return { content: [{ type: "text", text }], isError: true };
  }
  try {
    return tool.handler(input);
  } catch (error) {
    return { content: [{ type: "text", text: `Error: ${error.message}` }], isError: true };
  }
}
