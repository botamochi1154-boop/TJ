import { useState, type FormEvent } from "react";
import { ArrowRight, Lock, Repeat, Trash2 } from "lucide-react";
import { CategoryBadge, Money, PageHeader, PersonAvatar, Segmented, StickyActions, YenInput, amountLabel } from "@/components/bits";
import { SplitEditor, splitError, useSplit, useSplitResult } from "@/components/split-editor";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { Alert, Badge } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { CATEGORIES, CATEGORY_KEYS, SPLIT_METHODS } from "@/lib/constants";
import { formatDateLong, todayJST } from "@/lib/dates";
import { toMessage } from "@/lib/errors";
import { formatMoney, moneyInputValue, parseMoney } from "@/lib/money";
import { dueDate } from "@/lib/recurring";
import { navigate } from "@/lib/router";
import { useHouse } from "@/lib/store";
import type { Category, Expense } from "@/lib/types";
import { cn, expenseTitle } from "@/lib/utils";

import { afterRepayment, openBalances, suggestRepayment } from "@/lib/balance";
import { dot, t } from "@/lib/i18n";
import { tt } from "@/lib/phrase";
type Mode = "expense" | "transfer";

export function ExpenseFormPage({ expenseId, query }: { expenseId?: string; query?: URLSearchParams }) {
  const { data } = useHouse();
  const existing = expenseId ? data.expenses.find((e) => e.id === expenseId) : undefined;
  const [mode, setMode] = useState<Mode>(query?.get("mode") === "transfer" ? "transfer" : "expense");

  if (expenseId && !existing) {
    return (
      <>
        <PageHeader title={t("支出")} back="/expenses" />
        <Alert tone="warn">{tt("見つかりません。削除されたか、1年以上前の精算済みの記録です。")}</Alert>
      </>
    );
  }
  if (existing?.kind === "transfer") return <TransferView e={existing} />;
  if (existing?.closing_id) return <ClosedExpense e={existing} />;
  if (existing) return <ExpenseForm key={existing.id} existing={existing} />;

  return (
    <div className="space-y-4">
      <PageHeader title={mode === "expense" ? t("立て替えを記録") : t("直接返したお金を記録")} back="/" />
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { value: "expense", label: t("立て替え") },
          { value: "transfer", label: t("直接返した") },
        ]}
      />
      {mode === "expense" ? (
        <ExpenseForm
          key={`new-${query?.get("rec") ?? ""}-${query?.get("m") ?? ""}`}
          recurringId={query?.get("rec") ?? undefined}
          recurringMonth={query?.get("m") ?? undefined}
        />
      ) : (
        <TransferForm
          presetFrom={query?.get("from") ?? undefined}
          presetTo={query?.get("to") ?? undefined}
          presetAmount={query?.get("amount") ?? undefined}
        />
      )}
    </div>
  );
}

