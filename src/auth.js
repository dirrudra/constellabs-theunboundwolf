import { loadRuntimeConfig } from "./config.js";

let authState = null;

/**
 * Lazily loads the runtime config and, when Supabase public keys are present,
 * the Supabase browser client. Only the public anon key is ever used here.
 */
export async function getAuth() {
  if (authState) return authState;

  const config = await loadRuntimeConfig();
  const configured = Boolean(config.supabaseUrl && config.supabaseAnonKey);

  if (!configured) {
    authState = { configured: false, client: null, config };
    return authState;
  }

  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  authState = { configured: true, client, config };
  return authState;
}
