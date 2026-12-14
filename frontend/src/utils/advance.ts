/**
 * Online advance at booking, from each item's "Amount paid online" setting in the Admin
 * dashboard (100% / 50% / 25% / ₹0). Coupon or wallet discounts reduce it in the same proportion.
 * The server checks the payment with exactly this calculation.
 */
export function advanceFraction(paymentType?: string): number {
  switch (paymentType) {
    case "deposit_25":
      return 0.25;
    case "deposit_50":
      return 0.5;
    case "free_advance":
    case "custom_quote":
    case "quote":
      return 0;
    default:
      return 1; // "full" (and older cart items saved without a setting)
  }
}

type Entry = { id: string; paymentType?: string };

/**
 * Cart items keep the payment setting they had when added. Replace it with the CURRENT one from
 * the database (services + customized items), matching ids like the server does: exact id or
 * "<serviceId>-<plan>", longest match wins. Unknown items keep what they have.
 */
export function withLivePaymentTypes<T extends { id: string; paymentType?: string }>(cart: T[], entries: Entry[]): T[] {
  if (!entries.length) return cart;
  return cart.map((item) => {
    const id = String(item.id || "");
    let best: Entry | null = null;
    for (const e of entries) {
      if (!e?.id) continue;
      if ((id === e.id || id.startsWith(`${e.id}-`)) && (!best || e.id.length > best.id.length)) best = e;
    }
    return best ? { ...item, paymentType: best.paymentType || "full" } : item;
  });
}

export function onlineAdvance(
  cart: { price: number; qty: number; paymentType?: string }[],
  itemTotal: number,
  grandTotal: number,
): number {
  if (!(grandTotal > 0) || !(itemTotal > 0)) return 0;
  const base = cart.reduce(
    (sum, i) => sum + (Number(i.price) || 0) * (Number(i.qty) || 1) * advanceFraction(i.paymentType),
    0,
  );
  // grandTotal / itemTotal: below 1 after a coupon or wallet, above 1 when a platform fee is added
  return Math.min(grandTotal, Math.round(base * (grandTotal / itemTotal)));
}
