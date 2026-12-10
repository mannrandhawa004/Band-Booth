import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  createDefaultFooterConfig,
  validateFooterConfig,
  validatePreset,
} from "../shared/footer-data.js";

const COOKIE = "band_booth_session";
const MAX_BODY = 128 * 1024;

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
    throw new RequestError(415, "Send this request as JSON.");
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > MAX_BODY) throw new RequestError(413, "This configuration is too large.");
    chunks.push(chunk);
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error();
    return data;
  } catch {
    throw new RequestError(400, "The request data is invalid.");
  }
}

function rowToConfig(row) {
  let critters;
  try {
    critters = JSON.parse(row.critters);
  } catch {
    critters = createDefaultFooterConfig().critters;
  }
  return {
    slug: row.slug,
    wordmark: row.wordmark,
    name: row.name,
    tagline: row.tagline,
    dropLabel: row.drop_label,
    gravity: row.gravity,
    bounce: row.bounce,
    wind: row.wind,
    density: row.density,
    sound: Boolean(row.sound),
    curve: Boolean(row.curve),
    idleHops: Boolean(row.idle_hops),
    critters,
    updatedBy: row.updated_by ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

export function createFooterHandler({
  databasePath = process.env.AUTH_DB_PATH || resolve(".data", "accounts.sqlite"),
  adminEmails = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
} = {}) {
  if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true });
  const db = new DatabaseSync(databasePath);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS footer_configs (
      slug TEXT PRIMARY KEY,
      wordmark TEXT NOT NULL,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      drop_label TEXT NOT NULL,
      gravity INTEGER NOT NULL,
      bounce REAL NOT NULL,
      wind REAL NOT NULL,
      density REAL NOT NULL,
      sound INTEGER NOT NULL,
      curve INTEGER NOT NULL,
      idle_hops INTEGER NOT NULL,
      critters TEXT NOT NULL,
      updated_by TEXT,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS footer_presets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      critters TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_users (
      user_id INTEGER PRIMARY KEY
    );
  `);

  const findConfig = db.prepare("SELECT * FROM footer_configs WHERE slug = ?");
  const upsertConfig = db.prepare(`
    INSERT INTO footer_configs
      (slug, wordmark, name, tagline, drop_label, gravity, bounce, wind, density, sound, curve, idle_hops, critters, updated_by, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      wordmark = excluded.wordmark,
      name = excluded.name,
      tagline = excluded.tagline,
      drop_label = excluded.drop_label,
      gravity = excluded.gravity,
      bounce = excluded.bounce,
      wind = excluded.wind,
      density = excluded.density,
      sound = excluded.sound,
      curve = excluded.curve,
      idle_hops = excluded.idle_hops,
      critters = excluded.critters,
      updated_by = excluded.updated_by,
      updated_at = excluded.updated_at
  `);
  const deleteConfig = db.prepare("DELETE FROM footer_configs WHERE slug = ?");
  const listPresets = db.prepare("SELECT * FROM footer_presets ORDER BY created_at DESC, id DESC");
  const insertPreset = db.prepare("INSERT INTO footer_presets (title, critters, created_at) VALUES (?, ?, ?) RETURNING *");
  const findPreset = db.prepare("SELECT * FROM footer_presets WHERE id = ?");
  const deletePreset = db.prepare("DELETE FROM footer_presets WHERE id = ?");
  const findSession = db.prepare(`
    SELECT users.id, users.name, users.email
    FROM sessions JOIN users ON sessions.user_id = users.id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `);
  const findAdmin = db.prepare("SELECT 1 FROM admin_users WHERE user_id = ?");

  function currentUser(request) {
    const token = request.headers.cookie?.match(/(?:^|;\s*)band_booth_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    if (!token) return null;
    const row = findSession.get(createHash("sha256").update(token).digest("hex"), Date.now());
    return row ? { id: row.id, name: row.name, email: row.email } : null;
  }

  function requireAdmin(request) {
    const user = currentUser(request);
    if (!user) throw new RequestError(401, "Sign in to manage the footer.");
    const isAdmin = Boolean(findAdmin.get(user.id))
      || adminEmails.includes(user.email.toLowerCase());
    if (!isAdmin) {
      throw new RequestError(403, "This account does not have admin access.");
    }
    return user;
  }

  function presetRow(row) {
    let critters;
    try {
      critters = JSON.parse(row.critters);
    } catch {
      critters = [];
    }
    return { id: row.id, title: row.title, critters, createdAt: row.created_at };
  }

  function saveConfig(input, user) {
    const result = validateFooterConfig({
      ...input,
      updatedBy: user.email,
      updatedAt: new Date().toISOString(),
    });
    if (!result.ok) throw new RequestError(400, result.errors.join(" "));
    const config = result.value;
    upsertConfig.run(
      config.slug,
      config.wordmark,
      config.name,
      config.tagline,
      config.dropLabel,
      config.gravity,
      config.bounce,
      config.wind,
      config.density,
      config.sound ? 1 : 0,
      config.curve ? 1 : 0,
      config.idleHops ? 1 : 0,
      JSON.stringify(config.critters),
      config.updatedBy,
      config.updatedAt,
    );
    return rowToConfig(findConfig.get(config.slug));
  }

  return async function footerHandler(request, response, next) {
    const url = new URL(request.url ?? "/", "http://localhost");
    const path = url.pathname;

    if (path === "/api/footer" && request.method === "GET") {
      const slug = url.searchParams.get("slug") || "site";
      const row = findConfig.get(slug);
      return json(response, 200, { config: row ? rowToConfig(row) : createDefaultFooterConfig() });
    }

    if (!path.startsWith("/api/admin/footer")) return next();

    try {
      const user = requireAdmin(request);
      const action = path.slice("/api/admin/footer".length);

      if (action === "" || action === "/config") {
        if (request.method === "GET") {
          const row = findConfig.get("site");
          return json(response, 200, { config: row ? rowToConfig(row) : createDefaultFooterConfig() });
        }
        if (request.method === "PUT") {
          const body = await readJson(request);
          return json(response, 200, { config: saveConfig(body, user) });
        }
        response.setHeader("Allow", "GET, PUT");
        return json(response, 405, { message: "This request method is not supported." });
      }

      if (action === "/reset" && request.method === "POST") {
        deleteConfig.run("site");
        return json(response, 200, { config: createDefaultFooterConfig() });
      }

      if (action === "/presets") {
        if (request.method === "GET") {
          return json(response, 200, { presets: listPresets.all().map(presetRow) });
        }
        if (request.method === "POST") {
          const body = await readJson(request);
          const result = validatePreset(body);
          if (!result.ok) throw new RequestError(400, result.errors.join(" "));
          const row = insertPreset.get(result.value.title, JSON.stringify(result.value.critters), new Date().toISOString());
          return json(response, 201, { preset: presetRow(row) });
        }
        response.setHeader("Allow", "GET, POST");
        return json(response, 405, { message: "This request method is not supported." });
      }

      const presetMatch = action.match(/^\/presets\/(\d+)$/);
      if (presetMatch && request.method === "DELETE") {
        const id = Number(presetMatch[1]);
        const row = findPreset.get(id);
        if (!row) throw new RequestError(404, "That preset no longer exists.");
        deletePreset.run(id);
        return json(response, 200, { deleted: id });
      }

      return json(response, 404, { message: "Footer endpoint not found." });
    } catch (error) {
      if (error instanceof RequestError) return json(response, error.status, { message: error.message });
      console.error("Footer request failed", error);
      return json(response, 500, { message: "The footer service is unavailable. Please try again." });
    }
  };
}
