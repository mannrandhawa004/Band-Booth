import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";
import { createGoogleFlow } from "./google.mjs";

const hashPassword = promisify(scrypt);
const SESSION_DURATION = 60 * 60 * 24 * 7;
const COOKIE = "band_booth_session";
const dummySalt = randomBytes(16).toString("hex");
const dummyHash = Buffer.alloc(64);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(response, status, data) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(data));
}

async function readJson(request) {
  if (request.headers["content-type"]?.split(";")[0].trim() !== "application/json") {
    throw new RequestError(415, "Send the form as JSON.");
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 8192) throw new RequestError(413, "The form is too large.");
    chunks.push(chunk);
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error();
    return data;
  } catch {
    throw new RequestError(400, "The form data is invalid.");
  }
}

function cookieDigest(request) {
  const token = request.headers.cookie?.match(/(?:^|;\s*)band_booth_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  return token ? digest(token) : null;
}

function digest(token) {
  return createHash("sha256").update(token).digest("hex");
}

function openAccountDatabase(databasePath) {
  if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true });
  const db = new DatabaseSync(databasePath);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL,
      password_hash BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_users (
      user_id INTEGER PRIMARY KEY REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS google_identities (
      subject TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id),
      expires_at INTEGER NOT NULL
    );
  `);


  return db;
}

export async function createAdminAccount({ email, password, databasePath = defaultDatabasePath() }) {
  const address = email?.trim().toLowerCase();
  if (!address || !emailPattern.test(address) || address.length > 254 ||
      !password || password.length < 12 || password.length > 256) {
    throw new Error("Set ADMIN_EMAIL and an ADMIN_PASSWORD between 12 and 256 characters.");
  }
  const salt = randomBytes(16).toString("hex");
  const passwordHash = await hashPassword(password, salt, 64);
  const db = openAccountDatabase(databasePath);
  try {
    db.exec("BEGIN IMMEDIATE");
    const user = db.prepare("INSERT INTO users (name, email, salt, password_hash) VALUES (?, ?, ?, ?) ON CONFLICT (email) DO NOTHING RETURNING id").get("Studio Admin", address, salt, passwordHash);
    if (!user) throw new Error("That email already has an account. Use a dedicated admin email.");
    db.prepare("INSERT INTO admin_users (user_id) VALUES (?)").run(user.id);
    db.exec("COMMIT");
  } finally {
    db.close();
  }
}

function defaultDatabasePath() {
  return process.env.AUTH_DB_PATH || resolve(".data", "accounts.sqlite");
}
export function createAuthHandler({
  databasePath = defaultDatabasePath(),
  secureCookies = process.env.NODE_ENV === "production",
  google = {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    redirectUri: process.env.GOOGLE_REDIRECT_URI,
  },
} = {}) {
  const db = openAccountDatabase(databasePath);
  const insertUser = db.prepare(`
    INSERT INTO users (name, email, salt, password_hash)
    VALUES (?, ?, ?, ?) ON CONFLICT (email) DO NOTHING RETURNING id, name, email
  `);
  const findAdmin = db.prepare("SELECT 1 FROM admin_users WHERE user_id = ?");
  function publicUser({ id, name, email }) {
    return { id, name, email, role: findAdmin.get(id) ? "admin" : "customer" };
  }
  const findUser = db.prepare("SELECT * FROM users WHERE email = ?");
  const findGoogleUser = db.prepare(`
    SELECT users.id, users.name, users.email
    FROM google_identities JOIN users ON google_identities.user_id = users.id
    WHERE subject = ?
  `);
  const hasGoogleIdentity = db.prepare("SELECT 1 FROM google_identities WHERE user_id = ?");
  const insertGoogleIdentity = db.prepare("INSERT INTO google_identities (subject, user_id) VALUES (?, ?)");
  const insertSession = db.prepare("INSERT INTO sessions VALUES (?, ?, ?)");
  const deleteSession = db.prepare("DELETE FROM sessions WHERE token_hash = ?");
  const deleteExpired = db.prepare("DELETE FROM sessions WHERE expires_at <= ?");
  const findSession = db.prepare(`
    SELECT users.id, users.name, users.email
    FROM sessions JOIN users ON sessions.user_id = users.id
    WHERE token_hash = ? AND expires_at > ?
  `);
  const cookie = (value, age) =>
    `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secureCookies ? "; Secure" : ""}`;

  const googleFlow = createGoogleFlow(google, secureCookies);

  function startSession(previousSession, resolveUser) {
    const token = randomBytes(32).toString("hex");
    const now = Date.now();
    db.exec("BEGIN IMMEDIATE");
    try {
      const user = resolveUser();
      if (user) {
        deleteExpired.run(now);
        insertSession.run(digest(token), user.id, now + SESSION_DURATION * 1000);
        if (previousSession) deleteSession.run(previousSession);
      }
      db.exec("COMMIT");
      return user ? { user, cookie: cookie(token, SESSION_DURATION) } : null;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  const attempts = new Map();
  let resetAttemptsAt = 0;
  let activeHashes = 0;

  return async function auth(request, response, next) {
    const path = request.url?.split("?")[0];
    if (!path?.startsWith("/api/auth/")) return next();

    try {
      const action = path.slice("/api/auth/".length);
      const currentSession = cookieDigest(request);
      if (action === "google" || action === "google/callback") {
        if (request.method !== "GET") {
          response.setHeader("Allow", "GET");
          return json(response, 405, { message: "This request method is not supported." });
        }
        return await googleFlow(request, response, action, ({ subject, email, name }) =>
          startSession(currentSession, () => {
            const existing = findGoogleUser.get(subject);
            if (existing) return existing;
            const user = insertUser.get(name, email, "", dummyHash);
            if (user) insertGoogleIdentity.run(subject, user.id);
            return user;
          })?.cookie,
        );
      }
      if (action === "google/session" && request.method === "GET") {
        const user = currentSession ? findSession.get(currentSession, Date.now()) : null;
        return json(response, 200, {
          user: user && hasGoogleIdentity.get(user.id) ? { ...user, role: "user" } : null,
        });
      }
      if (action === "session" && request.method === "GET") {
        const user = currentSession ? findSession.get(currentSession, Date.now()) : null;
        return json(response, 200, { user: user ? publicUser(user) : null });
      }
      if (!["signin", "signup", "signout", "session"].includes(action)) {
        return json(response, 404, { message: "Account endpoint not found." });
      }
      if (request.method !== "POST" || action === "session") {
        response.setHeader("Allow", action === "session" ? "GET" : "POST");
        return json(response, 405, { message: "This request method is not supported." });
      }

      const data = await readJson(request);
      if (action === "signout") {
        if (currentSession) deleteSession.run(currentSession);
        response.setHeader("Set-Cookie", cookie("", 0));
        return json(response, 200, { user: null });
      }

      const name = typeof data.name === "string" ? data.name.trim() : "";
      const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
      const password = typeof data.password === "string" ? data.password : "";
      if (!emailPattern.test(email) || email.length > 254) {
        throw new RequestError(400, "Enter a valid email address.");
      }
      if (password.length > 256 || password.length < (action === "signup" ? 8 : 1)) {
        throw new RequestError(400, action === "signup"
          ? "Use a password between 8 and 256 characters."
          : "Enter a valid password.");
      }
      if (action === "signup" && (name.length < 2 || name.length > 100)) {
        throw new RequestError(400, "Enter a name between 2 and 100 characters.");
      }

      const now = Date.now();
      if (now >= resetAttemptsAt) {
        attempts.clear();
        resetAttemptsAt = now + 60_000;
      }
      const source = request.socket.remoteAddress ?? "";
      const attemptKey = JSON.stringify([source, email]);
      const count = attempts.get(attemptKey) ?? 0;
      if (count >= 30 || attempts.size >= 10_000 || activeHashes >= 4) {
        response.setHeader("Retry-After", "60");
        throw new RequestError(429, "Too many attempts. Please wait a moment and try again.");
      }
      attempts.set(attemptKey, count + 1);

      const signingUp = action === "signup";
      const user = signingUp ? undefined : findUser.get(email);
      const salt = signingUp ? randomBytes(16).toString("hex") : (user?.salt || dummySalt);
      let passwordHash;
      activeHashes += 1;
      try {
        passwordHash = await hashPassword(password, salt, 64);
      } finally {
        activeHashes -= 1;
      }

      if (!signingUp) {
        const storedHash = user?.salt ? Buffer.from(user.password_hash) : dummyHash;
        if (!timingSafeEqual(storedHash, passwordHash) || !user?.salt) {
          throw new RequestError(401, "That email and password don't match our records.");
        }
      }

      const session = startSession(currentSession, () => {
        if (!signingUp) return user;
        const created = insertUser.get(name, email, salt, passwordHash);
        if (!created) throw new RequestError(409, "An account with this email already exists. Try signing in.");
        return created;
      });
      response.setHeader("Set-Cookie", session.cookie);
      return json(response, signingUp ? 201 : 200, { user: publicUser(session.user) });
    } catch (error) {
      if (error instanceof RequestError) return json(response, error.status, { message: error.message });
      console.error("Account request failed", error);
      return json(response, 500, { message: "The account service is unavailable. Please try again." });
    }
  };
}
