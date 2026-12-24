"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { money } from "@/lib/utils";
import { DEFAULT_CURRENCY, isCurrencyCode, type CurrencyCode } from "@/lib/currency";

type CurrencyContextValue = {
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
};

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: DEFAULT_CURRENCY,
  setCurrency: () => {},
});

/**
 * Holds the signed-in user's currency. The (root) layout reads it from the database
 * and passes it in, so the first render already shows the right symbol; the profile
 * page calls setCurrency after saving so every amount updates straight away.
 */
export function CurrencyProvider({
  initialCurrency,
  children,
}: {
  initialCurrency?: string | null;
  children: React.ReactNode;
}) {
  const [currency, setCurrency] = useState<CurrencyCode>(
    isCurrencyCode(initialCurrency) ? initialCurrency : DEFAULT_CURRENCY
  );
  const value = useMemo(() => ({ currency, setCurrency }), [currency]);
  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  return useContext(CurrencyContext);
}

/** Returns a formatter for amounts in the user's currency: fmt(12.5) -> "RM 12.50". */
export function useMoney() {
  const { currency } = useContext(CurrencyContext);
  return useCallback((value: number | string | null | undefined) => money(value, currency), [currency]);
}
