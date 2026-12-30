export type Category = "rent" | "utilities" | "food" | "daily" | "social" | "other";
export type SplitMethod = "equal" | "exact" | "ratio";
export type BudgetScope = "total" | Category;
export type Currency = "JPY" | "EUR";

export interface Profile {
  id: string;
  display_name: string;
  avatar_color: string;
  /** 表示用の頭文字（重なる人は2文字）。読み込み時に計算する */
  avatar_label?: string;
}

export interface House {
  id: string;
  name: string;
  invite_code: string;
  created_by: string;
  /** 金額の単位。円＝1円、ユーロ＝1セントの整数で持つ */
  currency: Currency;
  /** 最後に通貨を変えた日時（変えたことがなければ null） */
  currency_changed_at: string | null;
}

export interface Member {
  house_id: string;
  user_id: string;
  role: "owner" | "member";
  joined_at: string;
}

export interface Share {
  expense_id: string;
  user_id: string;
  input: number;
  share: number;
}

export interface Expense {
  id: string;
  house_id: string;
  spent_on: string;
  category: Category;
  amount: number;
  memo: string;
  paid_by: string;
  split_method: SplitMethod;
  closing_id: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  version: number;
  /** expense = 立て替え / transfer = 返金（paid_by が、shares の人へ払った） */
  kind: "expense" | "transfer";
  recurring_id: string | null;
  recurring_month: string | null;
  /** 記録したときの通貨（DB が自動で入れる） */
  currency: Currency;
  expense_shares: Share[];
}

export interface Recurring {
  id: string;
  house_id: string;
  title: string;
  category: Category;
  /** null = 金額は毎月入力（光熱費など） */
  amount: number | null;
  paid_by: string;
  split_method: SplitMethod;
  users: string[];
  inputs: number[] | null;
  day_of_month: number;
  start_month: string;
  active: boolean;
  /** 金額の通貨。グループの通貨と違えば、通貨を変えたあと金額を入れ直していない */
  currency: Currency;
}

export interface RecurringSkip {
  recurring_id: string;
  month: string;
}

export interface Budget {
  house_id: string;
  month: string;
  scope: BudgetScope;
  amount: number;
  currency: Currency;
}

export interface ClosingSummaryRow {
  user_id: string;
  paid: number;
  owed: number;
  transfer?: number;
  net: number;
}

export interface Closing {
  id: string;
  house_id: string;
  seq: number;
  closed_at: string;
  closed_by: string;
  period_from: string;
  period_to: string;
  total: number;
  expense_count: number;
  summary: ClosingSummaryRow[];
  currency: Currency;
}

export interface Transfer {
  id: string;
  closing_id: string;
  house_id: string;
  from_user: string;
  to_user: string;
  amount: number;
  sent_at: string | null;
  received_at: string | null;
  currency: Currency;
}

/** 支出・返金を削除したときの記録（誰が・いつ・何を） */
export interface DeletionLog {
  id: string;
  house_id: string;
  kind: "expense" | "transfer";
  deleted_by: string | null;
  deleted_at: string;
  spent_on: string;
  category: Category;
  amount: number;
  currency: Currency;
  memo: string;
  paid_by: string | null;
  to_user: string | null;
  shares: { user_id: string; share: number }[];
}

/** 自分あての再設定コードが出された記録（誰が・いつ・使われたか） */
export interface ResetEvent {
  id: string;
  issued_by: string;
  issued_by_name: string | null;
  issued_at: string;
  used_at: string | null;
  /** 本人が止めた日時 */
  revoked_at?: string | null;
  /** いま使えるコードが残っているか（いちばん新しい記録にだけ意味がある） */
  code_active?: boolean;
}

/** 締めを取り消したときの記録（誰が・いつ・どの回を） */
export interface ReopenLog {
  id: string;
  house_id: string;
  seq: number;
  period_from: string | null;
  period_to: string | null;
  total: number;
  currency: Currency;
  expense_count: number;
  reopened_by: string | null;
  reopened_at: string;
}
