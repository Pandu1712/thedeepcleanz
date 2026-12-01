import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = !!(
  firebaseConfig.apiKey &&
  firebaseConfig.apiKey !== "YOUR_API_KEY" &&
  firebaseConfig.projectId
);

const app = isFirebaseConfigured
  ? (getApps().length === 0 ? initializeApp(firebaseConfig) : getApp())
  : null;

export const auth = app ? getAuth(app) : null;

/**
 * Firebase phone-auth errors.
 * - `userFacing`: problems the customer can fix (wrong number, too many tries) - show them and stop.
 * - otherwise it is a configuration problem on our side (billing off, domain not authorised,
 *   region blocked...) - fall back to the server SMS gateway, and log the reason for the admin.
 */
export function describeFirebaseSmsError(err: any): { userFacing: boolean; message: string; code: string } {
  const code = String(err?.code || "");
  switch (code) {
    case "auth/invalid-phone-number":
      return { userFacing: true, code, message: "Please enter a valid 10-digit mobile number." };
    case "auth/too-many-requests":
      return {
        userFacing: true,
        code,
        message: "Too many verification attempts from this device. Please wait a few minutes and try again.",
      };
    case "auth/billing-not-enabled":
      return { userFacing: false, code, message: "Firebase SMS needs billing (Blaze plan) enabled for India." };
    case "auth/unauthorized-domain":
      return {
        userFacing: false,
        code,
        message: `This domain (${typeof window !== "undefined" ? window.location.hostname : ""}) is not authorised in Firebase Authentication settings.`,
      };
    case "auth/operation-not-allowed":
      return { userFacing: false, code, message: "Phone sign-in or the India SMS region is not enabled in Firebase." };
    case "auth/quota-exceeded":
      return { userFacing: false, code, message: "Firebase daily SMS quota exceeded." };
    default:
      return { userFacing: false, code, message: String(err?.message || "Firebase SMS failed.") };
  }
}
