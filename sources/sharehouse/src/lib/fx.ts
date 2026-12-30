import { useSyncExternalStore } from "react";
import { STORAGE_PREFIX } from "./config";
import type { Currency } from "./i18n";

/**
 * 表示だけの通貨換算（円⇔ユーロ）。
 * ・記録は記録したときの通貨のまま。換算するのは「自分の画面の表示」だけ（ほかの人には影響しない）
 * ・レートは Frankfurter（欧州中央銀行などの公表レート、キー不要）から取り、端末に保存してオフラインでも使う
 * ・レートが一度も取れていないときは換算せず、元の通貨で出す
 */
const KEY = `${STORAGE_PREFIX}fx`;
const URL = "https://api.frankfurter.dev/v2/rate/eur/jpy";
/** これより古ければ取り直す */
const MAX_AGE_MS = 6 * 3600_000;

export interface FxRate {
  /** 1ユーロが何円か */
  jpyPerEur: number;
  /** レートの日付（公表日） */
  date: string;
  /** 端末で取得した時刻 */
  fetchedAt: number;
}

let rate: FxRate | null = readSaved();
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function readSaved(): FxRate | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return v && typeof v.jpyPerEur === "number" && v.jpyPerEur > 0 ? v : null;
  } catch {
    return null;
  }
}

export const getRate = () => rate;

export function setRateForTest(r: FxRate | null) {
  rate = r;
  listeners.forEach((f) => f());
}

/** レートが変わったら描き直す */
export function useRate(): FxRate | null {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => rate,
    () => rate,
  );
}

/** 必要なときだけレートを取りに行く（新しければ何もしない。失敗しても前のレートを使い続ける） */
export function ensureRate(): Promise<void> {
  if (rate && Date.now() - rate.fetchedAt < MAX_AGE_MS) return Promise.resolve();
  if (typeof navigator !== "undefined" && navigator.onLine === false) return Promise.resolve();
  loading ??= (async () => {
    try {
      const res = await fetch(URL, { cache: "no-store" });
      if (!res.ok) return;
      const j = (await res.json()) as { rate?: number; date?: string };
      if (typeof j.rate !== "number" || !(j.rate > 0)) return;
      rate = { jpyPerEur: j.rate, date: String(j.date ?? ""), fetchedAt: Date.now() };
      try {
        localStorage.setItem(KEY, JSON.stringify(rate));
      } catch {
        // 保存できなくても、このあいだは使える
      }
      listeners.forEach((f) => f());
    } catch {
      // オフラインなど。前のレートのまま
    } finally {
      loading = null;
    }
  })();
  return loading;
}

/**
 * 最小単位の金額を別の通貨の最小単位に換算（円＝1円、ユーロ＝1セント）。レートがなければ null。
 * 表示のためだけに使い、結果を保存しない。
 */
export function convertMinor(value: number, from: Currency, to: Currency, r: FxRate | null = rate): number | null {
  if (from === to) return value;
  if (!r) return null;
  // 円 → ユーロ（セント）: 円 ÷ (円/ユーロ) × 100 ／ ユーロ（セント）→ 円: セント ÷ 100 × (円/ユーロ)
  return from === "JPY" ? Math.round((value / r.jpyPerEur) * 100) : Math.round((value / 100) * r.jpyPerEur);
}
