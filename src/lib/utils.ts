import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import { currencyFormatter } from "./currency"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Money as shown across the app, e.g. 2150.66 -> "$2,150.66" (or "RM 2,150.66" for MYR).
 * In components use useMoney() from "@/context/CurrencyContext", which passes the
 * user's chosen currency in for you.
 */
export function money(value: number | string | null | undefined, currency?: string | null): string {
  const n = Number(value ?? 0)
  return currencyFormatter(currency).format(Number.isFinite(n) ? n : 0)
}
