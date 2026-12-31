import { cloneElement, forwardRef, isValidElement, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { ph } from "@/lib/phrase";
import { cn } from "@/lib/utils";

import { t } from "@/lib/i18n";
const fieldBase =
  "w-full rounded-xl border border-field bg-white px-3.5 text-[15px] text-ink placeholder:text-muted/70 transition-colors focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10 disabled:bg-canvas disabled:text-muted aria-[invalid=true]:border-minus";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(fieldBase, "h-12", className)} {...props} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(fieldBase, "min-h-24 py-3 leading-relaxed", className)} {...props} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...props }, ref) {
  return (
    <div className="relative">
      <select ref={ref} className={cn(fieldBase, "h-12 appearance-none pr-10", className)} {...props}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
    </div>
  );
});

export function Label({ htmlFor, children, optional }: { htmlFor?: string; children: ReactNode; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-center gap-1.5 text-[13px] font-semibold text-ink-soft">
      {children}
      {optional && <span className="text-[12px] font-normal text-muted">{t("任意")}</span>}
    </label>
  );
}

export function Field({
  label,
  htmlFor,
  optional,
  hint,
  error,
  children,
  className,
}: {
  label: ReactNode;
  htmlFor?: string;
  optional?: boolean;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  className?: string;
}) {
  // 説明・エラーを入力欄に結びつけて、読み上げで一緒に伝わるようにする（WCAG 3.3.1 / 1.3.1）
  const descId = htmlFor && (error || hint) ? `${htmlFor}-desc` : undefined;
  const field =
    descId && isValidElement<{ "aria-describedby"?: string }>(children) ? cloneElement(children, { "aria-describedby": descId }) : children;
  return (
    <div className={className}>
      <Label htmlFor={htmlFor} optional={optional}>
        {label}
      </Label>
      {field}
      {error ? (
        <p id={descId} className="mt-1.5 text-[12.5px] leading-[1.6] font-medium text-minus" role="alert">
          {ph(error)}
        </p>
      ) : hint ? (
        <p id={descId} className="mt-1.5 text-[12.5px] leading-[1.6] text-muted">
          {ph(hint)}
        </p>
      ) : null}
    </div>
  );
}
