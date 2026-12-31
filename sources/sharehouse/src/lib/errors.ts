import { t } from "./i18n";
import { formatMoney, MAX_AMOUNT } from "./money";

/** 言語を切り替えても正しく出るよう、呼ぶたびに作る */
const messages = (): Record<string, string> => ({
  "NOT_AUTHENTICATED": t("ログインし直してください。"),
  "NOT_MEMBER": t("このグループのメンバーではありません。"),
  "NOT_OWNER": t("グループの作成者だけができます"),
  "INVALID_NAME": t("名前は1〜40文字で入力してください。"),
  "TOO_MANY_HOUSES": t("入れるグループは10個までです。"),
  "INVALID_CODE": t("招待コードが見つかりません"),
  "HOUSE_FULL": t("このグループは満員です（20人まで）。"),
  "HAS_OPEN_ITEMS": t("未精算があるためできません"),
  "INVALID_AMOUNT": t("金額は{min}〜{max}で入力してください。", {
    min: formatMoney(1, { exact: true }),
    max: formatMoney(MAX_AMOUNT, { exact: true }),
  }),
  "INVALID_DATE": t("日付を確かめてください。"),
  "MEMO_TOO_LONG": t("メモは200文字までです。"),
  "PAYER_NOT_MEMBER": t("払った人を選び直してください。"),
  "PARTICIPANT_NOT_MEMBER": t("対象者を選び直してください。"),
  "NO_PARTICIPANTS": t("対象者を1人以上選んでください。"),
  "DUPLICATE_PARTICIPANT": t("対象者が重なっています。"),
  "INVALID_SPLIT": t("割り方の入力を確かめてください。"),
  "SPLIT_SUM_MISMATCH": t("金額指定の合計が支出額と合っていません。"),
  "NOT_FOUND": t("見つかりません"),
  "ALREADY_CLOSED": t("精算済みの支出は変更できません。"),
  "CONFLICT": t("ほかの人が更新しました。開き直してください"),
  "INVALID_SCOPE": t("予算の種類が正しくありません。"),
  "NOTHING_TO_CLOSE": t("まだ精算していない支出はありません。"),
  "STALE": t("記録が変わりました。もう一度精算してください"),
  "NOT_PAYER": t("払う人だけが押せます。"),
  "NOT_RECEIVER": t("受け取った人だけが記録できます。"),
  "ALREADY_RECEIVED": t("受け取り済みなので取り消せません。"),
  "EMAIL_TAKEN": t("登録済みのメールアドレスです。ログインしてください"),
  "WEAK_PASSWORD": t("パスワードは8文字以上にしてください。"),
  "INVALID_EMAIL": t("メールアドレスを確かめてください。"),
  "INVALID_DISPLAY_NAME": t("表示名は1〜30文字で入力してください。"),
  "TOO_MANY_SIGNUPS": t("混み合っています。時間をおいてお試しください"),
  "INVALID_RESET_CODE": t("コードが違うか、期限切れです"),
  "SELF_RESET": t("自分あてには発行できません"),
  "IS_TRANSFER": t("返済は編集できません。削除して記録し直してください"),
  "SAME_PERSON": t("払った人と受け取った人を別にしてください。"),
  "INVALID_PLAN": t("計算が合いません。開き直してください"),
  "SERVER_ERROR": t("うまくいきませんでした。時間をおいてお試しください"),
  "Invalid login credentials": t("メールアドレスかパスワードが違います。"),
  "User already registered": t("登録済みのメールアドレスです。ログインしてください"),
  "Email not confirmed": t("メールのリンクから確認を済ませてください"),
  "INVALID_CURRENCY": t("通貨は円かユーロを選んでください。"),
  "HAS_RECORDS": t("記録があるため変更できません"),
  "HAS_OPEN_EXPENSES": t("未精算があるため変更できません"),
  "HAS_PENDING_TRANSFERS": t("受け取り待ちの支払いがあるため変更できません"),
  "NEEDS_REENTRY": t("通貨を変えたので、金額を新しい通貨で入れ直してください。"),
  "NOT_LATEST_CLOSING": t("取り消せるのは最新の精算だけです"),
  "TRANSFERS_STARTED": t("払った人がいるため取り消せません"),
  "CURRENCY_CHANGED": t("通貨を変えたため取り消せません"),
  "HAS_OPEN_EXPENSES_AFTER": t("精算後の記録があるため取り消せません"),
});

export function toMessage(err: unknown): string {
  const raw = typeof err === "string" ? err : err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "";
  const m = messages();
  if (m[raw]) return m[raw];
  if (/password should be at least/i.test(raw)) return t("パスワードは8文字以上にしてください。");
  if (/rate limit|too many/i.test(raw)) return t("時間をおいてお試しください");
  if (/failed to fetch|network|load failed/i.test(raw)) return t("通信できませんでした");
  return t("うまくいきませんでした。もう一度お試しください。");
}
