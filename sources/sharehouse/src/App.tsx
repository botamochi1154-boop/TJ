import { useEffect } from "react";
import { LoaderCircle } from "lucide-react";
import { Shell } from "@/components/shell";
import { ToastProvider } from "@/components/ui/toast";
import { segments, usePath, navigate } from "@/lib/router";
import { STORAGE_PREFIX } from "@/lib/config";
import { StoreProvider, useStore } from "@/lib/store";
import { AuthPage, ResetPasswordPage } from "@/pages/auth";
import { BudgetPage } from "@/pages/budget";
import { ExpenseFormPage } from "@/pages/expense-form";
import { ExpensesPage } from "@/pages/expenses";
import { HomePage } from "@/pages/home";
import { OnboardingPage } from "@/pages/onboarding";
import { ClosingPage, SettlePage } from "@/pages/settle";
import { SettingsPage } from "@/pages/settings";
import { toMessage } from "@/lib/errors";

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

  // ログイン済みで家がなく、招待リンクから来ていれば自動で入る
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
  useEffect(() => {
    if (status === "ready") {
      try {
        localStorage.removeItem(INVITE_KEY);
      } catch {
        /* noop */
      }
      if (segments(path)[0] === "join") navigate("/", { replace: true });
    }
  }, [status, path]);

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
  let page;
  if (!a) page = <HomePage />;
  else if (a === "expenses") page = <ExpensesPage />;
  else if (a === "new") page = <ExpenseFormPage />;
  else if (a === "edit" && b) page = <ExpenseFormPage expenseId={b} />;
  else if (a === "budget") page = <BudgetPage />;
  else if (a === "settle") page = <SettlePage />;
  else if (a === "closing" && b) page = <ClosingPage id={b} />;
  else if (a === "settings") page = <SettingsPage />;
  else page = <HomePage />;
  return <Shell>{page}</Shell>;
}

export default function App() {
  return (
    <ToastProvider>
      <StoreProvider>
        <Gate />
      </StoreProvider>
    </ToastProvider>
  );
}
