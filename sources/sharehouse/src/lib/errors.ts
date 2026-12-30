import { t } from "./i18n";
import { formatMoney, MAX_AMOUNT } from "./money";

/** 言語を切り替えても正しく出るよう、呼ぶたびに作る */
const messages = (): Record<string, string> => ({
  "NOT_AUTHENTICATED": t("ログインし直してください。"),
  "NOT_MEMBER": t("このグループのメンバーではありません。"),
  "NOT_OWNER": t("この操作はグループを作った人だけができます。"),
  "INVALID_NAME": t("名前は1〜40文字で入力してください。"),
  "TOO_MANY_HOUSES": t("入れるグループは10個までです。"),
  "INVALID_CODE": t("招待コードが見つかりません。もう一度確かめてください。"),
  "HOUSE_FULL": t("このグループは満員です（20人まで）。"),
  "HAS_OPEN_ITEMS": t("まだ精算していない支出か、受け取りが済んでいない支払いがあります。精算を終えてからにしてください。"),
  "INVALID_AMOUNT": t("金額は{min}〜{max}で入力してください。", {
    min: formatMoney(1, { exact: true }),
    max: formatMoney(MAX_AMOUNT, { exact: true }),
  }),
  "INVALID_DATE": t("日付を確かめてください。"),
  "MEMO_TOO_LONG": t("メモは200文字までです。"),
  "PAYER_NOT_MEMBER": t("立て替えた人を選び直してください。"),
  "PARTICIPANT_NOT_MEMBER": t("対象者を選び直してください。"),
  "NO_PARTICIPANTS": t("対象者を1人以上選んでください。"),
  "DUPLICATE_PARTICIPANT": t("対象者が重なっています。"),
  "INVALID_SPLIT": t("割り方の入力を確かめてください。"),
  "SPLIT_SUM_MISMATCH": t("金額指定の合計が支出額と合っていません。"),
  "NOT_FOUND": t("見つかりませんでした。消された可能性があります。"),
  "ALREADY_CLOSED": t("精算済みの支出は変更できません。"),
  "CONFLICT": t("ほかの人が先に編集しました。最新の内容を開き直してください。"),
  "INVALID_SCOPE": t("予算の種類が正しくありません。"),
  "NOTHING_TO_CLOSE": t("まだ精算していない支出はありません。"),
  "STALE": t("精算の直前に支出が追加・変更されました。内容を確かめてから、もう一度精算してください。"),
  "NOT_PAYER": t("払う人だけが押せます。"),
  "NOT_RECEIVER": t("受け取った人だけが記録できます。"),
  "ALREADY_RECEIVED": t("受け取り済みなので取り消せません。"),
  "EMAIL_TAKEN": t("このメールアドレスはすでに登録されています。ログインしてください。"),
  "WEAK_PASSWORD": t("パスワードは8文字以上にしてください。"),
  "INVALID_EMAIL": t("メールアドレスを確かめてください。"),
  "INVALID_DISPLAY_NAME": t("表示名は1〜30文字で入力してください。"),
  "TOO_MANY_SIGNUPS": t("登録が混み合っています。少し時間をおいてからお試しください。"),
  "INVALID_RESET_CODE": t("コードが違うか、使えなくなっています。再設定コード（6桁）は30分で切れ、復旧コード（12桁）は1回使うと無効になります。"),
  "SELF_RESET": t("自分のコードは出せません。グループのほかのメンバーに出してもらってください。"),
  "IS_TRANSFER": t("「直接返した」記録は編集できません。消してから記録し直してください。"),
  "SAME_PERSON": t("払った人と受け取った人を別にしてください。"),
  "INVALID_PLAN": t("支払いの計算が合いませんでした。開き直してから、もう一度精算してください。"),
  "SERVER_ERROR": t("うまくいきませんでした。少し時間をおいてからお試しください。"),
  "Invalid login credentials": t("メールアドレスかパスワードが違います。"),
  "User already registered": t("このメールアドレスはすでに登録されています。ログインしてください。"),
  "Email not confirmed": t("メールアドレスの確認がまだです。届いたメールのリンクを開いてください。"),
  "INVALID_CURRENCY": t("通貨は円かユーロを選んでください。"),
  "HAS_RECORDS": t("記録があるグループは通貨を変えられません。新しいグループを作ってください。"),
  "HAS_OPEN_EXPENSES": t("まだ精算していない記録があるので、通貨を変えられません。先に精算してください。"),
  "HAS_PENDING_TRANSFERS": t("受け取りが済んでいない支払いがあるので、通貨を変えられません。"),
  "NEEDS_REENTRY": t("通貨を変えたので、金額を新しい通貨で入れ直してください。"),
  "NOT_LATEST_CLOSING": t("取り消せるのは、いちばん新しい精算だけです。"),
  "TRANSFERS_STARTED": t("もう払った人がいるので取り消せません。「払った」を取り消してからにしてください。"),
  "CURRENCY_CHANGED": t("精算したあとに通貨を変えたので、この精算は取り消せません。"),
  "HAS_OPEN_EXPENSES_AFTER": t("精算したあとに記録した分があるので、取り消せません。"),
});

export function toMessage(err: unknown): string {
  const raw = typeof err === "string" ? err : err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "";
  const m = messages();
  if (m[raw]) return m[raw];
  if (/password should be at least/i.test(raw)) return t("パスワードは8文字以上にしてください。");
  if (/rate limit|too many/i.test(raw)) return t("操作が続いたため、少し時間をおいてからお試しください。");
  if (/failed to fetch|network|load failed/i.test(raw)) return t("通信できませんでした。電波の良いところでもう一度お試しください。");
  return t("うまくいきませんでした。もう一度お試しください。");
}
