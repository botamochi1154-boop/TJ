import { useState, type ReactNode } from "react";
import { ArrowLeftRight, ChevronRight, HandCoins, KeyRound, PiggyBank, Plus, Repeat, Scale, Send, UserPlus } from "lucide-react";
import { Money, PersonAvatar, ProgressBar, SectionTitle } from "@/components/bits";
import { ExpenseRow } from "@/components/rows";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { CATEGORIES, CATEGORY_KEYS, scopeLabel } from "@/lib/constants";
import { openBalances, planTransfers } from "@/lib/balance";
import { effectiveBudget, monthKey, spentInMonth } from "@/lib/budget";
import { formatMonthShort, todayJST } from "@/lib/dates";
import { toMessage } from "@/lib/errors";
import { pendingInputs } from "@/lib/recurring";
import { formatMoney } from "@/lib/money";
import { navigate } from "@/lib/router";
import { useHouse } from "@/lib/store";
import type { Transfer } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ResetNotice } from "@/components/reset-notice";
import { PendingInputCard } from "@/pages/recurring";

import { t } from "@/lib/i18n";

/*
 * ホームの考え方（分かりにくさの見直し）
 *   1. 自分の残高 … 銀行アプリのように、受け取る（払う）予定の金額を1つ大きく。全員の残高は精算画面へ
 *   2. やること … いま自分が押すべきもの（払う・受け取る・固定費の金額）だけを、動詞のボタンつきで
 *   3. 下のメニューにない入口（返済・固定費）だけを小さく
 *   4. 予算・最近の記録
 * 同じ画面への入口を何度も並べない（どれも同じ強さに見えて、どこから始めればよいか分からなくなるため）
 */
