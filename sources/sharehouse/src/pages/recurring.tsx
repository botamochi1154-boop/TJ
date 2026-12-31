import { useState, type FormEvent } from "react";
import { CalendarCheck, CalendarClock, ChevronRight, Pause, PenLine, Plus, Repeat, Trash2 } from "lucide-react";
import { CategoryBadge, Money, PageHeader, Points, StickyActions, YenInput } from "@/components/bits";
import { SplitEditor, splitError, useSplit, useSplitResult } from "@/components/split-editor";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { Alert, Badge, EmptyState } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { formatDate, formatMonth, formatMonthShort, todayJST } from "@/lib/dates";
import { toMessage } from "@/lib/errors";
import { formatMoney, moneyInputValue, parseMoney } from "@/lib/money";
import { monthKey, shiftMonth } from "@/lib/budget";
import { firstDueIfPast, guessCategory, nextDue } from "@/lib/recurring";
import { navigate } from "@/lib/router";
import { useHouse } from "@/lib/store";
import type { Category, Recurring } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CategoryPicker } from "@/pages/expense-form";

import { dot, t, wrapPhrases } from "@/lib/i18n";
import { tt } from "@/lib/phrase";
const dayLabel = (d: number) => (d >= 31 ? t("毎月 月末") : t("毎月 {0}日", { 0: d }));

