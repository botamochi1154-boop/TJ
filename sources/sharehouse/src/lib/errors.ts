const MESSAGES: Record<string, string> = {
  NOT_AUTHENTICATED: "ログインし直してください。",
  NOT_MEMBER: "このグループのメンバーではありません。",
  NOT_OWNER: "この操作はグループを作った人だけができます。",
  INVALID_NAME: "名前は1〜40文字で入力してください。",
  TOO_MANY_HOUSES: "入れるグループは10個までです。",
  INVALID_CODE: "招待コードが見つかりません。もう一度確かめてください。",
  HOUSE_FULL: "このグループは満員です（20人まで）。",
  HAS_OPEN_ITEMS: "未精算の支出か、受け取り確認が済んでいない送金があります。精算を終えてからにしてください。",
  INVALID_AMOUNT: "金額は1円〜1億円で入力してください。",
  INVALID_DATE: "日付を確かめてください。",
  MEMO_TOO_LONG: "メモは200文字までです。",
  PAYER_NOT_MEMBER: "立て替えた人を選び直してください。",
  PARTICIPANT_NOT_MEMBER: "対象者を選び直してください。",
  NO_PARTICIPANTS: "対象者を1人以上選んでください。",
  DUPLICATE_PARTICIPANT: "対象者が重なっています。",
  INVALID_SPLIT: "割り方の入力を確かめてください。",
  SPLIT_SUM_MISMATCH: "金額指定の合計が支出額と合っていません。",
  NOT_FOUND: "見つかりませんでした。消された可能性があります。",
  ALREADY_CLOSED: "精算済みの支出は変更できません。",
  CONFLICT: "ほかの人が先に編集しました。最新の内容を開き直してください。",
  INVALID_SCOPE: "予算の種類が正しくありません。",
  NOTHING_TO_CLOSE: "未精算の支出がありません。",
  STALE: "精算の直前に支出が追加・変更されました。内容を確かめてから、もう一度締めてください。",
  NOT_PAYER: "送金した人だけが記録できます。",
  NOT_RECEIVER: "受け取った人だけが記録できます。",
  ALREADY_RECEIVED: "受け取り済みなので取り消せません。",
  EMAIL_TAKEN: "このメールアドレスはすでに登録されています。ログインしてください。",
  WEAK_PASSWORD: "パスワードは8文字以上にしてください。",
  INVALID_EMAIL: "メールアドレスを確かめてください。",
  INVALID_DISPLAY_NAME: "表示名は1〜30文字で入力してください。",
  TOO_MANY_SIGNUPS: "登録が混み合っています。少し時間をおいてからお試しください。",
  INVALID_RESET_CODE: "再設定コードが違うか、期限（30分）が切れています。グループのメンバーに出し直してもらってください。",
  SELF_RESET: "自分のコードは出せません。グループのほかのメンバーに出してもらってください。",
  IS_TRANSFER: "返金の記録は編集できません。消してから記録し直してください。",
  SAME_PERSON: "払った人と受け取った人を別にしてください。",
  INVALID_PLAN: "送金の計算が合いませんでした。開き直してから、もう一度締めてください。",
  SERVER_ERROR: "うまくいきませんでした。少し時間をおいてからお試しください。",
  "Invalid login credentials": "メールアドレスかパスワードが違います。",
  "User already registered": "このメールアドレスはすでに登録されています。ログインしてください。",
  "Email not confirmed": "メールアドレスの確認がまだです。届いたメールのリンクを開いてください。",
};

export function toMessage(err: unknown): string {
  const raw =
    typeof err === "string" ? err : err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "";
  if (MESSAGES[raw]) return MESSAGES[raw];
  if (/password should be at least/i.test(raw)) return "パスワードは8文字以上にしてください。";
  if (/rate limit|too many/i.test(raw)) return "操作が続いたため、少し時間をおいてからお試しください。";
  if (/failed to fetch|network|load failed/i.test(raw)) return "通信できませんでした。電波の良いところでもう一度お試しください。";
  return "うまくいきませんでした。もう一度お試しください。";
}
