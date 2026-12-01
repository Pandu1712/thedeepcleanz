import React, { useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Sparkles, ArrowRight } from "lucide-react";
import { type Category, getCategoryIcon } from "@/data/homeServicesData";

interface HomeCategoryCardsProps {
  categories: Category[];
  selectedCat: string;
  setSelectedCat: (catId: string) => void;
  activeSubCategory: string | null;
  setActiveSubCategory: (subId: string | null) => void;
  /** loading = first database load still running; error = it failed (show retry) */
  status?: "loading" | "ready" | "error";
  onRetry?: () => void;
}

// Artwork used ONLY when the admin has not set an image for a category (picked by the
// title the admin typed, never by a fixed id). Names/counts always come from the database.
function artFor(c: Category, kind: "photo" | "tile"): string {
  const t = (c.title || "").toLowerCase();
  if (/(commercial|office|hotel|construction|corporate)/.test(t)) {
    return kind === "tile" ? "/images/cat-3d-commercial.jpg" : "/images/commercial.jpg";
  }
  if (/(custom|package|sofa|room)/.test(t)) {
    return kind === "tile" ? "/images/cat-3d-sofa.jpg" : "/images/customized.jpg";
  }
  if (/(house|home|villa|flat|apartment|bhk)/.test(t)) {
    return kind === "tile" ? "/images/cat-3d-house.jpg" : "/images/full_house.jpg";
  }
  return "/images/service-interior.jpg";
}

