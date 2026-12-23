import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Sparkles,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Clock,
  Wrench,
  Shield,
  LogOut,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  User,
  ShoppingBag,
  ExternalLink,
  Zap,
  Radio,
  Lock,
  Eye,
  EyeOff,
  MessageSquare,
  Navigation,
} from "lucide-react";
import { todayLocalStr,
  fetchTechnicianBookings,
  fetchAvailableTechnicianJobs,
  claimTechnicianJob,
  updateBookingJobStatus,
  rescheduleBooking,
  updateTechnician,
  type AdminTechnician,
  ADMIN_API_URL,
  getAuthToken,
  getAuthHeaders,
} from "@/api/admin-api";

export const Route = createFileRoute("/technician")({
  head: () => ({
    meta: [
      { title: "Technician Portal | TheDeep CleanerZ" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: TechnicianPortal,
});

function TechnicianPortal() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<AdminTechnician | null>(null);
  const [bookings, setBookings] = useState<any[]>([]);
  const [availableJobs, setAvailableJobs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isClaimingJobId, setIsClaimingJobId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<"available" | "assigned" | "completed" | "profile">("available");

  // Profile edit states
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editSpecialty, setEditSpecialty] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);


  // Status Note Modal states
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [pendingStatusBookingId, setPendingStatusBookingId] = useState("");
  const [pendingStatusValue, setPendingStatusValue] = useState("");
  const [statusNoteText, setStatusNoteText] = useState("");

  // Reschedule Modal states
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [rescheduleBookingId, setRescheduleBookingId] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("");

  // Authentication & Inline Login states
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Expired staff token: return to the login screen with a clear message
  useEffect(() => {
    const onExpired = () => {
      ["technician_authenticated", "technician_profile", "technician_token"].forEach((k) => {
        sessionStorage.removeItem(k);
        localStorage.removeItem(k);
      });
      setIsAuthenticated(false);
      setProfile(null);
      toast.error("Your staff session has expired. Please log in again.", { id: "tech-session-expired" });
    };
    window.addEventListener("portal-session-expired", onExpired);
    return () => window.removeEventListener("portal-session-expired", onExpired);
  }, []);

  useEffect(() => {
    const isAuthed =
      !!getAuthToken() &&
      (sessionStorage.getItem("technician_authenticated") === "true" ||
        localStorage.getItem("technician_authenticated") === "true");
    const rawProfile =
      sessionStorage.getItem("technician_profile") ||
      localStorage.getItem("technician_profile");

    if (isAuthed && rawProfile) {
      try {
        const parsed = JSON.parse(rawProfile);
        setProfile(parsed);
        setEditName(parsed.name || "");
        setEditPhone(parsed.phone || "");
        setEditSpecialty(parsed.specialty || "");
        setIsAuthenticated(true);
        loadBookings(parsed.id);
      } catch (e) {
        setIsAuthenticated(false);
      }
    } else {
      setIsAuthenticated(false);
    }
    setIsLoading(false);
  }, []);

  // Real-time geolocation tracking for In Transit jobs
  useEffect(() => {
    if (!profile?.id) return;
    
    // Check if any booking is actively "Started" (En Route)
    const hasInTransitJob = bookings.some(b => b.jobStatus === "Started");
    
    if (!hasInTransitJob) return;
    
    console.log("Starting real-time GPS location tracker for technician...");
    let watchId: number | null = null;
    
    if (navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          try {
            await fetch(`${ADMIN_API_URL}/api/technicians/${profile.id}/location`, {
              method: "PUT",
              headers: getAuthHeaders({ "Content-Type": "application/json" }),
              body: JSON.stringify({ lat: latitude, lng: longitude }),
            });
            console.log(`GPS Ping sent: ${latitude}, ${longitude}`);
          } catch (e) {
            console.error("Failed to send GPS coordinates:", e);
          }
        },
        (error) => {
          console.error("GPS Watch Position error:", error);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        }
      );
    } else {
      console.warn("Geolocation is not supported by this browser.");
    }
    
    return () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        console.log("Stopped real-time GPS location tracker.");
      }
    };
  }, [profile?.id, bookings]);

  const isExcludedCommercialQuote = (b: any) => {
    return (
      b?.isCommercialQuote === true ||
      b?.paymentStatus === "quote_pending" ||
      b?.serviceType === "commercial_quote" ||
      b?.paymentMethod === "custom_quote"
    );
  };

  // Auto-refresh available open leads in background every 12 seconds
  useEffect(() => {
    if (!profile?.id) return;
    const interval = setInterval(async () => {
      try {
        const openLeads = await fetchAvailableTechnicianJobs(profile.id);
        setAvailableJobs((openLeads || []).filter((b: any) => !isExcludedCommercialQuote(b)));
      } catch (e) {
        // silent background poll
      }
    }, 12000);
    return () => clearInterval(interval);
  }, [profile?.id]);

  // Live: when a booking is created / assigned / changed anywhere, refresh both lists silently
  useEffect(() => {
    if (!profile?.id) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onUpdate = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          const [assignedData, availableData] = await Promise.all([
            fetchTechnicianBookings(profile.id),
            fetchAvailableTechnicianJobs(profile.id),
          ]);
          setBookings((assignedData || []).filter((b: any) => !isExcludedCommercialQuote(b)));
          setAvailableJobs((availableData || []).filter((b: any) => !isExcludedCommercialQuote(b)));
        } catch {
          // silent: the next update or the 12s poll will retry
        }
      }, 500);
    };
    window.addEventListener("bookings-updated", onUpdate);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("bookings-updated", onUpdate);
    };
  }, [profile?.id]);

  const loadBookings = async (techId: string) => {
    setIsLoading(true);
    try {
      const [assignedData, availableData] = await Promise.all([
        fetchTechnicianBookings(techId),
        fetchAvailableTechnicianJobs(techId),
      ]);
      setBookings((assignedData || []).filter((b: any) => !isExcludedCommercialQuote(b)));
      setAvailableJobs((availableData || []).filter((b: any) => !isExcludedCommercialQuote(b)));
    } catch (err: any) {
      toast.error(`Failed to fetch bookings: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    if (!profile) return;
    setIsRefreshing(true);
    try {
      const [assignedData, availableData] = await Promise.all([
        fetchTechnicianBookings(profile.id),
        fetchAvailableTechnicianJobs(profile.id),
      ]);
      setBookings((assignedData || []).filter((b: any) => !isExcludedCommercialQuote(b)));
      setAvailableJobs((availableData || []).filter((b: any) => !isExcludedCommercialQuote(b)));
      toast.success("Tasks & Open Leads refreshed!");
    } catch (err: any) {
      toast.error(`Failed to sync task sheet: ${err.message}`);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleClaimJob = async (bookingId: string) => {
    if (!profile?.id) return;
    setIsClaimingJobId(bookingId);
    try {
      await claimTechnicianJob(profile.id, bookingId);
      toast.success("🎉 మీరు ఈ పనిని విజయవంతంగా స్వీకరించారు! (Job claimed & assigned to your queue!)", {
        duration: 5000,
        icon: "⚡",
      });
      // Refresh both lists immediately
      const [assignedData, availableData] = await Promise.all([
        fetchTechnicianBookings(profile.id),
        fetchAvailableTechnicianJobs(profile.id),
      ]);
      setBookings(assignedData || []);
      setAvailableJobs(availableData || []);
      setActiveFilter("assigned");
    } catch (err: any) {
      toast.error(err.message || "ఈ పనిని ఇప్పటికే వేరొకరు స్వీకరించారు (Job already claimed).", {
        duration: 5000,
        icon: "⚠️",
      });
      // Refresh available jobs list to remove taken lead
      if (profile?.id) {
        fetchAvailableTechnicianJobs(profile.id).then((data) => setAvailableJobs(data || []));
      }
    } finally {
      setIsClaimingJobId(null);
    }
  };

  const handleInlineLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");

    if (!loginEmail.trim() || !loginPassword) {
      setLoginError("Please enter both staff email/username and password.");
      return;
    }

    setIsLoggingIn(true);

    // Backend Database Auth
    try {
      const res = await fetch(`${ADMIN_API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailOrPhone: loginEmail.trim(), password: loginPassword }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.role === "technician" && data?.user && data?.token) {
        sessionStorage.setItem("technician_token", data.token);
        localStorage.setItem("technician_token", data.token);
        sessionStorage.setItem("technician_authenticated", "true");
        sessionStorage.setItem("technician_profile", JSON.stringify(data.user));
        localStorage.setItem("technician_authenticated", "true");
        localStorage.setItem("technician_profile", JSON.stringify(data.user));
        setProfile(data.user);
        setEditName(data.user.name || "");
        setEditPhone(data.user.phone || "");
        setEditSpecialty(data.user.specialty || "");
        setIsAuthenticated(true);
        loadBookings(data.user.id);
        toast.success(`Welcome back, ${data.user.name}! Staff Portal active.`, { icon: "🛠️" });
        setIsLoggingIn(false);
        return;
      }
      throw new Error(data?.error || "Incorrect staff credentials. Please verify your email and password.");
    } catch (err: any) {
      setLoginError(err.message || "Staff login failed. Please check credentials.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("technician_authenticated");
    sessionStorage.removeItem("technician_profile");
    sessionStorage.removeItem("technician_token");
    localStorage.removeItem("technician_authenticated");
    localStorage.removeItem("technician_profile");
    localStorage.removeItem("technician_token");
    setIsAuthenticated(false);
    setProfile(null);
    setBookings([]);
    setAvailableJobs([]);
    toast.success("Logged out from Staff Portal.");
  };

  const handleStatusUpdate = async (bookingId: string, newStatus: string) => {
    const targetBooking = bookings.find((b) => b.id === bookingId);
    if ((targetBooking?.jobStatus || "Pending") === "Completed") {
      toast.error("ఈ పని ఇప్పటికే పూర్తయింది. మార్పులు చేయలేరు (Completed jobs cannot be edited).", { icon: "🔒" });
      return;
    }

    if (newStatus === "Issues") {
      setPendingStatusBookingId(bookingId);
      setPendingStatusValue(newStatus);
      setStatusNoteText("");
      setNoteModalOpen(true);
      return;
    }

    try {
      await updateBookingJobStatus(bookingId, newStatus, null);
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId ? { ...b, jobStatus: newStatus, statusNote: null } : b,
        ),
      );
      toast.success(`Job status updated to "${newStatus}"!`, { icon: "⚙️" });
    } catch (err: any) {
      toast.error(`Failed to update status: ${err.message}`);
    }
  };

  const submitStatusWithNote = async () => {
    if (!statusNoteText.trim()) {
      toast.error("Please enter a note describing the issue/delay.");
      return;
    }

    const targetBooking = bookings.find((b) => b.id === pendingStatusBookingId);
    if ((targetBooking?.jobStatus || "Pending") === "Completed") {
      toast.error("ఈ పని ఇప్పటికే పూర్తయింది. మార్పులు చేయలేరు (Completed jobs cannot be edited).", { icon: "🔒" });
      setNoteModalOpen(false);
      return;
    }

    try {
      await updateBookingJobStatus(
        pendingStatusBookingId,
        pendingStatusValue,
        statusNoteText.trim(),
      );
      setBookings((prev) =>
        prev.map((b) =>
          b.id === pendingStatusBookingId
            ? { ...b, jobStatus: pendingStatusValue, statusNote: statusNoteText.trim() }
            : b,
        ),
      );
      toast.success(`Job status updated to "${pendingStatusValue}" with note!`, { icon: "⚙️" });
      setNoteModalOpen(false);
      setPendingStatusBookingId("");
      setPendingStatusValue("");
      setStatusNoteText("");
    } catch (err: any) {
      toast.error(`Failed to update status: ${err.message}`);
    }
  };

  const submitReschedule = async () => {
    if (!newDate || !newTime) {
      toast.error("Please select a date and time slot.");
      return;
    }
    const targetBooking = bookings.find((b) => b.id === rescheduleBookingId);
    if ((targetBooking?.jobStatus || "Pending") === "Completed") {
      toast.error("ఈ పని ఇప్పటికే పూర్తయింది. రీషెడ్యూల్ చేయలేరు (Completed jobs cannot be rescheduled).", { icon: "🔒" });
      setRescheduleModalOpen(false);
      return;
    }
    try {
      const whoRescheduled = `Technician: ${profile?.name || "Staff"}`;
      await rescheduleBooking(rescheduleBookingId, newDate, newTime, whoRescheduled);
      setBookings((prev) =>
        prev.map((b) =>
          b.id === rescheduleBookingId
            ? {
                ...b,
                schedule: { date: newDate, time: newTime },
              }
            : b,
        ),
      );
      toast.success("Booking rescheduled successfully!");
      setRescheduleModalOpen(false);
      setRescheduleBookingId("");
    } catch (err: any) {
      toast.error(`Reschedule failed: ${err.message}`);
    }
  };

  const [uploadingBookingId, setUploadingBookingId] = useState<string | null>(null);
  const [uploadingField, setUploadingField] = useState<"before" | "after" | null>(null);

  const handleUploadBookingPhoto = async (
    bookingId: string,
    field: "before" | "after",
    file: File
  ) => {
    if (!file) return;
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      toast.error("Image file is too heavy! Maximum size allowed is 5MB.", { icon: "⚖️" });
      return;
    }

    setUploadingBookingId(bookingId);
    setUploadingField(field);
    const toastId = toast.loading(`Uploading ${field === "before" ? "Before" : "After"} photo...`, {
      icon: "☁️",
    });

    try {
      const formData = new FormData();
      formData.append("file", file);

      const token = getAuthToken();
      const res = await fetch(`${ADMIN_API_URL}/api/upload`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Upload failed: ${res.status}`);
      }

      const { url } = await res.json();
      const target = bookings.find((b) => b.id === bookingId);
      const payload = {
        beforeImage: field === "before" ? url : target?.beforeImage,
        afterImage: field === "after" ? url : target?.afterImage,
      };

      const mediaRes = await fetch(`${ADMIN_API_URL}/api/bookings/${bookingId}/media`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });

      if (!mediaRes.ok) {
        throw new Error("Failed to save media url to booking.");
      }

      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, ...payload } : b))
      );

      toast.success(
        `${field === "before" ? "Before Cleaning" : "After Cleaning ✨"} photo uploaded & synced live!`,
        { id: toastId, icon: "🎉" }
      );
    } catch (err: any) {
      console.error("Photo upload error:", err);
      toast.error(err.message || "Failed to upload photo.", { id: toastId, icon: "❌" });
    } finally {
      setUploadingBookingId(null);
      setUploadingField(null);
    }
  };

  const sortByRecent = (list: any[]) => {
    return [...list].sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      if (timeA && timeB && timeA !== timeB && !isNaN(timeA) && !isNaN(timeB)) {
        return timeB - timeA;
      }
      return String(b.id || "").localeCompare(String(a.id || ""));
    });
  };

  const assignedBookings = sortByRecent(
    bookings.filter((b) => !isExcludedCommercialQuote(b) && (b.jobStatus || "Pending") !== "Completed")
  );
  const completedBookings = sortByRecent(
    bookings.filter((b) => !isExcludedCommercialQuote(b) && (b.jobStatus || "Pending") === "Completed")
  );
  const sortedAvailableJobs = sortByRecent(availableJobs);
  const displayBookings = activeFilter === "assigned" ? assignedBookings : completedBookings;

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#001c17] text-white">
        <div className="flex flex-col items-center gap-3">
          <span className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-400 border-t-transparent" />
          <p className="text-xs font-bold text-cream/70">Loading Staff Portal...</p>
        </div>
      </div>
    );
  }

  // 🛠️ DEDICATED TECHNICIAN INLINE LOGIN SCREEN (On /technician URL)
  if (!isAuthenticated || !profile) {
    return (
      <div className="flex min-h-screen text-white font-sans overflow-hidden bg-[#001c17] relative items-center justify-center p-4 sm:p-6">
        {/* Decorative luxury glows */}
        <div className="absolute top-0 right-0 h-[500px] w-[500px] rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 h-[500px] w-[500px] rounded-full bg-[#C89B3C]/10 blur-3xl pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(#007A48_0.08_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none opacity-20" />

        <div className="relative w-full max-w-md overflow-hidden rounded-3xl glass-dark p-7 sm:p-10 shadow-2xl border border-emerald-800/40 text-white animate-fade-up">
          <button
            type="button"
            onClick={() => navigate({ to: "/", search: { category: undefined, cart: undefined } })}
            className="inline-flex items-center gap-2 text-xs font-bold text-cream/60 hover:text-emerald-400 transition-colors mb-6 cursor-pointer group"
          >
            <span>← Back to Home</span>
          </button>

          {/* Header Brand */}
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 border border-white/20 shadow-inner">
              <Wrench className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <h1 className="font-display text-lg font-black tracking-wide text-cream">
                TheDeep CleanerZ
              </h1>
              <span className="block text-[9px] font-extrabold uppercase tracking-[0.25em] text-[#C89B3C]">
                Technician &amp; Field Staff Portal
              </span>
            </div>
          </div>

          <div className="mb-6">
            <h2 className="font-display text-2xl font-black tracking-tight text-cream flex items-center gap-2">
              <Lock className="h-5 w-5 text-[#C89B3C]" />
              Staff Login
            </h2>
            <p className="mt-1 text-xs font-semibold text-emerald-400/90">
              Enter your staff email/username and password to access assigned cleaning jobs.
            </p>
          </div>

          {/* Error Banner */}
          {loginError && (
            <div className="mb-5 rounded-2xl bg-rose-500/15 border border-rose-500/30 p-3.5 text-xs font-semibold text-rose-300 animate-fade-in text-center font-sans">
              {loginError}
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleInlineLogin} className="space-y-4 font-sans">
            <div>
              <label className="text-[10px] font-black uppercase tracking-wider text-cream/70 flex items-center gap-1.5 mb-1.5">
                <Mail className="h-3.5 w-3.5 text-emerald-400" />
                Staff Email or Username
              </label>
              <input
                type="text"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="e.g. technician@thedeepcleanerz.com"
                className="w-full rounded-xl border border-emerald-800/50 bg-black/40 px-4 py-3 text-xs text-white placeholder:text-slate-500 outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 transition-all font-semibold"
              />
            </div>

            <div>
              <label className="text-[10px] font-black uppercase tracking-wider text-cream/70 flex items-center gap-1.5 mb-1.5">
                <Lock className="h-3.5 w-3.5 text-[#C89B3C]" />
                Password
              </label>
              <div className="relative">
                <input
                  type={showLoginPassword ? "text" : "password"}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-emerald-800/50 bg-black/40 pl-4 pr-10 py-3 text-xs text-white placeholder:text-slate-500 outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 transition-all font-semibold"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-cream/40 hover:text-emerald-400 transition-colors p-1 cursor-pointer"
                >
                  {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-[#007A48] hover:from-emerald-500 hover:to-emerald-600 py-3.5 text-xs font-extrabold text-white shadow-lg shadow-emerald-950/40 active:scale-[0.98] transition-all disabled:opacity-50 flex justify-center items-center gap-2 cursor-pointer font-sans uppercase tracking-wider mt-2"
            >
              {isLoggingIn ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>Verifying Credentials...</span>
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4 text-amber-300 fill-amber-300" />
                  <span>Sign In to Staff Dashboard</span>
                </>
              )}
            </button>
          </form>

          {/* Quick Info & Security Badge */}
          <div className="mt-6 pt-4 border-t border-emerald-800/30 text-center space-y-2">
            <div className="flex justify-center items-center gap-1.5 text-[9px] text-cream/40 font-bold uppercase tracking-wider">
              <Shield className="h-3.5 w-3.5 text-emerald-400" />
              <span>Secure Internal Staff Access Gateway</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans relative">

      {/* Header Bar */}
      <header className="fixed top-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 py-3 shadow-xs">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-50 border border-slate-100 shadow-3xs">
              <Sparkles className="h-4.5 w-4.5 text-[#cb9f5a]" />
            </div>
            <div>
              <h1 className="font-display text-sm font-extrabold tracking-tight text-[#002a22]">
                TheDeep CleanerZ
              </h1>
              <span className="block text-[8px] font-bold uppercase tracking-[0.2em] text-[#cb9f5a]">
                Staff Duty Portal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 transition-all border border-slate-200 active:scale-95 cursor-pointer"
              title="Reload Assigned Bookings"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            </button>

            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200/60 px-3 py-1.5 text-2xs font-extrabold text-rose-600 transition-all active:scale-95 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-20 pb-20 md:pt-24 md:pb-8 grid grid-cols-1 lg:grid-cols-4 gap-6 lg:gap-8">
        {/* Profile Sidebar */}
        <div className="hidden lg:block lg:col-span-1 space-y-6">
            <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm p-5 flex flex-col sm:flex-row lg:flex-col items-center sm:items-start lg:items-center text-center sm:text-left lg:text-center gap-4 sm:gap-6 lg:gap-0">
              <div className="h-16 w-16 rounded-full bg-gradient-to-tr from-[#cb9f5a] to-[#cb9f5a]/50 flex items-center justify-center text-2xl font-black text-navy border-2 border-[#cb9f5a] shrink-0 sm:mb-0 lg:mb-4">
                {profile.name.substring(0, 2).toUpperCase()}
              </div>

              <div className="flex-1 sm:mb-0 lg:mb-4">
                <h2 className="text-lg font-bold text-slate-800 leading-tight">{profile.name}</h2>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-2xs font-extrabold text-emerald-700 border border-emerald-200/60 mt-1 uppercase tracking-wider">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" /> Active Duty
                </span>
              </div>

              <div className="w-full border-t border-slate-100 sm:border-t-0 lg:border-t pt-4 sm:pt-0 lg:pt-4 text-left grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-4 sm:gap-4 lg:gap-3">
                <div className="flex items-center gap-3 text-xs">
                  <Wrench className="h-4 w-4 text-[#cb9f5a] shrink-0" />
                  <div>
                    <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                      Specialty Area
                    </span>
                    <span className="font-semibold text-slate-700">
                      {profile.specialty || "General Deep Cleaning"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <Phone className="h-4 w-4 text-[#cb9f5a] shrink-0" />
                  <div>
                    <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                      Mobile Number
                    </span>
                    <span className="font-semibold text-slate-700">+91 {profile.phone}</span>
                  </div>
                </div>

                {profile.email && (
                  <div className="flex items-center gap-3 text-xs">
                    <Mail className="h-4 w-4 text-[#cb9f5a] shrink-0" />
                    <div>
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                        Email Address
                      </span>
                      <span className="font-semibold text-slate-700 truncate max-w-[170px] block">
                        {profile.email}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
        </div>

        {/* Tasks List */}
        <div className="lg:col-span-3 space-y-5">
          {/* Mobile Profile Quick Strip */}
          <div className="lg:hidden bg-white border border-slate-200/90 rounded-2xl p-3.5 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-full bg-gradient-to-tr from-[#cb9f5a] to-[#cb9f5a]/60 flex items-center justify-center text-base font-black text-navy border-2 border-[#cb9f5a]">
                {profile.name.substring(0, 2).toUpperCase()}
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-800 leading-tight">{profile.name}</h2>
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.2 rounded-full border border-emerald-200/60 mt-0.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" /> Active Duty
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Specialty</span>
              <span className="text-xs font-bold text-slate-700">{profile.specialty || "Deep Cleaning"}</span>
            </div>
          </div>

          {/* Full-width Responsive Filter Switcher */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-100 p-1.5 rounded-2xl w-full">
            <button
              onClick={() => setActiveFilter("available")}
              className={`py-3 sm:py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeFilter === "available"
                  ? "bg-amber-500 text-white shadow-md font-black scale-[1.01]"
                  : "bg-white/70 text-slate-700 hover:bg-white"
              }`}
            >
              <Zap className="h-4 w-4 fill-current" />
              <span>Available Leads</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                  activeFilter === "available"
                    ? "bg-amber-600 text-white"
                    : availableJobs.length > 0
                    ? "bg-amber-100 text-amber-900 border border-amber-300 animate-pulse"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {availableJobs.length}
              </span>
            </button>

            <button
              onClick={() => setActiveFilter("assigned")}
              className={`py-3 sm:py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeFilter === "assigned"
                  ? "bg-[#002a22] text-white shadow-md font-black scale-[1.01]"
                  : "bg-white/70 text-slate-700 hover:bg-white"
              }`}
            >
              <span>📋 Assigned</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                  activeFilter === "assigned" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                }`}
              >
                {assignedBookings.length}
              </span>
            </button>

            <button
              onClick={() => setActiveFilter("completed")}
              className={`py-3 sm:py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeFilter === "completed"
                  ? "bg-emerald-700 text-white shadow-md font-black scale-[1.01]"
                  : "bg-white/70 text-slate-700 hover:bg-white"
              }`}
            >
              <span>✅ Completed</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                  activeFilter === "completed" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                }`}
              >
                {completedBookings.length}
              </span>
            </button>

            <button
              onClick={() => setActiveFilter("profile")}
              className={`py-3 sm:py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeFilter === "profile"
                  ? "bg-slate-800 text-white shadow-md font-black scale-[1.01]"
                  : "bg-white/70 text-slate-700 hover:bg-white"
              }`}
            >
              <span>👤 Profile</span>
            </button>
          </div>

          <div className="flex items-center justify-between border-b border-slate-200/80 pb-2.5 flex-wrap gap-2">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#002a22] font-display">
                {activeFilter === "available"
                  ? "⚡ Open Cleaning Leads (కొత్త పనులు)"
                  : activeFilter === "profile"
                  ? "Profile Settings"
                  : activeFilter === "completed"
                  ? "Completed Cleaning Tasks"
                  : "Assigned Cleaning Tasks"}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeFilter === "available"
                  ? "First-come, first-serve job broadcast. Accept any open booking instantly to claim it exclusively."
                  : activeFilter === "profile"
                  ? "Manage your display name, specialty description, and phone details."
                  : activeFilter === "completed"
                  ? "Review past completed cleaning orders and uploaded service photos."
                  : "Review dates, schedules, cleaning items, and location markers for your current duty bookings."}
              </p>
            </div>
          </div>

          {activeFilter === "profile" ? (
            !isEditingProfile ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs max-w-md mx-auto sm:mx-0 font-sans space-y-6">
                <div className="text-center pb-6 border-b border-slate-100">
                  <div className="mx-auto h-20 w-20 rounded-full bg-gradient-to-tr from-[#002a22] to-[#004d3e] flex items-center justify-center text-3xl font-black text-white border-4 border-slate-100 shadow-sm mb-3">
                    {profile.name.substring(0, 2).toUpperCase()}
                  </div>
                  <h3 className="text-lg font-black text-slate-800 leading-tight">{profile.name}</h3>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-2xs font-extrabold text-emerald-700 border border-emerald-250 mt-2 uppercase tracking-wider">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" /> Active Duty Staff
                  </span>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs">
                    <Wrench className="h-4.5 w-4.5 text-slate-400 shrink-0" />
                    <div>
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                        Specialty Area
                      </span>
                      <span className="font-bold text-slate-700">
                        {profile.specialty || "General Deep Cleaning"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs">
                    <Phone className="h-4.5 w-4.5 text-slate-400 shrink-0" />
                    <div>
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                        Mobile Number
                      </span>
                      <span className="font-bold text-slate-700">+91 {profile.phone}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs">
                    <Mail className="h-4.5 w-4.5 text-slate-400 shrink-0" />
                    <div>
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                        Email Address
                      </span>
                      <span className="font-bold text-slate-700">{profile.email}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    onClick={() => {
                      setEditName(profile.name || "");
                      setEditPhone(profile.phone || "");
                      setEditSpecialty(profile.specialty || "");
                      setIsEditingProfile(true);
                    }}
                    className="w-full text-center py-2.5 rounded-xl bg-[#002a22] hover:bg-[#00382d] text-xs font-bold text-white transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-1.5"
                  >
                    ✏️ Edit Profile details
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs max-w-md mx-auto sm:mx-0 font-sans space-y-5">
                <div className="pb-4 border-b border-slate-100">
                  <h3 className="text-base font-bold text-slate-800">Edit Profile Details</h3>
                  <p className="text-2xs text-slate-400">Update your Display Name, Mobile phone, and specialties below.</p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-2xs font-extrabold uppercase tracking-wider text-slate-400 block mb-1">Display Name</label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full text-xs font-semibold rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-slate-700 outline-none focus:border-[#002a22]"
                      placeholder="Enter name..."
                    />
                  </div>

                  <div>
                    <label className="text-2xs font-extrabold uppercase tracking-wider text-slate-400 block mb-1">Mobile Phone Number</label>
                    <input
                      type="text"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="w-full text-xs font-semibold rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-slate-700 outline-none focus:border-[#002a22]"
                      placeholder="Enter mobile..."
                    />
                  </div>

                  <div>
                    <label className="text-2xs font-extrabold uppercase tracking-wider text-slate-400 block mb-1">Specialty Area</label>
                    <input
                      type="text"
                      value={editSpecialty}
                      onChange={(e) => setEditSpecialty(e.target.value)}
                      className="w-full text-xs font-semibold rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-slate-700 outline-none focus:border-[#002a22]"
                      placeholder="e.g. Sofa Cleaning..."
                    />
                  </div>

                  <div>
                    <label className="text-2xs font-extrabold uppercase tracking-wider text-slate-350 block mb-1">Email Address (Read-only)</label>
                    <input
                      type="email"
                      value={profile.email || ""}
                      disabled
                      className="w-full text-xs font-semibold rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2 text-slate-400 cursor-not-allowed outline-none"
                    />
                  </div>
                </div>

                <div className="pt-4 flex items-center justify-end gap-3 text-xs">
                  <button
                    onClick={() => {
                      setIsEditingProfile(false);
                    }}
                    className="rounded-xl border border-slate-200 hover:bg-slate-50 px-4 py-2 font-bold text-slate-500 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={async () => {
                      if (!editName.trim() || !editPhone.trim()) {
                        toast.error("Name and phone are required fields.");
                        return;
                      }
                      setIsSavingProfile(true);
                      try {
                        const updated = await updateTechnician(profile.id, {
                          name: editName.trim(),
                          phone: editPhone.trim(),
                          specialty: editSpecialty.trim(),
                        });
                        setProfile(updated);
                        sessionStorage.setItem("technician_profile", JSON.stringify(updated));
                        toast.success("Profile saved successfully!");
                        setIsEditingProfile(false);
                      } catch (err: any) {
                        toast.error(`Save failed: ${err.message}`);
                      } finally {
                        setIsSavingProfile(false);
                      }
                    }}
                    disabled={isSavingProfile}
                    className="rounded-xl bg-[#002a22] hover:bg-[#00382d] px-5 py-2 font-bold text-white transition-all active:scale-95 cursor-pointer"
                  >
                    {isSavingProfile ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </div>
            )
          ) : activeFilter === "available" ? (
            isLoading ? (
              <div className="flex h-64 items-center justify-center">
                <span className="h-8 w-8 animate-spin rounded-full border-4 border-amber-500 border-t-transparent" />
              </div>
            ) : availableJobs.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center flex flex-col items-center justify-center space-y-4 shadow-3xs">
                <div className="h-14 w-14 rounded-full bg-amber-50 flex items-center justify-center border border-amber-200">
                  <Radio className="h-7 w-7 text-amber-600 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800">
                    No Open Leads Available Right Now
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    All customer booking requests in Guntur are currently claimed or assigned. New incoming bookings will broadcast here automatically in real-time.
                  </p>
                </div>
                <button
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
                  <span>Check for New Jobs</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-amber-50 border border-amber-200/80 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 text-amber-900">
                    <Zap className="h-4.5 w-4.5 text-amber-600 shrink-0" />
                    <span className="font-semibold leading-relaxed">
                      <strong>First-Come, First-Serve Broadcast:</strong> Click <strong>"Accept Job"</strong> below to claim any task exclusively before other technicians accept it.
                    </span>
                  </div>
                  <button
                    onClick={handleRefresh}
                    disabled={isRefreshing}
                    className="self-end sm:self-auto text-2xs font-extrabold uppercase text-amber-800 bg-amber-100 hover:bg-amber-200 px-3 py-1.5 rounded-xl border border-amber-300 transition-all cursor-pointer shrink-0"
                  >
                    Refresh Leads
                  </button>
                </div>

                {sortedAvailableJobs.map((b) => {
                  const customer =
                    typeof b.customer === "string" ? JSON.parse(b.customer) : b.customer;
                  const schedule =
                    typeof b.schedule === "string" ? JSON.parse(b.schedule) : b.schedule;
                  const items =
                    typeof b.items === "string" ? JSON.parse(b.items) : b.items;
                  const isClaiming = isClaimingJobId === b.id;

                  return (
                    <div
                      key={b.id}
                      className="bg-white border-2 border-amber-200 hover:border-amber-400 transition-all rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col md:flex-row justify-between gap-6 relative overflow-hidden"
                    >
                      {/* Top Right Live Tag */}
                      <div className="absolute top-0 right-0 bg-amber-500 text-white text-[9px] font-black uppercase px-3 py-1 rounded-bl-xl tracking-wider shadow-xs flex items-center gap-1">
                        <Radio className="h-2.5 w-2.5 animate-pulse" /> Open Broadcast
                      </div>

                      {/* Job Metadata */}
                      <div className="space-y-4 flex-1">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-black text-amber-900 bg-amber-50 px-2.5 py-1 rounded border border-amber-200 uppercase">
                              #{b.id.substring(0, 8).toUpperCase()}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" /> Instant Accept
                            </span>
                          </div>
                          <div className="flex items-center flex-wrap gap-2 text-xs font-semibold text-slate-600 sm:mr-28">
                            <span className="inline-flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-lg">
                              <Calendar className="h-3.5 w-3.5 text-slate-500" />
                              <span>{schedule?.date || "Date: TBD"}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-lg">
                              <Clock className="h-3.5 w-3.5 text-slate-500" />
                              <span>{schedule?.time || "Anytime"}</span>
                            </span>
                          </div>
                        </div>

                        {/* Location & Customer Contact Card */}
                        <div className="bg-slate-50 border border-slate-200/90 p-4 rounded-2xl space-y-3 font-sans">
                          {/* Customer Profile & Contact Bar */}
                          <div className="flex items-center justify-between border-b border-slate-200/70 pb-2.5 flex-wrap gap-2">
                            <div className="flex items-center gap-2">
                              <User className="h-4 w-4 text-emerald-700 shrink-0" />
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Customer:</span>
                              <span className="font-bold text-slate-800 text-sm">{customer?.name || "Customer"}</span>
                            </div>
                            {customer?.phone ? (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-semibold text-slate-700 text-xs">+91 {customer.phone}</span>
                                <a
                                  href={`tel:${customer.phone}`}
                                  className="inline-flex items-center gap-1 text-[11px] text-white bg-emerald-600 hover:bg-emerald-700 font-bold px-2.5 py-1 rounded-lg transition-all shadow-xs"
                                >
                                  <Phone className="h-3 w-3" />
                                  <span>Call</span>
                                </a>
                                <a
                                  href={`https://wa.me/91${customer.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(`Hello ${customer.name || ""}, I am reaching out from TheDeep CleanerZ regarding your cleaning service booking today.`)}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] text-white bg-emerald-700 hover:bg-emerald-800 font-bold px-2.5 py-1 rounded-lg transition-all shadow-xs"
                                >
                                  <MessageSquare className="h-3 w-3" />
                                  <span>WhatsApp</span>
                                </a>
                              </div>
                            ) : (
                              <span className="text-2xs text-slate-400 font-mono">Contact via Admin</span>
                            )}
                          </div>

                          {/* Address & GPS Location Bar */}
                          <div className="flex items-start gap-2.5 text-xs text-slate-700">
                            <MapPin className="h-4.5 w-4.5 text-rose-500 shrink-0 mt-0.5" />
                            <div className="flex-1">
                              <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                  Service Address Location:
                                </span>
                                <a
                                  href={customer?.mapsLink || (customer?.gpsCoords ? `https://www.google.com/maps/search/?api=1&query=${customer.gpsCoords.lat},${customer.gpsCoords.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((customer?.address || "") + " " + (customer?.city || "Guntur") + " " + (customer?.pincode || ""))}`)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[10px] text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-2.5 py-1 rounded-lg font-bold transition-all shadow-3xs"
                                >
                                  <Navigation className="h-3 w-3" />
                                  <span>{customer?.gpsCoords ? `GPS (${customer.gpsCoords.lat.toFixed(4)}, ${customer.gpsCoords.lng.toFixed(4)})` : "Open in Google Maps"}</span>
                                </a>
                              </div>
                              <span className="font-bold text-slate-800 text-sm block">
                                {customer?.address || customer?.locality || b.location?.area || "Guntur (Central Area)"}
                              </span>
                              {customer?.landmark && (
                                <span className="text-xs text-amber-800 font-bold block mt-1 bg-amber-50 border border-amber-200/60 px-2.5 py-0.5 rounded-md inline-block">
                                  Landmark: {customer.landmark}
                                </span>
                              )}
                              <span className="text-[10px] text-slate-400 font-bold block uppercase mt-1">
                                {customer?.city || "Guntur"} {customer?.pincode ? `- ${customer.pincode}` : ""}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Service checklist */}
                        <div>
                          <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                            Cleaning Services & Packages Checklist
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {items?.map((item: any, idx: number) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1.5 bg-white text-slate-800 font-bold px-3 py-1.5 rounded-xl border border-slate-200 text-xs shadow-3xs"
                              >
                                <ShoppingBag className="h-3.5 w-3.5 text-amber-600" />
                                <span>{item.title}</span>
                                <span className="text-[#002a22] font-black bg-slate-100 px-1.5 py-0.5 rounded text-[10px]">
                                  x{item.qty}
                                </span>
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Accept Button & Direct Notice */}
                      <div className="flex flex-col justify-between items-stretch md:items-end gap-4 md:border-l md:border-slate-100 md:pl-6 shrink-0 min-w-[220px]">
                        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-2xs text-slate-500 space-y-1 w-full font-sans">
                          <div className="flex items-center gap-1 text-slate-700 font-bold">
                            <Shield className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Direct Company Booking</span>
                          </div>
                          <p className="leading-relaxed text-[11px]">
                            Booking amount & invoices are managed directly by HQ.
                          </p>
                        </div>

                        <button
                          onClick={() => handleClaimJob(b.id)}
                          disabled={isClaiming}
                          className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-black text-xs uppercase tracking-wider shadow-md hover:shadow-lg transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          {isClaiming ? (
                            <>
                              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                              <span>Claiming Job...</span>
                            </>
                          ) : (
                            <>
                              <Zap className="h-4 w-4 fill-white" />
                              <span>⚡ Accept Job (పనిని స్వీకరించు)</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : isLoading ? (
            <div className="flex h-64 items-center justify-center">
              <span className="h-8 w-8 animate-spin rounded-full border-4 border-[#cb9f5a] border-t-transparent" />
            </div>
          ) : displayBookings.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center flex flex-col items-center justify-center space-y-4 shadow-3xs">
              <div className="h-12 w-12 rounded-full bg-emerald-50 flex items-center justify-center">
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-800">
                  {activeFilter === "assigned" ? "All caught up!" : "No completed tasks yet"}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {activeFilter === "assigned"
                    ? "No bookings are currently assigned to you. Enjoy your rest!"
                    : "When you finish and mark a job completed, it will appear here."}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {displayBookings.map((b) => {
                const customer =
                  typeof b.customer === "string" ? JSON.parse(b.customer) : b.customer;
                const schedule =
                  typeof b.schedule === "string" ? JSON.parse(b.schedule) : b.schedule;
                const items = typeof b.items === "string" ? JSON.parse(b.items) : b.items;

                const isFullyPaid =
                  typeof b.paymentStatus === "string" && b.paymentStatus.includes("Paid In Full");
                const isPaid =
                  typeof b.paymentStatus === "string" &&
                  (b.paymentStatus.includes("Paid") || b.paymentStatus.includes("Success"));

                // Use the amount actually paid online (stored by the server), not a guess
                const storedPaid = (Number(b.amountPaid) || 0) + (Number(b.balancePaid) || 0);
                const statusMatch = typeof b.paymentStatus === "string" ? b.paymentStatus.match(/\(₹\s*(\d+)\)/) : null;
                const paidAmount = isFullyPaid
                  ? b.total
                  : storedPaid > 0
                    ? Math.min(b.total, storedPaid)
                    : isPaid && statusMatch
                      ? Math.min(b.total, parseInt(statusMatch[1], 10))
                      : 0;
                const balanceAmount = b.total - paidAmount;
                const isCompleted = (b.jobStatus || "Pending") === "Completed";

                return (
                  <div
                    key={b.id}
                    className="bg-white border border-slate-200 hover:border-slate-300 transition-all rounded-2xl p-4 sm:p-6 shadow-xs flex flex-col md:flex-row justify-between gap-6"
                  >
                    {/* Booking metadata */}
                    <div className="space-y-4 flex-1">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-black text-slate-655 bg-slate-100 px-2.5 py-1 rounded border border-slate-200 uppercase">
                            #{b.id.substring(0, 8).toUpperCase()}
                          </span>
                        </div>
                        <div className="flex items-center flex-wrap gap-2 text-xs font-semibold text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            <span>{schedule?.date || "TBD"}</span>
                          </span>
                          <span className="text-slate-300 hidden sm:inline">•</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            <span>{schedule?.time || "Anytime"}</span>
                          </span>
                          {!isCompleted && (
                            <button
                              onClick={() => {
                                setRescheduleBookingId(b.id);
                                setNewDate(schedule?.date || "");
                                setNewTime(schedule?.time || "");
                                setRescheduleModalOpen(true);
                              }}
                              className="ml-2 text-[10px] text-slate-600 hover:text-[#002a22] hover:underline font-bold bg-slate-50 hover:bg-slate-100 px-2 py-0.5 rounded border border-slate-200 cursor-pointer"
                            >
                              🗓️ Reschedule
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Client info */}
                      <div className="space-y-3 bg-slate-50 border border-slate-150 p-3 sm:p-4 rounded-xl max-w-2xl font-sans">
                        <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-slate-200/60">
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-slate-400 shrink-0" />
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                              Client Name:
                            </span>
                            <span className="font-bold text-slate-800 text-sm">
                              {customer?.name || "Client Name"}
                            </span>
                          </div>
                          {customer?.phone && (
                            <div className="flex items-center gap-2 text-xs flex-wrap">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                Phone:
                              </span>
                              <span className="font-semibold text-slate-700">+91 {customer.phone}</span>
                              <div className="flex items-center gap-1.5 flex-wrap mt-1 sm:mt-0">
                                <a
                                  href={`tel:${customer.phone}`}
                                  className="inline-flex items-center gap-1 text-[11px] text-white bg-emerald-600 hover:bg-emerald-700 font-bold px-2.5 py-1 rounded-lg transition-all shadow-xs"
                                >
                                  <Phone className="h-3 w-3" />
                                  <span>Call</span>
                                </a>
                                <a
                                  href={`https://wa.me/91${customer.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(`Hello ${customer.name || ""}, I am reaching out from TheDeep CleanerZ regarding your cleaning service booking today.`)}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] text-white bg-emerald-700 hover:bg-emerald-800 font-bold px-2.5 py-1 rounded-lg transition-all shadow-xs"
                                >
                                  <MessageSquare className="h-3 w-3" />
                                  <span>WhatsApp</span>
                                </a>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex items-start gap-2.5 text-xs text-slate-600">
                          <MapPin className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                          <div className="flex-1">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">
                                Service Address Location:
                              </span>
                              <a
                                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((customer?.address || "") + " " + (customer?.city || "Guntur") + " " + (customer?.pincode || ""))}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[10px] text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-2 py-0.5 rounded-md font-bold transition-all"
                              >
                                <Navigation className="h-2.5 w-2.5" />
                                <span>Directions (Maps)</span>
                              </a>
                            </div>
                            <span className="font-semibold block text-slate-700">
                              {customer?.address || "No address provided."}
                            </span>
                            {customer?.landmark && (
                              <span className="text-xs text-amber-800 font-bold block mt-1.5 bg-amber-50 border border-amber-200/60 px-2.5 py-1 rounded-lg inline-block">
                                Landmark: {customer.landmark}
                              </span>
                            )}
                            <span className="text-[10px] text-slate-400 font-bold block uppercase mt-1">
                              {customer?.city || "Guntur"} - {customer?.pincode}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Items */}
                      <div className="border-t border-slate-150 pt-3">
                        <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                          Cleaning services checklist
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {items?.map((item: any, idx: number) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1.5 bg-slate-50 text-slate-700 font-bold px-3 py-1 rounded-xl border border-slate-200 text-2xs"
                            >
                              <ShoppingBag className="h-3 w-3 text-slate-400" />
                              {item.title}
                              <span className="text-slate-500 font-black">x{item.qty}</span>
                            </span>
                          ))}
                        </div>

                        {/* Job Progress Status or Locked Completed Banner */}
                        {isCompleted ? (
                          <div className="border-t border-slate-100 pt-3.5 mt-3.5 font-sans">
                            <div className="bg-emerald-50/90 border border-emerald-300 rounded-2xl p-4 flex items-center justify-between flex-wrap gap-3 shadow-2xs">
                              <div className="flex items-center gap-3">
                                <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shadow-xs shrink-0">
                                  <CheckCircle2 className="h-5 w-5" />
                                </div>
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xs font-black text-emerald-950 uppercase tracking-wider">
                                      ✅ Work Completed & Closed (పూర్తయిన పని)
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full border border-emerald-300">
                                      <Lock className="h-2.5 w-2.5" /> Locked (ఎడిట్ చేయలేరు)
                                    </span>
                                  </div>
                                  <p className="text-2xs text-slate-600 font-medium mt-0.5">
                                    ఈ పని విజయవంతంగా పూర్తయింది మరియు లాక్ చేయబడింది. స్థితి లేదా రీషెడ్యూల్ మార్పులు సాధ్యం కాదు.
                                  </p>
                                </div>
                              </div>
                            </div>

                            {/* Transformation Photos View */}
                            {(b.beforeImage || b.afterImage) && (
                              <div className="mt-3 bg-slate-50 border border-slate-200 p-3 rounded-xl max-w-2xl font-sans">
                                <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                                  📸 Completed Service Photos
                                </span>
                                <div className="flex items-center gap-2 flex-wrap">
                                  {b.beforeImage && (
                                    <a
                                      href={b.beforeImage}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1.5 text-xs text-slate-700 bg-white border border-slate-200 hover:border-slate-300 font-bold px-3 py-1.5 rounded-xl shadow-3xs hover:bg-slate-50 transition-all"
                                    >
                                      <span>🖼️ Before Photo</span>
                                      <ExternalLink className="h-3 w-3 text-slate-400" />
                                    </a>
                                  )}
                                  {b.afterImage && (
                                    <a
                                      href={b.afterImage}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 hover:border-emerald-300 font-bold px-3 py-1.5 rounded-xl shadow-3xs hover:bg-emerald-100 transition-all"
                                    >
                                      <span>✨ After Photo</span>
                                      <ExternalLink className="h-3 w-3 text-emerald-600" />
                                    </a>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="border-t border-slate-100 pt-4 mt-4 font-sans">
                            <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">
                              Clean Job Progress Status
                            </span>

                            <div className="flex flex-wrap gap-2.5">
                              {[
                                {
                                  value: "Assigned",
                                  label: "📋 Assigned",
                                  color: "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100",
                                },
                                {
                                  value: "Accepted",
                                  label: "🤝 Accept Job / Agree",
                                  color: "bg-indigo-50 border-indigo-200 text-indigo-600 hover:bg-indigo-100",
                                },
                                {
                                  value: "Started",
                                  label: "🚗 On My Way",
                                  color: "bg-blue-50 border-blue-200 text-blue-600 hover:bg-blue-100",
                                },
                                {
                                  value: "Arrived",
                                  label: "📍 Arrived / In Location",
                                  color: "bg-teal-50 border-teal-200 text-teal-755 hover:bg-teal-100",
                                },
                                {
                                  value: "Ongoing",
                                  label: "🧼 Work Ongoing",
                                  color: "bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100",
                                },
                                {
                                  value: "Completed",
                                  label: "✅ Complete Work / Finished",
                                  color: "bg-emerald-50 border-emerald-250 text-emerald-700 hover:bg-emerald-100",
                                },
                                {
                                  value: "Issues",
                                  label: "⚠️ Issue/Delay",
                                  color: "bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100",
                                },
                              ].map((status) => {
                                const isCurrent = (b.jobStatus || "Pending") === status.value;
                                return (
                                  <button
                                    key={status.value}
                                    onClick={() => handleStatusUpdate(b.id, status.value)}
                                    className={`px-3 py-1.5 rounded-xl border text-2xs font-bold transition-all cursor-pointer active:scale-95 flex items-center gap-1.5 ${
                                      isCurrent
                                        ? "bg-[#002a22] border-[#002a22] text-white font-extrabold shadow-sm"
                                        : status.color
                                    }`}
                                  >
                                    {status.label}
                                    {isCurrent && (
                                      <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>

                            {/* Saved Status Note */}
                            {b.statusNote && (
                              <div className="mt-3 bg-rose-50 border border-rose-200 p-3 rounded-xl text-xs text-rose-700 max-w-2xl">
                                <span className="font-extrabold uppercase text-[9px] text-[#cb9f5a] block mb-0.5">
                                  ⚠️ Reported Delay / Issue Note:
                                </span>
                                <span className="font-semibold text-slate-700">{b.statusNote}</span>
                              </div>
                            )}

                            {/* Transformation Photos Input */}
                            <div className="mt-4 bg-slate-50/80 border border-slate-200 p-3 sm:p-4 rounded-2xl max-w-2xl font-sans space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="block text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                                  <span>📸</span> Live Transformation Proof Photos (Before &amp; After)
                                </span>
                                <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                  Customer Sees in Real-Time
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                                {/* Before Photo Box */}
                                <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col justify-between">
                                  <div>
                                    <div className="flex items-center justify-between mb-1.5">
                                      <span className="text-slate-700 font-bold flex items-center gap-1">
                                        🔍 Before Cleaning
                                      </span>
                                      {b.beforeImage && (
                                        <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                                          Uploaded ✓
                                        </span>
                                      )}
                                    </div>

                                    {b.beforeImage ? (
                                      <div className="relative mb-2 rounded-lg overflow-hidden border border-slate-200 aspect-video">
                                        <img src={b.beforeImage} alt="Before" className="w-full h-full object-cover" />
                                      </div>
                                    ) : (
                                      <div className="aspect-video bg-slate-50 border border-dashed border-slate-200 rounded-lg flex items-center justify-center text-xs text-slate-400 mb-2">
                                        No photo uploaded
                                      </div>
                                    )}
                                  </div>

                                  <label className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-2xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 text-center">
                                    <input
                                      type="file"
                                      accept="image/*"
                                      capture="environment"
                                      className="hidden"
                                      disabled={uploadingBookingId === b.id && uploadingField === "before"}
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) handleUploadBookingPhoto(b.id, "before", file);
                                      }}
                                    />
                                    {uploadingBookingId === b.id && uploadingField === "before" ? (
                                      <span>Uploading...</span>
                                    ) : (
                                      <span>📷 {b.beforeImage ? "Change Before Photo" : "Take / Upload Before Photo"}</span>
                                    )}
                                  </label>
                                </div>

                                {/* After Photo Box */}
                                <div className="bg-white border border-emerald-200 rounded-xl p-3 flex flex-col justify-between">
                                  <div>
                                    <div className="flex items-center justify-between mb-1.5">
                                      <span className="text-emerald-800 font-bold flex items-center gap-1">
                                        ✨ After Cleaning
                                      </span>
                                      {b.afterImage && (
                                        <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                                          Uploaded ✓
                                        </span>
                                      )}
                                    </div>

                                    {b.afterImage ? (
                                      <div className="relative mb-2 rounded-lg overflow-hidden border border-emerald-200 aspect-video">
                                        <img src={b.afterImage} alt="After" className="w-full h-full object-cover" />
                                      </div>
                                    ) : (
                                      <div className="aspect-video bg-emerald-50/50 border border-dashed border-emerald-200 rounded-lg flex items-center justify-center text-xs text-emerald-400 mb-2">
                                        No photo uploaded
                                      </div>
                                    )}
                                  </div>

                                  <label className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-2xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 text-center">
                                    <input
                                      type="file"
                                      accept="image/*"
                                      capture="environment"
                                      className="hidden"
                                      disabled={uploadingBookingId === b.id && uploadingField === "after"}
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) handleUploadBookingPhoto(b.id, "after", file);
                                      }}
                                    />
                                    {uploadingBookingId === b.id && uploadingField === "after" ? (
                                      <span>Uploading...</span>
                                    ) : (
                                      <span>✨ {b.afterImage ? "Change After Photo" : "Take / Upload After Photo"}</span>
                                    )}
                                  </label>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Maps & Payment Status */}
                    <div className="flex flex-col justify-between items-start md:items-end gap-4 md:border-l md:border-slate-100 md:pl-6 shrink-0 min-w-[200px] w-full md:w-auto">
                      <div className="text-left md:text-right w-full space-y-3 font-sans text-xs">
                        <div>
                          <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                            Status
                          </span>
                          {isFullyPaid ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-2xs font-extrabold text-emerald-700 border border-emerald-250 uppercase tracking-wider">
                              Paid In Full
                            </span>
                          ) : isPaid ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-2xs font-extrabold text-emerald-650 border border-emerald-200 uppercase tracking-wider">
                              Deposit Paid
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-2xs font-extrabold text-amber-700 border border-amber-200 uppercase tracking-wider">
                              COD Pending
                            </span>
                          )}
                        </div>

                        <div className="border-t border-slate-100 pt-2 text-xs space-y-1 font-bold">
                          <div className="flex justify-between gap-4 text-slate-500">
                            <span>Total Service Value:</span>
                            <span className="text-slate-800">₹{b.total}</span>
                          </div>
                          <div className="flex justify-between gap-4 text-emerald-600">
                            <span>Amount Paid:</span>
                            <span>₹{paidAmount}</span>
                          </div>
                          <div className="flex justify-between gap-4 text-amber-600 border-t border-slate-100 pt-1 text-sm font-extrabold">
                            <span>Balance to Collect:</span>
                            <span className="text-slate-900">₹{balanceAmount}</span>
                          </div>
                        </div>
                      </div>

                      {customer?.mapsLink && (
                        <a
                          href={customer.mapsLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full text-center inline-flex items-center justify-center gap-2 rounded-xl bg-[#002a22] hover:bg-[#00382d] px-4 py-2.5 text-xs font-bold text-white transition-all active:scale-[0.98] cursor-pointer"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Navigate via GPS
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* status note prompt modal */}
      {noteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-md shadow-xl relative animate-in fade-in zoom-in duration-200 font-sans text-slate-800">
            <h3 className="text-lg font-bold text-slate-800 font-display flex items-center gap-2">
              ⚠️ Report Issue or Delay
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Please enter a brief note explaining the issue or reason for the schedule delay. This
              note will be visible to the customer and administrator.
            </p>

            <div className="mt-4">
              <textarea
                value={statusNoteText}
                onChange={(e) => setStatusNoteText(e.target.value)}
                placeholder="e.g. Stuck in heavy traffic, Water supply not available, etc."
                rows={4}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 outline-none focus:border-[#002a22] placeholder-slate-400 resize-none"
              />
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 text-xs">
              <button
                onClick={() => {
                  setNoteModalOpen(false);
                  setPendingStatusBookingId("");
                  setPendingStatusValue("");
                  setStatusNoteText("");
                }}
                className="rounded-xl border border-slate-200 hover:bg-slate-50 px-4 py-2.5 font-semibold text-slate-600 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={submitStatusWithNote}
                className="rounded-xl bg-[#002a22] hover:bg-[#00382d] px-5 py-2.5 font-bold text-white transition-all active:scale-[0.98] cursor-pointer"
              >
                Submit Status
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-sm shadow-xl relative animate-in fade-in zoom-in duration-200 font-sans text-slate-800">
            <h3 className="text-lg font-display font-bold flex items-center gap-2 text-slate-800">
              🗓️ Reschedule Appointment
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Select a new date and time slot for booking #
              {rescheduleBookingId.substring(0, 8).toUpperCase()}.
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1 text-slate-400">
                  Select Date
                </label>
                <input
                  type="date"
                  min={todayLocalStr()}
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-700 outline-none focus:border-[#002a22]"
                />
              </div>

              <div>
                <label className="text-2xs font-extrabold uppercase tracking-wider block mb-1 text-slate-400">
                  Select Time
                </label>
                <input
                  type="time"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-700 outline-none focus:border-[#002a22]"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 text-xs">
              <button
                onClick={() => {
                  setRescheduleModalOpen(false);
                  setRescheduleBookingId("");
                }}
                className="rounded-xl border border-slate-200 hover:bg-slate-50 px-4 py-2.5 font-semibold text-slate-600 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={submitReschedule}
                className="rounded-xl bg-[#002a22] hover:bg-[#00382d] px-5 py-2.5 font-bold text-white transition-all active:scale-[0.98] cursor-pointer"
              >
                Save Schedule
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Sticky Bottom Navigation Bar for Mobile */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 py-2 px-3 flex justify-around items-center md:hidden shadow-[0_-4px_12px_rgba(0,0,0,0.05)]">
        <button
          onClick={() => setActiveFilter("available")}
          className={`flex flex-col items-center gap-0.5 text-[9px] font-bold uppercase tracking-wider transition-colors ${
            activeFilter === "available" ? "text-amber-600 font-black" : "text-slate-400"
          }`}
        >
          <span className="relative text-sm">
            ⚡
            {availableJobs.length > 0 && (
              <span className="absolute -top-1.5 -right-2.5 bg-amber-500 text-white text-[8px] font-black rounded-full h-4 w-4 flex items-center justify-center border border-white animate-pulse">
                {availableJobs.length}
              </span>
            )}
          </span>
          <span>Leads ({availableJobs.length})</span>
        </button>

        <button
          onClick={() => setActiveFilter("assigned")}
          className={`flex flex-col items-center gap-0.5 text-[9px] font-bold uppercase tracking-wider transition-colors ${
            activeFilter === "assigned" ? "text-[#002a22] font-black" : "text-slate-400"
          }`}
        >
          <span className="relative text-sm">
            🚗
            {assignedBookings.length > 0 && (
              <span className="absolute -top-1.5 -right-2.5 bg-[#002a22] text-white text-[8px] font-black rounded-full h-4 w-4 flex items-center justify-center border border-white">
                {assignedBookings.length}
              </span>
            )}
          </span>
          <span>Assigned ({assignedBookings.length})</span>
        </button>

        <button
          onClick={() => setActiveFilter("completed")}
          className={`flex flex-col items-center gap-0.5 text-[9px] font-bold uppercase tracking-wider transition-colors ${
            activeFilter === "completed" ? "text-emerald-700 font-black" : "text-slate-400"
          }`}
        >
          <span className="relative text-sm">
            ✅
            {completedBookings.length > 0 && (
              <span className="absolute -top-1.5 -right-2.5 bg-emerald-600 text-white text-[8px] font-black rounded-full h-4 w-4 flex items-center justify-center border border-white">
                {completedBookings.length}
              </span>
            )}
          </span>
          <span>Completed ({completedBookings.length})</span>
        </button>

        <button
          onClick={() => setActiveFilter("profile")}
          className={`flex flex-col items-center gap-0.5 text-[9px] font-bold uppercase tracking-wider transition-colors ${
            activeFilter === "profile" ? "text-slate-800 font-black" : "text-slate-400"
          }`}
        >
          <span className="text-sm">👤</span>
          <span>Profile</span>
        </button>
      </div>
    </div>
  );
}
