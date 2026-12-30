import type { ReactNode } from "react";
import { ArrowLeftRight, House, PiggyBank, Plus, ReceiptText, WifiOff } from "lucide-react";
import { Logo, PersonAvatar } from "@/components/bits";
import { navigate, usePath } from "@/lib/router";
import { useHouse } from "@/lib/store";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "ホーム", icon: House },
  { href: "/expenses", label: "支出", icon: ReceiptText },
  { href: "/budget", label: "予算", icon: PiggyBank },
  { href: "/settle", label: "精算", icon: ArrowLeftRight },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

export function Shell({ children }: { children: ReactNode }) {
  const path = usePath();
  const { data, profile, offline } = useHouse();
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between gap-3 px-4">
          <button onClick={() => navigate("/")} className="flex min-w-0 items-center gap-2" aria-label="ホーム">
            <Logo compact />
            <span className="truncate text-[15px] font-extrabold tracking-tight text-ink">{data.house.name}</span>
          </button>
          <button onClick={() => navigate("/settings")} className="rounded-full" aria-label="設定">
            {profile && <PersonAvatar p={profile} size={32} />}
          </button>
        </div>
        {offline && (
          <div className="flex items-center justify-center gap-1.5 bg-warn-soft py-1.5 text-[12px] font-semibold text-warn">
            <WifiOff className="size-3.5" /> オフライン：前回の内容を表示中（入力はつながってから）
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-xl px-4 pb-32 pt-5">{children}</main>

      <nav aria-label="メインメニュー" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-safe backdrop-blur-md">
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
          {TABS.slice(0, 2).map((t) => (
            <Tab key={t.href} {...t} active={isActive(path, t.href)} />
          ))}
          <div className="flex justify-center">
            <button
              onClick={() => navigate("/new")}
              aria-label="支出を追加"
              className="-mt-6 flex size-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-[0_8px_20px_-6px_rgb(31_122_85/0.6)] transition active:scale-95"
            >
              <Plus className="size-7" strokeWidth={2.4} />
            </button>
          </div>
          {TABS.slice(2).map((t) => (
            <Tab key={t.href} {...t} active={isActive(path, t.href)} />
          ))}
        </div>
      </nav>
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
