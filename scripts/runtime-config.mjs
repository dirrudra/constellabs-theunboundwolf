import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_CONFIG_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "public",
  "config.json",
);

/**
 * The only environment variables allowed to override the public runtime config.
 * Values are public by design and end up in the served /config.json.
 */
export const PUBLIC_ENV_KEYS = Object.freeze({
  PUBLIC_SUPABASE_URL: "supabaseUrl",
  PUBLIC_SUPABASE_ANON_KEY: "supabaseAnonKey",
  PUBLIC_WHATSAPP_INVITE_URL: "whatsappInviteUrl",
});

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function describeJwtRole(key) {
  const parts = key.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8"),
    );
    return typeof payload.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
}

function collectStrings(value, keyPath, out) {
  if (typeof value === "string") {
    out.push([keyPath, value]);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      collectStrings(item, `${keyPath}[${index}]`, out),
    );
    return;
  }
  if (isPlainObject(value)) {
    for (const [key, item] of Object.entries(value)) {
      collectStrings(item, keyPath ? `${keyPath}.${key}` : key, out);
    }
  }
}

export function validateRuntimeConfig(config) {
  if (!isPlainObject(config)) {
    throw new Error("config must be a JSON object");
  }

  const strings = [];
  collectStrings(config, "", strings);
  for (const [keyPath, value] of strings) {
    if (/sb_secret_/i.test(value)) {
      throw new Error(`${keyPath} contains a Supabase secret key`);
    }
    if (/service_role/i.test(value)) {
      throw new Error(`${keyPath} looks like a service_role credential`);
    }
  }

  if (typeof config.supabaseUrl !== "string" || config.supabaseUrl.trim() === "") {
    throw new Error("supabaseUrl is required");
  }
  if (!isHttpsUrl(config.supabaseUrl.trim())) {
    throw new Error("supabaseUrl must be an https:// URL");
  }

  if (
    typeof config.supabaseAnonKey !== "string" ||
    config.supabaseAnonKey.trim() === ""
  ) {
    throw new Error("supabaseAnonKey is required");
  }

  const anonKey = config.supabaseAnonKey.trim();
  if (anonKey.startsWith("sb_publishable_")) {
    // Publishable key: public by design.
  } else {
    const role = describeJwtRole(anonKey);
    if (role !== "anon") {
      throw new Error(
        "supabaseAnonKey must be an sb_publishable_ key or a legacy anon JWT",
      );
    }
  }

  if (
    config.whatsappInviteUrl !== undefined &&
    config.whatsappInviteUrl !== null &&
    config.whatsappInviteUrl !== ""
  ) {
    if (
      typeof config.whatsappInviteUrl !== "string" ||
      !isHttpsUrl(config.whatsappInviteUrl)
    ) {
      throw new Error("whatsappInviteUrl must be empty or an https:// URL");
    }
  }

  if (config.features !== undefined) {
    if (!isPlainObject(config.features)) {
      throw new Error("features must be an object");
    }
    for (const key of ["joinEnabled", "galleryFromDb"]) {
      if (
        config.features[key] !== undefined &&
        typeof config.features[key] !== "boolean"
      ) {
        throw new Error(`features.${key} must be a boolean`);
      }
    }
  }

  return config;
}

export async function readRuntimeConfig(filePath = DEFAULT_CONFIG_PATH) {
  let raw;
  try {
    raw = await readFile(filePath, "utf8");
  } catch (error) {
    throw new Error(`cannot read ${filePath}: ${error.message}`);
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new Error(`invalid JSON in ${filePath}: ${error.message}`);
  }
  return parsed;
}

/**
 * Overlay allow-listed PUBLIC_* variables onto a copy of the config.
 * Returns the new config plus the names (never values) of applied variables.
 */
export function applyPublicEnv(config, env = process.env) {
  const next = structuredClone(config);
  const appliedKeys = [];

  for (const [envKey, configKey] of Object.entries(PUBLIC_ENV_KEYS)) {
    if (Object.prototype.hasOwnProperty.call(env, envKey) && env[envKey] !== undefined) {
      next[configKey] = env[envKey];
      appliedKeys.push(envKey);
    }
  }

  return { config: next, appliedKeys };
}

export async function writeRuntimeConfig(filePath, config) {
  validateRuntimeConfig(config);
  await writeFile(filePath, `${JSON.stringify(config, null, 2)}\n`, "utf8");
}
