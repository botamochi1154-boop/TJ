import { Beer, Ellipsis, House, Package, Utensils, Zap, type LucideIcon } from "lucide-react";
import type { BudgetScope, Category, SplitMethod } from "./types";

export const APP_NAME = "シェアハウス精算";

/** 色は既存アプリ（WariNote）の検証済みカテゴリパレットから。「その他」は中立グレー */
export const CATEGORIES: Record<Category, { label: string; icon: LucideIcon; color: string }> = {
  rent: { label: "家賃", icon: House, color: "#6250D6" },
  utilities: { label: "光熱費", icon: Zap, color: "#EDA100" },
  food: { label: "食費", icon: Utensils, color: "#EB6834" },
  daily: { label: "日用品", icon: Package, color: "#008300" },
  social: { label: "交際費", icon: Beer, color: "#2A78D6" },
  other: { label: "その他", icon: Ellipsis, color: "#8A948F" },
};
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[];
export const BUDGET_SCOPES: BudgetScope[] = ["total", ...CATEGORY_KEYS];
export const scopeLabel = (s: BudgetScope) => (s === "total" ? "共同費全体" : CATEGORIES[s].label);

export const SPLIT_METHODS: Record<SplitMethod, { label: string; hint: string }> = {
  equal: { label: "均等", hint: "選んだ人で均等に割ります" },
  exact: { label: "金額指定", hint: "一人ずつ金額を指定します" },
  ratio: { label: "比率", hint: "部屋の広さなど、比率で割ります（例 4:3:3）" },
};

export const AVATAR_COLORS = ["#1F7A55", "#2563EB", "#D97706", "#DB2777", "#7C3AED", "#0D9488", "#DC2626", "#475569"];
export const MAX_MEMBERS = 20;
