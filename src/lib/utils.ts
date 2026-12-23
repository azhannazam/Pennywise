import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Money as shown across the app, e.g. 2150.66 -> "$2,150.66". */
export function money(value: number | string | null | undefined): string {
  const n = Number(value ?? 0)
  const abs = Math.abs(Number.isFinite(n) ? n : 0)
  const text = abs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  // Amounts that round to 0.00 never show a minus sign.
  return (n < 0 && text !== "0.00" ? "-$" : "$") + text
}
