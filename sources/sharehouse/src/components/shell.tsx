import { useState, type ReactNode } from "react";
import { ArrowLeftRight, Check, ChevronDown, House, PiggyBank, Plus, ReceiptText, WifiOff } from "lucide-react";
import { Logo, PersonAvatar } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { navigate, usePath } from "@/lib/router";
import { useHouse } from "@/lib/store";
import { cn } from "@/lib/utils";

import { t } from "@/lib/i18n";
const TABS = [
  { href: "/", label: t("ホーム"), icon: House },
  { href: "/expenses", label: t("記録"), icon: ReceiptText },
  { href: "/budget", label: t("予算"), icon: PiggyBank },
  { href: "/settle", label: t("精算"), icon: ArrowLeftRight },
];

const isActive = (path: string, href: string) => {
  const p = path.split("?")[0];
  return href === "/" ? p === "/" : p === href || p.startsWith(`${href}/`);
};

export function Shell({ children }: { children: ReactNode }) {
  const path = usePath();
  const { data, profile, offline, switchHouse } = useHouse();
  const [picker, setPicker] = useState(false);
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2">
            <button onClick={() => navigate("/")} aria-label={t("ホーム")}>
              <Logo compact />
            </button>
            <button
              onClick={() => setPicker(true)}
              className="flex min-w-0 items-center gap-1 rounded-lg px-1 py-1 hover:bg-canvas"
              aria-label={t("グループを切り替える")}
            >
              <span className="truncate text-[15px] font-extrabold tracking-tight text-ink">{data.house.name}</span>
              <ChevronDown className="size-4 shrink-0 text-muted" />
            </button>
          </div>
          <button onClick={() => navigate("/settings")} className="rounded-full" aria-label={t("設定・プロフィール")}>
            {profile && <PersonAvatar p={profile} size={32} />}
          </button>
        </div>
        {offline && (
          <div className="flex items-center justify-center gap-1.5 bg-warn-soft py-1.5 text-[12px] font-semibold text-warn">
            <WifiOff className="size-3.5" /> {t("オフライン：前回の内容を表示中（入力はつながってから）")}
          </div>
        )}
      </header>
      <main className="mx-auto w-full max-w-xl px-4 pb-32 pt-5">{children}</main>
      <nav aria-label={t("メインメニュー")} className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-safe backdrop-blur-md">
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
          {TABS.slice(0, 2).map((tr) => (
            <Tab key={tr.href} {...tr} active={isActive(path, tr.href)} />
          ))}
          <div className="flex justify-center">
            <button
              onClick={() => navigate("/new")}
              aria-label={t("立て替え・返金を記録")}
              className="-mt-6 flex size-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-[0_8px_20px_-6px_rgb(31_122_85/0.6)] transition active:scale-95"
            >
              <Plus className="size-7" strokeWidth={2.4} />
            </button>
          </div>
          {TABS.slice(2).map((tr) => (
            <Tab key={tr.href} {...tr} active={isActive(path, tr.href)} />
          ))}
        </div>
      </nav>
      <Dialog open={picker} onClose={() => setPicker(false)} title={t("グループ")} description={t("表示するグループを選びます")}>
        <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {data.houses.map((h) => (
            <button
              key={h.id}
              onClick={() => {
                setPicker(false);
                if (h.id !== data.house.id) {
                  switchHouse(h.id);
                  navigate("/", { replace: true });
                }
              }}
              className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas/60"
            >
              <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <House className="size-[18px]" />
              </span>
              <span className="flex-1 truncate text-[14px] font-semibold text-ink">{h.name}</span>
              {h.id === data.house.id && <Check className="size-5 text-brand-600" />}
            </button>
          ))}
        </div>
        <Button
          variant="secondary"
          className="mt-3 w-full"
          onClick={() => {
            setPicker(false);
            navigate("/groups/new");
          }}
        >
          <Plus /> {t("グループを作る・招待コードで入る")}
        </Button>
      </Dialog>
    </div>
  );
}

function Tab({ href, label, icon: Icon, active }: { href: string; label: string; icon: typeof House; active: boolean }) {
  return (
    <button
      onClick={() => navigate(href)}
      aria-current={active ? "page" : undefined}
      className={cn("flex h-full flex-col items-center justify-center gap-1 text-[10.5px] font-semibold", active ? "text-brand-700" : "text-muted")}
    >
      <Icon className="size-[22px]" strokeWidth={active ? 2.3 : 1.9} />
      {label}
    </button>
  );
}