export function HomePage() {
  const { data, me } = useHouse();
  const open = data.expenses.filter((e) => !e.closing_id);
  const rows = openBalances(data.expenses, data.members);
  const plan = planTransfers(rows);
  const today = todayJST();
  const month = monthKey(today);
  const ym = month.slice(0, 7);
  const waiting = pendingInputs(data.recurrings, data.expenses, data.skips, today);
  const oldest = open.reduce<string | null>((m, e) => (!m || e.spent_on < m ? e.spent_on : m), null);
  const solo = data.members.length < 2;
  const starting = solo || data.expenses.length === 0;

  // 自分が押すもの：払う（まだ）・受け取る（届いていない）
  const toPay = data.transfers.filter((tr) => tr.from_user === me && !tr.sent_at && !tr.received_at);
  const toReceive = data.transfers.filter((tr) => tr.to_user === me && !tr.received_at);
  const settleSuggest = !solo && !!oldest && oldest.slice(0, 7) < ym && open.some((e) => e.kind !== "transfer");
  const needRecovery = solo && !data.recoveryAt;
  // やることを優先順に並べる。塗りのボタンは先頭の1件だけ（強いボタンが並ぶと、どれからか迷うため）
  const todos: ReactNode[] = [];
  for (const tr of toPay) todos.push(<TransferTodo key={tr.id} tr={tr} role="pay" emphasize={todos.length === 0} />);
  for (const tr of toReceive) todos.push(<TransferTodo key={tr.id} tr={tr} role="receive" emphasize={todos.length === 0} />);
  if (waiting.length) todos.push(<PendingInputCard key="waiting" items={waiting} emphasize={todos.length === 0} />);
  if (settleSuggest)
    todos.push(
      <TodoCard
        key="settle"
        icon={<Scale />}
        title={t("{month}から未精算", { month: formatMonthShort(oldest!) })}
        action={
          <Button size="sm" variant={todos.length === 0 ? "primary" : "secondary"} onClick={() => navigate("/settle")}>
            {t("精算する")}
          </Button>
        }
      />,
    );
  const todoCount = toPay.length + toReceive.length + new Set(waiting.map((w) => w.recurring.id)).size + (settleSuggest ? 1 : 0);

  const staleRecurring = data.recurrings.filter(
    (r) => r.active && r.currency !== data.house.currency && (r.amount !== null || r.split_method === "exact"),
  );
  const totalFound = effectiveBudget(data.budgets, month, "total", data.house);
  const budgetStale = !!totalFound?.stale || CATEGORY_KEYS.some((k) => effectiveBudget(data.budgets, month, k, data.house)?.stale);

  return (
    <div>
      {/* 見出しの構造のため（読み上げで「ホーム」と分かるように）。画面には出さない */}
      <h1 className="sr-only">{t("ホーム")}</h1>
      <ResetNotice />
      {(budgetStale || staleRecurring.length > 0) && (
        <Alert
          tone="warn"
          className="mb-4"
          title={t("金額の再入力が必要です")}
          action={
            <div className="flex flex-wrap gap-2">
              {staleRecurring.length > 0 && (
                <Button size="sm" variant="secondary" onClick={() => navigate("/recurring")}>
                  {t("固定費を直す")}
                </Button>
              )}
              {budgetStale && (
                <Button size="sm" variant="secondary" onClick={() => navigate("/budget")}>
                  {t("予算を直す")}
                </Button>
              )}
            </div>
          }
        />
      )}

      {/* 自分の残高：いちばん上に大きく（銀行アプリの残高と同じ位置） */}
      {!starting && <MyBalance rows={rows} plan={plan} openCount={open.length} />}

      {/* はじめて：使い方の流れをチェックリストで。ほかのやることも同じカードの中に（流れを1つにする） */}
      {starting && <GettingStarted needRecovery={needRecovery} extra={todos.length ? <div className="space-y-2">{todos}</div> : null} />}

      {/* やること：自分が押すべきものだけ */}
      {!starting && todoCount > 0 && (
        <>
          <SectionTitle>{t("やること {n}", { n: todoCount })}</SectionTitle>
          <div className="space-y-2">{todos}</div>
        </>
      )}

      {/* 下のメニューにない2つだけ（記録・精算・予算はメニューにある） */}
      <div className="mt-6 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
        <ActionTile icon={<ArrowLeftRight />} title={t("返済を記録")} onClick={() => navigate("/new?mode=transfer")} />
        <ActionTile icon={<Repeat />} title={t("固定費")} badge={data.recurrings.filter((r) => r.active).length || undefined} onClick={() => navigate("/recurring")} />
      </div>

      {data.expenses.length > 0 && (
        <>
          <BudgetSummary month={month} />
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
            <div className="divide-y divide-line">
              {data.expenses.slice(0, 5).map((e) => (
                <ExpenseRow key={e.id} e={e} showDate />
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

/**
 * はじめての人向け：招待 → 記録 → 精算 の流れ。
 * 済んだ手順は消す（取り消し線で残すと、何の文言か分かりにくいため）。ボタンは次にやる1つだけ。
 */
function GettingStarted({ needRecovery, extra }: { needRecovery: boolean; extra: ReactNode }) {
  const { data } = useHouse();
  const steps = [
    {
      key: "invite",
      done: data.members.length > 1,
      title: t("メンバーを招待"),
      action: (
        <Button size="sm" onClick={() => navigate("/settings?to=invite")}>
          <UserPlus /> {t("招待する")}
        </Button>
      ),
    },
    {
      key: "record",
      done: data.expenses.length > 0,
      title: t("立て替えを記録"),
      action: (
        <Button size="sm" onClick={() => navigate("/new")}>
          <Plus /> {t("記録する")}
        </Button>
      ),
    },
    { key: "settle", done: false, title: t("まとめて精算"), action: null },
  ].filter((s) => !s.done);
  return (
    <Card className="mb-1 p-4">
      <p className="text-[15px] font-bold text-ink">{t("はじめに")}</p>
      <ol className="mt-3 space-y-3">
        {steps.map((s, i) => (
          <li key={s.key} className="flex items-start gap-3">
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full text-[12.5px] font-bold",
                i === 0 ? "border-2 border-brand-600 text-brand-700" : "border border-line text-muted",
              )}
            >
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn("text-[14px] font-bold leading-6", i === 0 ? "text-ink" : "text-ink-soft")}>{s.title}</p>
              {i === 0 && s.action && <div className="mt-2">{s.action}</div>}
            </div>
          </li>
        ))}
      </ol>
      {needRecovery && (
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-canvas px-3.5 py-3">
          <KeyRound className="size-5 shrink-0 text-brand-600" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold leading-snug text-ink">{t("復旧コードを作る")}</p>
            <p className="text-[12px] leading-[1.5] text-muted">{t("パスワードを忘れたとき用")}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => navigate("/settings?to=recovery")}>
            {t("作る")}
          </Button>
        </div>
      )}
      {extra && (
        <div className="mt-4 border-t border-line pt-3">
          <p className="mb-2 text-[12.5px] font-bold text-ink-soft">{t("ほかにやること")}</p>
          {extra}
        </div>
      )}
    </Card>
  );
}

/** やることの1件。左にアイコン、文、右下に動詞のボタン。money＝お金のやりとり（薄い緑）、それ以外は白 */
function TodoCard({
  icon,
  money,
  title,
  body,
  amount,
  action,
}: {
  icon: ReactNode;
  money?: boolean;
  title: ReactNode;
  body?: ReactNode;
  amount?: ReactNode;
  action: ReactNode;
}) {
  return (
    <div className={cn("rounded-2xl border px-4 py-3", money ? "border-brand-100 bg-brand-50" : "border-line bg-white shadow-card")}>
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-brand-700 [&_svg]:size-[18px]",
            money ? "bg-white" : "bg-brand-50",
          )}
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-bold leading-[1.5] text-ink">{title}</div>
          {amount}
          {body && <p className="mt-0.5 text-[12.5px] leading-[1.6] text-ink-soft">{body}</p>}
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap justify-end gap-2">{action}</div>
    </div>
  );
}

/** 精算で決まった支払い：自分が払う／受け取るものを、文とボタンで */
function TransferTodo({ tr, role, emphasize }: { tr: Transfer; role: "pay" | "receive"; emphasize?: boolean }) {
  const { call, person, offline } = useHouse();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const other = person(role === "pay" ? tr.to_user : tr.from_user);
  const act = async (action: string, msg: string) => {
    setBusy(true);
    try {
      await call("mark_transfer", { p_transfer: tr.id, p_action: action });
      toast.success(msg);
    } catch (err) {
      toast.error(toMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <TodoCard
      money
      icon={role === "pay" ? <Send /> : <HandCoins />}
      title={
        <span className="flex items-center gap-2">
          <PersonAvatar p={other} size={22} />
          <span className="min-w-0 break-words">
            {role === "pay" ? t("{name}に払う", { name: other.display_name }) : t("{name}から受け取る", { name: other.display_name })}
          </span>
        </span>
      }
      amount={<Money dual value={tr.amount} currency={tr.currency} className="mt-1 block text-[22px] font-extrabold text-ink" />}
      body={role === "receive" && tr.sent_at ? t("{name}が「払った」にしました", { name: other.display_name }) : undefined}
      action={
        <>
          <Button size="sm" variant="ghost" onClick={() => navigate(`/closing/${tr.closing_id}`)}>
            {t("詳細")}
          </Button>
          {role === "pay" ? (
            <Button
              size="sm"
              variant={emphasize ? "primary" : "secondary"}
              onClick={() => act("sent", t("「払った」にしました"))}
              loading={busy}
              disabled={offline}
            >
              {t("払った")}
            </Button>
          ) : (
            <Button
              size="sm"
              variant={emphasize ? "primary" : "secondary"}
              onClick={() => act("received", t("受け取りを記録しました"))}
              loading={busy}
              disabled={offline}
            >
              {t("受け取った")}
            </Button>
          )}
        </>
      }
    />
  );
}

/** いまの貸し借り（精算前）：自分が誰にいくら払う／受け取る予定かを文で。全員の表は精算画面へ */
function MyBalance({
  rows,
  plan,
  openCount,
}: {
  rows: { userId: string; net: number }[];
  plan: { from: string; to: string; amount: number }[];
  openCount: number;
}) {
  const { me, person, nameOf, data } = useHouse();
  // 銀行アプリの残高と同じく「最終的にいくら受け取る（払う）か」を1つの数字で。
  // 精算済みでまだ終わっていない支払いと、精算前の記録の分を足す
  const pend = data.transfers.filter(
    (tr) => !tr.received_at && tr.currency === data.house.currency && (tr.to_user === me || tr.from_user === me),
  );
  const pendNet = pend.reduce((s, tr) => s + (tr.to_user === me ? tr.amount : -tr.amount), 0);
  const openNet = openCount ? (rows.find((r) => r.userId === me)?.net ?? 0) : 0;
  const total = pendNet + openNet;
  const mine = openNet ? plan.filter((tr) => tr.from === me || tr.to === me) : [];
  return (
    <Card className="mb-1 overflow-hidden">
      <div className="px-5 pb-4 pt-5">
        <p className="text-[13px] font-semibold text-ink-soft">
          {total > 0 ? t("受け取る予定") : total < 0 ? t("払う予定") : t("貸し借りはありません")}
        </p>
        {total !== 0 && (
          <Money value={Math.abs(total)} className={cn("mt-0.5 block text-[34px] font-extrabold leading-tight tracking-tight", total < 0 ? "text-minus" : "text-plus")} />
        )}
        {pend.length > 0 && openNet === 0 && (
          <p className="mt-1 text-[12.5px] text-muted">
            {pend.every((tr) => tr.to_user === me)
              ? t("{n}人から受け取り待ち", { n: pend.length })
              : pend.every((tr) => tr.from_user === me)
                ? t("{n}人に払う", { n: pend.length })
                : t("精算済み・未完了 {n}件", { n: pend.length })}
          </p>
        )}
        {pend.length > 0 && openNet !== 0 && (
          <dl className="mt-2 space-y-1 text-[12.5px]">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{t("精算済み・未完了")}</dt>
              <dd>
                <Money value={pendNet} sign className="font-semibold text-ink" />
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{t("精算前の記録")}</dt>
              <dd>
                <Money value={openNet} sign className="font-semibold text-ink" />
              </dd>
            </div>
          </dl>
        )}
        {mine.length > 0 && (
          <div className="mt-3 divide-y divide-line border-t border-line">
            {mine.map((tr) => {
              const other = tr.from === me ? tr.to : tr.from;
              return (
                <div key={`${tr.from}-${tr.to}`} className="flex items-center gap-2.5 py-2.5">
                  <PersonAvatar p={person(other)} size={28} />
                  <span className="min-w-0 flex-1 break-words text-[14px] font-semibold leading-snug text-ink">
                    {tr.from === me ? t("{name}に払う", { name: nameOf(other) }) : t("{name}から受け取る", { name: nameOf(other) })}
                  </span>
                  <Money value={tr.amount} className="text-right text-[16px] font-bold text-ink" />
                </div>
              );
            })}
          </div>
        )}
      </div>
      <button
        onClick={() => navigate("/settle")}
        className="flex min-h-11 w-full items-center gap-1 border-t border-line px-5 py-2.5 text-left text-[13px] font-semibold text-brand-700"
      >
        {openNet ? t("精算方法を見る") : t("精算を見る")}
        <ChevronRight className="ml-auto size-4" />
      </button>
    </Card>
  );
}

/** ホームの小さな入口：アイコンと名前だけ */
function ActionTile({ icon, title, onClick, badge }: { icon: ReactNode; title: string; onClick: () => void; badge?: number }) {
  return (
    <button
      onClick={onClick}
      className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-line bg-white px-3.5 py-3 text-left shadow-card [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-brand-600"
    >
      {icon}
      <span className="min-w-0 flex-1 break-words text-[14px] font-bold leading-snug text-ink">{title}</span>
      {badge ? <span className="rounded-full bg-brand-50 px-1.5 text-[12px] font-bold leading-5 text-brand-700 num">{badge}</span> : null}
    </button>
  );
}

/** 今月の予算（設定がなければ、今月の共同費と「予算を設定」） */
function BudgetSummary({ month }: { month: string }) {
  const { data } = useHouse();
  const ym = month.slice(0, 7);
  const totalFound = effectiveBudget(data.budgets, month, "total", data.house);
  const total = totalFound && !totalFound.stale ? totalFound : null;
  const used = spentInMonth(data.expenses, month, "total", total?.currency ?? data.house.currency);
  const catBudgets = CATEGORY_KEYS.map((k) => ({ k, b: effectiveBudget(data.budgets, month, k, data.house) }))
    .filter((x): x is { k: (typeof x)["k"]; b: NonNullable<(typeof x)["b"]> } => !!x.b && !x.b.stale)
    .map((x) => ({ ...x, used: spentInMonth(data.expenses, month, x.k, x.b.currency) }));
  return (
    <>
      <SectionTitle
        action={
          <button className="-my-2 -mr-1 rounded-lg px-1.5 py-2.5 text-[12.5px] font-semibold text-brand-700" onClick={() => navigate("/budget")}>
            {t("詳細")}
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
            <ProgressBar value={used} max={total.amount} className="mt-2" label={scopeLabel("total")} />
            <p className="mt-1.5 text-right text-[12px] text-muted num">
              {used <= total.amount
                ? t("残り {amount}", { amount: formatMoney(total.amount - used, { currency: total.currency }) })
                : t("{amount} オーバー", { amount: formatMoney(used - total.amount, { currency: total.currency }) })}
            </p>
          </button>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <button onClick={() => navigate(`/expenses?month=${ym}`)} className="text-left text-[13px] text-muted">
              {t("今月の共有支出")} <Money value={used} className="font-bold text-ink" />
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
                <ProgressBar value={u} max={b.amount} color={CATEGORIES[k].color} className="mt-1 h-2" label={CATEGORIES[k].label} />
              </button>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
