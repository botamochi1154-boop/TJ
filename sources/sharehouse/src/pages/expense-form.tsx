import { useMemo, useState, type FormEvent } from "react";
import { Check, Lock, Trash2 } from "lucide-react";
import { CategoryBadge, Money, PageHeader, PersonAvatar, Segmented, YenInput } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { CATEGORIES, CATEGORY_KEYS, SPLIT_METHODS } from "@/lib/constants";
import { formatDateLong, todayJST } from "@/lib/dates";
import { toMessage } from "@/lib/errors";
import { formatYen, parseYen } from "@/lib/money";
import { navigate } from "@/lib/router";
import { computeShares, type SplitError } from "@/lib/split";
import { useHouse } from "@/lib/store";
import type { Category, Expense, SplitMethod } from "@/lib/types";
import { cn } from "@/lib/utils";

const SPLIT_ERRORS: Record<SplitError, string> = {
  INVALID_AMOUNT: "金額を入れてください",
  NO_PARTICIPANTS: "対象者を1人以上選んでください",
  DUPLICATE_PARTICIPANT: "対象者が重なっています",
  INVALID_SPLIT: "割り方の入力を確かめてください",
  SPLIT_SUM_MISMATCH: "金額指定の合計が支出額と合っていません",
};

export function ExpenseFormPage({ expenseId }: { expenseId?: string }) {
  const { data, me, person, call, offline } = useHouse();
  const toast = useToast();
  const existing = expenseId ? data.expenses.find((e) => e.id === expenseId) : undefined;
  const memberIds = data.members.map((m) => m.user_id);

  if (expenseId && !existing) {
    return (
      <>
        <PageHeader title="支出" back="/expenses" />
        <Alert tone="warn">この支出は見つかりませんでした。消されたか、13か月より前の精算済みの支出です。</Alert>
      </>
    );
  }
  if (existing?.closing_id) return <ClosedExpense e={existing} />;

  return <Form key={existing?.id ?? "new"} houseId={data.house.id} existing={existing} memberIds={memberIds} me={me} person={person} call={call} offline={offline} toast={toast} expenses={data.expenses} />;
}

