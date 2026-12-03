import type { JSX } from "react";

/**
 * The Atlas mark: a ringed globe split by a decision boundary, built of flat discs like its sibling Argus.
 * public/favicon.svg is the same drawing.
 */
export function Logo(): JSX.Element {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#133038" />
      <circle cx="16" cy="16" r="12.5" fill="#ffc857" />
      <circle cx="16" cy="16" r="10.2" fill="#06161a" />
      <circle cx="16" cy="16" r="8.4" fill="#6cc4ff" />
      <path d="M7.9 18.2C12.6 20.4 13.4 12.4 18 11.8c2.6-.3 4.4 1 6.1 2.7a8.4 8.4 0 0 1-16.2 3.7z" fill="#ff8a6b" />
      <circle cx="12.6" cy="12.6" r="1.5" fill="#ffffff" />
    </svg>
  );
}
