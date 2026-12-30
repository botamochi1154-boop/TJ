import { Beer, Ellipsis, House, Package, Utensils, Zap, type LucideIcon } from "lucide-react";
import { t } from "./i18n";
import type { BudgetScope, Category, SplitMethod } from "./types";

export const APP_NAME = "Ensemble";

/** 色は既存アプリ（WariNote）の検証済みカテゴリパレットから。「その他」は中立グレー */
export const CATEGORIES: Record<Category, { label: string; icon: LucideIcon; color: string }> = {
  rent: {
    get label() {
      return t("家賃");
    },
    icon: House,
    color: "#6250D6",
  },
  utilities: {
    get label() {
      return t("光熱費");
    },
    icon: Zap,
    color: "#EDA100",
  },
  food: {
    get label() {
      return t("食費");
    },
    icon: Utensils,
    color: "#EB6834",
  },
  daily: {
    get label() {
      return t("日用品");
    },
    icon: Package,
    color: "#008300",
  },
  social: {
    get label() {
      return t("交際費");
    },
    icon: Beer,
    color: "#2A78D6",
  },
  other: {
    get label() {
      return t("その他");
    },
    icon: Ellipsis,
    color: "#8A948F",
  },
};
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[];
export const BUDGET_SCOPES: BudgetScope[] = ["total", ...CATEGORY_KEYS];
export const scopeLabel = (s: BudgetScope) => (s === "total" ? t("共同費全体") : CATEGORIES[s].label);

export const SPLIT_METHODS: Record<SplitMethod, { label: string; hint: string }> = {
  equal: {
    get label() {
      return t("均等");
    },
    get hint() {
      return t("選んだ人で均等に割ります");
    },
  },
  exact: {
    get label() {
      return t("金額指定");
    },
    get hint() {
      return t("一人ずつ金額を指定します");
    },
  },
  ratio: {
    get label() {
      return t("比率");
    },
    get hint() {
      return t("部屋の広さなど、比率で割ります（例 4:3:3）");
    },
  },
};

export const AVATAR_COLORS = ["#1F7A55", "#2563EB", "#D97706", "#DB2777", "#7C3AED", "#0D9488", "#DC2626", "#475569"];
export const MAX_MEMBERS = 20;
