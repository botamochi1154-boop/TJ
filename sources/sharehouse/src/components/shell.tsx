import { useState, type ReactNode } from "react";
import { Check, ChevronDown, DoorOpen, House, PiggyBank, Plus, ReceiptText, Scale, Users, WifiOff } from "lucide-react";
import { Logo, ModeSwitch, PersonAvatar } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { navigate, usePath } from "@/lib/router";
import { useHouse } from "@/lib/store";
import { cn } from "@/lib/utils";

import { formatDate } from "@/lib/dates";
import { useRate } from "@/lib/fx";
import { getDisplayCurrency, locale, t, tk } from "@/lib/i18n";
import { tt } from "@/lib/phrase";
// label は訳す前の日本語（言語を切り替えたら描くときに訳す）
const TABS = [
  { href: "/", label: tk("ホーム"), icon: House },
  { href: "/expenses", label: tk("履歴"), icon: ReceiptText },
  { href: "/budget", label: tk("予算"), icon: PiggyBank },
  { href: "/settle", label: tk("精算"), icon: Scale },
];

const isActive = (path: string, href: string) => {
  const p = path.split("?")[0];
  return href === "/" ? p === "/" : p === href || p.startsWith(`${href}/`);
};

/** 換算して表示しているときの一行（レートと日付。記録は変わらないことを伝える） */
function FxNotice() {
  const { data } = useHouse();
  const r = useRate();
  const to = getDisplayCurrency();
  // 画面の通貨と違う通貨の記録があるときだけ出す
  const needs = data.house.currency !== to || data.expenses.some((e) => e.currency !== to) || data.closings.some((c) => c.currency !== to);
  if (!needs) return null;
  return (
    <div className="flex items-center justify-center gap-1.5 bg-brand-50 px-4 py-1 text-center text-[11.5px] font-medium text-brand-800 num">
      {r
        ? t("≈ は目安：{rate}（{date}）", {
            rate: to === "EUR" ? `1 € = ${formatPlainRate(r.jpyPerEur)} ¥` : `1 € = ¥${formatPlainRate(r.jpyPerEur)}`,
            date: r.date ? formatDate(r.date) : "",
          })
        : t("レートが取れないため、記録の通貨で表示中")}
    </div>
  );
}

const formatPlainRate = (v: number) => new Intl.NumberFormat(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);

export function Shell({ children }: { children: ReactNode }) {
  const path = usePath();
  // 記録・固定費のフォームでは下のメニューを隠す（保存ボタンを画面の下に固定するため。
  // 「＋ 記録する」とフォームの「記録する」が同時に見えて迷わないように）
  const form = /^\/(new|edit\/[^/]+|recurring\/[^/]+)$/.test(path.split("?")[0]);
  const { data, profile, offline, switchHouse } = useHouse();
  const [picker, setPicker] = useState(false);
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between gap-2 px-4">
          <div className="flex min-w-0 items-center gap-2">
            {/* とても狭い画面では、グループ名が切れないようロゴを出さない（ホームへは下のメニューから） */}
            <button onClick={() => navigate("/")} aria-label={t("ホーム")} className="hidden shrink-0 min-[360px]:block">
              <Logo compact />
            </button>
            {/* いまのグループ。押すと切り替え・新しく作る・参加ができる */}
            <button
              onClick={() => setPicker(true)}
              className="flex min-w-0 items-center gap-1.5 rounded-full border border-line bg-white py-1.5 pl-2.5 pr-2 shadow-[0_1px_2px_rgb(16_40_30/0.05)] active:bg-canvas"
            >
              <Users className="hidden size-4 shrink-0 text-brand-600 min-[360px]:block" />
              <span className="truncate text-[14px] font-bold text-ink">{data.house.name}</span>
              <span className="sr-only">{t("（グループを切り替える・作る）")}</span>
              <ChevronDown className="size-4 shrink-0 text-muted" />
            </button>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {/* 日本語・円 ⇔ フランス語・ユーロ（この端末だけ。ユーロは表示だけ換算） */}
            <ModeSwitch compact />
            {/* 見た目は32pxのまま、押せる範囲は44px */}
            <button onClick={() => navigate("/settings")} className="-m-1.5 rounded-full p-1.5">
              {profile && <PersonAvatar p={profile} size={32} />}
              <span className="sr-only">{t("（設定・プロフィール）")}</span>
            </button>
          </div>
        </div>
        <FxNotice />
        {offline && (
          <div className="flex items-center justify-center gap-1.5 bg-warn-soft py-1.5 text-[12px] font-semibold text-warn">
            <WifiOff className="size-3.5" /> {tt("オフライン：前回の内容を表示中")}
          </div>
        )}
      </header>
      <main className={cn("mx-auto w-full max-w-xl px-4 pt-5", form ? "pb-0" : "pb-32")}>{children}</main>
      <nav
        aria-label={t("メインメニュー")}
        className={cn("fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-safe backdrop-blur-md", form && "hidden")}
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
          {TABS.slice(0, 2).map((tr) => (
            <Tab key={tr.href} {...tr} active={isActive(path, tr.href)} />
          ))}
          {/* いちばん使うボタン。アイコンだけだと何が起きるか分からないので、名前を下に出す */}
          <button
            onClick={() => navigate("/new")}
            className="group flex h-full flex-col items-center justify-end gap-1 pb-[7px] text-[11.5px] font-bold text-brand-700"
          >
            <span className="-mt-7 flex size-[52px] items-center justify-center rounded-2xl bg-brand-600 text-white shadow-[0_8px_20px_-6px_rgb(31_122_85/0.6)] transition group-active:scale-95">
              <Plus className="size-7" strokeWidth={2.4} />
            </span>
            {t("記録する")}
          </button>
          {TABS.slice(2).map((tr) => (
            <Tab key={tr.href} {...tr} active={isActive(path, tr.href)} />
          ))}
        </div>
      </nav>
      <Dialog open={picker} onClose={() => setPicker(false)} title={t("グループ")} description={t("切り替える・新しく作る・招待コードで参加する")}>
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
              <span className="min-w-0 flex-1 break-words text-[14px] font-semibold leading-snug text-ink">{h.name}</span>
              {h.id === data.house.id ? (
                <Check className="size-5 text-brand-600" />
              ) : (
                <span className="-my-2 -mr-1 rounded-lg px-1.5 py-2.5 text-[12.5px] font-semibold text-brand-700">{t("切り替える")}</span>
              )}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setPicker(false);
              navigate("/groups/new?mode=create");
            }}
          >
            <Plus /> {t("新しく作る")}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setPicker(false);
              navigate("/groups/new?mode=join");
            }}
          >
            <DoorOpen /> {t("コードで参加")}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

function Tab({ href, label, icon: Icon, active }: { href: string; label: string; icon: typeof House; active: boolean }) {
  return (
    <button
      onClick={() => navigate(href)}
      aria-current={active ? "page" : undefined}
      className={cn("flex h-full flex-col items-center justify-center gap-1 text-[11.5px] font-semibold", active ? "text-brand-700" : "text-muted")}
    >
      <Icon className="size-[22px]" strokeWidth={active ? 2.3 : 1.9} />
      {t(label)}
    </button>
  );
}
