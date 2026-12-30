import { useState, type FormEvent } from "react";
import { CalendarClock, ChevronRight, Pause, Plus, Repeat, Trash2 } from "lucide-react";
import { CategoryBadge, Money, PageHeader, YenInput } from "@/components/bits";
import { SPLIT_ERRORS, SplitEditor, useSplit, useSplitResult } from "@/components/split-editor";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { Alert, Badge, EmptyState } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { SPLIT_METHODS } from "@/lib/constants";
import { formatDate, todayJST } from "@/lib/dates";
import { toMessage } from "@/lib/errors";
import { parseYen } from "@/lib/money";
import { monthKey, shiftMonth } from "@/lib/budget";
import { nextDue } from "@/lib/recurring";
import { navigate } from "@/lib/router";
import { useHouse } from "@/lib/store";
import type { Category, Recurring } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CategoryPicker } from "@/pages/expense-form";

const dayLabel = (d: number) => (d >= 31 ? "毎月 月末" : `毎月 ${d}日`);

export function RecurringListPage() {
  const { data, person } = useHouse();
  const list = data.recurrings;
  const monthly = list.filter((r) => r.active && r.amount).reduce((s, r) => s + (r.amount ?? 0), 0);
  return (
    <div>
      <PageHeader
        title="毎月の固定費"
        back="/"
        action={
          <Button size="sm" onClick={() => navigate("/recurring/new")}>
            <Plus /> 追加
          </Button>
        }
      />
      <p className="mb-3 px-1 text-[12px] leading-relaxed text-muted">
        家賃やネット代など、毎月決まって払うものを登録しておくと、支払日に自動で立て替えとして記録されます。光熱費のように金額が毎月変わるものは、支払日にホームで入力をお願いします。
      </p>
      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Repeat />}
            title="固定費を登録しましょう"
            description="家賃・光熱費・ネット代・サブスクなど"
            action={
              <Button onClick={() => navigate("/recurring/new")}>
                <Plus /> 固定費を追加
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <Card className="divide-y divide-line overflow-hidden">
            {list.map((r) => (
              <button key={r.id} onClick={() => navigate(`/recurring/${r.id}`)} className={cn("flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas/60", !r.active && "opacity-55")}>
                <CategoryBadge category={r.category} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-[14px] font-semibold text-ink">
                    {r.title}
                    {!r.active && <Badge>停止中</Badge>}
                  </p>
                  <p className="truncate text-[12px] text-muted">
                    {dayLabel(r.day_of_month)}・{person(r.paid_by).display_name}が立替・{r.users.length}人で{SPLIT_METHODS[r.split_method].label}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  {r.amount ? <Money value={r.amount} className="block text-[15px] font-bold text-ink" /> : <span className="block text-[13px] font-bold text-warn">毎月入力</span>}
                  {r.active && <span className="text-[11px] text-muted">次回 {formatDate(nextDue(r))}</span>}
                </div>
                <ChevronRight className="size-4 shrink-0 text-line" />
              </button>
            ))}
          </Card>
          {monthly > 0 && (
            <p className="mt-2 px-1 text-right text-[12px] text-muted">
              金額が決まっている固定費の合計 <Money value={monthly} className="font-bold text-ink" /> / 月
            </p>
          )}
        </>
      )}
    </div>
  );
}

export function RecurringFormPage({ id }: { id?: string }) {
  const { data, me, person, call, offline } = useHouse();
  const toast = useToast();
  const existing = id ? data.recurrings.find((r) => r.id === id) : undefined;
  if (id && !existing) {
    return (
      <>
        <PageHeader title="固定費" back="/recurring" />
        <Alert tone="warn">この固定費は見つかりませんでした。</Alert>
      </>
    );
  }
  return <RecurringForm key={existing?.id ?? "new"} existing={existing} data={data} me={me} person={person} call={call} offline={offline} toast={toast} />;
}

