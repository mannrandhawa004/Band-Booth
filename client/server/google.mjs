import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const CALLBACK_PATH = "/api/auth/google/callback";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const challenge = (value) => createHash("sha256").update(value).digest("base64url");

function redirect(response, location, cookies) {
  if (cookies) response.setHeader("Set-Cookie", cookies);
  response.writeHead(303, {
    Location: location,
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
  }).end();
}

function validateConfig({ clientId, clientSecret, redirectUri }, secureCookies) {
  if (!clientId || !clientSecret || !redirectUri) return null;
  try {
    const url = new URL(redirectUri);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    const allowedProtocol = url.protocol === "https:" || (!secureCookies && loopback && url.protocol === "http:");
    if (allowedProtocol && url.pathname === CALLBACK_PATH && !url.search && !url.hash && !url.username && !url.password) {
      return { clientId, clientSecret, redirectUri: url.href };
    }
  } catch {
    return null;
  }
  return null;
}

async function exchangeGoogleCode(config, code, verifier) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Google token exchange failed.");

  // The ID token is received only from Google's token endpoint over TLS.
  const { id_token: token } = await response.json();
  if (typeof token !== "string") throw new Error("Google returned no ID token.");
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[2]) throw new Error("Google returned a malformed ID token.");
  const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  const email = typeof claims.email === "string" ? claims.email.trim().toLowerCase() : "";
  if (
    !["https://accounts.google.com", "accounts.google.com"].includes(claims.iss) ||
    claims.aud !== config.clientId ||
    (claims.azp !== undefined && claims.azp !== config.clientId) ||
    !Number.isInteger(claims.exp) || claims.exp <= Date.now() / 1000 ||
    claims.nonce !== challenge("nonce:" + verifier) ||
    claims.email_verified !== true || !EMAIL.test(email) || email.length > 254 ||
    typeof claims.sub !== "string" || !claims.sub || claims.sub.length > 255
  ) {
    throw new Error("Google returned invalid identity claims.");
  }
  const name = typeof claims.name === "string" ? claims.name.trim().slice(0, 100) : "";
  return { subject: claims.sub, email, name: name || email.split("@")[0].slice(0, 100) };
}

export function createGoogleFlow(settings, secureCookies) {
  const config = validateConfig(settings, secureCookies);
  const cookieName = secureCookies ? "__Host-band_booth_google" : "band_booth_google";
  const cookie = (value, age) =>
    `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secureCookies ? "; Secure" : ""}`;
  const cookiePattern = new RegExp(`(?:^|;\\s*)${cookieName}=([a-f0-9]{64})\\.([a-f0-9]{64})(?:;|$)`);

  return async function google(request, response, action, createSession) {
    if (!config) return redirect(response, "/account?google=unavailable");

    if (action === "google") {
      const state = randomBytes(32).toString("hex");
      const verifier = randomBytes(32).toString("hex");
      const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      url.search = new URLSearchParams({
        client_id: config.clientId,
        redirect_uri: config.redirectUri,
        response_type: "code",
        scope: "openid email profile",
        state,
        nonce: challenge("nonce:" + verifier),
        code_challenge: challenge(verifier),
        code_challenge_method: "S256",
      }).toString();
      return redirect(response, url.href, cookie(state + "." + verifier, 600));
    }

    const clearCookie = cookie("", 0);
    const params = new URL(request.url, "http://localhost").searchParams;
    const [, storedState, verifier] = request.headers.cookie?.match(cookiePattern) ?? [];
    const state = params.get("state");
    if (!storedState || !state || !/^[a-f0-9]{64}$/.test(state)
        || !timingSafeEqual(Buffer.from(state), Buffer.from(storedState))) {
      return redirect(response, "/account?google=failed", clearCookie);
    }

    const error = params.get("error");
    const code = params.get("code");
    if (error || !code) {
      return redirect(response, error === "access_denied" ? "/account?google=cancelled" : "/account?google=failed", clearCookie);
    }

    try {
      const identity = await exchangeGoogleCode(config, code, verifier);
      const sessionCookie = createSession(identity);
      if (!sessionCookie) return redirect(response, "/account?google=existing", clearCookie);
      return redirect(response, "/account?google=success", [clearCookie, sessionCookie]);
    } catch {
      return redirect(response, "/account?google=failed", clearCookie);
    }
  };
}
