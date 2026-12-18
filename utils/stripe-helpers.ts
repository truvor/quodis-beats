export function formatAmountForDisplay(
  amount: number,
  currency: string,
): string {
  let numberFormat = new Intl.NumberFormat(["en-US"], {
    style: "currency",
    currency: currency,
    currencyDisplay: "symbol",
  });
  return numberFormat.format(amount);
}

export function formatAmountForStripe(
  amount: number,
  currency: string,
): number {
  let numberFormat = new Intl.NumberFormat(["en-US"], {
    style: "currency",
    currency: currency,
    currencyDisplay: "symbol",
  });
  const parts = numberFormat.formatToParts(amount);
  let zeroDecimalCurrency: boolean = true;
  for (let part of parts) {
    if (part.type === "decimal") {
      zeroDecimalCurrency = false;
    }
  }
  return zeroDecimalCurrency ? amount : Math.round(amount * 100);
}

/** Format an amount stored in the currency's smallest unit (cents), e.g. 2999 -> "$29.99". */
export function formatCents(cents: number, currency: string): string {
  const numberFormat = new Intl.NumberFormat("en-US", { style: "currency", currency });
  const digits = numberFormat.resolvedOptions().maximumFractionDigits ?? 2;
  return numberFormat.format(cents / 10 ** digits);
}
