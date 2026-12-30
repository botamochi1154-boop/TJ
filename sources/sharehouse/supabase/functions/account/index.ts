// Ensemble：メールを使わないアカウント操作（Supabase Edge Function「account」）
// - signup: 公式の管理API（auth.admin.createUser）で、確認済みのアカウントを作る
// - reset : 次のどちらかを確かめて、パスワードを変える
//     ・同じグループのメンバーが発行した6桁の再設定コード（30分有効）
//     ・本人が前もって作っておいた12桁の復旧コード（1人でも戻せる。使うと無効）
// 秘密のキーは Supabase がこの関数の環境変数として渡すもので、ブラウザには出ない。
import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = ["https://tj.botamochi-1154.workers.dev", "http://localhost:5173", "http://localhost:8765"];

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

function secretKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
  return keys.default ?? Object.values(keys)[0];
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async (req) => {
  const headers = { ...cors(req), "Content-Type": "application/json" };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply(405, { error: "METHOD_NOT_ALLOWED" });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: "BAD_REQUEST" });
  }
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!EMAIL_RE.test(email) || email.length > 254) return reply(400, { error: "INVALID_EMAIL" });
  if (password.length < 8 || password.length > 72) return reply(400, { error: "WEAK_PASSWORD" });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, secretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (body.action === "signup") {
    const name = String(body.display_name ?? "").trim();
    if (name.length < 1 || name.length > 30) return reply(400, { error: "INVALID_DISPLAY_NAME" });
    const { data: allowed, error: rateErr } = await admin.rpc("signup_allowed");
    if (rateErr) return reply(500, { error: "SERVER_ERROR" });
    if (!allowed) return reply(429, { error: "TOO_MANY_SIGNUPS" });
    const { error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: name },
    });
    if (error) {
      const code = (error as { code?: string }).code ?? "";
      if (code === "email_exists" || /already been registered|already exists/i.test(error.message)) return reply(409, { error: "EMAIL_TAKEN" });
      if (code === "weak_password") return reply(400, { error: "WEAK_PASSWORD" });
      if (code === "email_address_invalid") return reply(400, { error: "INVALID_EMAIL" });
      return reply(500, { error: "SERVER_ERROR" });
    }
    return reply(200, { ok: true });
  }

  if (body.action === "reset") {
    const code = String(body.code ?? "").replace(/\D/g, "");
    if (code.length !== 6 && code.length !== 12) return reply(400, { error: "INVALID_RESET_CODE" });
    const { data: userId, error: rpcErr } =
      code.length === 6
        ? await admin.rpc("consume_reset_code", { p_email: email, p_code: code })
        : await admin.rpc("consume_recovery_code", { p_email: email, p_code: code });
    if (rpcErr) return reply(500, { error: "SERVER_ERROR" });
    if (!userId) return reply(400, { error: "INVALID_RESET_CODE" });
    const { error } = await admin.auth.admin.updateUserById(userId as string, { password });
    if (error) {
      const weak = (error as { code?: string }).code === "weak_password";
      return reply(weak ? 400 : 500, { error: weak ? "WEAK_PASSWORD" : "SERVER_ERROR" });
    }
    return reply(200, { ok: true });
  }

  return reply(400, { error: "BAD_REQUEST" });
});
