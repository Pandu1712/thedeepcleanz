import { useEffect, useMemo, useState } from "react";
import { fetchAdminCatalog, fetchCustomizedServices } from "@/api/admin-api";
import { withLivePaymentTypes } from "@/utils/advance";

type Entry = { id: string; paymentType?: string };

/**
 * Returns the cart with each item's CURRENT "Amount paid online" setting from the database,
 * refreshed live when the admin edits services or customized items.
 */
export function useLivePaymentTypes<T extends { id: string; paymentType?: string }>(cart: T[]): T[] {
  const [entries, setEntries] = useState<Entry[]>([]);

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
        const list: Entry[] = [
          ...((catalog?.services || []) as Entry[]),
          ...((customized || []) as Entry[]),
        ].map((e) => ({ id: e.id, paymentType: e.paymentType }));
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

  return useMemo(() => withLivePaymentTypes(cart, entries), [cart, entries]);
}
