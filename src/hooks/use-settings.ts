import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";

import { DEFAULT_CURRENCY, type CurrencyCode } from "@/lib/categories";
import { formatCurrency } from "@/lib/format";
import { settingsQuery } from "@/lib/queries";

/** The signed-in user's currency, with a formatter bound to it. */
export function useMoney(): {
  currency: CurrencyCode;
  money: (amount: number, options?: { compact?: boolean }) => string;
} {
  const { data } = useQuery(settingsQuery);
  const currency = data?.currency ?? DEFAULT_CURRENCY;
  const money = useCallback(
    (amount: number, options?: { compact?: boolean }) => formatCurrency(amount, currency, options),
    [currency],
  );
  return { currency, money };
}