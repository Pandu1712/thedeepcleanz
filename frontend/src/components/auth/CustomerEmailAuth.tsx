import { useState } from "react";
import { Eye, EyeOff, Loader2, Mail, Lock, User, Phone, KeyRound, ArrowLeft } from "lucide-react";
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
  /** Pre-fill register fields (e.g. from the checkout form) */
  defaults?: { name?: string; email?: string; phone?: string };
  submitLabel?: string;
  onSuccess: (user: CustomerUser, token: string) => void | Promise<void>;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Customer Email + Password authentication: Log in, Create account, Forgot password
 * (reset code sent by email). Replaces mobile OTP login while SMS OTP is switched off.
 */
export function CustomerEmailAuth({ variant = "light", initialMode = "login", defaults, submitLabel, onSuccess }: Props) {
  const dark = variant === "dark";
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState(defaults?.email || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState(defaults?.name || "");
  const [phone, setPhone] = useState((defaults?.phone || "").replace(/\D/g, "").slice(-10));
  const [referralCode, setReferralCode] = useState("");
  const [signupCodeSent, setSignupCodeSent] = useState(false);
  const [signupCode, setSignupCode] = useState("");
  const [resetCodeSent, setResetCodeSent] = useState(false);
  const [resetCode, setResetCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const c = {
    label: dark
      ? "text-[10px] font-black uppercase tracking-wider text-cream/70 flex items-center gap-1.5 mb-1.5"
      : "text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-1",
    input: dark
      ? "w-full rounded-xl border border-emerald-800/50 bg-black/40 px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 transition-all font-semibold"
      : "w-full rounded-xl border border-slate-200 bg-[#F8FAF9] px-3 py-2.5 text-sm font-semibold text-[#002A22] outline-none focus:border-emerald-600 transition-all",
    icon: dark ? "h-3.5 w-3.5 text-emerald-400" : "h-3.5 w-3.5 text-emerald-700",
    primary: dark
      ? "w-full rounded-xl bg-gradient-to-r from-emerald-600 to-[#007A48] hover:from-emerald-500 hover:to-emerald-600 py-3.5 text-xs font-extrabold text-white shadow-lg shadow-emerald-900/40 active:scale-[0.98] transition-all disabled:opacity-50 flex justify-center items-center gap-2 cursor-pointer uppercase tracking-wider"
      : "w-full py-3 rounded-xl bg-[#0B6B46] hover:bg-[#084F34] text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-md disabled:opacity-50 flex justify-center items-center gap-2",
    link: dark
      ? "text-xs text-emerald-400 hover:text-emerald-300 font-bold cursor-pointer"
      : "text-xs text-emerald-700 hover:underline font-bold cursor-pointer",
    muted: dark ? "text-[11px] text-cream/60" : "text-[11px] text-slate-500",
    error: dark
      ? "rounded-2xl bg-rose-500/15 border border-rose-500/30 p-3 text-xs font-semibold text-rose-300 text-center"
      : "rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700 font-medium",
    info: dark
      ? "rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-xs font-semibold text-emerald-300 text-center"
      : "rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs text-emerald-800 font-medium",
    tabs: dark ? "flex rounded-xl bg-black/30 p-1 text-xs font-bold text-cream/60" : "flex rounded-xl bg-slate-100 p-1 text-xs font-bold text-slate-600",
    tabOn: dark ? "bg-emerald-700 text-white shadow" : "bg-white text-emerald-800 shadow-xs",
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

  const handleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError("");
    const id = email.trim();
    if (!EMAIL_RE.test(id)) return setError("Please enter a valid email address.");
    if (!password) return setError("Please enter your password.");
    setLoading(true);
    try {
      const { res, data } = await postJson("/api/auth/login", { emailOrPhone: id, password });
      if (!res.ok) throw new Error(data?.error || "Incorrect email or password.");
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
      setInfo(`We sent a 6-digit code to ${cleanEmail}. Enter it below to create your account (check spam too).`);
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
      setInfo("If an account exists for this email, a 6-digit reset code has been sent. Please check your inbox (and spam folder).");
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
      // Log straight in with the new password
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

  const passwordField = (label: string, autoComplete: string) => (
    <div>
      <label className={c.label}>
        <Lock className={c.icon} />
        {label} <span className="text-rose-400">*</span>
      </label>
      <div className="relative">
        <input
          type={showPassword ? "text" : "password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={mode === "login" ? "Your password" : "At least 6 characters"}
          autoComplete={autoComplete}
          className={`${c.input} pr-10`}
        />
        <button
          type="button"
          onClick={() => setShowPassword((s) => !s)}
          className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 ${dark ? "text-cream/40 hover:text-emerald-400" : "text-slate-400 hover:text-emerald-700"}`}
          aria-label={showPassword ? "Hide password" : "Show password"}
        >
          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );

  const emailField = (
    <div>
      <label className={c.label}>
        <Mail className={c.icon} />
        Email Address <span className="text-rose-400">*</span>
      </label>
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
        placeholder="yourname@gmail.com"
        autoComplete="email"
        className={c.input}
      />
    </div>
  );

  return (
    <div className="space-y-4 font-sans">
      {mode !== "forgot" && (
        <div className={c.tabs}>
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`flex-1 py-2 rounded-lg transition-all cursor-pointer ${mode === "login" ? c.tabOn : ""}`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => switchMode("register")}
            className={`flex-1 py-2 rounded-lg transition-all cursor-pointer ${mode === "register" ? c.tabOn : ""}`}
          >
            Create Account
          </button>
        </div>
      )}

      {error && <div className={c.error}>{error}</div>}
      {info && <div className={c.info}>{info}</div>}

      {mode === "login" && (
        <form onSubmit={handleLogin} className="space-y-4">
          {emailField}
          {passwordField("Password", "current-password")}
          <div className="text-right -mt-2">
            <button type="button" onClick={() => switchMode("forgot")} className={c.link}>
              Forgot password?
            </button>
          </div>
          <button type="submit" disabled={loading} className={c.primary}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? "Logging in..." : submitLabel || "Log In"}
          </button>
          <p className={`${c.muted} text-center`}>
            New here?{" "}
            <button type="button" onClick={() => switchMode("register")} className={c.link}>
              Create an account
            </button>
          </p>
        </form>
      )}

      {mode === "register" && (
        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className={c.label}>
              <User className={c.icon} />
              Full Name <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Prasanna Kumar"
              autoComplete="name"
              className={c.input}
            />
          </div>
          {emailField}
          <div>
            <label className={c.label}>
              <Phone className={c.icon} />
              Mobile Number <span className="text-rose-400">*</span>
            </label>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="10-digit mobile (for booking updates)"
              autoComplete="tel"
              className={c.input}
            />
          </div>
          {passwordField("Create Password", "new-password")}
          <div>
            <label className={c.label}>
              <KeyRound className={c.icon} />
              Referral Code <span className={dark ? "text-cream/40 font-normal" : "text-slate-400 font-normal"}>(Optional)</span>
            </label>
            <input
              type="text"
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
              placeholder="e.g. CLEAN-RAVI1234"
              className={c.input}
            />
          </div>
          {signupCodeSent && (
            <div>
              <label className={c.label}>
                <KeyRound className={c.icon} />
                Email Verification Code <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={signupCode}
                onChange={(e) => setSignupCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="• • • • • •"
                autoComplete="one-time-code"
                autoFocus
                className={`${c.input} text-center tracking-[0.4em] font-mono`}
              />
              <div className="flex items-center justify-between mt-1.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setSignupCodeSent(false);
                    setSignupCode("");
                    setInfo("");
                  }}
                  className={c.link}
                >
                  Change details
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    sendSignupCode(name.trim(), email.trim().toLowerCase(), phone.replace(/\D/g, ""))
                  }
                  className={c.link}
                >
                  Resend code
                </button>
              </div>
            </div>
          )}
          <button type="submit" disabled={loading} className={c.primary}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading
              ? signupCodeSent
                ? "Creating account..."
                : "Sending code..."
              : signupCodeSent
                ? "Verify & Create Account"
                : "Send Verification Code"}
          </button>
        </form>
      )}

      {mode === "forgot" && (
        <div className="space-y-4">
          <button type="button" onClick={() => switchMode("login")} className={`${c.link} flex items-center gap-1`}>
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Log In
          </button>
          {!resetCodeSent ? (
            <form onSubmit={handleSendResetCode} className="space-y-4">
              <p className={c.muted}>Enter your account email. We will email you a 6-digit code to set a new password.</p>
              {emailField}
              <button type="submit" disabled={loading} className={c.primary}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {loading ? "Sending code..." : "Email Me a Reset Code"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label className={c.label}>
                  <KeyRound className={c.icon} />
                  6-Digit Code from Email <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="• • • • • •"
                  autoComplete="one-time-code"
                  className={`${c.input} text-center tracking-[0.4em] font-mono`}
                />
              </div>
              {passwordField("New Password", "new-password")}
              <button type="submit" disabled={loading} className={c.primary}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {loading ? "Saving..." : "Set New Password & Log In"}
              </button>
              <button type="button" disabled={loading} onClick={() => handleSendResetCode()} className={c.link}>
                Didn't get it? Send the code again
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

export default CustomerEmailAuth;