export function RecurringListPage() {
  const { data, person } = useHouse();
  const list = data.recurrings;
  // 通貨を変えたあと金額を入れ直していない固定費（前の通貨のまま）
  const isStale = (r: Recurring) => r.currency !== data.house.currency && (r.amount !== null || r.split_method === "exact");
  const monthly = list.filter((r) => r.active && r.amount && !isStale(r)).reduce((s, r) => s + (r.amount ?? 0), 0);
  const staleCount = list.filter((r) => r.active && isStale(r)).length;
  return (
    <div>
      <PageHeader
        title={t("毎月の固定費")}
        back="/"
        action={
          <Button size="sm" onClick={() => navigate("/recurring/new")}>
            <Plus /> {t("追加")}
          </Button>
        }
      />
      <Points
        className="mb-4 px-1"
        items={[
          { icon: <CalendarCheck />, text: t("支払日に自動で記録されます") },
          { icon: <PenLine />, text: t("金額が変わるもの（光熱費など）は、その日に金額だけ入れます") },
        ]}
      />
      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Repeat />}
            title={t("固定費を登録しましょう")}
            description={t("家賃・光熱費・ネット代・サブスクなど")}
            action={
              <Button onClick={() => navigate("/recurring/new")}>
                <Plus /> {t("固定費を追加")}
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {staleCount > 0 && (
            <Alert tone="warn" className="mb-3" title={t("金額を入れ直してください")}>
              {t("通貨を変えたため、入れ直すまで自動で記録されません。")}
            </Alert>
          )}
          <Card className="divide-y divide-line overflow-hidden">
            {list.map((r) => (
              <button
                key={r.id}
                onClick={() => navigate(`/recurring/${r.id}`)}
                className={cn("flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas/60", !r.active && "opacity-55")}
              >
                <CategoryBadge category={r.category} />
                <div className="min-w-0 flex-1">
                  {/* 見切れないよう折り返す。割り方は開いた画面で見られるので、ここは支払日と払う人だけ */}
                  <p className="flex flex-wrap items-center gap-x-1.5 break-words text-[14px] font-semibold leading-snug text-ink">
                    {wrapPhrases(r.title)}
                    {!r.active && <Badge>{t("停止中")}</Badge>}
                  </p>
                  <p className="mt-0.5 break-words text-[12px] leading-[1.5] text-muted">
                    {dayLabel(r.day_of_month)}
                    {dot()}
                    {t("{name}が立替", { name: person(r.paid_by).display_name })}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  {r.amount ? (
                    <Money value={r.amount} currency={r.currency} className={cn("block text-[15px] font-bold", isStale(r) ? "text-muted line-through" : "text-ink")} />
                  ) : (
                    <span className="block text-[13px] font-bold text-ink-soft">{t("毎月入力")}</span>
                  )}
                  {isStale(r) ? (
                    <Badge tone="warn">{t("要再入力")}</Badge>
                  ) : (
                    r.active && <span className="text-[12px] text-muted">{t("次回 {date}", { date: formatDate(nextDue(r)) })}</span>
                  )}
                </div>
                <ChevronRight className="size-4 shrink-0 text-line" />
              </button>
            ))}
          </Card>
          {monthly > 0 && (
            <p className="mt-2 px-1 text-right text-[12px] text-muted">
              {tt("金額が決まっている固定費の合計")} <Money value={monthly} className="font-bold text-ink" /> / {t("月")}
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
        <PageHeader title={t("固定費")} back="/recurring" />
        <Alert tone="warn">{tt("この固定費は見つかりませんでした。")}</Alert>
      </>
    );
  }
  return (
    <RecurringForm key={existing?.id ?? "new"} existing={existing} data={data} me={me} person={person} call={call} offline={offline} toast={toast} />
  );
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
  // 自分でカテゴリを選ぶまでは、名前から推し量って合わせる（例：「電気代」→ 光熱費）
  const [categoryTouched, setCategoryTouched] = useState(!!existing);
  const [variable, setVariable] = useState(existing ? existing.amount === null : false);
  // 通貨を変えたあと前の通貨の金額のままなら、入れ直してもらうので空にしておく
  const stale = !!existing && existing.currency !== data.house.currency && (existing.amount !== null || existing.split_method === "exact");
  const [amountText, setAmountText] = useState(existing?.amount && !stale ? moneyInputValue(existing.amount) : "");
  const [day, setDay] = useState(existing?.day_of_month ?? 25);
  const [start, setStart] = useState(existing?.start_month ?? thisMonth);
  const [active, setActive] = useState(existing?.active ?? true);
  const split = useSplit(memberIds, {
    paidBy: existing && memberIds.includes(existing.paid_by) ? existing.paid_by : memberIds.includes(me) ? me : memberIds[0],
    method: existing?.split_method ?? "equal",
    users: existing ? existing.users.filter((u) => memberIds.includes(u)) : memberIds,
    inputs: stale && existing?.split_method === "exact" ? null : (existing?.inputs ?? null),
  });
  const amount = variable ? null : parseMoney(amountText);
  const result = useSplitResult(variable ? 10000 : amount, split);
  const pastDue = firstDueIfPast(start, day);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim()) return setError(t("名前を入れてください（例：家賃）"));
    if (!variable && !amount) return setError(t("金額を入れてください（毎月変わるなら「金額は毎月入力」）"));
    if (variable && split.method === "exact") return setError(t("金額が毎月変わるときは「均等」か「比率」で割ります"));
    if (!result?.ok) return setError(result ? splitError(result.error) : t("入力を確かめてください"));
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
      toast.success(existing ? t("固定費を更新しました") : t("固定費を登録しました"));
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
      toast.success(t("固定費を削除しました（記録済みの支出は残ります）"));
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
      {stale && (
        <Alert tone="warn" title={t("金額を入れ直してください")}>
          {t("前の金額：{amount}（換算はしません）", {
            amount: existing?.amount != null ? formatMoney(existing.amount, { currency: existing.currency, exact: true }) : "—",
          })}
        </Alert>
      )}
      <PageHeader
        title={existing ? t("固定費を編集") : t("固定費を追加")}
        back="/recurring"
        action={
          existing && (
            <Button variant="danger-ghost" size="sm" onClick={() => setConfirmDelete(true)}>
              <Trash2 /> {t("削除")}
            </Button>
          )
        }
      />
      {error && <Alert tone="danger">{error}</Alert>}
      <Card className="space-y-4 p-5">
        <Field label={t("名前")} htmlFor="rtitle">
          <Input
            id="rtitle"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              const g = guessCategory(e.target.value);
              if (!categoryTouched && g) setCategory(g);
            }}
            maxLength={40}
            placeholder={t("家賃、電気代、ネット代など")}
          />
        </Field>
        <CategoryPicker
          value={category}
          onChange={(c) => {
            setCategory(c);
            setCategoryTouched(true);
          }}
        />
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-ink-soft">{t("金額")}</p>
          <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-[#e9eeeb] p-1">
            {[
              { v: false, label: t("毎月同じ") },
              { v: true, label: t("金額は毎月入力") },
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
            <p className="text-[12px] leading-relaxed text-muted">
              {tt("支払日に、ホームで金額を聞きます")}
            </p>
          ) : (
            <YenInput large value={amountText} onChange={setAmountText} invalid={!!amountText && !amount} ariaLabel={t("毎月の金額")} />
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 [&>*]:min-w-0">
          <Field label={t("支払日")} htmlFor="rday">
            <Select id="rday" value={day} onChange={(e) => setDay(Number(e.target.value))}>
              {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {dayLabel(d)}
                </option>
              ))}
              <option value={31}>{t("毎月 月末")}</option>
            </Select>
          </Field>
          <Field label={t("いつの分から")} htmlFor="rstart">
            <Select id="rstart" value={start} onChange={(e) => setStart(e.target.value)}>
              {months.map((m) => (
                <option key={m} value={m}>
                  {t("{month}分から", { month: formatMonth(m) })}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {existing && (
          <label className="flex items-center gap-2.5 text-[14px] text-ink">
            <input type="checkbox" checked={!active} onChange={(e) => setActive(!e.target.checked)} className="size-5 accent-[#1F7A55]" />
            <Pause className="size-4 text-muted" /> {tt("いったん止める（自動で記録しない）")}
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
        previewNote={variable ? t("{amount}だったときの例です", { amount: formatMoney(10000) }) : undefined}
      />
      <div className="flex items-start gap-2 rounded-xl bg-canvas px-3.5 py-3 text-[12.5px] leading-[1.7] text-ink-soft">
        <CalendarClock className="mt-0.5 size-4 shrink-0 text-brand-600" />
        <span>
          {variable
            ? tt("{day}に、ホームで金額を聞きます（{name}の立て替え）", { day: dayLabel(day), name: person(split.paidBy).display_name })
            : tt("{day}に、{name}の立て替えとして自動で記録します", { day: dayLabel(day), name: person(split.paidBy).display_name })}
        </span>
      </div>
      {/* 開始月の支払日がもう過ぎていると、登録した瞬間にその月の分が記録される（手で記録済みなら二重になる） */}
      {!existing && active && pastDue && (
        <Alert tone="warn" title={variable ? t("{date}分はすぐ入力待ちになります", { date: formatDate(pastDue) }) : t("{date}分はすぐ記録されます", { date: formatDate(pastDue) })}>
          {t("もう記録済みなら「いつの分から」を翌月に")}
        </Alert>
      )}
      <StickyActions>
        <Button type="submit" size="lg" className="w-full" loading={busy} disabled={offline}>
          {existing ? t("更新する") : t("登録する")}
        </Button>
      </StickyActions>
      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={t("この固定費を削除しますか？")}
        description={t("これまでの記録は残ります")}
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

/**
 * ホームの「やること」用：金額が未入力の固定費。
 * 同じ固定費が何か月分たまっても1枚にまとめ、いちばん古い月から入れてもらう。
 * いつもの作業なので警告の黄色は使わない（黄色は本当の注意だけ）。
 * emphasize：やることの先頭のときだけ、塗りのボタンにする（強いボタンを1画面に並べない）
 */
export function PendingInputCard({ items, emphasize }: { items: { recurring: Recurring; month: string; due: string }[]; emphasize?: boolean }) {
  const { call, person, offline } = useHouse();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  if (!items.length) return null;
  const groups = new Map<string, { recurring: Recurring; months: { month: string; due: string }[] }>();
  for (const it of items) {
    const g = groups.get(it.recurring.id) ?? { recurring: it.recurring, months: [] };
    g.months.push({ month: it.month, due: it.due });
    groups.set(it.recurring.id, g);
  }
  return (
    <div className="space-y-2">
      {[...groups.values()].map(({ recurring: r, months }, gi) => {
        months.sort((a, b) => (a.month < b.month ? -1 : 1));
        const { month } = months[0];
        const key = `${r.id}:${month}`;
        const strong = emphasize && gi === 0;
        return (
          <div key={r.id} className="rounded-2xl border border-line bg-white px-4 py-3 shadow-card">
            <button className="flex w-full min-w-0 items-center gap-3 text-left" onClick={() => navigate(`/new?rec=${r.id}&m=${month}`)}>
              <CategoryBadge category={r.category} size={36} />
              <div className="min-w-0">
                <p className="break-words text-[14px] font-bold leading-snug text-ink">
                  {t("{title}の金額を入れる", { title: wrapPhrases(r.title) })}
                </p>
                <p className="mt-0.5 text-[12px] leading-snug text-ink-soft">
                  {months.length > 1
                    ? t("{months}の{n}か月分", { months: months.map((m) => formatMonthShort(m.month)).join("・"), n: months.length })
                    : t("{month}分", { month: formatMonthShort(month) })}
                  {dot()}
                  {t("{name}が立替", { name: person(r.paid_by).display_name })}
                </p>
              </div>
            </button>
            <div className="mt-2.5 flex flex-row-reverse flex-wrap items-center gap-x-1 gap-y-2">
              <Button size="sm" variant={strong ? "primary" : "secondary"} onClick={() => navigate(`/new?rec=${r.id}&m=${month}`)}>
                {months.length > 1 ? t("{month}分を入力", { month: formatMonthShort(month) }) : t("金額を入力")}
              </Button>
              {/* どの月をなしにするかを書く。元に戻せる */}
              <Button
                size="sm"
                variant="ghost"
                className="px-2.5 text-[12.5px] text-ink-soft"
                disabled={busy === key || offline}
                onClick={async () => {
                  setBusy(key);
                  try {
                    await call("skip_recurring", { p_id: r.id, p_month: month });
                    toast.success(t("{title}（{month}分）はなしにしました", { title: r.title, month: formatMonthShort(month) }), {
                      run: () => {
                        call("unskip_recurring", { p_id: r.id, p_month: month }).catch((err) => toast.error(toMessage(err)));
                      },
                    });
                  } catch (err) {
                    toast.error(toMessage(err));
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                {t("{month}分はなし", { month: formatMonthShort(month) })}
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
