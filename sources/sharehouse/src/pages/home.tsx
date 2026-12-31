import { useState, type ReactNode } from "react";
import { ArrowLeftRight, Check, ChevronRight, HandCoins, KeyRound, PiggyBank, Plus, Repeat, Scale, Send, UserPlus } from "lucide-react";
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
import { tt } from "@/lib/phrase";

/*
 * ホームの考え方（分かりにくさの見直し）
 *   1. やること … いま自分が押すべきもの（払う・受け取る・固定費の金額・招待）だけを、動詞のボタンつきで上に
 *   2. いまの貸し借り … 「あなたは智也さんへ ¥52,148」と文で。全員の表は精算画面へ
 *   3. できること … 何ができるかを、名前と一言の説明つきで常に見せる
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
        title={t("精算しませんか？")}
        body={t("{month}からの分がたまっています", { month: formatMonthShort(oldest!) })}
        action={
          <Button size="sm" variant={todos.length === 0 ? "primary" : "secondary"} onClick={() => navigate("/settle")}>
            {t("精算を見る")}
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
            ? t("固定費{n}件と予算が前の通貨のままです。入れ直すまで、固定費は自動で記録されません。", {
                n: staleRecurring.length,
              })
            : t("予算が前の通貨のままです。入れ直してください。")}
        </Alert>
      )}

      {/* はじめて：使い方の流れをチェックリストで。ほかのやることも同じカードの中に（流れを1つにする） */}
      {starting && <GettingStarted needRecovery={needRecovery} extra={todos.length ? <div className="space-y-2">{todos}</div> : null} />}

      {/* やること：自分が押すべきものだけ */}
      {!starting && todoCount > 0 && (
        <>
          <SectionTitle>{t("やること（{n}）", { n: todoCount })}</SectionTitle>
          <div className="space-y-2">{todos}</div>
        </>
      )}

      {/* いまの貸し借り：自分の分を文で */}
      {!solo && data.expenses.length > 0 && <MyBalance rows={rows} plan={plan} openCount={open.length} />}

      {/* できること：何ができるかをいつも見せる */}
      <SectionTitle>{t("できること")}</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        <ActionTile primary icon={<Plus />} title={t("立て替えを記録")} desc={t("買い物・外食・日用品など")} onClick={() => navigate("/new")} />
        <ActionTile
          icon={<ArrowLeftRight />}
          title={t("直接返した")}
          desc={t("現金や送金アプリで返したとき")}
          onClick={() => navigate("/new?mode=transfer")}
        />
        <ActionTile
          icon={<Repeat />}
          title={t("固定費")}
          desc={t("家賃・光熱費を毎月自動で")}
          badge={data.recurrings.filter((r) => r.active).length || undefined}
          onClick={() => navigate("/recurring")}
        />
        <ActionTile icon={<Scale />} title={t("精算する")} desc={t("誰が誰にいくら払うか決める")} onClick={() => navigate("/settle")} />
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

