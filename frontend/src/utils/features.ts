// Feature switches.
//
// Mobile OTP login (Firebase SMS / Fast2SMS) is turned OFF for now: customers log in with
// email + password. The OTP code is kept so it can be switched back on later by setting
// VITE_MOBILE_OTP_ENABLED=true in frontend/.env (and MOBILE_OTP_ENABLED=true in backend/.env),
// then rebuilding.
export const MOBILE_OTP_ENABLED = import.meta.env.VITE_MOBILE_OTP_ENABLED === "true";
