import type { JSX } from "react";

/**
 * The Atlas mark: the contour lines of a map closing in on a summit, built of flat discs like its sibling Argus.
 * public/favicon.svg is the same drawing.
 */
export function Logo(): JSX.Element {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#133038" />
      <circle cx="16" cy="16" r="12.5" fill="#1f6f74" />
      <ellipse cx="17.2" cy="15" rx="9.6" ry="8.8" transform="rotate(-20 17.2 15)" fill="#5fe0b0" />
      <ellipse cx="18.6" cy="13.8" rx="6.6" ry="5.6" transform="rotate(-24 18.6 13.8)" fill="#ffc857" />
      <ellipse cx="19.9" cy="12.7" rx="3.8" ry="3" transform="rotate(-28 19.9 12.7)" fill="#ff8a6b" />
      <circle cx="20.8" cy="11.9" r="1.2" fill="#ffffff" />
    </svg>
  );
}