/** はじめての人向け：使い方の流れ（招待 → 記録 → 精算）を、済んだものにチェックをつけて見せる */
function GettingStarted({ needRecovery, extra }: { needRecovery: boolean; extra: ReactNode }) {
  const { data } = useHouse();
  const invited = data.members.length > 1;
  const recorded = data.expenses.length > 0;
  const steps: { done: boolean; title: string; desc: string; action?: ReactNode }[] = [
    {
      done: invited,
      title: t("いっしょに暮らす人を招待する"),
      desc: t("LINEやコードで送るだけ"),
      action: (
        <Button size="sm" onClick={() => navigate("/settings?to=invite")}>
          <UserPlus /> {t("招待する")}
        </Button>
      ),
    },
    {
      done: recorded,
      title: t("立て替えを記録する"),
      desc: t("払った人と金額を入れるだけ（割り方は自動で均等）"),
      action: (
        <Button size="sm" onClick={() => navigate("/new")}>
          <Plus /> {t("記録する")}
        </Button>
      ),
    },
    {
      done: false,
      title: t("たまったら精算する"),
      desc: t("誰が誰にいくら払うか、最少の回数で出します"),
    },
  ];
  // 次にやる1つだけボタンを出す（全部にボタンがあると、どれからか迷うため）
  const next = steps.findIndex((s) => !s.done);
  return (
    <Card className="mb-1 p-4">
      <p className="text-[15px] font-bold text-ink">{t("はじめに")}</p>
      <p className="mt-0.5 text-[12.5px] leading-[1.6] text-muted">{t("立て替えを記録して、あとでまとめて精算します。")}</p>
      <ol className="mt-3 space-y-3">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full text-[12.5px] font-bold",
                s.done ? "bg-brand-600 text-white" : i === next ? "border-2 border-brand-600 text-brand-700" : "border border-line text-muted",
              )}
            >
              {s.done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn("text-[14px] font-bold leading-[1.5]", s.done ? "text-muted line-through" : "text-ink")}>{s.title}</p>
              {!s.done && <p className="mt-0.5 text-[12.5px] leading-[1.6] text-ink-soft">{s.desc}</p>}
              {i === next && s.action && <div className="mt-2">{s.action}</div>}
            </div>
          </li>
        ))}
      </ol>
      {/* 1人のうちは、パスワードを忘れると戻せないので、ここで一緒に勧める（黄色の警告にはしない） */}
      {needRecovery && (
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-canvas px-3.5 py-3">
          <KeyRound className="size-5 shrink-0 text-brand-600" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold leading-snug text-ink">{t("復旧コードを作る")}</p>
            <p className="text-[12px] leading-[1.5] text-muted">{t("忘れたとき、1人でも戻せるように")}</p>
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
  const { call, person, offline, data } = useHouse();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const seq = data.closings.find((c) => c.id === tr.closing_id)?.seq;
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
            {role === "pay" ? t("{name}さんに払う", { name: other.display_name }) : t("{name}さんから受け取る", { name: other.display_name })}
          </span>
        </span>
      }
      amount={<Money dual value={tr.amount} currency={tr.currency} className="mt-1 block text-[22px] font-extrabold text-ink" />}
      body={
        role === "pay"
          ? t("第{n}回の精算分です。払ったら押してください。", { n: seq ?? "" })
          : tr.sent_at
            ? t("{name}さんが払いました。届いたら押してください。", { name: other.display_name })
            : t("第{n}回の精算分です。届いたら押してください。", { n: seq ?? "" })
      }
      action={
        <>
          <Button size="sm" variant="ghost" onClick={() => navigate(`/closing/${tr.closing_id}`)}>
            {t("内訳")}
          </Button>
          {role === "pay" ? (
            <Button
              size="sm"
              variant={emphasize ? "primary" : "secondary"}
              onClick={() => act("sent", t("「払った」にしました。相手が受け取ったら完了です"))}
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
  const { me, person } = useHouse();
  const myNet = rows.find((r) => r.userId === me)?.net ?? 0;
  const mine = plan.filter((tr) => tr.from === me || tr.to === me);
  return (
    <>
      <SectionTitle>{t("いまの貸し借り")}</SectionTitle>
      <Card className="overflow-hidden">
        <div className="px-4 pb-3 pt-4">
          {openCount === 0 ? (
            <p className="text-[14px] font-bold text-ink">{t("精算前の記録はありません")}</p>
          ) : myNet === 0 ? (
            <p className="text-[14px] font-bold text-ink">{t("あなたの貸し借りはありません")}</p>
          ) : (
            <>
              <p className="text-[13px] font-semibold text-ink-soft">
                {myNet < 0 ? t("いま精算すると、あなたが払うのは") : t("いま精算すると、あなたが受け取るのは")}
              </p>
              <div className="mt-1 divide-y divide-line">
                {mine.map((tr) => {
                  const other = person(tr.from === me ? tr.to : tr.from);
                  return (
                    <div key={`${tr.from}-${tr.to}`} className="flex items-center gap-2.5 py-2">
                      <PersonAvatar p={other} size={28} />
                      <span className="min-w-0 flex-1 break-words text-[14px] font-semibold leading-snug text-ink">
                        {tr.from === me ? t("{name}さんへ", { name: other.display_name }) : t("{name}さんから", { name: other.display_name })}
                      </span>
                      <Money dual value={tr.amount} className={cn("text-right text-[18px] font-extrabold", myNet < 0 ? "text-minus" : "text-plus")} />
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {openCount > 0 && <p className="mt-1.5 text-[12px] leading-[1.6] text-muted">{tt("支払いは、精算してからで大丈夫です")}</p>}
        </div>
        <button
          onClick={() => navigate("/settle")}
          className="flex min-h-11 w-full items-center gap-1 border-t border-line px-4 py-2.5 text-left text-[13px] font-semibold text-brand-700"
        >
          {t("全員の内訳を見る・精算する")}
          <ChevronRight className="ml-auto size-4" />
        </button>
      </Card>
    </>
  );
}

/** できることの1つ：名前と一言の説明 */
function ActionTile({
  icon,
  title,
  desc,
  onClick,
  badge,
  primary,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  onClick: () => void;
  badge?: number;
  primary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "relative flex min-h-[5.75rem] flex-col items-start gap-1 rounded-2xl border px-3.5 pb-3 pt-3 text-left shadow-card [&>svg:first-child]:size-5",
        primary ? "border-brand-600 bg-brand-600 [&>svg:first-child]:text-white" : "border-line bg-white [&>svg:first-child]:text-brand-600",
      )}
    >
      {icon}
      <span className={cn("text-[14px] font-bold leading-[1.4]", primary ? "text-white" : "text-ink")}>{title}</span>
      <span className={cn("text-[12px] leading-[1.45]", primary ? "text-white/90" : "text-muted")}>{desc}</span>
      {badge ? (
        <span className="absolute right-2.5 top-2.5 rounded-full bg-brand-50 px-1.5 text-[11px] font-bold leading-4 text-brand-700 num">{badge}</span>
      ) : null}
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
                <ProgressBar value={u} max={b.amount} color={CATEGORIES[k].color} className="mt-1 h-2" label={CATEGORIES[k].label} />
              </button>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
