import { getLang } from "./i18n";

/** 日付はすべて日本時間で扱う */
const TZ = "Asia/Tokyo";
const WEEK = ["日", "月", "火", "水", "木", "金", "土"];

function parts(d: Date, tz = TZ) {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(d);
  const get = (tr: string) => p.find((x) => x.type === tr)?.value ?? "";
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return {
    y: Number(get("year")),
    m: Number(get("month")),
    d: Number(get("day")),
    hh: get("hour"),
    mm: get("minute"),
    wd,
  };
}

/** 今日（JST）を YYYY-MM-DD で */
export function todayJST(): string {
  const p = parts(new Date());
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

/** "2026-11-20" → Date(UTC 00:00) */
function dateOnly(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

const FR_WEEK = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const FR_MONTH = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** "2026-11-20" → "11/20(金)"／"ven. 20/11" */
/**
 * 画面用の日付は途中で折り返さない（「12/30(水」と「)」に分かれないように）。
 * 文字の間に見えない「つなぎ」（U+2060）を入れる。表示専用なので、保存するときは plain() で消える。
 */
const glue = (s: string) => s.replace(/ /g, "\u00a0");

/** "2026-12-31" → "12/31"（曜日なし。一覧の期間など、短くしたいところ） */
export function formatDateShort(s: string): string {
  const d = dateOnly(s);
  return getLang() === "fr" ? `${d.getUTCDate()}/${d.getUTCMonth() + 1}` : `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

/** 日時 → "12/31"（時刻なし） */
export function formatDay(iso: string): string {
  const p = parts(new Date(iso));
  return getLang() === "fr" ? `${p.d}/${p.m}` : `${p.m}/${p.d}`;
}

export function formatDate(s: string): string {
  const d = dateOnly(s);
  if (getLang() === "fr") return glue(`${FR_WEEK[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`);
  return glue(`${d.getUTCMonth() + 1}/${d.getUTCDate()}(${WEEK[d.getUTCDay()]})`);
}

/** "2026-11-20" → "2026年11月20日(金)"／"vendredi 20 novembre 2026" */
export function formatDateLong(s: string): string {
  const d = dateOnly(s);
  if (getLang() === "fr") {
    const day = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"][d.getUTCDay()];
    return `${day} ${d.getUTCDate()} ${FR_MONTH[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  }
  return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日(${WEEK[d.getUTCDay()]})`;
}

/** ISO 日時 → "11/20 23:10"／"20/11 23:10" */
export function formatDateTime(iso: string): string {
  const p = parts(new Date(iso));
  return glue(getLang() === "fr" ? `${p.d}/${p.m} ${p.hh}:${p.mm}` : `${p.m}/${p.d} ${p.hh}:${p.mm}`);
}

/** "2026-12-01" → "2026年12月"／"décembre 2026" */
export function formatMonth(month: string): string {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  return getLang() === "fr" ? `${FR_MONTH[m - 1]} ${y}` : `${y}年${m}月`;
}

/** "2026-12-01" → "12月"／"décembre"（「12月分」などに使う） */
export function formatMonthShort(month: string): string {
  const m = Number(month.slice(5, 7));
  return getLang() === "fr" ? FR_MONTH[m - 1] : `${m}月`;
}
