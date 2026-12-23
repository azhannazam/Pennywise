// One palette for every category chart, so a category keeps the same colour
// everywhere and on every load (the API does not return categories in a fixed order).
export const CATEGORY_COLORS = [
  "#3b82f6", // blue
  "#14b8a6", // teal
  "#f59e0b", // amber
  "#f97316", // orange
  "#a855f7", // violet
  "#ec4899", // pink
  "#06b6d4", // cyan
  "#84cc16", // lime
  "#ef4444", // red
  "#94a3b8", // slate
];

/** Sorts by name so the order (and therefore each colour) is the same every time. */
export function sortByName<T extends { name?: string }>(rows: T[] | undefined | null): T[] {
  return [...(rows ?? [])].sort((a, b) => String(a.name ?? "").localeCompare(String(b.name ?? "")));
}

/**
 * A stable colour for a category name. `allNames` should be every budget category the
 * user has (not just the ones in one chart), so a category gets the same colour in every
 * chart even when a month or a chart leaves some categories out.
 */
export function colorForCategory(name: string, allNames: string[]): string {
  const sorted = Array.from(new Set([...allNames, name])).sort((a, b) => a.localeCompare(b));
  return CATEGORY_COLORS[sorted.indexOf(name) % CATEGORY_COLORS.length];
}
