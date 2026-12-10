import { useSyncExternalStore } from "react";

export type AuthMode = "signin" | "signup";

type AuthUser = {
  id: string | number;
  name: string;
  email: string;
  role?: "admin" | "customer";
};

type AuthCredentials = {
  name: string;
  email: string;
  password: string;
};

export class AuthError extends Error {}

const API_BASE = (import.meta.env.VITE_API_URL?.trim() || "/api").replace(/\/+$/, "");
const listeners = new Set<() => void>();
let currentUser: AuthUser | null | undefined;
let sessionVersion = 0;
let hasRequestedSession = false;

function setUser(user: AuthUser | null) {
  sessionVersion += 1;
  currentUser = user;
  listeners.forEach((listener) => listener());
}

async function requestAccount(action: string, body?: object): Promise<AuthUser | null> {
  let response: Response;
  let result: { user?: AuthUser | null; message?: string } | null;
  try {
    response = await fetch(`${API_BASE}/auth/${action}`, {
      method: body ? "POST" : "GET",
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    result = await response.json();
  } catch {
    throw new AuthError("We couldn't reach the account service. Please try again.");
  }

  if (!response.ok) {
    throw new AuthError(result?.message || "We couldn't complete that request. Please try again.");
  }
  if (!result || !("user" in result)) {
    throw new AuthError("The account service returned an unexpected response.");
  }
  return result.user ?? null;
}

export async function submitAuth(mode: AuthMode, { name, email, password }: AuthCredentials) {
  const credentials = { email: email.trim(), password };
  const user = await requestAccount(
    mode,
    mode === "signup" ? { name: name.trim(), ...credentials } : credentials,
  );
  if (!user) throw new AuthError("The account service did not start a session.");
  setUser(user);
  return user;
}

export async function signOutAuth() {
  await requestAccount("signout", {});
  setUser(null);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!hasRequestedSession) {
    hasRequestedSession = true;
    const version = sessionVersion;
    void requestAccount("session")
      .then((user) => {
        if (version === sessionVersion) setUser(user);
      })
      .catch(() => {
        if (version === sessionVersion) setUser(null);
      });
  }
  return () => { listeners.delete(listener); };
}

function getUser() {
  return currentUser;
}

export function useAccountUser() {
  return useSyncExternalStore(subscribe, getUser, getUser);
}

export function useAuthSession() {
  const user = useAccountUser();
  return user ? { user } : null;
}
