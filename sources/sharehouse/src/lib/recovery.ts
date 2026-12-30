import { useSyncExternalStore } from "react";
import { supabase } from "./supabase";

/**
 * 復旧コード（12桁）。1人でもパスワードを戻せるようにするためのもの。
 * コードそのものは作った直後の1回しか見られない（DB にはハッシュだけ）。
 * 表示待ちのコードはメモリにだけ置き、端末の保存領域には書かない。
 */
let pending: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());

export async function createRecoveryCode(): Promise<string> {
  const { data, error } = await supabase.rpc("create_recovery_code");
  if (error) throw error;
  pending = String(data);
  emit();
  return pending;
}

/** 表示待ちのコード（表示し終えたら clearPendingRecovery を呼ぶ） */
export function usePendingRecovery(): string | null {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => pending,
    () => null,
  );
}

export function clearPendingRecovery() {
  pending = null;
  emit();
}

/** 「123456789012」→「1234 5678 9012」（読み上げ・書き写しやすく） */
export const groupDigits = (code: string) => code.replace(/(\d{4})(?=\d)/g, "$1 ");
