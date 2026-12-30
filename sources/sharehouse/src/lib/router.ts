import { useEffect, useState } from "react";

/** 画面の切り替えは URL の # で行う（静的ファイルのまま、オフラインでも開けるように） */
export function currentPath(): string {
  const h = window.location.hash.replace(/^#/, "");
  return h.startsWith("/") ? h : "/";
}

export function navigate(path: string, opts: { replace?: boolean } = {}) {
  const url = `${window.location.pathname}${window.location.search}#${path}`;
  if (opts.replace) window.history.replaceState(null, "", url);
  else window.history.pushState(null, "", url);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
  window.scrollTo({ top: 0 });
}

export function usePath(): string {
  const [path, setPath] = useState(currentPath);
  useEffect(() => {
    const on = () => setPath(currentPath());
    window.addEventListener("hashchange", on);
    window.addEventListener("popstate", on);
    return () => {
      window.removeEventListener("hashchange", on);
      window.removeEventListener("popstate", on);
    };
  }, []);
  return path;
}

/** "/edit/abc?x=1" を ["edit", "abc"] に */
export const segments = (path: string) => path.split("?")[0].split("/").filter(Boolean);

/** "#/expenses?who=abc" の ?以降 */
export const queryOf = (path: string) => new URLSearchParams(path.split("?")[1] ?? "");
