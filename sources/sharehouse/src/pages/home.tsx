import type { ReactNode } from "react";
import { ArrowLeftRight, ChevronRight, KeyRound, Lock, PiggyBank, Plus, ReceiptText, Repeat } from "lucide-react";
import { Money, ProgressBar, SectionTitle } from "@/components/bits";
import { BalanceTable, ExpenseRow, PairLine, TransferRow } from "@/components/rows";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert, EmptyState } from "@/components/ui/misc";
import { CATEGORIES, CATEGORY_KEYS, scopeLabel } from "@/lib/constants";
import { openBalances, planTransfers } from "@/lib/balance";
import { effectiveBudget, monthKey, spentInMonth } from "@/lib/budget";
import { formatMonthShort, todayJST } from "@/lib/dates";
import { pendingInputs } from "@/lib/recurring";
import { formatMoney } from "@/lib/money";
import { navigate } from "@/lib/router";
import { useHouse } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ResetNotice } from "@/components/reset-notice";
import { PendingInputCard } from "@/pages/recurring";

import { t } from "@/lib/i18n";
import { tt } from "@/lib/phrase";
export function HomePage() {
  const { data, me } = useHouse();
  const open = data.expenses.filter((e) => !e.closing_id);
  const rows = openBalances(data.expenses, data.members);
  const plan = planTransfers(rows);
  const openTotal = open.filter((e) => e.kind !== "transfer").reduce((s, e) => s + e.amount, 0);
  const pending = data.transfers.filter((tr) => !tr.received_at);
  const today = todayJST();
  const month = monthKey(today);
  const waiting = pendingInputs(data.recurrings, data.expenses, data.skips, today);
  const oldest = open.reduce<string | null>((m, e) => (!m || e.spent_on < m ? e.spent_on : m), null);
  // 予算はその通貨の支出だけで数える。通貨を変えたあと入れ直していない予算（stale）は出さずに知らせる
  const totalFound = effectiveBudget(data.budgets, month, "total", data.house);
  const total = totalFound && !totalFound.stale ? totalFound : null;
  const used = spentInMonth(data.expenses, month, "total", total?.currency ?? data.house.currency);
  const catFound = CATEGORY_KEYS.map((k) => ({ k, b: effectiveBudget(data.budgets, month, k, data.house) }));
  const budgetStale = !!totalFound?.stale || catFound.some((x) => x.b?.stale);
  const catBudgets = catFound
    .filter((x): x is { k: (typeof x)["k"]; b: NonNullable<(typeof x)["b"]> } => !!x.b && !x.b.stale)
    .map((x) => ({ ...x, used: spentInMonth(data.expenses, month, x.k, x.b.currency) }));
  const staleRecurring = data.recurrings.filter(
    (r) => r.active && r.currency !== data.house.currency && (r.amount !== null || r.split_method === "exact"),
  );
  const ym = month.slice(0, 7);

  // 記録も精算もまだない＝はじめて
  const firstRun = data.expenses.length === 0 && data.closings.length === 0;
  const myNet = rows.find((r) => r.userId === me)?.net ?? 0;
  const activeRecurring = data.recurrings.filter((r) => r.active).length;

  return (
    <div>
      {data.members.length < 2 && (
        <Alert
          tone="info"
          className="mb-4"
          title={t("メンバーを招待しましょう")}
          action={
            <Button size="sm" variant="secondary" onClick={() => navigate("/settings")}>
              {t("招待")}
            </Button>
          }
        >
          {tt("招待コードやLINEで、いっしょに暮らす人に入ってもらいます。")}
        </Alert>
      )}
      <ResetNotice />
      {!data.recoveryAt && data.members.length < 2 && (
        <Alert
          tone="warn"
          className="mb-4"
          title={t("復旧コードを作っておきましょう")}
          action={
            <Button size="sm" variant="secondary" onClick={() => navigate("/settings?to=recovery")}>
              <KeyRound /> {t("作る")}
            </Button>
          }
        >
          {t("1人のときにパスワードを忘れると、ほかに戻す方法がありません。")}
        </Alert>
      )}
      {(budgetStale || staleRecurring.length > 0) && (
        <Alert
          tone="warn"
          className="mb-4"
          title={t("金額を入れ直してください")}
          action={
            <div className="flex flex-wrap gap-2">
              {staleRecurring.length > 0 && (
                <Button size="sm" variant="secondary" onClick={() => navigate("/recurring")}>
                  {t("固定費へ")}
                </Button>
              )}
              {budgetStale && (
                <Button size="sm" variant="secondary" onClick={() => navigate("/budget")}>
                  {t("予算へ")}
                </Button>
              )}
            </div>
          }
        >
          {staleRecurring.length > 0
            ? t("通貨を変えたので、固定費{n}件と予算は前の通貨のままです（換算はしていません）。入れ直すまで固定費は自動で記録されません。", {
                n: staleRecurring.length,
              })
            : t("通貨を変えたので、予算は前の通貨のままです（換算はしていません）。")}
        </Alert>
      )}
      {firstRun ? (
        // まだ記録が1件もない：次にやることをいちばん上に（残高や予算の ¥0 は出さない）。
        // 固定費を先に登録していれば、入力待ちと固定費への入口は出す（二重登録しないように）
        <>
          {waiting.length > 0 && (
            <>
              <SectionTitle>{t("入力待ちの固定費")}</SectionTitle>
              <div className="mb-4">
                <PendingInputCard items={waiting} />
              </div>
            </>
          )}
          <Card className="p-2">
            <EmptyState
              icon={<ReceiptText />}
              title={t("最初の立て替えを記録しましょう")}
              description={t("買い物や光熱費を立て替えたら、下の＋から記録します。家賃などは「固定費」に登録すると毎月自動で記録されます。")}
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button onClick={() => navigate("/new")}>
                    <Plus /> {t("立て替えを記録")}
                  </Button>
                  {activeRecurring > 0 ? (
                    <Button variant="secondary" onClick={() => navigate("/recurring")}>
                      <Repeat /> {t("固定費（{n}件）", { n: activeRecurring })}
                    </Button>
                  ) : (
                    <Button variant="secondary" onClick={() => navigate("/recurring/new")}>
                      <Repeat /> {t("固定費を登録")}
                    </Button>
                  )}
                </div>
              }
            />
          </Card>
        </>
      ) : (
        <>
          {/* 自分はいくら払う／もらうのか（全員の表を読まなくても分かるように） */}
          {data.members.length > 1 && (
            <button
              onClick={() => navigate("/settle")}
              className="mb-3 flex w-full items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3.5 text-left shadow-card"
            >
              <span className="flex-1">
                <span className="block text-[12px] font-semibold text-muted">{t("あなた")}</span>
                <span className={cn("block text-[15px] font-bold", myNet > 0 ? "text-plus" : myNet < 0 ? "text-minus" : "text-ink-soft")}>
                  {myNet > 0 ? t("受け取る予定") : myNet < 0 ? t("支払う予定") : t("精算なし")}
                </span>
              </span>
              {myNet !== 0 && <Money dual value={Math.abs(myNet)} className="text-right text-[20px] font-extrabold text-ink" />}
              <ChevronRight className="size-4 shrink-0 text-muted" />
            </button>
          )}
          <div className="mb-1 grid grid-cols-3 gap-2">
            <QuickAction icon={<Repeat />} label={t("固定費")} onClick={() => navigate("/recurring")} badge={activeRecurring || undefined} />
            <QuickAction icon={<ArrowLeftRight />} label={t("直接返した")} onClick={() => navigate("/new?mode=transfer")} />
            <QuickAction icon={<Lock />} label={t("精算・締め")} onClick={() => navigate("/settle")} />
          </div>
          {waiting.length > 0 && (
            <>
              <SectionTitle
                action={
                  <button
                    className="-my-2 -mr-1 rounded-lg px-1.5 py-2.5 text-[12.5px] font-semibold text-brand-700"
                    onClick={() => navigate("/recurring")}
                  >
                    {t("固定費へ")}
                  </button>
                }
              >
                {t("入力待ちの固定費")}
              </SectionTitle>
              <PendingInputCard items={waiting} />
            </>
          )}
          {pending.length > 0 && (
            <>
              <SectionTitle>{t("送金待ち")}</SectionTitle>
              <div className="space-y-2">
                {pending.map((tr) => (
                  <TransferRow key={tr.id} t={tr} />
                ))}
              </div>
            </>
          )}
          {oldest && oldest.slice(0, 7) < ym && (
            <button
              onClick={() => navigate("/settle")}
              className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-brand-100 bg-brand-50 px-4 py-3 text-left"
            >
              <Lock className="size-5 shrink-0 text-brand-700" />
              <span className="flex-1 text-[13px] text-brand-800">
                {tt("{month}からの立て替えが残っています。月が変わったので、締めて精算しませんか？", { month: formatMonthShort(oldest) })}
              </span>
              <ChevronRight className="size-4 shrink-0 text-brand-700" />
            </button>
          )}
          <SectionTitle
            action={
              <button className="-my-2 -mr-1 rounded-lg px-1.5 py-2.5 text-[12.5px] font-semibold text-brand-700" onClick={() => navigate("/settle")}>
                {t("精算へ")}
              </button>
            }
          >
            {t("未精算の残高")}
          </SectionTitle>
          <Card className="px-5 pb-4 pt-4">
            <button onClick={() => navigate("/expenses")} className="flex w-full items-baseline justify-between">
              <p className="text-[12px] text-muted">{t("{n}件の記録", { n: open.length })}</p>
              <p className="text-[12px] text-muted">
                {t("立て替え合計")} <Money value={openTotal} className="text-[14px] font-bold text-ink" />
              </p>
            </button>
            <BalanceTable rows={rows} />
            {plan.length > 0 && (
              <button onClick={() => navigate("/settle")} className="mt-1 block w-full rounded-xl bg-canvas px-3.5 py-3 text-left">
                <p className="mb-1.5 flex items-center text-[12px] font-semibold text-ink-soft">
                  {tt("いま締めると、送金はこの{n}回", { n: plan.length })}
                  <ChevronRight className="ml-auto size-4 text-muted" />
                </p>
                {plan.map((tr) => (
                  <div key={`${tr.from}-${tr.to}`} className="flex items-center gap-2 py-1 text-[13px]">
                    <PairLine from={tr.from} to={tr.to} amount={tr.amount} size={22} />
                  </div>
                ))}
              </button>
            )}
          </Card>
          <SectionTitle
            action={
              <button className="-my-2 -mr-1 rounded-lg px-1.5 py-2.5 text-[12.5px] font-semibold text-brand-700" onClick={() => navigate("/budget")}>
                {t("予算へ")}
              </button>
            }
          >
            {t("今月の予算")}
          </SectionTitle>
          <Card className="p-5">
            {total ? (
              <button onClick={() => navigate(`/expenses?month=${ym}`)} className="block w-full text-left">
                <div className="flex items-baseline justify-between">
                  <p className="text-[13px] font-semibold text-ink-soft">{scopeLabel("total")}</p>
                  <p className="text-[13px] text-muted num">
                    <Money value={used} currency={total.currency} className="text-[18px] font-extrabold text-ink" />
                    <span className="whitespace-nowrap"> / {formatMoney(total.amount, { currency: total.currency })}</span>
                  </p>
                </div>
                <ProgressBar value={used} max={total.amount} className="mt-2" />
                <p className="mt-1.5 text-right text-[12px] text-muted num">
                  {used <= total.amount
                    ? t("残り {amount}", { amount: formatMoney(total.amount - used, { currency: total.currency }) })
                    : t("{amount} オーバー", { amount: formatMoney(used - total.amount, { currency: total.currency }) })}
                </p>
              </button>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <button onClick={() => navigate(`/expenses?month=${ym}`)} className="text-left text-[13px] text-muted">
                  {t("今月の共同費")} <Money value={used} className="font-bold text-ink" />
                  {t("（予算は未設定）")}
                </button>
                <Button size="sm" variant="secondary" onClick={() => navigate("/budget")}>
                  <PiggyBank /> {t("予算を設定")}
                </Button>
              </div>
            )}
            {catBudgets.length > 0 && (
              <div className="mt-4 space-y-3 border-t border-line pt-4">
                {catBudgets.map(({ k, b, used: u }) => (
                  <button key={k} onClick={() => navigate(`/expenses?cat=${k}&month=${ym}`)} className="block w-full text-left">
                    <div className="flex justify-between text-[12px]">
                      <span className="font-semibold text-ink-soft">{CATEGORIES[k].label}</span>
                      <span className="text-muted num">
                        {formatMoney(u, { currency: b.currency })} / {formatMoney(b.amount, { currency: b.currency })}
                      </span>
                    </div>
                    <ProgressBar value={u} max={b.amount} color={CATEGORIES[k].color} className="mt-1 h-2" />
                  </button>
                ))}
              </div>
            )}
          </Card>
          <SectionTitle
            action={
              <button
                className="-my-2 -mr-1 rounded-lg px-1.5 py-2.5 text-[12.5px] font-semibold text-brand-700"
                onClick={() => navigate("/expenses?f=all")}
              >
                {t("すべて")}
              </button>
            }
          >
            {t("最近の記録")}
          </SectionTitle>
          <Card className="overflow-hidden">
            {data.expenses.length ? (
              <div className="divide-y divide-line">
                {data.expenses.slice(0, 5).map((e) => (
                  <ExpenseRow key={e.id} e={e} showDate />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<ReceiptText />}
                title={t("最初の立て替えを記録しましょう")}
                description={t("買い物や光熱費を立て替えたら、下の＋から記録します。家賃などは「固定費」に登録すると毎月自動で記録されます。")}
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button onClick={() => navigate("/new")}>
                      <Plus /> {t("立て替えを記録")}
                    </Button>
                    <Button variant="secondary" onClick={() => navigate("/recurring/new")}>
                      <Repeat /> {t("固定費を登録")}
                    </Button>
                  </div>
                }
              />
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function QuickAction({ icon, label, onClick, badge }: { icon: ReactNode; label: string; onClick: () => void; badge?: number }) {
  return (
    <button
      onClick={onClick}
      className="relative flex flex-col items-center gap-1 rounded-2xl border border-line bg-white px-2 py-3 text-[12px] font-semibold text-ink-soft shadow-card [&_svg]:size-5 [&_svg]:text-brand-600"
    >
      {icon}
      {label}
      {badge ? (
        <span className="absolute right-2 top-2 rounded-full bg-brand-50 px-1.5 text-[11px] font-bold leading-4 text-brand-700 num">{badge}</span>
      ) : null}
    </button>
  );
}
