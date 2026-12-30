import { useEffect } from "react";
import { LoaderCircle } from "lucide-react";
import { Shell } from "@/components/shell";
import { ToastProvider } from "@/components/ui/toast";
import { queryOf, segments, usePath, navigate } from "@/lib/router";
import { STORAGE_PREFIX } from "@/lib/config";
import { StoreProvider, useStore } from "@/lib/store";
import { AuthPage, ResetPasswordPage } from "@/pages/auth";
import { BudgetPage } from "@/pages/budget";
import { ExpenseFormPage } from "@/pages/expense-form";
import { ExpensesPage } from "@/pages/expenses";
import { HomePage } from "@/pages/home";
import { OnboardingPage } from "@/pages/onboarding";
import { RecurringFormPage, RecurringListPage } from "@/pages/recurring";
import { ClosingPage, SettlePage } from "@/pages/settle";
import { SettingsPage } from "@/pages/settings";
import { toMessage } from "@/lib/errors";
import { ensureRate, useRate } from "@/lib/fx";
import { setCurrency, useLang } from "@/lib/i18n";
import { RecoveryCodeDialog } from "@/components/recovery-dialog";

const INVITE_KEY = `${STORAGE_PREFIX}pending-invite`;

function readInvite(path: string): string | undefined {
  const [a, b] = segments(path);
  if (a === "join" && b && /^[A-Za-z0-9]{8}$/.test(b)) {
    try {
      localStorage.setItem(INVITE_KEY, b.toUpperCase());
    } catch {
      /* 保存できなくても続ける */
    }
    return b.toUpperCase();
  }
  try {
    return localStorage.getItem(INVITE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

function Gate() {
  const { status, recovery, call, data } = useStore();
  const path = usePath();
  const invite = readInvite(path);

  // ログイン済みでグループがなく、招待リンクから来ていれば自動で入る
  useEffect(() => {
    if (status !== "no-house" || !invite) return;
    call("join_house", { p_code: invite })
      .then(() => {
        localStorage.removeItem(INVITE_KEY);
        navigate("/", { replace: true });
      })
      .catch((e) => {
        localStorage.removeItem(INVITE_KEY);
        console.warn(toMessage(e));
      });
  }, [status, invite, call]);
  // すでにグループに入っている人が招待リンクを開いたら、そのグループにも入って切り替える
  useEffect(() => {
    if (status !== "ready") return;
    const [a, code] = segments(path);
    try {
      localStorage.removeItem(INVITE_KEY);
    } catch {
      /* noop */
    }
    if (a !== "join") return;
    if (code && /^[A-Za-z0-9]{8}$/.test(code)) {
      call("join_house", { p_code: code.toUpperCase() })
        .then(() => navigate("/", { replace: true }))
        .catch((e) => {
          console.warn(toMessage(e));
          navigate("/", { replace: true });
        });
    } else navigate("/", { replace: true });
  }, [status, path, call]);

  // 金額の表示・入力はいま開いているグループの通貨に合わせる（子より先に決める）
  if (data) setCurrency(data.house.currency ?? "JPY");

  if (recovery) return <ResetPasswordPage />;
  if (status === "loading")
    return (
      <div className="flex min-h-dvh items-center justify-center text-muted">
        <LoaderCircle className="size-6 animate-spin" />
      </div>
    );
  if (status === "signed-out") return <AuthPage inviteCode={invite} />;
  if (status === "no-house" || !data) return <OnboardingPage inviteCode={invite} />;

  const [a, b] = segments(path);
  const query = queryOf(path);
  if (a === "groups" && b === "new")
    return <OnboardingPage adding mode={query.get("mode") === "join" ? "join" : query.get("mode") === "create" ? "create" : undefined} />;
  let page;
  if (!a) page = <HomePage />;
  else if (a === "expenses") page = <ExpensesPage key={query.toString()} query={query} />;
  else if (a === "new") page = <ExpenseFormPage key={query.toString()} query={query} />;
  else if (a === "recurring" && b === "new") page = <RecurringFormPage />;
  else if (a === "recurring" && b) page = <RecurringFormPage key={b} id={b} />;
  else if (a === "recurring") page = <RecurringListPage />;
  else if (a === "edit" && b) page = <ExpenseFormPage expenseId={b} />;
  else if (a === "budget") page = <BudgetPage />;
  else if (a === "settle") page = <SettlePage />;
  else if (a === "closing" && b) page = <ClosingPage id={b} />;
  else if (a === "settings") page = <SettingsPage />;
  else page = <HomePage />;
  return <Shell>{page}</Shell>;
}

/** 言語を切り替えたら画面を作り直す（読み込んだデータはそのまま） */
function LangRoot() {
  const lang = useLang();
  const { refresh } = useStore();
  // 表示だけの換算に使うレート（端末に保存。古ければ取り直す）。取れたら描き直す
  useRate();
  useEffect(() => {
    void ensureRate();
  }, []);
  return (
    <>
      <Gate key={lang} />
      {/* 作ったばかりの復旧コード（登録直後・設定から）を1回だけ見せる */}
      <RecoveryCodeDialog onDone={() => refresh().catch(() => {})} />
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <StoreProvider>
        <LangRoot />
      </StoreProvider>
    </ToastProvider>
  );
}
