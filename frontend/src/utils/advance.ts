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

export type LiveEntry = {
  id: string;
  paymentType?: string;
  price?: number;
  plans?: { name?: string; price?: number }[];
};

const slug = (s: string) => String(s || "").toLowerCase().trim().replace(/\s+/g, "-");

/**
 * Cart items keep the price and payment setting they had when they were added. Replace them with
 * the CURRENT values from the database (services + customized items), matching ids like the
 * server does: exact id or "<itemId>-<plan-name>", longest match wins. The price is only changed
 * when the exact plan (or the item itself) is found; anything unknown is left as it is.
 */
export function withLiveCatalog<T extends { id: string; price: number; paymentType?: string }>(
  cart: T[],
  entries: LiveEntry[],
): T[] {
  if (!entries.length) return cart;
  return cart.map((item) => {
    const id = String(item.id || "");
    let best: LiveEntry | null = null;
    for (const e of entries) {
      if (!e?.id) continue;
      if ((id === e.id || id.startsWith(`${e.id}-`)) && (!best || e.id.length > best.id.length)) best = e;
    }
    if (!best) return item;
    const next = { ...item, paymentType: best.paymentType || "full" };
    // custom-quote items are never charged from a stored price
    if (next.paymentType === "custom_quote" || next.paymentType === "quote") return next;
    const suffix = id === best.id ? "" : id.slice(best.id.length + 1);
    if (!suffix) {
      const p = Number(best.price);
      if (p > 0) next.price = p;
    } else {
      const plan = (best.plans || []).find(
        (pl) => pl?.name === suffix || slug(pl?.name || "") === slug(suffix) || String(pl?.name || "").toLowerCase() === suffix.toLowerCase(),
      );
      const p = Number(plan?.price);
      if (plan && p > 0) next.price = p;
    }
    return next;
  });
}

/** @deprecated kept for older imports — same as withLiveCatalog */
export const withLivePaymentTypes = withLiveCatalog;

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
