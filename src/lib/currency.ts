/**
 * Currencies a user can pick on the My Profile page. Amounts are stored as the user
 * typed them; picking a currency changes how they are shown, it does not convert them.
 * `locale` decides the symbol and separators, e.g. MYR -> "RM 1,234.50".
 */
export const CURRENCIES = [
  { code: "USD", label: "US dollar", locale: "en-US" },
  { code: "MYR", label: "Malaysian ringgit", locale: "en-MY" },
  { code: "SGD", label: "Singapore dollar", locale: "en-US" },
  { code: "IDR", label: "Indonesian rupiah", locale: "id-ID" },
  { code: "BDT", label: "Bangladeshi taka", locale: "en-US" },
  { code: "INR", label: "Indian rupee", locale: "en-IN" },
  { code: "AUD", label: "Australian dollar", locale: "en-US" },
  { code: "EUR", label: "Euro", locale: "en-IE" },
  { code: "GBP", label: "British pound", locale: "en-GB" },
  { code: "JPY", label: "Japanese yen", locale: "en-US" },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];

export const CURRENCY_CODES = CURRENCIES.map((c) => c.code) as unknown as [CurrencyCode, ...CurrencyCode[]];

export const DEFAULT_CURRENCY: CurrencyCode = "USD";

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === "string" && CURRENCIES.some((c) => c.code === value);
}

const formatters = new Map<string, Intl.NumberFormat>();

/** A cached formatter for this currency (unknown codes fall back to USD). */
export function currencyFormatter(currency: string | null | undefined): Intl.NumberFormat {
  const entry = CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];
  let f = formatters.get(entry.code);
  if (!f) {
    f = new Intl.NumberFormat(entry.locale, {
      style: "currency",
      currency: entry.code,
      // Amounts that round to zero never show a minus sign.
      signDisplay: "negative",
      // Yen and rupiah have no cents, but amounts are stored as typed and not
      // converted, so show up to 2 decimals rather than rounding 15.99 to 16.
      ...(entry.code === "JPY" || entry.code === "IDR"
        ? { minimumFractionDigits: 0, maximumFractionDigits: 2 }
        : {}),
    });
    formatters.set(entry.code, f);
  }
  return f;
}