export default function HomeCategoryCards({
  categories,
  selectedCat,
  setSelectedCat,
  activeSubCategory,
  setActiveSubCategory,
  status = "ready",
  onRetry,
}: HomeCategoryCardsProps) {
  const navigate = useNavigate();

  const parentCategoriesWithSubServices = useMemo(() => {
    return categories.filter((c) => !c.parentId);
  }, [categories]);

  return (
      <section
        id="categories"
        className="relative mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8 pt-4 sm:pt-8 pb-8 sm:pb-12 font-sans"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-6 sm:mb-8">
          <div className="max-w-xl text-left font-sans">
            <span className="text-[11px] uppercase tracking-[0.22em] text-[#C89B3C] font-black block mb-1">
              EXPLORE OPTIONS
            </span>
            <h2 className="font-sans text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-[#111827] leading-tight">
              All <span className="text-[#0B6B46]">Services</span>
            </h2>
            <p className="mt-2.5 text-xs sm:text-sm text-slate-500 font-medium leading-relaxed max-w-lg">
              Choose a category or sub-category package to explore all professional deep cleaning services.
            </p>
          </div>

          {/* Armchair scene banner graphic from mockup */}
          <div className="hidden md:block w-[220px] lg:w-[290px] shrink-0">
            <img
              src="/images/armchair-scene.jpg"
              alt="Luxury Living Room"
              className="w-full h-auto object-contain rounded-2xl select-none"
            />
          </div>
        </div>

        {status === "error" && parentCategoriesWithSubServices.length === 0 ? (
          <div className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-white p-8 text-center">
            <span className="mb-2 block text-2xl">📡</span>
            <h3 className="text-base font-bold text-[#111827]">Couldn’t load services</h3>
            <p className="mt-1 text-xs text-slate-500">Please check your internet connection and try again.</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 rounded-full bg-[#0B6B46] px-5 py-2 text-xs font-bold text-white hover:bg-[#095a3b]"
              >
                Try again
              </button>
            )}
          </div>
        ) : status === "loading" && parentCategoriesWithSubServices.length === 0 ? (
          <>
            {/* Loading skeletons (desktop + phone) */}
            <div className="mt-4 hidden grid-cols-3 gap-6 md:grid lg:gap-8">
              {[0, 1, 2].map((i) => (
                <div key={i} className="animate-pulse rounded-[22px] border border-slate-200/90 bg-white p-4">
                  <div className="h-52 rounded-2xl bg-slate-100" />
                  <div className="mt-5 h-5 w-2/3 rounded bg-slate-100" />
                  <div className="mt-6 h-4 w-1/3 rounded bg-slate-100" />
                </div>
              ))}
            </div>
            <div className="mx-auto flex max-w-[360px] flex-wrap justify-center gap-x-4 gap-y-6 px-4 pt-2 md:hidden">
              {[0, 1, 2].map((i) => (
                <div key={i} className="w-[148px] animate-pulse">
                  <div className="aspect-square rounded-3xl bg-slate-100" />
                  <div className="mx-auto mt-2 h-3 w-3/4 rounded bg-slate-100" />
                </div>
              ))}
            </div>
          </>
        ) : parentCategoriesWithSubServices.length === 0 ? (
          <div className="mx-auto max-w-md rounded-2xl border border-[#cb9f5a]/25 bg-white p-8 text-center">
            <span className="mb-2 block text-2xl">✨</span>
            <h3 className="text-base font-bold text-[#111827]">Services coming soon</h3>
            <p className="mt-1 text-xs text-slate-500">We’re updating our service list. Please check back shortly.</p>
          </div>
        ) : (
          <>
            {/* DESKTOP CATEGORY CARDS (hidden on mobile) — straight from the database */}
            <div className="mx-auto mt-4 hidden max-w-[1400px] md:block">
              <div className="grid grid-cols-1 items-stretch justify-center gap-6 md:grid-cols-3 lg:gap-8">
                {parentCategoriesWithSubServices.map((c) => {
                  const CategoryIcon = getCategoryIcon(c.title);
                  const serviceCount = c.services?.length || 0;
                  const image = c.image || artFor(c, "photo");
                  return (
                    <div
                      key={c.id}
                      onClick={() => navigate({ to: "/services", search: { category: c.id } })}
                      className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-[22px] border border-slate-200/90 bg-white p-3.5 text-left shadow-[0_4px_20px_rgba(0,0,0,0.04)] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl sm:p-4"
                    >
                      <div>
                        <div className="relative h-44 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-52 sm:rounded-2xl">
                          <img
                            src={image}
                            alt={c.title}
                            loading="lazy"
                            onError={(e) => {
                              const fallback = artFor(c, "photo");
                              if ((e.currentTarget as HTMLImageElement).src.endsWith(fallback)) return;
                              (e.currentTarget as HTMLImageElement).src = fallback;
                            }}
                            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                          />
                          {serviceCount > 0 && (
                            <span className="absolute left-3 top-3 rounded-full bg-[#0B6B46] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-xs sm:text-[11px]">
                              {serviceCount} {serviceCount === 1 ? "SERVICE" : "SERVICES"}
                            </span>
                          )}
                          <div className="absolute -bottom-2.5 left-3.5 z-10 flex h-10 w-10 items-center justify-center rounded-xl border border-slate-100 bg-white text-[#111827] shadow-md transition-colors duration-300 group-hover:bg-[#0B6B46] group-hover:text-white sm:h-11 sm:w-11">
                            <CategoryIcon className="h-5 w-5 stroke-[1.8]" />
                          </div>
                        </div>
                        <div className="mt-5 px-1">
                          <h3 className="font-sans text-lg font-bold leading-snug text-[#111827] transition-colors group-hover:text-[#0B6B46] sm:text-xl">
                            {c.title}
                          </h3>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 px-1 pt-3">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-[#C89B3C] transition-colors group-hover:text-[#A67C22] sm:text-sm">
                          View services <span className="transition-transform group-hover:translate-x-1">→</span>
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">EXPLORE —</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* MOBILE CATEGORY TILES — same database list as desktop */}
            <div className="mx-auto block max-w-[360px] px-4 pb-2 pt-2 md:hidden">
              <div className="flex flex-wrap items-start justify-center gap-x-4 gap-y-6">
                {parentCategoriesWithSubServices.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => navigate({ to: "/services", search: { category: c.id } })}
                    className="group flex w-[148px] cursor-pointer flex-col items-center text-center transition-transform active:scale-95"
                  >
                    <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-3xl border border-[#EBE5D3] bg-[#FAF7EE] p-2.5 shadow-xs">
                      <img
                        src={c.image || artFor(c, "tile")}
                        alt={c.title}
                        loading="lazy"
                        onError={(e) => {
                          const fallback = artFor(c, "tile");
                          if ((e.currentTarget as HTMLImageElement).src.endsWith(fallback)) return;
                          (e.currentTarget as HTMLImageElement).src = fallback;
                        }}
                        className={`h-full w-full rounded-2xl transition-transform group-hover:scale-105 ${c.image ? "object-cover" : "object-contain"}`}
                      />
                    </div>
                    <h3 className="mt-2 text-[13px] font-bold leading-snug text-slate-900">{c.title}</h3>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </section>

  );
}
