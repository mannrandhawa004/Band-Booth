import axios from "axios";
import { useSyncExternalStore } from "react";

export type AuthMode = "signin" | "signup";
type BackendRole = "user" | "admin";

type BackendUser = {
  id: string | number;
  email: string;
  role: BackendRole;
};

type AuthUser = BackendUser & { name: string };

type BackendSession = { token: string; user: BackendUser };
type Session =
  | { user: AuthUser; source: "backend" }
  | { user: AuthUser; source: "google" };

type ApiResponse<T = unknown> = {
  success: boolean;
  message: string;
  data?: T;
};

export class AuthError extends Error {}

const api = axios.create({
  baseURL: (import.meta.env.VITE_API_URL?.trim() || "/api").replace(/\/+$/, ""),
  timeout: 15_000,
  headers: { Accept: "application/json" },
});

const googleApi = axios.create({ baseURL: "/api/auth", timeout: 15_000 });
const SESSION_KEY = "band-booth-auth-session";
const listeners = new Set<() => void>();
let currentSession: Session | null | undefined;
let hasRequestedSession = false;
let expiryTimer: number | undefined;

function setSession(session: Session | null) {
  currentSession = session;
  listeners.forEach((listener) => listener());
}

function updateStoredSession(session: BackendSession | null) {
  try {
    if (session) window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // The session can still be used in memory if browser storage is unavailable.
  }
}

function getExpiry(token: string) {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload));
    return typeof exp === "number" && Number.isFinite(exp) ? exp * 1000 : 0;
  } catch {
    return 0;
  }
}

function openBackendSession(session: BackendSession | undefined, expectedRole?: BackendRole) {
  const { token, user } = session ?? {};
  if (
    typeof token !== "string" ||
    !user ||
    (typeof user.id !== "number" && typeof user.id !== "string") ||
    typeof user.email !== "string" ||
    !user.email.includes("@") ||
    (user.role !== "user" && user.role !== "admin") ||
    (expectedRole && user.role !== expectedRole)
  ) {
    return null;
  }

  const expiresAt = getExpiry(token);
  if (expiresAt <= Date.now()) return null;
  window.clearTimeout(expiryTimer);

  function checkExpiry() {
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) {
      updateStoredSession(null);
      setSession(null);
      return;
    }
    expiryTimer = window.setTimeout(checkExpiry, Math.min(remaining, 2_147_483_647));
  }

  const profile = { ...user, name: user.email.split("@")[0] };
  updateStoredSession({ token, user });
  checkExpiry();
  setSession({ source: "backend", user: profile });
  return profile;
}

async function post<T = unknown>(path: string, body: object) {
  try {
    const { data } = await api.post<ApiResponse<T>>(path, body);
    if (data?.success !== true) {
      throw new AuthError(data?.message || "The account service returned an unexpected response.");
    }
    return data;
  } catch (error) {
    if (!axios.isAxiosError<ApiResponse>(error)) throw error;
    if (!error.response) {
      throw new AuthError("We couldn't reach the account service. Please try again.");
    }
    throw new AuthError(error.response.data?.message || "We couldn't complete that request. Please try again.");
  }
}

export async function sendSignupOtp(email: string) {
  return post("/user/auth/signup/send-otp", { email: email.trim() });
}

export async function verifySignupOtp(email: string, otp: string) {
  return post("/user/auth/signup/verify-otp", { email: email.trim(), otp });
}

export async function createSignupPassword(email: string, password: string, confirmPassword: string) {
  return post("/user/auth/signup/create-password", { email: email.trim(), password, confirmPassword });
}

export async function signInAuth(email: string, password: string) {
  const credentials = { email: email.trim(), password };
  let data: BackendSession | undefined;
  try {
    const response = await api.post<ApiResponse<BackendSession>>("/user/auth/login", credentials);
    if (response.data?.success !== true) {
      throw new AuthError(response.data?.message || "The account service returned an unexpected response.");
    }
    data = response.data.data;
  } catch (error) {
    if (axios.isAxiosError<ApiResponse>(error) &&
        error.response?.status === 403 &&
        error.response.data?.message === "Access denied: user role required") {
      data = (await post<BackendSession>("/admin/auth/login", credentials)).data;
    } else if (axios.isAxiosError<ApiResponse>(error)) {
      throw new AuthError(error.response?.data?.message || (error.response
        ? "We couldn't complete that request. Please try again."
        : "We couldn't reach the account service. Please try again."));
    } else {
      throw error;
    }
  }
  const user = openBackendSession(data);
  if (!user) throw new AuthError("The account service did not return a valid session.");
  return user;
}

export async function signOutAuth() {
  if (currentSession?.source === "google") await googleApi.post("/signout", {});
  window.clearTimeout(expiryTimer);
  updateStoredSession(null);
  setSession(null);
}

async function restoreSession() {
  try {
    const stored = window.sessionStorage.getItem(SESSION_KEY);
    if (stored && openBackendSession(JSON.parse(stored))) return;
  } catch {
    // An unreadable stored session is treated as signed out.
  }
  updateStoredSession(null);

  let googleSession: Session | null = null;
  try {
    const { data } = await googleApi.get<{ user: AuthUser | null }>("/google/session");
    if (data?.user?.role === "user") googleSession = { source: "google", user: data.user };
  } catch {
    // The separate Google service may not be configured on this deployment.
  }
  if (currentSession === undefined) setSession(googleSession);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!hasRequestedSession) {
    hasRequestedSession = true;
    void restoreSession();
  }
  return () => { listeners.delete(listener); };
}

function getUser() {
  return currentSession === undefined ? undefined : currentSession?.user ?? null;
}

export function useAccountUser() {
  return useSyncExternalStore(subscribe, getUser, getUser);
}

export function useAuthSession() {
  const user = useAccountUser();
  return user ? { user } : null;
}
