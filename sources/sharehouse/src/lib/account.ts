import { createRecoveryCode } from "./recovery";
import { supabase } from "./supabase";

/**
 * メールを使わないアカウント操作（Supabase Edge Function「account」）。
 * Supabase の標準メールはチームメンバーにしか届かないため、確認メール・再設定メールに頼らない。
 */
async function callAccount(body: Record<string, string>): Promise<void> {
  const { error } = await supabase.functions.invoke("account", { body });
  if (!error) return;
  let code = "SERVER_ERROR";
  const ctx = (error as { context?: Response }).context;
  if (ctx && typeof ctx.json === "function") {
    try {
      code = (await ctx.json())?.error ?? code;
    } catch {
      /* 本文が読めなければ既定のエラー */
    }
  } else if (/fetch|network/i.test(error.message)) {
    code = "Failed to fetch";
  }
  throw new Error(code);
}

export async function signUp(email: string, password: string, displayName: string) {
  await callAccount({ action: "signup", email, password, display_name: displayName });
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  // 1人でもパスワードを戻せるよう、登録したらすぐ復旧コードを作って1回だけ見せる（失敗しても登録は済んでいる）
  await createRecoveryCode().catch(() => {});
}

/** 6桁＝メンバーが出した再設定コード、12桁＝自分の復旧コード（使うと無効になる） */
export async function resetWithCode(email: string, code: string, password: string) {
  await callAccount({ action: "reset", email, code, password });
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}
