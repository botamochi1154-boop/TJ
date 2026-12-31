import { CATEGORIES } from "./constants";
import { formatMonthShort } from "./dates";
import { t, wrapPhrases } from "./i18n";
import type { Category } from "./types";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function initial(name: string): string {
  return Array.from(name.trim())[0]?.toUpperCase() ?? "?";
}

/** 頭文字が同じ人がいるときだけ2文字にして見分ける（「あおと」「あい」→「あお」「あい」）。家計簿アプリと同じ */
export function avatarLabels(people: { id: string; display_name: string }[]): Record<string, string> {
  const counts = new Map<string, number>();
  for (const p of people) counts.set(initial(p.display_name), (counts.get(initial(p.display_name)) ?? 0) + 1);
  const out: Record<string, string> = {};
  for (const p of people) {
    const first = initial(p.display_name);
    const chars = Array.from(p.display_name.trim());
    out[p.id] = (counts.get(first) ?? 0) > 1 && chars.length > 1 ? first + chars[1] : first;
  }
  return out;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

export function groupBy<T, K extends string>(items: T[], key: (tr: T) => K): Record<K, T[]> {
  const out = {} as Record<K, T[]>;
  for (const it of items) (out[key(it)] ??= []).push(it);
  return out;
}

/** 支出の見出し。固定費から記録したものは「家賃（12月分）」のように、その言語で月を付ける */
export function expenseTitle(e: { memo: string | null; category: Category; recurring_month?: string | null }): string {
  // 画面に出す用：入力されたメモも文節で折り返す（「トイレットペーパ／ー」のような切れ方を防ぐ）
  const base = e.memo ? wrapPhrases(e.memo) : CATEGORIES[e.category].label;
  if (!e.recurring_month || /（\d{1,2}月分）$/.test(base)) return base;
  return t("{title}（{month}分）", { title: base, month: formatMonthShort(e.recurring_month) });
}
