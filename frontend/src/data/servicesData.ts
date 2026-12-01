import imgInterior from "@/assets/service-interior.jpg";
import {
  Sparkles,
  Home as HomeIcon,
  ChefHat,
  Bath,
  Sofa,
  Armchair,
  Building2,
  Hotel,
  Refrigerator,
  Layers,
  BedDouble,
  Square,
  Droplets,
  Wrench,
  Car,
  Utensils,
} from "lucide-react";
import type { AdminCatalog, AdminCategory, AdminService, ServicePlan } from "@/api/admin-api";

export function getCategoryIcon(id: string) {
  const norm = (id || "").toLowerCase();
  const words = norm.split(/[\s\-_]+/);
  const hasWord = (w: string) => words.includes(w);

  if (hasWord("car") || norm.includes("car wash")) return Car;
  if (norm.includes("kitchen") || norm.includes("cook")) return ChefHat;
  if (
    norm.includes("washroom") ||
    norm.includes("bath") ||
    norm.includes("toilet") ||
    norm.includes("restroom")
  )
    return Bath;
  if (norm.includes("commercial") || norm.includes("office") || norm.includes("building"))
    return Building2;
  if (
    norm.includes("sofa") ||
    norm.includes("upholstery") ||
    norm.includes("furniture") ||
    norm.includes("chair") ||
    norm.includes("custom") ||
    norm.includes("package")
  )
    return Sofa;
  if (norm.includes("makhana") || norm.includes("food") || norm.includes("snack")) return Utensils;
  if (norm.includes("house") || norm.includes("home")) return HomeIcon;
  return Sparkles;
}

export interface CartItem {
  id: string;
  title: string;
  price: number;
  qty: number;
  img?: string;
  paymentType?: "full" | "deposit_25" | "deposit_50" | "free_advance" | string;
}

export function isCommercialService(service: { paymentType?: string } | null | undefined): boolean {
  if (!service) return false;
  // Decided only by the Admin dashboard setting (a custom-quote category is already applied
  // to its services by mergeAdminCatalog). No guessing from titles or ids.
  return service.paymentType === "custom_quote" || service.paymentType === "quote";
}

export const isCustomQuoteService = isCommercialService;

export type PrecautionItem = {
  title: string;
  description: string;
};

export type CatService = {
  id: string;
  title: string;
  desc: string;
  price: number;
  img: string;
  sub: string[];
  image?: string;
  plans?: ServicePlan[];
  disclaimer?: string;
  requirements?: string;
  paymentType?: "full" | "deposit_25" | "deposit_50" | "free_advance" | "custom_quote";
  precautions?: PrecautionItem[];
};

export type Category = {
  id: string;
  title: string;
  tagline?: string;
  emoji: string;
  image?: string;
  parentId?: string | null;
  includes?: string[];
  paymentType?: "fixed" | "custom_quote" | string;
  services: CatService[];
};

export type Service = CatService;

const SERVICE_ICONS: Record<string, any> = {
  house: HomeIcon,
  kitchen: ChefHat,
  bath: Bath,
  sofa: Sofa,
  furniture: Armchair,
  interior: Sparkles,
  balcony: Building2,
  office: Building2,
  hotel: Hotel,
  fridge: Refrigerator,
  carpet: Layers,
  mattress: BedDouble,
  glass: Square,
  floor: Droplets,
  tank: Droplets,
};

export function getServiceIcon(id: string) {
  return SERVICE_ICONS[id] || Wrench;
}

// Placeholder picture for a service/category that has no image set in the Admin dashboard.
// (Only a picture — never names, prices or descriptions; all real data comes from MySQL.)
export const PLACEHOLDER_IMAGE = imgInterior;

const isQuote = (v: unknown) => v === "custom_quote" || v === "quote";

// Old rows sometimes stored an image URL in the description / tagline column.
const looksLikeUrl = (v?: string | null) =>
  !!v && (v.startsWith("http://") || v.startsWith("https://") || v.includes("images?q="));

/**
 * Turns the database catalog (GET /api/catalog) into what the customer pages render.
 * Everything comes from the database: no built-in categories, services, prices or texts,
 * so whatever the admin creates / edits / deletes is exactly what customers see.
 */
export function mergeAdminCatalog(catalog?: AdminCatalog | null): Category[] {
  if (!catalog || !Array.isArray(catalog.categories)) return [];
  const allCats = catalog.categories;
  const allSvcs = Array.isArray(catalog.services) ? catalog.services : [];

  const catPaymentType = (c: AdminCategory): string => {
    const parent = c.parentId ? allCats.find((p) => p.id === c.parentId) : null;
    const quote =
      isQuote(c.paymentType) || isQuote((c as any).payment_type) ||
      (!!parent && (isQuote(parent.paymentType) || isQuote((parent as any).payment_type)));
    return quote ? "custom_quote" : c.paymentType || "fixed";
  };

  const toService = (s: AdminService, categoryIsQuote: boolean): CatService => {
    let image = s.image || "";
    let desc = s.description || "";
    if (looksLikeUrl(desc)) {
      if (!image) image = desc;
      desc = "";
    }
    const quote = isQuote(s.paymentType) || categoryIsQuote;
    return {
      id: s.id,
      title: s.title,
      desc,
      price: quote ? 0 : Number(s.price) || 0,
      img: image || PLACEHOLDER_IMAGE,
      sub: Array.isArray(s.includes) ? s.includes : [],
      image: image || undefined,
      plans: Array.isArray(s.plans) ? s.plans : [],
      disclaimer: s.disclaimer,
      requirements: s.requirements,
      paymentType: (quote ? "custom_quote" : s.paymentType || "full") as CatService["paymentType"],
      precautions: Array.isArray(s.precautions) ? s.precautions : [],
    };
  };

  return allCats.map((c) => {
    const paymentType = catPaymentType(c);
    const quote = paymentType === "custom_quote";
    let services = allSvcs.filter((s) => s.categoryId === c.id).map((s) => toService(s, quote));

    // A main category without its own services shows the services of its sub-categories
    if (services.length === 0) {
      const childIds = allCats.filter((child) => child.parentId === c.id).map((child) => child.id);
      if (childIds.length > 0) {
        services = allSvcs
          .filter((s) => childIds.includes(s.categoryId))
          .map((s) => {
            const child = allCats.find((x) => x.id === s.categoryId);
            return toService(s, quote || (!!child && catPaymentType(child) === "custom_quote"));
          });
      }
    }

    let image = c.image || "";
    let tagline = c.tagline || "";
    if (looksLikeUrl(tagline)) {
      if (!image) image = tagline;
      tagline = "";
    }

    return {
      id: c.id,
      title: c.title || "",
      tagline,
      emoji: c.emoji || "✨",
      // undefined when the admin set no image → each page picks its own matching artwork
      image: image || services[0]?.image || undefined,
      // a parent that no longer exists → treat as a main category
      parentId: c.parentId && allCats.some((p) => p.id === c.parentId) ? c.parentId : null,
      includes: Array.isArray(c.includes) ? c.includes : [],
      paymentType,
      services,
    };
  });
}
