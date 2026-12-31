import { useState, type ReactNode } from "react";
import { ReceiptText, X } from "lucide-react";
import { PageHeader, PersonAvatar, Segmented } from "@/components/bits";
import { ExpenseRow } from "@/components/rows";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";
import { CATEGORIES, CATEGORY_KEYS } from "@/lib/constants";
import { formatDateLong, formatMonth, todayJST } from "@/lib/dates";
import { formatTotals, sumByCurrency } from "@/lib/money";
import { navigate } from "@/lib/router";
import { Select } from "@/components/ui/form";
import { useHouse } from "@/lib/store";
import type { Category, Expense } from "@/lib/types";
import { groupBy } from "@/lib/utils";

import { dot, t } from "@/lib/i18n";
type Filter = "open" | "month" | "all";

/** 支出一覧。?who=人 / ?cat=カテゴリ / ?month=YYYY-MM / ?f=all で絞り込める（ホームや予算からタップで来る） */
export function ExpensesPage({ query }: { query: URLSearchParams }) {
  const { data, person } = useHouse();
  const who = query.get("who");
  const cat = query.get("cat") as Category | null;
  const month = query.get("month");
  const hasScope = !!(who || cat || month);
  const [filter, setFilter] = useState<Filter>(query.get("f") === "all" || hasScope ? "all" : "open");
  const ym = todayJST().slice(0, 7);
  const involves = (e: Expense, id: string) => e.paid_by === id || e.expense_shares.some((s) => s.user_id === id);
  const list = data.expenses.filter(
    (e) =>
      (filter === "open" ? !e.closing_id : filter === "month" ? e.spent_on.startsWith(ym) : true) &&
      (!who || involves(e, who)) &&
      (!cat || (e.category === cat && e.kind !== "transfer")) &&
      (!month || e.spent_on.startsWith(month)),
  );
  const days = groupBy(list, (e) => e.spent_on);
  // 通貨を変えたグループでは円とユーロが混ざることがあるので、通貨ごとに足す
  const total = formatTotals(sumByCurrency(list.filter((e) => e.kind !== "transfer")), data.house.currency);
  const setParam = (key: string, value: string | null) => {
    const q = new URLSearchParams(query);
    if (value) q.set(key, value);
    else q.delete(key);
    const s = q.toString();
    navigate(`/expenses${s ? `?${s}` : ""}`, { replace: true });
  };
  const clear = (key: string) => setParam(key, null);

  return (
    <div>
      <PageHeader title={t("履歴")} back={hasScope ? "/" : undefined} />
      {hasScope && (
        <div className="mb-3 flex flex-wrap gap-2">
          {who && (
            <Chip onClear={() => clear("who")}>
              <PersonAvatar p={person(who)} size={18} />
              {t("{name}が関わる記録", { name: person(who).display_name })}
            </Chip>
          )}
          {cat && CATEGORIES[cat] && <Chip onClear={() => clear("cat")}>{CATEGORIES[cat].label}</Chip>}
          {month && <Chip onClear={() => clear("month")}>{formatMonth(month)}</Chip>}
        </div>
      )}
      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: "open", label: t("精算前") },
          { value: "month", label: t("今月") },
          { value: "all", label: t("すべて") },
        ]}
      />
      {/* 人・カテゴリで絞り込む（記録タブから直接できるように） */}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Select aria-label={t("人で絞り込む")} value={who ?? ""} onChange={(e) => setParam("who", e.target.value || null)} className="h-10 text-[13px]">
          <option value="">{t("全員")}</option>
          {data.members.map((m) => (
            <option key={m.user_id} value={m.user_id}>
              {person(m.user_id).display_name}
            </option>
          ))}
        </Select>
        <Select aria-label={t("カテゴリで絞り込む")} value={cat ?? ""} onChange={(e) => setParam("cat", e.target.value || null)} className="h-10 text-[13px]">
          <option value="">{t("すべてのカテゴリ")}</option>
          {CATEGORY_KEYS.map((k) => (
            <option key={k} value={k}>
              {CATEGORIES[k].label}
            </option>
          ))}
        </Select>
      </div>
      <p className="mt-3 px-1 text-right text-[12px] text-muted">
        {t("{n}件", { n: list.length })}
        {dot()}
        {t("立て替え合計")} <b className="font-bold text-ink num">{total}</b>
      </p>
      {list.length === 0 ? (
        <Card className="mt-2">
          <EmptyState icon={<ReceiptText />} title={filter === "open" && !hasScope ? t("まだ精算していない記録はありません") : t("記録はありません")} />
        </Card>
      ) : (
        Object.keys(days)
          .sort((a, b) => (a < b ? 1 : -1))
          .map((day) => (
            <div key={day} className="mt-3">
              <p className="mb-1.5 px-1 text-[12px] font-semibold text-muted">{formatDateLong(day)}</p>
              <Card className="divide-y divide-line overflow-hidden">
                {days[day].map((e) => (
                  <ExpenseRow key={e.id} e={e} />
                ))}
              </Card>
            </div>
          ))
      )}
    </div>
  );
}

function Chip({ children, onClear }: { children: ReactNode; onClear: () => void }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 py-1 pl-2.5 pr-1 text-[12px] font-semibold text-brand-800">
      {children}
      <button onClick={onClear} className="relative -my-1.5 rounded-full p-2 after:absolute after:-inset-1.5 after:content-[''] hover:bg-brand-100" aria-label={t("絞り込みを外す")}>
        <X className="size-3.5" />
      </button>
    </span>
  );
}
