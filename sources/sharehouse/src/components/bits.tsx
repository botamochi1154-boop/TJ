import { useLayoutEffect, useRef, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { APP_NAME, CATEGORIES, scopeLabel } from "@/lib/constants";

const scopeLabelTotal = () => scopeLabel("total");
import { currencySymbol, formatMoney, moneyInputValue, parseMoney, reformatWithCaret } from "@/lib/money";
import { useToast } from "@/components/ui/toast";
import { ensureRate } from "@/lib/fx";
import { getCurrency, getDisplayCurrency, setLang, t, useLang } from "@/lib/i18n";
import { navigate } from "@/lib/router";
import { cn } from "@/lib/utils";
import type { Category, Currency, Profile } from "@/lib/types";
import { Avatar } from "@/components/ui/misc";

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
  const toast = useToast();
  const switchTo = (v: "ja" | "fr") => {
    if (v === lang) return;
    setLang(v);
    void ensureRate();
    // 何が変わったか（表示だけで、記録は変わらない）を伝える。訳は切り替えたあとの言語で出る
    toast.success(v === "fr" ? t("フランス語・ユーロで表示") : t("日本語・円で表示"));
  };
  if (compact) {
    // ヘッダー用：今の設定が分かるよう、2つ並べて今のほうを白く（押すともう一方に切り替わる）
    return (
      <div
        role="group"
        aria-label={lang === "fr" ? "Langue et devise" : "言語と通貨"}
        className={cn("inline-flex h-9 shrink-0 items-center rounded-full bg-[#e9eeeb] p-0.5 text-[12px] font-semibold", className)}
      >
        {(["ja", "fr"] as const).map((v) => (
          <button
            key={v}
            type="button"
            lang={v}
            aria-pressed={lang === v}
            onClick={() => switchTo(v)}
            className={cn(
              "relative h-8 rounded-full px-2.5 transition after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-['']",
              lang === v ? "bg-white text-ink shadow-sm" : "text-ink-soft",
            )}
          >
            {v === "ja" ? "JP ¥" : "FR €"}
            <span className="sr-only">{v === "ja" ? " 日本語・円" : " Français · euro"}</span>
          </button>
        ))}
      </div>
    );
  }
  const options = [
    { v: "ja" as const, label: "日本語・¥", aria: "日本語・円" },
    { v: "fr" as const, label: "Français · €", aria: "Français · euro" },
  ];
  return (
    <div
      className={cn("inline-flex shrink-0 rounded-full bg-[#e9eeeb] p-0.5 text-[12px] font-semibold", className)}
      role="group"
      aria-label={lang === "fr" ? "Langue et devise" : "言語と通貨"}
    >
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          lang={o.v}
          onClick={() => switchTo(o.v)}
          aria-pressed={lang === o.v}
          aria-label={o.aria}
          className={cn("h-10 rounded-full px-3.5 transition", lang === o.v ? "bg-white text-ink shadow-sm" : "text-ink-soft")}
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
/**
 * 金額。currency を渡さなければ、いま開いているグループの通貨で出す（過去の記録は記録したときの通貨を渡す）。
 * 画面の通貨と違えば換算して「≈」付きで出す。
 * dual=true は送金・精算など「実際に払う額」用：記録の通貨の正確な額を大きく、換算した目安を下に小さく出す。
 */
export function Money({
  value,
  sign,
  tone,
  className,
  currency,
  dual,
}: {
  value: number;
  sign?: boolean;
  tone?: "auto";
  className?: string;
  currency?: Currency;
  dual?: boolean;
}) {
  const color = tone === "auto" && (value > 0 ? "text-plus" : value < 0 ? "text-minus" : "text-ink-soft");
  if (dual) {
    // 表示の通貨（換算した額）を大きく、記録の通貨（実際に払う額）は小さく下に。同じなら1つだけ
    const exact = formatMoney(value, { sign, currency, exact: true });
    const shown = formatMoney(value, { sign, currency });
    return (
      <span className={cn("inline-block num", color, className)}>
        <span className="block whitespace-nowrap">{shown}</span>
        {shown !== exact && <span className="block whitespace-nowrap text-[0.7em] font-semibold text-muted">{exact}</span>}
      </span>
    );
  }
  return <span className={cn("whitespace-nowrap num", color, className)}>{formatMoney(value, { sign, currency })}</span>;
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
      <h1 className="min-w-0 flex-1 line-clamp-2 break-words text-[18px] leading-snug font-bold tracking-tight text-ink">{title}</h1>
      {action}
    </div>
  );
}

/** 予算の消化率。100% を超えたら赤 */
export function ProgressBar({ value, max, color = "#1F7A55", className, label }: { value: number; max: number; color?: string; className?: string; label?: string }) {
  const ratio = max > 0 ? value / max : 0;
  const over = ratio > 1;
  return (
    <div
      className={cn("h-2.5 overflow-hidden rounded-full bg-[#e8edea]", className)}
      role="progressbar"
      aria-label={t("{0}の予算の使用率", { 0: label ?? scopeLabelTotal() })}
      aria-valuetext={`${Math.round(ratio * 100)}%`}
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
            // 見た目は36px、押せる範囲は外枠の上下まで（44px）
            "relative h-9 rounded-lg text-[13px] font-semibold transition after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] disabled:cursor-not-allowed disabled:opacity-60",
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
/** 金額の欄の見出し。画面の通貨と記録の通貨が違うときは、どちらで入れるかを書く */
export function amountLabel(): string {
  if (getDisplayCurrency() === getCurrency()) return t("金額");
  return getCurrency() === "EUR" ? t("金額（ユーロで入力）") : t("金額（円で入力）");
}

export function YenInput({
  value,
  onChange,
  id,
  placeholder = "0",
  large,
  invalid,
  ariaLabel,
  noHint,
}: {
  value: string;
  onChange: (v: string) => void;
  id?: string;
  placeholder?: string;
  large?: boolean;
  invalid?: boolean;
  ariaLabel?: string;
  /** 換算の目安・通貨の注意を下に出さない（割り勘の行の小さな欄など） */
  noHint?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingCaret = useRef<number | null>(null);
  const n = parseMoney(value);
  // 触れる前後で表示を変えない（変えると選択やカーソルが外れる）。形を整えるのは入力を終えたとき（onBlur）
  const shown = value;
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (el && pendingCaret.current !== null && document.activeElement === el) el.setSelectionRange(pendingCaret.current, pendingCaret.current);
    pendingCaret.current = null;
  });
  const euro = getCurrency() === "EUR";
  // 入力は記録の通貨（グループの通貨）。画面の通貨と違えば、換算した目安を出す
  const mismatch = getDisplayCurrency() !== getCurrency();
  const hint = !noHint && n !== null && n > 0 && mismatch ? formatMoney(n) : null;
  // 円の欄に「42,50」のような小数を入れた（ユーロのつもり）
  const decimalInYen = !euro && n === null && /[.,，．]\d{1,2}$/.test(value.trim());
  return (
    <div>
      <div className="relative">
        <span
          className={cn("pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-muted", large ? "text-[18px]" : "text-[15px]")}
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
          onBlur={() => {
            if (n !== null && value.trim() !== "") {
              const tidy = moneyInputValue(n);
              if (tidy !== value) onChange(tidy);
            }
          }}
          ref={inputRef}
          onChange={(e) => {
            // 桁区切りを入れ直しても、カーソルは同じ数字の後ろに（末尾に飛ばさない）
            const el = e.target;
            const forward = (e.nativeEvent as InputEvent).inputType === "deleteContentForward";
            const r = reformatWithCaret(el.value, el.selectionStart ?? el.value.length, shown, undefined, forward);
            pendingCaret.current = r.caret;
            onChange(r.value);
          }}
          className={cn(
            "w-full rounded-xl border border-line bg-white pl-8 pr-3.5 text-ink placeholder:text-muted/60 num focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10 aria-[invalid=true]:border-minus",
            large ? "h-14 text-[24px] font-bold" : "h-11 text-[15px] font-semibold",
          )}
        />
      </div>
      {decimalInYen ? (
        <p className="mt-1 text-[13px] font-semibold text-minus">{t("円は整数で入力")}</p>
      ) : hint ? (
        <p className={cn("mt-1 text-right text-muted num", large ? "text-[13px]" : "text-[12px]")}>{hint}</p>
      ) : null}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between px-1 first:mt-1">
      <h2 className="text-[13px] font-semibold text-muted">{children}</h2>
      {action}
    </div>
  );
}

/**
 * 説明を文章で書かず、アイコンつきの短い行で並べる（1行＝1つのこと）。
 * 「説明が文字ばかりで見づらい」への対策。text は短く（全角20字前後まで）。
 */
export function Points({ items, className, tone = "brand" }: { items: { icon: ReactNode; text: ReactNode }[]; className?: string; tone?: "brand" | "muted" }) {
  return (
    <ul className={cn("space-y-2", className)}>
      {items.map((it, i) => (
        <li key={i} className="flex items-start gap-2.5 text-[13px] leading-[1.55] text-ink-soft">
          <span
            aria-hidden
            className={cn(
              "inline-flex size-6 shrink-0 items-center justify-center rounded-lg [&_svg]:size-3.5",
              tone === "brand" ? "bg-brand-50 text-brand-700" : "bg-canvas text-muted",
            )}
          >
            {it.icon}
          </span>
          <span className="min-w-0 pt-[2px]">{it.text}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * フォームの保存ボタンを画面の下に固定する（長いフォームでもスクロールせずに押せる）。
 * フォームの画面では下のメニューを隠すので（shell.tsx）、ここが画面のいちばん下になる。
 */
export function StickyActions({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 mt-1 border-t border-line bg-canvas/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
      {children}
    </div>
  );
}
