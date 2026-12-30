export type Category = "rent" | "utilities" | "food" | "daily" | "social" | "other";
export type SplitMethod = "equal" | "exact" | "ratio";
export type BudgetScope = "total" | Category;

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
  currency: "JPY" | "EUR";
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
}
