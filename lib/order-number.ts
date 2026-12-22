/** What the buyer sees for a purchase: the contract number, or the order number on old purchases. */
export function purchaseReference(purchaseId: string, contractNumber: string | null): string {
  return contractNumber ? `Contract ${contractNumber}` : `Order ${orderNumber(purchaseId)}`;
}

export function orderNumber(purchaseId: string): string {
  return `QB-${purchaseId.replaceAll("-", "").slice(0, 8).toUpperCase()}`;
}
