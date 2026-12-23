import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";
import { bookingMoney, rupees } from "@/utils/bookingMoney";
import {
  Sparkles,
  X,
  ShoppingCart,
  Phone,
  Mail,
  MapPin,
  Star,
  Shield,
  Clock,
  Leaf,
  Wallet,
  Wrench,
  Users,
  CheckCircle2,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  Calendar,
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
  Wind,
  Lock,
  Edit3,
  Save,
  Search,
  Heart,
  ArrowUp,
  MessageCircle,
  RefreshCw,
  LogOut,
  LayoutDashboard,
  Check,
  ArrowLeft,
  Menu,
  Gift,
  UserCheck,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  CalendarOff,
  UserPlus,
  Receipt,
  CreditCard,
  AlertTriangle,
  CheckCircle,
  Activity,
  Navigation,
  Radio,
  Briefcase,
  ExternalLink,
  KeyRound,
  ShieldCheck,
  ChevronDown,
  Folder,
  FolderOpen,
  Info,
  ImageIcon,
  IndianRupee,
  ClipboardList,
  CornerDownRight,
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import { MessageSquare as InquiryIcon } from "lucide-react";
import { AdminInquiriesPanel } from "@/components/admin/AdminInquiriesPanel";
import { fetchAdminCatalogStrict, fetchCustomizedServicesStrict, fetchRecentTransformationsStrict, fetchBlockedDatesStrict, fetchSettings, getAuthHeaders, todayLocalStr, toLocalDateStr, fetchInquiries,
  fetchAdminCatalog,
  fetchBookings,
  fetchUsers,
  deleteBooking,
  createCategory,
  updateCategory,
  deleteCategory,
  reorderCategories,
  createService,
  updateService,
  deleteService,
  fetchCustomizedServices,
  createCustomizedService,
  updateCustomizedService,
  deleteCustomizedService,
  ADMIN_API_URL,
  fetchCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  fetchTechnicians,
  createTechnician,
  updateTechnician,
  deleteTechnician,
  updateBookingTechnician,
  updateBookingJobStatus,
  rescheduleBooking,
  fetchRescheduleLogs,
  fetchAdmins,
  sendAdminSettingsOtp,
  registerAdmin,
  updateAdminDetails,
  deleteAdmin,
  fetchRecentTransformations,
  addRecentTransformation,
  updateRecentTransformation,
  deleteRecentTransformation,
  fetchBlockedDates,
  addBlockedDate,
  deleteBlockedDate,
  postAdminBooking,
  fetchBookedSlots,
  normalizeTimeSlot,
  STANDARD_TIME_SLOTS,
  isSlotInPast,
  areAllSlotsPassedToday,
  getFirstAvailableSlot,
  type BlockedDate,
  type RecentTransformation,
  type AdminCategory,
  type AdminService,
  type AdminCustomizedService,
  type AdminCoupon,
  type AdminTechnician,
} from "@/api/admin-api";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin Management Dashboard | TheDeep CleanerZ" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminDashboardRoute,
});

const EMOJI_OPTIONS = [
  "🏠",
  "🛋️",
  "🏢",
  "🏨",
  "🧹",
  "✨",
  "🛁",
  "🍳",
  "🪟",
  "🛏️",
  "🚿",
  "🪴",
  "🧼",
  "🚗",
  "🧴",
];

const ADMIN_TIME_SLOTS = STANDARD_TIME_SLOTS;

function AdminDashboardRoute() {
  const navigate = useNavigate();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  // Admin Login States (Email + OTP directly inside /admin)
  const [adminEmail, setAdminEmail] = useState("thedeepcleanerz.info@gmail.com");
  const [adminOtpCode, setAdminOtpCode] = useState("");
  const [adminOtpSent, setAdminOtpSent] = useState(false);
  const [adminOtpTimer, setAdminOtpTimer] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  // Check session storage on mount
  useEffect(() => {
    // A real admin token is required (the old "admin_authenticated" flag alone is not enough)
    const hasToken = !!(sessionStorage.getItem("admin_token") || localStorage.getItem("admin_token"));
    const authed =
      hasToken &&
      (sessionStorage.getItem("admin_authenticated") === "true" ||
        localStorage.getItem("admin_authenticated") === "true");
    setIsAuthenticated(authed);
  }, []);

  // Expired/invalid admin token (e.g. server secret changed, 7-day expiry): show the login
  // screen with a clear message instead of every action failing with "server failed".
  useEffect(() => {
    const onExpired = () => {
      if (!(sessionStorage.getItem("admin_token") || localStorage.getItem("admin_token"))) return;
      ["admin_authenticated", "admin_token", "admin_profile", "user_role"].forEach((k) => {
        sessionStorage.removeItem(k);
        localStorage.removeItem(k);
      });
      setIsAuthenticated(false);
      toast.error("Your admin session has expired. Please log in again.", { id: "admin-session-expired" });
    };
    window.addEventListener("portal-session-expired", onExpired);
    return () => window.removeEventListener("portal-session-expired", onExpired);
  }, []);

  // Admin OTP Timer countdown
  useEffect(() => {
    if (adminOtpTimer > 0) {
      const timer = setTimeout(() => setAdminOtpTimer((t) => t - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [adminOtpTimer]);

  const handleLogout = () => {
    setIsAuthenticated(false);
    sessionStorage.removeItem("admin_authenticated");
    sessionStorage.removeItem("admin_token");
    sessionStorage.removeItem("admin_profile");
    sessionStorage.removeItem("user_role");
    localStorage.removeItem("admin_authenticated");
    localStorage.removeItem("admin_token");
    localStorage.removeItem("admin_profile");
    localStorage.removeItem("user_role");
    toast.success("Logged out successfully.");
  };

  // 1. Send Admin Login OTP via Email, WhatsApp & Server Console
  const handleSendAdminOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError("");

    const cleanEmail = adminEmail.trim().toLowerCase();
    if (!cleanEmail) {
      setError("Please enter your registered admin email address.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`${ADMIN_API_URL}/api/auth/admin-otp/send`, {
        method: "POST",
        headers: getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(data?.error || "Could not dispatch verification code to admin email.");
      }

      setAdminOtpSent(true);
      setAdminOtpTimer(45);
      toast.success(`6-digit admin OTP sent to ${cleanEmail}!`, { icon: "📨" });
    } catch (err: any) {
      setError(err.message || "Failed to send admin verification code.");
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Verify Admin Email OTP and Log In directly
  const handleVerifyAdminOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const cleanOtp = adminOtpCode.replace(/\D/g, "");
    if (!cleanOtp || cleanOtp.length < 6) {
      setError("Please enter the complete 6-digit verification code.");
      return;
    }

    setIsLoading(true);
    const cleanEmail = adminEmail.trim().toLowerCase();
    try {
      let verified = false;
      let token = "";
      let adminUser: any = null;

      try {
        const res = await fetch(`${ADMIN_API_URL}/api/auth/admin-otp/verify`, {
          method: "POST",
          headers: getAuthHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ email: cleanEmail, otp: cleanOtp }),
        });
        const data = await res.json().catch(() => null);

        if (res.ok && data?.ok && data?.token) {
          verified = true;
          token = data.token;
          adminUser = data.user;
        } else {
          throw new Error(data?.error || "Incorrect admin verification code. Please check your email.");
        }
      } catch (e: any) {
        throw new Error(e?.message || "Could not reach the server. Please try again.");
      }

      if (verified) {
        const finalUser = adminUser;
        const finalToken = token;

        // The admin session is kept separate from the customer session (auth_token),
        // so customer pages never run with admin privileges and vice versa.
        sessionStorage.setItem("admin_authenticated", "true");
        sessionStorage.setItem("user_role", "admin");
        sessionStorage.setItem("admin_token", finalToken);
        sessionStorage.setItem("admin_profile", JSON.stringify(finalUser));

        localStorage.setItem("admin_authenticated", "true");
        localStorage.setItem("user_role", "admin");
        localStorage.setItem("admin_token", finalToken);
        localStorage.setItem("admin_profile", JSON.stringify(finalUser));

        window.dispatchEvent(new Event("auth-state-change"));
        window.dispatchEvent(new Event("storage"));

        toast.success("Welcome back, Administrator! 👑", { icon: "👑" });
        setIsAuthenticated(true);
        return;
      }

      throw new Error("Incorrect admin verification code. Please check your email.");
    } catch (err: any) {
      setError(err.message || "Failed to verify admin OTP.");
    } finally {
      setIsLoading(false);
    }
  };

  // Initial check spinner
  if (isAuthenticated === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#001c17] text-white font-sans">
        <div className="flex flex-col items-center text-center">
          <span className="h-10 w-10 animate-spin rounded-full border-4 border-[#C89B3C] border-t-transparent mb-4" />
          <p className="text-sm text-cream/70 font-sans">Verifying administrator access...</p>
        </div>
      </div>
    );
  }

  // Not authenticated? Show the luxury Admin Email + OTP login directly at /admin!
  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen text-white font-sans overflow-hidden bg-navy relative">
        {/* Background Ambience */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-[#007A48]/20 blur-[120px]" />
          <div className="absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-[#C89B3C]/15 blur-[120px]" />
        </div>

        {/* Left Column: Visual Luxe Brand Panel */}
        <div
          className="hidden md:flex md:w-1/2 relative flex-col justify-between p-12 overflow-hidden bg-cover bg-center"
          style={{ backgroundImage: "url('/images/login-bg.png')" }}
        >
          <div className="absolute inset-0 bg-gradient-to-tr from-navy via-navy/95 to-navy/70 opacity-95" />
          <div className="absolute inset-0 noise-overlay opacity-20" />

          {/* Top brand header */}
          <div className="relative z-10 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 border border-white/20 backdrop-blur-md shadow-inner">
              <Sparkles className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <span className="font-display text-lg font-black tracking-wide text-cream">
                TheDeep CleanerZ
              </span>
              <span className="block text-[9px] font-extrabold uppercase tracking-[0.25em] text-[#C89B3C]">
                Professional Deep Cleaning
              </span>
            </div>
          </div>

          {/* Central luxury message */}
          <div className="relative z-10 max-w-md my-auto space-y-6">
            <span className="inline-block text-[9px] font-extrabold uppercase tracking-[0.3em] text-emerald-300 bg-emerald-500/15 px-3.5 py-1.5 rounded-full border border-emerald-500/30">
              ⚡ 1-Click Instant OTP Login
            </span>
            <h1 className="font-display text-4xl lg:text-5xl font-black leading-[1.1] text-cream">
              Admin Access. <br />
              <span className="text-[#C89B3C] underline decoration-emerald-400 decoration-wavy decoration-2">
                Just Email &amp; OTP.
              </span>
            </h1>
            <p className="text-xs text-cream/80 leading-relaxed font-medium">
              Access full business analytics, customer bookings, technician dispatching, and pricing controls with one-time email OTP verification.
            </p>

            {/* Quality features */}
            <div className="space-y-3 pt-2">
              {[
                "Real Carrier SMS & Email OTP Verification",
                "Instant Access to Booking History & Tracking",
                "Hospital-Grade Eco Cleaners & 5-Star Staff",
              ].map((text, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <div className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 border border-emerald-500/40">
                    <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                  </div>
                  <span className="text-xs font-bold text-cream/90">{text}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom footer note */}
          <div className="relative z-10 text-[10px] text-cream/50 font-bold uppercase tracking-widest flex items-center justify-between">
            <span>&copy; {new Date().getFullYear()} TheDeep CleanerZ.</span>
            <span className="text-emerald-400/80">Guntur &amp; Andhra Pradesh</span>
          </div>
        </div>

        {/* Right Column: Interaction Form Card */}
        <div className="w-full md:w-1/2 flex flex-col justify-center items-center p-6 sm:p-12 bg-[#001c17] relative">
          <div className="absolute inset-0 bg-[radial-gradient(#007A48_0.08_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none opacity-20" />
          <div className="absolute h-96 w-96 rounded-full bg-[#007A48]/15 blur-3xl pointer-events-none" />

          <div className="relative w-full max-w-md overflow-hidden rounded-3xl glass-dark p-7 sm:p-10 shadow-2xl border border-emerald-800/40 text-white animate-fade-up">
            <Link
              to="/"
              search={{ category: undefined, cart: undefined }}
              className="inline-flex items-center gap-2 text-xs font-bold text-cream/60 hover:text-emerald-400 transition-colors mb-6 group"
            >
              <ArrowLeft className="h-3.5 w-3.5 group-hover:-translate-x-0.5 transition-transform" />
              Back to Home
            </Link>

            {/* Card Header */}
            <div className="mb-6">
              <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-cream flex items-center gap-2.5">
                {adminOtpSent ? (
                  <>
                    <KeyRound className="h-6 w-6 text-[#C89B3C]" />
                    Verify Admin OTP
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-6 w-6 text-[#C89B3C]" />
                    Admin Portal
                  </>
                )}
              </h2>
              <p className="mt-1.5 text-xs font-semibold text-emerald-400/90">
                {adminOtpSent
                  ? `Enter the 6-digit verification code sent to ${adminEmail}`
                  : "Sign in with registered admin email & instant OTP (No password needed)."}
              </p>
            </div>

            {/* Error Banner */}
            {error && (
              <div className="mb-5 rounded-2xl bg-rose-500/15 border border-rose-500/30 p-3.5 text-xs font-semibold text-rose-300 animate-fade-in text-center font-sans">
                {error}
              </div>
            )}

            {!adminOtpSent ? (
              // Step 1: Admin Email Input Form
              <form onSubmit={handleSendAdminOtp} className="space-y-4 font-sans animate-fade-in">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-cream/70 flex items-center gap-1.5 mb-1.5">
                    <Mail className="h-3.5 w-3.5 text-[#C89B3C]" />
                    Admin Email Address <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="thedeepcleanerz.info@gmail.com"
                    className="w-full rounded-xl border border-emerald-800/50 bg-black/40 px-4 py-3 text-xs text-white placeholder:text-slate-500 outline-none focus:border-[#C89B3C] focus:ring-1 focus:ring-[#C89B3C] transition-all font-semibold font-mono"
                  />
                  <p className="text-[10px] text-cream/50 mt-1.5 font-medium">
                    A 6-digit verification code will be sent to your admin email &amp; WhatsApp.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || !adminEmail.trim()}
                  className="w-full rounded-xl bg-gradient-to-r from-[#C89B3C] to-amber-500 hover:from-amber-400 hover:to-[#C89B3C] py-3.5 text-xs font-black text-navy shadow-lg active:scale-[0.98] transition-all cursor-pointer font-sans uppercase tracking-wider mt-2 flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin text-navy" />
                      <span>Sending Admin OTP...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4 text-navy" />
                      <span>Send Admin Login OTP</span>
                    </>
                  )}
                </button>
              </form>
            ) : (
              // Step 2: 6-Digit Admin Verification Code
              <form onSubmit={handleVerifyAdminOtp} className="space-y-4 font-sans animate-fade-in">
                <div className="bg-amber-950/40 border border-amber-800/50 rounded-2xl p-3.5 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-cream/60 block">
                      Admin Email
                    </span>
                    <span className="text-xs font-bold text-white font-mono truncate max-w-[200px] block">
                      {adminEmail}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAdminOtpSent(false);
                      setAdminOtpCode("");
                      setError("");
                    }}
                    className="text-[10px] text-[#C89B3C] hover:underline font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="h-3 w-3" />
                    <span>Change</span>
                  </button>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-cream/70 flex items-center gap-1.5 mb-1.5">
                    <KeyRound className="h-3.5 w-3.5 text-[#C89B3C]" />
                    6-Digit Admin Verification Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={adminOtpCode}
                    onChange={(e) => setAdminOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="• • • • • •"
                    autoFocus
                    className="w-full text-center tracking-[0.5em] text-xl font-black rounded-xl border border-[#C89B3C]/50 bg-black/40 px-4 py-3.5 text-[#C89B3C] placeholder:text-slate-650 outline-none focus:border-[#C89B3C] focus:ring-1 focus:ring-[#C89B3C] transition-all font-mono"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading || adminOtpCode.length < 6}
                  className="w-full rounded-xl bg-gradient-to-r from-[#C89B3C] to-amber-500 hover:from-amber-400 hover:to-[#C89B3C] py-3.5 text-xs font-black text-navy shadow-lg active:scale-[0.98] transition-all cursor-pointer font-sans uppercase tracking-wider mt-2 flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin text-navy" />
                      <span>Verifying Admin Code...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-navy" />
                      <span>Verify &amp; Enter Dashboard</span>
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between pt-2">
                  {adminOtpTimer > 0 ? (
                    <span className="text-[11px] text-cream/50 font-medium">
                      Resend code in <strong className="text-white">{adminOtpTimer}s</strong>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSendAdminOtp()}
                      disabled={isLoading}
                      className="text-xs text-[#C89B3C] hover:text-amber-300 font-bold underline cursor-pointer disabled:opacity-50"
                    >
                      Resend OTP Code
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setAdminOtpSent(false);
                      setAdminOtpCode("");
                      setError("");
                    }}
                    className="text-[11px] text-cream/50 hover:text-white font-medium cursor-pointer"
                  >
                    Back to Email
                  </button>
                </div>
              </form>
            )}

            {/* Card Footer Security Badge */}
            <div className="mt-8 pt-4 border-t border-emerald-800/30 text-center">
              <div className="flex justify-center items-center gap-1.5 text-[9px] text-cream/40 font-bold uppercase tracking-wider">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span>Secure 256-Bit Encrypted Admin Portal</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return <AdminConsole onLogout={handleLogout} />;
}

type TabType =
  | "dashboard"
  | "categories"
  | "services"
  | "customized"
  | "bookings"
  | "calendar"
  | "blocked-dates"
  | "users"
  | "inquiries"
  | "coupons"
  | "technicians"
  | "reschedules"
  | "admins"
  | "transformations";

function AdminConsole({ onLogout }: { onLogout: () => void }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTabState] = useState<TabType>(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const tabFromUrl = urlParams.get("tab") as TabType;
      if (tabFromUrl) return tabFromUrl;
      const saved = sessionStorage.getItem("admin_active_tab") as TabType;
      if (saved) return saved;
    }
    return "dashboard";
  });

  const setActiveTab = (tab: TabType) => {
    setActiveTabState(tab);
    if (typeof window !== "undefined") {
      sessionStorage.setItem("admin_active_tab", tab);
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.replaceState({}, "", url.toString());
    }
  };
  const [searchQuery, setSearchQuery] = useState("");
  const [syncTime, setSyncTime] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Database states
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [services, setServices] = useState<AdminService[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [newInquiryCount, setNewInquiryCount] = useState(0);
  useEffect(() => {
    // Badge count of unanswered inquiries in the sidebar — refreshed live when a customer
    // sends a new inquiry / quote request or an admin changes one
    const loadCount = () =>
      fetchInquiries()
        .then((list) =>
          setNewInquiryCount(
            list.filter((i) => !["contacted", "resolved"].includes(String(i.status || "").toLowerCase())).length,
          ),
        )
        .catch(() => {});
    loadCount();
    window.addEventListener("bookings-updated", loadCount);
    return () => window.removeEventListener("bookings-updated", loadCount);
  }, []);
  const [customizedServices, setCustomizedServices] = useState<AdminCustomizedService[]>([]);
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [technicians, setTechnicians] = useState<AdminTechnician[]>([]);
  const [blockedDatesList, setBlockedDatesList] = useState<BlockedDate[]>([]);

  // Date Block management states
  const [blockDateInput, setBlockDateInput] = useState("");
  const [blockReasonInput, setBlockReasonInput] = useState("");
  const [isSavingBlockDate, setIsSavingBlockDate] = useState(false);

  // Manual / Offline Booking & Slot Lock States
  const [manualBookingModalOpen, setManualBookingModalOpen] = useState(false);
  const [isSubmittingManualBooking, setIsSubmittingManualBooking] = useState(false);
  const [mbCustomerName, setMbCustomerName] = useState("");
  const [mbCustomerPhone, setMbCustomerPhone] = useState("");
  const [mbCustomerEmail, setMbCustomerEmail] = useState("");
  const [mbAddress, setMbAddress] = useState("");
  const [mbLandmark, setMbLandmark] = useState("");
  const [mbCity, setMbCity] = useState("Guntur");
  const [mbPincode, setMbPincode] = useState("522002");
  const [mbBookingSource, setMbBookingSource] = useState<"Phone Call" | "WhatsApp" | "Walk-in" | "Admin Direct">("Phone Call");
  const [mbDate, setMbDate] = useState(() => {
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    if (areAllSlotsPassedToday(todayStr, 0)) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      return `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
    }
    return todayStr;
  });
  const [mbTime, setMbTime] = useState("");
  const [mbServiceMode, setMbServiceMode] = useState<"catalog" | "custom">("catalog");
  const [mbSelectedServiceId, setMbSelectedServiceId] = useState("");
  const [mbSelectedPlanName, setMbSelectedPlanName] = useState("");
  const [mbCustomTitle, setMbCustomTitle] = useState("");
  const [mbPrice, setMbPrice] = useState<number>(1499);
  const [mbQty, setMbQty] = useState<number>(1);
  const [mbPaymentStatus, setMbPaymentStatus] = useState<"Paid In Full" | "Deposit Paid (25%)" | "Pending COD" | "Comp / Free">("Paid In Full");
  const [mbPaymentMode, setMbPaymentMode] = useState<"Cash" | "UPI / GPay / PhonePe" | "Bank Transfer" | "Pending Collection">("UPI / GPay / PhonePe");
  const [mbPaymentRef, setMbPaymentRef] = useState("");
  const [mbTechnicianId, setMbTechnicianId] = useState("");
  const [mbNotes, setMbNotes] = useState("");
  const [mbBookedSlotsOnDate, setMbBookedSlotsOnDate] = useState<string[]>([]);
  const [mbLoadingSlots, setMbLoadingSlots] = useState(false);

  // Reschedule states
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [rescheduleBookingId, setRescheduleBookingId] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("");
  const [rescheduleLogsList, setRescheduleLogsList] = useState<any[]>([]);

  // Admin settings states
  const [admins, setAdmins] = useState<any[]>([]);
  const [adminName, setAdminName] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [selectedAdminEmail, setSelectedAdminEmail] = useState("");
  const [isEditingAdmin, setIsEditingAdmin] = useState(false);
  const [adminOtpCode, setAdminOtpCode] = useState("");
  const [showAdminOtpModal, setShowAdminOtpModal] = useState(false);
  const [pendingAdminAction, setPendingAdminAction] = useState<"register" | "update">("register");
  const [otpTargetEmail, setOtpTargetEmail] = useState("");
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [admTravelRate, setAdmTravelRate] = useState<number>(10);
  const [admFreeRadius, setAdmFreeRadius] = useState<number>(5);
  const [admReferralReward, setAdmReferralReward] = useState<number>(200);
  const [admReferralEnabled, setAdmReferralEnabled] = useState<boolean>(true);
  const [admPromoText, setAdmPromoText] = useState("Exclusive Privilege: Enjoy Flat 20% OFF on your first booking — apply code");
  const [admPromoCode, setAdmPromoCode] = useState("CLEAN20");
  const [admWhatsappEnabled, setAdmWhatsappEnabled] = useState<boolean>(true);
  const [admWhatsappPhone, setAdmWhatsappPhone] = useState<string>("919154351636");
  const [admWhatsappApiKey, setAdmWhatsappApiKey] = useState<string>("");
  const [isSendingTestWhatsapp, setIsSendingTestWhatsapp] = useState<boolean>(false);

  // User Edit Wallet State
  const [walletEditUserId, setWalletEditUserId] = useState<string | null>(null);
  const [walletEditAmount, setWalletEditAmount] = useState<string>("");
  const [walletEditLoading, setWalletEditLoading] = useState(false);

  // Recent Transformations states
  const [transformations, setTransformations] = useState<RecentTransformation[]>([]);
  const [transTitle, setTransTitle] = useState("");
  const [transLocation, setTransLocation] = useState("");
  const [transBeforeImage, setTransBeforeImage] = useState("");
  const [transAfterImage, setTransAfterImage] = useState("");
  const [selectedTransId, setSelectedTransId] = useState("");
  const [isEditingTrans, setIsEditingTrans] = useState(false);
  const [transBeforeImageInputMode, setTransBeforeImageInputMode] = useState<"url" | "file">("file");
  const [transAfterImageInputMode, setTransAfterImageInputMode] = useState<"url" | "file">("file");
  const [isUploadingBeforeImage, setIsUploadingBeforeImage] = useState(false);
  const [isUploadingAfterImage, setIsUploadingAfterImage] = useState(false);

  // Technician Editor Draft states
  const [activeTechnicianId, setActiveTechnicianId] = useState("");
  const [techName, setTechName] = useState("");
  const [techPhone, setTechPhone] = useState("");
  const [techEmail, setTechEmail] = useState("");
  const [techSpecialty, setTechSpecialty] = useState("");
  const [techStatus, setTechStatus] = useState("Active");
  const [techPassword, setTechPassword] = useState("");
  const [showTechPassword, setShowTechPassword] = useState(false);

  // Coupon Editor Draft states
  const [activeCouponCode, setActiveCouponCode] = useState("");
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponMinAmount, setCouponMinAmount] = useState(0);
  const [couponExpiryDate, setCouponExpiryDate] = useState("");
  const [couponIsActive, setCouponIsActive] = useState(1);

  // Category Editor Draft states
  const [activeCategoryId, setActiveCategoryId] = useState("");
  const [catTitle, setCatTitle] = useState("");
  const [catTagline, setCatTagline] = useState("");
  const [catEmoji, setCatEmoji] = useState("🏠");
  const [catImage, setCatImage] = useState("");
  const [catParentId, setCatParentId] = useState("");
  const [catIncludes, setCatIncludes] = useState("");
  const [catIncList, setCatIncList] = useState<string[]>([]);
  const [editingCatIncIdx, setEditingCatIncIdx] = useState<number | null>(null);
  const [editCatIncVal, setEditCatIncVal] = useState("");
  const [categorySubTab, setCategorySubTab] = useState<"main" | "sub">("main");
  const [catPricingMode, setCatPricingMode] = useState<"fixed" | "custom_quote">("fixed");
  const [imageInputMode, setImageInputMode] = useState<"url" | "upload">("url");
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [catSearch, setCatSearch] = useState("");
  const [svcSearch, setSvcSearch] = useState("");
  const [svcIncEditIdx, setSvcIncEditIdx] = useState<number | null>(null);
  const [svcIncEditVal, setSvcIncEditVal] = useState("");
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [customizedSearch, setCustomizedSearch] = useState("");
  // Which main-category card is opened in the Categories / Services tabs ("" = none)
  const [openCatGroup, setOpenCatGroup] = useState("");
  const [openSvcGroup, setOpenSvcGroup] = useState("");

  // Customized Clean states
  const [activeCustomizedId, setActiveCustomizedId] = useState("");
  const [customizedTitle, setCustomizedTitle] = useState("");
  const [customizedPrice, setCustomizedPrice] = useState(0);
  const [customizedImage, setCustomizedImage] = useState("");
  const [customizedImageInputMode, setCustomizedImageInputMode] = useState<"url" | "upload">("url");
  const [isUploadingCustomizedImage, setIsUploadingCustomizedImage] = useState(false);
  const [customizedPlans, setCustomizedPlans] = useState<any[]>([]);
  const [customizedPaymentType, setCustomizedPaymentType] = useState<"full" | "deposit_25" | "deposit_50" | "free_advance">("full");

  // Service Editor Draft states
  const [activeServiceId, setActiveServiceId] = useState("");
  const [svcCatId, setSvcCatId] = useState("");
  const [svcTitle, setSvcTitle] = useState("");
  const [svcPrice, setSvcPrice] = useState(0);
  const [svcDesc, setSvcDesc] = useState("");
  const [svcIncludes, setSvcIncludes] = useState("");
  const [svcIncList, setSvcIncList] = useState<string[]>([]);
  const [svcImage, setSvcImage] = useState("");
  const [svcImageInputMode, setSvcImageInputMode] = useState<"url" | "upload">("url");
  const [isUploadingSvcImage, setIsUploadingSvcImage] = useState(false);
  const [svcDisclaimer, setSvcDisclaimer] = useState("");
  const [svcRequirements, setSvcRequirements] = useState("");
  const [svcPlans, setSvcPlans] = useState<any[]>([]);
  const [svcPaymentType, setSvcPaymentType] = useState<"full" | "deposit_25" | "deposit_50" | "free_advance" | "custom_quote">("full");
  const [svcPricingMode, setSvcPricingMode] = useState<"fixed" | "custom_quote">("fixed");
  const [svcPrecautions, setSvcPrecautions] = useState<any[]>([]);
  const [newPrecautionTitle, setNewPrecautionTitle] = useState("");
  const [newPrecautionDesc, setNewPrecautionDesc] = useState("");
  const [editingPrecautionIdx, setEditingPrecautionIdx] = useState<number | null>(null);

  // Active item tracking refs to prevent closures from reverting selections
  const activeServiceIdRef = useRef(activeServiceId);
  const activeCategoryIdRef = useRef(activeCategoryId);
  const activeCustomizedIdRef = useRef(activeCustomizedId);
  const activeCouponCodeRef = useRef(activeCouponCode);
  const activeTechnicianIdRef = useRef(activeTechnicianId);
  const activeTabRef = useRef(activeTab);

  useEffect(() => {
    activeServiceIdRef.current = activeServiceId;
  }, [activeServiceId]);
  useEffect(() => {
    activeCategoryIdRef.current = activeCategoryId;
  }, [activeCategoryId]);
  useEffect(() => {
    activeCustomizedIdRef.current = activeCustomizedId;
  }, [activeCustomizedId]);
  useEffect(() => {
    activeCouponCodeRef.current = activeCouponCode;
  }, [activeCouponCode]);
  useEffect(() => {
    activeTechnicianIdRef.current = activeTechnicianId;
  }, [activeTechnicianId]);
  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  // Service Plan Sub-form states
  const [newPlanName, setNewPlanName] = useState("");
  const [newPlanPrice, setNewPlanPrice] = useState(0);
  const [newPlanDuration, setNewPlanDuration] = useState("");
  const [newPlanDesc, setNewPlanDesc] = useState("");
  const [newPlanIncludes, setNewPlanIncludes] = useState("");
  const [newPlanExcludes, setNewPlanExcludes] = useState("");
  const [newPlanIncItems, setNewPlanIncItems] = useState<string[]>([]);
  const [newPlanExcItems, setNewPlanExcItems] = useState<string[]>([]);
  const [editingPlanIdx, setEditingPlanIdx] = useState<number | null>(null);

  // Inclusions/Exclusions Inline Edit states
  const [editingIncIdx, setEditingIncIdx] = useState<number | null>(null);
  const [editingExcIdx, setEditingExcIdx] = useState<number | null>(null);
  const [editIncVal, setEditIncVal] = useState("");
  const [editExcVal, setEditExcVal] = useState("");

  // Bookings custom filters states
  const [bookingPaymentFilter, setBookingPaymentFilter] = useState("all");
  const [bookingDateFilter, setBookingDateFilter] = useState("all");
  const [bookingSortOrder, setBookingSortOrder] = useState("desc");
  const [bookingDutyFilter, setBookingDutyFilter] = useState<string>("all");
  const [bookingTechFilter, setBookingTechFilter] = useState<string>("all");

  // Analytics Filter States
  const [analyticsFilterType, setAnalyticsFilterType] = useState<"daily" | "monthly" | "custom">("daily");
  const [dailyRangeOption, setDailyRangeOption] = useState<7 | 15 | 30>(7);
  const [customStartDate, setCustomStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toLocalDateStr(d);
  });
  const [customEndDate, setCustomEndDate] = useState(() => {
    return todayLocalStr();
  });

  const affectedCatServices = useMemo(() => {
    if (!activeCategoryId) return [];
    const childCatIds = categories.filter((c) => c.parentId === activeCategoryId).map((c) => c.id);
    const targetIds = [activeCategoryId, ...childCatIds];
    return services.filter((s) => targetIds.includes(s.categoryId));
  }, [activeCategoryId, categories, services]);

  const chartData = useMemo(() => {
    // cancelled bookings are neither orders nor revenue
    let result = bookings.filter((b) => b.jobStatus !== "Cancelled");
    const parsedBookings = result.map(b => {
      let dateObj: Date;
      let dateStr = "";
      if (b.createdAt) {
        dateStr = b.createdAt.split("T")[0];
        dateObj = new Date(b.createdAt);
      } else if (b.schedule?.date) {
        dateStr = b.schedule.date;
        dateObj = new Date(b.schedule.date);
      } else {
        dateStr = todayLocalStr();
        dateObj = new Date();
      }
      return {
        ...b,
        cleanDateStr: dateStr,
        cleanMonthStr: dateStr.substring(0, 7),
        dateObj
      };
    });

    const now = new Date();
    let filtered = parsedBookings;

    if (analyticsFilterType === "daily") {
      const cutoffDate = new Date();
      cutoffDate.setDate(now.getDate() - dailyRangeOption);
      cutoffDate.setHours(0, 0, 0, 0);
      filtered = parsedBookings.filter(b => b.dateObj >= cutoffDate);
    } else if (analyticsFilterType === "custom") {
      const start = new Date(customStartDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(customEndDate);
      end.setHours(23, 59, 59, 999);
      filtered = parsedBookings.filter(b => b.dateObj >= start && b.dateObj <= end);
    }

    const aggregation: Record<string, { label: string; orders: number; revenue: number }> = {};

    if (analyticsFilterType === "monthly") {
      filtered.forEach(b => {
        const key = b.cleanMonthStr;
        if (!aggregation[key]) {
          let label = key;
          try {
            const [yr, mn] = key.split("-");
            const d = new Date(Number(yr), Number(mn) - 1, 1);
            label = d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
          } catch(e) {}
          aggregation[key] = { label, orders: 0, revenue: 0 };
        }
        aggregation[key].orders += 1;
        aggregation[key].revenue += Number(b.total) || 0;
      });
    } else {
      let dateRangeList: string[] = [];
      const start = new Date();
      if (analyticsFilterType === "daily") {
        start.setDate(now.getDate() - dailyRangeOption + 1);
      } else {
        const customStart = new Date(customStartDate);
        start.setTime(customStart.getTime());
      }
      const endLimit = analyticsFilterType === "daily" ? now : new Date(customEndDate);
      const loop = new Date(start);
      let safetyCount = 0;
      while (loop <= endLimit && safetyCount < 90) {
        const dateStr = toLocalDateStr(loop);
        dateRangeList.push(dateStr);
        loop.setDate(loop.getDate() + 1);
        safetyCount++;
      }

      dateRangeList.forEach(dateStr => {
        let label = dateStr;
        try {
          const d = new Date(dateStr);
          label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        } catch(e) {}
        aggregation[dateStr] = { label, orders: 0, revenue: 0 };
      });

      filtered.forEach(b => {
        const key = b.cleanDateStr;
        if (aggregation[key]) {
          aggregation[key].orders += 1;
          aggregation[key].revenue += Number(b.total) || 0;
        } else if (analyticsFilterType === "custom") {
          let label = key;
          try {
            const d = new Date(key);
            label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
          } catch(e) {}
          aggregation[key] = { label, orders: 1, revenue: Number(b.total) || 0 };
        }
      });
    }

    const sortedKeys = Object.keys(aggregation).sort();
    return sortedKeys.map(k => aggregation[k]);
  }, [bookings, analyticsFilterType, dailyRangeOption, customStartDate, customEndDate]);

  const refreshData = async (
    targetServiceId?: string,
    targetCategoryId?: string,
    targetCustomizedId?: string
  ) => {
    setIsRefreshing(true);
    try {
      // allSettled: a slow or failing request only skips ITS section; it never replaces the
      // current data with an empty list (which looked like everything had been deleted).
      const results = await Promise.allSettled([
        fetchAdminCatalogStrict(),
        fetchBookings(),
        fetchUsers(),
        fetchCustomizedServicesStrict(),
        fetchCoupons(),
        fetchAdmins(),
        fetchTechnicians(),
        fetchRescheduleLogs(),
        fetchRecentTransformationsStrict(),
        fetchBlockedDatesStrict(),
        fetchSettings(),
      ]);
      const ok = <T,>(i: number): T | null =>
        results[i].status === "fulfilled" ? ((results[i] as PromiseFulfilledResult<T>).value as T) : null;

      const catalog = ok<{ categories: any[]; services: any[] }>(0);
      const bData = ok<any[]>(1);
      const uData = ok<any[]>(2);
      const custData = ok<any[]>(3);
      const coupData = ok<any[]>(4);
      const adminList = ok<any[]>(5);
      const techData = ok<any[]>(6);
      const rlogs = ok<any[]>(7);
      const transData = ok<any[]>(8);
      const blkData = ok<any[]>(9);
      const settingsRes = ok<any>(10);

      if (catalog) {
        setCategories(catalog.categories || []);
        setServices(catalog.services || []);
      }
      if (bData) setBookings(bData);
      if (uData) setUsers(uData);
      if (custData) setCustomizedServices(custData);
      if (coupData) setCoupons(coupData);
      if (adminList) setAdmins(adminList);
      if (techData) setTechnicians(techData);
      if (rlogs) setRescheduleLogsList(rlogs);
      if (transData) setTransformations(transData);
      if (blkData) setBlockedDatesList(blkData);

      const failed = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
      if (failed.length > 0) {
        const msg = String(failed[0].reason?.message || "Some data could not be refreshed.");
        if (!/session has expired/i.test(msg)) {
          toast.error(`Some data could not be refreshed: ${msg}`, { id: "admin-refresh-error" });
        }
      }

      if (settingsRes) {
        if (settingsRes.travel_rate_per_km !== undefined) {
          setAdmTravelRate(parseFloat(settingsRes.travel_rate_per_km));
        }
        if (settingsRes.travel_free_radius_km !== undefined) {
          setAdmFreeRadius(parseFloat(settingsRes.travel_free_radius_km));
        }
        if (settingsRes.referral_reward_amount !== undefined) {
          setAdmReferralReward(parseFloat(settingsRes.referral_reward_amount));
        }
        if (settingsRes.referral_enabled !== undefined) {
          setAdmReferralEnabled(settingsRes.referral_enabled !== "0");
        }
        if (settingsRes.header_promo_text !== undefined) {
          setAdmPromoText(settingsRes.header_promo_text);
        }
        if (settingsRes.header_promo_code !== undefined) {
          setAdmPromoCode(settingsRes.header_promo_code);
        }
        if (settingsRes.whatsapp_enabled !== undefined) {
          setAdmWhatsappEnabled(settingsRes.whatsapp_enabled !== "0");
        }
        if (settingsRes.whatsapp_admin_phone !== undefined) {
          setAdmWhatsappPhone(settingsRes.whatsapp_admin_phone);
        }
        if (settingsRes.whatsapp_api_key !== undefined) {
          setAdmWhatsappApiKey(settingsRes.whatsapp_api_key);
        }
      }

      // Pre-select category/service preserving current active item
      const currentCatId = targetCategoryId !== undefined ? targetCategoryId : activeCategoryIdRef.current;
      const currentSvcId = targetServiceId !== undefined ? targetServiceId : activeServiceIdRef.current;
      const currentCustId = targetCustomizedId !== undefined ? targetCustomizedId : activeCustomizedIdRef.current;
      const currentCoupCode = activeCouponCodeRef.current;
      const currentTechId = activeTechnicianIdRef.current;

      const isDraft = (id?: string | null) => !!id && String(id).startsWith("new-");

      if (catalog?.categories?.length) {
        const matchCat = currentCatId ? catalog.categories.find((c) => c.id === currentCatId) : null;
        if (matchCat) {
          setActiveCategoryId(matchCat.id);
        } else if (currentCatId && !isDraft(currentCatId)) {
          // the category being edited was deleted (e.g. in another tab) → close the form.
          // Nothing opens by default: the edit form appears only after clicking "Edit".
          setActiveCategoryId("");
        }
      }

      if (catalog?.services?.length) {
        const matchSvc = currentSvcId ? catalog.services.find((s) => s.id === currentSvcId) : null;
        if (matchSvc) {
          setActiveServiceId(matchSvc.id);
        } else if (currentSvcId && !isDraft(currentSvcId)) {
          setActiveServiceId(""); // edited service was deleted → close the form
        }
      } else if (catalog?.categories?.length && !currentSvcId) {
        setSvcCatId(catalog.categories[0].id);
      }

      if (custData?.length) {
        const matchCust = currentCustId ? custData.find((c) => c.id === currentCustId) : null;
        if (matchCust) {
          setActiveCustomizedId(matchCust.id);
        } else if (currentCustId && !isDraft(currentCustId)) {
          setActiveCustomizedId(""); // edited item was deleted → close the form
        }
      }

      if (coupData?.length) {
        if (!currentCoupCode) {
          selectCoupon(coupData[0]);
        } else {
          const matchCoup = coupData.find((c) => c.code === currentCoupCode);
          if (matchCoup) {
            setActiveCouponCode(matchCoup.code);
          }
        }
      }

      if (techData?.length) {
        const matchTech = currentTechId ? techData.find((t) => t.id === currentTechId) : null;
        if (matchTech) {
          setActiveTechnicianId(matchTech.id);
        } else if (!isDraft(currentTechId)) {
          selectTechnician(techData[0]);
        }
      }

      const now = new Date();
      setSyncTime(
        now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      );
    } catch (err) {
      console.warn("Backend API endpoint offline or static mode active:", err);
      const now = new Date();
      setSyncTime(
        now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  const refreshDataRef = useRef(refreshData);
  useEffect(() => {
    refreshDataRef.current = refreshData;
  });

  useEffect(() => {
    refreshData();
  }, []);

  // Real-time live synchronization for Admin Dashboard via WebSockets & SSE
  useEffect(() => {
    // Debounced: bursts of events (several saves, technician GPS pings every few seconds)
    // trigger one refresh instead of dozens of parallel full reloads.
    let timer: ReturnType<typeof setTimeout> | null = null;
    const scheduleRefresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        refreshDataRef.current?.();
      }, 600);
    };

    window.addEventListener("catalog-updated", scheduleRefresh);
    window.addEventListener("bookings-updated", scheduleRefresh);
    // Re-sync when the admin comes back to the tab (missed events while the laptop slept)
    const onVisible = () => {
      if (document.visibilityState === "visible") scheduleRefresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("catalog-updated", scheduleRefresh);
      window.removeEventListener("bookings-updated", scheduleRefresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const selectCoupon = (c: AdminCoupon) => {
    setActiveCouponCode(c.code);
    setCouponDiscount(c.discount);
    setCouponMinAmount(c.minAmount);
    setCouponExpiryDate(c.expiryDate);
    setCouponIsActive(c.isActive);
  };

  const triggerAddCoupon = () => {
    setActiveCouponCode("new-");
    setCouponDiscount(0);
    setCouponMinAmount(0);
    setCouponExpiryDate(todayLocalStr());
    setCouponIsActive(1);
    setActiveTab("coupons");
  };

  const handleSaveCoupon = async () => {
    if (!activeCouponCode.trim() || activeCouponCode === "new-") {
      toast.error("Please enter a coupon code.");
      return;
    }
    if (couponDiscount <= 0) {
      toast.error("Discount amount must be greater than zero.");
      return;
    }
    if (!couponExpiryDate) {
      toast.error("Expiry date is required.");
      return;
    }

    try {
      const payload = {
        code: activeCouponCode.toUpperCase().trim(),
        discount: Number(couponDiscount),
        minAmount: Number(couponMinAmount),
        expiryDate: couponExpiryDate,
        isActive: couponIsActive,
      };

      const isNew = !coupons.some((c) => c.code === payload.code);
      if (isNew) {
        const created = await createCoupon(payload);
        setCoupons((prev) => [...prev, created]);
        activeCouponCodeRef.current = payload.code;
        selectCoupon(created);
        toast.success(`Coupon ${payload.code} added!`);
      } else {
        const updated = await updateCoupon(payload.code, payload);
        setCoupons((prev) => prev.map((c) => (c.code === payload.code ? updated : c)));
        activeCouponCodeRef.current = payload.code;
        selectCoupon(updated);
        toast.success(`Coupon ${payload.code} updated!`);
      }
      refreshData();
    } catch (err: any) {
      toast.error(`Save failed: ${err.message}`);
    }
  };

  const handleDeleteCoupon = async (code: string) => {
    if (!window.confirm(`Are you sure you want to delete coupon ${code}?`)) return;
    try {
      await deleteCoupon(code);
      setCoupons((prev) => prev.filter((c) => c.code !== code));
      if (activeCouponCode === code) {
        setActiveCouponCode("");
      }
      toast.success("Coupon deleted.");
      refreshData();
    } catch (err: any) {
      toast.error(`Delete failed: ${err.message}`);
    }
  };

  const selectTechnician = (t: AdminTechnician) => {
    setActiveTechnicianId(t.id);
    setTechName(t.name);
    setTechPhone(t.phone);
    setTechEmail(t.email || "");
    setTechSpecialty(t.specialty || "");
    setTechStatus(t.status || "Active");
    setTechPassword("");
  };

  const triggerAddTechnician = () => {
    const tempId = `new-${Date.now()}`;
    setActiveTechnicianId(tempId);
    setTechName("");
    setTechPhone("");
    setTechEmail("");
    setTechSpecialty("");
    setTechStatus("Active");
    setTechPassword("");
    setActiveTab("technicians");
  };

  const handleSaveTechnician = async () => {
    if (!techName.trim()) {
      toast.error("Please enter a name.");
      return;
    }
    if (!techPhone.trim()) {
      toast.error("Please enter a phone number.");
      return;
    }
    if (activeTechnicianId.startsWith("new-") && !techPassword.trim()) {
      toast.error("Please set a password for the new technician.");
      return;
    }

    try {
      const payload: any = {
        name: techName.trim(),
        phone: techPhone.trim(),
        email: techEmail.trim() || undefined,
        specialty: techSpecialty.trim() || undefined,
        status: techStatus,
      };
      if (techPassword.trim()) {
        payload.password = techPassword.trim();
      }

      if (activeTechnicianId.startsWith("new-")) {
        const created = await createTechnician(payload);
        if (created) {
          setTechnicians((prev) => {
            const exists = prev.some((t) => t.id === created.id);
            return exists ? prev.map((t) => (t.id === created.id ? created : t)) : [...prev, created];
          });
          selectTechnician(created);
        }
        toast.success("Technician added successfully!");
      } else {
        const updated = await updateTechnician(activeTechnicianId, payload);
        if (updated) {
          setTechnicians((prev) => prev.map((t) => (t.id === activeTechnicianId ? updated : t)));
          selectTechnician(updated);
        }
        toast.success("Technician details updated!");
      }
      setTechPassword("");
      fetchTechnicians().then((list) => {
        if (list && Array.isArray(list)) setTechnicians(list);
      }).catch(() => {});
    } catch (err: any) {
      toast.error(`Save failed: ${err.message}`);
    }
  };

  const handleDeleteTechnician = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this technician?")) return;
    try {
      await deleteTechnician(id);
      setTechnicians((prev) => prev.filter((t) => t.id !== id));
      setActiveTechnicianId("");
      toast.success("Technician deleted.");
      fetchTechnicians().then((list) => {
        if (list && Array.isArray(list)) setTechnicians(list);
      }).catch(() => {});
    } catch (err: any) {
      toast.error(`Delete failed: ${err.message}`);
    }
  };

  const handleAssignTechnician = async (bookingId: string, technicianId: string | null) => {
    try {
      await updateBookingTechnician(bookingId, technicianId);
      if (technicianId) {
        await updateBookingJobStatus(bookingId, "Assigned", null);
      } else {
        await updateBookingJobStatus(bookingId, "Pending", null);
      }
      toast.success("Staff assignment updated successfully!");
      refreshData();
    } catch (err: any) {
      toast.error(`Failed to assign technician: ${err.message}`);
    }
  };

  const handleAdminUpdateJobStatus = async (
    bookingId: string,
    status: string,
    note?: string | null,
  ) => {
    try {
      await updateBookingJobStatus(bookingId, status, note || null);
      toast.success(`Job stage updated to "${status}"!`);
      refreshData();
    } catch (err: any) {
      toast.error(`Failed to update status: ${err.message}`);
    }
  };

  const submitReschedule = async () => {
    if (!newDate || !newTime) {
      toast.error("Please specify a Date and Time.");
      return;
    }
    const todayStr = todayLocalStr();
    if (newDate < todayStr) {
      toast.error("Cannot reschedule to a past date. Please pick today or a future date.");
      return;
    }
    if (isSlotInPast(newTime, newDate, 0)) {
      toast.error(`The slot (${newTime} on ${newDate}) has already passed. Please select an upcoming available time slot.`);
      return;
    }
    try {
      await rescheduleBooking(rescheduleBookingId, newDate, newTime, "Admin");
      toast.success("Appointment rescheduled successfully!");
      setRescheduleModalOpen(false);
      setRescheduleBookingId("");
      refreshData();
    } catch (err: any) {
      toast.error(`Reschedule failed: ${err.message}`);
    }
  };

  const handleBlockDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockDateInput) {
      toast.error("Please select a date to block.");
      return;
    }
    const todayStr = todayLocalStr();
    if (blockDateInput < todayStr) {
      toast.error("Cannot block past dates. Please choose today or a future date.");
      return;
    }
    try {
      setIsSavingBlockDate(true);
      await addBlockedDate({ date: blockDateInput, reason: blockReasonInput });
      toast.success(`Date ${blockDateInput} successfully blocked for bookings!`);
      setBlockDateInput("");
      setBlockReasonInput("");
      const updated = await fetchBlockedDates();
      setBlockedDatesList(updated || []);
    } catch (err: any) {
      toast.error(err.message || "Failed to block date");
    } finally {
      setIsSavingBlockDate(false);
    }
  };

  const handleUnblockDate = async (id: string, dateStr: string) => {
    if (!confirm(`Are you sure you want to unblock ${dateStr} for bookings?`)) return;
    try {
      await deleteBlockedDate(id);
      toast.success(`Date ${dateStr} has been unblocked!`);
      const updated = await fetchBlockedDates();
      setBlockedDatesList(updated || []);
    } catch (err: any) {
      toast.error(err.message || "Failed to unblock date");
    }
  };

  const triggerRescheduleFromCalendar = (
    bookingId: string,
    currentDate: string,
    currentTime: string,
  ) => {
    setRescheduleBookingId(bookingId);
    setNewDate(currentDate);
    setNewTime(currentTime);
    setRescheduleModalOpen(true);
  };

  const getTechnicianStatusOnSlot = (techId: string, booking: any) => {
    if (!techId) return "Available";

    const bDate = booking.schedule?.date;
    const bTime = booking.schedule?.time;

    if (!bDate || !bTime) return "Available";

    const clash = bookings.find(
      (other) =>
        other.id !== booking.id &&
        other.technicianId === techId &&
        other.schedule?.date === bDate &&
        other.schedule?.time === bTime &&
        other.jobStatus !== "Completed" &&
        other.jobStatus !== "Cancelled",
    );

    return clash ? `⚠️ Booked (${clash.id.substring(0, 4).toUpperCase()})` : "🟢 Free";
  };

  // Query booked slots whenever mbDate or modal open state changes
  useEffect(() => {
    if (!manualBookingModalOpen || !mbDate) return;
    let isMounted = true;
    setMbLoadingSlots(true);
    fetchBookedSlots(mbDate)
      .then((res) => {
        if (isMounted) {
          const booked = res.normalizedSlots || [];
          setMbBookedSlotsOnDate(booked);
          setMbTime((prev) => {
            const isPrevPast = isSlotInPast(prev, mbDate, 0);
            const isPrevBooked = booked.includes(normalizeTimeSlot(prev));
            if (!prev || isPrevPast || isPrevBooked) {
              return getFirstAvailableSlot(mbDate, booked, 0);
            }
            return prev;
          });
        }
      })
      .catch((err) => {
        console.warn("Failed to check booked slots for date:", err);
      })
      .finally(() => {
        if (isMounted) setMbLoadingSlots(false);
      });
    return () => {
      isMounted = false;
    };
  }, [manualBookingModalOpen, mbDate]);

  // Open Manual Booking modal with optional prefilled date
  const handleOpenManualBooking = (prefilledDate?: string) => {
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    let targetDate = prefilledDate || todayStr;
    if (!prefilledDate && areAllSlotsPassedToday(todayStr, 0)) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      targetDate = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
    }
    const initialSlot = getFirstAvailableSlot(targetDate, [], 0);
    
    setMbDate(targetDate);
    setMbTime(initialSlot);
    setMbCustomerName("");
    setMbCustomerPhone("");
    setMbCustomerEmail("");
    setMbAddress("");
    setMbLandmark("");
    setMbCity("Guntur");
    setMbPincode("522002");
    setMbBookingSource("Phone Call");
    setMbServiceMode("catalog");
    
    if (services.length > 0) {
      setMbSelectedServiceId(services[0].id);
      const firstPlan = services[0].plans && services[0].plans.length > 0 ? services[0].plans[0].name : "";
      setMbSelectedPlanName(firstPlan);
      const initialPrice = services[0].plans && services[0].plans.length > 0 ? services[0].plans[0].price : services[0].price || 1499;
      setMbPrice(initialPrice);
    } else {
      setMbSelectedServiceId("");
      setMbCustomTitle("Full House Deep Cleaning");
      setMbPrice(1999);
    }
    setMbQty(1);
    setMbPaymentStatus("Paid In Full");
    setMbPaymentMode("UPI / GPay / PhonePe");
    setMbPaymentRef("");
    setMbTechnicianId("");
    setMbNotes("");
    setManualBookingModalOpen(true);
  };

  // When catalog service changes in manual booking form
  const handleMbServiceChange = (svcId: string) => {
    setMbSelectedServiceId(svcId);
    const found = services.find((s) => s.id === svcId);
    if (found) {
      if (found.plans && found.plans.length > 0) {
        setMbSelectedPlanName(found.plans[0].name);
        setMbPrice(found.plans[0].price);
      } else {
        setMbSelectedPlanName("");
        setMbPrice(found.price || 1499);
      }
    }
  };

  // When catalog plan changes in manual booking form
  const handleMbPlanChange = (planName: string) => {
    setMbSelectedPlanName(planName);
    const found = services.find((s) => s.id === mbSelectedServiceId);
    if (found && found.plans) {
      const p = found.plans.find((pl) => pl.name === planName);
      if (p) setMbPrice(p.price);
    }
  };

  // Submit manual / offline booking and lock slot
  const handleCreateManualBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mbCustomerName.trim()) {
      toast.error("Please enter the customer's full name.", { icon: "👤" });
      return;
    }
    const cleanPhone = mbCustomerPhone.replace(/\D/g, "");
    if (cleanPhone.length < 10) {
      toast.error("Please enter a valid 10-digit mobile phone number.", { icon: "📱" });
      return;
    }
    if (!mbAddress.trim()) {
      toast.error("Please enter the customer's service address.", { icon: "📍" });
      return;
    }
    if (!mbDate) {
      toast.error("Please select a service date.", { icon: "📅" });
      return;
    }
    if (!mbTime) {
      toast.error("Please select an available time slot.", { icon: "⏰" });
      return;
    }
    if (isSlotInPast(mbTime, mbDate, 0)) {
      toast.error(`The slot (${mbTime} on ${mbDate}) has already passed. Please select an upcoming available time slot.`, { icon: "⏰" });
      return;
    }
    const normSelected = normalizeTimeSlot(mbTime);
    if (mbBookedSlotsOnDate.includes(normSelected)) {
      toast.error(`The slot (${mbTime} on ${mbDate}) is already booked. Please choose another slot.`, { icon: "🚫" });
      return;
    }

    let itemTitle = "";
    if (mbServiceMode === "catalog") {
      const selectedSvc = services.find((s) => s.id === mbSelectedServiceId);
      itemTitle = selectedSvc ? selectedSvc.title : "Deep Cleaning Service";
      if (mbSelectedPlanName) {
        itemTitle += ` (${mbSelectedPlanName})`;
      }
    } else {
      itemTitle = mbCustomTitle.trim() || "Custom Deep Cleaning Package";
    }

    const itemPrice = Math.max(0, Number(mbPrice) || 0);
    const itemQty = Math.max(1, Number(mbQty) || 1);
    const grandTotal = itemPrice * itemQty;

    const payload = {
      customer: {
        name: mbCustomerName.trim(),
        phone: cleanPhone,
        email: mbCustomerEmail.trim() || undefined,
        address: mbAddress.trim(),
        landmark: mbLandmark.trim() || undefined,
        city: mbCity.trim() || "Guntur",
        pincode: mbPincode.trim() || "522002",
        bookingSource: mbBookingSource,
        notes: mbNotes.trim() || undefined,
      },
      schedule: {
        date: mbDate,
        time: mbTime,
      },
      items: [
        {
          id: mbServiceMode === "catalog" ? mbSelectedServiceId : `custom-${Date.now()}`,
          title: itemTitle,
          price: itemPrice,
          qty: itemQty,
          plan: mbSelectedPlanName || undefined,
        },
      ],
      total: grandTotal,
      discount: 0,
      paymentStatus: mbPaymentStatus,
      paymentId: mbPaymentRef.trim() || `OFFLINE-${Date.now().toString(36).toUpperCase()}`,
      technicianId: mbTechnicianId || null,
      notes: `${mbBookingSource} Booking • Mode: ${mbPaymentMode}${mbNotes.trim() ? ` • Notes: ${mbNotes.trim()}` : ""}`,
      isAdmin: true,
      overrideBlockedDate: true,
    };

    setIsSubmittingManualBooking(true);
    try {
      const result = await postAdminBooking(payload);
      if (result.ok) {
        toast.success("Offline Booking Created & Slot Locked!", {
          description: `Appointment for ${mbCustomerName} on ${mbDate} at ${mbTime} is locked and recorded in database.`,
          icon: "🔒",
        });
        setManualBookingModalOpen(false);
        await refreshData();
      } else {
        throw new Error("Server returned an unsuccessful response.");
      }
    } catch (err: any) {
      console.error("Failed to create manual booking:", err);
      toast.error(err.message || "Failed to create offline booking. Please try again.", {
        icon: "⚠️",
      });
    } finally {
      setIsSubmittingManualBooking(false);
    }
  };

  const selectCustomized = (s: any) => {
    resetServiceDrafts();
    setActiveCustomizedId(s.id);
    setCustomizedTitle(s.title);
    setCustomizedPrice(s.price);
    setCustomizedImage(s.image || "");
    setCustomizedImageInputMode("url");
    setCustomizedPlans(s.plans || []);
    setCustomizedPaymentType(s.paymentType || "full");
  };

  const triggerAddCustomized = () => {
    resetServiceDrafts();
    const tempId = `new-${Date.now()}`;
    setActiveCustomizedId(tempId);
    setCustomizedTitle("");
    setCustomizedPrice(0);
    setCustomizedImage("");
    setCustomizedImageInputMode("url");
    setCustomizedPlans([]);
    setCustomizedPaymentType("full");
    setActiveTab("customized");
    scrollToId("cz-editor");
  };

  const handleSaveCustomized = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    if (!customizedTitle.trim()) {
      toast.error("Please enter a name.");
      return;
    }
    if (newPlanName.trim() || (showPlanForm && (newPlanPrice > 0 || newPlanIncItems.length > 0))) {
      toast.error(
        editingPlanIdx !== null
          ? "You are editing a plan — click “Update plan” (or Cancel) first, then save."
          : "You have a plan that isn't added yet — click “Add plan” (or Cancel) first, then save.",
      );
      return;
    }

    try {
      const payload = {
        title: customizedTitle.trim(),
        price: Number(customizedPrice) || 0,
        image: customizedImage.trim() || undefined,
        plans: customizedPlans,
        paymentType: customizedPaymentType,
      };

      if (activeCustomizedId.startsWith("new-")) {
        const created = await createCustomizedService(payload);
        setCustomizedServices((prev) => [...prev, created]);
        activeCustomizedIdRef.current = created.id;
        selectCustomized(created);
        toast.success("Customized clean service added!");
        await refreshData(undefined, undefined, created.id);
      } else {
        const updated = await updateCustomizedService(activeCustomizedId, payload);
        setCustomizedServices((prev) =>
          prev.map((item) => (item.id === activeCustomizedId ? updated : item)),
        );
        activeCustomizedIdRef.current = activeCustomizedId;
        selectCustomized(updated);
        toast.success("Customized clean service updated!");
        await refreshData(undefined, undefined, activeCustomizedId);
      }
    } catch (err: any) {
      toast.error(`Save failed: ${err.message}`);
    }
  };

  const handleDeleteCustomized = async (id: string) => {
    const itemName = customizedServices.find((x) => x.id === id)?.title || "this item";
    if (!window.confirm(`Delete "${itemName}"?\n\nCustomers will no longer see it in Customized Clean. This cannot be undone.`)) return;
    try {
      await deleteCustomizedService(id);
      setCustomizedServices((prev) => prev.filter((item) => item.id !== id));
      setActiveCustomizedId("");
      activeCustomizedIdRef.current = "";
      toast.success("Customized clean service deleted.");
      refreshData();
    } catch (err: any) {
      toast.error(`Delete failed: ${err.message}`);
    }
  };

  const selectCategory = (c: AdminCategory, list: AdminCategory[] = categories) => {
    setActiveCategoryId(c.id);
    setCatTitle(c.title);
    
    let taglineVal = c.tagline || "";
    let imageVal = c.image || "";
    if (
      taglineVal &&
      (taglineVal.startsWith("http://") ||
        taglineVal.startsWith("https://") ||
        taglineVal.includes("images?q="))
    ) {
      if (!imageVal) {
        imageVal = taglineVal;
      }
      taglineVal = "";
    }

    setCatTagline(taglineVal);
    setCatEmoji(c.emoji || "✨");
    setCatImage(imageVal);
    // A category whose parent no longer exists (parent deleted by older code) is shown in the
    // list as a main category, so edit it as one too; saving cleans up the dangling parentId.
    const parentExists = !!c.parentId && list.some((p) => p.id === c.parentId);
    setCatParentId(parentExists ? c.parentId || "" : "");
    setCatIncList(c.includes || []);
    setEditingCatIncIdx(null);
    setCategorySubTab(parentExists ? "sub" : "main");
    const isQuote = c.paymentType === "custom_quote" || (c as any).payment_type === "custom_quote" || c.paymentType === "quote";
    setCatPricingMode(isQuote ? "custom_quote" : "fixed");
    setImageInputMode("url");
  };

  // Half-typed plan / Q&A drafts must not leak from one service into the next one.
  const resetServiceDrafts = () => {
    setEditingPlanIdx(null);
    setNewPlanName("");
    setNewPlanPrice(0);
    setNewPlanDuration("");
    setNewPlanDesc("");
    setNewPlanIncludes("");
    setNewPlanExcludes("");
    setNewPlanIncItems([]);
    setNewPlanExcItems([]);
    setEditingIncIdx(null);
    setEditingExcIdx(null);
    setEditingPrecautionIdx(null);
    setNewPrecautionTitle("");
    setNewPrecautionDesc("");
    setSvcIncEditIdx(null);
    setShowPlanForm(false);
  };

  const selectService = (s: any) => {
    resetServiceDrafts();
    setActiveServiceId(s.id);
    setSvcCatId(s.categoryId);
    setSvcTitle(s.title);
    setSvcPrice(s.price);
    
    let descVal = s.description || "";
    let imageVal = s.image || "";
    if (
      descVal &&
      (descVal.startsWith("http://") ||
        descVal.startsWith("https://") ||
        descVal.includes("images?q="))
    ) {
      if (!imageVal) {
        imageVal = descVal;
      }
      descVal = "";
    }

    setSvcDesc(descVal);
    setSvcIncludes("");
    setSvcIncList(s.includes || []);
    setSvcImage(imageVal);
    setSvcDisclaimer(s.disclaimer || "");
    setSvcRequirements(s.requirements || "");
    setSvcPlans(s.plans || []);
    const isQuoteMode = s.paymentType === "custom_quote" || s.paymentType === "quote";
    setSvcPricingMode(isQuoteMode ? "custom_quote" : "fixed");
    setSvcPaymentType(s.paymentType || "full");
    setSvcPrecautions(s.precautions || []);
    setSvcImageInputMode("url");
  };

  // CRUD Handler - Category
  const handleSaveCategory = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    if (!catTitle.trim()) {
      toast.error("Category Title is required");
      return;
    }

    if (categorySubTab === "sub" && !catParentId) {
      toast.error("Please choose a Parent Category");
      return;
    }

    const parentIdVal = categorySubTab === "main" ? null : (catParentId || null);

    try {
      if (activeCategoryId.startsWith("new-")) {
        // Create
        const created = await createCategory({
          title: catTitle,
          tagline: catTagline,
          emoji: catEmoji,
          image: catImage,
          parentId: parentIdVal,
          includes: catIncList,
          paymentType: catPricingMode,
        });
        setCategories((prev) => [...prev, created]);
        activeCategoryIdRef.current = created.id;
        selectCategory(created);
        toast.success("Category created successfully!");
        await refreshData(undefined, created.id);
      } else {
        // Update
        const updated = await updateCategory(activeCategoryId, {
          title: catTitle,
          tagline: catTagline,
          emoji: catEmoji,
          image: catImage,
          parentId: parentIdVal,
          includes: catIncList,
          paymentType: catPricingMode,
          cascadeToServices: true,
        });
        setCategories((prev) =>
          prev.map((c) => (c.id === activeCategoryId ? { ...c, ...updated, paymentType: catPricingMode } : c))
        );

        // Cascading update to local services and sub-categories state
        const childCatIds = categories.filter((c) => c.parentId === activeCategoryId).map((c) => c.id);
        const allTargetCatIds = [activeCategoryId, ...childCatIds];

        if (catPricingMode === "custom_quote") {
          setServices((prev) =>
            prev.map((s) =>
              allTargetCatIds.includes(s.categoryId)
                ? { ...s, paymentType: "custom_quote" }
                : s
            )
          );
          if (childCatIds.length > 0) {
            setCategories((prev) =>
              prev.map((c) =>
                childCatIds.includes(c.id) ? { ...c, paymentType: "custom_quote" } : c
              )
            );
          }
          const affectedCount = services.filter((s) => allTargetCatIds.includes(s.categoryId)).length;
          toast.success(
            affectedCount > 0
              ? `Category updated! Applied Custom Quote mode to ${affectedCount} services.`
              : "Category updated with Custom Quote mode!"
          );
        } else {
          setServices((prev) =>
            prev.map((s) =>
              allTargetCatIds.includes(s.categoryId) && (s.paymentType === "custom_quote" || s.paymentType === "quote")
                ? { ...s, paymentType: "full" }
                : s
            )
          );
          toast.success("Category updated successfully!");
        }
        activeCategoryIdRef.current = activeCategoryId;
        selectCategory(updated);
        await refreshData(undefined, activeCategoryId);
      }
    } catch (err) {
      toast.error("Failed to save category");
    }
  };

  const handleUploadImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Weight check (Max size: 5MB)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      toast.error("Image file is too heavy! Maximum size allowed is 5MB.", { icon: "⚖️" });
      return;
    }

    setIsUploadingImage(true);
    const toastId = toast.loading("Uploading image to Cloudinary...", { icon: "☁️" });

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`${ADMIN_API_URL}/api/upload`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Upload failed: ${res.status}`);
      }

      const data = await res.json();
      setCatImage(data.url);
      toast.success("Image uploaded successfully!", { id: toastId, icon: "🎉" });
    } catch (err: any) {
      console.error("Image upload error:", err);
      toast.error(err.message || "Failed to upload image.", { id: toastId, icon: "❌" });
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleUploadSvcImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Weight check (Max size: 5MB)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      toast.error("Image file is too heavy! Maximum size allowed is 5MB.", { icon: "⚖️" });
      return;
    }

    setIsUploadingSvcImage(true);
    const toastId = toast.loading("Uploading image to Cloudinary...", { icon: "☁️" });

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`${ADMIN_API_URL}/api/upload`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Upload failed: ${res.status}`);
      }

      const data = await res.json();
      setSvcImage(data.url);
      toast.success("Image uploaded successfully!", { id: toastId, icon: "🎉" });
    } catch (err: any) {
      console.error("Image upload error:", err);
      toast.error(err.message || "Failed to upload image.", { id: toastId, icon: "❌" });
    } finally {
      setIsUploadingSvcImage(false);
    }
  };

  const handleAddSvcPlan = () => {
    if (!newPlanName.trim()) {
      toast.error("Plan name is required");
      return;
    }
    const newPlan = {
      name: newPlanName.trim(),
      price: newPlanPrice || 0,
      duration: newPlanDuration.trim() || "5 hours",
      description: newPlanDesc.trim() || "",
      includes: newPlanIncItems,
      excludes: newPlanExcItems,
    };

    const plansSetter = activeTab === "customized" ? setCustomizedPlans : setSvcPlans;
    if (editingPlanIdx !== null) {
      plansSetter((prev) => prev.map((p, i) => (i === editingPlanIdx ? newPlan : p)));
      setEditingPlanIdx(null);
      toast.success("Plan updated successfully!");
    } else {
      plansSetter((prev) => [...prev, newPlan]);
      toast.success("Plan added!");
    }

    // Reset fields
    setNewPlanName("");
    setNewPlanPrice(0);
    setNewPlanDuration("");
    setNewPlanDesc("");
    setNewPlanIncludes("");
    setNewPlanExcludes("");
    setNewPlanIncItems([]);
    setNewPlanExcItems([]);
  };

  const handleStartEditPlan = (index: number) => {
    const plansSource = activeTab === "customized" ? customizedPlans : svcPlans;
    const p = plansSource[index];
    setEditingPlanIdx(index);
    setNewPlanName(p.name);
    setNewPlanPrice(p.price);
    setNewPlanDuration(p.duration);
    setNewPlanDesc(p.description || "");
    setNewPlanIncludes("");
    setNewPlanExcludes("");
    setNewPlanIncItems(p.includes || []);
    setNewPlanExcItems(p.excludes || []);
  };

  const handleCancelEditPlan = () => {
    setEditingPlanIdx(null);
    setNewPlanName("");
    setNewPlanPrice(0);
    setNewPlanDuration("");
    setNewPlanDesc("");
    setNewPlanIncludes("");
    setNewPlanExcludes("");
    setNewPlanIncItems([]);
    setNewPlanExcItems([]);
  };

  const handleRemoveSvcPlan = (index: number) => {
    const plansSetter = activeTab === "customized" ? setCustomizedPlans : setSvcPlans;
    plansSetter((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDeleteCategory = async (id: string) => {
    const target = categories.find((c) => c.id === id);
    const svcCount = services.filter((s) => s.categoryId === id).length;
    const subCount = categories.filter((c) => c.parentId === id).length;
    const lines = [`Delete "${target?.title || "this category"}"?`, ""];
    lines.push(
      svcCount > 0
        ? `• ${svcCount} service${svcCount > 1 ? "s" : ""} inside it will be DELETED permanently.`
        : "• It has no services.",
    );
    if (subCount > 0) {
      lines.push(`• Its ${subCount} sub-categor${subCount > 1 ? "ies" : "y"} will NOT be deleted — they become main categories.`);
    }
    lines.push("", "This cannot be undone.");
    if (!confirm(lines.join("\n"))) return;
    try {
      await deleteCategory(id);
      setCategories((prev) => prev.filter((c) => c.id !== id));
      setServices((prev) => prev.filter((s) => s.categoryId !== id));
      if (activeCategoryId === id) {
        setActiveCategoryId("");
        setCatTitle("");
        setCatTagline("");
      }
      toast.success("Category deleted");
      refreshData();
    } catch (err) {
      toast.error("Failed to delete category");
    }
  };

  // Lists are full-width with the edit form below them: bring the form into view after a click.
  // Move a category one place earlier (-1) or later (+1) among its siblings and save the order
  const [reorderingCat, setReorderingCat] = useState(false);
  const moveCategory = async (id: string, dir: -1 | 1) => {
    if (reorderingCat) return;
    const cat = categories.find((c) => c.id === id);
    if (!cat) return;
    const parentKey = cat.parentId && categories.some((p) => p.id === cat.parentId) ? cat.parentId : null;
    const siblings = categories.filter((c) =>
      parentKey ? c.parentId === parentKey : !c.parentId || !categories.some((p) => p.id === c.parentId),
    );
    const i = siblings.findIndex((c) => c.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= siblings.length) return;
    const ids = siblings.map((c) => c.id);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    const previous = categories;
    // show the new order immediately
    const pos = new Map(ids.map((cid, k) => [cid, k + 1]));
    setCategories((prev) =>
      prev
        .map((c, k) => ({ c: pos.has(c.id) ? { ...c, sortOrder: pos.get(c.id) } : c, k }))
        .sort((a, b) => (a.c.sortOrder ?? 0) - (b.c.sortOrder ?? 0) || a.k - b.k)
        .map((x) => x.c),
    );
    setReorderingCat(true);
    try {
      const saved = await reorderCategories(ids);
      if (saved.length) setCategories(saved);
      toast.success("Order saved — the website shows this order now", { id: "cat-order" });
    } catch (err: any) {
      setCategories(previous);
      toast.error(err?.message || "Could not save the new order");
    } finally {
      setReorderingCat(false);
    }
  };

  const scrollToId = (id: string) =>
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);

  // Opens a blank editor. No parentId = new MAIN category; parentId = new SUB-category inside it.
  // (Previously "+ Main" silently created a sub-category if a sub-category was selected last.)
  const startNewCategory = (parentId?: string) => {
    const tempId = `new-${Date.now()}`;
    setActiveCategoryId(tempId);
    setCatTitle("");
    setCatTagline("");
    setCatEmoji(parentId ? "✨" : "🏠");
    setCatImage("");
    setCatIncludes("");
    setCatIncList([]);
    setEditingCatIncIdx(null);
    const parent = parentId ? categories.find((c) => c.id === parentId) : undefined;
    // A sub-category inside a custom-quote main category is custom-quote too.
    setCatPricingMode(parent && (parent.paymentType === "custom_quote" || (parent as any).payment_type === "custom_quote") ? "custom_quote" : "fixed");
    setImageInputMode("url");
    setCategorySubTab(parentId ? "sub" : "main");
    setCatParentId(parentId || "");
    if (parentId) setOpenCatGroup(parentId);
    setActiveTab("categories");
    scrollToId("cat-editor");
  };

  // Cancel / Discard: drop unsaved changes and close the edit form
  const cancelCategoryEdit = () => {
    setActiveCategoryId("");
    activeCategoryIdRef.current = "";
  };

  // "+ Add a service here" from the category editor → Services tab with this category pre-selected
  const addServiceToCategory = (categoryId: string) => {
    triggerAddService();
    setSvcCatId(categoryId);
    const cat = categories.find((c) => c.id === categoryId);
    const main = cat?.parentId && categories.some((p) => p.id === cat.parentId) ? cat.parentId : categoryId;
    setOpenSvcGroup(main || "");
  };

  // CRUD Handler - Service
  const handleSaveService = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    if (!svcTitle.trim()) {
      toast.error("Service Title is required");
      return;
    }
    if (!svcCatId) {
      toast.error("Please assign a category to this service");
      return;
    }
    // Typed into the plan / Q&A boxes but never clicked "Add" → it would be silently lost.
    if (newPlanName.trim() || (showPlanForm && (newPlanPrice > 0 || newPlanIncItems.length > 0))) {
      toast.error(
        editingPlanIdx !== null
          ? "You are editing a plan — click “Update plan” (or Cancel) first, then save."
          : "You have a plan that isn't added yet — click “Add plan” (or Cancel) first, then save.",
      );
      return;
    }
    if (newPrecautionTitle.trim() || newPrecautionDesc.trim()) {
      toast.error("You have an after-cleaning Q&A that isn't added yet — click “Add” (or clear it) first, then save.");
      return;
    }

    const effectivePaymentType = svcPricingMode === "custom_quote" ? "custom_quote" : (svcPaymentType === "custom_quote" ? "full" : svcPaymentType);
    // Keep the price stored even in quote mode (customers never see it); switching back to
    // a fixed price then restores it instead of ₹0.
    const effectivePrice = svcPrice;

    const payload = {
      categoryId: svcCatId,
      title: svcTitle,
      price: effectivePrice,
      description: svcDesc,
      includes: svcIncList,
      image: svcImage || undefined,
      plans: svcPlans,
      disclaimer: svcDisclaimer || undefined,
      requirements: svcRequirements || undefined,
      paymentType: effectivePaymentType,
      precautions: svcPrecautions,
    };

    try {
      if (activeServiceId.startsWith("new-")) {
        // Create
        const created = await createService(payload);
        setServices((prev) => [...prev, created]);
        activeServiceIdRef.current = created.id;
        selectService(created);
        toast.success("Service created successfully!");
        await refreshData(created.id);
      } else {
        // Update
        const updated = await updateService(activeServiceId, payload);
        setServices((prev) => prev.map((s) => (s.id === activeServiceId ? updated : s)));
        activeServiceIdRef.current = updated.id || activeServiceId;
        selectService(updated);
        toast.success("Service updated successfully!");
        await refreshData(updated.id || activeServiceId);
      }
    } catch (err) {
      toast.error((err as any)?.message || "Failed to save service");
    }
  };

  const handleDeleteService = async (id: string) => {
    const svcName = services.find((s) => s.id === id)?.title || "this service";
    if (!confirm(`Delete "${svcName}"?\n\nCustomers will no longer see it. This cannot be undone.`)) return;
    try {
      await deleteService(id);
      setServices((prev) => prev.filter((s) => s.id !== id));
      if (activeServiceId === id) {
        setActiveServiceId("");
        setSvcTitle("");
        setSvcPrice(0);
        setSvcDesc("");
        setSvcIncludes("");
        setSvcIncList([]);
        setSvcImage("");
        setSvcDisclaimer("");
        setSvcRequirements("");
        setSvcPlans([]);
        setSvcPaymentType("full");
        setSvcPricingMode("fixed");
        setSvcPrecautions([]);
      }
      toast.success("Service deleted");
      refreshData();
    } catch (err) {
      toast.error((err as any)?.message || "Failed to delete service");
    }
  };

  const triggerAddService = () => {
    resetServiceDrafts();
    const tempId = `new-${Date.now()}`;
    setActiveServiceId(tempId);
    setSvcCatId(categories[0]?.id || "");
    setSvcTitle("");
    setSvcPrice(0);
    setSvcDesc("");
    setSvcIncludes("");
    setSvcIncList([]);
    setSvcImage("");
    setSvcDisclaimer("");
    setSvcRequirements("");
    setSvcPlans([]);
    setSvcPaymentType("full");
    setSvcPricingMode("fixed");
    setSvcPrecautions([]);
    setSvcImageInputMode("url");
    setActiveTab("services");
    scrollToId("svc-editor");
  };

  // CRUD Handler - Booking
  const handleDeleteBooking = async (id: string) => {
    if (!confirm("Are you sure you want to cancel and remove this booking?")) return;
    try {
      await deleteBooking(id);
      setBookings((prev) => prev.filter((b) => b.id !== id));
      toast.success("Booking removed");
    } catch (err) {
      toast.error("Failed to remove booking");
    }
  };

  // CRUD Handler - Recent Transformations
  const clearTransForm = () => {
    setTransTitle("");
    setTransLocation("");
    setTransBeforeImage("");
    setTransAfterImage("");
    setSelectedTransId("");
    setIsEditingTrans(false);
    setTransBeforeImageInputMode("file");
    setTransAfterImageInputMode("file");
  };

  const handleUploadBeforeImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      toast.error("Image file is too heavy! Maximum size allowed is 5MB.", { icon: "⚖️" });
      return;
    }

    setIsUploadingBeforeImage(true);
    const toastId = toast.loading("Uploading before image...", { icon: "☁️" });

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`${ADMIN_API_URL}/api/upload`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Upload failed: ${res.status}`);
      }

      const data = await res.json();
      setTransBeforeImage(data.url);
      toast.success("Before image uploaded successfully!", { id: toastId, icon: "🎉" });
    } catch (err: any) {
      console.error("Before image upload error:", err);
      toast.error(err.message || "Failed to upload before image.", { id: toastId, icon: "❌" });
    } finally {
      setIsUploadingBeforeImage(false);
    }
  };

  const handleUploadAfterImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      toast.error("Image file is too heavy! Maximum size allowed is 5MB.", { icon: "⚖️" });
      return;
    }

    setIsUploadingAfterImage(true);
    const toastId = toast.loading("Uploading after image...", { icon: "☁️" });

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`${ADMIN_API_URL}/api/upload`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Upload failed: ${res.status}`);
      }

      const data = await res.json();
      setTransAfterImage(data.url);
      toast.success("After image uploaded successfully!", { id: toastId, icon: "🎉" });
    } catch (err: any) {
      console.error("After image upload error:", err);
      toast.error(err.message || "Failed to upload after image.", { id: toastId, icon: "❌" });
    } finally {
      setIsUploadingAfterImage(false);
    }
  };

  const handleSaveTransformation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transTitle || !transLocation || !transAfterImage) {
      toast.error("Title, Location and After Image are required.");
      return;
    }
    const payload = {
      title: transTitle,
      location: transLocation,
      beforeImage: transBeforeImage,
      afterImage: transAfterImage,
    };

    try {
      if (isEditingTrans && selectedTransId) {
        await updateRecentTransformation(selectedTransId, payload);
        toast.success("Transformation updated successfully!");
      } else {
        await addRecentTransformation(payload);
        toast.success("Transformation added successfully!");
      }
      clearTransForm();
      refreshData();
    } catch (err: any) {
      toast.error(err.message || "Failed to save transformation.");
    }
  };

  const handleEditTransformation = (t: RecentTransformation) => {
    setTransTitle(t.title);
    setTransLocation(t.location);
    setTransBeforeImage(t.beforeImage || "");
    setTransAfterImage(t.afterImage);
    setSelectedTransId(t.id);
    setIsEditingTrans(true);
    setTransBeforeImageInputMode(t.beforeImage ? "url" : "file");
    setTransAfterImageInputMode("url");
  };

  const handleDeleteTransformation = async (id: string) => {
    if (!confirm("Are you sure you want to delete this transformation?")) return;
    try {
      await deleteRecentTransformation(id);
      toast.success("Transformation deleted successfully!");
      refreshData();
    } catch (err: any) {
      toast.error(err.message || "Failed to delete transformation.");
    }
  };

  // Metrics calculation
  const totalRevenue = useMemo(() => {
    // cancelled bookings are not revenue
    return bookings.reduce((sum, b) => sum + (b.jobStatus === "Cancelled" ? 0 : Number(b.total) || 0), 0);
  }, [bookings]);

  const activeServicesCount = services.length;
  // Shared plan editor for the Services and Customized Clean tabs (plain helper, not a component,
  // so inputs keep focus). Plan state + handleAddSvcPlan already switch on the active tab.
  const renderPlanEditor = (plans: any[], priceHidden: boolean) => {
    const smallInputCls =
      "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-[#cb9f5a] focus:ring-2 focus:ring-[#cb9f5a]/20";
            // Editable chip list used for plan inclusions / exclusions
            const chipList = (
              items: string[],
              setItems: (fn: (prev: string[]) => string[]) => void,
              editIdx: number | null,
              setEditIdx: (v: number | null) => void,
              editVal: string,
              setEditVal: (v: string) => void,
              tone: "in" | "out",
            ) =>
              items.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {items.map((item, idx) =>
                    editIdx === idx ? (
                      <span key={idx} className="inline-flex items-center gap-1 rounded-lg border border-[#cb9f5a] bg-white px-2 py-1">
                        <input
                          value={editVal}
                          onChange={(e) => setEditVal(e.target.value)}
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              if (editVal.trim()) setItems((prev) => prev.map((it, i) => (i === idx ? editVal.trim() : it)));
                              setEditIdx(null);
                            } else if (e.key === "Escape") setEditIdx(null);
                          }}
                          onBlur={() => {
                            if (editVal.trim()) setItems((prev) => prev.map((it, i) => (i === idx ? editVal.trim() : it)));
                            setEditIdx(null);
                          }}
                          className="w-32 border-none bg-transparent text-xs text-slate-800 outline-none"
                        />
                      </span>
                    ) : (
                      <span
                        key={idx}
                        className={`inline-flex items-center gap-1.5 rounded-lg border py-1 pl-2.5 pr-1 text-xs font-medium ${
                          tone === "in" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setEditIdx(idx);
                            setEditVal(item);
                          }}
                          className="cursor-text"
                          title="Click to edit"
                        >
                          {tone === "in" ? "✓" : "✕"} {item}
                        </button>
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="grid h-5 w-5 cursor-pointer place-items-center rounded-md opacity-60 hover:bg-white hover:opacity-100"
                          aria-label="Remove"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ),
                  )}
                </div>
              );
    const planFormOpen = showPlanForm || editingPlanIdx !== null;
    return (
      <>
                            {plans.length > 0 && (
                              <div className="grid gap-3 lg:grid-cols-2">
                                {plans.map((p, idx) => {
                                  const editingThis = editingPlanIdx === idx;
                                  return (
                                    <div
                                      key={idx}
                                      className={`rounded-xl border-2 p-3 transition-all ${editingThis ? "border-[#cb9f5a] bg-[#faf8f5]" : "border-slate-200 bg-white"}`}
                                    >
                                      <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                          <p className="truncate text-sm font-black text-slate-800">{p.name}</p>
                                          <p className="mt-0.5 text-xs font-semibold text-slate-500">
                                            {priceHidden ? "Price hidden" : `₹${Number(p.price || 0).toLocaleString("en-IN")}`}
                                            {p.duration ? ` · ${p.duration}` : ""}
                                          </p>
                                        </div>
                                        {editingThis ? (
                                          <span className="shrink-0 rounded-full bg-[#cb9f5a]/20 px-2 py-0.5 text-[10px] font-bold text-[#7a5a22]">Editing…</span>
                                        ) : (
                                          <div className="flex shrink-0 gap-1">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                handleStartEditPlan(idx);
                                                setShowPlanForm(true);
                                              }}
                                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:border-[#cb9f5a] hover:text-[#002a22]"
                                            >
                                              <Edit3 className="h-3.5 w-3.5" /> Edit
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                if (confirm(`Remove plan "${p.name}"? (Saved when you click Save changes.)`)) handleRemoveSvcPlan(idx);
                                              }}
                                              className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                              aria-label="Remove plan"
                                              title="Remove plan"
                                            >
                                              <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                      {p.description && <p className="mt-2 line-clamp-2 text-xs text-slate-500">{p.description}</p>}
                                      {((p.includes || []).length > 0 || (p.excludes || []).length > 0) && (
                                        <p className="mt-2 text-[11px] font-semibold text-slate-400">
                                          {(p.includes || []).length} included · {(p.excludes || []).length} not included
                                        </p>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {planFormOpen ? (
                              <div className="space-y-3 rounded-xl border-2 border-dashed border-[#cb9f5a]/50 bg-[#faf8f5]/60 p-3.5">
                                <p className="text-sm font-black text-[#002a22]">
                                  {editingPlanIdx !== null ? `Edit plan: ${plans[editingPlanIdx]?.name || ""}` : "Add a plan"}
                                </p>
                                <div className="grid gap-3 sm:grid-cols-3">
                                  <div>
                                    <label className="text-xs font-bold text-slate-600">
                                      Plan name <span className="text-rose-500">*</span>
                                    </label>
                                    <input value={newPlanName} onChange={(e) => setNewPlanName(e.target.value)} placeholder="e.g. Premium" className={`${smallInputCls} mt-1`} />
                                  </div>
                                  <div>
                                    <label className="text-xs font-bold text-slate-600">Price (₹)</label>
                                    <input
                                      type="number"
                                      min={0}
                                      value={newPlanPrice || ""}
                                      onChange={(e) => setNewPlanPrice(Number(e.target.value) || 0)}
                                      placeholder="2999"
                                      className={`${smallInputCls} mt-1`}
                                    />
                                  </div>
                                  <div>
                                    <label className="text-xs font-bold text-slate-600">Duration</label>
                                    <input value={newPlanDuration} onChange={(e) => setNewPlanDuration(e.target.value)} placeholder="e.g. 5 hours" className={`${smallInputCls} mt-1`} />
                                  </div>
                                </div>
                                <div>
                                  <label className="text-xs font-bold text-slate-600">Short description</label>
                                  <input value={newPlanDesc} onChange={(e) => setNewPlanDesc(e.target.value)} placeholder="One line about this plan" className={`${smallInputCls} mt-1`} />
                                </div>
                                <div className="grid gap-4 lg:grid-cols-2">
                                  <div>
                                    <label className="text-xs font-bold text-emerald-700">✓ Included in this plan</label>
                                    <div className="mt-1 flex gap-2">
                                      <input
                                        value={newPlanIncludes}
                                        onChange={(e) => setNewPlanIncludes(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter") {
                                            e.preventDefault();
                                            if (newPlanIncludes.trim()) {
                                              setNewPlanIncItems((prev) => [...prev, newPlanIncludes.trim()]);
                                              setNewPlanIncludes("");
                                            }
                                          }
                                        }}
                                        placeholder="e.g. Fan cleaning"
                                        className={smallInputCls}
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (newPlanIncludes.trim()) {
                                            setNewPlanIncItems((prev) => [...prev, newPlanIncludes.trim()]);
                                            setNewPlanIncludes("");
                                          }
                                        }}
                                        className="grid w-10 shrink-0 cursor-pointer place-items-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                        aria-label="Add included point"
                                      >
                                        <Plus className="h-4 w-4" />
                                      </button>
                                    </div>
                                    {chipList(newPlanIncItems, setNewPlanIncItems, editingIncIdx, setEditingIncIdx, editIncVal, setEditIncVal, "in")}
                                  </div>
                                  <div>
                                    <label className="text-xs font-bold text-rose-700">✕ Not included</label>
                                    <div className="mt-1 flex gap-2">
                                      <input
                                        value={newPlanExcludes}
                                        onChange={(e) => setNewPlanExcludes(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter") {
                                            e.preventDefault();
                                            if (newPlanExcludes.trim()) {
                                              setNewPlanExcItems((prev) => [...prev, newPlanExcludes.trim()]);
                                              setNewPlanExcludes("");
                                            }
                                          }
                                        }}
                                        placeholder="e.g. Wall painting"
                                        className={smallInputCls}
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (newPlanExcludes.trim()) {
                                            setNewPlanExcItems((prev) => [...prev, newPlanExcludes.trim()]);
                                            setNewPlanExcludes("");
                                          }
                                        }}
                                        className="grid w-10 shrink-0 cursor-pointer place-items-center rounded-lg bg-rose-600 text-white hover:bg-rose-700"
                                        aria-label="Add not-included point"
                                      >
                                        <Plus className="h-4 w-4" />
                                      </button>
                                    </div>
                                    {chipList(newPlanExcItems, setNewPlanExcItems, editingExcIdx, setEditingExcIdx, editExcVal, setEditExcVal, "out")}
                                  </div>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const ok = !!newPlanName.trim();
                                      handleAddSvcPlan();
                                      if (ok) setShowPlanForm(false);
                                    }}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#002a22] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#003d31]"
                                  >
                                    <Check className="h-4 w-4 text-[#cb9f5a]" /> {editingPlanIdx !== null ? "Update plan" : "Add plan"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleCancelEditPlan();
                                      setShowPlanForm(false);
                                    }}
                                    className="cursor-pointer rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setShowPlanForm(true)}
                                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 py-2 text-sm font-bold text-slate-500 transition-all hover:border-[#cb9f5a] hover:bg-[#faf8f5] hover:text-[#7a5a22]"
                              >
                                <Plus className="h-4 w-4" /> Add a plan
                              </button>
                            )}
                          </>
    );
  };

  const categoriesCount = categories.length;
  const bookingsCount = bookings.length;

  // Live Duty & Operations Statistics
  const dutyStats = useMemo(() => {
    let total = bookings.length;
    let customQuotes = 0;
    let unassigned = 0;
    let assigned = 0;
    let accepted = 0;
    let started = 0;
    let arrived = 0;
    let ongoing = 0;
    let completed = 0;
    let issues = 0;

    bookings.forEach((b) => {
      const isQuote =
        b.isCommercialQuote ||
        b.serviceType === "commercial_quote" ||
        b.paymentMethod === "custom_quote" ||
        (typeof b.paymentStatus === "string" && b.paymentStatus.toLowerCase().includes("quote")) ||
        (Array.isArray(b.items) && b.items.some((it: any) => it.title?.includes("Quote") || it.details?.includes("Space:")));

      if (isQuote) {
        customQuotes++;
      }

      if (!b.technicianId) {
        unassigned++;
      } else {
        assigned++;
      }
      const st = (b.jobStatus || "").toLowerCase();
      if (st === "assigned" || st === "accepted") accepted++;
      else if (st === "started") started++;
      else if (st === "arrived") arrived++;
      else if (st === "ongoing") ongoing++;
      else if (st === "completed") completed++;
      else if (st === "issues") issues++;
    });

    return { total, customQuotes, unassigned, assigned, accepted, started, arrived, ongoing, completed, issues };
  }, [bookings]);

  // Filter items based on search and custom filters
  const filteredBookings = useMemo(() => {
    let result = [...bookings];

    // Helper: Is Custom Quote Booking
    const isCustomQuoteBooking = (b: any) =>
      b.isCommercialQuote ||
      b.serviceType === "commercial_quote" ||
      b.paymentMethod === "custom_quote" ||
      (typeof b.paymentStatus === "string" && b.paymentStatus.toLowerCase().includes("quote")) ||
      (Array.isArray(b.items) && b.items.some((it: any) => it.title?.includes("Quote") || it.details?.includes("Space:")));

    // 1. Text Search Query
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      result = result.filter(
        (b) =>
          b.customer?.name?.toLowerCase().includes(q) ||
          b.customer?.phone?.toLowerCase().includes(q) ||
          b.id?.toLowerCase().includes(q) ||
          b.customer?.address?.toLowerCase().includes(q) ||
          b.customer?.landmark?.toLowerCase().includes(q) ||
          b.technician?.name?.toLowerCase().includes(q) ||
          b.technicianName?.toLowerCase().includes(q),
      );
    }

    // 2. Payment Status Filter
    if (bookingPaymentFilter !== "all") {
      result = result.filter((b) => {
        const isQuote = isCustomQuoteBooking(b);
        if (bookingPaymentFilter === "custom_quote") return isQuote;

        const isFullyPaid =
          typeof b.paymentStatus === "string" && b.paymentStatus.includes("Paid In Full");
        const isPaid =
          typeof b.paymentStatus === "string" &&
          (b.paymentStatus.includes("Paid") || b.paymentStatus.includes("Success"));
        const isCod = !isPaid && !isFullyPaid && !isQuote;

        if (bookingPaymentFilter === "paid-in-full") return isFullyPaid;
        if (bookingPaymentFilter === "deposit-paid") return isPaid && !isFullyPaid;
        if (bookingPaymentFilter === "pending-cod") return isCod;
        return true;
      });
    }

    // 3. Date / Schedule Filter
    if (bookingDateFilter !== "all") {
      const todayStr = todayLocalStr(); // YYYY-MM-DD
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowStr = toLocalDateStr(tomorrow);

      result = result.filter((b) => {
        const dateStr = b.schedule?.date || ""; // YYYY-MM-DD format
        if (!dateStr) return false;

        if (bookingDateFilter === "today") {
          return dateStr === todayStr;
        }
        if (bookingDateFilter === "tomorrow") {
          return dateStr === tomorrowStr;
        }
        if (bookingDateFilter === "this-week") {
          const diffTime = new Date(dateStr).getTime() - new Date().getTime();
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          return diffDays >= -1 && diffDays <= 7;
        }
        if (bookingDateFilter === "this-month") {
          const d = new Date(dateStr);
          const now = new Date();
          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        }
        if (bookingDateFilter === "upcoming") {
          return new Date(dateStr) >= new Date(new Date().setHours(0, 0, 0, 0));
        }
        return true;
      });
    }

    // 4. Staff Duty Stage / Type Filter
    if (bookingDutyFilter !== "all") {
      if (bookingDutyFilter === "custom_quotes") {
        result = result.filter((b) => isCustomQuoteBooking(b));
      } else if (bookingDutyFilter === "unassigned") {
        result = result.filter((b) => !b.technicianId);
      } else if (bookingDutyFilter === "assigned") {
        result = result.filter((b) => !!b.technicianId);
      } else if (bookingDutyFilter === "accepted") {
        result = result.filter(
          (b) =>
            (b.jobStatus || "").toLowerCase() === "assigned" ||
            (b.jobStatus || "").toLowerCase() === "accepted",
        );
      } else {
        result = result.filter(
          (b) => (b.jobStatus || "").toLowerCase() === bookingDutyFilter.toLowerCase(),
        );
      }
    }

    // 5. Specific Technician Filter
    if (bookingTechFilter !== "all") {
      result = result.filter((b) => b.technicianId === bookingTechFilter);
    }

    // 6. Sort Order (Recent orders first by default)
    result.sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      if (timeA && timeB && timeA !== timeB && !isNaN(timeA) && !isNaN(timeB)) {
        return bookingSortOrder === "asc" ? timeA - timeB : timeB - timeA;
      }
      return bookingSortOrder === "asc"
        ? String(a.id || "").localeCompare(String(b.id || ""))
        : String(b.id || "").localeCompare(String(a.id || ""));
    });

    return result;
  }, [
    bookings,
    searchQuery,
    bookingPaymentFilter,
    bookingDateFilter,
    bookingDutyFilter,
    bookingTechFilter,
    bookingSortOrder,
  ]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 font-sans text-slate-800 relative">
      {/* Backdrop overlay for mobile sidebar */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR - Luxury dark emerald and gold branding */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-gradient-to-b from-[#002a22] to-[#001712] text-cream transition-transform duration-300 md:relative md:translate-x-0 border-r border-[#cb9f5a]/20 ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Logo Header */}
        <div className="flex items-center gap-3 px-6 py-6 border-b border-[#cb9f5a]/10">
          <div className="grid h-10 w-10 place-items-center rounded-xl gradient-gold shadow-gold text-navy">
            <Sparkles className="h-5.5 w-5.5 text-navy" />
          </div>
          <div>
            <div className="font-display font-extrabold text-base leading-tight tracking-wide text-white">
              TheDeep CleanerZ
            </div>
            <div className="text-[9px] font-bold uppercase tracking-[0.25em] text-[#cb9f5a]">
              PREMIUM ADMIN
            </div>
          </div>
        </div>

        {/* Quick Search */}
        <div className="px-4 py-4">
          <div className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2 border border-[#cb9f5a]/20 focus-within:border-[#cb9f5a]/50 focus-within:bg-white/10 transition-all">
            <Search className="h-4 w-4 text-[#cb9f5a]" />
            <input
              type="text"
              placeholder="Quick search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent text-xs text-cream placeholder:text-cream/30 outline-none"
            />
          </div>
        </div>

        {/* Navigation Menu Links */}
        <nav className="flex-1 space-y-1 px-3 overflow-y-auto scrollbar-none">
          <button
            onClick={() => {
              setActiveTab("dashboard");
              setIsSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "dashboard"
                ? "gradient-gold text-navy shadow-gold font-bold"
                : "text-cream/80 hover:bg-white/5 hover:text-white"
            }`}
          >
            <LayoutDashboard className="h-4.5 w-4.5" />
            <span>Dashboard</span>
          </button>

          <button
            onClick={() => {
              setActiveTab("categories");
              setIsSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "categories"
                ? "gradient-gold text-navy shadow-gold font-bold"
                : "text-cream/80 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Layers className="h-4.5 w-4.5" />
            <span>Categories</span>
          </button>

          <button
            onClick={() => {
              setActiveTab("services");
              setIsSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "services"
                ? "gradient-gold text-navy shadow-gold font-bold"
                : "text-cream/80 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Wrench className="h-4.5 w-4.5" />
            <span>Services</span>
          </button>

          <button
            onClick={() => {
              setActiveTab("customized");
              setIsSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "customized"
                ? "gradient-gold text-navy shadow-gold font-bold"
                : "text-cream/80 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Armchair className="h-4.5 w-4.5" />
            <span>Customized Clean</span>
          </button>

          <button
            onClick={() => {
              setActiveTab("bookings");
              setIsSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "bookings"
                ? "gradient-gold text-navy shadow-gold font-bold"
                : "text-cream/80 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Calendar className="h-4.5 w-4.5" />
            <span>Bookings</span>
            {bookingsCount > 0 && (
              <span
                className={`ml-auto rounded-full px-2 py-0.5 text-2xs font-extrabold ${
                  activeTab === "bookings"
                    ? "bg-[#002a22] text-white"
                    : "bg-[#cb9f5a]/25 text-[#cb9f5a] border border-[#cb9f5a]/30"
                }`}
              >
                {bookingsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              setActiveTab("calendar");
              setIsSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "calendar"
                ? "gradient-gold text-navy shadow-gold font-bold"
                : "text-cream/80 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Calendar className="h-4.5 w-4.5" />
            <span>Booking Calendar</span>
          </button>

          <button
            onClick={() => {
              setActiveTab("blocked-dates");
              setIsSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "blocked-dates"
                ? "gradient-gold text-navy shadow-gold font-bold"
                : "text-cream/80 hover:bg-white/5 hover:text-white"
            }`}
          >
            <CalendarOff className="h-4.5 w-4.5 text-rose-400" />
            <span>Date Block &amp; Holidays</span>
            {blockedDatesList.length > 0 && (
              <span
                className={`ml-auto rounded-full px-2 py-0.5 text-2xs font-extrabold ${
                  activeTab === "blocked-dates"
                    ? "bg-[#002a22] text-white"
                    : "bg-rose-500/25 text-rose-300 border border-rose-500/30"
                }`}
              >
                {blockedDatesList.length}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              setActiveTab("reschedules");
              setIsSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "reschedules"
                ? "gradient-gold text-navy shadow-gold font-bold"
                : "text-cream/80 hover:bg-white/5 hover:text-white"
            }`}
          >
            <RefreshCw className="h-4.5 w-4.5" />
            <span>Reschedules</span>
            {rescheduleLogsList.length > 0 && (
              <span
                className={`ml-auto rounded-full px-2 py-0.5 text-2xs font-extrabold ${
                  activeTab === "reschedules"
                    ? "bg-[#002a22] text-white"
                    : "bg-[#cb9f5a]/25 text-[#cb9f5a] border border-[#cb9f5a]/30"
                }`}
              >
                {rescheduleLogsList.length}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              setActiveTab("users");
              setIsSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "users"
                ? "gradient-gold text-navy shadow-gold font-bold"
                : "text-cream/80 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Users className="h-4.5 w-4.5" />
            <span>Users</span>
            {users.length > 0 && (
              <span
                className={`ml-auto rounded-full px-2 py-0.5 text-2xs font-extrabold ${
                  activeTab === "users"
                    ? "bg-[#002a22] text-white"
                    : "bg-[#cb9f5a]/25 text-[#cb9f5a] border border-[#cb9f5a]/30"
                }`}
              >
                {users.length}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              setActiveTab("inquiries");
              setIsSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "inquiries"
                ? "gradient-gold text-navy shadow-gold font-bold"
                : "text-cream/80 hover:bg-white/5 hover:text-white"
            }`}
          >
            <InquiryIcon className="h-4.5 w-4.5" />
            <span>Inquiries</span>
            {newInquiryCount > 0 && (
              <span
                className={`ml-auto rounded-full px-2 py-0.5 text-2xs font-extrabold ${
                  activeTab === "inquiries"
                    ? "bg-[#002a22] text-white"
                    : "bg-[#cb9f5a]/25 text-[#cb9f5a] border border-[#cb9f5a]/30"
                }`}
              >
                {newInquiryCount}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              setActiveTab("coupons");
              setIsSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "coupons"
                ? "gradient-gold text-navy shadow-gold font-bold"
                : "text-cream/80 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Gift className="h-4.5 w-4.5" />
            <span>Coupons</span>
            {coupons.length > 0 && (
              <span
                className={`ml-auto rounded-full px-2 py-0.5 text-2xs font-extrabold ${
                  activeTab === "coupons"
                    ? "bg-[#002a22] text-white"
                    : "bg-[#cb9f5a]/25 text-[#cb9f5a] border border-[#cb9f5a]/30"
                }`}
              >
                {coupons.length}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              setActiveTab("technicians");
              setIsSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "technicians"
                ? "gradient-gold text-navy shadow-gold font-bold"
                : "text-cream/80 hover:bg-white/5 hover:text-white"
            }`}
          >
            <UserCheck className="h-4.5 w-4.5" />
            <span>Technicians</span>
            {technicians.length > 0 && (
              <span
                className={`ml-auto rounded-full px-2 py-0.5 text-2xs font-extrabold ${
                  activeTab === "technicians"
                    ? "bg-[#002a22] text-white"
                    : "bg-[#cb9f5a]/25 text-[#cb9f5a] border border-[#cb9f5a]/30"
                }`}
              >
                {technicians.length}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              setActiveTab("admins");
              setIsSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "admins"
                ? "gradient-gold text-navy shadow-gold font-bold"
                : "text-cream/80 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Shield className="h-4.5 w-4.5" />
            <span>Admin Settings</span>
            {admins.length > 0 && (
              <span
                className={`ml-auto rounded-full px-2 py-0.5 text-2xs font-extrabold ${
                  activeTab === "admins"
                    ? "bg-[#002a22] text-white"
                    : "bg-[#cb9f5a]/25 text-[#cb9f5a] border border-[#cb9f5a]/30"
                }`}
              >
                {admins.length}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              setActiveTab("transformations");
              setIsSidebarOpen(false);
            }}
            className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "transformations"
                ? "gradient-gold text-navy shadow-gold font-bold"
                : "text-cream/80 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Sparkles className="h-4.5 w-4.5" />
            <span>Transformations</span>
            {transformations.length > 0 && (
              <span
                className={`ml-auto rounded-full px-2 py-0.5 text-2xs font-extrabold ${
                  activeTab === "transformations"
                    ? "bg-[#002a22] text-white"
                    : "bg-[#cb9f5a]/25 text-[#cb9f5a] border border-[#cb9f5a]/30"
                }`}
              >
                {transformations.length}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              navigate({ to: "/", search: { category: undefined, cart: undefined } });
              setIsSidebarOpen(false);
            }}
            className="flex w-full items-center gap-3.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-cream/70 hover:bg-white/5 hover:text-cream transition-all cursor-pointer border-t border-[#cb9f5a]/10 mt-6"
          >
            <HomeIcon className="h-4 w-4 text-[#cb9f5a]" />
            <span>Main Website View</span>
          </button>
        </nav>

        {/* Footer Logout Info */}
        <div className="p-4 border-t border-[#cb9f5a]/10 flex items-center justify-between text-xs text-cream/50">
          <div className="truncate">
            <div className="font-bold text-white truncate">System Admin</div>
            <div className="text-[10px] font-semibold text-cream/40">admin@cleanerz.com</div>
          </div>
          <button
            onClick={onLogout}
            title="Log Out"
            className="p-2 rounded-lg hover:bg-white/10 hover:text-white transition-all cursor-pointer"
          >
            <LogOut className="h-4 w-4 text-red-400" />
          </button>
        </div>
      </aside>

      {/* MAIN CONTAINER */}
      <main className="flex flex-1 flex-col overflow-hidden bg-[#faf8f5]">
        {/* TOP HEADER */}
        <header className="flex h-16 items-center justify-between border-b border-[#cb9f5a]/10 bg-white px-8 shadow-sm">
          {/* Active Tab Label */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 -ml-2 mr-2 rounded-lg text-slate-500 hover:bg-slate-100 md:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-semibold text-slate-400">Admin</span>
            <span className="text-sm font-semibold text-slate-300">/</span>
            <h1 className="text-sm font-bold text-[#002a22] capitalize">{activeTab}</h1>
          </div>

          {/* Administrator Profile / Logout Action */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2.5">
              <div className="text-right">
                <div className="text-xs font-bold text-[#002a22]">System Admin</div>
                <div className="text-[9px] font-extrabold uppercase tracking-wider text-[#cb9f5a]">
                  ADMINISTRATOR
                </div>
              </div>
              <div className="grid h-9 w-9 place-items-center rounded-full bg-[#cb9f5a]/10 text-[#cb9f5a] border border-[#cb9f5a]/20 font-bold text-sm">
                SA
              </div>
            </div>
            <div className="h-6 w-px bg-[#cb9f5a]/20" />
            <button
              onClick={onLogout}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-550 hover:text-red-500 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" /> LOGOUT
            </button>
          </div>
        </header>

        {/* WORKSPACE AREA */}
        <div className="flex-1 overflow-y-auto p-8 font-sans">
          {/* SYNC PIL & CONSOLE NAME HEADER */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[10px] font-extrabold text-emerald-700 border border-emerald-500/20 shadow-sm uppercase tracking-wide">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Engine Connected | Synced at {syncTime || "00:00:00"}
              </div>
              <h2 className="mt-2.5 font-display text-3xl font-bold tracking-tight text-[#002a22]">
                CleanerZ Console
              </h2>
              <p className="mt-0.5 text-[10px] font-bold text-[#cb9f5a] tracking-wider uppercase">
                REAL-TIME CATALOG ADMINISTRATION & CUSTOMER BOOKING ANALYTICS
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => handleOpenManualBooking()}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#002a22] via-[#013b2f] to-[#002a22] hover:from-[#01382c] hover:to-[#001f19] border border-[#cb9f5a]/40 px-4 h-10 text-xs font-bold text-white shadow-sm hover:shadow-md active:scale-95 transition-all cursor-pointer"
              >
                <Plus className="h-4 w-4 text-[#cb9f5a]" />
                <span>+ OFFLINE BOOKING & LOCK SLOT</span>
              </button>

              <button
                onClick={() => { refreshData(); }}
                disabled={isRefreshing}
                className="grid h-10 w-10 place-items-center rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 shadow-sm active:scale-95 transition-all disabled:opacity-50"
                title="Force reload catalog and bookings"
              >
                <RefreshCw className={`h-4.5 w-4.5 ${isRefreshing ? "animate-spin" : ""}`} />
              </button>

              <button
                onClick={triggerAddService}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-5 h-10 text-xs font-bold text-white shadow-md shadow-rose-600/10 active:scale-95 transition-all"
              >
                <Plus className="h-4 w-4" /> LAUNCH NEW SERVICE
              </button>
            </div>
          </div>

          {/* DASHBOARD TAB CONTROLS */}
          {activeTab === "dashboard" && (
            <div className="space-y-8">
              {/* METRIC CARD WIDGETS GRID */}
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {/* Verified Sales */}
                <div className="relative rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:shadow-md">
                  <div className="absolute top-5 right-5 grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-[#d91b5c]">
                    <ShoppingCart className="h-5 w-5" />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    VERIFIED BOOKINGS
                  </span>
                  <div className="mt-2 font-display text-2xl font-black text-slate-900">
                    {bookingsCount} Bookings
                  </div>
                  <p className="mt-1 text-2xs text-slate-500">Secure Appointments Booked</p>
                  <div className="mt-4 flex items-center gap-1.5 text-3xs font-semibold text-emerald-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> LIVE GATEWAY
                  </div>
                </div>

                {/* Expected Revenue */}
                <div className="relative rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:shadow-md">
                  <div className="absolute top-5 right-5 grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                    <Wallet className="h-5 w-5" />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    EXPECTED YIELD
                  </span>
                  <div className="mt-2 font-display text-2xl font-black text-slate-900">
                    ₹{totalRevenue.toLocaleString("en-IN")}
                  </div>
                  <p className="mt-1 text-2xs text-slate-500">All Scheduled Bookings Value</p>
                  <div className="mt-4 flex items-center gap-1.5 text-3xs font-semibold text-emerald-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> GROSS VALUE
                  </div>
                </div>

                {/* Categories Count */}
                <div className="relative rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:shadow-md">
                  <div className="absolute top-5 right-5 grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-600">
                    <Layers className="h-5 w-5" />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    CATALOG CATEGORIES
                  </span>
                  <div className="mt-2 font-display text-2xl font-black text-slate-900">
                    {categoriesCount} Categories
                  </div>
                  <p className="mt-1 text-2xs text-slate-500">Standardized Service Divisions</p>
                  <div className="mt-4 flex items-center gap-1.5 text-3xs font-semibold text-emerald-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> ACTIVE STRUCTURE
                  </div>
                </div>

                {/* Services Count */}
                <div className="relative rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:shadow-md">
                  <div className="absolute top-5 right-5 grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-600">
                    <Wrench className="h-5 w-5" />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    ACTIVE SERVICES
                  </span>
                  <div className="mt-2 font-display text-2xl font-black text-slate-900">
                    {activeServicesCount} Packages
                  </div>
                  <p className="mt-1 text-2xs text-slate-500">Live Custom Packages Offered</p>
                  <div className="mt-4 flex items-center gap-1.5 text-3xs font-semibold text-emerald-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> REALTIME CATALOG
                  </div>
                </div>
              </div>

              {/* ANALYTICS CHARTS SECTION */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-5 mb-6">
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                      <span>📊</span> Console Analytics & Yield Reports
                    </h3>
                    <p className="text-xs text-slate-555 mt-0.5 font-sans font-medium">
                      Visual analysis of order volumes, billing distributions, and daily expected yields.
                    </p>
                  </div>

                  {/* Period selection controls */}
                  <div className="flex flex-wrap items-center gap-2 font-sans">
                    {/* View Type Toggle */}
                    <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200">
                      {(["daily", "monthly", "custom"] as const).map((type) => (
                        <button
                          key={type}
                          onClick={() => setAnalyticsFilterType(type)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold uppercase transition-all cursor-pointer ${
                            analyticsFilterType === type
                              ? "bg-white text-[#002a22] shadow-xs"
                              : "text-slate-400 hover:text-slate-700"
                          }`}
                        >
                          {type === "daily" ? "Daily" : type === "monthly" ? "Monthly" : "Custom Date"}
                        </button>
                      ))}
                    </div>

                    {/* Daily Specific Options */}
                    {analyticsFilterType === "daily" && (
                      <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200">
                        {([7, 15, 30] as const).map((days) => (
                          <button
                            key={days}
                            onClick={() => setDailyRangeOption(days)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                              dailyRangeOption === days
                                ? "bg-white text-[#cb9f5a] shadow-xs font-bold"
                                : "text-slate-400 hover:text-slate-650"
                            }`}
                          >
                            {days}D
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Custom Range Date Pickers */}
                    {analyticsFilterType === "custom" && (
                      <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
                        <input
                          type="date"
                          value={customStartDate}
                          onChange={(e) => setCustomStartDate(e.target.value)}
                          className="bg-transparent border-0 text-xs font-bold text-slate-700 focus:outline-none focus:ring-0 p-0 cursor-pointer"
                        />
                        <span className="text-slate-350 text-xs font-bold">to</span>
                        <input
                          type="date"
                          value={customEndDate}
                          onChange={(e) => setCustomEndDate(e.target.value)}
                          className="bg-transparent border-0 text-xs font-bold text-slate-700 focus:outline-none focus:ring-0 p-0 cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Grid container for charts */}
                <div className="grid gap-6 lg:grid-cols-2">
                  {/* Card 1: Orders Volume Trend */}
                  <div className="rounded-xl border border-slate-150/80 bg-slate-50/40 p-4">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-450">
                          📦 Booking Orders Received
                        </h4>
                        <span className="text-[10px] text-[#cb9f5a] font-bold">Total booked frequency count</span>
                      </div>
                      <div className="rounded-lg bg-emerald-500/10 px-2 py-0.5 text-3xs font-extrabold text-emerald-700 uppercase">
                        Volume Trend
                      </div>
                    </div>

                    <div className="h-64 w-full font-mono text-[10px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                          <defs>
                            <linearGradient id="colorOrders" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#cb9f5a" stopOpacity={0.4} />
                              <stop offset="95%" stopColor="#cb9f5a" stopOpacity={0.0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#002a22" strokeOpacity={0.07} />
                          <XAxis 
                            dataKey="label" 
                            stroke="#8c9ba5" 
                            fontSize={10} 
                            fontWeight="bold"
                            tickLine={false} 
                            axisLine={false} 
                          />
                          <YAxis 
                            stroke="#8c9ba5" 
                            fontSize={10} 
                            fontWeight="bold"
                            tickLine={false} 
                            axisLine={false} 
                            allowDecimals={false}
                          />
                          <Tooltip 
                            contentStyle={{ 
                              backgroundColor: "#002a22", 
                              color: "#fdfcf7", 
                              borderRadius: "12px", 
                              border: "1px solid #cb9f5a30",
                              fontSize: "11px",
                              fontFamily: "sans-serif"
                            }} 
                            labelStyle={{ color: "#cb9f5a", fontWeight: "bold" }}
                          />
                          <Area 
                            type="monotone" 
                            dataKey="orders" 
                            name="Orders" 
                            stroke="#cb9f5a" 
                            strokeWidth={2.5} 
                            fillOpacity={1} 
                            fill="url(#colorOrders)" 
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Card 2: Billing Expected Revenue & Yield */}
                  <div className="rounded-xl border border-slate-150/80 bg-slate-50/40 p-4">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-450">
                          💰 Revenue & Yield Stream
                        </h4>
                        <span className="text-[10px] text-emerald-600 font-bold">Gross financial invoices value</span>
                      </div>
                      <div className="rounded-lg bg-[#002a22]/10 px-2 py-0.5 text-3xs font-extrabold text-[#002a22] uppercase">
                        Yield Flow
                      </div>
                    </div>

                    <div className="h-64 w-full font-mono text-[10px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#002a22" strokeOpacity={0.07} />
                          <XAxis 
                            dataKey="label" 
                            stroke="#8c9ba5" 
                            fontSize={10} 
                            fontWeight="bold"
                            tickLine={false} 
                            axisLine={false} 
                          />
                          <YAxis 
                            stroke="#8c9ba5" 
                            fontSize={10} 
                            fontWeight="bold"
                            tickLine={false} 
                            axisLine={false}
                            tickFormatter={(v) => `₹${v}`}
                          />
                          <Tooltip 
                            formatter={(value) => [`₹${value}`, "Revenue"]}
                            contentStyle={{ 
                              backgroundColor: "#002a22", 
                              color: "#fdfcf7", 
                              borderRadius: "12px", 
                              border: "1px solid #cb9f5a30",
                              fontSize: "11px",
                              fontFamily: "sans-serif"
                            }} 
                            labelStyle={{ color: "#cb9f5a", fontWeight: "bold" }}
                          />
                          <Bar 
                            dataKey="revenue" 
                            name="Revenue (₹)" 
                            fill="#004d3e" 
                            radius={[6, 6, 0, 0]} 
                            maxBarSize={45}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </div>

              {/* LIVE STAFF OPERATIONS DUTY SUMMARY WIDGET */}
              <div className="rounded-2xl border border-[#cb9f5a]/20 bg-gradient-to-br from-[#002a22] via-[#01352a] to-[#001f19] p-6 text-white shadow-md">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4 mb-4">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#cb9f5a]/20 text-[#cb9f5a] border border-[#cb9f5a]/30">
                      <Activity className="h-5 w-5 animate-pulse" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold text-white">
                        Live Staff Duty Operations
                      </h3>
                      <p className="text-xs text-cream/70 font-medium">
                        Real-time snapshot of technician job acceptance and field execution.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveTab("bookings")}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#cb9f5a] hover:underline cursor-pointer"
                  >
                    Open Full Duty Board <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                  <div
                    onClick={() => {
                      setBookingDutyFilter("unassigned");
                      setActiveTab("bookings");
                    }}
                    className={`p-3 rounded-xl border transition-all cursor-pointer ${
                      dutyStats.unassigned > 0
                        ? "bg-amber-500/20 border-amber-400/40 text-amber-300 hover:bg-amber-500/30 animate-pulse"
                        : "bg-white/5 border-white/10 text-white/80 hover:bg-white/10"
                    }`}
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider block">📢 Unassigned</span>
                    <span className="text-lg font-black text-white">{dutyStats.unassigned}</span>
                  </div>

                  <div
                    onClick={() => {
                      setBookingDutyFilter("accepted");
                      setActiveTab("bookings");
                    }}
                    className="p-3 rounded-xl bg-white/5 border border-white/10 text-indigo-300 hover:bg-white/10 transition-all cursor-pointer"
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider block">🤝 Accepted</span>
                    <span className="text-lg font-black text-white">{dutyStats.accepted}</span>
                  </div>

                  <div
                    onClick={() => {
                      setBookingDutyFilter("started");
                      setActiveTab("bookings");
                    }}
                    className="p-3 rounded-xl bg-white/5 border border-white/10 text-blue-300 hover:bg-white/10 transition-all cursor-pointer"
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider block">🚗 En Route</span>
                    <span className="text-lg font-black text-white">{dutyStats.started}</span>
                  </div>

                  <div
                    onClick={() => {
                      setBookingDutyFilter("arrived");
                      setActiveTab("bookings");
                    }}
                    className="p-3 rounded-xl bg-white/5 border border-white/10 text-cyan-300 hover:bg-white/10 transition-all cursor-pointer"
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider block">📍 Arrived</span>
                    <span className="text-lg font-black text-white">{dutyStats.arrived}</span>
                  </div>

                  <div
                    onClick={() => {
                      setBookingDutyFilter("ongoing");
                      setActiveTab("bookings");
                    }}
                    className="p-3 rounded-xl bg-white/5 border border-white/10 text-amber-300 hover:bg-white/10 transition-all cursor-pointer"
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider block">🧼 Cleaning</span>
                    <span className="text-lg font-black text-white">{dutyStats.ongoing}</span>
                  </div>

                  <div
                    onClick={() => {
                      setBookingDutyFilter("completed");
                      setActiveTab("bookings");
                    }}
                    className="p-3 rounded-xl bg-white/5 border border-white/10 text-emerald-300 hover:bg-white/10 transition-all cursor-pointer"
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider block">✅ Done</span>
                    <span className="text-lg font-black text-white">{dutyStats.completed}</span>
                  </div>

                  <div
                    onClick={() => {
                      setBookingDutyFilter("issues");
                      setActiveTab("bookings");
                    }}
                    className={`p-3 rounded-xl border transition-all cursor-pointer ${
                      dutyStats.issues > 0
                        ? "bg-rose-500/20 border-rose-400/40 text-rose-300 hover:bg-rose-500/30 animate-pulse"
                        : "bg-white/5 border-white/10 text-white/80 hover:bg-white/10"
                    }`}
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider block">⚠️ Issues</span>
                    <span className="text-lg font-black text-white">{dutyStats.issues}</span>
                  </div>
                </div>
              </div>

              {/* RECENT BOOKINGS TABLE */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      Recent Scheduled Bookings
                    </h3>
                    <p className="text-xs text-slate-500">
                      Overview of the last 5 client bookings registered in system.
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab("bookings")}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:text-rose-700 transition-colors"
                  >
                    View All Bookings <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 text-xs font-bold">
                        <th className="pb-3 pt-1">Booking ID</th>
                        <th className="pb-3 pt-1">Client Name</th>
                        <th className="pb-3 pt-1">Mobile</th>
                        <th className="pb-3 pt-1">Schedule Date</th>
                        <th className="pb-3 pt-1">City</th>
                        <th className="pb-3 pt-1 text-right">Invoice Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 text-slate-700">
                      {bookings
                        .slice(0, 5)
                        .reverse()
                        .map((b) => (
                          <tr key={b.id} className="hover:bg-slate-50/50">
                            <td className="py-3.5 font-mono text-xs font-bold text-slate-400">
                              {b.id}
                            </td>
                            <td className="py-3.5 font-semibold text-slate-800">
                              {b.customer?.name || "Anonymous Client"}
                            </td>
                            <td className="py-3.5">
                              {b.customer?.phone ? `+91 ${b.customer.phone}` : "No phone"}
                            </td>
                            <td className="py-3.5 font-semibold text-slate-600">
                              {b.schedule?.date || "No date"} ({b.schedule?.time || "Anytime"})
                            </td>
                            <td className="py-3.5 text-xs font-bold text-slate-500 uppercase">
                              {b.customer?.city || "Bengaluru"}
                            </td>
                            <td className="py-3.5 text-right font-bold text-slate-800">
                              ₹{b.total}
                            </td>
                          </tr>
                        ))}
                      {bookings.length === 0 && (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-8 text-center text-slate-400 text-xs italic"
                          >
                            No bookings registered in system database yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* CATEGORIES TAB CONTROLS */}
          {activeTab === "categories" && (() => {
            const isNewCat = activeCategoryId.startsWith("new-");
            const isSubCat = categorySubTab === "sub";
            const isQuoteCat = (c: AdminCategory) =>
              c.paymentType === "custom_quote" || (c as any).payment_type === "custom_quote" || c.paymentType === "quote";
            const mainCats = categories.filter(
              (c) => !c.parentId || !categories.some((p) => p.id === c.parentId),
            );
            const subsOf = (id: string) => categories.filter((c) => c.parentId === id);
            const svcCountOf = (id: string) => services.filter((s) => s.categoryId === id).length;
            const totalSvcOfMain = (id: string) =>
              svcCountOf(id) + subsOf(id).reduce((sum, sub) => sum + svcCountOf(sub.id), 0);
            const q = catSearch.trim().toLowerCase();
            const matches = (c: AdminCategory) => !q || (c.title || "").toLowerCase().includes(q);
            const visibleMains = mainCats.filter((m) => matches(m) || subsOf(m.id).some(matches));
            // "#2  ◀ ▶" — position among its siblings + move buttons (plain helper, not a component)
            const orderCtl = (c: AdminCategory, siblings: AdminCategory[], dark: boolean) => {
              const i = siblings.findIndex((x) => x.id === c.id);
              const btn = `grid h-7 w-7 cursor-pointer place-items-center rounded-lg transition-all disabled:cursor-not-allowed disabled:opacity-30 ${
                dark ? "bg-white/10 text-white hover:bg-white/20" : "border border-slate-200 bg-white text-slate-600 hover:border-[#cb9f5a] hover:text-[#002a22]"
              }`;
              return (
                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                  <span
                    className={`mr-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-black ${dark ? "bg-[#cb9f5a] text-[#002a22]" : "bg-[#002a22] text-[#cb9f5a]"}`}
                    title="Position on the website"
                  >
                    #{i + 1}
                  </span>
                  <button
                    type="button"
                    disabled={i <= 0 || reorderingCat}
                    onClick={() => moveCategory(c.id, -1)}
                    className={btn}
                    aria-label="Move earlier"
                    title="Move earlier (show before)"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={i >= siblings.length - 1 || reorderingCat}
                    onClick={() => moveCategory(c.id, 1)}
                    className={btn}
                    aria-label="Move later"
                    title="Move later (show after)"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              );
            };
            const parentCat = catParentId ? categories.find((c) => c.id === catParentId) : undefined;
            const currentSubs = !isNewCat && !isSubCat ? subsOf(activeCategoryId) : [];
            const directSvcCount = !isNewCat ? svcCountOf(activeCategoryId) : 0;
            const emojiChoices = EMOJI_OPTIONS.includes(catEmoji) ? EMOJI_OPTIONS : [catEmoji, ...EMOJI_OPTIONS];
            const labelCls = "block text-xs font-bold text-slate-600";
            const inputCls =
              "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition-all placeholder:font-normal placeholder:text-slate-400 focus:border-[#cb9f5a] focus:ring-2 focus:ring-[#cb9f5a]/20";
            // Plain helper (not a component) so inputs inside don't remount and lose focus.
            const section = (num: number, title: string, hint: string, body: React.ReactNode) => (
              <section className="space-y-3">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="grid h-5 w-5 shrink-0 translate-y-[3px] place-items-center rounded-full bg-[#002a22] text-[10px] font-black text-[#cb9f5a]">
                    {num}
                  </span>
                  <h4 className="text-[13px] font-black text-[#002a22]">{title}</h4>
                  <span className="text-[11px] text-slate-400">{hint}</span>
                </div>
                <div className="min-w-0 space-y-3">{body}</div>
              </section>
            );
            const addInclusion = () => {
              if (catIncludes.trim()) {
                setCatIncList((prev) => [...prev, catIncludes.trim()]);
                setCatIncludes("");
              }
            };

            return (
              <div className="space-y-6">
                {/* ───────── TOP: main categories as cards; click one to open it below ───────── */}
                <div id="cat-list" className="scroll-mt-4 rounded-3xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex flex-col gap-4 border-b border-slate-100 p-5 md:flex-row md:items-center md:justify-between md:px-7">
                    <div>
                      <h3 className="text-lg font-black text-[#002a22]">Your catalog</h3>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">
                        {mainCats.length} main categories · {categories.length - mainCats.length} sub-categories · {services.length} services
                      </p>
                    </div>
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                      <div className="relative sm:w-72">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          value={catSearch}
                          onChange={(e) => setCatSearch(e.target.value)}
                          placeholder="Search categories…"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-9 text-sm text-slate-700 outline-none transition-all focus:border-[#cb9f5a] focus:bg-white"
                        />
                        {catSearch && (
                          <button
                            type="button"
                            onClick={() => setCatSearch("")}
                            className="absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            aria-label="Clear search"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => startNewCategory()}
                        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#002a22] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#003d31] active:scale-[0.98]"
                      >
                        <Plus className="h-4 w-4 text-[#cb9f5a]" /> New main category
                      </button>
                    </div>
                  </div>

                  {/* The main category cards */}
                  <div className="grid gap-4 p-4 sm:grid-cols-2 md:p-6 xl:grid-cols-3">
                    {visibleMains.map((parent) => {
                      const subs = subsOf(parent.id);
                      const isOpen = openCatGroup === parent.id;
                      const svcTotal = totalSvcOfMain(parent.id);
                      return (
                        <div
                          key={parent.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setOpenCatGroup(isOpen ? "" : parent.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setOpenCatGroup(isOpen ? "" : parent.id);
                            }
                          }}
                          className={`group relative flex cursor-pointer flex-col rounded-2xl border-2 p-5 text-left transition-all ${
                            isOpen
                              ? "border-[#cb9f5a] bg-[#002a22] text-white shadow-lg"
                              : "border-slate-100 bg-[#faf8f5] hover:-translate-y-0.5 hover:border-[#cb9f5a]/50 hover:shadow-md"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white text-3xl shadow-xs">
                              {parent.emoji || "✨"}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {isQuoteCat(parent) && (
                                <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                  Quote
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenCatGroup(parent.id);
                                  selectCategory(parent);
                                  scrollToId("cat-editor");
                                }}
                                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all ${
                                  isOpen
                                    ? "bg-white/10 text-white hover:bg-white/20"
                                    : "border border-slate-200 bg-white text-slate-600 hover:border-[#cb9f5a] hover:text-[#002a22]"
                                }`}
                                title="Edit this main category"
                              >
                                <Edit3 className="h-3.5 w-3.5" /> Edit
                              </button>
                            </div>
                          </div>
                          <p className="mt-4 line-clamp-2 text-base font-black leading-snug" title={parent.title}>
                            {parent.title}
                          </p>
                          <p className={`mt-1 text-xs font-semibold ${isOpen ? "text-white/60" : "text-slate-500"}`}>
                            {subs.length} sub-categor{subs.length === 1 ? "y" : "ies"} · {svcTotal} service{svcTotal === 1 ? "" : "s"}
                          </p>
                          <div className="mt-4 flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-bold ${
                                isOpen ? "text-[#cb9f5a]" : "text-[#9a7432] group-hover:text-[#7a5a22]"
                              }`}
                            >
                              {isOpen ? "Opened below" : "Click to open"}
                              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen ? "" : "-rotate-90"}`} />
                            </span>
                            {orderCtl(parent, mainCats, isOpen)}
                          </div>
                        </div>
                      );
                    })}

                    {isNewCat && !isSubCat && (
                      <div className="flex min-h-[170px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#cb9f5a] bg-[#faf8f5] p-5 text-center text-sm font-bold text-[#9a7432]">
                        <span className="text-3xl leading-none">{catEmoji}</span>
                        <span className="line-clamp-2">{catTitle.trim() || "New main category (editing below)…"}</span>
                      </div>
                    )}
                  </div>

                  {categories.length === 0 && !isNewCat && (
                    <div className="px-4 pb-10 text-center">
                      <Folder className="mx-auto h-8 w-8 text-slate-300" />
                      <p className="mt-2 text-sm font-semibold text-slate-500">No categories yet</p>
                      <p className="text-xs text-slate-400">Click “New main category” to start.</p>
                    </div>
                  )}
                  {categories.length > 0 && q && visibleMains.length === 0 && (
                    <p className="px-4 pb-8 text-center text-sm text-slate-400">No category matches “{catSearch}”.</p>
                  )}
                  {categories.length > 0 && visibleMains.length > 0 && (
                    <p className="px-6 pb-6 text-center text-xs font-semibold text-slate-400">
                      Click a card to see its sub-categories and services · use ◀ ▶ to change the order (#1 is shown first on the website).
                    </p>
                  )}
                </div>

                {/* ───────── OPENED CATEGORY: what is inside it ───────── */}
                {(() => {
                  const parent = mainCats.find((c) => c.id === openCatGroup);
                  if (!parent) return null;
                  const subs = subsOf(parent.id);
                  const directSvcs = services.filter((s) => s.categoryId === parent.id);
                  const creatingHere = isNewCat && isSubCat && catParentId === parent.id;
                  const svcLine = (s: any) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        selectService(s);
                        setActiveTab("services");
                        scrollToId("svc-editor");
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] text-slate-600 transition-all hover:bg-slate-50 hover:text-[#002a22]"
                      title="Edit this service in the Services tab"
                    >
                      <Wrench className="h-3 w-3 shrink-0 text-slate-300" />
                      <span className="min-w-0 flex-1 truncate">{s.title}</span>
                      <span className="shrink-0 text-[11px] font-bold text-slate-400">
                        {s.paymentType === "custom_quote" || s.paymentType === "quote" ? "Quote" : `₹${Number(s.price || 0).toLocaleString("en-IN")}`}
                      </span>
                    </button>
                  );
                  return (
                    <div id="cat-group" className="scroll-mt-4 overflow-hidden rounded-3xl border-2 border-[#cb9f5a]/40 bg-white shadow-sm">
                      <div className="flex flex-col gap-3 border-b border-slate-100 bg-gradient-to-br from-[#faf8f5] to-white px-6 py-5 md:flex-row md:items-center md:justify-between md:px-8">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white text-2xl shadow-xs">{parent.emoji || "✨"}</span>
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#9a7432]">Inside this category</p>
                            <h3 className="truncate text-lg font-black text-[#002a22]">{parent.title}</h3>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => startNewCategory(parent.id)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-[#cb9f5a] hover:text-[#002a22]"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add sub-category
                          </button>
                          <button
                            type="button"
                            onClick={() => addServiceToCategory(parent.id)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#cb9f5a]/40 bg-[#cb9f5a]/10 px-3.5 py-2 text-xs font-bold text-[#7a5a22] hover:bg-[#cb9f5a]/20"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add service
                          </button>
                          <button
                            type="button"
                            onClick={() => setOpenCatGroup("")}
                            className="grid h-9 w-9 cursor-pointer place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            aria-label="Close"
                            title="Close"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-6 p-5 md:p-7">
                        {/* Sub-categories */}
                        {(subs.length > 0 || creatingHere) && (
                          <div>
                            <p className="mb-3 flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-500">
                              <FolderOpen className="h-3.5 w-3.5 text-[#cb9f5a]" /> Sub-categories ({subs.length})
                            </p>
                            <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                              {subs.map((sub) => {
                                const isSubActive = activeCategoryId === sub.id;
                                const subSvcs = services.filter((s) => s.categoryId === sub.id);
                                return (
                                  <div
                                    key={sub.id}
                                    className={`rounded-2xl border-2 p-4 transition-all ${isSubActive ? "border-[#cb9f5a] bg-[#faf8f5]" : "border-slate-100"}`}
                                  >
                                    <div className="flex items-center gap-3">
                                      <span className="text-2xl leading-none">{sub.emoji || "✨"}</span>
                                      <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-black text-slate-800" title={sub.title}>
                                          {sub.title}
                                        </p>
                                        <p className="text-[11px] font-semibold text-slate-400">
                                          {subSvcs.length} service{subSvcs.length === 1 ? "" : "s"}
                                        </p>
                                      </div>
                                      {isQuoteCat(sub) && (
                                        <span className="shrink-0 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">Quote</span>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          selectCategory(sub);
                                          scrollToId("cat-editor");
                                        }}
                                        className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                                          isSubActive ? "bg-[#cb9f5a] text-[#002a22]" : "border border-slate-200 bg-white text-slate-600 hover:border-[#cb9f5a]"
                                        }`}
                                      >
                                        <Edit3 className="h-3.5 w-3.5" /> {isSubActive ? "Editing" : "Edit"}
                                      </button>
                                    </div>
                                    <div className="mt-2.5 flex items-center justify-between">
                                      <span className="text-[11px] font-semibold text-slate-400">Position inside {parent.title}</span>
                                      {orderCtl(sub, subs, false)}
                                    </div>
                                    <div className="mt-2.5 border-t border-slate-100 pt-2">
                                      {subSvcs.slice(0, 5).map(svcLine)}
                                      {subSvcs.length > 5 && (
                                        <p className="px-2 pt-1 text-[11px] font-semibold text-slate-400">+ {subSvcs.length - 5} more in the Services tab</p>
                                      )}
                                      {subSvcs.length === 0 && <p className="px-2 py-1 text-xs italic text-slate-400">No services yet</p>}
                                      <button
                                        type="button"
                                        onClick={() => addServiceToCategory(sub.id)}
                                        className="mt-1 flex w-full cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs font-bold text-[#9a7432] hover:bg-[#cb9f5a]/10"
                                      >
                                        <Plus className="h-3.5 w-3.5" /> Add service
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                              {creatingHere && (
                                <div className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-[#cb9f5a] bg-[#faf8f5] p-4 text-sm font-bold text-[#9a7432]">
                                  <span className="text-2xl leading-none">{catEmoji}</span>
                                  <span className="truncate">{catTitle.trim() || "New sub-category (editing below)…"}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Services placed directly in the main category */}
                        {(directSvcs.length > 0 || subs.length === 0) && (
                          <div>
                            <p className="mb-2 flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-500">
                              <Wrench className="h-3.5 w-3.5 text-[#cb9f5a]" />
                              {subs.length > 0 ? `Services directly in ${parent.title}` : "Services"} ({directSvcs.length})
                            </p>
                            <div className="grid gap-x-6 md:grid-cols-2 2xl:grid-cols-3">{directSvcs.map(svcLine)}</div>
                            {directSvcs.length === 0 && (
                              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-3 text-xs text-slate-400">
                                No sub-categories or services yet — use “Add sub-category” or “Add service” above.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* ───────── BELOW: edit form ───────── */}
                <div id="cat-editor" className={`scroll-mt-4 overflow-hidden ${activeCategoryId ? "" : "hidden"} max-w-5xl rounded-2xl border border-slate-200 bg-white font-sans shadow-sm`}>
                  {activeCategoryId ? (
                    <>
                      {/* Header */}
                      <div className="border-b border-slate-100 bg-gradient-to-br from-[#faf8f5] to-white px-5 py-3.5 md:px-6">
                        <nav className="flex flex-wrap items-center gap-1 text-xs font-semibold text-slate-400">
                          <span>Catalog</span>
                          {isSubCat && (
                            <>
                              <ChevronRight className="h-3 w-3" />
                              <button
                                type="button"
                                onClick={() => parentCat && selectCategory(parentCat)}
                                className="cursor-pointer hover:text-[#002a22] hover:underline"
                              >
                                {parentCat ? `${parentCat.emoji || ""} ${parentCat.title}` : "Choose a main category"}
                              </button>
                            </>
                          )}
                          <ChevronRight className="h-3 w-3" />
                          <span className="text-slate-600">{catTitle.trim() || (isNewCat ? "New" : "Untitled")}</span>
                        </nav>

                        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-4">
                            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-xl shadow-xs">
                              {catEmoji || "✨"}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="truncate font-display text-base font-black text-[#002a22]">
                                  {isNewCat
                                    ? isSubCat
                                      ? "New sub-category"
                                      : "New main category"
                                    : catTitle || "Untitled"}
                                </h3>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                    isSubCat ? "bg-sky-50 text-sky-700 ring-1 ring-sky-200" : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                  }`}
                                >
                                  {isSubCat ? "Sub-category" : "Main category"}
                                </span>
                                {catPricingMode === "custom_quote" && (
                                  <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
                                    Custom quote
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-500">
                                {isSubCat
                                  ? `Shown as an option inside “${parentCat?.title || "its main category"}”. Services are added inside it.`
                                  : "Shown as a section on the website. It holds sub-categories and services."}
                              </p>
                            </div>
                          </div>

                          {!isNewCat && (
                            <div className="flex flex-wrap gap-2">
                              {!isSubCat && (
                                <button
                                  type="button"
                                  onClick={() => startNewCategory(activeCategoryId)}
                                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition-all hover:border-[#cb9f5a] hover:text-[#002a22]"
                                >
                                  <Plus className="h-3.5 w-3.5" /> Add sub-category
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => addServiceToCategory(activeCategoryId)}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#cb9f5a]/40 bg-[#cb9f5a]/10 px-3.5 py-2 text-xs font-bold text-[#7a5a22] transition-all hover:bg-[#cb9f5a]/20"
                              >
                                <Plus className="h-3.5 w-3.5" /> Add service here
                              </button>
                            </div>
                          )}
                        </div>

                        {!isNewCat && (
                          <div className="mt-2.5 flex flex-wrap gap-2 text-xs font-semibold text-slate-600">
                            {!isSubCat && (
                              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 ring-1 ring-slate-200">
                                <FolderOpen className="h-3.5 w-3.5 text-[#cb9f5a]" /> {currentSubs.length} sub-categor{currentSubs.length === 1 ? "y" : "ies"}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 ring-1 ring-slate-200">
                              <Wrench className="h-3.5 w-3.5 text-[#cb9f5a]" /> {directSvcCount} service{directSvcCount === 1 ? "" : "s"} directly here
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Form */}
                      <div className="space-y-6 px-5 py-5 md:px-6">
                        {section(
                          1,
                          "Basic details",
                          "Name and icon customers see on the website.",
                          <>
                            <div>
                              <label className={labelCls}>
                                Name <span className="text-rose-500">*</span>
                              </label>
                              <input
                                value={catTitle}
                                onChange={(e) => setCatTitle(e.target.value)}
                                className={inputCls}
                                placeholder={isSubCat ? "e.g. Furnished Home Deep Cleaning" : "e.g. Full House Deep Cleaning"}
                              />
                            </div>

                            <div>
                              <label className={labelCls}>Icon</label>
                              <div className="mt-1 flex flex-wrap gap-1">
                                {emojiChoices.map((e) => (
                                  <button
                                    key={e}
                                    type="button"
                                    onClick={() => setCatEmoji(e)}
                                    className={`grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-base transition-all ${
                                      catEmoji === e
                                        ? "bg-[#002a22] ring-2 ring-[#cb9f5a] ring-offset-1"
                                        : "border border-slate-200 bg-white hover:border-[#cb9f5a] hover:bg-[#faf8f5]"
                                    }`}
                                    aria-label={`Use ${e} icon`}
                                  >
                                    {e}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {isSubCat && (
                              <div>
                                <label className={labelCls}>
                                  Inside main category <span className="text-rose-500">*</span>
                                </label>
                                <select
                                  value={catParentId}
                                  onChange={(e) => setCatParentId(e.target.value)}
                                  className={`${inputCls} cursor-pointer`}
                                >
                                  <option value="">— Select main category —</option>
                                  {mainCats
                                    .filter((c) => c.id !== activeCategoryId)
                                    .map((c) => (
                                      <option key={c.id} value={c.id}>
                                        {c.emoji} {c.title}
                                      </option>
                                    ))}
                                </select>
                                <p className="mt-1.5 text-xs text-slate-400">Change this to move the sub-category (and its services) to another main category.</p>
                              </div>
                            )}

                            <div>
                              <label className={labelCls}>
                                Short description <span className="font-normal text-slate-400">(optional)</span>
                              </label>
                              <input
                                value={catTagline}
                                onChange={(e) => setCatTagline(e.target.value)}
                                className={inputCls}
                                placeholder="e.g. Complete top-to-bottom cleaning for your home"
                              />
                            </div>
                          </>,
                        )}

                        <div className="border-t border-slate-100" />

                        {section(
                          2,
                          "Pricing",
                          isSubCat
                            ? "How services in this sub-category are sold."
                            : "How services in this category (and its sub-categories) are sold.",
                          <>
                            <div className="grid gap-3 sm:grid-cols-2">
                              {([
                                {
                                  value: "fixed" as const,
                                  icon: <IndianRupee className="h-4 w-4" />,
                                  title: "Fixed prices",
                                  desc: "Customers see prices and book & pay online. Each service uses its own price.",
                                },
                                {
                                  value: "custom_quote" as const,
                                  icon: <ClipboardList className="h-4 w-4" />,
                                  title: "Custom quote",
                                  desc: "Prices are hidden. Customers request a free on-site visit & quote (₹0 advance).",
                                },
                              ]).map((opt) => {
                                const selected = catPricingMode === opt.value;
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => setCatPricingMode(opt.value)}
                                    className={`relative flex cursor-pointer items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 text-left transition-all ${
                                      selected
                                        ? opt.value === "fixed"
                                          ? "border-emerald-500 bg-emerald-50/60"
                                          : "border-amber-400 bg-amber-50/70"
                                        : "border-slate-200 bg-white hover:border-slate-300"
                                    }`}
                                  >
                                    <span
                                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${
                                        selected
                                          ? opt.value === "fixed"
                                            ? "bg-emerald-600 text-white"
                                            : "bg-amber-500 text-white"
                                          : "bg-slate-100 text-slate-500"
                                      }`}
                                    >
                                      {opt.icon}
                                    </span>
                                    <span className="min-w-0 flex-1 pr-5">
                                      <span className="block text-sm font-black text-slate-800">{opt.title}</span>
                                      <span className="block text-[11px] leading-snug text-slate-500">{opt.desc}</span>
                                    </span>
                                    <span
                                      className={`absolute right-2.5 top-1/2 grid h-4 w-4 -translate-y-1/2 place-items-center rounded-full border-2 ${
                                        selected ? "border-transparent bg-[#002a22] text-white" : "border-slate-300 bg-white"
                                      }`}
                                    >
                                      {selected && <Check className="h-2.5 w-2.5" />}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>

                            {catPricingMode === "custom_quote" && (
                              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
                                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                                <div>
                                  {affectedCatServices.length > 0 ? (
                                    <>
                                      <b>Applies to {affectedCatServices.length} service{affectedCatServices.length > 1 ? "s" : ""}:</b>{" "}
                                      {affectedCatServices.slice(0, 5).map((s) => s.title).join(", ")}
                                      {affectedCatServices.length > 5 ? ` and ${affectedCatServices.length - 5} more` : ""}.
                                    </>
                                  ) : (
                                    <>New services added here will automatically use custom quote.</>
                                  )}{" "}
                                  Quote requests arrive in your email and in <b>Inquiries</b>.
                                </div>
                              </div>
                            )}
                          </>,
                        )}

                        <div className="border-t border-slate-100" />

                        {section(
                          3,
                          "Cover image",
                          "Photo shown on the category card. Optional.",
                          <>
                            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold text-slate-500">
                              <button
                                type="button"
                                onClick={() => setImageInputMode("upload")}
                                className={`cursor-pointer rounded-md px-3 py-1 transition-all ${imageInputMode === "upload" ? "bg-white text-[#002a22] shadow-sm" : "hover:text-slate-800"}`}
                              >
                                Upload from device
                              </button>
                              <button
                                type="button"
                                onClick={() => setImageInputMode("url")}
                                className={`cursor-pointer rounded-md px-3 py-1 transition-all ${imageInputMode === "url" ? "bg-white text-[#002a22] shadow-sm" : "hover:text-slate-800"}`}
                              >
                                Paste image link
                              </button>
                            </div>

                            <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch">
                              <div className="min-w-0 flex-1">
                                {imageInputMode === "url" ? (
                                  <input
                                    value={catImage}
                                    onChange={(e) => setCatImage(e.target.value)}
                                    className={`${inputCls} mt-0`}
                                    placeholder="https://…"
                                  />
                                ) : (
                                  <label className="group flex h-full min-h-[64px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 bg-slate-50/60 p-2.5 transition-colors hover:border-[#cb9f5a]/60 hover:bg-[#faf8f5]">
                                    <input
                                      type="file"
                                      accept="image/*"
                                      onChange={handleUploadImageFile}
                                      disabled={isUploadingImage}
                                      className="hidden"
                                    />
                                    {isUploadingImage ? (
                                      <span className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#cb9f5a] border-t-transparent" />
                                        Uploading…
                                      </span>
                                    ) : (
                                      <>
                                        <ImageIcon className="h-5 w-5 text-slate-400 transition-colors group-hover:text-[#cb9f5a]" />
                                        <span className="mt-1.5 text-xs font-bold text-slate-600">
                                          {catImage ? "Choose a different image" : "Click to choose an image"}
                                        </span>
                                        <span className="text-[11px] text-slate-400">JPG / PNG · max 5 MB</span>
                                      </>
                                    )}
                                  </label>
                                )}
                              </div>

                              <div className="group relative h-16 w-full shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 sm:w-24">
                                {catImage ? (
                                  <>
                                    <img src={catImage} alt="Cover preview" className="h-full w-full object-cover" />
                                    <button
                                      type="button"
                                      onClick={() => setCatImage("")}
                                      className="absolute right-1.5 top-1.5 grid h-7 w-7 cursor-pointer place-items-center rounded-lg bg-black/55 text-white opacity-90 transition-opacity hover:bg-rose-600"
                                      aria-label="Remove image"
                                      title="Remove image"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </>
                                ) : (
                                  <span className="grid h-full place-items-center text-[11px] font-semibold text-slate-400">No image</span>
                                )}
                              </div>
                            </div>
                          </>,
                        )}

                        <div className="border-t border-slate-100" />

                        {section(
                          4,
                          "What's included",
                          "Short points shown to customers, e.g. “Kitchen degreasing”. Click a point to edit it.",
                          <>
                            <div className="flex gap-2">
                              <input
                                value={catIncludes}
                                onChange={(e) => setCatIncludes(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    addInclusion();
                                  }
                                }}
                                className={`${inputCls} mt-0 flex-1`}
                                placeholder="Type a point and press Enter"
                              />
                              <button
                                type="button"
                                onClick={addInclusion}
                                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-slate-100 px-3 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-200"
                              >
                                <Plus className="h-4 w-4" /> Add
                              </button>
                            </div>

                            {catIncList.length > 0 ? (
                              <ul className="max-h-[240px] space-y-1.5 overflow-y-auto pr-1">
                                {catIncList.map((inc, idx) => {
                                  const isEditing = editingCatIncIdx === idx;
                                  const commit = () => {
                                    if (editCatIncVal.trim()) {
                                      setCatIncList((prev) => prev.map((item, i) => (i === idx ? editCatIncVal.trim() : item)));
                                    }
                                    setEditingCatIncIdx(null);
                                  };
                                  return (
                                    <li
                                      key={idx}
                                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm transition-all ${
                                        isEditing ? "border-[#cb9f5a] bg-[#faf8f5]" : "border-slate-200 bg-white hover:border-slate-300"
                                      }`}
                                    >
                                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                                      {isEditing ? (
                                        <input
                                          value={editCatIncVal}
                                          onChange={(e) => setEditCatIncVal(e.target.value)}
                                          onBlur={commit}
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                              e.preventDefault();
                                              commit();
                                            }
                                          }}
                                          autoFocus
                                          className="min-w-0 flex-1 border-none bg-transparent font-semibold text-[#002a22] outline-none"
                                        />
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingCatIncIdx(idx);
                                            setEditCatIncVal(inc);
                                          }}
                                          className="min-w-0 flex-1 cursor-text truncate text-left font-medium text-slate-700"
                                          title="Click to edit"
                                        >
                                          {inc}
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCatIncList((prev) => prev.filter((_, i) => i !== idx));
                                          if (isEditing) setEditingCatIncIdx(null);
                                        }}
                                        className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                                        aria-label="Remove point"
                                        title="Remove"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            ) : (
                              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-3 text-xs text-slate-400">
                                No points added yet.
                              </p>
                            )}
                          </>,
                        )}
                      </div>

                      {/* Footer actions */}
                      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white/95 px-5 py-2.5 backdrop-blur md:px-6">
                        {!isNewCat ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(activeCategoryId)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold text-rose-600 transition-all hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" /> Delete {isSubCat ? "sub-category" : "category"}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Fields marked <span className="text-rose-500">*</span> are required.</span>
                        )}
                        <div className="flex gap-2.5">
                          <button
                            type="button"
                            onClick={cancelCategoryEdit}
                            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 transition-all hover:bg-slate-50"
                          >
                            {isNewCat ? "Cancel" : "Close"}
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveCategory}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#002a22] px-5 py-2 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#003d31] active:scale-95"
                          >
                            {isNewCat ? <Plus className="h-4 w-4 text-[#cb9f5a]" /> : <Save className="h-4 w-4 text-[#cb9f5a]" />}
                            {isNewCat ? (isSubCat ? "Create sub-category" : "Create category") : "Save changes"}
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="px-6 py-14 text-center md:px-10">
                      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#faf8f5] text-[#cb9f5a]">
                        <Layers className="h-7 w-7" />
                      </div>
                      <h3 className="mt-4 font-display text-xl font-black text-[#002a22]">How your catalog is organised</h3>
                      <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                        Pick a category on the left to edit it, or create a new one.
                      </p>
                      <div className="mx-auto mt-7 grid max-w-2xl gap-3 text-left sm:grid-cols-3">
                        {[
                          { icon: <Folder className="h-5 w-5" />, t: "1. Main category", d: "A big section, e.g. “Full House Deep Cleaning”." },
                          { icon: <FolderOpen className="h-5 w-5" />, t: "2. Sub-category", d: "An option inside it, e.g. “Furnished Home”." },
                          { icon: <Wrench className="h-5 w-5" />, t: "3. Services", d: "What customers book, added in the Services tab." },
                        ].map((step) => (
                          <div key={step.t} className="rounded-2xl border border-slate-200 p-4">
                            <span className="text-[#cb9f5a]">{step.icon}</span>
                            <p className="mt-2 text-sm font-black text-[#002a22]">{step.t}</p>
                            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{step.d}</p>
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => startNewCategory()}
                        className="mt-7 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#002a22] px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-[#003d31]"
                      >
                        <Plus className="h-4 w-4 text-[#cb9f5a]" /> New main category
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* SERVICES TAB CONTROLS */}
          {activeTab === "services" && (() => {
            const isNewSvc = activeServiceId.startsWith("new-");
            const isQuoteSvc = (s: any) => s.paymentType === "custom_quote" || s.paymentType === "quote";
            const mainCats = categories.filter(
              (c) => !c.parentId || !categories.some((p) => p.id === c.parentId),
            );
            const subsOf = (id: string) => categories.filter((c) => c.parentId === id);
            const svcsOf = (id: string) => services.filter((s) => s.categoryId === id);
            const q = svcSearch.trim().toLowerCase();
            const svcMatches = (s: any) => !q || String(s.title || "").toLowerCase().includes(q);
            const uncategorized = services.filter((s) => !categories.some((c) => c.id === s.categoryId));
            const selCat = categories.find((c) => c.id === svcCatId);
            const selMain = selCat?.parentId ? categories.find((c) => c.id === selCat.parentId) : selCat;
            const selSub = selCat?.parentId ? selCat : undefined;
            const catIsQuote = !!selCat && (selCat.paymentType === "custom_quote" || (selCat as any).payment_type === "custom_quote");
            const labelCls = "block text-xs font-bold text-slate-600";
            const inputCls =
              "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition-all placeholder:font-normal placeholder:text-slate-400 focus:border-[#cb9f5a] focus:ring-2 focus:ring-[#cb9f5a]/20";
            const smallInputCls =
              "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-[#cb9f5a] focus:ring-2 focus:ring-[#cb9f5a]/20";
            // Plain helpers (not components) so inputs inside them keep focus while typing.
            const section = (num: number, title: string, hint: string, body: React.ReactNode, extra?: React.ReactNode) => (
              <section className="space-y-3">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="grid h-5 w-5 shrink-0 translate-y-[3px] place-items-center rounded-full bg-[#002a22] text-[10px] font-black text-[#cb9f5a]">
                    {num}
                  </span>
                  <h4 className="text-[13px] font-black text-[#002a22]">{title}</h4>
                  <span className="text-[11px] text-slate-400">{hint}</span>
                  {extra}
                </div>
                <div className="min-w-0 space-y-3">{body}</div>
              </section>
            );
            const divider = <div className="border-t border-slate-100" />;
            const priceTag = (s: any, active: boolean) =>
              isQuoteSvc(s) ? (
                <span className="shrink-0 rounded-full border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">Quote</span>
              ) : (
                <span className={`shrink-0 text-[12px] font-bold ${active ? "text-[#cb9f5a]" : "text-slate-500"}`}>₹{Number(s.price || 0).toLocaleString("en-IN")}</span>
              );
            const addIncPoint = () => {
              if (svcIncludes.trim()) {
                setSvcIncList((prev) => [...prev, svcIncludes.trim()]);
                setSvcIncludes("");
              }
            };

            return (
              <div className="space-y-6">
                {/* ───────── TOP: main categories as cards; click one to see its services below ───────── */}
                <div id="svc-list" className="scroll-mt-4 rounded-3xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex flex-col gap-4 border-b border-slate-100 p-5 md:flex-row md:items-center md:justify-between md:px-7">
                    <div>
                      <h3 className="text-lg font-black text-[#002a22]">Your services</h3>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">
                        {services.length} services · {services.filter(isQuoteSvc).length} on custom quote
                      </p>
                    </div>
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                      <div className="relative sm:w-72">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          value={svcSearch}
                          onChange={(e) => setSvcSearch(e.target.value)}
                          placeholder="Search all services…"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-9 text-sm text-slate-700 outline-none transition-all focus:border-[#cb9f5a] focus:bg-white"
                        />
                        {svcSearch && (
                          <button
                            type="button"
                            onClick={() => setSvcSearch("")}
                            className="absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            aria-label="Clear search"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={triggerAddService}
                        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#002a22] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#003d31] active:scale-[0.98]"
                      >
                        <Plus className="h-4 w-4 text-[#cb9f5a]" /> New service
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-4 p-4 sm:grid-cols-2 md:p-6 xl:grid-cols-3">
                    {[...mainCats, ...(uncategorized.length ? [{ id: "__none", title: "No category", emoji: "⚠️" } as AdminCategory] : [])].map((parent) => {
                      const isNone = parent.id === "__none";
                      const subs = isNone ? [] : subsOf(parent.id);
                      const all = isNone ? uncategorized : [...svcsOf(parent.id), ...subs.flatMap((s) => svcsOf(s.id))];
                      const quoteN = all.filter(isQuoteSvc).length;
                      const isOpen = openSvcGroup === parent.id;
                      const toggle = () => setOpenSvcGroup(isOpen ? "" : parent.id);
                      return (
                        <div
                          key={parent.id}
                          role="button"
                          tabIndex={0}
                          onClick={toggle}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              toggle();
                            }
                          }}
                          className={`group flex cursor-pointer flex-col rounded-2xl border-2 p-5 text-left transition-all ${
                            isOpen
                              ? "border-[#cb9f5a] bg-[#002a22] text-white shadow-lg"
                              : isNone
                                ? "border-rose-200 bg-rose-50/50 hover:border-rose-300"
                                : "border-slate-100 bg-[#faf8f5] hover:-translate-y-0.5 hover:border-[#cb9f5a]/50 hover:shadow-md"
                          }`}
                        >
                          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-3xl shadow-xs">{parent.emoji || "📁"}</span>
                          <p className="mt-4 line-clamp-2 text-base font-black leading-snug" title={parent.title}>
                            {isNone ? "No category (hidden from customers)" : parent.title}
                          </p>
                          <p className={`mt-1 text-xs font-semibold ${isOpen ? "text-white/60" : "text-slate-500"}`}>
                            {all.length} service{all.length === 1 ? "" : "s"}
                            {quoteN ? ` · ${quoteN} on quote` : ""}
                            {subs.length ? ` · ${subs.length} sub-categor${subs.length === 1 ? "y" : "ies"}` : ""}
                          </p>
                          <span className={`mt-4 inline-flex items-center gap-1 text-xs font-bold ${isOpen ? "text-[#cb9f5a]" : "text-[#9a7432]"}`}>
                            {isOpen ? "Opened below" : "Click to see services"}
                            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen ? "" : "-rotate-90"}`} />
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {services.length === 0 && categories.length === 0 && (
                    <div className="px-4 pb-10 text-center">
                      <Wrench className="mx-auto h-8 w-8 text-slate-300" />
                      <p className="mt-2 text-sm font-semibold text-slate-500">No services yet</p>
                      <p className="text-xs text-slate-400">Create a category first, then add services.</p>
                    </div>
                  )}
                  {!q && !openSvcGroup && mainCats.length > 0 && (
                    <p className="px-6 pb-6 text-center text-xs font-semibold text-slate-400">Click a category card to see and edit its services.</p>
                  )}
                </div>

                {/* ───────── SEARCH RESULTS or OPENED CATEGORY ───────── */}
                {(() => {
                  const row = (s: any, where?: string) => {
                    const active = activeServiceId === s.id;
                    const plansN = (s.plans || []).length;
                    return (
                      <div key={s.id} className={`flex items-center gap-3 rounded-xl px-4 py-3 ${active ? "bg-[#cb9f5a]/15" : "hover:bg-slate-50"}`}>
                        <Wrench className="h-4 w-4 shrink-0 text-slate-300" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-800" title={s.title}>
                            {s.title}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {where ? `${where} · ` : ""}
                            {plansN > 0 ? `${plansN} plan${plansN === 1 ? "" : "s"}` : "No plans"}
                          </p>
                        </div>
                        {priceTag(s, false)}
                        <button
                          type="button"
                          onClick={() => {
                            selectService(s);
                            scrollToId("svc-editor");
                          }}
                          className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all ${
                            active ? "bg-[#cb9f5a] text-[#002a22]" : "border border-slate-200 bg-white text-slate-600 hover:border-[#cb9f5a] hover:text-[#002a22]"
                          }`}
                        >
                          <Edit3 className="h-3.5 w-3.5" /> {active ? "Editing" : "Edit"}
                        </button>
                      </div>
                    );
                  };
                  const addBtn = (catId: string, label: string) => (
                    <button
                      type="button"
                      onClick={() => addServiceToCategory(catId)}
                      className="flex w-full cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-left text-xs font-bold text-[#9a7432] hover:bg-[#cb9f5a]/10"
                    >
                      <Plus className="h-3.5 w-3.5" /> {label}
                    </button>
                  );
                  const catName = (id: string) => categories.find((c) => c.id === id)?.title || "No category";

                  if (q) {
                    const found = services.filter(svcMatches);
                    return (
                      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                        <p className="border-b border-slate-100 px-6 py-4 text-sm font-black text-[#002a22]">
                          {found.length} result{found.length === 1 ? "" : "s"} for “{svcSearch}”
                        </p>
                        <div className="divide-y divide-slate-100 p-2">
                          {found.map((s) => row(s, catName(s.categoryId)))}
                          {found.length === 0 && <p className="px-4 py-6 text-center text-sm text-slate-400">No service matches.</p>}
                        </div>
                      </div>
                    );
                  }

                  if (!openSvcGroup) return null;
                  const isNone = openSvcGroup === "__none";
                  const parent = mainCats.find((c) => c.id === openSvcGroup);
                  if (!isNone && !parent) return null;
                  const subs = parent ? subsOf(parent.id) : [];
                  const direct = isNone ? uncategorized : svcsOf(parent!.id);
                  return (
                    <div id="svc-group" className="scroll-mt-4 overflow-hidden rounded-3xl border-2 border-[#cb9f5a]/40 bg-white shadow-sm">
                      <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-br from-[#faf8f5] to-white px-6 py-5 md:px-8">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white text-2xl shadow-xs">{parent?.emoji || "⚠️"}</span>
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#9a7432]">Services in</p>
                            <h3 className="truncate text-lg font-black text-[#002a22]">{parent ? parent.title : "No category (hidden from customers)"}</h3>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setOpenSvcGroup("")}
                          className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          aria-label="Close"
                          title="Close"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid gap-5 p-4 md:p-6 xl:grid-cols-2">
                        {(direct.length > 0 || subs.length === 0) && (
                          <div className="rounded-2xl border border-slate-100">
                            {subs.length > 0 && (
                              <p className="border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs font-black text-slate-600">
                                Directly in {parent?.title}
                              </p>
                            )}
                            <div className="divide-y divide-slate-100">{direct.map((s) => row(s))}</div>
                            {direct.length === 0 && <p className="px-4 py-3 text-xs italic text-slate-400">No services yet</p>}
                            {parent && addBtn(parent.id, "Add service")}
                          </div>
                        )}
                        {subs.map((sub) => {
                          const list = svcsOf(sub.id);
                          return (
                            <div key={sub.id} className="rounded-2xl border border-slate-100">
                              <p className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs font-black text-slate-600">
                                <FolderOpen className="h-3.5 w-3.5 text-[#cb9f5a]" />
                                <span className="truncate">
                                  {sub.emoji} {sub.title}
                                </span>
                                <span className="ml-auto font-semibold text-slate-400">{list.length}</span>
                              </p>
                              <div className="divide-y divide-slate-100">{list.map((s) => row(s))}</div>
                              {list.length === 0 && <p className="px-4 py-3 text-xs italic text-slate-400">No services yet</p>}
                              {addBtn(sub.id, "Add service")}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* ───────── BELOW: edit form ───────── */}
                <div id="svc-editor" className={`scroll-mt-4 overflow-hidden ${activeServiceId ? "" : "hidden"} max-w-5xl rounded-2xl border border-slate-200 bg-white font-sans shadow-sm`}>
                  {activeServiceId ? (
                    <>
                      <div className="border-b border-slate-100 bg-gradient-to-br from-[#faf8f5] to-white px-5 py-3.5 md:px-6">
                        <nav className="flex flex-wrap items-center gap-1 text-xs font-semibold text-slate-400">
                          <span>Services</span>
                          {selMain && (
                            <>
                              <ChevronRight className="h-3 w-3" />
                              <span>
                                {selMain.emoji} {selMain.title}
                              </span>
                            </>
                          )}
                          {selSub && (
                            <>
                              <ChevronRight className="h-3 w-3" />
                              <span>
                                {selSub.emoji} {selSub.title}
                              </span>
                            </>
                          )}
                          <ChevronRight className="h-3 w-3" />
                          <span className="text-slate-600">{svcTitle.trim() || (isNewSvc ? "New" : "Untitled")}</span>
                        </nav>
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                            {svcImage ? (
                              <img src={svcImage} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <Wrench className="h-6 w-6 text-[#cb9f5a]" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate font-display text-base font-black text-[#002a22]">
                                {isNewSvc ? "New service" : svcTitle || "Untitled"}
                              </h3>
                              {svcPricingMode === "custom_quote" ? (
                                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
                                  Custom quote
                                </span>
                              ) : (
                                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                                  ₹{Number(svcPrice || 0).toLocaleString("en-IN")}
                                </span>
                              )}
                              {svcPlans.length > 0 && (
                                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                                  {svcPlans.length} plan{svcPlans.length === 1 ? "" : "s"}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-slate-500">
                              {isNewSvc
                                ? "Fill in the steps below and click “Create service”."
                                : "Edit anything below, then click “Save changes”. Changes go live instantly."}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-6 px-5 py-5 md:px-6">
                        {section(
                          1,
                          "Basic details",
                          "Name, where it appears and a short description.",
                          <>
                            <div className="grid gap-3 md:grid-cols-2">
                            <div>
                              <label className={labelCls}>
                                Service name <span className="text-rose-500">*</span>
                              </label>
                              <input
                                value={svcTitle}
                                onChange={(e) => setSvcTitle(e.target.value)}
                                className={inputCls}
                                placeholder="e.g. 2 BHK Furnished Deep Cleaning"
                              />
                            </div>
                            <div>
                              <label className={labelCls}>
                                Category <span className="text-rose-500">*</span>
                              </label>
                              <select value={svcCatId} onChange={(e) => setSvcCatId(e.target.value)} className={`${inputCls} cursor-pointer`}>
                                <option value="">— Choose where this service appears —</option>
                                {mainCats.map((parent) => {
                                  const subs = subsOf(parent.id);
                                  return (
                                    <optgroup key={parent.id} label={`${parent.emoji || ""} ${parent.title}`}>
                                      <option value={parent.id}>
                                        {parent.emoji} {parent.title}
                                        {subs.length ? " (main)" : ""}
                                      </option>
                                      {subs.map((sub) => (
                                        <option key={sub.id} value={sub.id}>
                                          {"   ↳ "}
                                          {sub.emoji} {sub.title}
                                        </option>
                                      ))}
                                    </optgroup>
                                  );
                                })}
                              </select>
                            </div>
                            </div>
                            <div>
                              <label className={labelCls}>
                                Description <span className="font-normal text-slate-400">(optional)</span>
                              </label>
                              <textarea
                                value={svcDesc}
                                onChange={(e) => setSvcDesc(e.target.value)}
                                rows={2}
                                className={`${inputCls} font-normal leading-relaxed`}
                                placeholder="What the service covers, tools used, guarantees…"
                              />
                            </div>
                          </>,
                        )}

                        {divider}

                        {section(
                          2,
                          "Price & payment",
                          "How the customer pays for this service.",
                          <>
                            <div className="grid gap-3 sm:grid-cols-2">
                              {([
                                { value: "fixed" as const, icon: <IndianRupee className="h-4 w-4" />, title: "Fixed price", desc: "Show a price. Customer books & pays online." },
                                { value: "custom_quote" as const, icon: <ClipboardList className="h-4 w-4" />, title: "Custom quote", desc: "Hide price. Customer requests a free visit & quote." },
                              ]).map((opt) => {
                                const selected = svcPricingMode === opt.value;
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => {
                                      setSvcPricingMode(opt.value);
                                      if (opt.value === "custom_quote") {
                                        setSvcPaymentType("custom_quote");
                                      } else if (svcPaymentType === "custom_quote") {
                                        setSvcPaymentType("full");
                                      }
                                    }}
                                    className={`relative flex cursor-pointer items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 text-left transition-all ${
                                      selected
                                        ? opt.value === "fixed"
                                          ? "border-emerald-500 bg-emerald-50/60"
                                          : "border-amber-400 bg-amber-50/70"
                                        : "border-slate-200 bg-white hover:border-slate-300"
                                    }`}
                                  >
                                    <span
                                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${
                                        selected ? (opt.value === "fixed" ? "bg-emerald-600 text-white" : "bg-amber-500 text-white") : "bg-slate-100 text-slate-500"
                                      }`}
                                    >
                                      {opt.icon}
                                    </span>
                                    <span className="min-w-0 flex-1 pr-5">
                                      <span className="block text-sm font-black text-slate-800">{opt.title}</span>
                                      <span className="block text-[11px] leading-snug text-slate-500">{opt.desc}</span>
                                    </span>
                                    <span
                                      className={`absolute right-2.5 top-1/2 grid h-4 w-4 -translate-y-1/2 place-items-center rounded-full border-2 ${
                                        selected ? "border-transparent bg-[#002a22] text-white" : "border-slate-300 bg-white"
                                      }`}
                                    >
                                      {selected && <Check className="h-2.5 w-2.5" />}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>

                            {catIsQuote && svcPricingMode === "fixed" && (
                              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
                                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                                <span>
                                  The category <b>{selCat?.title}</b> is set to custom quote, so customers will still see “Request a quote”. Change it
                                  in the Categories tab if you want prices shown.
                                </span>
                              </div>
                            )}

                            {svcPricingMode === "fixed" ? (
                              <>
                                <div className="max-w-xs">
                                  <label className={labelCls}>
                                    Price <span className="text-rose-500">*</span>
                                  </label>
                                  <div className="relative">
                                    <span className="pointer-events-none absolute left-4 top-1/2 mt-1 -translate-y-1/2 text-sm font-bold text-slate-400">₹</span>
                                    <input
                                      type="number"
                                      min={0}
                                      value={svcPrice || ""}
                                      onChange={(e) => setSvcPrice(Number(e.target.value) || 0)}
                                      className={`${inputCls} pl-8`}
                                      placeholder="1999"
                                    />
                                  </div>
                                  {svcPlans.length > 0 && (
                                    <p className="mt-1.5 text-xs text-slate-400">Plans below have their own prices; this is the starting price.</p>
                                  )}
                                </div>
                                <div>
                                  <label className={labelCls}>Amount paid online at booking</label>
                                  <div className="mt-1 grid max-w-md grid-cols-4 gap-1.5">
                                    {([
                                      { v: "full", t: "100%", d: "Full payment" },
                                      { v: "deposit_50", t: "50%", d: "Half now" },
                                      { v: "deposit_25", t: "25%", d: "Small advance" },
                                      { v: "free_advance", t: "₹0", d: "Pay after service" },
                                    ] as const).map((o) => {
                                      const sel = (svcPaymentType === "custom_quote" ? "full" : svcPaymentType) === o.v;
                                      return (
                                        <button
                                          key={o.v}
                                          type="button"
                                          onClick={() => setSvcPaymentType(o.v as any)}
                                          className={`cursor-pointer rounded-lg border-2 px-2.5 py-1.5 text-left transition-all ${
                                            sel ? "border-[#002a22] bg-[#002a22] text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                                          }`}
                                        >
                                          <span className="block text-sm font-black">{o.t}</span>
                                          <span className={`block text-[10px] font-medium ${sel ? "text-white/70" : "text-slate-500"}`}>{o.d}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              </>
                            ) : (
                              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
                                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                                <span>
                                  Prices (including plan prices) are hidden. Customers see <b>“Request free on-site quote”</b> with ₹0 advance;
                                  requests arrive in your email and in <b>Inquiries</b>.
                                </span>
                              </div>
                            )}
                          </>,
                        )}

                        {divider}

                        {section(
                          3,
                          "Cover image",
                          "Photo shown on the service card. Optional.",
                          <>
                            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold text-slate-500">
                              <button
                                type="button"
                                onClick={() => setSvcImageInputMode("upload")}
                                className={`cursor-pointer rounded-md px-3 py-1 transition-all ${svcImageInputMode === "upload" ? "bg-white text-[#002a22] shadow-sm" : "hover:text-slate-800"}`}
                              >
                                Upload from device
                              </button>
                              <button
                                type="button"
                                onClick={() => setSvcImageInputMode("url")}
                                className={`cursor-pointer rounded-md px-3 py-1 transition-all ${svcImageInputMode === "url" ? "bg-white text-[#002a22] shadow-sm" : "hover:text-slate-800"}`}
                              >
                                Paste image link
                              </button>
                            </div>
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch">
                              <div className="min-w-0 flex-1">
                                {svcImageInputMode === "url" ? (
                                  <input value={svcImage} onChange={(e) => setSvcImage(e.target.value)} className={`${inputCls} mt-0`} placeholder="https://…" />
                                ) : (
                                  <label className="group flex h-full min-h-[64px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 bg-slate-50/60 p-2.5 transition-colors hover:border-[#cb9f5a]/60 hover:bg-[#faf8f5]">
                                    <input type="file" accept="image/*" onChange={handleUploadSvcImageFile} disabled={isUploadingSvcImage} className="hidden" />
                                    {isUploadingSvcImage ? (
                                      <span className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#cb9f5a] border-t-transparent" />
                                        Uploading…
                                      </span>
                                    ) : (
                                      <>
                                        <ImageIcon className="h-5 w-5 text-slate-400 transition-colors group-hover:text-[#cb9f5a]" />
                                        <span className="mt-1.5 text-xs font-bold text-slate-600">{svcImage ? "Choose a different image" : "Click to choose an image"}</span>
                                        <span className="text-[11px] text-slate-400">JPG / PNG · max 5 MB</span>
                                      </>
                                    )}
                                  </label>
                                )}
                              </div>
                              <div className="relative h-16 w-full shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 sm:w-24">
                                {svcImage ? (
                                  <>
                                    <img src={svcImage} alt="Cover preview" className="h-full w-full object-cover" />
                                    <button
                                      type="button"
                                      onClick={() => setSvcImage("")}
                                      className="absolute right-1.5 top-1.5 grid h-7 w-7 cursor-pointer place-items-center rounded-lg bg-black/55 text-white hover:bg-rose-600"
                                      aria-label="Remove image"
                                      title="Remove image"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </>
                                ) : (
                                  <span className="grid h-full place-items-center text-[11px] font-semibold text-slate-400">No image</span>
                                )}
                              </div>
                            </div>
                          </>,
                        )}

                        {divider}

                        {section(
                          4,
                          "What's included",
                          "Short points shown to customers. Click a point to edit it.",
                          <>
                            <div className="flex gap-2">
                              <input
                                value={svcIncludes}
                                onChange={(e) => setSvcIncludes(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    addIncPoint();
                                  }
                                }}
                                className={`${inputCls} mt-0 flex-1`}
                                placeholder="e.g. Floor scrubbing — press Enter to add"
                              />
                              <button
                                type="button"
                                onClick={addIncPoint}
                                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-slate-100 px-3 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-200"
                              >
                                <Plus className="h-4 w-4" /> Add
                              </button>
                            </div>
                            {svcIncList.length > 0 ? (
                              <ul className="grid max-h-[260px] gap-1.5 overflow-y-auto pr-1 lg:grid-cols-2">
                                {svcIncList.map((inc, idx) => {
                                  const editing = svcIncEditIdx === idx;
                                  const commit = () => {
                                    if (svcIncEditVal.trim()) setSvcIncList((prev) => prev.map((it, i) => (i === idx ? svcIncEditVal.trim() : it)));
                                    setSvcIncEditIdx(null);
                                  };
                                  return (
                                    <li
                                      key={idx}
                                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm ${editing ? "border-[#cb9f5a] bg-[#faf8f5]" : "border-slate-200 bg-white"}`}
                                    >
                                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                                      {editing ? (
                                        <input
                                          value={svcIncEditVal}
                                          onChange={(e) => setSvcIncEditVal(e.target.value)}
                                          onBlur={commit}
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                              e.preventDefault();
                                              commit();
                                            }
                                          }}
                                          autoFocus
                                          className="min-w-0 flex-1 border-none bg-transparent font-semibold text-[#002a22] outline-none"
                                        />
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setSvcIncEditIdx(idx);
                                            setSvcIncEditVal(inc);
                                          }}
                                          className="min-w-0 flex-1 cursor-text truncate text-left font-medium text-slate-700"
                                          title={inc}
                                        >
                                          {inc}
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSvcIncList((prev) => prev.filter((_, i) => i !== idx));
                                          if (editing) setSvcIncEditIdx(null);
                                        }}
                                        className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                        aria-label="Remove point"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            ) : (
                              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-3 text-xs text-slate-400">No points added yet.</p>
                            )}
                          </>,
                        )}

                        {divider}

                        {section(
                          5,
                          "Plans",
                          "Options the customer chooses between, e.g. Basic / Premium. Optional — leave empty if there is just one price.",
                          renderPlanEditor(svcPlans, svcPricingMode === "custom_quote"),
                        )}

                        {divider}

                        {section(
                          6,
                          "Notes for customer",
                          "Shown on the service page before booking. Both optional.",
                          <>
                            <div>
                              <label className={labelCls}>What the customer should keep ready</label>
                              <textarea
                                value={svcRequirements}
                                onChange={(e) => setSvcRequirements(e.target.value)}
                                rows={2}
                                className={`${inputCls} font-normal`}
                                placeholder="e.g. A bucket of water and a power socket near the work area"
                              />
                            </div>
                            <div>
                              <label className={labelCls}>Disclaimer</label>
                              <textarea
                                value={svcDisclaimer}
                                onChange={(e) => setSvcDisclaimer(e.target.value)}
                                rows={2}
                                className={`${inputCls} font-normal`}
                                placeholder="e.g. Please keep valuables locked away before the team arrives"
                              />
                            </div>
                          </>,
                        )}

                        {divider}

                        {section(
                          7,
                          "After-cleaning care",
                          "Questions & answers shown after the service, e.g. “Drying time?” → “45–60 minutes”. Optional.",
                          <>
                            {svcPrecautions.length > 0 && (
                              <ul className="space-y-2">
                                {svcPrecautions.map((p, idx) => (
                                  <li
                                    key={idx}
                                    className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 ${
                                      editingPrecautionIdx === idx ? "border-[#cb9f5a] bg-[#faf8f5]" : "border-slate-200 bg-white"
                                    }`}
                                  >
                                    <div className="min-w-0 text-sm">
                                      <p className="font-bold text-slate-800">{p.title || p.q}</p>
                                      <p className="mt-0.5 text-xs text-slate-500">{p.description || p.a}</p>
                                    </div>
                                    <div className="flex shrink-0 gap-1">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingPrecautionIdx(idx);
                                          setNewPrecautionTitle(p.title || p.q || "");
                                          setNewPrecautionDesc(p.description || p.a || "");
                                        }}
                                        className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                        aria-label="Edit"
                                        title="Edit"
                                      >
                                        <Edit3 className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSvcPrecautions((prev) => prev.filter((_, i) => i !== idx));
                                          if (editingPrecautionIdx === idx) {
                                            setEditingPrecautionIdx(null);
                                            setNewPrecautionTitle("");
                                            setNewPrecautionDesc("");
                                          }
                                        }}
                                        className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                        aria-label="Remove"
                                        title="Remove"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            )}
                            <div className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
                              <input
                                value={newPrecautionTitle}
                                onChange={(e) => setNewPrecautionTitle(e.target.value)}
                                placeholder="Question, e.g. Drying time?"
                                className={smallInputCls}
                              />
                              <input
                                value={newPrecautionDesc}
                                onChange={(e) => setNewPrecautionDesc(e.target.value)}
                                placeholder="Answer, e.g. Let it air-dry for 45–60 minutes"
                                className={smallInputCls}
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!newPrecautionTitle.trim() || !newPrecautionDesc.trim()) {
                                      toast.error("Please fill both the question and the answer");
                                      return;
                                    }
                                    const item = { title: newPrecautionTitle.trim(), description: newPrecautionDesc.trim() };
                                    if (editingPrecautionIdx !== null) {
                                      setSvcPrecautions((prev) => prev.map((x, i) => (i === editingPrecautionIdx ? item : x)));
                                      setEditingPrecautionIdx(null);
                                    } else {
                                      setSvcPrecautions((prev) => [...prev, item]);
                                    }
                                    setNewPrecautionTitle("");
                                    setNewPrecautionDesc("");
                                  }}
                                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#002a22] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#003d31]"
                                >
                                  {editingPrecautionIdx !== null ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                                  {editingPrecautionIdx !== null ? "Update" : "Add"}
                                </button>
                                {(editingPrecautionIdx !== null || newPrecautionTitle || newPrecautionDesc) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingPrecautionIdx(null);
                                      setNewPrecautionTitle("");
                                      setNewPrecautionDesc("");
                                    }}
                                    className="grid w-10 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                                    aria-label="Clear"
                                    title="Clear"
                                  >
                                    <X className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </>,
                        )}
                      </div>

                      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white/95 px-5 py-2.5 backdrop-blur md:px-6">
                        {!isNewSvc ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteService(activeServiceId)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold text-rose-600 transition-all hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" /> Delete service
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Fields marked <span className="text-rose-500">*</span> are required.
                          </span>
                        )}
                        <div className="flex gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              // drop unsaved changes and close the edit form
                              resetServiceDrafts();
                              setActiveServiceId("");
                              activeServiceIdRef.current = "";
                            }}
                            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 transition-all hover:bg-slate-50"
                          >
                            {isNewSvc ? "Cancel" : "Close"}
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveService}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#002a22] px-5 py-2 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#003d31] active:scale-95"
                          >
                            {isNewSvc ? <Plus className="h-4 w-4 text-[#cb9f5a]" /> : <Save className="h-4 w-4 text-[#cb9f5a]" />}
                            {isNewSvc ? "Create service" : "Save changes"}
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="px-6 py-14 text-center md:px-10">
                      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#faf8f5] text-[#cb9f5a]">
                        <Wrench className="h-7 w-7" />
                      </div>
                      <h3 className="mt-4 font-display text-xl font-black text-[#002a22]">Pick a service to edit</h3>
                      <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                        Choose a service on the left, use “Add service” under any category, or create a new one.
                      </p>
                      <button
                        type="button"
                        onClick={triggerAddService}
                        className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#002a22] px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-[#003d31]"
                      >
                        <Plus className="h-4 w-4 text-[#cb9f5a]" /> New service
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {activeTab === "customized" && (() => {
            const isNewItem = activeCustomizedId.startsWith("new-");
            const q = customizedSearch.trim().toLowerCase();
            const visibleItems = customizedServices.filter((s) => !q || String(s.title || "").toLowerCase().includes(q));
            const labelCls = "block text-xs font-bold text-slate-600";
            const inputCls =
              "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition-all placeholder:font-normal placeholder:text-slate-400 focus:border-[#cb9f5a] focus:ring-2 focus:ring-[#cb9f5a]/20";
            const section = (num: number, title: string, hint: string, body: React.ReactNode) => (
              <section className="space-y-3">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="grid h-5 w-5 shrink-0 translate-y-[3px] place-items-center rounded-full bg-[#002a22] text-[10px] font-black text-[#cb9f5a]">
                    {num}
                  </span>
                  <h4 className="text-[13px] font-black text-[#002a22]">{title}</h4>
                  <span className="text-[11px] text-slate-400">{hint}</span>
                </div>
                <div className="min-w-0 space-y-3">{body}</div>
              </section>
            );
            const divider = <div className="border-t border-slate-100" />;
            const uploadCustomizedImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              if (file.size > 5 * 1024 * 1024) {
                toast.error("Image is too large. Maximum size is 5 MB.");
                return;
              }
              setIsUploadingCustomizedImage(true);
              const toastId = toast.loading("Uploading image…");
              try {
                const formData = new FormData();
                formData.append("file", file);
                const res = await fetch(`${ADMIN_API_URL}/api/upload`, { method: "POST", headers: getAuthHeaders(), body: formData });
                if (!res.ok) {
                  const data = await res.json().catch(() => ({}));
                  throw new Error(data.error || `Upload failed (${res.status})`);
                }
                const data = await res.json();
                setCustomizedImage(data.url);
                toast.success("Image uploaded!", { id: toastId });
              } catch (err: any) {
                toast.error(err.message || "Failed to upload image.", { id: toastId });
              } finally {
                setIsUploadingCustomizedImage(false);
              }
            };

            return (
              <div className="space-y-6">
                {/* ───────── TOP: full-width item list ───────── */}
                <div id="cz-list" className="scroll-mt-4 rounded-3xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex flex-col gap-4 border-b border-slate-100 p-5 md:flex-row md:items-center md:justify-between md:px-7">
                    <div>
                      <h3 className="text-lg font-black text-[#002a22]">Customized clean items</h3>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">
                        {customizedServices.length} items customers can pick & combine into one booking
                      </p>
                    </div>
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                      <div className="relative sm:w-72">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          value={customizedSearch}
                          onChange={(e) => setCustomizedSearch(e.target.value)}
                          placeholder="Search items…"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-9 text-sm text-slate-700 outline-none transition-all focus:border-[#cb9f5a] focus:bg-white"
                        />
                        {customizedSearch && (
                          <button
                            type="button"
                            onClick={() => setCustomizedSearch("")}
                            className="absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            aria-label="Clear search"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={triggerAddCustomized}
                        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#002a22] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#003d31] active:scale-[0.98]"
                      >
                        <Plus className="h-4 w-4 text-[#cb9f5a]" /> New item
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-3 p-4 sm:grid-cols-2 md:p-6 xl:grid-cols-3 2xl:grid-cols-4">
                    {visibleItems.map((s) => {
                      const active = activeCustomizedId === s.id;
                      const planCount = (s.plans || []).length;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            selectCustomized(s);
                            scrollToId("cz-editor");
                          }}
                          className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 text-left transition-all ${
                            active ? "border-[#cb9f5a] bg-[#faf8f5] shadow-md" : "border-slate-100 bg-white hover:border-slate-200 hover:shadow-sm"
                          }`}
                        >
                          <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100">
                            {s.image ? <img src={s.image} alt="" className="h-full w-full object-cover" /> : <Sparkles className="h-5 w-5 text-[#cb9f5a]" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-bold text-slate-800" title={s.title}>
                              {s.title}
                            </span>
                            <span className="block text-xs font-medium text-slate-500">
                              From ₹{Number(s.price || 0).toLocaleString("en-IN")} · {planCount} plan{planCount === 1 ? "" : "s"}
                            </span>
                          </span>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                              active ? "bg-[#cb9f5a] text-[#002a22]" : "border border-slate-200 text-slate-600"
                            }`}
                          >
                            <Edit3 className="h-3.5 w-3.5" /> {active ? "Editing" : "Edit"}
                          </span>
                        </button>
                      );
                    })}
                    {isNewItem && (
                      <div className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-[#cb9f5a] bg-[#faf8f5] p-3 text-sm font-bold text-[#9a7432]">
                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white">
                          <Plus className="h-5 w-5" />
                        </span>
                        <span className="truncate">{customizedTitle.trim() || "New item (editing below)…"}</span>
                      </div>
                    )}
                  </div>
                  {customizedServices.length === 0 && !isNewItem && (
                    <div className="px-4 pb-10 text-center">
                      <Sparkles className="mx-auto h-8 w-8 text-slate-300" />
                      <p className="mt-2 text-sm font-semibold text-slate-500">No items yet</p>
                      <p className="text-xs text-slate-400">Click “New item” to add one.</p>
                    </div>
                  )}
                  {q && customizedServices.length > 0 && visibleItems.length === 0 && (
                    <p className="px-4 pb-8 text-center text-sm text-slate-400">No item matches “{customizedSearch}”.</p>
                  )}
                </div>

                {/* ───────── BELOW: edit form ───────── */}
                <div id="cz-editor" className={`scroll-mt-4 overflow-hidden ${activeCustomizedId ? "" : "hidden"} max-w-5xl rounded-2xl border border-slate-200 bg-white font-sans shadow-sm`}>
                  {activeCustomizedId ? (
                    <>
                      <div className="border-b border-slate-100 bg-gradient-to-br from-[#faf8f5] to-white px-5 py-3.5 md:px-6">
                        <nav className="flex flex-wrap items-center gap-1 text-xs font-semibold text-slate-400">
                          <span>Customized clean</span>
                          <ChevronRight className="h-3 w-3" />
                          <span className="text-slate-600">{customizedTitle.trim() || (isNewItem ? "New" : "Untitled")}</span>
                        </nav>
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                            {customizedImage ? (
                              <img src={customizedImage} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <Sparkles className="h-6 w-6 text-[#cb9f5a]" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate font-display text-base font-black text-[#002a22]">
                                {isNewItem ? "New customized item" : customizedTitle || "Untitled"}
                              </h3>
                              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                                From ₹{Number(customizedPrice || 0).toLocaleString("en-IN")}
                              </span>
                              {customizedPlans.length > 0 && (
                                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                                  {customizedPlans.length} plan{customizedPlans.length === 1 ? "" : "s"}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-slate-500">
                              Customers pick items like this on the Customized Clean page and combine them into one booking.
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-6 px-5 py-5 md:px-6">
                        {section(
                          1,
                          "Basic details",
                          "Name and starting price shown on the item card.",
                          <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
                            <div>
                              <label className={labelCls}>
                                Item name <span className="text-rose-500">*</span>
                              </label>
                              <input
                                value={customizedTitle}
                                onChange={(e) => setCustomizedTitle(e.target.value)}
                                className={inputCls}
                                placeholder="e.g. Balcony Cleaning"
                              />
                            </div>
                            <div>
                              <label className={labelCls}>Starting price</label>
                              <div className="relative">
                                <span className="pointer-events-none absolute left-4 top-1/2 mt-1 -translate-y-1/2 text-sm font-bold text-slate-400">₹</span>
                                <input
                                  type="number"
                                  min={0}
                                  value={customizedPrice || ""}
                                  onChange={(e) => setCustomizedPrice(Number(e.target.value) || 0)}
                                  className={`${inputCls} pl-8`}
                                  placeholder="389"
                                />
                              </div>
                              {(() => {
                                // Customers see exactly this price as "Starts at". Warn when it does not
                                // match the cheapest plan (customers can only book plan prices).
                                const pp = customizedPlans.map((p: any) => Number(p?.price) || 0).filter((p: number) => p > 0);
                                const cheapest = pp.length ? Math.min(...pp) : 0;
                                if (!cheapest || Number(customizedPrice) === cheapest) {
                                  return <p className="mt-1.5 text-[11px] text-slate-400">Customers see this as “Starts at ₹…” on the item card.</p>;
                                }
                                return (
                                  <div className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] leading-snug text-amber-900">
                                    Cheapest plan is <b>₹{cheapest.toLocaleString("en-IN")}</b>, but the card will say “Starts at ₹{Number(customizedPrice || 0).toLocaleString("en-IN")}”.{" "}
                                    <button
                                      type="button"
                                      onClick={() => setCustomizedPrice(cheapest)}
                                      className="cursor-pointer font-bold text-[#7a5a22] underline"
                                    >
                                      Use ₹{cheapest.toLocaleString("en-IN")}
                                    </button>
                                  </div>
                                );
                              })()}
                            </div>
                          </div>,
                        )}

                        {divider}

                        {section(
                          2,
                          "Payment",
                          "How much the customer pays online when booking.",
                          <div className="grid max-w-md grid-cols-4 gap-1.5">
                            {([
                              { v: "full", t: "100%", d: "Full payment" },
                              { v: "deposit_50", t: "50%", d: "Half now" },
                              { v: "deposit_25", t: "25%", d: "Small advance" },
                              { v: "free_advance", t: "₹0", d: "Pay after service" },
                            ] as const).map((o) => {
                              const sel = customizedPaymentType === o.v;
                              return (
                                <button
                                  key={o.v}
                                  type="button"
                                  onClick={() => setCustomizedPaymentType(o.v)}
                                  className={`cursor-pointer rounded-lg border-2 px-2.5 py-1.5 text-left transition-all ${
                                    sel ? "border-[#002a22] bg-[#002a22] text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                                  }`}
                                >
                                  <span className="block text-sm font-black">{o.t}</span>
                                  <span className={`block text-[10px] font-medium ${sel ? "text-white/70" : "text-slate-500"}`}>{o.d}</span>
                                </button>
                              );
                            })}
                          </div>,
                        )}

                        {divider}

                        {section(
                          3,
                          "Image",
                          "Photo shown on the item card. Optional.",
                          <>
                            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold text-slate-500">
                              <button
                                type="button"
                                onClick={() => setCustomizedImageInputMode("upload")}
                                className={`cursor-pointer rounded-md px-3 py-1 transition-all ${customizedImageInputMode === "upload" ? "bg-white text-[#002a22] shadow-sm" : "hover:text-slate-800"}`}
                              >
                                Upload from device
                              </button>
                              <button
                                type="button"
                                onClick={() => setCustomizedImageInputMode("url")}
                                className={`cursor-pointer rounded-md px-3 py-1 transition-all ${customizedImageInputMode === "url" ? "bg-white text-[#002a22] shadow-sm" : "hover:text-slate-800"}`}
                              >
                                Paste image link
                              </button>
                            </div>
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch">
                              <div className="min-w-0 flex-1">
                                {customizedImageInputMode === "url" ? (
                                  <input
                                    value={customizedImage}
                                    onChange={(e) => setCustomizedImage(e.target.value)}
                                    className={`${inputCls} mt-0`}
                                    placeholder="https://…"
                                  />
                                ) : (
                                  <label className="group flex h-full min-h-[64px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 bg-slate-50/60 p-2.5 transition-colors hover:border-[#cb9f5a]/60 hover:bg-[#faf8f5]">
                                    <input type="file" accept="image/*" onChange={uploadCustomizedImage} disabled={isUploadingCustomizedImage} className="hidden" />
                                    {isUploadingCustomizedImage ? (
                                      <span className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#cb9f5a] border-t-transparent" />
                                        Uploading…
                                      </span>
                                    ) : (
                                      <>
                                        <ImageIcon className="h-5 w-5 text-slate-400 transition-colors group-hover:text-[#cb9f5a]" />
                                        <span className="mt-1.5 text-xs font-bold text-slate-600">
                                          {customizedImage ? "Choose a different image" : "Click to choose an image"}
                                        </span>
                                        <span className="text-[11px] text-slate-400">JPG / PNG · max 5 MB</span>
                                      </>
                                    )}
                                  </label>
                                )}
                              </div>
                              <div className="relative h-16 w-full shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 sm:w-24">
                                {customizedImage ? (
                                  <>
                                    <img src={customizedImage} alt="Image preview" className="h-full w-full object-cover" />
                                    <button
                                      type="button"
                                      onClick={() => setCustomizedImage("")}
                                      className="absolute right-1.5 top-1.5 grid h-7 w-7 cursor-pointer place-items-center rounded-lg bg-black/55 text-white hover:bg-rose-600"
                                      aria-label="Remove image"
                                      title="Remove image"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </>
                                ) : (
                                  <span className="grid h-full place-items-center text-[11px] font-semibold text-slate-400">No image</span>
                                )}
                              </div>
                            </div>
                          </>,
                        )}

                        {divider}

                        {section(
                          4,
                          "Plans",
                          "Sizes or options the customer picks, e.g. Small / Medium / Large balcony, each with its own price.",
                          renderPlanEditor(customizedPlans, false),
                        )}
                      </div>

                      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white/95 px-5 py-2.5 backdrop-blur md:px-6">
                        {!isNewItem ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomized(activeCustomizedId)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold text-rose-600 transition-all hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" /> Delete item
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Fields marked <span className="text-rose-500">*</span> are required.
                          </span>
                        )}
                        <div className="flex gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              // drop unsaved changes and close the edit form
                              resetServiceDrafts();
                              setActiveCustomizedId("");
                              activeCustomizedIdRef.current = "";
                            }}
                            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 transition-all hover:bg-slate-50"
                          >
                            {isNewItem ? "Cancel" : "Close"}
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveCustomized}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#002a22] px-5 py-2 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#003d31] active:scale-95"
                          >
                            {isNewItem ? <Plus className="h-4 w-4 text-[#cb9f5a]" /> : <Save className="h-4 w-4 text-[#cb9f5a]" />}
                            {isNewItem ? "Create item" : "Save changes"}
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="px-6 py-14 text-center md:px-10">
                      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#faf8f5] text-[#cb9f5a]">
                        <Sparkles className="h-7 w-7" />
                      </div>
                      <h3 className="mt-4 font-display text-xl font-black text-[#002a22]">Pick an item to edit</h3>
                      <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                        These are the small services (balcony, fridge, sofa…) customers combine on the Customized Clean page.
                      </p>
                      <button
                        type="button"
                        onClick={triggerAddCustomized}
                        className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#002a22] px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-[#003d31]"
                      >
                        <Plus className="h-4 w-4 text-[#cb9f5a]" /> New item
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {activeTab === "bookings" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    All Client Bookings & Live Field Operations
                  </h3>
                  <p className="text-xs text-slate-500">
                    Track technician duty stages in real-time, broadcast jobs, and manage appointments.
                  </p>
                </div>

                <button
                  onClick={() => handleOpenManualBooking()}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#002a22] via-[#013b2f] to-[#002a22] hover:from-[#01382c] hover:to-[#001f19] text-white text-xs font-bold shadow-md hover:shadow-lg transition-all cursor-pointer border border-emerald-600/30 active:scale-95"
                >
                  <Plus className="h-4 w-4 text-[#cb9f5a]" />
                  <span>+ Offline / Phone Booking & Lock Slot</span>
                </button>
              </div>

              {/* MONEY SUMMARY — real stored amounts, cancelled bookings excluded from value/due */}
              {(() => {
                const all = bookings.map((b) => bookingMoney(b));
                const active = all.filter((m) => !m.cancelled);
                const value = active.reduce((s2, m) => s2 + m.total, 0);
                const collected = all.reduce((s2, m) => s2 + m.paid, 0) - all.reduce((s2, m) => s2 + m.refunded, 0);
                const due = active.reduce((s2, m) => s2 + m.due, 0);
                const refunded = all.reduce((s2, m) => s2 + m.refunded, 0);
                const dueCount = active.filter((m) => m.due > 0).length;
                const tile = (label: string, val: string, sub: string, tone: string) => (
                  <div className={`rounded-xl border px-4 py-3 ${tone}`}>
                    <p className="text-[10px] font-black uppercase tracking-wider opacity-70">{label}</p>
                    <p className="mt-0.5 text-lg font-black">{val}</p>
                    <p className="text-[11px] font-semibold opacity-70">{sub}</p>
                  </div>
                );
                return (
                  <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {tile("Booking value", rupees(value), `${active.length} active booking${active.length === 1 ? "" : "s"}`, "border-slate-200 bg-slate-50 text-slate-800")}
                    {tile("Collected", rupees(collected), "paid online / marked paid, minus refunds", "border-emerald-200 bg-emerald-50 text-emerald-800")}
                    {tile("Balance due", rupees(due), `${dueCount} booking${dueCount === 1 ? "" : "s"} with money to collect`, "border-rose-200 bg-rose-50 text-[#b0174a]")}
                    {tile("Refunded", rupees(refunded), "to customers after cancellation", "border-amber-200 bg-amber-50 text-amber-800")}
                  </div>
                );
              })()}

              {/* LIVE STAFF OPERATIONS & WORK TRACKING HUB */}
              <div className="mb-6 rounded-2xl bg-gradient-to-br from-[#002a22] via-[#01382c] to-[#001c17] p-5 text-white shadow-lg border border-[#cb9f5a]/30">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#cb9f5a]/20 text-[#cb9f5a] border border-[#cb9f5a]/30 shadow-inner">
                      <Activity className="h-6 w-6 animate-pulse" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-display text-base font-black tracking-wide text-white">
                          Live Field Operations & Staff Duty Tracker
                        </h4>
                        <span className="flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-emerald-300 border border-emerald-500/30">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                          Live Sync
                        </span>
                      </div>
                      <p className="text-xs text-cream/70 font-medium">
                        Real-time tracking: see which technician accepted which task, en-route status, ongoing cleaning & reported issues.
                      </p>
                    </div>
                  </div>

                  {/* Staff Filter Dropdown */}
                  <div className="flex items-center gap-2">
                    <span className="text-2xs font-extrabold uppercase tracking-wider text-[#cb9f5a]">
                      Filter Staff:
                    </span>
                    <select
                      value={bookingTechFilter}
                      onChange={(e) => setBookingTechFilter(e.target.value)}
                      className="rounded-xl border border-[#cb9f5a]/40 bg-[#001c17] px-3 py-1.5 text-xs font-bold text-cream outline-none focus:border-[#cb9f5a] cursor-pointer shadow-sm"
                    >
                      <option value="all">All Technicians ({technicians.length})</option>
                      {technicians.map((t) => {
                        const techBookings = bookings.filter((b) => b.technicianId === t.id);
                        const activeCount = techBookings.filter(
                          (b) => b.jobStatus !== "Completed" && b.jobStatus !== "Cancelled"
                        ).length;
                        return (
                          <option key={t.id} value={t.id}>
                            {t.name} ({activeCount} active job{activeCount === 1 ? "" : "s"})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                {/* Duty Status Filter Pills Grid */}
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-2 font-sans">
                  {/* 1. All */}
                  <button
                    type="button"
                    onClick={() => setBookingDutyFilter("all")}
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition-all cursor-pointer ${
                      bookingDutyFilter === "all"
                        ? "bg-[#cb9f5a] text-[#002a22] font-black border-[#cb9f5a] shadow-md scale-[1.02]"
                        : "bg-white/5 hover:bg-white/10 text-white/90 border-white/10"
                    }`}
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-80">All Jobs</span>
                    <span className="text-base font-black mt-0.5">{dutyStats.total}</span>
                  </button>

                  {/* 1b. Custom Quotes */}
                  <button
                    type="button"
                    onClick={() => setBookingDutyFilter(bookingDutyFilter === "custom_quotes" ? "all" : "custom_quotes")}
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition-all cursor-pointer ${
                      bookingDutyFilter === "custom_quotes"
                        ? "bg-amber-400 text-slate-950 font-black border-amber-300 shadow-md scale-[1.02]"
                        : dutyStats.customQuotes > 0
                          ? "bg-amber-500/25 text-amber-300 border-amber-500/50 hover:bg-amber-500/40"
                          : "bg-white/5 hover:bg-white/10 text-white/90 border-white/10"
                    }`}
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider">📋 Custom Quotes</span>
                    <span className="text-base font-black mt-0.5">{dutyStats.customQuotes}</span>
                  </button>

                  {/* 2. Unassigned Leads */}
                  <button
                    type="button"
                    onClick={() => setBookingDutyFilter("unassigned")}
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition-all cursor-pointer ${
                      bookingDutyFilter === "unassigned"
                        ? "bg-amber-500 text-slate-950 font-black border-amber-400 shadow-md scale-[1.02]"
                        : dutyStats.unassigned > 0
                          ? "bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse hover:bg-amber-500/30"
                          : "bg-white/5 hover:bg-white/10 text-white/90 border-white/10"
                    }`}
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider">📢 Unassigned</span>
                    <span className="text-base font-black mt-0.5">{dutyStats.unassigned}</span>
                  </button>

                  {/* 3. Accepted / Claimed */}
                  <button
                    type="button"
                    onClick={() => setBookingDutyFilter("accepted")}
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition-all cursor-pointer ${
                      bookingDutyFilter === "accepted"
                        ? "bg-indigo-500 text-white font-black border-indigo-400 shadow-md scale-[1.02]"
                        : "bg-white/5 hover:bg-white/10 text-indigo-300 border-white/10"
                    }`}
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider">🤝 Accepted</span>
                    <span className="text-base font-black mt-0.5">{dutyStats.accepted}</span>
                  </button>

                  {/* 4. Started / On The Way */}
                  <button
                    type="button"
                    onClick={() => setBookingDutyFilter("started")}
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition-all cursor-pointer ${
                      bookingDutyFilter === "started"
                        ? "bg-blue-500 text-white font-black border-blue-400 shadow-md scale-[1.02]"
                        : "bg-white/5 hover:bg-white/10 text-blue-300 border-white/10"
                    }`}
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider">🚗 En Route</span>
                    <span className="text-base font-black mt-0.5">{dutyStats.started}</span>
                  </button>

                  {/* 5. Arrived at Site */}
                  <button
                    type="button"
                    onClick={() => setBookingDutyFilter("arrived")}
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition-all cursor-pointer ${
                      bookingDutyFilter === "arrived"
                        ? "bg-cyan-500 text-slate-950 font-black border-cyan-400 shadow-md scale-[1.02]"
                        : "bg-white/5 hover:bg-white/10 text-cyan-300 border-white/10"
                    }`}
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider">📍 Arrived</span>
                    <span className="text-base font-black mt-0.5">{dutyStats.arrived}</span>
                  </button>

                  {/* 6. Ongoing Deep Cleaning */}
                  <button
                    type="button"
                    onClick={() => setBookingDutyFilter("ongoing")}
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition-all cursor-pointer ${
                      bookingDutyFilter === "ongoing"
                        ? "bg-amber-400 text-slate-950 font-black border-amber-300 shadow-md scale-[1.02]"
                        : "bg-white/5 hover:bg-white/10 text-amber-300 border-white/10"
                    }`}
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider">🧼 Cleaning</span>
                    <span className="text-base font-black mt-0.5">{dutyStats.ongoing}</span>
                  </button>

                  {/* 7. Completed */}
                  <button
                    type="button"
                    onClick={() => setBookingDutyFilter("completed")}
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition-all cursor-pointer ${
                      bookingDutyFilter === "completed"
                        ? "bg-emerald-500 text-white font-black border-emerald-400 shadow-md scale-[1.02]"
                        : "bg-white/5 hover:bg-white/10 text-emerald-300 border-white/10"
                    }`}
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider">✅ Done</span>
                    <span className="text-base font-black mt-0.5">{dutyStats.completed}</span>
                  </button>

                  {/* 8. Issues / Delays */}
                  <button
                    type="button"
                    onClick={() => setBookingDutyFilter("issues")}
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition-all cursor-pointer ${
                      bookingDutyFilter === "issues"
                        ? "bg-rose-500 text-white font-black border-rose-400 shadow-md scale-[1.02]"
                        : dutyStats.issues > 0
                          ? "bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse hover:bg-rose-500/30"
                          : "bg-white/5 hover:bg-white/10 text-rose-300 border-white/10"
                    }`}
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider">⚠️ Issues</span>
                    <span className="text-base font-black mt-0.5">{dutyStats.issues}</span>
                  </button>
                </div>
              </div>

              {/* Filter Controls Panel */}
              <div className="mb-6 grid gap-4 sm:grid-cols-2 md:grid-cols-4 bg-slate-50 border border-slate-200/60 rounded-2xl p-4">
                {/* Search Clients */}
                <div>
                  <label className="text-[10px] font-bold text-slate-450 uppercase tracking-wider block mb-1">
                    Search Clients / Staff
                  </label>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Client, Staff, Phone, ID..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#d91b5c]"
                  />
                </div>

                {/* Payment Status Filter */}
                <div>
                  <label className="text-[10px] font-bold text-slate-450 uppercase tracking-wider block mb-1">
                    Payment Status
                  </label>
                  <select
                    value={bookingPaymentFilter}
                    onChange={(e) => setBookingPaymentFilter(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#d91b5c] cursor-pointer"
                  >
                    <option value="all">All Payments</option>
                    <option value="custom_quote">📋 Custom Quotes (Inspection / Free Quote)</option>
                    <option value="paid-in-full">Paid In Full</option>
                    <option value="deposit-paid">Deposit Paid (25%)</option>
                    <option value="pending-cod">COD / Pending</option>
                  </select>
                </div>

                {/* Schedule Date Filter */}
                <div>
                  <label className="text-[10px] font-bold text-slate-450 uppercase tracking-wider block mb-1">
                    Schedule Date
                  </label>
                  <select
                    value={bookingDateFilter}
                    onChange={(e) => setBookingDateFilter(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#d91b5c] cursor-pointer"
                  >
                    <option value="all">All Dates</option>
                    <option value="today">Today</option>
                    <option value="tomorrow">Tomorrow</option>
                    <option value="this-week">This Week</option>
                    <option value="this-month">This Month</option>
                    <option value="upcoming">Upcoming</option>
                  </select>
                </div>

                {/* Sorting Order */}
                <div>
                  <label className="text-[10px] font-bold text-slate-450 uppercase tracking-wider block mb-1">
                    Sort Bookings
                  </label>
                  <select
                    value={bookingSortOrder}
                    onChange={(e) => setBookingSortOrder(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#d91b5c] cursor-pointer"
                  >
                    <option value="desc">Newest First</option>
                    <option value="asc">Oldest First</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto bg-slate-50/50 p-4 rounded-3xl border border-slate-200/50">
                <table className="w-full text-left text-sm border-separate border-spacing-y-3 font-sans">
                  <thead>
                    <tr className="text-slate-400 text-[10px] font-extrabold uppercase tracking-widest">
                      <th className="pb-2 pl-5">Booking Ref</th>
                      <th className="pb-2">Client & Location</th>
                      <th className="pb-2">Services & Value</th>
                      <th className="pb-2">Schedule & Staff Duty Tracking</th>
                      <th className="pb-2 text-right pr-5">Payment & Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBookings.map((b) => {
                      // real amounts stored by the server (never a guess like "25% of total")
                      const money = bookingMoney(b);
                      const isFullyPaid = money.fullyPaid;
                      const isPaid = money.paid > 0;
                      const isCod = !isPaid && !isFullyPaid;
                      const paidAmount = money.paid;
                      const balanceAmount = money.due;

                      const statusBorderColor = isFullyPaid
                        ? "border-l-4 border-l-emerald-500"
                        : isPaid
                          ? "border-l-4 border-l-teal-500"
                          : "border-l-4 border-l-amber-500";

                      const assignedTech =
                        b.technician || technicians.find((t) => t.id === b.technicianId);

                      return (
                        <tr
                          key={b.id}
                          className="group hover:-translate-y-[0.5px] transition-all duration-200"
                        >
                          {/* 1. Booking Ref */}
                          <td
                            className={`py-4 pl-5 border-y border-l border-slate-200/60 rounded-l-2xl ${statusBorderColor} bg-white max-w-[120px]`}
                          >
                            <div className="font-mono text-xs font-black text-[#d91b5c]">
                              #{b.id.substring(0, 8).toUpperCase()}
                            </div>
                            {b.createdAt && (
                              <div className="text-[10px] font-bold text-slate-400 mt-1.5 whitespace-nowrap">
                                Placed:{" "}
                                {new Date(b.createdAt).toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </div>
                            )}
                          </td>

                          {/* 2. Client & Location */}
                          <td className="py-4 border-y border-slate-200/60 bg-white min-w-[240px]">
                            <div className="flex items-start gap-2.5">
                              <div className="h-9 w-9 rounded-full bg-slate-100/80 border border-slate-200 flex items-center justify-center text-[11px] font-black text-slate-600 uppercase shrink-0 mt-0.5">
                                {b.customer?.name ? b.customer.name.substring(0, 2) : "GC"}
                              </div>
                              <div className="min-w-0 pr-2">
                                <div className="text-sm font-bold text-[#002a22] leading-tight truncate">
                                  {b.customer?.name || "Guest Client"}
                                </div>
                                <div className="text-[10px] font-semibold text-slate-500 mt-1 flex items-center gap-1">
                                  <Phone className="h-3 w-3 text-slate-400 shrink-0" />
                                  <span>
                                    {b.customer?.phone ? `+91 ${b.customer.phone}` : "N/A"}
                                  </span>
                                </div>
                                <div className="mt-1.5 flex flex-col gap-1 text-[10px] text-slate-600">
                                  <div className="flex items-start gap-1">
                                    <MapPin className="h-3.5 w-3.5 text-[#d91b5c] shrink-0 mt-0.5" />
                                    <span
                                      className="font-medium text-slate-700"
                                      title={b.customer?.address}
                                    >
                                      {b.customer?.address || "No address"}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5 pl-4.5 mt-0.5">
                                    {b.customer?.landmark && (
                                      <span className="bg-rose-50 border border-rose-100 text-[#d91b5c] text-[9px] px-1.5 py-0.5 rounded font-black">
                                        📍 {b.customer.landmark}
                                      </span>
                                    )}
                                    {b.customer?.mapsLink && (
                                      <a
                                        href={b.customer.mapsLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="rounded bg-rose-50 hover:bg-[#d91b5c] hover:text-white px-1.5 py-0.5 text-[9px] font-bold text-[#d91b5c] transition-all"
                                      >
                                        GPS Link ↗
                                      </a>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* 3. Services & Value */}
                          <td className="py-4 border-y border-slate-200/60 bg-white min-w-[200px]">
                            <div className="space-y-2">
                              <div className="flex flex-wrap gap-1">
                                {b.items?.map((item: any, idx: number) => (
                                  <span
                                    key={idx}
                                    className="inline-flex items-center gap-1 bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded border border-slate-200/50 text-[9px]"
                                    title={item.title}
                                  >
                                    {item.title.length > 20
                                      ? item.title.substring(0, 20) + "..."
                                      : item.title}
                                    <span className="text-[#d91b5c] font-black">x{item.qty}</span>
                                  </span>
                                )) || (
                                  <span className="text-slate-400 italic text-2xs">No items</span>
                                )}
                              </div>
                              <div className="text-xs font-bold text-slate-500">
                                Total Value:{" "}
                                <span className="text-sm font-black text-[#d91b5c]">
                                  ₹{b.total}
                                </span>
                                {b.discount > 0 && (
                                  <div className="mt-1 space-y-1">
                                    {b.coupon && (
                                      <div
                                        className="text-[10px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg inline-block"
                                        title={`${b.coupon}: Saved ₹${b.discount}`}
                                      >
                                        🏷️ Coupon: {b.coupon} (-₹{b.discount})
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* 4. Schedule & Staff Duty Tracking */}
                          <td className="py-4 border-y border-slate-200/60 bg-white min-w-[320px]">
                            <div className="space-y-3">
                              {/* 1. Date & Time Slot */}
                              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                                <div className="flex items-center gap-1.5 text-xs text-slate-700 font-semibold">
                                  <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                  <span className="font-bold text-slate-800">
                                    {b.schedule?.date || "TBD"}
                                  </span>
                                  <span className="text-slate-300">•</span>
                                  <span className="text-[10px] font-black text-[#d91b5c] uppercase bg-rose-50 border border-rose-100 px-2 py-0.5 rounded-lg">
                                    {b.schedule?.time || "Anytime"}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRescheduleBookingId(b.id);
                                    setNewDate(b.schedule?.date || "");
                                    setNewTime(b.schedule?.time || "");
                                    setRescheduleModalOpen(true);
                                  }}
                                  className="text-[9px] font-extrabold text-[#cb9f5a] hover:underline bg-[#cb9f5a]/10 hover:bg-[#cb9f5a]/20 border border-[#cb9f5a]/30 px-2 py-0.5 rounded-lg cursor-pointer transition-colors"
                                >
                                  Reschedule
                                </button>
                              </div>

                              {/* 2. Staff Assigned & Duty Progression */}
                              {b.technicianId ? (
                                <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-2.5 space-y-2">
                                  {/* Staff Info Header with Direct Call & WhatsApp */}
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <div className="h-7 w-7 rounded-lg bg-[#002a22] text-[#cb9f5a] flex items-center justify-center font-bold text-2xs uppercase shrink-0 border border-[#cb9f5a]/30">
                                        {assignedTech?.name ? assignedTech.name.substring(0, 2) : "TC"}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-xs font-bold text-slate-800 truncate">
                                          {assignedTech?.name || "Assigned Staff"}
                                        </div>
                                        <div className="text-[9px] font-semibold text-slate-500 truncate">
                                          {assignedTech?.specialty || "Cleaning Specialist"}
                                        </div>
                                      </div>
                                    </div>

                                    {/* Direct Phone Call & WhatsApp links */}
                                    {assignedTech?.phone && (
                                      <div className="flex items-center gap-1 shrink-0">
                                        <a
                                          href={`tel:+91${assignedTech.phone.replace(/\D/g, "")}`}
                                          className="h-6 w-6 rounded-lg bg-emerald-50 hover:bg-emerald-500 hover:text-white text-emerald-700 border border-emerald-200 flex items-center justify-center transition-all shadow-2xs"
                                          title={`Call ${assignedTech.name} (+91 ${assignedTech.phone})`}
                                        >
                                          <Phone className="h-3 w-3" />
                                        </a>
                                        <a
                                          href={`https://wa.me/91${assignedTech.phone.replace(/\D/g, "")}?text=Hello%20${encodeURIComponent(assignedTech.name)},%20regarding%20booking%20%23${b.id.substring(0, 8).toUpperCase()}%20for%20${encodeURIComponent(b.customer?.name || "Client")}%20on%20${encodeURIComponent(b.schedule?.date || "")}%20at%20${encodeURIComponent(b.schedule?.time || "")}.`}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="h-6 w-6 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center transition-all shadow-2xs"
                                          title={`WhatsApp ${assignedTech.name}`}
                                        >
                                          <MessageCircle className="h-3 w-3" />
                                        </a>
                                      </div>
                                    )}
                                  </div>

                                  {/* Live Duty Stage Badge */}
                                  <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-200/50">
                                    <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
                                      Duty Stage:
                                    </span>
                                    <div>
                                      {b.jobStatus === "Started" ? (
                                        <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-0.5 text-[10px] font-extrabold text-blue-700 border border-blue-200 uppercase tracking-wider animate-pulse">
                                          🚗 En Route (On My Way)
                                        </span>
                                      ) : b.jobStatus === "Arrived" ? (
                                        <span className="inline-flex items-center gap-1 rounded-lg bg-cyan-50 px-2 py-0.5 text-[10px] font-extrabold text-cyan-800 border border-cyan-200 uppercase tracking-wider">
                                          📍 Arrived at Site
                                        </span>
                                      ) : b.jobStatus === "Ongoing" ? (
                                        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 border border-amber-200 uppercase tracking-wider animate-pulse">
                                          🧼 Cleaning In Progress
                                        </span>
                                      ) : b.jobStatus === "Completed" ? (
                                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 border border-emerald-200 uppercase tracking-wider">
                                          ✅ Completed & Locked
                                        </span>
                                      ) : b.jobStatus === "Issues" ? (
                                        <div className="space-y-1 text-right">
                                          <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-0.5 text-[10px] font-extrabold text-rose-700 border border-rose-200 uppercase tracking-wider">
                                            ⚠️ Issue / Delay Reported
                                          </span>
                                          {b.statusNote && (
                                            <div
                                              className="text-[9px] text-rose-700 bg-rose-100/70 border border-rose-200 px-2 py-1 rounded-lg text-left max-w-[220px] break-words font-semibold mt-1"
                                              title={b.statusNote}
                                            >
                                              📝 {b.statusNote}
                                            </div>
                                          )}
                                        </div>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-0.5 text-[10px] font-extrabold text-indigo-700 border border-indigo-200 uppercase tracking-wider">
                                          🤝 Job Accepted & Ready
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  {/* Live GPS Coordinates Link if available */}
                                  {assignedTech?.lat && assignedTech?.lng && (
                                    <div className="pt-1">
                                      <a
                                        href={`https://www.google.com/maps?q=${assignedTech.lat},${assignedTech.lng}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center justify-center gap-1.5 w-full rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 py-1 text-[9px] font-bold transition-all"
                                      >
                                        <Navigation className="h-3 w-3 animate-spin" />
                                        <span>📍 View Live Staff GPS Position</span>
                                      </a>
                                    </div>
                                  )}

                                  {/* Reassign / Change Staff selector */}
                                  <div className="pt-1.5 border-t border-slate-200/50 flex items-center justify-between gap-1">
                                    <span className="text-[9px] font-bold text-slate-450 uppercase tracking-wider">
                                      Reassign:
                                    </span>
                                    <select
                                      value={b.technicianId || ""}
                                      onChange={(e) =>
                                        handleAssignTechnician(b.id, e.target.value || null)
                                      }
                                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-2xs font-semibold text-slate-700 outline-none focus:border-[#cb9f5a] cursor-pointer max-w-[150px]"
                                    >
                                      <option value="">Unassign Staff</option>
                                      {technicians
                                        .filter(
                                          (t) => t.status === "Active" || t.id === b.technicianId,
                                        )
                                        .map((t) => {
                                          const status = getTechnicianStatusOnSlot(t.id, b);
                                          return (
                                            <option key={t.id} value={t.id}>
                                              {t.name} ({status})
                                            </option>
                                          );
                                        })}
                                    </select>
                                  </div>
                                </div>
                              ) : (
                                /* Unassigned Open Broadcast Lead Banner */
                                <div className="rounded-xl bg-amber-50/90 border border-amber-200 p-2.5 space-y-2">
                                  <div className="flex items-center gap-1.5 text-amber-900">
                                    <span className="h-2 w-2 rounded-full bg-amber-500 animate-ping" />
                                    <span className="text-[10px] font-extrabold uppercase tracking-wider">
                                      📢 Open Broadcast Lead
                                    </span>
                                  </div>
                                  <p className="text-[9px] text-amber-700 font-medium">
                                    Awaiting staff acceptance or direct admin dispatch.
                                  </p>
                                  <div className="flex items-center gap-1 pt-1">
                                    <span className="text-[9px] font-extrabold uppercase text-amber-900">
                                      Assign:
                                    </span>
                                    <select
                                      value={b.technicianId || ""}
                                      onChange={(e) =>
                                        handleAssignTechnician(b.id, e.target.value || null)
                                      }
                                      className="w-full rounded-lg border border-amber-300 bg-white px-2 py-1 text-2xs font-bold text-slate-800 outline-none focus:border-[#d91b5c] cursor-pointer shadow-2xs"
                                    >
                                      <option value="">Choose Staff to Assign...</option>
                                      {technicians
                                        .filter((t) => t.status === "Active")
                                        .map((t) => {
                                          const status = getTechnicianStatusOnSlot(t.id, b);
                                          return (
                                            <option key={t.id} value={t.id}>
                                              {t.name} ({status})
                                            </option>
                                          );
                                        })}
                                    </select>
                                  </div>
                                </div>
                              )}

                              {/* 3. Reschedule logs */}
                              {b.rescheduleLogs && b.rescheduleLogs.length > 0 && (
                                <div className="space-y-1 bg-slate-50 border border-slate-100 p-2 rounded-xl text-[9px] text-slate-500">
                                  <span className="font-black text-[8px] uppercase tracking-wider block text-slate-400">
                                    🔄 Rescheduled ({b.rescheduleLogs.length}):
                                  </span>
                                  <div className="max-h-[50px] overflow-y-auto space-y-1 pr-1">
                                    {b.rescheduleLogs.map((log: any, idx: number) => (
                                      <div
                                        key={idx}
                                        className="border-t border-slate-200/50 pt-1 first:border-0 first:pt-0 leading-tight"
                                      >
                                        <span className="font-bold text-slate-700">
                                          {log.rescheduledBy}:
                                        </span>{" "}
                                        {log.previousDate} ➡️ {log.newDate}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </td>

                          {/* 5. Payment & Action */}
                          <td className="py-4 pr-5 border-y border-r border-slate-200/60 rounded-r-2xl bg-white text-right min-w-[180px]">
                            <div className="space-y-2.5 flex flex-col items-end">
                              {/* 1. Payment status */}
                              <div>
                                {b.isCommercialQuote ||
                                b.serviceType === "commercial_quote" ||
                                b.paymentMethod === "custom_quote" ||
                                (typeof b.paymentStatus === "string" && b.paymentStatus.toLowerCase().includes("quote")) ||
                                (Array.isArray(b.items) && b.items.some((it: any) => it.title?.includes("Quote") || it.details?.includes("Space:"))) ? (
                                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-800 border border-amber-300 uppercase tracking-wider">
                                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />{" "}
                                    Custom Quote
                                  </span>
                                ) : isFullyPaid ? (
                                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700 border border-emerald-200 uppercase tracking-wider">
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />{" "}
                                    Paid In Full
                                  </span>
                                ) : isPaid ? (
                                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50/70 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-600 border border-emerald-250 uppercase tracking-wider">
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-450 animate-pulse" />{" "}
                                    Deposit Paid
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-extrabold text-blue-700 border border-blue-200 uppercase tracking-wider">
                                    <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />{" "}
                                    Pending COD
                                  </span>
                                )}
                              </div>

                              {/* 2. Amount values */}
                              {b.isCommercialQuote ||
                              b.serviceType === "commercial_quote" ||
                              b.paymentMethod === "custom_quote" ||
                              (typeof b.paymentStatus === "string" && b.paymentStatus.toLowerCase().includes("quote")) ||
                              (Array.isArray(b.items) && b.items.some((it: any) => it.title?.includes("Quote") || it.details?.includes("Space:"))) ? (
                                <div className="text-[10px] text-amber-800 font-bold bg-amber-50/70 border border-amber-200/80 px-2 py-0.5 rounded-md text-right">
                                  Survey &amp; Estimate
                                </div>
                              ) : (
                                <div className="space-y-0.5 text-right text-[10px] font-bold text-slate-500">
                                  <div>
                                    Total: <span className="font-black text-slate-700">{rupees(money.total)}</span>
                                  </div>
                                  <div>
                                    Paid: <span className="font-black text-emerald-700">{rupees(paidAmount)}</span>
                                  </div>
                                  {money.cancelled ? (
                                    <div className="mt-0.5 inline-block rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-slate-600">
                                      Cancelled{money.refunded > 0 ? ` · Refund ${rupees(money.refunded)}` : ""}
                                    </div>
                                  ) : balanceAmount > 0 ? (
                                    <div className="mt-0.5 inline-block rounded border border-rose-100/50 bg-rose-50 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-[#d91b5c]">
                                      Due: {rupees(balanceAmount)}
                                    </div>
                                  ) : (
                                    <div className="mt-0.5 inline-block rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-emerald-700">
                                      Nothing due
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* 3. Actions */}
                              <div className="pt-1.5">
                                <button
                                  onClick={() => handleDeleteBooking(b.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-all hover:scale-105 active:scale-95 border border-slate-200 hover:border-rose-250 cursor-pointer"
                                  title="Delete Booking Record"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredBookings.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-12 text-center text-slate-400 text-xs italic bg-white border border-slate-200 rounded-2xl"
                        >
                          {searchQuery
                            ? "No bookings match your search query."
                            : "No bookings registered in the system."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "calendar" && (
            <BookingCalendarTab
              bookings={bookings}
              technicians={technicians}
              blockedDates={blockedDatesList}
              onAssignTechnician={handleAssignTechnician}
              onTriggerReschedule={triggerRescheduleFromCalendar}
              onOpenManualBooking={handleOpenManualBooking}
            />
          )}

          {activeTab === "inquiries" && <AdminInquiriesPanel onCountChange={setNewInquiryCount} />}

          {activeTab === "users" && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-slate-800 font-display">Registered Customer Accounts & Wallet Balance</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Manage customer accounts, view unique referral codes, and manually credit/adjust referral wallet balances.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                <table className="w-full text-left text-sm text-slate-600">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-2xs font-extrabold uppercase tracking-widest text-slate-500">
                    <tr>
                      <th className="px-6 py-4">User ID</th>
                      <th className="px-6 py-4">Customer Name</th>
                      <th className="px-6 py-4">Contact Info</th>
                      <th className="px-6 py-4">Referral Code</th>
                      <th className="px-6 py-4">Wallet Credit</th>
                      <th className="px-6 py-4 text-center">Manage Wallet</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700 font-sans">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/50">
                        <td className="px-6 py-4 font-mono text-xs font-bold text-slate-400">
                          {u.id}
                        </td>
                        <td className="px-6 py-4 font-bold text-[#002a22]">{u.name}</td>
                        <td className="px-6 py-4 text-xs space-y-0.5">
                          <div className="font-semibold text-slate-700">{u.email}</div>
                          <div className="text-slate-450 font-bold">{u.phone ? `+91 ${u.phone}` : "No phone"}</div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="font-mono text-xs font-black tracking-widest text-[#002a22] bg-[#cb9f5a]/10 border border-[#cb9f5a]/30 px-2.5 py-1 rounded-lg">
                            {u.referralCode || "N/A"}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className="font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl text-xs">
                            ₹{u.walletBalance || 0}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          {walletEditUserId === u.id ? (
                            <div className="flex items-center justify-center gap-1.5">
                              <input
                                type="number"
                                value={walletEditAmount}
                                onChange={(e) => setWalletEditAmount(e.target.value)}
                                placeholder="Amount (₹)"
                                className="w-24 px-2 py-1 text-xs font-bold border border-[#cb9f5a] rounded-lg outline-none bg-white text-slate-800"
                              />
                              <button
                                onClick={async () => {
                                  const amt = parseFloat(walletEditAmount);
                                  if (isNaN(amt) || amt < 0) {
                                    toast.error("Please enter a valid wallet credit amount.");
                                    return;
                                  }
                                  setWalletEditLoading(true);
                                  try {
                                    const res = await fetch(`${ADMIN_API_URL}/api/users/${u.id}/wallet`, {
                                      method: "PUT",
                                      headers: getAuthHeaders({ "Content-Type": "application/json" }),
                                      body: JSON.stringify({ amount: amt }),
                                    });
                                    if (!res.ok) throw new Error("Failed to update user wallet balance.");
                                    toast.success(`Wallet balance updated to ₹${amt}!`, { icon: "🎁" });
                                    setWalletEditUserId(null);
                                    refreshData();
                                  } catch (err: any) {
                                    toast.error(err.message || "Could not update wallet balance.");
                                  } finally {
                                    setWalletEditLoading(false);
                                  }
                                }}
                                disabled={walletEditLoading}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-2xs cursor-pointer shadow-2xs"
                              >
                                Save
                              </button>
                              <button
                                onClick={() => setWalletEditUserId(null)}
                                className="px-2 py-1 rounded-lg bg-slate-200 text-slate-600 font-bold text-2xs hover:bg-slate-300 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setWalletEditUserId(u.id);
                                setWalletEditAmount(String(u.walletBalance || 0));
                              }}
                              className="inline-flex items-center gap-1 text-xs font-bold text-[#002a22] bg-[#cb9f5a]/15 hover:bg-[#cb9f5a]/25 border border-[#cb9f5a]/30 px-3 py-1.5 rounded-xl transition-all cursor-pointer shadow-2xs"
                            >
                              🎁 Edit Wallet Credit
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {users.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-400 text-xs italic">
                          No users registered in the system.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "coupons" && (
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Coupons List (Left 2 cols on large screen) */}
              <div className="lg:col-span-2 space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-slate-800">Coupon Discount Codes</h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Manage promotional discount codes, validity dates, and minimum order
                      requirements.
                    </p>
                  </div>
                  <button
                    onClick={triggerAddCoupon}
                    className="rounded-xl bg-[#d91b5c] px-4 py-2 text-xs font-bold text-white hover:bg-[#b01047] active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer font-sans"
                  >
                    <Plus className="h-4 w-4" /> Add New Coupon
                  </button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
                  <table className="w-full text-left text-sm text-slate-600">
                    <thead className="border-b border-slate-200 bg-slate-50/80 text-2xs font-extrabold uppercase tracking-widest text-slate-500">
                      <tr>
                        <th className="px-6 py-4">Coupon Code</th>
                        <th className="px-6 py-4">Discount</th>
                        <th className="px-6 py-4">Min. Order</th>
                        <th className="px-6 py-4">Expires On</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {coupons.map((c) => {
                        const today = todayLocalStr();
                        const isExpired = c.expiryDate < today;
                        const isCurrentlyActive = c.isActive && !isExpired;

                        return (
                          <tr
                            key={c.code}
                            onClick={() => selectCoupon(c)}
                            className={`hover:bg-slate-50/50 cursor-pointer ${activeCouponCode === c.code ? "bg-[#d91b5c]/5 hover:bg-[#d91b5c]/5 font-semibold" : ""}`}
                          >
                            <td className="px-6 py-4 font-mono text-sm font-bold text-[#d91b5c]">
                              {c.code}
                            </td>
                            <td className="px-6 py-4 font-bold text-slate-850">₹{c.discount}</td>
                            <td className="px-6 py-4 font-medium text-slate-600">₹{c.minAmount}</td>
                            <td className="px-6 py-4 text-xs font-semibold">
                              <span
                                className={isExpired ? "text-rose-600 font-bold" : "text-slate-650"}
                              >
                                {new Date(c.expiryDate).toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })}
                                {isExpired && " (Expired)"}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              {isCurrentlyActive ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-2xs font-bold text-emerald-700 border border-emerald-200 uppercase tracking-wider">
                                  Active
                                </span>
                              ) : isExpired ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-2xs font-bold text-rose-700 border border-rose-200 uppercase tracking-wider">
                                  Expired
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-2xs font-bold text-slate-450 border border-slate-200 uppercase tracking-wider">
                                  Disabled
                                </span>
                              )}
                            </td>
                            <td
                              className="px-6 py-4 text-center"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() => handleDeleteCoupon(c.code)}
                                className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-all active:scale-90"
                                title="Delete Coupon"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {coupons.length === 0 && (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-12 text-center text-slate-400 text-xs italic"
                          >
                            No coupon codes registered in the system.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Coupon Form (Right Column) */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm self-start space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-800">
                    {activeCouponCode === "new-" ? "✨ Add New Coupon" : "✍️ Edit Coupon Settings"}
                  </h3>
                  <p className="text-2xs text-slate-500 mt-0.5">
                    Define coupon specifications and rules.
                  </p>
                </div>

                <div className="space-y-4">
                  {/* Coupon Code */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-450 block mb-1.5">
                      Coupon Code
                    </label>
                    <input
                      type="text"
                      disabled={activeCouponCode !== "new-"}
                      value={activeCouponCode === "new-" ? "" : activeCouponCode}
                      onChange={(e) =>
                        setActiveCouponCode(e.target.value.toUpperCase().replace(/\s/g, ""))
                      }
                      placeholder="e.g. WELCOME50"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#d91b5c] disabled:bg-slate-50 disabled:text-slate-400"
                    />
                  </div>

                  {/* Discount Amount */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-450 block mb-1.5">
                      Discount Amount (₹)
                    </label>
                    <input
                      type="number"
                      value={couponDiscount || ""}
                      onChange={(e) => setCouponDiscount(Number(e.target.value))}
                      placeholder="e.g. 500"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#d91b5c]"
                    />
                  </div>

                  {/* Minimum Order Amount */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-450 block mb-1.5">
                      Minimum Order Amount (₹)
                    </label>
                    <input
                      type="number"
                      value={couponMinAmount || ""}
                      onChange={(e) => setCouponMinAmount(Number(e.target.value))}
                      placeholder="e.g. 1000"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#d91b5c]"
                    />
                  </div>

                  {/* Expiry Date */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-450 block mb-1.5">
                      Expiry Date
                    </label>
                    <input
                      type="date"
                      value={couponExpiryDate}
                      onChange={(e) => setCouponExpiryDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#d91b5c]"
                    />
                  </div>

                  {/* Status toggle */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-450 block mb-1.5">
                      Status Option
                    </label>
                    <select
                      value={couponIsActive}
                      onChange={(e) => setCouponIsActive(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#d91b5c]"
                    >
                      <option value={1}>Enabled (Active)</option>
                      <option value={0}>Disabled (Inactive)</option>
                    </select>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  {activeCouponCode && (
                    <button
                      type="button"
                      onClick={handleSaveCoupon}
                      className="flex-1 rounded-xl bg-[#d91b5c] py-2.5 text-xs font-bold text-white hover:bg-[#b01047] active:scale-[0.98] transition-all cursor-pointer font-sans"
                    >
                      Save Coupon
                    </button>
                  )}
                  {activeCouponCode !== "new-" && activeCouponCode && (
                    <button
                      onClick={() => handleDeleteCoupon(activeCouponCode)}
                      className="px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50/50 text-xs font-bold text-rose-600 hover:bg-rose-50 active:scale-95 transition-all cursor-pointer"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === "technicians" && (
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Technicians List */}
              <div className="lg:col-span-2 space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-slate-800 font-display">
                      Service Technicians
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Manage luxury deep cleaning staff profiles, phone numbers, and job
                      specialties.
                    </p>
                  </div>
                  <button
                    onClick={triggerAddTechnician}
                    className="rounded-xl bg-[#002a22] px-4 py-2 text-xs font-bold text-white hover:bg-[#0a3d33] active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer font-sans"
                  >
                    <Plus className="h-4 w-4 text-[#cb9f5a]" /> Add Technician
                  </button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
                  <table className="w-full text-left text-sm text-slate-600">
                    <thead className="border-b border-slate-200 bg-slate-50/80 text-2xs font-extrabold uppercase tracking-widest text-slate-500">
                      <tr>
                        <th className="px-6 py-4">Technician ID</th>
                        <th className="px-6 py-4">Name</th>
                        <th className="px-6 py-4">Mobile Number</th>
                        <th className="px-6 py-4">Specialty</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {technicians.map((t) => {
                        const isCurrentlyActive = t.status === "Active";

                        return (
                          <tr
                            key={t.id}
                            onClick={() => selectTechnician(t)}
                            className={`hover:bg-slate-50/50 cursor-pointer ${activeTechnicianId === t.id ? "bg-[#cb9f5a]/5 hover:bg-[#cb9f5a]/5 font-semibold" : ""}`}
                          >
                            <td className="px-6 py-4 font-mono text-xs font-bold text-slate-500">
                              {t.id}
                            </td>
                            <td className="px-6 py-4 font-bold text-[#002a22]">{t.name}</td>
                            <td className="px-6 py-4 font-medium text-slate-650">{t.phone}</td>
                            <td className="px-6 py-4 text-xs font-semibold text-slate-550">
                              {t.specialty || "General Deep Cleaning"}
                            </td>
                            <td className="px-6 py-4">
                              {isCurrentlyActive ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-2xs font-bold text-emerald-700 border border-emerald-200 uppercase tracking-wider">
                                  Active
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-2xs font-bold text-slate-455 border border-slate-200 uppercase tracking-wider">
                                  Inactive
                                </span>
                              )}
                            </td>
                            <td
                              className="px-6 py-4 text-center"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() => handleDeleteTechnician(t.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-all active:scale-90"
                                title="Delete Technician"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {technicians.length === 0 && (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-12 text-center text-slate-400 text-xs italic"
                          >
                            No service technicians registered. Add one using the button above.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Technician Form (Right Column) */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm self-start space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-800 font-display">
                    {activeTechnicianId.startsWith("new-")
                      ? "✨ Add Technician"
                      : "✍️ Edit Staff Profile"}
                  </h3>
                  <p className="text-2xs text-slate-500 mt-0.5">
                    Manage technician contact details and specialty skills.
                  </p>
                </div>

                <div className="space-y-4">
                  {/* Name */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-450 block mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={techName}
                      onChange={(e) => setTechName(e.target.value)}
                      placeholder="e.g. Ramesh Kumar"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                    />
                  </div>

                  {/* Phone */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-450 block mb-1.5">
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      required
                      value={techPhone}
                      onChange={(e) => setTechPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      placeholder="e.g. 9966346347"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                    />
                  </div>

                  {/* Email */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-455 block mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={techEmail}
                      onChange={(e) => setTechEmail(e.target.value)}
                      placeholder="e.g. ramesh@thedeepcleanerz.com"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                    />
                  </div>

                  {/* Password */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-450 block mb-1.5">
                      {activeTechnicianId.startsWith("new-")
                        ? "Login Password"
                        : "Reset Password (Optional)"}
                    </label>
                    <div className="relative">
                      <input
                        type={showTechPassword ? "text" : "password"}
                        value={techPassword}
                        onChange={(e) => setTechPassword(e.target.value)}
                        placeholder={
                          activeTechnicianId.startsWith("new-")
                            ? "Set portal password"
                            : "Leave blank to keep current password"
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white pl-3.5 pr-10 py-2.5 text-xs text-slate-850 outline-none focus:border-[#cb9f5a]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowTechPassword(!showTechPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                      >
                        {showTechPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Specialty */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-450 block mb-1.5">
                      Specialty Area
                    </label>
                    <input
                      type="text"
                      value={techSpecialty}
                      onChange={(e) => setTechSpecialty(e.target.value)}
                      placeholder="e.g. Kitchen Degreasing, Sofa Cleaning"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                    />
                  </div>

                  {/* Status selection */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-450 block mb-1.5">
                      Employment Status
                    </label>
                    <select
                      value={techStatus}
                      onChange={(e) => setTechStatus(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                    >
                      <option value="Active">Active (Duty Ready)</option>
                      <option value="Inactive">Inactive (On Leave / Suspended)</option>
                    </select>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  {activeTechnicianId && (
                    <button
                      type="button"
                      onClick={handleSaveTechnician}
                      className="flex-1 rounded-xl bg-[#002a22] py-2.5 text-xs font-bold text-white hover:bg-[#0a3d33] active:scale-[0.98] transition-all cursor-pointer font-sans"
                    >
                      Save Technician
                    </button>
                  )}
                  {!activeTechnicianId.startsWith("new-") && activeTechnicianId && (
                    <button
                      onClick={() => handleDeleteTechnician(activeTechnicianId)}
                      className="px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50/50 text-xs font-bold text-rose-600 hover:bg-rose-50 active:scale-95 transition-all cursor-pointer"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>

              {/* ASSIGNED TASKS & LIVE DUTY FEED FOR SELECTED TECHNICIAN */}
              {!activeTechnicianId.startsWith("new-") && activeTechnicianId && (
                <div className="lg:col-span-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
                  {(() => {
                    const currentTech = technicians.find((t) => t.id === activeTechnicianId);
                    const techJobs = bookings.filter((b) => b.technicianId === activeTechnicianId);
                    const ongoingJobs = techJobs.filter(
                      (b) => b.jobStatus !== "Completed" && b.jobStatus !== "Cancelled"
                    );
                    const completedJobs = techJobs.filter((b) => b.jobStatus === "Completed");
                    const totalTechYield = techJobs.reduce(
                      (sum, b) => sum + (Number(b.total) || 0),
                      0
                    );

                    return (
                      <div>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-display text-lg font-bold text-slate-900">
                                Duty Roster & Live Tasks: {currentTech?.name || "Technician"}
                              </h3>
                              <span className="rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-2.5 py-0.5 text-2xs font-extrabold uppercase">
                                {currentTech?.status || "Active"}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Real-time tracking of all cleaning orders assigned to {currentTech?.name}.
                            </p>
                          </div>

                          {/* Quick 1-tap Phone / WhatsApp to Technician */}
                          {currentTech?.phone && (
                            <div className="flex items-center gap-2">
                              <a
                                href={`tel:+91${currentTech.phone.replace(/\D/g, "")}`}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all border border-slate-200 cursor-pointer"
                              >
                                <Phone className="h-3.5 w-3.5 text-emerald-600" />
                                <span>Call {currentTech.phone}</span>
                              </a>
                              <a
                                href={`https://wa.me/91${currentTech.phone.replace(/\D/g, "")}?text=Hello%20${encodeURIComponent(currentTech.name)},%20update%20regarding%20your%20scheduled%20cleanings%20for%20TheDeep%20CleanerZ.`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                <span>WhatsApp Staff</span>
                              </a>
                            </div>
                          )}
                        </div>

                        {/* Quick Metrics Strip */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4 font-sans">
                          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                              Total Assigned
                            </span>
                            <div className="text-xl font-black text-slate-800 mt-0.5">
                              {techJobs.length} Jobs
                            </div>
                          </div>
                          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-100">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                              Active / In Progress
                            </span>
                            <div className="text-xl font-black text-amber-900 mt-0.5">
                              {ongoingJobs.length} Active
                            </div>
                          </div>
                          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                              Completed Cleanings
                            </span>
                            <div className="text-xl font-black text-emerald-900 mt-0.5">
                              {completedJobs.length} Done
                            </div>
                          </div>
                          <div className="p-3.5 rounded-2xl bg-purple-50/70 border border-purple-100">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-700">
                              Handled Value
                            </span>
                            <div className="text-xl font-black text-purple-900 mt-0.5">
                              ₹{totalTechYield.toLocaleString("en-IN")}
                            </div>
                          </div>
                        </div>

                        {/* Task Feed List */}
                        <div className="space-y-3 font-sans">
                          {techJobs.length > 0 ? (
                            techJobs.map((b) => (
                              <div
                                key={b.id}
                                className="rounded-2xl border border-slate-200/80 bg-white p-4 hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                              >
                                <div className="space-y-1.5 flex-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-xs font-black text-[#d91b5c]">
                                      #{b.id.substring(0, 8).toUpperCase()}
                                    </span>
                                    <span className="text-slate-300">•</span>
                                    <span className="text-sm font-bold text-slate-900">
                                      {b.customer?.name || "Client"}
                                    </span>
                                    <span className="text-xs text-slate-500 font-semibold">
                                      ({b.customer?.phone ? `+91 ${b.customer.phone}` : "No phone"})
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                                    <div className="flex items-center gap-1 font-semibold text-slate-700">
                                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                      <span>{b.schedule?.date || "TBD"}</span>
                                      <span className="text-slate-300">@</span>
                                      <span className="font-black text-[#d91b5c]">
                                        {b.schedule?.time || "Anytime"}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1 truncate text-slate-500">
                                      <MapPin className="h-3.5 w-3.5 text-[#d91b5c] shrink-0" />
                                      <span className="truncate max-w-[280px]">
                                        {b.customer?.address || "Guntur"}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                {/* Status Badge & Actions */}
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  <div>
                                    {b.jobStatus === "Started" ? (
                                      <span className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-2.5 py-1 text-xs font-extrabold text-blue-700 border border-blue-200 uppercase tracking-wider animate-pulse">
                                        🚗 En Route (On My Way)
                                      </span>
                                    ) : b.jobStatus === "Arrived" ? (
                                      <span className="inline-flex items-center gap-1 rounded-xl bg-cyan-50 px-2.5 py-1 text-xs font-extrabold text-cyan-800 border border-cyan-200 uppercase tracking-wider">
                                        📍 Arrived at Site
                                      </span>
                                    ) : b.jobStatus === "Ongoing" ? (
                                      <span className="inline-flex items-center gap-1 rounded-xl bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-800 border border-amber-200 uppercase tracking-wider animate-pulse">
                                        🧼 Cleaning In Progress
                                      </span>
                                    ) : b.jobStatus === "Completed" ? (
                                      <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-800 border border-emerald-200 uppercase tracking-wider">
                                        ✅ Completed & Locked
                                      </span>
                                    ) : b.jobStatus === "Issues" ? (
                                      <span className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2.5 py-1 text-xs font-extrabold text-rose-700 border border-rose-200 uppercase tracking-wider">
                                        ⚠️ Issue Reported
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 rounded-xl bg-indigo-50 px-2.5 py-1 text-xs font-extrabold text-indigo-700 border border-indigo-200 uppercase tracking-wider">
                                        🤝 Accepted & Assigned
                                      </span>
                                    )}
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setBookingTechFilter(activeTechnicianId);
                                      setBookingDutyFilter("all");
                                      setActiveTab("bookings");
                                    }}
                                    className="px-3 py-1 rounded-xl bg-slate-100 hover:bg-[#002a22] hover:text-white text-slate-700 text-xs font-bold transition-all border border-slate-200 cursor-pointer"
                                  >
                                    View in Bookings →
                                  </button>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="py-8 text-center text-slate-400 text-xs italic bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                              No bookings currently assigned to this technician.
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          )}
          {activeTab === "reschedules" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4">
                <h3 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                  🔄 Booking Reschedule Audit Trail
                </h3>
                <p className="text-xs text-slate-500">
                  Real-time log of all schedule changes across the booking pipeline (Clients,
                  Technicians, and Administrators).
                </p>
              </div>

              <div className="overflow-x-auto bg-slate-50/50 p-4 rounded-3xl border border-slate-200/50">
                <table className="w-full text-left text-sm border-separate border-spacing-y-3 font-sans">
                  <thead>
                    <tr className="text-slate-400 text-[10px] font-extrabold uppercase tracking-widest">
                      <th className="pb-2 pl-5">Log ID</th>
                      <th className="pb-2">Booking Reference</th>
                      <th className="pb-2">Client Details</th>
                      <th className="pb-2">Rescheduled By</th>
                      <th className="pb-2">Previous Slot</th>
                      <th className="pb-2">New Slot</th>
                      <th className="pb-2 text-right pr-5">Change Timestamp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rescheduleLogsList.map((log) => {
                      const clientName = log.bookingCustomer?.name || "Guest Client";
                      const clientPhone = log.bookingCustomer?.phone || "N/A";

                      return (
                        <tr
                          key={log.id}
                          className="group hover:-translate-y-[0.5px] transition-all duration-200"
                        >
                          {/* 1. Log ID */}
                          <td className="py-4 pl-5 border-y border-l border-slate-200/60 rounded-l-2xl bg-white font-mono text-xs font-bold text-[#cb9f5a]">
                            #{log.id}
                          </td>

                          {/* 2. Booking ID */}
                          <td className="py-4 border-y border-slate-200/60 bg-white">
                            <div className="font-mono text-xs font-black text-[#d91b5c]">
                              #{log.bookingId.substring(0, 8).toUpperCase()}
                            </div>
                          </td>

                          {/* 3. Client Details */}
                          <td className="py-4 border-y border-slate-200/60 bg-white">
                            <div className="text-xs font-bold text-slate-800">{clientName}</div>
                            <div className="text-[10px] text-slate-500 font-semibold">
                              {clientPhone}
                            </div>
                          </td>

                          {/* 4. Rescheduled By */}
                          <td className="py-4 border-y border-slate-200/60 bg-white">
                            {log.rescheduledBy.includes("Technician") ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-2xs font-extrabold text-blue-700 border border-blue-150 uppercase tracking-wider">
                                🛠️ {log.rescheduledBy}
                              </span>
                            ) : log.rescheduledBy === "Client" ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-2xs font-extrabold text-teal-700 border border-teal-150 uppercase tracking-wider">
                                👤 Client
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-2xs font-extrabold text-amber-700 border border-amber-150 uppercase tracking-wider">
                                👑 Administrator
                              </span>
                            )}
                          </td>

                          {/* 5. Previous Slot */}
                          <td className="py-4 border-y border-slate-200/60 bg-white text-xs text-slate-500 font-semibold">
                            {log.previousDate ? (
                              <div className="space-y-0.5">
                                <div className="font-bold text-slate-600 line-through">
                                  {log.previousDate}
                                </div>
                                <div className="text-[9px] uppercase tracking-wider text-slate-400 line-through bg-slate-150/40 px-1.5 py-0.5 rounded inline-block">
                                  {log.previousTime || "Anytime"}
                                </div>
                              </div>
                            ) : (
                              <span className="italic text-slate-400">Not Scheduled</span>
                            )}
                          </td>

                          {/* 6. New Slot */}
                          <td className="py-4 border-y border-slate-200/60 bg-white text-xs font-semibold text-slate-800">
                            <div className="space-y-0.5">
                              <div className="font-bold text-[#002a22]">{log.newDate}</div>
                              <div className="text-[9px] uppercase tracking-wider text-[#d91b5c] font-black bg-rose-50 px-1.5 py-0.5 rounded inline-block">
                                {log.newTime || "Anytime"}
                              </div>
                            </div>
                          </td>

                          {/* 7. Change Timestamp */}
                          <td className="py-4 border-y border-r border-slate-200/60 rounded-r-2xl bg-white text-right pr-5 text-[10px] text-slate-455 font-bold">
                            {new Date(log.createdAt).toLocaleString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                        </tr>
                      );
                    })}

                    {rescheduleLogsList.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400 text-xs italic">
                          No reschedule actions have been performed yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {activeTab === "admins" && (
            <>
              <div className="grid gap-6 md:grid-cols-12">
                {/* Left Column: Admin List */}
                <div className="md:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#002a22] flex items-center gap-2">
                        🛡️ System Administrators
                      </h3>
                      <p className="text-2xs text-slate-500 font-semibold mt-0.5">
                        Manage administrative security roles and system permissions.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setIsEditingAdmin(false);
                        setAdminName("");
                        setAdminPhone("");
                        setAdminEmail("");
                        setAdminPassword("");
                        setSelectedAdminEmail("");
                      }}
                      className="flex items-center gap-1 rounded-xl bg-[#cb9f5a]/10 border border-[#cb9f5a]/30 px-2.5 py-1.5 text-2xs font-extrabold text-[#cb9f5a] hover:bg-[#cb9f5a]/20 transition-all cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> New Admin
                    </button>
                  </div>

                  <div className="space-y-3.5 max-h-[500px] overflow-y-auto pr-1">
                    {admins.map((adm) => {
                      const isSelected = selectedAdminEmail === adm.email && isEditingAdmin;
                      return (
                        <div
                          key={adm.id}
                          onClick={() => {
                            setIsEditingAdmin(true);
                            setSelectedAdminEmail(adm.email);
                            setAdminName(adm.name);
                            setAdminPhone(adm.phone);
                            setAdminEmail(adm.email);
                            setAdminPassword("");
                          }}
                          className={`p-4 rounded-xl border transition-all cursor-pointer flex justify-between items-start group ${
                            isSelected
                              ? "bg-[#cb9f5a]/5 border-[#cb9f5a] shadow-sm"
                              : "border-slate-100 hover:border-[#cb9f5a]/30 hover:bg-slate-50/50"
                          }`}
                        >
                          <div className="truncate">
                            <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                              {adm.name}
                              {adm.email === "thedeepcleanerz.info@gmail.com" && (
                                <span className="inline-block text-[8px] font-extrabold bg-[#002a22] text-white px-1.5 py-0.5 rounded">
                                  primary
                                </span>
                              )}
                            </h4>
                            <p className="text-[10px] text-slate-500 font-medium truncate mt-0.5">
                              {adm.email}
                            </p>
                            <p className="text-[9px] text-[#cb9f5a] font-bold mt-1">
                              📞 +91 {adm.phone}
                            </p>
                          </div>
                          {adm.email !== "thedeepcleanerz.info@gmail.com" && (
                            <button
                              onClick={async (e) => {
                                e.stopPropagation();
                                if (
                                  confirm(
                                    `Are you sure you want to remove admin access for ${adm.name}?`,
                                  )
                                ) {
                                  try {
                                    await deleteAdmin(adm.email);
                                    toast.success("Administrator removed.");
                                    refreshData();
                                    if (selectedAdminEmail === adm.email) {
                                      setIsEditingAdmin(false);
                                    }
                                  } catch (err: any) {
                                    toast.error(err.message || "Failed to delete admin.");
                                  }
                                }
                              }}
                              className="p-1 rounded text-slate-350 hover:text-rose-500 hover:bg-rose-50 transition-all opacity-0 group-hover:opacity-100"
                              title="Delete Admin"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right Column: Add/Edit Form */}
                <div className="md:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="font-display text-base font-bold text-[#002a22]">
                    {isEditingAdmin
                      ? "✏️ Edit Administrator Details"
                      : "✨ Register New Administrator"}
                  </h3>
                  <p className="text-2xs text-slate-500 font-semibold mt-0.5">
                    {isEditingAdmin
                      ? "Modify access credentials. Email changes require security verification."
                      : "Create a new admin user. An verification code (OTP) will be sent to the email address."}
                  </p>

                  <div className="mt-5 space-y-4 font-sans text-xs">
                    {/* Name */}
                    <div>
                      <label className="text-2xs font-extrabold uppercase tracking-wider text-slate-450 block mb-1 text-[#cb9f5a]">
                        Full Name
                      </label>
                      <input
                        type="text"
                        value={adminName}
                        onChange={(e) => setAdminName(e.target.value)}
                        placeholder="e.g. Anand Kumar"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                      />
                    </div>

                    {/* Phone */}
                    <div>
                      <label className="text-2xs font-extrabold uppercase tracking-wider text-slate-450 block mb-1 text-[#cb9f5a]">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        value={adminPhone}
                        onChange={(e) =>
                          setAdminPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                        }
                        placeholder="e.g. 9966346347"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                      />
                    </div>

                    {/* Email */}
                    <div>
                      <label className="text-2xs font-extrabold uppercase tracking-wider text-slate-450 block mb-1 text-[#cb9f5a]">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder="e.g. admin.new@gmail.com"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                      />
                    </div>

                    {/* Password */}
                    <div>
                      <label className="text-2xs font-extrabold uppercase tracking-wider text-slate-450 block mb-1 text-[#cb9f5a]">
                        Password {isEditingAdmin && "(Leave blank to keep current)"}
                      </label>
                      <div className="relative">
                        <input
                          type={showAdminPassword ? "text" : "password"}
                          value={adminPassword}
                          onChange={(e) => setAdminPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-xl border border-slate-200 bg-white pl-3.5 pr-10 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAdminPassword(!showAdminPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-650 transition-colors p-1"
                        >
                          {showAdminPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                      <button
                        onClick={async () => {
                          if (!adminName.trim() || !adminPhone.trim() || !adminEmail.trim()) {
                            toast.error("Please fill in name, phone, and email.");
                            return;
                          }
                          if (!isEditingAdmin && !adminPassword) {
                            toast.error("Password is required for new registration.");
                            return;
                          }

                          // Determine if OTP is required
                          const isEmailChanged =
                            isEditingAdmin &&
                            adminEmail.trim().toLowerCase() !== selectedAdminEmail.toLowerCase();
                          const isNewAdmin = !isEditingAdmin;

                          if (isNewAdmin || isEmailChanged) {
                            // Requires OTP
                            try {
                              const target = adminEmail.trim().toLowerCase();
                              toast.loading("Sending verification OTP...", {
                                id: "admin-otp-send",
                              });
                              await sendAdminSettingsOtp(target);
                              toast.success("Verification code sent to " + target, {
                                id: "admin-otp-send",
                              });
                              setOtpTargetEmail(target);
                              setPendingAdminAction(isNewAdmin ? "register" : "update");
                              setAdminOtpCode("");
                              setShowAdminOtpModal(true);
                            } catch (err: any) {
                              toast.error(err.message || "Failed to trigger OTP.", {
                                id: "admin-otp-send",
                              });
                            }
                          } else {
                            // Simple update without email change (OTP not needed)
                            try {
                              toast.loading("Saving changes...", { id: "admin-save" });
                              await updateAdminDetails(selectedAdminEmail, {
                                name: adminName,
                                phone: adminPhone,
                                newEmail: adminEmail,
                                password: adminPassword || undefined,
                              });
                              toast.success("Administrator details updated successfully!", {
                                id: "admin-save",
                              });
                              refreshData();
                            } catch (err: any) {
                              toast.error(err.message || "Failed to update details.", {
                                id: "admin-save",
                              });
                            }
                          }
                        }}
                        className="rounded-xl bg-[#002a22] hover:bg-[#0a3d33] px-6 py-2.5 text-xs font-bold text-white transition-all active:scale-[0.98] cursor-pointer"
                      >
                        {!isEditingAdmin ||
                        adminEmail.trim().toLowerCase() !== selectedAdminEmail.toLowerCase()
                          ? "Verify Email & Save"
                          : "Save Administrator"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Travel Distance & Surcharge Configuration Row */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm mt-6">
                <h3 className="font-display text-base font-bold text-[#002a22] flex items-center gap-2">
                  🚗 Travel Surcharge Configuration (KM-Based)
                </h3>
                <p className="text-2xs text-slate-500 font-semibold mt-0.5">
                  Define the travel radius limitations and pricing calculations for services outside
                  Guntur.
                </p>

                <div className="mt-5 grid gap-4 md:grid-cols-3 font-sans text-xs">
                  {/* Free radius limit */}
                  <div>
                    <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1 text-[#cb9f5a]">
                      Free Travel Distance (KM)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={admFreeRadius}
                      onChange={(e) => setAdmFreeRadius(Number(e.target.value))}
                      placeholder="e.g. 5"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                    />
                  </div>

                  {/* Surcharge rate */}
                  <div>
                    <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1 text-[#cb9f5a]">
                      Travel Surcharge (₹ per KM)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={admTravelRate}
                      onChange={(e) => setAdmTravelRate(Number(e.target.value))}
                      placeholder="e.g. 10"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                    />
                  </div>

                  {/* Action button */}
                  <div className="flex items-end">
                    <button
                      onClick={async () => {
                        try {
                          toast.loading("Saving travel configurations...", {
                            id: "travel-settings",
                          });
                          const res = await fetch(`${ADMIN_API_URL}/api/settings`, {
                            method: "POST",
                            headers: getAuthHeaders({ "Content-Type": "application/json" }),
                            body: JSON.stringify({
                              travel_rate_per_km: admTravelRate,
                              travel_free_radius_km: admFreeRadius,
                            }),
                          });
                          if (!res.ok) throw new Error();
                          toast.success("Travel configurations saved successfully!", {
                            id: "travel-settings",
                          });
                          refreshData();
                        } catch (err) {
                          toast.error("Failed to save travel configurations.", {
                            id: "travel-settings",
                          });
                        }
                      }}
                      className="w-full rounded-xl bg-[#002a22] hover:bg-[#0a3d33] py-2.5 font-bold text-white transition-all active:scale-[0.98] cursor-pointer"
                    >
                      Save Configuration
                    </button>
                  </div>
                </div>
              </div>

              {/* Refer & Earn Configuration Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm mt-6 font-sans">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#002a22] flex items-center gap-2">
                      🎁 Refer & Earn Rewards Configuration
                    </h3>
                    <p className="text-2xs text-slate-500 font-semibold mt-0.5">
                      Set the referral reward amount credited to customers when friends book using their referral code.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={admReferralEnabled}
                      onChange={(e) => setAdmReferralEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#cb9f5a]"></div>
                    <span className="ml-2.5 text-xs font-bold text-slate-700">
                      {admReferralEnabled ? "Program Enabled" : "Program Disabled"}
                    </span>
                  </label>
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-3 text-xs">
                  {/* Referral reward amount input */}
                  <div>
                    <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1 text-[#cb9f5a]">
                      Referral Reward Amount (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={admReferralReward}
                      onChange={(e) => setAdmReferralReward(Number(e.target.value))}
                      placeholder="e.g. 200, 400"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a] font-bold"
                    />
                    <p className="text-[10px] text-slate-400 mt-1 font-semibold">
                      Referrer receives ₹{admReferralReward} wallet credit per successful booking.
                    </p>
                  </div>

                  {/* Preset quick buttons */}
                  <div>
                    <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1 text-slate-400">
                      Quick Set Reward
                    </label>
                    <div className="flex items-center gap-2 flex-wrap">
                      {[200, 400, 500, 1000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setAdmReferralReward(amt)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                            admReferralReward === amt
                              ? "bg-[#cb9f5a] text-navy border-[#cb9f5a] shadow-sm"
                              : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          ₹{amt}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Save button */}
                  <div className="flex items-end">
                    <button
                      onClick={async () => {
                        try {
                          toast.loading("Saving referral settings...", {
                            id: "referral-settings",
                          });
                          const res = await fetch(`${ADMIN_API_URL}/api/settings`, {
                            method: "PUT",
                            headers: getAuthHeaders({ "Content-Type": "application/json" }),
                            body: JSON.stringify({
                              referral_reward_amount: admReferralReward,
                              referral_enabled: admReferralEnabled ? 1 : 0,
                            }),
                          });
                          if (!res.ok) throw new Error();
                          toast.success(`Referral reward updated to ₹${admReferralReward}!`, {
                            id: "referral-settings",
                            icon: "🎁",
                          });
                          refreshData();
                        } catch (err) {
                          toast.error("Failed to save referral settings.", {
                            id: "referral-settings",
                          });
                        }
                      }}
                      className="w-full rounded-xl gradient-gold py-2.5 font-bold text-navy shadow-gold hover:scale-[1.01] transition-transform active:scale-[0.98] cursor-pointer"
                    >
                      Save Referral Settings
                    </button>
                  </div>
                </div>
              </div>

              {/* Top Header Promo Bar Configuration */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm mt-6 font-sans">
                <h3 className="font-display text-base font-bold text-[#002a22] flex items-center gap-2">
                  📢 Top Header Announcement & Promo Configuration
                </h3>
                <p className="text-2xs text-slate-500 font-semibold mt-0.5">
                  Update the live scrolling announcement bar text and dynamic promo coupon code displayed at the top of all pages.
                </p>

                <div className="mt-5 grid gap-4 md:grid-cols-12 text-xs">
                  {/* Promo Banner Text */}
                  <div className="md:col-span-8">
                    <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1 text-[#cb9f5a]">
                      Promo Announcement Text
                    </label>
                    <input
                      type="text"
                      value={admPromoText}
                      onChange={(e) => setAdmPromoText(e.target.value)}
                      placeholder="e.g. Enjoy Flat 20% OFF on your first booking — apply code"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a] font-semibold"
                    />
                  </div>

                  {/* Promo Code Name */}
                  <div className="md:col-span-4">
                    <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1 text-[#cb9f5a]">
                      Coupon Code (Target)
                    </label>
                    <input
                      type="text"
                      value={admPromoCode}
                      onChange={(e) => setAdmPromoCode(e.target.value.toUpperCase().trim())}
                      placeholder="e.g. CLEAN20"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-850 outline-none focus:border-[#cb9f5a] font-mono font-extrabold"
                    />
                  </div>
                </div>

                {/* Save button */}
                <div className="mt-4 flex justify-end">
                  <button
                    onClick={async () => {
                      try {
                        toast.loading("Saving promo banner settings...", {
                          id: "promo-settings",
                        });
                        const res = await fetch(`${ADMIN_API_URL}/api/settings`, {
                          method: "PUT",
                          headers: getAuthHeaders({ "Content-Type": "application/json" }),
                          body: JSON.stringify({
                            header_promo_text: admPromoText,
                            header_promo_code: admPromoCode,
                          }),
                        });
                        if (!res.ok) throw new Error();
                        toast.success("Promo announcement bar updated successfully!", {
                          id: "promo-settings",
                          icon: "📢",
                        });
                        refreshData();
                      } catch (err) {
                        toast.error("Failed to update announcement bar.", {
                          id: "promo-settings",
                        });
                      }
                    }}
                    className="rounded-xl bg-[#002a22] hover:bg-[#002a22]/90 border border-[#cb9f5a]/30 hover:border-[#cb9f5a] px-6 py-2.5 font-bold text-[#cb9f5a] hover:text-white transition-all cursor-pointer shadow-sm active:scale-[0.98]"
                  >
                    Save Promo Banner
                  </button>
                </div>
              </div>

              {/* WhatsApp Booking Alerts (CallMeBot API) Card */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/20 p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-100 pb-4 mb-5">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-2xl bg-emerald-700 text-white flex items-center justify-center font-bold text-lg shadow-sm">
                      💬
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold text-[#002a22] flex items-center gap-2">
                        Instant WhatsApp Booking Alerts (CallMeBot)
                        <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full uppercase tracking-wider">
                          100% Free
                        </span>
                      </h3>
                      <p className="text-2xs text-slate-500 font-semibold mt-0.5">
                        Receive instant automated WhatsApp alerts with full customer &amp; order details whenever a booking is created.
                      </p>
                    </div>
                  </div>

                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={admWhatsappEnabled}
                      onChange={(e) => setAdmWhatsappEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                    <span className="ml-2.5 text-xs font-bold text-[#002a22]">
                      {admWhatsappEnabled ? "Alerts Active" : "Disabled"}
                    </span>
                  </label>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1 text-[#cb9f5a]">
                      Admin WhatsApp Number <span className="text-red-500">*</span>
                    </label>
                    <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs">
                      <span className="font-bold text-slate-400 mr-2">+91</span>
                      <input
                        type="text"
                        value={admWhatsappPhone}
                        onChange={(e) => setAdmWhatsappPhone(e.target.value.replace(/\D/g, ""))}
                        placeholder="e.g. 9154351636"
                        className="w-full bg-transparent font-bold text-slate-800 outline-none"
                      />
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1 font-medium">
                      WhatsApp message will be sent to this number when a customer books a service.
                    </p>
                  </div>

                  <div>
                    <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1 text-[#cb9f5a]">
                      CallMeBot API Key <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={admWhatsappApiKey}
                      onChange={(e) => setAdmWhatsappApiKey(e.target.value.trim())}
                      placeholder="e.g. 123456"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-mono font-bold text-slate-800 outline-none focus:border-emerald-600"
                    />
                    <p className="text-[10px] text-slate-400 mt-1 font-medium">
                      Your free 6-digit CallMeBot API key received via WhatsApp.
                    </p>
                  </div>
                </div>

                {/* Step-by-step Setup Guide */}
                <div className="mt-5 p-4 rounded-xl bg-white border border-emerald-200/80 shadow-2xs">
                  <span className="text-2xs font-extrabold uppercase tracking-wider text-emerald-800 block mb-2">
                    ⚡ How to get your Free CallMeBot API Key in 30 Seconds:
                  </span>
                  <ol className="text-xs text-slate-700 space-y-2 list-decimal list-inside font-medium">
                    <li>
                      Open WhatsApp with one of the active bot numbers:
                      <div className="mt-1.5 flex flex-wrap gap-2 pl-4">
                        <a
                          href="https://wa.me/34623786449?text=I%20allow%20callmebot%20to%20send%20me%20messages"
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-2xs px-3 py-1.5 rounded-lg shadow-xs transition-colors"
                        >
                          📲 Click: Bot #1 (+34 623 78 64 49)
                        </a>
                        <a
                          href="https://wa.me/34698288973?text=I%20allow%20callmebot%20to%20send%20me%20messages"
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-2xs px-3 py-1.5 rounded-lg border border-slate-300 transition-colors"
                        >
                          📲 Click: Bot #2 (+34 698 28 89 73)
                        </a>
                      </div>
                    </li>
                    <li>
                      Send this exact message in chat: <code className="bg-emerald-50 px-1.5 py-0.5 rounded text-emerald-900 font-bold font-mono">I allow callmebot to send me messages</code>
                    </li>
                    <li>
                      The bot will reply in 2 seconds with your <strong>API Key</strong> (e.g. <code className="bg-slate-100 px-1 py-0.5 rounded font-mono">123456</code>). Paste it in the box above and click Save!
                    </li>
                  </ol>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-emerald-100">
                  <button
                    type="button"
                    disabled={isSendingTestWhatsapp || !admWhatsappPhone || !admWhatsappApiKey}
                    onClick={async () => {
                      if (!admWhatsappPhone || !admWhatsappApiKey) {
                        toast.error("Please enter Admin Phone and CallMeBot API Key first.");
                        return;
                      }
                      setIsSendingTestWhatsapp(true);
                      const tId = toast.loading("Sending test WhatsApp message to your phone...", { id: "wa-test" });
                      try {
                        const res = await fetch(`${ADMIN_API_URL}/api/whatsapp/test`, {
                          method: "POST",
                          headers: getAuthHeaders({ "Content-Type": "application/json" }),
                          body: JSON.stringify({
                            phone: admWhatsappPhone,
                            apiKey: admWhatsappApiKey,
                          }),
                        });
                        const data = await res.json();
                        if (!res.ok) throw new Error(data.error || "Failed to send test message.");
                        toast.success("✅ Test WhatsApp message delivered to your phone! Check WhatsApp.", { id: "wa-test" });
                      } catch (err: any) {
                        toast.error(`WhatsApp Test Failed: ${err.message}`, { id: "wa-test" });
                      } finally {
                        setIsSendingTestWhatsapp(false);
                      }
                    }}
                    className="rounded-xl border border-emerald-600 bg-white hover:bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 transition-all cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {isSendingTestWhatsapp ? "Sending Test..." : "🧪 Send Test WhatsApp Alert"}
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      toast.loading("Saving WhatsApp notification settings...", {
                        id: "whatsapp-settings",
                      });
                      try {
                        const res = await fetch(`${ADMIN_API_URL}/api/settings`, {
                          method: "PUT",
                          headers: getAuthHeaders({ "Content-Type": "application/json" }),
                          body: JSON.stringify({
                            whatsapp_enabled: admWhatsappEnabled ? "1" : "0",
                            whatsapp_admin_phone: admWhatsappPhone,
                            whatsapp_api_key: admWhatsappApiKey,
                          }),
                        });
                        if (!res.ok) throw new Error();
                        toast.success("WhatsApp alert settings saved successfully!", {
                          id: "whatsapp-settings",
                          icon: "💬",
                        });
                        refreshData();
                      } catch (err) {
                        toast.error("Failed to save WhatsApp settings.", {
                          id: "whatsapp-settings",
                        });
                      }
                    }}
                    className="rounded-xl bg-[#002a22] hover:bg-[#002a22]/90 border border-[#cb9f5a]/30 hover:border-[#cb9f5a] px-6 py-2.5 font-bold text-[#cb9f5a] hover:text-white transition-all cursor-pointer shadow-sm active:scale-[0.98]"
                  >
                    Save WhatsApp Settings
                  </button>
                </div>
              </div>
            </>
          )}

          {activeTab === "transformations" && (
            <>
              <div className="grid gap-6 md:grid-cols-12">
                {/* Left Column: Transformations List */}
                <div className="md:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#002a22] flex items-center gap-2">
                        ✨ Transformations list
                      </h3>
                      <p className="text-2xs text-slate-550 font-semibold mt-0.5">
                        Manage before/after cleaning work transformations.
                      </p>
                    </div>
                    <button
                      onClick={clearTransForm}
                      className="flex items-center gap-1 rounded-xl bg-[#cb9f5a]/10 border border-[#cb9f5a]/30 px-2.5 py-1.5 text-2xs font-extrabold text-[#cb9f5a] hover:bg-[#cb9f5a]/20 transition-all cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> New
                    </button>
                  </div>

                  <div className="space-y-3.5 max-h-[600px] overflow-y-auto pr-1">
                    {transformations.length === 0 ? (
                      <p className="text-2xs text-slate-400 text-center py-8">No transformations added yet.</p>
                    ) : (
                      transformations.map((t) => {
                        const isSelected = selectedTransId === t.id && isEditingTrans;
                        return (
                          <div
                            key={t.id}
                            onClick={() => handleEditTransformation(t)}
                            className={`p-3 rounded-xl border transition-all cursor-pointer flex gap-3 items-center justify-between group ${
                              isSelected
                                ? "bg-[#cb9f5a]/5 border-[#cb9f5a] shadow-sm"
                                : "border-slate-100 hover:border-[#cb9f5a]/30 hover:bg-slate-50/50"
                            }`}
                          >
                            <div className="flex items-center gap-3 overflow-hidden">
                              <div className="flex -space-x-2 shrink-0">
                                {t.beforeImage ? (
                                  <img
                                    src={t.beforeImage}
                                    alt="Before"
                                    className="h-10 w-10 object-cover rounded border border-white shadow-xs"
                                  />
                                ) : (
                                  <div className="h-10 w-10 bg-slate-100 rounded border border-white flex items-center justify-center text-[8px] text-slate-400">
                                    No Pre
                                  </div>
                                )}
                                <img
                                  src={t.afterImage}
                                  alt="After"
                                  className="h-10 w-10 object-cover rounded border border-white shadow-xs"
                                />
                              </div>
                              <div className="truncate">
                                <h4 className="text-xs font-bold text-slate-850 truncate">{t.title}</h4>
                                <p className="text-[10px] text-slate-550 font-semibold truncate">{t.location}</p>
                              </div>
                            </div>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteTransformation(t.id);
                              }}
                              className="p-1 rounded text-slate-350 hover:text-rose-500 hover:bg-rose-50 transition-all opacity-0 group-hover:opacity-100"
                              title="Delete Transformation"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Right Column: Form */}
                <div className="md:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="font-display text-base font-bold text-[#002a22]">
                    {isEditingTrans ? "✏️ Edit Transformation" : "✨ Add New Transformation"}
                  </h3>
                  <p className="text-2xs text-slate-550 font-semibold mt-0.5">
                    Provide the title, location details, and link before & after transformation images.
                  </p>

                  <form onSubmit={handleSaveTransformation} className="mt-5 space-y-4 font-sans text-xs">
                    {/* Title */}
                    <div>
                      <label className="text-2xs font-extrabold uppercase tracking-wider text-slate-450 block mb-1 text-[#cb9f5a]">
                        Job Name / Title
                      </label>
                      <input
                        type="text"
                        value={transTitle}
                        onChange={(e) => setTransTitle(e.target.value)}
                        placeholder="e.g. Villa Deep Cleaning"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                      />
                    </div>

                    {/* Location */}
                    <div>
                      <label className="text-2xs font-extrabold uppercase tracking-wider text-slate-450 block mb-1 text-[#cb9f5a]">
                        Location
                      </label>
                      <input
                        type="text"
                        value={transLocation}
                        onChange={(e) => setTransLocation(e.target.value)}
                        placeholder="e.g. Bandra, Mumbai"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                      />
                    </div>

                    {/* Before Image Input */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1 text-[#cb9f5a]">
                          Before Image (Optional)
                        </label>
                        <div className="flex items-center gap-1.5 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                          <button
                            type="button"
                            onClick={() => setTransBeforeImageInputMode("file")}
                            className={`px-2 py-0.5 text-[9px] font-bold rounded ${
                              transBeforeImageInputMode === "file"
                                ? "bg-white text-slate-800 shadow-2xs border border-slate-250/50"
                                : "text-slate-500 hover:text-slate-700"
                            }`}
                          >
                            Upload File
                          </button>
                          <button
                            type="button"
                            onClick={() => setTransBeforeImageInputMode("url")}
                            className={`px-2 py-0.5 text-[9px] font-bold rounded ${
                              transBeforeImageInputMode === "url"
                                ? "bg-white text-slate-800 shadow-2xs border border-slate-250/50"
                                : "text-slate-500 hover:text-slate-700"
                            }`}
                          >
                            Paste URL
                          </button>
                        </div>
                      </div>

                      {transBeforeImageInputMode === "url" ? (
                        <input
                          type="text"
                          value={transBeforeImage}
                          onChange={(e) => setTransBeforeImage(e.target.value)}
                          placeholder="e.g. https://images.unsplash.com/..."
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                        />
                      ) : (
                        <div className="flex items-center gap-4">
                          <label className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50 hover:bg-slate-50 hover:border-[#cb9f5a]/50 transition-colors p-4 cursor-pointer relative group">
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleUploadBeforeImageFile}
                              disabled={isUploadingBeforeImage}
                              className="hidden"
                            />
                            {isUploadingBeforeImage ? (
                              <div className="flex flex-col items-center gap-1 py-1">
                                <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#cb9f5a] border-t-transparent" />
                                <span className="text-[10px] text-slate-405 font-semibold">
                                  Uploading before image...
                                </span>
                              </div>
                            ) : transBeforeImage ? (
                              <div className="flex flex-col items-center gap-1.5 py-1">
                                <div className="flex items-center gap-2 text-green-600 font-bold text-xs">
                                  <Check className="h-4.5 w-4.5" />
                                  <span className="text-slate-650 font-extrabold">Change Uploaded Before Image</span>
                                </div>
                                <span className="text-[9px] text-slate-400 truncate max-w-[200px]">
                                  {transBeforeImage}
                                </span>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center gap-1">
                                <Plus className="h-5 w-5 text-slate-400 group-hover:text-[#cb9f5a] transition-colors" />
                                <span className="text-[11px] text-slate-500 font-bold">
                                  Choose before image file
                                </span>
                              </div>
                            )}
                          </label>
                        </div>
                      )}
                    </div>

                    {/* After Image Input */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1 text-[#cb9f5a]">
                          After Image (Required)
                        </label>
                        <div className="flex items-center gap-1.5 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                          <button
                            type="button"
                            onClick={() => setTransAfterImageInputMode("file")}
                            className={`px-2 py-0.5 text-[9px] font-bold rounded ${
                              transAfterImageInputMode === "file"
                                ? "bg-white text-slate-800 shadow-2xs border border-slate-250/50"
                                : "text-slate-500 hover:text-slate-700"
                            }`}
                          >
                            Upload File
                          </button>
                          <button
                            type="button"
                            onClick={() => setTransAfterImageInputMode("url")}
                            className={`px-2 py-0.5 text-[9px] font-bold rounded ${
                              transAfterImageInputMode === "url"
                                ? "bg-white text-slate-800 shadow-2xs border border-slate-250/50"
                                : "text-slate-500 hover:text-slate-700"
                            }`}
                          >
                            Paste URL
                          </button>
                        </div>
                      </div>

                      {transAfterImageInputMode === "url" ? (
                        <input
                          type="text"
                          value={transAfterImage}
                          onChange={(e) => setTransAfterImage(e.target.value)}
                          placeholder="e.g. https://images.unsplash.com/..."
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                        />
                      ) : (
                        <div className="flex items-center gap-4">
                          <label className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50 hover:bg-slate-50 hover:border-[#cb9f5a]/50 transition-colors p-4 cursor-pointer relative group">
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleUploadAfterImageFile}
                              disabled={isUploadingAfterImage}
                              className="hidden"
                            />
                            {isUploadingAfterImage ? (
                              <div className="flex flex-col items-center gap-1 py-1">
                                <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#cb9f5a] border-t-transparent" />
                                <span className="text-[10px] text-slate-405 font-semibold">
                                  Uploading after image...
                                </span>
                              </div>
                            ) : transAfterImage ? (
                              <div className="flex flex-col items-center gap-1.5 py-1">
                                <div className="flex items-center gap-2 text-green-600 font-bold text-xs">
                                  <Check className="h-4.5 w-4.5" />
                                  <span className="text-slate-650 font-extrabold">Change Uploaded After Image</span>
                                </div>
                                <span className="text-[9px] text-slate-400 truncate max-w-[200px]">
                                  {transAfterImage}
                                </span>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center gap-1">
                                <Plus className="h-5 w-5 text-slate-400 group-hover:text-[#cb9f5a] transition-colors" />
                                <span className="text-[11px] text-slate-500 font-bold">
                                  Choose after image file
                                </span>
                              </div>
                            )}
                          </label>
                        </div>
                      )}
                    </div>

                    {/* Buttons */}
                    <div className="flex items-center justify-end gap-3 pt-2">
                      {isEditingTrans && (
                        <button
                          type="button"
                          onClick={clearTransForm}
                          className="rounded-xl border border-slate-200 hover:bg-slate-50 px-5 py-2.5 text-xs font-bold text-slate-700 transition-all cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                      <button
                        type="submit"
                        className="rounded-xl bg-[#002a22] hover:bg-[#0a3d33] px-6 py-2.5 text-xs font-bold text-white transition-all active:scale-[0.98] cursor-pointer"
                      >
                        {isEditingTrans ? "Update Transformation" : "Save Transformation"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </>
          )}

          {/* TAB: BLOCKED DATES / HOLIDAYS */}
          {activeTab === "blocked-dates" && (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-800 flex items-center gap-2.5">
                    <span className="p-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
                      <CalendarOff className="h-5 w-5" />
                    </span>
                    Date Block &amp; Holiday Manager
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Block specific calendar dates (festivals, maintenance, public holidays, staff off). Customers will not be able to book orders on these blocked days.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 shadow-2xs">
                    <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse"></span>
                    {blockedDatesList.length} {blockedDatesList.length === 1 ? "Date Blocked" : "Dates Blocked"}
                  </span>
                </div>
              </div>

              {/* Quick Add Block Date Form */}
              <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs">
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <span>➕ Block a New Date</span>
                </h3>

                <form onSubmit={handleBlockDate} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                    {/* Date Picker */}
                    <div className="md:col-span-4">
                      <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1.5 text-slate-600">
                        Select Date to Block <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="date"
                        min={todayLocalStr()}
                        value={blockDateInput}
                        onChange={(e) => setBlockDateInput(e.target.value)}
                        required
                        className="w-full rounded-xl border border-slate-200 bg-[#F9FBFA] hover:bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 outline-none focus:border-[#002a22] transition-colors cursor-pointer"
                      />
                    </div>

                    {/* Reason Input */}
                    <div className="md:col-span-5">
                      <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1.5 text-slate-600">
                        Reason / Occasion (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Ganesh Chaturthi / Festival Holiday"
                        value={blockReasonInput}
                        onChange={(e) => setBlockReasonInput(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F9FBFA] hover:bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#002a22] transition-colors"
                      />
                    </div>

                    {/* Submit Button */}
                    <div className="md:col-span-3">
                      <button
                        type="submit"
                        disabled={isSavingBlockDate}
                        className="w-full rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white px-4 py-2.5 text-xs font-bold transition-all shadow-xs hover:shadow flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                      >
                        <CalendarOff className="h-4 w-4" />
                        <span>{isSavingBlockDate ? "Blocking..." : "Block Date"}</span>
                      </button>
                    </div>
                  </div>

                  {/* Preset quick chips */}
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                      Quick Reason Presets:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        "🪔 Festive Holiday",
                        "🛠️ Maintenance & Servicing",
                        "👥 Staff Holiday / Day Off",
                        "🔒 Full Capacity / Overbooked",
                        "🌧️ Heavy Rain / Weather Alert",
                        "🏢 Office Closed",
                      ].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setBlockReasonInput(preset)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer border ${
                            blockReasonInput === preset
                              ? "bg-rose-50 text-rose-700 border-rose-200 shadow-2xs"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                </form>
              </div>

              {/* Blocked Dates List */}
              <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs">
                <div className="flex items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-100">
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <span>🗓️ Currently Blocked Dates</span>
                  </h3>
                  <span className="text-xs text-slate-400 font-medium">
                    {blockedDatesList.length} active blackout {blockedDatesList.length === 1 ? "day" : "days"}
                  </span>
                </div>

                {blockedDatesList.length === 0 ? (
                  <div className="py-12 text-center text-slate-400">
                    <div className="h-12 w-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                      <Check className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-bold text-slate-700">No dates are currently blocked!</p>
                    <p className="text-xs text-slate-400 mt-1">
                      All upcoming days are open for customer online bookings.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {blockedDatesList.map((item) => {
                      const dateObj = new Date(item.date + "T00:00:00");
                      const formattedDate = dateObj.toLocaleDateString("en-IN", {
                        weekday: "short",
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      });
                      const dayNum = dateObj.getDate();
                      const monthStr = dateObj.toLocaleDateString("en-IN", { month: "short" });
                      const weekdayStr = dateObj.toLocaleDateString("en-IN", { weekday: "long" });

                      return (
                        <div
                          key={item.id}
                          className="group relative bg-[#FFF9F9] border border-rose-200/80 hover:border-rose-300 rounded-2xl p-4 transition-all duration-200 shadow-2xs hover:shadow-sm flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            {/* Calendar Day Badge */}
                            <div className="h-12 w-12 rounded-xl bg-white border border-rose-200 text-rose-600 flex flex-col items-center justify-center shrink-0 shadow-2xs">
                              <span className="text-[9px] font-extrabold uppercase leading-none text-rose-400">
                                {monthStr}
                              </span>
                              <span className="text-base font-black leading-tight text-rose-700">
                                {dayNum}
                              </span>
                            </div>

                            {/* Details */}
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-900 truncate">
                                  {formattedDate}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-500 font-medium truncate mt-0.5">
                                {weekdayStr}
                              </div>
                              {item.reason && (
                                <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100/70 text-rose-800 border border-rose-200/60 truncate max-w-[180px]">
                                  {item.reason}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Unblock Action */}
                          <button
                            type="button"
                            onClick={() => handleUnblockDate(item.id, item.date)}
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-all cursor-pointer shrink-0"
                            title={`Unblock ${item.date}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
      {/* Reschedule Modal */}
      {rescheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white border border-[#cb9f5a]/35 rounded-3xl p-6 w-full max-w-sm shadow-2xl relative font-sans text-slate-800">
            <h3 className="text-lg font-display font-bold flex items-center gap-2 text-[#002a22]">
              🗓️ Reschedule Clean Appointment
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Select a new date and time slot for booking #
              {rescheduleBookingId.substring(0, 8).toUpperCase()}.
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1 text-[#cb9f5a]">
                  Select Date
                </label>
                <input
                  type="date"
                  min={todayLocalStr()}
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                />
                {blockedDatesList.some((b) => b.date === newDate) && (
                  <p className="mt-1.5 text-[10px] font-bold text-rose-600 flex items-center gap-1">
                    <span>⚠️ Warning: This date is currently blocked ({blockedDatesList.find((b) => b.date === newDate)?.reason || "Blocked"}).</span>
                  </p>
                )}
              </div>

              <div>
                <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1.5 text-[#cb9f5a]">
                  Select Time Slot
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {STANDARD_TIME_SLOTS.map((s) => {
                    const isPast = isSlotInPast(s, newDate, 0);
                    const isSelected = (newTime === s || normalizeTimeSlot(newTime) === normalizeTimeSlot(s)) && !isPast;
                    return (
                      <button
                        key={s}
                        type="button"
                        disabled={isPast}
                        onClick={() => {
                          if (!isPast) setNewTime(s);
                        }}
                        className={`py-2 px-1.5 rounded-xl text-xs font-bold border transition-all flex flex-col items-center justify-center gap-0.5 ${
                          isPast
                            ? "bg-slate-100 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed"
                            : isSelected
                              ? "bg-[#002a22] text-white border-[#cb9f5a] ring-2 ring-[#cb9f5a]/40 shadow-xs cursor-pointer"
                              : "bg-white border-slate-200 text-slate-700 hover:border-emerald-500 hover:bg-emerald-50/30 cursor-pointer"
                        }`}
                      >
                        <span className={`text-[11px] ${isPast ? "line-through text-slate-400" : ""}`}>{s}</span>
                        <span className={`text-[8px] font-black uppercase ${isSelected ? "text-[#cb9f5a]" : isPast ? "text-slate-400" : "text-emerald-700"}`}>
                          {isSelected ? "Selected ✓" : isPast ? "Past" : "Standard"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 text-xs">
              <button
                onClick={() => {
                  setRescheduleModalOpen(false);
                  setRescheduleBookingId("");
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-4 py-2.5 font-semibold text-slate-700 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={submitReschedule}
                className="rounded-xl bg-[#002a22] hover:bg-[#0a3d33] px-5 py-2.5 font-bold text-white transition-all active:scale-[0.98] cursor-pointer"
              >
                Save Schedule
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin OTP Verification modal */}
      {showAdminOtpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white border border-[#cb9f5a]/35 rounded-3xl p-6 w-full max-w-sm shadow-2xl relative font-sans text-slate-800">
            <h3 className="text-lg font-display font-bold flex items-center gap-2 text-[#002a22]">
              🛡️ Security Verification
            </h3>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed font-sans font-semibold">
              To verify email ownership, please enter the 6-digit verification code sent to{" "}
              <strong>{otpTargetEmail}</strong>.
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1 text-[#cb9f5a]">
                  Verification Code (OTP)
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={adminOtpCode}
                  onChange={(e) => setAdminOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="e.g. 123456"
                  className="w-full text-center tracking-[0.5em] font-mono rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-[#cb9f5a]"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 text-xs">
              <button
                onClick={() => {
                  setShowAdminOtpModal(false);
                  setAdminOtpCode("");
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-4 py-2.5 font-semibold text-slate-700 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (adminOtpCode.length < 6) {
                    toast.error("Please enter a valid 6-digit OTP.");
                    return;
                  }

                  try {
                    toast.loading("Verifying code...", { id: "admin-otp-verify" });
                    if (pendingAdminAction === "register") {
                      await registerAdmin({
                        name: adminName,
                        phone: adminPhone,
                        email: adminEmail,
                        password: adminPassword,
                        otp: adminOtpCode,
                      });
                      toast.success("New administrator registered successfully!", {
                        id: "admin-otp-verify",
                      });
                    } else {
                      await updateAdminDetails(selectedAdminEmail, {
                        name: adminName,
                        phone: adminPhone,
                        newEmail: adminEmail,
                        password: adminPassword || undefined,
                        otp: adminOtpCode,
                      });
                      toast.success("Administrator email and details updated!", {
                        id: "admin-otp-verify",
                      });
                    }
                    setShowAdminOtpModal(false);
                    setAdminOtpCode("");

                    // Reset fields on success if registering
                    if (pendingAdminAction === "register") {
                      setAdminName("");
                      setAdminPhone("");
                      setAdminEmail("");
                      setAdminPassword("");
                    } else {
                      setSelectedAdminEmail(adminEmail);
                    }
                    refreshData();
                  } catch (err: any) {
                    toast.error(err.message || "Verification failed. Please try again.", {
                      id: "admin-otp-verify",
                    });
                  }
                }}
                className="rounded-xl bg-[#002a22] hover:bg-[#0a3d33] px-5 py-2.5 font-bold text-white transition-all active:scale-[0.98] cursor-pointer"
              >
                Verify & Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual / Offline Booking & Slot Lock Modal */}
      {manualBookingModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-fade-in font-sans">
          <div className="bg-white border border-[#cb9f5a]/40 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden relative text-slate-800 my-auto">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#002a22] via-[#01352b] to-[#001f18] px-6 py-5 text-white flex items-center justify-between border-b border-[#cb9f5a]/30 shrink-0">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-[#cb9f5a] to-[#997335] text-slate-900 flex items-center justify-center font-bold shadow-md shadow-black/20 shrink-0">
                  <Lock className="h-5 w-5 text-slate-950" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#cb9f5a]/20 border border-[#cb9f5a]/40 text-[#cb9f5a] text-[10px] font-black uppercase tracking-wider mb-1">
                    <Sparkles className="h-3 w-3" /> VIP OFFLINE BOOKING & SLOT LOCK
                  </div>
                  <h3 className="font-display text-lg font-bold text-white leading-tight">
                    New Offline Appointment & Slot Lock
                  </h3>
                  <p className="text-xs text-emerald-200/80 font-medium">
                    Register phone/WhatsApp clients and immediately reserve the date & time to prevent double-booking.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setManualBookingModalOpen(false)}
                className="h-9 w-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
                title="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <form onSubmit={handleCreateManualBooking} className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/60">
              {/* 1. Customer & Channel Details Card */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center text-xs font-bold">
                      1
                    </div>
                    <h4 className="text-sm font-bold text-slate-900">Customer & Booking Channel</h4>
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Required Client Info</span>
                </div>

                {/* Booking Channel Selection */}
                <div>
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Booking Channel / Source
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: "Phone Call", label: "📞 Phone Call", desc: "Customer called directly" },
                      { id: "WhatsApp", label: "💬 WhatsApp", desc: "Direct chat inquiry" },
                      { id: "Walk-in", label: "🏢 Office Walk-in", desc: "In-person booking" },
                      { id: "Admin Direct", label: "🔒 Admin Direct", desc: "Direct calendar lock" },
                    ].map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setMbBookingSource(ch.id as any)}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          mbBookingSource === ch.id
                            ? "bg-[#002a22] text-white border-[#cb9f5a] ring-2 ring-[#cb9f5a]/30 shadow-xs"
                            : "bg-slate-50/60 border-slate-200 text-slate-700 hover:bg-slate-100/60"
                        }`}
                      >
                        <div className="text-xs font-bold">{ch.label}</div>
                        <div className={`text-[9px] truncate ${mbBookingSource === ch.id ? "text-emerald-200" : "text-slate-400"}`}>{ch.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Customer Name & Phone */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                      Customer Full Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={mbCustomerName}
                      onChange={(e) => setMbCustomerName(e.target.value)}
                      placeholder="e.g. Ramesh Varma"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a] font-medium"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                      Mobile Phone Number <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex rounded-xl border border-slate-200 bg-white overflow-hidden focus-within:border-[#cb9f5a]">
                      <span className="bg-slate-100 text-slate-600 px-3 py-2.5 text-xs font-bold border-r border-slate-200 flex items-center">
                        +91
                      </span>
                      <input
                        type="tel"
                        required
                        maxLength={10}
                        value={mbCustomerPhone}
                        onChange={(e) => setMbCustomerPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                        placeholder="10-digit mobile number"
                        className="w-full px-3 py-2.5 text-xs text-slate-800 outline-none font-mono font-medium"
                      />
                    </div>
                  </div>
                </div>

                {/* Email & Address */}
                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-1">
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                      Email Address (Optional)
                    </label>
                    <input
                      type="email"
                      value={mbCustomerEmail}
                      onChange={(e) => setMbCustomerEmail(e.target.value)}
                      placeholder="e.g. client@gmail.com"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                      Service Address (Flat/Door, Street, Area) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={mbAddress}
                      onChange={(e) => setMbAddress(e.target.value)}
                      placeholder="e.g. Flat 302, Green Meadows, 4th Lane, Arundelpet"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a] font-medium"
                    />
                  </div>
                </div>

                {/* Landmark, City, Pincode */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                      Landmark (Optional)
                    </label>
                    <input
                      type="text"
                      value={mbLandmark}
                      onChange={(e) => setMbLandmark(e.target.value)}
                      placeholder="e.g. Near Apollo Pharmacy"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a]"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                      City / Region
                    </label>
                    <select
                      value={mbCity}
                      onChange={(e) => setMbCity(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a] font-semibold cursor-pointer"
                    >
                      <option value="Guntur">Guntur (Headquarters)</option>
                      <option value="Vijayawada">Vijayawada</option>
                      <option value="Mangalagiri">Mangalagiri</option>
                      <option value="Tenali">Tenali</option>
                      <option value="Amaravati">Amaravati</option>
                      <option value="Other">Other Region</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                      Pincode
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      value={mbPincode}
                      onChange={(e) => setMbPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="522002"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a] font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Service & Package Selection Card */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center text-xs font-bold">
                      2
                    </div>
                    <h4 className="text-sm font-bold text-slate-900">Service, Package & Pricing</h4>
                  </div>
                  {/* Mode switcher tabs */}
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setMbServiceMode("catalog")}
                      className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                        mbServiceMode === "catalog"
                          ? "bg-white text-slate-900 shadow-2xs font-extrabold"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      📦 Live Catalog
                    </button>
                    <button
                      type="button"
                      onClick={() => setMbServiceMode("custom")}
                      className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                        mbServiceMode === "custom"
                          ? "bg-white text-slate-900 shadow-2xs font-extrabold"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      ✍️ Custom Quote
                    </button>
                  </div>
                </div>

                {mbServiceMode === "catalog" ? (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                        Select Service From Catalog ({services.length} services)
                      </label>
                      <select
                        value={mbSelectedServiceId}
                        onChange={(e) => handleMbServiceChange(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a] font-medium cursor-pointer"
                      >
                        {services.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title} — (From ₹{s.price})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Plan selection if service has plans */}
                    <div>
                      <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                        Package Plan / Tier
                      </label>
                      {(() => {
                        const currentSvc = services.find((s) => s.id === mbSelectedServiceId);
                        if (currentSvc && currentSvc.plans && currentSvc.plans.length > 0) {
                          return (
                            <select
                              value={mbSelectedPlanName}
                              onChange={(e) => handleMbPlanChange(e.target.value)}
                              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a] font-semibold cursor-pointer"
                            >
                              {currentSvc.plans.map((pl) => (
                                <option key={pl.name} value={pl.name}>
                                  {pl.name} — ₹{pl.price} ({pl.duration || "Standard"})
                                </option>
                              ))}
                            </select>
                          );
                        }
                        return (
                          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500 font-medium">
                            Standard single-tier service package
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                      Custom Service Package Title <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={mbCustomTitle}
                      onChange={(e) => setMbCustomTitle(e.target.value)}
                      placeholder="e.g. Full Villa 3-Floor Post-Renovation Deep Clean"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a] font-medium"
                    />
                  </div>
                )}

                {/* Price & Quantity & Subtotal Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 items-end">
                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                      Agreed Rate / Price (₹) <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex rounded-xl border border-slate-200 bg-white overflow-hidden focus-within:border-[#cb9f5a]">
                      <span className="bg-slate-100 text-slate-600 px-3 py-2.5 text-xs font-bold border-r border-slate-200">
                        ₹
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={mbPrice}
                        onChange={(e) => setMbPrice(Number(e.target.value))}
                        className="w-full px-3 py-2.5 text-xs text-slate-800 outline-none font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                      Quantity (Units / Rooms Cleaned)
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setMbQty(Math.max(1, mbQty - 1))}
                        className="h-10 w-10 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center font-bold text-slate-700 transition-all cursor-pointer active:scale-95"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        value={mbQty}
                        onChange={(e) => setMbQty(Math.max(1, Number(e.target.value)))}
                        className="h-10 w-16 text-center font-black text-xs rounded-xl border border-slate-200 bg-white outline-none focus:border-[#cb9f5a]"
                      />
                      <button
                        type="button"
                        onClick={() => setMbQty(mbQty + 1)}
                        className="h-10 w-10 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center font-bold text-slate-700 transition-all cursor-pointer active:scale-95"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex flex-col justify-center">
                    <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">
                      Item Subtotal
                    </span>
                    <span className="text-lg font-black text-[#002a22]">
                      ₹{(Number(mbPrice) || 0) * (Number(mbQty) || 1)}
                    </span>
                  </div>
                </div>
              </div>

              {/* 3. Schedule & Slot Locking Card (Core Lock Feature) */}
              <div className="bg-white border-2 border-[#cb9f5a]/40 rounded-2xl p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-xl bg-[#002a22] text-[#cb9f5a] flex items-center justify-center text-xs font-bold">
                      3
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">Schedule & Real-Time Slot Locking</h4>
                      <p className="text-[10px] text-slate-500">
                        Select appointment date and lock the time slot against double-bookings.
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-black uppercase">
                    <Lock className="h-3 w-3 text-emerald-700" /> SLOT LOCK ENABLED
                  </span>
                </div>

                {/* Date Selection */}
                <div>
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                    Select Appointment Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    min={todayLocalStr()}
                    value={mbDate}
                    onChange={(e) => setMbDate(e.target.value)}
                    className="w-full sm:w-72 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a] font-bold cursor-pointer"
                  />
                  {blockedDatesList.some((b) => b.date === mbDate) && (
                    <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                      <span>
                        <strong>Public Notice:</strong> This date ({mbDate}) is blocked for general website users ({blockedDatesList.find((b) => b.date === mbDate)?.reason || "Holiday"}). Your admin offline booking will lock the slot successfully.
                      </span>
                    </div>
                  )}
                </div>

                {/* Time Slots Grid with Real-time Collision Status */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      Select Time Slot To Lock ({mbLoadingSlots ? "Checking slot availability..." : "Live availability checked"})
                    </label>
                    <div className="flex items-center gap-3 text-[10px] font-bold">
                      <span className="flex items-center gap-1 text-emerald-700">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" /> Free Slot
                      </span>
                      <span className="flex items-center gap-1 text-amber-700">
                        <span className="h-2 w-2 rounded-full bg-amber-500" /> Past
                      </span>
                      <span className="flex items-center gap-1 text-rose-700">
                        <span className="h-2 w-2 rounded-full bg-rose-500" /> Occupied
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                    {ADMIN_TIME_SLOTS.map((slot) => {
                      const normSlot = normalizeTimeSlot(slot);
                      const isOccupied =
                        mbBookedSlotsOnDate.includes(normSlot) ||
                        bookings.some(
                          (b) =>
                            b.schedule?.date === mbDate &&
                            normalizeTimeSlot(b.schedule?.time) === normSlot &&
                            b.jobStatus !== "Cancelled",
                        );
                      const isPast = isSlotInPast(slot, mbDate, 0);
                      const isDisabled = isPast || isOccupied;
                      const isSelected = mbTime === slot && !isDisabled;

                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => {
                            if (!isDisabled) setMbTime(slot);
                          }}
                          className={`p-3 rounded-2xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all select-none ${
                            isSelected
                              ? "bg-[#002a22] text-white border-[#cb9f5a] ring-2 ring-[#cb9f5a] shadow-md cursor-pointer"
                              : isOccupied
                                ? "bg-rose-50/70 border-rose-200/80 text-rose-800 cursor-not-allowed opacity-75"
                                : isPast
                                  ? "bg-amber-50/50 border-amber-200/60 text-amber-700/80 cursor-not-allowed opacity-60"
                                  : "bg-white border-slate-200/80 text-slate-700 hover:border-emerald-500/50 hover:bg-emerald-50/30 cursor-pointer"
                          }`}
                        >
                          <span className={`text-[11px] ${isPast ? "line-through text-slate-400" : ""}`}>{slot}</span>
                          <span
                            className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full ${
                              isSelected
                                ? "bg-[#cb9f5a] text-slate-900"
                                : isOccupied
                                  ? "bg-rose-200 text-rose-900"
                                  : isPast
                                    ? "bg-amber-200 text-amber-900"
                                    : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {isSelected
                              ? "🔒 Selected"
                              : isOccupied
                                ? "Occupied"
                                : isPast
                                  ? "⏳ Past"
                                  : "🟢 Free"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {areAllSlotsPassedToday(mbDate, 0) && (
                    <div className="mt-3 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2">
                      <span>⚠️ All time slots for today have already passed. Please select tomorrow or an upcoming date to reserve a slot.</span>
                    </div>
                  )}
                </div>

                {/* Slot Lock Callout Guarantee */}
                <div className="p-3.5 bg-gradient-to-r from-emerald-50 via-teal-50/40 to-amber-50/30 border border-emerald-200/80 rounded-2xl flex items-start gap-3">
                  <div className="h-6 w-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Lock className="h-3.5 w-3.5" />
                  </div>
                  <div className="text-xs text-slate-700 leading-relaxed">
                    <span className="font-extrabold text-[#002a22]">Instant Double-Booking Protection: </span>
                    Upon saving, this date (<strong>{mbDate}</strong>) at <strong>{mbTime}</strong> is immediately reserved in the database. Website and mobile app visitors attempting to select this slot will see it as <strong>"Booked / Unavailable"</strong>.
                  </div>
                </div>
              </div>

              {/* 4. Payment Settlement & Technician Assignment Card */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-xl bg-purple-50 text-purple-800 flex items-center justify-center text-xs font-bold">
                      4
                    </div>
                    <h4 className="text-sm font-bold text-slate-900">Payment Status & Technician Assignment</h4>
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Settlement & Staff</span>
                </div>

                {/* Payment Status Chips */}
                <div>
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1.5">
                    Payment Status
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: "Paid In Full", label: "Paid In Full (100%)", color: "emerald" },
                      { id: "Deposit Paid (25%)", label: "Deposit Paid (25%)", color: "teal" },
                      { id: "Pending COD", label: "Pending COD / Pay Later", color: "amber" },
                      { id: "Comp / Free", label: "Admin Comp / Free", color: "purple" },
                    ].map((ps) => (
                      <button
                        key={ps.id}
                        type="button"
                        onClick={() => setMbPaymentStatus(ps.id as any)}
                        className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                          mbPaymentStatus === ps.id
                            ? "bg-[#002a22] text-white border-[#cb9f5a] ring-2 ring-[#cb9f5a]/30 font-bold"
                            : "bg-slate-50/60 border-slate-200 text-slate-700 hover:bg-slate-100/60 font-semibold"
                        }`}
                      >
                        <div className="text-xs">{ps.label}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Payment Mode & Reference */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                      Payment Mode
                    </label>
                    <select
                      value={mbPaymentMode}
                      onChange={(e) => setMbPaymentMode(e.target.value as any)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a] font-semibold cursor-pointer"
                    >
                      <option value="UPI / GPay / PhonePe">UPI (GPay / PhonePe / Paytm)</option>
                      <option value="Cash">Cash (Direct Collection)</option>
                      <option value="Bank Transfer">Bank Transfer / NEFT / IMPS</option>
                      <option value="Pending Collection">Pending Collection After Service</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                      Payment Reference / UPI Ref (Optional)
                    </label>
                    <input
                      type="text"
                      value={mbPaymentRef}
                      onChange={(e) => setMbPaymentRef(e.target.value)}
                      placeholder="e.g. UPI Ref #40291039401"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a] font-mono"
                    />
                  </div>
                </div>

                {/* Technician Assignment */}
                <div>
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                    Assign Technician (Optional)
                  </label>
                  <select
                    value={mbTechnicianId}
                    onChange={(e) => setMbTechnicianId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a] font-medium cursor-pointer"
                  >
                    <option value="">-- Assign Technician Later --</option>
                    {technicians.map((t) => {
                      const clash = bookings.some(
                        (other) =>
                          other.technicianId === t.id &&
                          other.schedule?.date === mbDate &&
                          normalizeTimeSlot(other.schedule?.time) === normalizeTimeSlot(mbTime) &&
                          other.jobStatus !== "Completed" &&
                          other.jobStatus !== "Cancelled",
                      );
                      return (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.specialty || "Cleaner"}) {clash ? "[⚠️ Already Booked on this slot]" : "[🟢 Available]"}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Internal Notes */}
                <div>
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                    Special Client Notes / Equipment Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={mbNotes}
                    onChange={(e) => setMbNotes(e.target.value)}
                    placeholder="e.g. Customer requested high-pressure jet wash, key with security on 3rd floor."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#cb9f5a] resize-none"
                  />
                </div>
              </div>

              {/* Modal Sticky Footer Actions */}
              <div className="sticky bottom-0 bg-white/95 backdrop-blur-md border-t border-slate-200 -mx-6 -mb-6 p-4 px-6 flex flex-wrap items-center justify-between gap-4 shadow-lg rounded-b-3xl">
                <div className="flex items-center gap-4">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                      Total Booking Amount
                    </span>
                    <span className="text-xl font-black text-[#002a22]">
                      ₹{(Number(mbPrice) || 0) * (Number(mbQty) || 1)}
                    </span>
                  </div>
                  <div className="h-8 w-px bg-slate-200 hidden sm:block" />
                  <div className="hidden sm:block text-xs font-semibold text-slate-600">
                    <div>Locked Slot: <span className="font-bold text-[#cb9f5a]">{mbDate}</span> at <span className="font-bold text-[#cb9f5a]">{mbTime}</span></div>
                    <div className="text-[10px] text-slate-400">Payment: {mbPaymentStatus} ({mbPaymentMode})</div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setManualBookingModalOpen(false)}
                    className="rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingManualBooking}
                    className="rounded-xl bg-gradient-to-r from-[#002a22] via-[#013b2f] to-[#002a22] hover:from-[#01382c] hover:to-[#001f19] border border-[#cb9f5a]/40 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center gap-2 disabled:opacity-50"
                  >
                    {isSubmittingManualBooking ? (
                      <>
                        <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                        <span>Locking Slot & Saving...</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4 text-[#cb9f5a]" />
                        <span>Confirm Booking & Lock Slot</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// INTERACTIVE BOOKING CALENDAR COMPONENT
// ==========================================
interface BookingCalendarTabProps {
  bookings: any[];
  technicians: AdminTechnician[];
  blockedDates?: BlockedDate[];
  onAssignTechnician: (bookingId: string, technicianId: string | null) => Promise<void>;
  onTriggerReschedule: (bookingId: string, currentDate: string, currentTime: string) => void;
  onOpenManualBooking?: (prefilledDate?: string) => void;
}

export function BookingCalendarTab({
  bookings,
  technicians,
  blockedDates = [],
  onAssignTechnician,
  onTriggerReschedule,
  onOpenManualBooking,
}: BookingCalendarTabProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);

  const month = currentDate.getMonth();
  const year = currentDate.getFullYear();

  // Set today's date on initial mount if not set
  useEffect(() => {
    const today = new Date();
    const formatted = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    setSelectedDateStr(formatted);
  }, []);

  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const monthName = currentDate.toLocaleString("default", { month: "long" });

  // Get calendar details
  const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sunday, 1 is Monday...
  const totalDays = new Date(year, month + 1, 0).getDate();
  const prevMonthTotalDays = new Date(year, month, 0).getDate();

  // Create grid cells
  const cells: Array<{ day: number; isCurrentMonth: boolean; dateStr: string }> = [];

  // Previous month padding cells
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    const prevDay = prevMonthTotalDays - i;
    const prevMonthNum = month === 0 ? 12 : month;
    const prevYear = month === 0 ? year - 1 : year;
    cells.push({
      day: prevDay,
      isCurrentMonth: false,
      dateStr: `${prevYear}-${String(prevMonthNum).padStart(2, "0")}-${String(prevDay).padStart(2, "0")}`,
    });
  }

  // Current month cells
  for (let d = 1; d <= totalDays; d++) {
    cells.push({
      day: d,
      isCurrentMonth: true,
      dateStr: `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
    });
  }

  // Next month padding cells to make it grid clean (multiple of 7)
  const remaining = 42 - cells.length; // standard 6-row layout
  for (let i = 1; i <= remaining; i++) {
    const nextMonthNum = month === 11 ? 1 : month + 2;
    const nextYear = month === 11 ? year + 1 : year;
    cells.push({
      day: i,
      isCurrentMonth: false,
      dateStr: `${nextYear}-${String(nextMonthNum).padStart(2, "0")}-${String(i).padStart(2, "0")}`,
    });
  }

  // Filter bookings for the selected date
  const selectedDayBookings = useMemo(() => {
    if (!selectedDateStr) return [];
    return bookings.filter((b) => b.schedule?.date === selectedDateStr);
  }, [bookings, selectedDateStr]);

  // Check today
  const todayStr = useMemo(() => {
    const t = new Date();
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  }, []);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Booking Calendar</h2>
          <p className="text-xs text-slate-500 mt-1">
            Visual schedule planner. Track appointment densities, blocked holidays, and assign technicians in real-time.
          </p>
        </div>

        {/* Month Navigation & Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenManualBooking && (
            <button
              onClick={() => onOpenManualBooking(selectedDateStr || undefined)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#002a22] to-[#014738] hover:from-[#01382c] hover:to-[#002a22] text-white text-xs font-bold shadow-sm hover:shadow-md transition-all cursor-pointer border border-emerald-600/30 active:scale-95"
            >
              <Plus className="h-3.5 w-3.5 text-[#cb9f5a]" />
              <span>+ Offline / Phone Booking</span>
            </button>
          )}

          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl p-1.5 shadow-2xs">
            <button
              onClick={prevMonth}
              className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors text-slate-600 cursor-pointer active:scale-95"
              title="Previous Month"
            >
              <ChevronLeft className="h-4.5 w-4.5" />
            </button>
            <span className="text-xs font-bold text-slate-800 px-3 min-w-[120px] text-center">
              {monthName} {year}
            </span>
            <button
              onClick={nextMonth}
              className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors text-slate-600 cursor-pointer active:scale-95"
              title="Next Month"
            >
              <ChevronRight className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Calendar Grid (Col Span 2) */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
          {/* Weekday Names */}
          <div className="grid grid-cols-7 gap-2 mb-2 text-center text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div key={day} className="py-1">
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-2">
            {cells.map((cell, idx) => {
              const dayBookings = bookings.filter((b) => b.schedule?.date === cell.dateStr);
              const count = dayBookings.length;
              const isSelected = selectedDateStr === cell.dateStr;
              const isToday = todayStr === cell.dateStr;
              const isBlocked = blockedDates.some((b) => b.date === cell.dateStr);
              const blockedInfo = blockedDates.find((b) => b.date === cell.dateStr);

              // Density styling
              let densityClass = "bg-white text-slate-800 border-slate-200/60 hover:bg-slate-55";
              if (!cell.isCurrentMonth) {
                densityClass =
                  "bg-slate-50/50 text-slate-455 border-slate-100 hover:bg-slate-100/40";
              } else if (isBlocked) {
                densityClass = "bg-rose-50/70 text-rose-900 border-rose-200/90 hover:bg-rose-100/80";
              } else if (count > 0) {
                if (count <= 2) {
                  densityClass =
                    "bg-emerald-50/65 text-emerald-800 border-emerald-100 hover:bg-emerald-100/60";
                } else if (count <= 4) {
                  densityClass =
                    "bg-amber-50/65 text-amber-800 border-amber-100 hover:bg-amber-100/60";
                } else {
                  densityClass = "bg-rose-50/65 text-rose-800 border-rose-100 hover:bg-rose-100/60";
                }
              }

              return (
                <div
                  key={`${cell.dateStr}-${idx}`}
                  onClick={() => setSelectedDateStr(cell.dateStr)}
                  className={`min-h-[95px] p-2.5 rounded-2xl border flex flex-col justify-between transition-all cursor-pointer select-none ${densityClass} ${
                    isSelected
                      ? "ring-2 ring-[#cb9f5a] border-[#cb9f5a] shadow-sm font-semibold"
                      : ""
                  } ${isToday ? "border-gold border-2" : ""}`}
                >
                  {/* Cell Top Header */}
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs ${isToday && cell.isCurrentMonth ? "bg-gold text-navy h-5 w-5 rounded-full flex items-center justify-center font-bold" : ""}`}
                    >
                      {cell.day}
                    </span>
                    <div className="flex items-center gap-1">
                      {isBlocked && (
                        <span
                          className="h-4 px-1 rounded bg-rose-600 text-white text-[8px] font-black uppercase flex items-center justify-center shadow-3xs"
                          title={`Blocked: ${blockedInfo?.reason || "Holiday"}`}
                        >
                          Blocked
                        </span>
                      )}
                      {count > 0 && (
                        <span
                          className={`h-4.5 min-w-[18px] rounded-full px-1 text-[9px] font-black flex items-center justify-center ${
                            count <= 2
                              ? "bg-emerald-200/75 text-emerald-900"
                              : count <= 4
                                ? "bg-amber-200/75 text-amber-900"
                                : "bg-rose-200/75 text-rose-900"
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Micro list of bookings or blocked info for larger screens */}
                  <div className="space-y-1 mt-1.5 overflow-hidden hidden sm:block">
                    {isBlocked && (
                      <div className="text-[8px] font-bold text-rose-700 bg-rose-100/80 px-1 py-0.5 rounded border border-rose-200 truncate">
                        🚫 {blockedInfo?.reason || "Holiday Block"}
                      </div>
                    )}
                    {dayBookings.slice(0, isBlocked ? 1 : 2).map((b) => (
                      <div
                        key={b.id}
                        className="text-[9px] truncate font-semibold bg-white/70 px-1 py-0.5 rounded border border-black/5 text-slate-700 leading-tight"
                      >
                        {b.schedule?.time} - {b.customer?.name}
                      </div>
                    ))}
                    {count > (isBlocked ? 1 : 2) && (
                      <div className="text-[8px] font-bold text-slate-500/80 pl-1 leading-none">
                        +{count - (isBlocked ? 1 : 2)} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Color Legend */}
          <div className="mt-4 flex flex-wrap gap-4 text-[10px] font-bold text-slate-500 border-t border-slate-100 pt-4">
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-white border border-slate-200" />
              <span>Available (0 Bookings)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-rose-100 border border-rose-300 text-rose-700 flex items-center justify-center text-[8px] font-black">🚫</span>
              <span>Blocked Date</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-emerald-50 border border-emerald-100" />
              <span>Low density (1-2)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-amber-50 border border-amber-100" />
              <span>Medium density (3-4)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-rose-50 border border-rose-100" />
              <span>High density (5+)</span>
            </div>
          </div>
        </div>

        {/* Selected Day Bookings Panel (Col Span 1) */}
        <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-800 font-display flex items-center gap-1.5">
              <Calendar className="h-4.5 w-4.5 text-[#cb9f5a]" />
              Schedule Details
            </h3>
            {selectedDateStr && (
              <p className="text-xs text-[#cb9f5a] font-semibold mt-0.5">
                {new Date(selectedDateStr + "T00:00:00").toLocaleDateString("default", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
            )}
          </div>

          {/* Quick Book / Lock Slot button for Selected Date */}
          {onOpenManualBooking && selectedDateStr && (
            <button
              onClick={() => onOpenManualBooking(selectedDateStr)}
              className="w-full py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#002a22] border border-emerald-200 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-2xs group"
            >
              <Plus className="h-4 w-4 text-emerald-700 group-hover:scale-110 transition-transform" />
              <span>+ Book & Lock Slot for {selectedDateStr}</span>
            </button>
          )}

          {/* Blocked Date Alert Banner in Selected Day Panel */}
          {selectedDateStr && blockedDates.some((b) => b.date === selectedDateStr) && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-2.5 text-xs text-rose-900 shadow-2xs">
              <CalendarOff className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <div>
                <div className="font-extrabold text-rose-900">Date Blocked for Online Orders</div>
                <div className="text-[11px] text-rose-700 font-semibold mt-0.5">
                  Reason: {blockedDates.find((b) => b.date === selectedDateStr)?.reason || "Holiday / Maintenance"}
                </div>
              </div>
            </div>
          )}

          <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
            {selectedDayBookings.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs italic bg-slate-50/50 border border-slate-100 rounded-2xl flex flex-col items-center justify-center gap-2">
                <CheckCircle2 className="h-6 w-6 text-slate-300" />
                <span>No bookings scheduled for this date.</span>
              </div>
            ) : (
              selectedDayBookings.map((b) => {
                const customer = b.customer || {};
                const items = b.items || [];

                // Helper to check technician conflict on this slot
                const getTechSlotStatus = (techId: string) => {
                  if (!techId) return "";
                  const clash = bookings.find(
                    (other) =>
                      other.id !== b.id &&
                      other.technicianId === techId &&
                      other.schedule?.date === selectedDateStr &&
                      other.schedule?.time === b.schedule?.time &&
                      other.jobStatus !== "Completed" &&
                      other.jobStatus !== "Cancelled",
                  );
                  return clash ? "⚠️ Occupied" : "🟢 Free";
                };

                return (
                  <div
                    key={b.id}
                    className="border border-slate-100 bg-slate-50/40 rounded-2xl p-4 space-y-3 font-sans hover:border-[#cb9f5a]/30 transition-all hover:bg-white"
                  >
                    {/* Time Slot & Status */}
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        <Clock className="h-3.5 w-3.5 text-[#cb9f5a]" />
                        <span>{b.schedule?.time || "Anytime"}</span>
                      </div>

                      <span
                        className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${
                          b.jobStatus === "Completed"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : b.jobStatus === "Ongoing"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : b.jobStatus === "Issues"
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        {b.jobStatus || "Pending"}
                      </span>
                    </div>

                    {/* Customer Info */}
                    <div className="text-xs space-y-1">
                      <div className="flex justify-between font-bold">
                        <span className="text-slate-800">{customer.name || "Customer Name"}</span>
                        <span className="text-slate-500">{customer.phone}</span>
                      </div>
                      <p
                        className="text-slate-550 leading-relaxed truncate"
                        title={customer.address}
                      >
                        📍 {customer.address}
                      </p>
                    </div>

                    {/* Items checklist */}
                    <div className="flex flex-wrap gap-1 border-t border-b border-slate-100/60 py-2">
                      {items.map((item: any, idx: number) => (
                        <span
                          key={idx}
                          className="bg-white border border-slate-200/50 px-2 py-0.5 rounded-lg text-[9px] font-semibold text-slate-600"
                        >
                          {item.title}{" "}
                          <span className="text-[#cb9f5a] font-extrabold">x{item.qty}</span>
                        </span>
                      ))}
                    </div>

                    {/* Technician Assignment */}
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 block">
                        Assigned Technician
                      </label>
                      <select
                        value={b.technicianId || ""}
                        onChange={(e) => onAssignTechnician(b.id, e.target.value || null)}
                        className="w-full text-xs font-semibold rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700 outline-none focus:border-[#cb9f5a]"
                      >
                        <option value="">-- Unassigned --</option>
                        {technicians.map((t) => {
                          const status = getTechSlotStatus(t.id);
                          return (
                            <option key={t.id} value={t.id}>
                              {t.name} ({t.specialty || "Cleaner"}) {status ? `[${status}]` : ""}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    {/* Actions */}
                    <div className="flex justify-between gap-2 text-xs pt-1.5">
                      <div className="text-[10px] font-bold text-slate-550">
                        Total: <span className="text-slate-800 font-extrabold">₹{b.total}</span>
                      </div>
                      <button
                        onClick={() =>
                          onTriggerReschedule(b.id, b.schedule?.date, b.schedule?.time)
                        }
                        className="text-[10px] text-[#cb9f5a] hover:bg-[#cb9f5a]/5 font-bold px-2.5 py-1 rounded-lg border border-[#cb9f5a]/20 transition-all cursor-pointer"
                      >
                        🗓️ Reschedule
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
