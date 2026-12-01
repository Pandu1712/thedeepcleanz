import { useState, type ReactNode } from "react";
import {
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Lock,
  User,
  Phone,
  KeyRound,
  ArrowLeft,
  ArrowRight,
  Gift,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { ADMIN_API_URL } from "@/api/admin-api";

/** Customer account returned by the server after login / register. */
export type CustomerUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role?: string;
  referralCode?: string | null;
  walletBalance?: number;
  addresses?: any[];
};

/** Stores the customer login on this device (same keys the rest of the site reads). */
export function saveCustomerSession(token: string, user: CustomerUser) {
  const phone = String(user.phone || "").replace(/\D/g, "").slice(-10);
  const values: Record<string, string> = {
    auth_token: token,
    user_authenticated: "true",
    user_profile: JSON.stringify(user),
    user_email: user.email || "",
    user_phone: phone,
    user_name: user.name || "Customer",
    user_id: user.id,
    user_role: "user",
  };
  for (const [k, v] of Object.entries(values)) {
    try {
      sessionStorage.setItem(k, v);
    } catch {}
    try {
      localStorage.setItem(k, v);
    } catch {}
  }
  try {
    window.dispatchEvent(new Event("storage"));
    window.dispatchEvent(new Event("auth-state-change"));
  } catch {}
}

type Mode = "login" | "register" | "forgot";

type Props = {
  /** "dark" for the full login page, "light" for checkout / booking pop-ups */
  variant?: "dark" | "light";
  initialMode?: Mode;
  /** Show the "Welcome back / Create your account" heading inside the component */
  showHeading?: boolean;
  /** Pre-fill register fields (e.g. from the checkout form) */
  defaults?: { name?: string; email?: string; phone?: string };
  submitLabel?: string;
  onSuccess: (user: CustomerUser, token: string) => void | Promise<void>;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function passwordStrength(pw: string): { score: 0 | 1 | 2 | 3; label: string } {
  if (!pw) return { score: 0, label: "" };
  let s = 0;
  if (pw.length >= 6) s++;
  if (pw.length >= 10) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw) && /\d/.test(pw)) s++;
  if (pw.length < 6) return { score: 1, label: "Too short" };
  return { score: Math.min(3, Math.max(1, s)) as 1 | 2 | 3, label: s >= 3 ? "Strong" : s === 2 ? "Good" : "Fair" };
}

/**
 * Customer Email + Password authentication: Log in, Create account (email verified with a
 * 6-digit code), Forgot password. Replaces mobile OTP login while SMS OTP is switched off.
 */
