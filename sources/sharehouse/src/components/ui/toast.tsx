import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** undo を渡すと「元に戻す」ボタンが付く（押せるよう、少し長めに出す） */
type Undo = { label?: string; run: () => void };
type Toast = { id: number; tone: "success" | "error"; text: string; undo?: Undo };
const ToastContext = createContext<(tone: Toast["tone"], text: string, undo?: Undo) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((tone: Toast["tone"], text: string, undo?: Undo) => {
    const id = Date.now() + Math.random();
    setToasts((tr) => [...tr.slice(-2), { id, tone, text, undo }]);
    setTimeout(() => setToasts((tr) => tr.filter((x) => x.id !== id)), tone === "error" ? 6000 : undo ? 10000 : 3500);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4 lg:top-auto lg:bottom-6 lg:items-end lg:pr-8"
      >
        {toasts.map((tr) => (
          <div
            key={tr.id}
            className={cn(
              "pointer-events-auto flex max-w-sm items-start gap-2.5 rounded-2xl px-4 py-3 text-[13px] font-medium shadow-lg animate-in-down",
              tr.tone === "success" ? "bg-ink text-white" : "bg-minus text-white",
            )}
          >
            {tr.tone === "success" ? (
              <CircleCheck className="mt-px size-[18px] shrink-0 text-brand-300" />
            ) : (
              <CircleAlert className="mt-px size-[18px] shrink-0" />
            )}
            <span className="leading-relaxed">{tr.text}</span>
            {tr.undo && (
              <button
                className="-my-1.5 -mr-2 ml-1 shrink-0 rounded-xl px-3 py-1.5 font-bold text-brand-300 underline-offset-2 hover:underline"
                onClick={() => {
                  tr.undo!.run();
                  setToasts((x) => x.filter((y) => y.id !== tr.id));
                }}
              >
                {tr.undo.label ?? t("元に戻す")}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const push = useContext(ToastContext);
  return {
    success: (text: string, undo?: Undo) => push("success", text, undo),
    error: (text: string) => push("error", text),
  };
}
