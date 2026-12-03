/** A copy of a chart option with every `var(--name)` replaced by what `read("--name")` returns. */
export function resolveColours<T>(option: T, read: (name: string) => string): T {
  if (typeof option === "string") return (option.startsWith("var(--") ? read(option.slice(4, -1)) : option) as T;
  if (Array.isArray(option)) return option.map((item) => resolveColours(item, read)) as T;
  if (option === null || typeof option !== "object") return option;
  return Object.fromEntries(Object.entries(option).map(([key, value]) => [key, resolveColours(value, read)])) as T;
}
