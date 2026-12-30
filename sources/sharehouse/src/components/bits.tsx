import { useState, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { CATEGORIES } from "@/lib/constants";
import { formatYen, parseYen } from "@/lib/money";
import { navigate } from "@/lib/router";
import { cn } from "@/lib/utils";
import type { Category, Profile } from "@/lib/types";
import { Avatar } from "@/components/ui/misc";

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="9" fill="#1F7A55" />
        <path d="M8 15.5 16 8.5l8 7V24a1 1 0 0 1-1 1h-4.5v-5.5h-5V25H9a1 1 0 0 1-1-1v-8.5Z" fill="#fff" />
        <path d="M13.5 19.5h5V25h-5z" fill="#9FD9BC" />
      </svg>
      {!compact && <span className="text-[16px] font-extrabold tracking-tight text-ink">シェアハウス精算</span>}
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
export function Money({ value, sign, tone, className }: { value: number; sign?: boolean; tone?: "auto"; className?: string }) {
  return (
    <span className={cn("num", tone === "auto" && (value > 0 ? "text-plus" : value < 0 ? "text-minus" : "text-ink-soft"), className)}>
      {formatYen(value, { sign })}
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
        <button onClick={() => (history.length > 1 ? history.back() : navigate(back))} className="-ml-2 rounded-xl p-2 text-ink-soft hover:bg-white" aria-label="戻る">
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
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  className?: string;
}) {
  return (
    <div className={cn("grid gap-1 rounded-xl bg-[#e9eeeb] p-1", className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={cn(
            "h-9 rounded-lg text-[13px] font-semibold transition",
            value === o.value ? "bg-white text-ink shadow-sm" : "text-ink-soft hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** 円の入力欄。入力中は数字だけ、離れるとカンマ付きで表示（既存アプリと同じ操作感） */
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
  const n = parseYen(value);
  const shown = !focus && n !== null ? n.toLocaleString("ja-JP") : value;
  return (
    <div className="relative">
      <span className={cn("pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-muted", large ? "text-xl" : "text-[15px]")}>¥</span>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        placeholder={placeholder}
        value={shown}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        onChange={(e) => onChange(e.target.value.replace(/[,，]/g, ""))}
        className={cn(
          "w-full rounded-xl border border-line bg-white pl-8 pr-3.5 text-ink placeholder:text-muted/60 num focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10 aria-[invalid=true]:border-minus",
          large ? "h-16 text-[28px] font-extrabold" : "h-11 text-[15px] font-semibold",
        )}
      />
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