function RecurringForm({
  existing,
  data,
  me,
  person,
  call,
  offline,
  toast,
}: {
  existing?: Recurring;
  data: ReturnType<typeof useHouse>["data"];
  me: string;
  person: ReturnType<typeof useHouse>["person"];
  call: ReturnType<typeof useHouse>["call"];
  offline: boolean;
  toast: ReturnType<typeof useToast>;
}) {
  const memberIds = data.members.map((m) => m.user_id);
  const thisMonth = monthKey(todayJST());
  const [title, setTitle] = useState(existing?.title ?? "");
  const [category, setCategory] = useState<Category>(existing?.category ?? "rent");
  const [variable, setVariable] = useState(existing ? existing.amount === null : false);
  const [amountText, setAmountText] = useState(existing?.amount ? String(existing.amount) : "");
  const [day, setDay] = useState(existing?.day_of_month ?? 25);
  const [start, setStart] = useState(existing?.start_month ?? thisMonth);
  const [active, setActive] = useState(existing?.active ?? true);
  const split = useSplit(memberIds, {
    paidBy: existing && memberIds.includes(existing.paid_by) ? existing.paid_by : memberIds.includes(me) ? me : memberIds[0],
    method: existing?.split_method ?? "equal",
    users: existing ? existing.users.filter((u) => memberIds.includes(u)) : memberIds,
    inputs: existing?.inputs ?? null,
  });
  const amount = variable ? null : parseYen(amountText);
  const result = useSplitResult(variable ? 10000 : amount, split);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim()) return setError("名前を入れてください（例：家賃）");
    if (!variable && !amount) return setError("金額を入れてください。毎月変わるなら「金額は毎月入力」にします");
    if (variable && split.method === "exact") return setError("金額が毎月変わるときは「均等」か「比率」で割ります");
    if (!result?.ok) return setError(result ? SPLIT_ERRORS[result.error] : "入力を確かめてください");
    setBusy(true);
    try {
      await call("save_recurring", {
        p_id: existing?.id ?? null,
        p_house: data.house.id,
        p_title: title.trim(),
        p_category: category,
        p_amount: amount,
        p_paid_by: split.paidBy,
        p_method: split.method,
        p_users: split.users,
        p_inputs: split.inputs,
        p_day: day,
        p_start_month: start,
        p_active: active,
      });
      toast.success(existing ? "固定費を更新しました" : "固定費を登録しました");
      navigate("/recurring", { replace: true });
    } catch (err) {
      setError(toMessage(err));
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!existing) return;
    setBusy(true);
    try {
      await call("delete_recurring", { p_id: existing.id });
      toast.success("固定費を削除しました（記録済みの支出は残ります）");
      navigate("/recurring", { replace: true });
    } catch (err) {
      setError(toMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const months = [shiftMonth(thisMonth, -1), thisMonth, shiftMonth(thisMonth, 1), shiftMonth(thisMonth, 2)];
  if (!months.includes(start)) months.unshift(start);

  return (
    <form onSubmit={submit} className="space-y-4">
      <PageHeader
        title={existing ? "固定費を編集" : "固定費を追加"}
        back="/recurring"
        action={
          existing && (
            <Button variant="danger-ghost" size="sm" onClick={() => setConfirmDelete(true)}>
              <Trash2 /> 削除
            </Button>
          )
        }
      />
      {error && <Alert tone="danger">{error}</Alert>}

      <Card className="space-y-4 p-5">
        <Field label="名前" htmlFor="rtitle">
          <Input id="rtitle" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={40} placeholder="家賃、電気代、ネット代など" />
        </Field>
        <CategoryPicker value={category} onChange={setCategory} />
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-ink-soft">金額</p>
          <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-[#e9eeeb] p-1">
            {[
              { v: false, label: "毎月同じ" },
              { v: true, label: "金額は毎月入力" },
            ].map((o) => (
              <button
                key={o.label}
                type="button"
                onClick={() => {
                  setVariable(o.v);
                  if (o.v && split.method === "exact") split.setMethod("equal");
                }}
                aria-pressed={variable === o.v}
                className={cn("h-9 rounded-lg text-[13px] font-semibold", variable === o.v ? "bg-white text-ink shadow-sm" : "text-ink-soft")}
              >
                {o.label}
              </button>
            ))}
          </div>
          {variable ? (
            <p className="text-[12px] leading-relaxed text-muted">光熱費のように金額が変わるものは、支払日になるとホームに「入力待ち」として出ます。</p>
          ) : (
            <YenInput large value={amountText} onChange={setAmountText} invalid={!!amountText && !amount} ariaLabel="毎月の金額" />
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 [&>*]:min-w-0">
          <Field label="支払日" htmlFor="rday">
            <Select id="rday" value={day} onChange={(e) => setDay(Number(e.target.value))}>
              {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  毎月 {d}日
                </option>
              ))}
              <option value={31}>毎月 月末</option>
            </Select>
          </Field>
          <Field label="いつの分から" htmlFor="rstart">
            <Select id="rstart" value={start} onChange={(e) => setStart(e.target.value)}>
              {months.map((m) => (
                <option key={m} value={m}>
                  {Number(m.slice(0, 4))}年{Number(m.slice(5, 7))}月分から
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {existing && (
          <label className="flex items-center gap-2.5 text-[14px] text-ink">
            <input type="checkbox" checked={!active} onChange={(e) => setActive(!e.target.checked)} className="size-5 accent-[#1F7A55]" />
            <Pause className="size-4 text-muted" /> いったん止める（自動で記録しない）
          </label>
        )}
      </Card>

      <SplitEditor
        split={split}
        amount={variable ? 10000 : amount}
        result={result}
        memberIds={memberIds}
        me={me}
        person={person}
        expenses={data.expenses}
        category={category}
        allowExact={!variable}
        previewNote={variable ? "右の金額は、仮に1万円だったときの負担額です" : undefined}
      />

      <div className="flex items-center gap-2 rounded-xl bg-canvas px-3.5 py-3 text-[12px] text-ink-soft">
        <CalendarClock className="size-4 shrink-0 text-brand-600" />
        <span>
          {dayLabel(day)}に、{person(split.paidBy).display_name}の立て替えとして{variable ? "入力待ちになります" : "自動で記録します"}。
        </span>
      </div>

      <Button type="submit" size="lg" className="w-full" loading={busy} disabled={offline}>
        {existing ? "更新する" : "登録する"}
      </Button>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="この固定費を削除しますか？"
        description="これからは自動で記録されなくなります。これまでに記録された支出は残ります。"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>
              やめる
            </Button>
            <Button variant="danger" onClick={remove} loading={busy}>
              削除する
            </Button>
          </>
        }
      />
    </form>
  );
}

/** ホーム用：入力待ちの固定費 */
export function PendingInputCard({ items }: { items: { recurring: Recurring; month: string; due: string }[] }) {
  const { call, person, offline } = useHouse();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  if (!items.length) return null;
  return (
    <div className="space-y-2">
      {items.map(({ recurring: r, month, due }) => {
        const key = `${r.id}:${month}`;
        return (
          <div key={key} className="flex items-center gap-3 rounded-2xl border border-[#F3E2BD] bg-warn-soft px-4 py-3">
            <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => navigate(`/new?rec=${r.id}&m=${month}`)}>
              <CategoryBadge category={r.category} size={36} />
              <div className="min-w-0">
                <p className="truncate text-[14px] font-bold text-ink">
                  {r.title}（{Number(month.slice(5, 7))}月分）
                </p>
                <p className="truncate text-[12px] text-ink-soft">
                  {formatDate(due)}・{person(r.paid_by).display_name}が立替・金額を入力
                </p>
              </div>
            </button>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <Button size="sm" onClick={() => navigate(`/new?rec=${r.id}&m=${month}`)}>
                入力
              </Button>
              <button
                className="text-[11px] font-semibold text-muted"
                disabled={busy === key || offline}
                onClick={async () => {
                  setBusy(key);
                  try {
                    await call("skip_recurring", { p_id: r.id, p_month: month });
                    toast.success(`${r.title}（${Number(month.slice(5, 7))}月分）はなしにしました`);
                  } catch (err) {
                    toast.error(toMessage(err));
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                今月はなし
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

