import { useEffect } from "react";

/**
 * Sets `document.title` for as long as the calling page is mounted, and
 * restores whatever title was there before on unmount (route change) — so
 * every route's tab title, bookmark, and shared deep-link reflects *that*
 * page instead of every route silently keeping whichever page set the
 * `<title>` in `index.html` first (previously, and incorrectly, always
 * "Atlas — Régularisation : Ridge & LASSO", no matter which fiche was open).
 */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
