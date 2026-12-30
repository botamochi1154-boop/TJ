/**
 * 接続先（Supabase プロジェクト「sharehouse」）。
 * キーは公開用（publishable）で、ブラウザに置く前提の種類。データは RLS と DB 関数側の確認で守っている。
 * 秘密のキー（secret / service_role）は絶対にここへ書かない。
 */
export const SUPABASE_URL = "https://twjmezbvvhivrdtdslfz.supabase.co";
export const SUPABASE_KEY = "sb_publishable_9PGVA5COFOkk9En_n-LomQ_M0mhbS8f";
export const APP_URL = "https://tj.botamochi-1154.workers.dev/sharehouse/";

/** localStorage のキーはすべて "sharehouse-" で始める（TJ の他のアプリと同居するため） */
export const STORAGE_PREFIX = "sharehouse-";
