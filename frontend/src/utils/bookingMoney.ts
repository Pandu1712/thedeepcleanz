/**
 * One place that answers "how much is paid / still due / refunded" for a booking, used by the
 * admin dashboard, the customer's My Bookings page and the technician app so they always agree.
 *
 * It uses the amounts the server stores (amountPaid = advance paid online, balancePaid = later
 * online balance payments, refundAmount) — never a guess such as "25% of the total".
 */
export type BookingMoney = {
  total: number;
  /** money received for this booking (online, or "Paid In Full" marked by the admin for cash) */
  paid: number;
  /** still to be collected (0 for cancelled bookings) */
  due: number;
  /** money sent back to the customer after a cancellation */
  refunded: number;
  cancelled: boolean;
  fullyPaid: boolean;
};

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export function bookingMoney(b: any): BookingMoney {
  const total = Math.round(num(b?.total));
  const status = String(b?.paymentStatus || "");
  const cancelled = b?.jobStatus === "Cancelled";

  const markedFull = /paid in full|full amount/i.test(status);
  const stored = num(b?.amountPaid) + num(b?.balancePaid);
  let paid: number;
  if (markedFull) {
    paid = total;
  } else if (stored > 0) {
    paid = stored;
  } else {
    // older bookings saved before the amounts had their own columns: "Paid Advance (₹375) - …"
    const m = status.match(/\(₹\s*(\d+)\)/);
    paid = m && /paid|advance|deposit/i.test(status) && !/refund/i.test(status) ? parseInt(m[1], 10) : 0;
  }
  paid = Math.min(Math.round(paid), total);

  let refunded = Math.round(num(b?.refundAmount));
  if (!refunded && /refund/i.test(status)) {
    const m = status.match(/\(₹\s*(\d+)\)/);
    if (m) refunded = parseInt(m[1], 10);
  }

  const due = cancelled ? 0 : Math.max(0, total - paid);
  return { total, paid, due, refunded, cancelled, fullyPaid: !cancelled && total > 0 && paid >= total };
}

/** ₹ amount formatted the Indian way, e.g. ₹12,499 */
export const rupees = (n: number) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
