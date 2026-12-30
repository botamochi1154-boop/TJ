import { useState } from "react";
import { ReceiptText } from "lucide-react";
import { Money, PageHeader, Segmented } from "@/components/bits";
import { ExpenseRow } from "@/components/rows";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";
import { formatDateLong, todayJST } from "@/lib/dates";
import { useHouse } from "@/lib/store";
import { groupBy } from "@/lib/utils";

type Filter = "open" | "month" | "all";

export function ExpensesPage() {
  const { data } = useHouse();
  const [filter, setFilter] = useState<Filter>("open");
  const ym = todayJST().slice(0, 7);
  const list = data.expenses.filter((e) => (filter === "open" ? !e.closing_id : filter === "month" ? e.spent_on.startsWith(ym) : true));
  const days = groupBy(list, (e) => e.spent_on);
  const total = list.reduce((s, e) => s + e.amount, 0);
  return (
    <div>
      <PageHeader title="支出" />
      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: "open", label: "未精算" },
          { value: "month", label: "今月" },
          { value: "all", label: "13か月" },
        ]}
      />
      <p className="mt-3 px-1 text-right text-[12px] text-muted">
        {list.length}件・合計 <Money value={total} className="font-bold text-ink" />
      </p>
      {list.length === 0 ? (
        <Card className="mt-2">
          <EmptyState icon={<ReceiptText />} title={filter === "open" ? "未精算の支出はありません" : "支出はありません"} />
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
