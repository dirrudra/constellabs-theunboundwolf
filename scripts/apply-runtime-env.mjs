#!/usr/bin/env node
/**
 * Post-build runtime config overlay.
 *
 * Usage:
 *   node scripts/apply-runtime-env.mjs [path/to/config.json]
 *
 * Reads allow-listed PUBLIC_* variables from the process environment (for
 * example from Vercel's pulled .vercel/.env.production.local via Node's
 * --env-file flag), overlays them onto the built config.json, validates the
 * result, and writes it back. With no matching variables it leaves the file
 * untouched.
 */
import path from "node:path";
import {
  applyPublicEnv,
  readRuntimeConfig,
  validateRuntimeConfig,
  writeRuntimeConfig,
} from "./runtime-config.mjs";

const target = path.resolve(
  process.cwd(),
  process.argv[2] ?? path.join("dist", "config.json"),
);
const displayPath = path.relative(process.cwd(), target) || target;

try {
  const base = validateRuntimeConfig(await readRuntimeConfig(target));
  const { config, appliedKeys } = applyPublicEnv(base, process.env);

  if (appliedKeys.length === 0) {
    console.log(
      `Runtime config unchanged (no PUBLIC_* overrides set): ${displayPath}`,
    );
  } else {
    await writeRuntimeConfig(target, config);
    console.log(
      `Runtime config updated from ${appliedKeys.join(", ")}: ${displayPath}`,
    );
  }
} catch (error) {
  console.error(`Runtime config overlay failed: ${error.message}`);
  process.exit(1);
}
