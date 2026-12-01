import { useEffect, useState } from "react";
import { fetchAdminCatalog } from "@/api/admin-api";

type Link = { id: string; title: string };

/**
 * Footer "Our Core Services" list — the main categories exactly as set in the Admin dashboard
 * (live from the database, refreshed when the admin edits the catalog).
 */
export function CoreServicesLinks({ limit = 6 }: { limit?: number }) {
  const [links, setLinks] = useState<Link[]>([]);

  useEffect(() => {
    let ctrl: AbortController | null = null;
    const load = () => {
      ctrl?.abort();
      ctrl = new AbortController();
      fetchAdminCatalog(ctrl.signal)
        .then((catalog) => {
          const all = catalog.categories || [];
          setLinks(
            all
              .filter((c) => !c.parentId || !all.some((p) => p.id === c.parentId))
              .map((c) => ({ id: c.id, title: c.title })),
          );
        })
        .catch(() => {});
    };
    load();
    window.addEventListener("catalog-updated", load);
    return () => {
      ctrl?.abort();
      window.removeEventListener("catalog-updated", load);
    };
  }, []);

  return (
    <ul className="mt-5 space-y-3 text-xs font-semibold">
      {links.slice(0, limit).map((s) => (
        <li key={s.id}>
          <a
            href={`/services?category=${encodeURIComponent(s.id)}`}
            className="group flex items-center gap-1 text-slate-300 hover:text-emerald-400 transition-all duration-200"
          >
            <span className="h-1 w-1 rounded-full bg-emerald-400 scale-0 group-hover:scale-100 transition-transform duration-200 mr-1" />
            <span className="group-hover:translate-x-1.5 transition-transform duration-250">{s.title}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
