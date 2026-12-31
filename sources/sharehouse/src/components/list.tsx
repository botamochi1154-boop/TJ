import { Children, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * 一覧の共通部品（iPhone の設定アプリと同じ「角丸の箱にまとめた行」）。
 * 1行＝左にアイコン・中央に2行の文字・右に金額かボタン。画面ごとに形を変えない（同じものは同じ見た目に）。
 */

/** 見出し＋角丸の箱。中身がなければ見出しごと出さない */
export function ListGroup({
  title,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const items = Children.toArray(children).filter(Boolean);
  if (!items.length) return null;
  return (
    <section className={cn("mt-6 first:mt-0", className)}>
      {title && (
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-[13px] font-semibold text-muted">{title}</h2>
          {action}
        </div>
      )}
      <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white shadow-card">{items}</div>
    </section>
  );
}

/** 1行。右にボタンがあるときは、本文の部分だけを押せるようにする（ボタンの中にボタンを入れない） */
export function ListRow({
  leading,
  title,
  subtitle,
  trailing,
  onClick,
  className,
}: {
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const body = (
    <>
      {leading && <span className="shrink-0">{leading}</span>}
      <span className="min-w-0 flex-1">
        <span className="block break-words text-[14px] font-semibold leading-snug text-ink">{title}</span>
        {subtitle && <span className="mt-0.5 block text-[12px] leading-snug text-muted">{subtitle}</span>}
      </span>
    </>
  );
  return (
    <div className={cn("flex min-h-14 items-center gap-3 px-4 py-2.5", className)}>
      {onClick ? (
        <button type="button" onClick={onClick} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          {body}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3">{body}</div>
      )}
      {trailing && <div className="shrink-0">{trailing}</div>}
    </div>
  );
}