function Form({
  houseId,
  existing,
  memberIds,
  me,
  person,
  call,
  offline,
  toast,
  expenses,
}: {
  houseId: string;
  existing?: Expense;
  memberIds: string[];
  me: string;
  person: ReturnType<typeof useHouse>["person"];
  call: ReturnType<typeof useHouse>["call"];
  offline: boolean;
  toast: ReturnType<typeof useToast>;
  expenses: Expense[];
}) {
  const inputOf = (uid: string) => existing?.expense_shares.find((s) => s.user_id === uid)?.input;
  const [amountText, setAmountText] = useState(existing ? String(existing.amount) : "");
  const [category, setCategory] = useState<Category>(existing?.category ?? "food");
  const [spentOn, setSpentOn] = useState(existing?.spent_on ?? todayJST());
  const [memo, setMemo] = useState(existing?.memo ?? "");
  const [paidBy, setPaidBy] = useState(existing?.paid_by ?? (memberIds.includes(me) ? me : memberIds[0]));
  const [method, setMethod] = useState<SplitMethod>(existing?.split_method ?? "equal");
  const [targets, setTargets] = useState<Set<string>>(
    () => new Set(existing ? existing.expense_shares.map((s) => s.user_id) : memberIds),
  );
  const [exact, setExact] = useState<Record<string, string>>(() =>
    existing?.split_method === "exact" ? Object.fromEntries(memberIds.map((u) => [u, String(inputOf(u) ?? "")])) : {},
  );
  const [ratio, setRatio] = useState<Record<string, string>>(() =>
    existing?.split_method === "ratio" ? Object.fromEntries(memberIds.map((u) => [u, String(inputOf(u) ?? "")])) : {},
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const amount = parseYen(amountText);
  const users = memberIds.filter((u) => targets.has(u));
  const inputs =
    method === "exact"
      ? users.map((u) => parseYen(exact[u] ?? ""))
      : method === "ratio"
        ? users.map((u) => {
            const s = (ratio[u] ?? "").trim();
            return /^\d{1,6}$/.test(s) ? Number(s) : null;
          })
        : null;
  const result = useMemo(
    () => (amount ? computeShares(amount, method, users, inputs, paidBy) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [amount, method, users.join(), JSON.stringify(inputs), paidBy],
  );
  const shareOf = (u: string) => (result?.ok ? result.shares.find((s) => s.userId === u)?.share : undefined);
  const exactSum = method === "exact" ? users.reduce((s, u) => s + (parseYen(exact[u] ?? "") ?? 0), 0) : 0;

  function chooseMethod(m: SplitMethod) {
    setMethod(m);
    if (m === "ratio" && users.every((u) => !ratio[u])) {
      // 前回の比率（同じカテゴリ）を引き継ぐ。家賃の部屋割りなどを毎回入れなくて済むように
      const last = expenses.find((e) => e.split_method === "ratio" && e.category === category);
      setRatio(Object.fromEntries(memberIds.map((u) => [u, String(last?.expense_shares.find((s) => s.user_id === u)?.input ?? 1)])));
    }
    if (m === "exact" && amount && users.every((u) => !exact[u])) {
      const r = computeShares(amount, "equal", users, null, paidBy);
      if (r.ok) setExact(Object.fromEntries(r.shares.map((s) => [s.userId, String(s.share)])));
    }
  }

  function toggleTarget(u: string) {
    setTargets((t) => {
      const n = new Set(t);
      if (n.has(u)) n.delete(u);
      else n.add(u);
      return n;
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!amount) return setError("金額を入れてください（1円〜1億円）");
    if (!result?.ok) return setError(result ? SPLIT_ERRORS[result.error] : "入力を確かめてください");
    setBusy(true);
    try {
      await call("save_expense", {
        p_expense_id: existing?.id ?? null,
        p_house: houseId,
        p_spent_on: spentOn,
        p_category: category,
        p_amount: amount,
        p_memo: memo.trim(),
        p_paid_by: paidBy,
        p_method: method,
        p_users: users,
        p_inputs: inputs,
        p_version: existing?.version ?? null,
      });
      toast.success(existing ? "支出を更新しました" : `${formatYen(amount)} を記録しました`);
      navigate(existing ? "/expenses" : "/", { replace: true });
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
      await call("delete_expense", { p_expense_id: existing.id });
      toast.success("支出を削除しました");
      navigate("/expenses", { replace: true });
    } catch (err) {
      setError(toMessage(err));
      setConfirmDelete(false);
    } finally {
      setBusy(false);
    }
  }

  const single = users.length === 1;
  return (
    <form onSubmit={submit} className="space-y-4">
      <PageHeader
        title={existing ? "支出を編集" : "支出を追加"}
        back="/"
        action={
          existing && (
            <Button variant="danger-ghost" size="sm" onClick={() => setConfirmDelete(true)}>
              <Trash2 /> 削除
            </Button>
          )
        }
      />
      {error && <Alert tone="danger">{error}</Alert>}
      {offline && <Alert tone="warn">オフラインのため保存できません。電波が戻ってから保存してください。</Alert>}

      <Card className="space-y-4 p-5">
        <Field label="金額" htmlFor="amount">
          <YenInput id="amount" large value={amountText} onChange={setAmountText} invalid={!!amountText && !amount} />
        </Field>

        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-ink-soft">カテゴリ</p>
          <div className="grid grid-cols-3 gap-2">
            {CATEGORY_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setCategory(k)}
                aria-pressed={category === k}
                className={cn(
                  "flex h-11 items-center gap-2 rounded-xl border px-2.5 text-[13px] font-semibold transition",
                  category === k ? "border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-500/15" : "border-line bg-white text-ink-soft",
                )}
              >
                <CategoryBadge category={k} size={24} />
                {CATEGORIES[k].label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0">
          <Field label="日付" htmlFor="date">
            <Input id="date" type="date" value={spentOn} onChange={(e) => setSpentOn(e.target.value)} required />
          </Field>
          <Field label="メモ" htmlFor="memo" optional>
            <Input id="memo" value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={200} placeholder="スーパーで食材など" />
          </Field>
        </div>
      </Card>

      <Card className="p-5">
        <p className="mb-2 text-[13px] font-semibold text-ink-soft">立て替えた人</p>
        <div className="grid grid-cols-3 gap-2">
          {memberIds.map((u) => {
            const p = person(u);
            const on = paidBy === u;
            return (
              <button
                key={u}
                type="button"
                onClick={() => setPaidBy(u)}
                aria-pressed={on}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 transition",
                  on ? "border-brand-500 bg-brand-50 ring-2 ring-brand-500/15" : "border-line bg-white",
                )}
              >
                <PersonAvatar p={p} size={36} />
                <span className={cn("max-w-full truncate text-[13px] font-semibold", on ? "text-brand-800" : "text-ink-soft")}>
                  {p.display_name}
                  {u === me && <span className="text-[11px] font-normal text-muted">（自分）</span>}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[13px] font-semibold text-ink-soft">割り勘の対象</p>
          <button type="button" className="text-[12px] font-semibold text-brand-700" onClick={() => setTargets(new Set(memberIds))}>
            全員にする
          </button>
        </div>
        <div className="space-y-2">
          {memberIds.map((u) => {
            const p = person(u);
            const on = targets.has(u);
            const share = on ? shareOf(u) : undefined;
            return (
              <div key={u} className={cn("flex items-center gap-3 rounded-xl border px-3 py-2.5", on ? "border-brand-200 bg-white" : "border-line bg-canvas/60")}>
                <button type="button" onClick={() => toggleTarget(u)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-pressed={on}>
                  <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-md border-2", on ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white")}>
                    {on && <Check className="size-4" strokeWidth={3} />}
                  </span>
                  <PersonAvatar p={p} size={28} />
                  <span className={cn("truncate text-[14px] font-semibold", on ? "text-ink" : "text-muted")}>{p.display_name}</span>
                </button>
                {on && method === "exact" && (
                  <div className="w-32">
                    <YenInput value={exact[u] ?? ""} onChange={(v) => setExact((x) => ({ ...x, [u]: v }))} ariaLabel={`${p.display_name}の金額`} />
                  </div>
                )}
                {on && method === "ratio" && (
                  <input
                    inputMode="numeric"
                    value={ratio[u] ?? ""}
                    onChange={(e) => setRatio((x) => ({ ...x, [u]: e.target.value.replace(/\D/g, "").slice(0, 6) }))}
                    aria-label={`${p.display_name}の比率`}
                    className="h-11 w-16 rounded-xl border border-line bg-white text-center text-[15px] font-semibold num focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
                  />
                )}
                {on && <Money value={share ?? 0} className={cn("w-20 text-right text-[14px] font-bold", share === undefined && "text-muted")} />}
              </div>
            );
          })}
        </div>
        {single && (
          <p className="mt-2 text-[12px] text-muted">
            対象が1人なので「{person(users[0]).display_name}の個人立替」として記録します（共同予算には数えません）。
          </p>
        )}

        <Segmented
          className="mt-4"
          value={method}
          onChange={chooseMethod}
          options={(Object.keys(SPLIT_METHODS) as SplitMethod[]).map((m) => ({ value: m, label: SPLIT_METHODS[m].label }))}
        />
        <p className="mt-2 text-[12px] text-muted">{SPLIT_METHODS[method].hint}</p>
        {method === "exact" && amount && (
          <p className={cn("mt-1 text-[12px] font-semibold num", exactSum === amount ? "text-plus" : "text-minus")}>
            合計 {formatYen(exactSum)} / {formatYen(amount)}
            {exactSum !== amount && `（あと ${formatYen(amount - exactSum)}）`}
          </p>
        )}
        {result && !result.ok && <p className="mt-1 text-[12px] font-semibold text-minus">{SPLIT_ERRORS[result.error]}</p>}
      </Card>

      <Button type="submit" size="lg" className="w-full" loading={busy} disabled={offline}>
        {existing ? "更新する" : "記録する"}
      </Button>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="この支出を削除しますか？"
        description="削除すると、未精算の残高からも外れます。元には戻せません。"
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

function ClosedExpense({ e }: { e: Expense }) {
  const { person, data } = useHouse();
  const closing = data.closings.find((c) => c.id === e.closing_id);
  return (
    <>
      <PageHeader title="支出" back="/expenses" />
      <Alert tone="info" className="mb-4" title="精算済み">
        第{closing?.seq ?? "?"}回の精算に含まれているため、変更できません。
      </Alert>
      <Card className="p-5">
        <div className="flex items-center gap-3">
          <CategoryBadge category={e.category} size={44} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-bold text-ink">{e.memo || CATEGORIES[e.category].label}</p>
            <p className="text-[12px] text-muted">{formatDateLong(e.spent_on)}・{person(e.paid_by).display_name}が立替</p>
          </div>
          <Money value={e.amount} className="text-[18px] font-extrabold" />
        </div>
        <div className="mt-4 divide-y divide-line border-t border-line">
          {e.expense_shares.map((s) => (
            <div key={s.user_id} className="flex items-center gap-3 py-2.5">
              <PersonAvatar p={person(s.user_id)} size={26} />
              <span className="flex-1 text-[14px] text-ink">{person(s.user_id).display_name}</span>
              <Money value={s.share} className="text-[14px] font-semibold" />
            </div>
          ))}
        </div>
        <p className="mt-3 flex items-center gap-1 text-[12px] text-muted">
          <Lock className="size-3.5" /> 割り方：{SPLIT_METHODS[e.split_method].label}
        </p>
      </Card>
    </>
  );
}
