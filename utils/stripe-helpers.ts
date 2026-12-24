/** Format an amount stored in the currency's smallest unit (cents), e.g. 2999 -> "$29.99". */
export function formatCents(cents: number, currency: string): string {
  const numberFormat = new Intl.NumberFormat("en-US", { style: "currency", currency });
  const digits = numberFormat.resolvedOptions().maximumFractionDigits ?? 2;
  return numberFormat.format(cents / 10 ** digits);
}
