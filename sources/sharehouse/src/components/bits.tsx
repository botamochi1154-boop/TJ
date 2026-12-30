import { useState, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { APP_NAME, CATEGORIES } from "@/lib/constants";
import { currencySymbol, formatMoney, formatPlain, parseMoney } from "@/lib/money";
import { ensureRate } from "@/lib/fx";
import { getCurrency, getDisplayCurrency, setLang, useLang } from "@/lib/i18n";
import { navigate } from "@/lib/router";
import { cn } from "@/lib/utils";
import type { Category, Currency, Profile } from "@/lib/types";
import { Avatar } from "@/components/ui/misc";

import { t } from "@/lib/i18n";
/** 2つの輪が重なる＝いっしょに暮らす人たち */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="9" fill="#1F7A55" />
      <circle cx="12.5" cy="16" r="6.5" fill="none" stroke="#fff" strokeWidth="2.6" />
      <circle cx="19.5" cy="16" r="6.5" fill="none" stroke="#9FD9BC" strokeWidth="2.6" />
    </svg>
  );
}

/**
 * 「日本語・¥」⇔「Français・€」をまとめて切り替えるボタン（この端末だけ）。
 * ユーロにすると、円の記録はその日のレートで換算して「≈」付きで表示する（記録そのものは変わらない）。
 * compact はヘッダー用の短い表示。
 */
export function ModeSwitch({ className, compact }: { className?: string; compact?: boolean }) {
  const lang = useLang();
  const options = [
    { v: "ja" as const, label: compact ? "JP ¥" : "日本語・¥", aria: "日本語・円" },
    { v: "fr" as const, label: compact ? "FR €" : "Français · €", aria: "Français · euro" },
  ];
  return (
    <div
      className={cn("inline-flex shrink-0 rounded-full bg-[#e9eeeb] p-0.5 font-semibold", compact ? "text-[11.5px]" : "text-[12px]", className)}
      role="group"
      aria-label={lang === "fr" ? "Langue et devise" : "言語と通貨"}
    >
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          lang={o.v}
          onClick={() => {
            setLang(o.v);
            void ensureRate();
          }}
          aria-pressed={lang === o.v}
          aria-label={o.aria}
          className={cn("rounded-full transition", compact ? "h-7 px-2" : "h-7 px-3", lang === o.v ? "bg-white text-ink shadow-sm" : "text-ink-soft")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark className="size-8 shrink-0" />
      {!compact && <span className="text-[17px] font-extrabold tracking-tight text-ink">{APP_NAME}</span>}
    </span>
  );
}

export function CategoryBadge({ category, size = 40 }: { category: Category; size?: number }) {
  const c = CATEGORIES[category] ?? CATEGORIES.other;
  const Icon = c.icon;
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-xl"
      style={{ width: size, height: size, backgroundColor: `${c.color}17`, color: c.color }}
      aria-hidden
    >
      <Icon style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={2} />
    </span>
  );
}

/** 金額。tone=auto は正なら緑・負なら赤 */
/** 金額。currency を渡さなければ、いま開いているグループの通貨で出す（過去の記録は記録したときの通貨を渡す） */
export function Money({
  value,
  sign,
  tone,
  className,
  currency,
}: {
  value: number;
  sign?: boolean;
  tone?: "auto";
  className?: string;
  currency?: Currency;
}) {
  return (
    <span className={cn("num", tone === "auto" && (value > 0 ? "text-plus" : value < 0 ? "text-minus" : "text-ink-soft"), className)}>
      {formatMoney(value, { sign, currency })}
    </span>
  );
}

export function PersonAvatar({ p, size = 32 }: { p: Profile; size?: number }) {
  return <Avatar name={p.display_name} color={p.avatar_color} label={p.avatar_label} size={size} />;
}

export function PageHeader({ title, back, action }: { title: ReactNode; back?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center gap-2">
      {back && (
        <button
          onClick={() => (history.length > 1 ? history.back() : navigate(back))}
          className="-ml-2 rounded-xl p-2 text-ink-soft hover:bg-white"
          aria-label={t("戻る")}
        >
          <ChevronLeft className="size-5" />
        </button>
      )}
      <h1 className="min-w-0 flex-1 truncate text-[20px] font-extrabold tracking-tight text-ink">{title}</h1>
      {action}
    </div>
  );
}

/** 予算の消化率。100% を超えたら赤 */
export function ProgressBar({ value, max, color = "#1F7A55", className }: { value: number; max: number; color?: string; className?: string }) {
  const ratio = max > 0 ? value / max : 0;
  const over = ratio > 1;
  return (
    <div
      className={cn("h-2.5 overflow-hidden rounded-full bg-[#e8edea]", className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${Math.min(100, Math.round(ratio * 100))}%`, backgroundColor: over ? "#c8433a" : color }}
      />
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  disabled,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  className?: string;
  disabled?: boolean;
}) {
  return (
    <div
      className={cn("grid gap-1 rounded-xl bg-[#e9eeeb] p-1", className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          disabled={disabled}
          className={cn(
            "h-9 rounded-lg text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60",
            value === o.value ? "bg-white text-ink shadow-sm" : "text-ink-soft hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** 金額の入力欄。入力中は数字だけ、離れると桁区切り付きで表示。通貨はグループの設定（円／ユーロ）に合わせる */
export function YenInput({
  value,
  onChange,
  id,
  placeholder = "0",
  large,
  invalid,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  id?: string;
  placeholder?: string;
  large?: boolean;
  invalid?: boolean;
  ariaLabel?: string;
}) {
  const [focus, setFocus] = useState(false);
  const n = parseMoney(value);
  const shown = !focus && n !== null && value.trim() !== "" ? formatPlain(n) : value;
  const euro = getCurrency() === "EUR";
  // 入力は記録の通貨（グループの通貨）。画面の通貨と違えば、換算した目安を出す
  const hint = n !== null && n > 0 && getDisplayCurrency() !== getCurrency() ? formatMoney(n) : null;
  return (
    <div>
      <div className="relative">
        <span
          className={cn("pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-muted", large ? "text-xl" : "text-[15px]")}
        >
          {currencySymbol()}
        </span>
        <input
          id={id}
          inputMode={euro ? "decimal" : "numeric"}
          autoComplete="off"
          aria-label={ariaLabel}
          aria-invalid={invalid || undefined}
          placeholder={placeholder}
          value={shown}
          onFocus={() => {
            setFocus(true);
            // 編集中は桁区切りを外した素の数字にする（ユーロは小数点を残す）
            if (n !== null && value.trim() !== "") onChange(euro ? (n / 100).toFixed(2).replace(/\.00$/, "") : String(n));
          }}
          onBlur={() => setFocus(false)}
          onChange={(e) => onChange(euro ? e.target.value : e.target.value.replace(/[,，]/g, ""))}
          className={cn(
            "w-full rounded-xl border border-line bg-white pl-8 pr-3.5 text-ink placeholder:text-muted/60 num focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10 aria-[invalid=true]:border-minus",
            large ? "h-16 text-[28px] font-extrabold" : "h-11 text-[15px] font-semibold",
          )}
        />
      </div>
      {hint && <p className={cn("mt-1 text-right text-muted num", large ? "text-[13px]" : "text-[11.5px]")}>{hint}</p>}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between px-1 first:mt-1">
      <h2 className="text-[13px] font-bold text-ink-soft">{children}</h2>
      {action}
    </div>
  );
}
