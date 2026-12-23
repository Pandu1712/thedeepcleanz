import { useEffect, useMemo, useState } from "react";
import { fetchAdminCatalog, fetchCustomizedServices } from "@/api/admin-api";
import { withLiveCatalog, type LiveEntry } from "@/utils/advance";

/**
 * Returns the cart with each item's CURRENT price and "Amount paid online" setting from the
 * database, refreshed live when the admin edits services or customized items. Items added to the
 * cart before an admin price change are shown and charged at the new price.
 */
export function useLivePaymentTypes<T extends { id: string; price: number; paymentType?: string }>(cart: T[]): T[] {
  const [entries, setEntries] = useState<LiveEntry[]>([]);

  useEffect(() => {
    let ctrl: AbortController | null = null;
    const load = () => {
      ctrl?.abort();
      ctrl = new AbortController();
      const signal = ctrl.signal;
      Promise.all([
        fetchAdminCatalog(signal).catch(() => null),
        fetchCustomizedServices(signal).catch(() => null),
      ]).then(([catalog, customized]) => {
        if (signal.aborted) return;
        // a custom-quote service is never charged from its stored price
        const list: LiveEntry[] = [
          ...((catalog?.services || []) as LiveEntry[]),
          ...((customized || []) as LiveEntry[]),
        ].map((e) => ({ id: e.id, paymentType: e.paymentType, price: Number(e.price) || 0, plans: e.plans || [] }));
        if (list.length) setEntries(list);
      });
    };
    load();
    window.addEventListener("catalog-updated", load);
    return () => {
      ctrl?.abort();
      window.removeEventListener("catalog-updated", load);
    };
  }, []);

  return useMemo(() => withLiveCatalog(cart, entries), [cart, entries]);
}
