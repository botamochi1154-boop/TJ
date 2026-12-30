import { createClient } from "@supabase/supabase-js";
import { STORAGE_PREFIX, SUPABASE_KEY, SUPABASE_URL } from "./config";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storageKey: `${STORAGE_PREFIX}auth`,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    // 画面の切り替えに URL の # を使うので、メールのリンクは ?code= で受け取る方式にする
    flowType: "pkce",
  },
});
