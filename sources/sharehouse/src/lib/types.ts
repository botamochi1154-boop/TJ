export type Category = "rent" | "utilities" | "food" | "daily" | "social" | "other";
export type SplitMethod = "equal" | "exact" | "ratio";
export type BudgetScope = "total" | Category;

export interface Profile {
  id: string;
  display_name: string;
  avatar_color: string;
}

export interface House {
  id: string;
  name: string;
  invite_code: string;
  created_by: string;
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
  expense_shares: Share[];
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
