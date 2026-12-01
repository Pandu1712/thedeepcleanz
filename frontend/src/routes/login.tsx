import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Lock,
  Mail,
  ArrowLeft,
  Sparkles,
  ShieldCheck,
  User,
  Phone,
  CheckCircle2,
  KeyRound,
  Eye,
  EyeOff,
  RefreshCw,
  Edit2,
} from "lucide-react";
import { toast } from "sonner";
import { ADMIN_API_URL } from "@/api/admin-api";
import { auth, isFirebaseConfigured, describeFirebaseSmsError } from "@/utils/firebase";
import { RecaptchaVerifier, signInWithPhoneNumber, type ConfirmationResult } from "firebase/auth";
import { MOBILE_OTP_ENABLED } from "@/utils/features";
import { CustomerEmailAuth } from "@/components/auth/CustomerEmailAuth";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Login & Account | TheDeep CleanerZ" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: LoginComponent,
});

function LoginComponent() {
  const navigate = useNavigate();

  // Mode: 'otp' (Customer Mobile Login) | 'staff' (Technician Password Login)
  const [authMode, setAuthMode] = useState<"otp" | "staff">("otp");

  // Customer Mobile OTP States
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpTimer, setOtpTimer] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  // Staff (Technician) Login States
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [showStaffPassword, setShowStaffPassword] = useState(false);

  // Customer OTP Timer countdown
  useEffect(() => {
    if (otpTimer > 0) {
      const timer = setTimeout(() => setOtpTimer((t) => t - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [otpTimer]);

  // Initial load: check if phone is cached in storage
  useEffect(() => {
    try {
      const savedPhone = localStorage.getItem("user_phone") || "";
      const savedName = localStorage.getItem("user_name") || "";
      if (savedPhone) setPhone(savedPhone.replace(/\D/g, "").slice(-10));
      if (savedName) setName(savedName);
    } catch (e) {}
  }, []);

  // 1. Send Carrier SMS OTP to Customer Mobile Number
  const handleSendMobileOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError("");

    const cleanPhone = phone.replace(/\D/g, "").slice(-10);
    if (cleanPhone.length !== 10 || !/^[6-9]/.test(cleanPhone)) {
      setError("Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.");
      return;
    }

    setIsLoading(true);
    let sent = false;

    // A. Primary: Firebase Phone Auth SMS
    if (isFirebaseConfigured && auth && typeof window !== "undefined") {
      try {
        let appVerifier = (window as any).loginRecaptchaVerifier;
        if (appVerifier) {
          try {
            appVerifier.clear();
          } catch (e) {}
          (window as any).loginRecaptchaVerifier = null;
        }
        appVerifier = new RecaptchaVerifier(auth, "login-recaptcha-container", {
          size: "invisible",
          callback: () => {},
          "expired-callback": () => {
            toast.error("Verification session expired. Please click Resend Code.");
          },
        });
        (window as any).loginRecaptchaVerifier = appVerifier;

        const confirmation = await signInWithPhoneNumber(auth, `+91${cleanPhone}`, appVerifier);
        setConfirmationResult(confirmation);
        setOtpSent(true);
        setOtpTimer(45);
        toast.success(`6-digit verification code sent to +91 ${cleanPhone}!`, { icon: "📨" });
        sent = true;
      } catch (fbErr: any) {
        try {
          if ((window as any).loginRecaptchaVerifier) {
            (window as any).loginRecaptchaVerifier.clear();
            (window as any).loginRecaptchaVerifier = null;
          }
        } catch (e) {}
        const info = describeFirebaseSmsError(fbErr);
        console.error(`[OTP] Firebase SMS failed (${info.code}): ${info.message}`);
        if (info.userFacing) {
          setError(info.message);
          setIsLoading(false);
          return;
        }
      }
    }

    // B. Secondary: Backend SMS Gateway
    if (!sent) {
      try {
        const res = await fetch(`${ADMIN_API_URL}/api/auth/mobile-otp/send`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: cleanPhone,
            name: name.trim() || undefined,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.error || "Failed to dispatch SMS verification code.");
        }

        setConfirmationResult(null);
        setOtpSent(true);
        setOtpTimer(45);
        // Use the server's own message (it says whether it went by SMS or to the registered email)
        toast.success(data?.message || `Verification code sent to +91 ${cleanPhone}!`, { icon: "📨" });
      } catch (err: any) {
        setError(err.message || "Could not send verification code. Please try again.");
        setIsLoading(false);
        return;
      }
    }

    setIsLoading(false);
  };

  // 2. Verify Customer Mobile OTP and Log In
  const handleVerifyMobileOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const cleanOtp = otpCode.replace(/\D/g, "");
    const cleanPhone = phone.replace(/\D/g, "").slice(-10);

    if (cleanOtp.length < 6) {
      setError("Please enter the complete 6-digit verification code.");
      return;
    }

    setIsLoading(true);

    try {
      // Firebase SMS: confirm the code and hand the ID token to the server for verification
      let firebaseIdToken = "";
      if (confirmationResult) {
        try {
          const cred = await confirmationResult.confirm(cleanOtp);
          firebaseIdToken = await cred.user.getIdToken();
        } catch (fbErr: any) {
          throw new Error("Incorrect or expired verification code.");
        }
      }

      const res = await fetch(`${ADMIN_API_URL}/api/auth/mobile-otp/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: cleanPhone,
          otp: firebaseIdToken ? undefined : cleanOtp,
          firebaseIdToken: firebaseIdToken || undefined,
          name: name.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => null);
      // Only a server-verified login (with a token) is accepted
      if (!res.ok || !data?.token || !data?.user) {
        throw new Error(data?.error || "Incorrect or expired verification code.");
      }

      const user = data.user;
      sessionStorage.setItem("auth_token", data.token);
      localStorage.setItem("auth_token", data.token);

      // Save user session
      sessionStorage.setItem("user_authenticated", "true");
      sessionStorage.setItem("user_profile", JSON.stringify(user));
      sessionStorage.setItem("user_phone", cleanPhone);
      sessionStorage.setItem("user_name", user.name || "Customer");
      sessionStorage.setItem("user_email", user.email || "");
      sessionStorage.setItem("user_id", user.id || `usr_${cleanPhone}`);
      sessionStorage.setItem("user_role", user.role || "user");

      localStorage.setItem("user_authenticated", "true");
      localStorage.setItem("user_profile", JSON.stringify(user));
      localStorage.setItem("user_phone", cleanPhone);
      localStorage.setItem("user_name", user.name || "Customer");
      localStorage.setItem("user_email", user.email || "");
      localStorage.setItem("user_id", user.id || `usr_${cleanPhone}`);
      localStorage.setItem("user_role", user.role || "user");

      window.dispatchEvent(new Event("auth-state-change"));
      window.dispatchEvent(new Event("storage"));

      toast.success(`Welcome back, ${user.name || "Customer"}! 🎉`, { icon: "✨" });

      // Direct navigate to my-bookings page
      navigate({ to: "/my-bookings" });
    } catch (err: any) {
      setError(err.message || "Failed to verify code. Please check and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // 3. Staff / Technician Password Login Handler
  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!staffEmail.trim() || !staffPassword) {
      setError("Please enter technician email/username and password.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`${ADMIN_API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailOrPhone: staffEmail.trim(), password: staffPassword }),
      });

      const data = await res.json().catch(() => null);

      if (res.ok && data) {
        if (data.role === "technician" && data.user && data.token) {
          sessionStorage.setItem("technician_token", data.token);
          localStorage.setItem("technician_token", data.token);
          sessionStorage.setItem("technician_authenticated", "true");
          sessionStorage.setItem("technician_profile", JSON.stringify(data.user));
          localStorage.setItem("technician_authenticated", "true");
          localStorage.setItem("technician_profile", JSON.stringify(data.user));
          window.dispatchEvent(new Event("auth-state-change"));
          window.dispatchEvent(new Event("storage"));
          toast.success(`Welcome back, ${data.user.name}! Staff Portal active.`, { icon: "🛠️" });
          navigate({ to: "/technician" });
          setIsLoading(false);
          return;
        }

        // If an admin attempts password login here, direct them to /admin
        if (data.role === "admin") {
          toast.info("Please use the dedicated Admin Portal at /admin", { icon: "👑" });
          navigate({ to: "/admin" });
          setIsLoading(false);
          return;
        }
      }

      throw new Error(data?.error || "Incorrect credentials. Please check details.");
    } catch (err: any) {
      setError(err.message || "Technician login failed.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] md:h-[100dvh] overflow-x-hidden md:overflow-hidden text-white font-sans bg-[#00130f] relative">
      {/* Hidden Invisible Firebase reCAPTCHA Anchor */}
      <div id="login-recaptcha-container" />

      {/* Background Ambience */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-[#007A48]/20 blur-[120px]" />
        <div className="absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-[#C89B3C]/15 blur-[120px]" />
      </div>

      {/* Left Column: Visual Luxe Brand Panel */}
      <div
        className="hidden md:flex md:w-[46%] lg:w-1/2 relative flex-col justify-between p-10 lg:p-12 overflow-hidden bg-cover bg-center"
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
            {MOBILE_OTP_ENABLED ? "⚡ 1-Click Instant Mobile Login" : "🔐 Secure Account Login"}
          </span>
          {MOBILE_OTP_ENABLED ? (
            <>
              <h1 className="font-display text-4xl lg:text-5xl font-black leading-[1.1] text-cream">
                No passwords to remember. <br />
                <span className="text-emerald-400 underline decoration-[#C89B3C] decoration-wavy decoration-2">
                  Just your Mobile Number.
                </span>
              </h1>
              <p className="text-xs text-cream/80 leading-relaxed font-medium">
                Enter your 10-digit mobile number to access your upcoming deep cleaning schedules, track live technician visits, and view invoices in one tap.
              </p>
            </>
          ) : (
            <>
              <h1 className="font-display text-4xl lg:text-5xl font-black leading-[1.1] text-cream">
                Your cleaning, <br />
                <span className="text-emerald-400 underline decoration-[#C89B3C] decoration-wavy decoration-2">
                  one secure account.
                </span>
              </h1>
              <p className="text-xs text-cream/80 leading-relaxed font-medium">
                Log in with your email and password to see your upcoming deep cleaning schedules, track live technician visits, and view invoices.
              </p>
            </>
          )}

          {/* Quality features */}
          <div className="space-y-3 pt-2">
            {[
              MOBILE_OTP_ENABLED ? "Real Carrier SMS OTP Verification" : "Email & Password Secure Login",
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

      {/* Right Column: Customer Mobile OTP / Technician Form Card */}
      {/* Scrolls on its own only when the screen is too short, so the card is never cut off */}
      <div className="w-full md:w-[54%] lg:w-1/2 md:h-full md:overflow-y-auto bg-[#001a15] relative">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-32 right-0 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl" />
          <div className="absolute bottom-0 -left-20 h-72 w-72 rounded-full bg-[#C89B3C]/10 blur-3xl" />
        </div>

        <div className="relative min-h-[100dvh] md:min-h-full flex flex-col justify-center px-4 py-6 sm:px-8 sm:py-10">
        {/* Top bar: back link (+ brand on phones, where the left panel is hidden) */}
        <div className="w-full max-w-[440px] mx-auto mb-5 flex items-center justify-between">
          <Link
            to="/"
            search={{ category: undefined, cart: undefined }}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-white/60 hover:text-white hover:bg-white/5 transition-colors group"
          >
            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-0.5 transition-transform" />
            Home
          </Link>
          <div className="md:hidden flex items-center gap-2">
            <div className="h-8 w-8 rounded-xl bg-emerald-500/15 border border-emerald-400/20 grid place-items-center">
              <Sparkles className="h-4 w-4 text-emerald-400" />
            </div>
            <span className="text-sm font-extrabold tracking-tight text-white">TheDeep CleanerZ</span>
          </div>
        </div>

        <div className="relative w-full max-w-[440px] mx-auto rounded-[28px] border border-white/10 bg-gradient-to-b from-white/[0.07] to-white/[0.03] p-6 sm:p-8 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] backdrop-blur-xl text-white animate-fade-up">
          <div className="pointer-events-none absolute inset-x-8 -top-px h-px bg-gradient-to-r from-transparent via-[#C89B3C]/60 to-transparent" />

          {/* Card Header (the email login form shows its own "Welcome back / Create account" title) */}
          <div className={`mb-6 ${authMode === "otp" && !MOBILE_OTP_ENABLED ? "hidden" : ""}`}>
            <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-cream flex items-center gap-2.5">
              {authMode === "otp" ? (
                MOBILE_OTP_ENABLED && otpSent ? (
                  <>
                    <KeyRound className="h-6 w-6 text-[#C89B3C]" />
                    Verify Mobile OTP
                  </>
                ) : (
                  <>
                    {MOBILE_OTP_ENABLED ? (
                      <Phone className="h-6 w-6 text-emerald-400" />
                    ) : (
                      <Mail className="h-6 w-6 text-emerald-400" />
                    )}
                    Customer Log In
                  </>
                )
              ) : (
                <>
                  <Lock className="h-6 w-6 text-[#C89B3C]" />
                  Technician Login
                </>
              )}
            </h2>
            <p className="mt-1.5 text-xs font-semibold text-emerald-400/90">
              {authMode === "otp"
                ? !MOBILE_OTP_ENABLED
                  ? "Log in or create an account with your email and password."
                  : otpSent
                    ? `Enter the 6-digit code sent to +91 ${phone}`
                    : "Sign in with your mobile number & one-time SMS OTP."
                : "Enter staff credentials to access technician field portal."}
            </p>
          </div>

          {/* Error Banner (the email login component shows its own errors) */}
          {error && (MOBILE_OTP_ENABLED || authMode === "staff") && (
            <div className="mb-5 rounded-2xl bg-rose-500/15 border border-rose-500/30 p-3.5 text-xs font-semibold text-rose-300 animate-fade-in text-center font-sans">
              {error}
            </div>
          )}

          {/* 1. CUSTOMER MOBILE OTP MODE */}
          {authMode === "otp" && !MOBILE_OTP_ENABLED && (
            <>
              <CustomerEmailAuth
                variant="dark"
                showHeading
                initialMode={
                  typeof window !== "undefined" &&
                  new URLSearchParams(window.location.search).get("mode") === "register"
                    ? "register"
                    : "login"
                }
                onSuccess={() => {
                  navigate({ to: "/my-bookings" });
                }}
              />

              <div className="mt-6 pt-5 border-t border-white/10 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("staff");
                    setError("");
                  }}
                  className="text-[13px] text-white/45 hover:text-white font-medium transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Technician? Staff login</span>
                </button>
              </div>
            </>
          )}

          {/* Mobile OTP login (switched off for now - see utils/features.ts) */}
          {authMode === "otp" && MOBILE_OTP_ENABLED && (
            <>
              {!otpSent ? (
                // Step 1: Mobile Number & Name Input Form
                <form onSubmit={handleSendMobileOtp} className="space-y-4 font-sans animate-fade-in">
                  {/* Full Name Field (Optional) */}
                  <div>
                    <label className="text-[12.5px] font-semibold text-white/75 flex items-center gap-1.5 mb-1.5">
                      <User className="h-3.5 w-3.5 text-emerald-400" />
                      Your Name <span className="text-cream/40 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value.replace(/[^a-zA-Z\s]/g, ""))}
                      placeholder="e.g. Prasanna Kumar"
                      className="w-full rounded-xl border border-emerald-800/50 bg-black/40 px-4 py-3 text-xs text-white placeholder:text-slate-500 outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 transition-all font-semibold"
                    />
                  </div>

                  {/* 10-Digit Phone Number Field */}
                  <div>
                    <label className="text-[12.5px] font-semibold text-white/75 flex items-center gap-1.5 mb-1.5">
                      <Phone className="h-3.5 w-3.5 text-emerald-400" />
                      10-Digit Mobile Number <span className="text-rose-400">*</span>
                    </label>
                    <div className="relative flex items-center">
                      <div className="absolute left-3.5 flex items-center gap-1.5 text-xs font-bold text-cream/80 select-none border-r border-emerald-800/60 pr-2.5">
                        <span className="text-sm">🇮🇳</span>
                        <span>+91</span>
                      </div>
                      <input
                        type="tel"
                        required
                        maxLength={10}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                        placeholder="98765 43210"
                        className="w-full rounded-xl border border-emerald-800/50 bg-black/40 pl-20 pr-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 transition-all font-mono font-bold tracking-wider"
                      />
                    </div>
                    <p className="text-[10px] text-cream/50 mt-1.5 font-medium">
                      A real 6-digit SMS OTP will be sent to your phone for instant verification.
                    </p>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isLoading || phone.replace(/\D/g, "").length < 10}
                    className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-[#007A48] hover:from-emerald-500 hover:to-emerald-600 py-3.5 text-xs font-extrabold text-white shadow-lg shadow-emerald-900/40 active:scale-[0.98] transition-all disabled:opacity-50 disabled:pointer-events-none flex justify-center items-center gap-2 cursor-pointer font-sans uppercase tracking-wider mt-2"
                  >
                    {isLoading ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin text-white" />
                        <span>Sending OTP SMS...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="h-4 w-4" />
                        <span>Send Verification OTP</span>
                      </>
                    )}
                  </button>
                </form>
              ) : (
                // Step 2: 6-Digit OTP Code Verification Form
                <form onSubmit={handleVerifyMobileOtp} className="space-y-4 font-sans animate-fade-in">
                  <div className="bg-emerald-950/40 border border-emerald-800/50 rounded-2xl p-3.5 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-cream/60 block">
                        Sending SMS Code to
                      </span>
                      <span className="text-sm font-bold text-white font-mono">
                        +91 {phone.replace(/\D/g, "").slice(-10)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtpCode("");
                        setError("");
                      }}
                      className="text-[10px] text-emerald-400 hover:underline font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="h-3 w-3" />
                      <span>Change</span>
                    </button>
                  </div>

                  <div>
                    <label className="text-[12.5px] font-semibold text-white/75 flex items-center gap-1.5 mb-1.5">
                      <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
                      6-Digit SMS Verification Code
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="• • • • • •"
                      autoFocus
                      className="w-full text-center tracking-[0.5em] text-xl font-black rounded-xl border border-emerald-800/50 bg-black/40 px-4 py-3.5 text-emerald-300 placeholder:text-slate-650 outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 transition-all font-mono"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading || otpCode.length < 6}
                    className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-[#007A48] hover:from-emerald-500 hover:to-emerald-600 py-3.5 text-xs font-extrabold text-white shadow-lg shadow-emerald-900/40 active:scale-[0.98] transition-all disabled:opacity-50 disabled:pointer-events-none flex justify-center items-center gap-2 cursor-pointer font-sans uppercase tracking-wider mt-2"
                  >
                    {isLoading ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin text-white" />
                        <span>Verifying Code...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Verify &amp; Sign In</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-between pt-2">
                    {otpTimer > 0 ? (
                      <span className="text-[11px] text-cream/50 font-medium">
                        Resend code in <strong className="text-white">{otpTimer}s</strong>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSendMobileOtp()}
                        disabled={isLoading}
                        className="text-xs text-emerald-400 hover:text-emerald-300 font-bold underline cursor-pointer disabled:opacity-50"
                      >
                        Resend OTP Code
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtpCode("");
                        setError("");
                      }}
                      className="text-[11px] text-cream/50 hover:text-white font-medium cursor-pointer"
                    >
                      Back to Number
                    </button>
                  </div>
                </form>
              )}

              {/* Technician Login Link (No Admin Button) */}
              <div className="mt-6 pt-5 border-t border-white/10 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("staff");
                    setError("");
                  }}
                  className="text-[11px] text-cream/50 hover:text-emerald-400 font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 mx-auto"
                >
                  <Lock className="h-3 w-3" />
                  <span>Technician? Log in with password</span>
                </button>
              </div>
            </>
          )}

          {/* 2. TECHNICIAN PASSWORD LOGIN MODE */}
          {authMode === "staff" && (
            <>
              <form onSubmit={handleStaffLogin} className="space-y-4 font-sans animate-fade-in">
                <div>
                  <label className="text-[12.5px] font-semibold text-white/75 flex items-center gap-1.5 mb-1.5">
                    <Mail className="h-3.5 w-3.5 text-[#C89B3C]" />
                    Technician Username / Email
                  </label>
                  <input
                    type="text"
                    required
                    value={staffEmail}
                    onChange={(e) => setStaffEmail(e.target.value)}
                    placeholder="technician@thedeepcleanerz.com"
                    className="w-full h-12 rounded-xl border border-white/10 bg-white/[0.06] px-4 text-base sm:text-[15px] text-white placeholder:text-white/30 outline-none transition-all hover:border-white/20 focus:border-[#C89B3C]/70 focus:ring-4 focus:ring-[#C89B3C]/10"
                  />
                </div>

                <div>
                  <label className="text-[12.5px] font-semibold text-white/75 flex items-center gap-1.5 mb-1.5">
                    <Lock className="h-3.5 w-3.5 text-[#C89B3C]" />
                    Technician Password
                  </label>
                  <div className="relative">
                    <input
                      type={showStaffPassword ? "text" : "password"}
                      required
                      value={staffPassword}
                      onChange={(e) => setStaffPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-12 rounded-xl border border-white/10 bg-white/[0.06] pl-4 pr-11 text-base sm:text-[15px] text-white placeholder:text-white/30 outline-none transition-all hover:border-white/20 focus:border-[#C89B3C]/70 focus:ring-4 focus:ring-[#C89B3C]/10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowStaffPassword(!showStaffPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-cream/40 hover:text-[#C89B3C] transition-colors p-1"
                    >
                      {showStaffPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-12 rounded-xl bg-gradient-to-r from-[#C89B3C] to-amber-500 hover:from-amber-400 hover:to-[#C89B3C] text-[15px] font-bold text-[#1a1305] shadow-lg active:scale-[0.99] transition-all cursor-pointer mt-2"
                >
                  {isLoading ? "Signing In..." : "Log In as Technician"}
                </button>
              </form>

              {/* Back to Customer Mobile OTP Login */}
              <div className="mt-6 pt-5 border-t border-white/10 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("otp");
                    setError("");
                  }}
                  className="text-xs text-emerald-400 hover:text-emerald-300 font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 mx-auto"
                >
                  {MOBILE_OTP_ENABLED ? <Phone className="h-3.5 w-3.5" /> : <Mail className="h-3.5 w-3.5" />}
                  <span>
                    {MOBILE_OTP_ENABLED ? "Are you a Customer? Log In with Mobile OTP" : "Are you a Customer? Log In here"}
                  </span>
                </button>
              </div>
            </>
          )}

        </div>

        {/* Trust line under the card */}
        <div className="w-full max-w-[440px] mx-auto mt-5 flex items-center justify-center gap-1.5 text-[12px] text-white/35">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400/70" />
          <span>{MOBILE_OTP_ENABLED ? "Secure 256-bit encrypted OTP gateway" : "Your details are encrypted and kept private"}</span>
        </div>
        </div>
      </div>
    </div>
  );
}
