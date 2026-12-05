/**
 * Where the menu must scroll so that a line of it is in sight: `null` when it already is, below the
 * `head` pixels that the stuck title of its theme covers; otherwise the line is brought to the middle.
 */
export function scrollFor(
  item: { top: number; height: number },
  view: { scrollTop: number; height: number },
  head: number,
): number | null {
  const seen = item.top >= view.scrollTop + head && item.top + item.height <= view.scrollTop + view.height;
  return seen ? null : Math.max(0, item.top - view.height / 2);
}