export function CustomerEmailAuth({
  variant = "light",
  initialMode = "login",
  showHeading = false,
  defaults,
  submitLabel,
  onSuccess,
}: Props) {
  const dark = variant === "dark";
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState(defaults?.email || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState(defaults?.name || "");
  const [phone, setPhone] = useState((defaults?.phone || "").replace(/\D/g, "").slice(-10));
  const [referralCode, setReferralCode] = useState("");
  const [showReferral, setShowReferral] = useState(false);
  const [signupCodeSent, setSignupCodeSent] = useState(false);
  const [signupCode, setSignupCode] = useState("");
  const [resetCodeSent, setResetCodeSent] = useState(false);
  const [resetCode, setResetCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  // ---------- design tokens (dark = login page, light = pop-ups) ----------
  const c = {
    heading: dark ? "text-[26px] sm:text-[28px] font-extrabold tracking-tight text-white" : "text-xl font-extrabold tracking-tight text-[#002A22]",
    sub: dark ? "text-[13px] text-white/60 mt-1" : "text-xs text-slate-500 mt-1",
    label: dark ? "block text-[12.5px] font-semibold text-white/75 mb-1.5" : "block text-xs font-semibold text-slate-600 mb-1.5",
    optional: dark ? "font-normal text-white/40" : "font-normal text-slate-400",
    fieldWrap: "relative",
    fieldIcon: dark
      ? "pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-white/35 peer-focus:text-emerald-400 transition-colors"
      : "pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-slate-400 peer-focus:text-emerald-700 transition-colors",
    // 16px text on phones stops iOS from zooming into the field
    input: dark
      ? "peer w-full h-12 rounded-xl border border-white/10 bg-white/[0.06] pl-11 pr-4 text-base sm:text-[15px] text-white placeholder:text-white/30 outline-none transition-all hover:border-white/20 focus:border-emerald-400/70 focus:bg-white/[0.09] focus:ring-4 focus:ring-emerald-400/10"
      : "peer w-full h-11 rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-base sm:text-sm text-[#002A22] placeholder:text-slate-400 outline-none transition-all hover:border-slate-300 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10",
    codeInput: dark
      ? "w-full h-14 rounded-xl border border-emerald-400/40 bg-emerald-400/[0.06] text-center text-2xl font-bold tracking-[0.55em] pl-[0.55em] text-white placeholder:text-white/20 outline-none focus:border-emerald-400 focus:ring-4 focus:ring-emerald-400/15 font-mono"
      : "w-full h-12 rounded-xl border border-emerald-600/40 bg-emerald-50/50 text-center text-xl font-bold tracking-[0.5em] pl-[0.5em] text-[#002A22] placeholder:text-slate-300 outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 font-mono",
    primary: dark
      ? "group relative w-full h-12 overflow-hidden rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-[15px] font-bold text-white shadow-[0_10px_30px_-10px_rgba(16,185,129,0.6)] transition-all hover:from-emerald-400 hover:to-emerald-500 active:scale-[0.99] disabled:opacity-60 disabled:pointer-events-none flex items-center justify-center gap-2 cursor-pointer"
      : "group w-full h-11 rounded-xl bg-[#0B6B46] hover:bg-[#095a3b] text-sm font-bold text-white shadow-md transition-all active:scale-[0.99] disabled:opacity-60 disabled:pointer-events-none flex items-center justify-center gap-2 cursor-pointer",
    link: dark
      ? "text-[13px] font-semibold text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer disabled:opacity-50"
      : "text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer disabled:opacity-50",
    muted: dark ? "text-[13px] text-white/50" : "text-xs text-slate-500",
    tabs: dark
      ? "grid grid-cols-2 rounded-xl bg-white/[0.06] border border-white/10 p-1"
      : "grid grid-cols-2 rounded-xl bg-slate-100 p-1",
    tab: dark ? "h-10 rounded-lg text-sm font-semibold transition-all cursor-pointer" : "h-9 rounded-lg text-xs font-bold transition-all cursor-pointer",
    tabOn: dark ? "bg-white text-[#00261d] shadow-sm" : "bg-white text-emerald-800 shadow-sm",
    tabOff: dark ? "text-white/60 hover:text-white" : "text-slate-500 hover:text-slate-800",
    alertError: dark
      ? "flex items-start gap-2.5 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-3 text-[13px] text-rose-200"
      : "flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700",
    alertInfo: dark
      ? "flex items-start gap-2.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-3 text-[13px] text-emerald-100"
      : "flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800",
    eye: dark ? "text-white/40 hover:text-white" : "text-slate-400 hover:text-emerald-700",
    divider: dark ? "border-white/10" : "border-slate-100",
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setError("");
    setInfo("");
    setPassword("");
    setResetCode("");
    setResetCodeSent(false);
    setSignupCode("");
    setSignupCodeSent(false);
  };

  const postJson = async (path: string, body: unknown) => {
    const res = await fetch(`${ADMIN_API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    return { res, data };
  };

  const finish = async (token: string, user: CustomerUser, message: string) => {
    saveCustomerSession(token, user);
    toast.success(message, { icon: "✅" });
    await onSuccess(user, token);
  };

  // ---------------- actions (unchanged behaviour) ----------------
  const handleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError("");
    const id = email.trim();
    if (!EMAIL_RE.test(id)) return setError("Please enter a valid email address.");
    if (!password) return setError("Please enter your password.");
    setLoading(true);
    try {
      const { res, data } = await postJson("/api/auth/login", { emailOrPhone: id, password });
      if (!res.ok) throw new Error(data?.error === "Invalid credentials." ? "Incorrect email or password." : data?.error || "Incorrect email or password.");
      if (data?.role === "admin") throw new Error("This is an administrator account. Please log in from the Admin portal (/admin).");
      if (data?.role === "technician") throw new Error("This is a staff account. Please log in from the Technician portal (/technician).");
      if (!data?.token || !data?.user) throw new Error("Login failed. Please try again.");
      await finish(data.token, data.user, `Welcome back, ${data.user.name || "Customer"}!`);
    } catch (err: any) {
      setError(err?.message || "Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const sendSignupCode = async (cleanName: string, cleanEmail: string, cleanPhone: string) => {
    setLoading(true);
    setError("");
    setInfo("");
    try {
      const { res, data } = await postJson("/api/auth/register/send-code", {
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
      });
      if (!res.ok) {
        const msg = String(data?.error || "Could not send verification code.");
        if (/already registered/i.test(msg)) {
          throw new Error(`${msg} Please log in, or use "Forgot password" to set a new password.`);
        }
        throw new Error(msg);
      }
      setSignupCodeSent(true);
      setSignupCode("");
      setInfo(`We've sent a 6-digit code to ${cleanEmail}. It may take a minute — check your spam folder too.`);
    } catch (err: any) {
      setError(err?.message || "Could not send verification code.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError("");
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanName.length < 2) return setError("Please enter your full name.");
    if (!EMAIL_RE.test(cleanEmail)) return setError("Please enter a valid email address.");
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) return setError("Please enter a valid 10-digit mobile number.");
    if (password.length < 6) return setError("Password must be at least 6 characters.");

    // Step 1: email a verification code (proves the customer owns this email)
    if (!signupCodeSent) {
      await sendSignupCode(cleanName, cleanEmail, cleanPhone);
      return;
    }

    // Step 2: create the account with the code from the email
    if (!/^\d{6}$/.test(signupCode.trim())) return setError("Please enter the 6-digit code from your email.");
    setLoading(true);
    try {
      const { res, data } = await postJson("/api/auth/register", {
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        password,
        referralCode: referralCode.trim() || undefined,
        emailCode: signupCode.trim(),
      });
      if (!res.ok) {
        const msg = String(data?.error || "Could not create account.");
        if (/already registered/i.test(msg)) {
          throw new Error(`${msg} Please log in, or use "Forgot password" to set a new password.`);
        }
        throw new Error(msg);
      }
      if (!data?.token || !data?.user) throw new Error("Could not create account. Please try again.");
      await finish(data.token, data.user, "Account created successfully!");
    } catch (err: any) {
      setError(err?.message || "Could not create account.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendResetCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError("");
    setInfo("");
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) return setError("Please enter the email address of your account.");
    setLoading(true);
    try {
      const { res, data } = await postJson("/api/auth/forgot-password/send-otp", { email: cleanEmail });
      if (!res.ok) throw new Error(data?.error || "Could not send reset code.");
      setResetCodeSent(true);
      setInfo("If an account exists for this email, we've sent a 6-digit reset code. Check your inbox and spam folder.");
    } catch (err: any) {
      setError(err?.message || "Could not send reset code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError("");
    const cleanEmail = email.trim().toLowerCase();
    if (!/^\d{6}$/.test(resetCode.trim())) return setError("Please enter the 6-digit code from your email.");
    if (password.length < 6) return setError("New password must be at least 6 characters.");
    setLoading(true);
    try {
      const { res, data } = await postJson("/api/auth/forgot-password/reset", {
        email: cleanEmail,
        otp: resetCode.trim(),
        newPassword: password,
      });
      if (!res.ok) throw new Error(data?.error || "Could not reset password.");
      const login = await postJson("/api/auth/login", { emailOrPhone: cleanEmail, password });
      if (login.res.ok && login.data?.token && login.data?.user && login.data?.role === "user") {
        await finish(login.data.token, login.data.user, "Password updated. You are now logged in!");
      } else {
        toast.success("Password updated! Please log in.");
        switchMode("login");
      }
    } catch (err: any) {
      setError(err?.message || "Could not reset password.");
    } finally {
      setLoading(false);
    }
  };

  // ---------------- small building blocks ----------------
  // Plain helper (NOT a component): a component defined inside render would remount the
  // inputs on every keystroke and the field would lose focus after each letter.
  const field = (label: string, icon: ReactNode, children: ReactNode, optional = false) => (
    <div>
      <label className={c.label}>
        {label} {optional && <span className={c.optional}>(optional)</span>}
      </label>
      <div className={c.fieldWrap}>
        {children}
        {icon}
      </div>
    </div>
  );

  const emailInput = field(
    "Email address",
    <Mail className={c.fieldIcon} />,
    <input
        type="email"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          // The sign-up code belongs to the email it was sent to
          if (signupCodeSent) {
            setSignupCodeSent(false);
            setSignupCode("");
            setInfo("");
          }
        }}
        placeholder="you@example.com"
        autoComplete="email"
        inputMode="email"
        className={c.input}
      />,
  );

  const passwordInput = (label: string, autoComplete: string, withStrength = false) => {
    const strength = passwordStrength(password);
    return (
      <div>
        {field(
          label,
          <Lock className={c.fieldIcon} />,
          <>
          <input
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === "login" ? "Enter your password" : "At least 6 characters"}
            autoComplete={autoComplete}
            className={`${c.input} pr-11`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            className={`absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 grid place-items-center rounded-lg ${c.eye}`}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
          </button>
          </>,
        )}
        {withStrength && password && (
          <div className="mt-2 flex items-center gap-2">
            <div className="flex flex-1 gap-1">
              {[1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={`h-1 flex-1 rounded-full transition-colors ${
                    strength.score >= i
                      ? strength.score === 1
                        ? "bg-rose-400"
                        : strength.score === 2
                          ? "bg-amber-400"
                          : "bg-emerald-400"
                      : dark
                        ? "bg-white/10"
                        : "bg-slate-200"
                  }`}
                />
              ))}
            </div>
            <span className={`text-[11px] font-semibold ${dark ? "text-white/50" : "text-slate-500"}`}>{strength.label}</span>
          </div>
        )}
      </div>
    );
  };

  const codeInput = (value: string, onChange: (v: string) => void, label: string) => (
    <div>
      <label className={c.label}>{label}</label>
      <input
        type="text"
        inputMode="numeric"
        maxLength={6}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        placeholder="000000"
        autoComplete="one-time-code"
        autoFocus
        className={c.codeInput}
      />
    </div>
  );

  const submitButton = (busyText: string, text: string) => (
    <button type="submit" disabled={loading} className={c.primary}>
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          {busyText}
        </>
      ) : (
        <>
          {text}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </>
      )}
    </button>
  );

  const headings: Record<Mode, { title: string; sub: string }> = {
    login: { title: "Welcome back", sub: "Log in to book and manage your cleanings." },
    register: signupCodeSent
      ? { title: "Verify your email", sub: `Enter the code we sent to ${email.trim().toLowerCase()}.` }
      : { title: "Create your account", sub: "It takes less than a minute." },
    forgot: resetCodeSent
      ? { title: "Set a new password", sub: "Enter the code from your email and choose a new password." }
      : { title: "Reset your password", sub: "We'll email you a 6-digit code." },
  };

  return (
    <div className="font-sans">
      {showHeading && (
        <div className="mb-6">
          <h2 className={c.heading}>{headings[mode].title}</h2>
          <p className={c.sub}>{headings[mode].sub}</p>
        </div>
      )}

      {mode !== "forgot" && !(mode === "register" && signupCodeSent) && (
        <div className={`${c.tabs} mb-5`} role="tablist">
          {(["login", "register"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => switchMode(m)}
              className={`${c.tab} ${mode === m ? c.tabOn : c.tabOff}`}
            >
              {m === "login" ? "Log in" : "Create account"}
            </button>
          ))}
        </div>
      )}

      {(error || info) && (
        <div className="mb-4 space-y-2" aria-live="polite">
          {error && (
            <div className={c.alertError}>
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {info && !error && (
            <div className={c.alertInfo}>
              <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{info}</span>
            </div>
          )}
        </div>
      )}

      {/* ---------------- LOG IN ---------------- */}
      {mode === "login" && (
        <form onSubmit={handleLogin} className="space-y-4" noValidate>
          {emailInput}
          <div>
            {passwordInput("Password", "current-password")}
            <div className="mt-2 text-right">
              <button type="button" onClick={() => switchMode("forgot")} className={c.link}>
                Forgot password?
              </button>
            </div>
          </div>
          {submitButton("Logging in...", submitLabel || "Log in")}
          <p className={`${c.muted} text-center`}>
            New to TheDeep CleanerZ?{" "}
            <button type="button" onClick={() => switchMode("register")} className={c.link}>
              Create an account
            </button>
          </p>
        </form>
      )}

      {/* ---------------- CREATE ACCOUNT ---------------- */}
      {mode === "register" && !signupCodeSent && (
        <form onSubmit={handleRegister} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {field(
              "Full name",
              <User className={c.fieldIcon} />,
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                autoComplete="name"
                className={c.input}
              />,
            )}
            {field(
              "Mobile number",
              <Phone className={c.fieldIcon} />,
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                placeholder="10-digit mobile"
                autoComplete="tel-national"
                className={c.input}
              />,
            )}
          </div>
          {emailInput}
          {passwordInput("Create password", "new-password", true)}

          {showReferral ? (
            field(
              "Referral code",
              <Gift className={c.fieldIcon} />,
              <input
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="e.g. CLEAN-RAVI1234"
                autoFocus
                className={c.input}
              />,
              true,
            )
          ) : (
            <button type="button" onClick={() => setShowReferral(true)} className={`${c.link} inline-flex items-center gap-1.5`}>
              <Gift className="h-3.5 w-3.5" /> Have a referral code?
            </button>
          )}

          {submitButton("Sending code...", "Continue")}
          <p className={`${c.muted} text-center flex items-center justify-center gap-1.5`}>
            <ShieldCheck className="h-3.5 w-3.5" /> We'll email you a code to verify your address.
          </p>
        </form>
      )}

      {mode === "register" && signupCodeSent && (
        <form onSubmit={handleRegister} className="space-y-4" noValidate>
          {codeInput(signupCode, setSignupCode, "6-digit verification code")}
          {submitButton("Creating account...", "Verify & create account")}
          <div className="flex items-center justify-between">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setSignupCodeSent(false);
                setSignupCode("");
                setInfo("");
              }}
              className={`${c.link} inline-flex items-center gap-1`}
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Edit details
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => sendSignupCode(name.trim(), email.trim().toLowerCase(), phone.replace(/\D/g, ""))}
              className={c.link}
            >
              Resend code
            </button>
          </div>
        </form>
      )}

      {/* ---------------- FORGOT PASSWORD ---------------- */}
      {mode === "forgot" && (
        <div className="space-y-4">
          {!resetCodeSent ? (
            <form onSubmit={handleSendResetCode} className="space-y-4" noValidate>
              {emailInput}
              {submitButton("Sending code...", "Email me a reset code")}
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
              {codeInput(resetCode, setResetCode, "6-digit code from your email")}
              {passwordInput("New password", "new-password", true)}
              {submitButton("Saving...", "Save & log in")}
              <button type="button" disabled={loading} onClick={() => handleSendResetCode()} className={c.link}>
                Didn't get it? Resend code
              </button>
            </form>
          )}
          <div className={`pt-4 border-t ${c.divider}`}>
            <button type="button" onClick={() => switchMode("login")} className={`${c.link} inline-flex items-center gap-1`}>
              <ArrowLeft className="h-3.5 w-3.5" /> Back to log in
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default CustomerEmailAuth;