function ExpenseForm({ existing, recurringId, recurringMonth }: { existing?: Expense; recurringId?: string; recurringMonth?: string }) {
  const { data, me, person, call, offline } = useHouse();
  const toast = useToast();
  const memberIds = data.members.map((m) => m.user_id);
  const rec = recurringId ? data.recurrings.find((r) => r.id === recurringId) : undefined;
  const recMonth = rec && recurringMonth && /^\d{4}-\d{2}-01$/.test(recurringMonth) ? recurringMonth : undefined;

  const [amountText, setAmountText] = useState(existing ? moneyInputValue(existing.amount) : rec?.amount ? moneyInputValue(rec.amount) : "");
  const [category, setCategory] = useState<Category>(existing?.category ?? rec?.category ?? "food");
  const [spentOn, setSpentOn] = useState(existing?.spent_on ?? (rec && recMonth ? dueDate(recMonth, rec.day_of_month) : todayJST()));
  const [memo, setMemo] = useState(existing?.memo ?? (rec && recMonth ? rec.title : ""));
  const split = useSplit(memberIds, {
    paidBy: existing?.paid_by ?? (rec && memberIds.includes(rec.paid_by) ? rec.paid_by : memberIds.includes(me) ? me : memberIds[0]),
    method: existing?.split_method ?? rec?.split_method ?? "equal",
    users: existing ? existing.expense_shares.map((s) => s.user_id) : rec ? rec.users.filter((u) => memberIds.includes(u)) : memberIds,
    inputs: existing ? existing.expense_shares.map((s) => s.input) : (rec?.inputs ?? null),
  });
  const amount = parseMoney(amountText);
  const result = useSplitResult(amount, split);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!amount) return setError(t("金額を入れてください"));
    if (!result?.ok) return setError(result ? splitError(result.error) : t("入力を確かめてください"));
    setBusy(true);
    try {
      await call("save_expense", {
        p_expense_id: existing?.id ?? null,
        p_house: data.house.id,
        p_spent_on: spentOn,
        p_category: category,
        p_amount: amount,
        p_memo: memo.trim(),
        p_paid_by: split.paidBy,
        p_method: split.method,
        p_users: split.users,
        p_inputs: split.inputs,
        p_version: existing?.version ?? null,
        p_recurring_id: !existing && rec && recMonth ? rec.id : null,
        p_recurring_month: !existing && rec && recMonth ? recMonth : null,
      });
      toast.success(existing ? t("支出を更新しました") : t("{0} を記録しました", { 0: formatMoney(amount) }));
      navigate(existing ? `/expenses` : "/", { replace: true });
    } catch (err) {
      setError(/duplicate key/i.test(String((err as Error)?.message)) ? t("この月の分はすでに記録されています。") : toMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!existing) return;
    setBusy(true);
    try {
      await call("delete_expense", { p_expense_id: existing.id });
      toast.success(existing.recurring_id ? t("削除しました（この月の固定費は「なし」になります）") : t("支出を削除しました"));
      navigate("/expenses", { replace: true });
    } catch (err) {
      setError(toMessage(err));
      setConfirmDelete(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {existing && (
        <PageHeader
          title={t("支出を編集")}
          back="/expenses"
          action={
            <Button variant="danger-ghost" size="sm" onClick={() => setConfirmDelete(true)}>
              <Trash2 /> {t("削除")}
            </Button>
          }
        />
      )}
      {error && <Alert tone="danger">{error}</Alert>}
      {offline && <Alert tone="warn">{tt("オフラインです。つながってから保存してください。")}</Alert>}
      {/* 1人のうちに記録すると、あとから入った人には割り振られない（初めての人が「先に入れておこう」として困らないように） */}
      {!existing && data.members.length < 2 && (
        <Alert
          tone="info"
          title={t("先にメンバーを招待しませんか？")}
          action={
            <Button type="button" size="sm" variant="secondary" onClick={() => navigate("/settings?to=invite")}>
              {t("招待する")}
            </Button>
          }
        >
          {t("今はあなた1人なので、あとから入る人には割り振られません。")}
        </Alert>
      )}
      {(rec || existing?.recurring_id) && (
        <button
          type="button"
          onClick={() => navigate(`/recurring/${rec?.id ?? existing?.recurring_id}`)}
          className="flex w-full items-center gap-2 rounded-xl bg-brand-50 px-3.5 py-2.5 text-left text-[13px] font-semibold text-brand-800"
        >
          <Repeat className="size-4 shrink-0" />{" "}
          <span className="min-w-0">
            {tt("毎月の固定費「{title}」の記録です", {
              title: (rec ?? data.recurrings.find((r) => r.id === existing?.recurring_id))?.title ?? t("固定費"),
            })}
          </span>
          <ArrowRight className="ml-auto size-4" />
        </button>
      )}
      <Card className="space-y-4 p-5">
        <Field label={amountLabel()} htmlFor="amount">
          <YenInput id="amount" large value={amountText} onChange={setAmountText} invalid={!!amountText && !amount} />
        </Field>
        <CategoryPicker value={category} onChange={setCategory} />
        <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0">
          <Field label={t("日付")} htmlFor="date">
            <Input id="date" type="date" value={spentOn} onChange={(e) => setSpentOn(e.target.value)} required />
          </Field>
          <Field label={t("メモ")} htmlFor="memo" optional>
            <Input id="memo" value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={200} placeholder={t("スーパーで食材など")} />
          </Field>
        </div>
      </Card>
      <SplitEditor
        split={split}
        amount={amount}
        result={result}
        memberIds={memberIds}
        me={me}
        person={person}
        expenses={data.expenses}
        category={category}
      />
      <StickyActions>
        <Button type="submit" size="lg" className="w-full" loading={busy} disabled={offline}>
          {existing ? t("更新する") : t("記録する")}
        </Button>
      </StickyActions>
      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={t("この支出を削除しますか？")}
        description={
          existing?.recurring_id
            ? t("この月の固定費は「なし」になります。元に戻せません。")
            : t("貸し借りからも外れます。元に戻せません。")
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>
              {t("やめる")}
            </Button>
            <Button variant="danger" onClick={remove} loading={busy}>
              {t("削除する")}
            </Button>
          </>
        }
      />
    </form>
  );
}

export function CategoryPicker({ value, onChange }: { value: Category; onChange: (c: Category) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-semibold text-ink-soft">{t("カテゴリ")}</p>
      <div className="grid grid-cols-3 gap-2">
        {CATEGORY_KEYS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => onChange(k)}
            aria-pressed={value === k}
            className={cn(
              "flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-[12px] font-semibold transition",
              value === k ? "border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-500/15" : "border-line bg-white text-ink-soft",
            )}
          >
            <CategoryBadge category={k} size={26} />
            <span className="whitespace-nowrap">{CATEGORIES[k].label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** 返金：from が to に直接払った（現金・送金アプリなど） */
function TransferForm({ presetFrom, presetTo, presetAmount }: { presetFrom?: string; presetTo?: string; presetAmount?: string }) {
  const { data, me, person, call, offline } = useHouse();
  const toast = useToast();
  const memberIds = data.members.map((m) => m.user_id);
  const rows = openBalances(data.expenses, data.members);
  // 精算画面の行から来たらその内容、そうでなければ未精算の残高から「自分が関わる送金」を初めから入れておく
  // （初めての人が向きを確かめずに保存しても、貸し借りが逆に増えないように）
  const [suggest] = useState(() => suggestRepayment(rows, me, memberIds));
  const hasPreset = !!presetFrom && !!presetTo && memberIds.includes(presetFrom) && memberIds.includes(presetTo);
  const [from, setFrom] = useState(hasPreset ? presetFrom! : suggest.from);
  const [to, setTo] = useState(hasPreset ? presetTo! : suggest.to);
  const [prefilled] = useState(() =>
    presetAmount && /^\d+$/.test(presetAmount)
      ? moneyInputValue(Number(presetAmount))
      : !hasPreset && suggest.amount
        ? moneyInputValue(suggest.amount)
        : "",
  );
  const [amountText, setAmountText] = useState(prefilled);
  const [date, setDate] = useState(todayJST());
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amount = parseMoney(amountText);
  const preview = amount && to && from !== to ? afterRepayment(rows, from, to, amount) : null;
  const netLabel = (v: number) =>
    v > 0 ? t("受け取る {amount}", { amount: formatMoney(v) }) : v < 0 ? t("支払う {amount}", { amount: formatMoney(-v) }) : t("精算なし");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!amount) return setError(t("金額を入れてください"));
    if (!to || from === to) return setError(t("払った人と受け取った人を別にしてください"));
    setBusy(true);
    try {
      await call("record_transfer", { p_house: data.house.id, p_from: from, p_to: to, p_amount: amount, p_date: date, p_memo: memo.trim() });
      toast.success(t("{0} → {1} {2} を記録しました", { 0: person(from).display_name, 1: person(to).display_name, 2: formatMoney(amount) }));
      navigate("/", { replace: true });
    } catch (err) {
      setError(toMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const Picker = ({ value, onChange, label, exclude }: { value: string; onChange: (u: string) => void; label: string; exclude?: string }) => (
    <div>
      <p className="mb-2 text-[13px] font-semibold text-ink-soft">{label}</p>
      <div className="grid grid-cols-4 gap-2">
        {memberIds.map((u) => {
          const on = value === u;
          const disabled = u === exclude;
          return (
            <button
              key={u}
              type="button"
              disabled={disabled}
              onClick={() => onChange(u)}
              aria-pressed={on}
              className={cn(
                "flex flex-col items-center gap-1 rounded-2xl border px-1 py-2.5 transition disabled:opacity-30",
                on ? "border-brand-500 bg-brand-50 ring-2 ring-brand-500/15" : "border-line bg-white",
              )}
            >
              <PersonAvatar p={person(u)} size={30} />
              <span className={cn("max-w-full line-clamp-2 break-all text-center text-[12px] font-semibold leading-tight", on ? "text-brand-800" : "text-ink-soft")}>
                {u === me ? t("自分") : person(u).display_name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}
      {offline && <Alert tone="warn">{tt("オフラインのため保存できません。")}</Alert>}
      <Card className="space-y-5 p-5">
        <Picker
          label={t("払った人")}
          value={from}
          onChange={(u) => {
            setFrom(u);
            if (u === to) setTo(memberIds.find((x) => x !== u) ?? "");
          }}
        />
        <Picker label={t("受け取った人")} value={to} onChange={setTo} exclude={from} />
        <Field label={amountLabel()} htmlFor="tamount">
          <YenInput id="tamount" large value={amountText} onChange={setAmountText} invalid={!!amountText && !amount} />
          {/* 全額を最初から入れているので、一部だけ返した人が直し忘れないように */}
          {prefilled && amountText === prefilled && (
            <p className="mt-1.5 text-[12px] leading-[1.6] text-muted">{t("全額を入れてあります。一部だけなら直してください。")}</p>
          )}
        </Field>
        {/* 記録したあとの2人の残高（向きの間違い・返しすぎに気づけるように） */}
        {preview && (
          <div
            className={cn(
              "rounded-xl px-3.5 py-3 text-[13px] leading-[1.7]",
              preview.overpaid ? "bg-warn-soft text-warn" : "bg-canvas text-ink-soft",
            )}
          >
            <p className="mb-1 font-semibold text-ink">{t("記録すると")}</p>
            {[
              [from, preview.fromBefore, preview.fromAfter],
              [to, preview.toBefore, preview.toAfter],
            ].map(([u, b, a]) => (
              <div key={u as string} className="mt-1.5 num">
                <b className="block break-words text-ink">{u === me ? t("自分") : person(u as string).display_name}</b>
                <p className="flex flex-wrap items-baseline gap-x-1.5">
                  <span className="whitespace-nowrap">{netLabel(b as number)}</span>
                  <span aria-hidden>→</span>
                  <span className="whitespace-nowrap font-semibold text-ink">{netLabel(a as number)}</span>
                </p>
              </div>
            ))}
            {preview.overpaid && <p className="mt-1 font-semibold">{t("返しすぎです。向きと金額を確かめてください。")}</p>}
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0">
          <Field label={t("日付")} htmlFor="tdate">
            <Input id="tdate" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label={t("メモ")} htmlFor="tmemo" optional>
            <Input id="tmemo" value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={200} placeholder={t("先月の家賃の立替分など")} />
          </Field>
        </div>
      </Card>
      <p className="px-1 text-[12px] leading-relaxed text-muted">
        {tt("精算を待たずに、現金や送金アプリで返したときに記録します。")}
      </p>
      <StickyActions>
        <Button type="submit" size="lg" className="w-full" loading={busy} disabled={offline}>
          {t("返したお金を記録する")}
        </Button>
      </StickyActions>
    </form>
  );
}

function TransferView({ e }: { e: Expense }) {
  const { data, person, call, offline } = useHouse();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const to = e.expense_shares[0]?.user_id ?? "";
  const closing = e.closing_id ? data.closings.find((c) => c.id === e.closing_id) : undefined;
  async function remove() {
    setBusy(true);
    try {
      await call("delete_expense", { p_expense_id: e.id });
      toast.success(t("「直接返した」記録を削除しました"));
      navigate("/expenses", { replace: true });
    } catch (err) {
      toast.error(toMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeader
        title={t("直接返したお金")}
        back="/expenses"
        action={
          !e.closing_id && (
            <Button variant="danger-ghost" size="sm" onClick={() => setConfirm(true)} disabled={offline}>
              <Trash2 /> {t("削除")}
            </Button>
          )
        }
      />
      {closing && <ClosingNote seq={closing.seq} id={closing.id} />}
      <Card className="p-5">
        <div className="flex items-center justify-center gap-3 py-2">
          <PersonLink id={e.paid_by} size={44} />
          <ArrowRight className="size-5 text-muted" />
          <PersonLink id={to} size={44} />
        </div>
        <p className="mt-2 text-center text-[14px] font-semibold text-ink">
          {tt("{from} が {to} に払いました", { from: person(e.paid_by).display_name, to: person(to).display_name })}
        </p>
        <Money dual value={e.amount} currency={e.currency} className="mt-1 block text-center text-[28px] font-extrabold text-ink" />
        <p className="mt-1 text-center text-[12px] text-muted">
          {formatDateLong(e.spent_on)}
          {e.memo && `${dot()}${e.memo}`}
        </p>
      </Card>
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t("この「直接返した」記録を削除しますか？")}
        description={t("貸し借りが、返す前の状態に戻ります。")}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              {t("やめる")}
            </Button>
            <Button variant="danger" onClick={remove} loading={busy}>
              {t("削除する")}
            </Button>
          </>
        }
      />
    </>
  );
}

/** アバター（＋名前）をタップすると、その人の支出一覧へ */
function PersonLink({ id, size = 26, withName }: { id: string; size?: number; withName?: boolean }) {
  const { person } = useHouse();
  return (
    <button
      type="button"
      onClick={() => navigate(`/expenses?who=${id}`)}
      className="flex min-w-0 items-center gap-3 text-left"
      aria-label={t("{0}の支出", { 0: person(id).display_name })}
    >
      <PersonAvatar p={person(id)} size={size} />
      {withName && <span className="min-w-0 break-words text-[14px] text-ink">{person(id).display_name}</span>}
    </button>
  );
}

function ClosingNote({ seq, id }: { seq: number; id: string }) {
  return (
    <button
      onClick={() => navigate(`/closing/${id}`)}
      className="mb-4 flex w-full items-center gap-2 rounded-xl border border-[#D6E3F3] bg-[#EEF4FB] px-4 py-3 text-left text-[13px] text-[#244E7E]"
    >
      <Lock className="size-4 shrink-0" />
      <span className="flex-1">{tt("第{n}回で精算済みのため、変更できません。", { n: seq })}</span>
      <span className="shrink-0 font-semibold">{t("第{n}回を見る", { n: seq })}</span>
      <ArrowRight className="size-4 shrink-0" />
    </button>
  );
}

function ClosedExpense({ e }: { e: Expense }) {
  const { person, data } = useHouse();
  const closing = data.closings.find((c) => c.id === e.closing_id);
  return (
    <>
      <PageHeader title={t("支出")} back="/expenses" />
      {closing && <ClosingNote seq={closing.seq} id={closing.id} />}
      <Card className="p-5">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(`/expenses?cat=${e.category}`)} aria-label={t("{0}の支出", { 0: CATEGORIES[e.category].label })}>
            <CategoryBadge category={e.category} size={44} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="break-words text-[15px] font-bold leading-snug text-ink">{expenseTitle(e)}</p>
            <p className="text-[12px] text-muted">
              {formatDateLong(e.spent_on)}
              {dot()}
              {t("{name}が立替", { name: person(e.paid_by).display_name })}
            </p>
          </div>
          <Money dual value={e.amount} currency={e.currency} className="text-right text-[18px] font-extrabold" />
        </div>
        {e.recurring_id && (
          <Badge className="mt-3" tone="brand">
            <Repeat className="size-3" /> {t("毎月の固定費")}
          </Badge>
        )}
        <div className="mt-4 divide-y divide-line border-t border-line">
          {e.expense_shares.map((s) => (
            <div key={s.user_id} className="flex items-center gap-3 py-2.5">
              <div className="flex-1">
                <PersonLink id={s.user_id} withName />
              </div>
              <Money value={s.share} currency={e.currency} className="text-[14px] font-semibold" />
            </div>
          ))}
        </div>
        <p className="mt-3 flex items-center gap-1 text-[12px] text-muted">
          <Lock className="size-3.5" /> {t("割り方：{method}", { method: SPLIT_METHODS[e.split_method].label })}
        </p>
      </Card>
    </>
  );
}
