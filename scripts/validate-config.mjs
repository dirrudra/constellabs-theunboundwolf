#!/usr/bin/env node
import path from "node:path";
import {
  DEFAULT_CONFIG_PATH,
  readRuntimeConfig,
  validateRuntimeConfig,
} from "./runtime-config.mjs";

const target = process.argv[2]
  ? path.resolve(process.cwd(), process.argv[2])
  : DEFAULT_CONFIG_PATH;

try {
  const config = validateRuntimeConfig(await readRuntimeConfig(target));
  const displayPath = path.relative(process.cwd(), target) || target;
  console.log(
    `Runtime config OK: ${displayPath} (Supabase: ${config.supabaseUrl.trim()})`,
  );
} catch (error) {
  console.error(`Runtime config invalid: ${error.message}`);
  process.exit(1);
}
