export function orderNumber(purchaseId: string): string {
  return `QB-${purchaseId.replaceAll("-", "").slice(0, 8).toUpperCase()}`;
}
