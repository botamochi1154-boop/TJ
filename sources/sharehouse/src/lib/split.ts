/**
 * 割り勘計算。DB の private.compute_shares と同じ手順（tests/split.test.ts で DB の結果と照合）。
 *
 * - 金額は円の整数、比率は整数の重み。浮動小数点は使わない。
 * - 端数の優先順は「立替者（対象に入っていれば）→ 渡された順（= 入居順）」。
 * - 比率の端数は、余りの大きい順（同じなら上の順）に1円ずつ。
 * - 負担額の合計は必ず支出額と一致する。
 */
import type { SplitMethod } from "./types";

export type SplitError = "INVALID_AMOUNT" | "NO_PARTICIPANTS" | "DUPLICATE_PARTICIPANT" | "INVALID_SPLIT" | "SPLIT_SUM_MISMATCH";
export type SplitResult = { ok: true; shares: { userId: string; input: number; share: number }[] } | { ok: false; error: SplitError };

export const MAX_RATIO_TOTAL = 1_000_000;

export function computeShares(
  amount: number,
  method: SplitMethod,
  users: string[],
  inputs: (number | null)[] | null,
  paidBy: string,
): SplitResult {
  const n = users.length;
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 100_000_000) return { ok: false, error: "INVALID_AMOUNT" };
  if (n === 0) return { ok: false, error: "NO_PARTICIPANTS" };
  if (new Set(users).size !== n) return { ok: false, error: "DUPLICATE_PARTICIPANT" };

  const ord = users.includes(paidBy) ? [paidBy, ...users.filter((u) => u !== paidBy)] : [...users];
  const shares: number[] = new Array(n).fill(0);
  let ins: number[] = new Array(n).fill(0);

  if (method === "equal") {
    const rem = amount % n;
    const base = (amount - rem) / n;
    for (let i = 0; i < n; i++) shares[i] = base + (i < rem ? 1 : 0);
  } else {
    if (!inputs || inputs.length !== n) return { ok: false, error: "INVALID_SPLIT" };
    const byUser = new Map(users.map((u, i) => [u, inputs[i]]));
    const raw = ord.map((u) => byUser.get(u));
    if (raw.some((v) => v === null || v === undefined || !Number.isSafeInteger(v) || v < 0)) return { ok: false, error: "INVALID_SPLIT" };
    ins = raw as number[];
    if (method === "exact") {
      if (ins.reduce((s, v) => s + v, 0) !== amount) return { ok: false, error: "SPLIT_SUM_MISMATCH" };
      for (let i = 0; i < n; i++) shares[i] = ins[i];
    } else if (method === "ratio") {
      const total = ins.reduce((s, v) => s + v, 0);
      if (total <= 0 || total > MAX_RATIO_TOTAL) return { ok: false, error: "INVALID_SPLIT" };
      const fracs: number[] = new Array(n).fill(0);
      let sum = 0;
      for (let i = 0; i < n; i++) {
        const p = amount * ins[i]; // 最大 1e8 * 1e6 = 1e14（安全な整数の範囲）
        fracs[i] = p % total;
        shares[i] = (p - fracs[i]) / total;
        sum += shares[i];
      }
      const order = fracs.map((f, i) => ({ f, i })).sort((a, b) => b.f - a.f || a.i - b.i);
      for (let k = 0; k < amount - sum; k++) shares[order[k].i] += 1;
    } else {
      return { ok: false, error: "INVALID_SPLIT" };
    }
  }
  return { ok: true, shares: ord.map((userId, i) => ({ userId, input: ins[i], share: shares[i] })) };
}
