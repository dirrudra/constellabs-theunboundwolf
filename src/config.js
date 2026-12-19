const fallbackConfig = {
  supabaseUrl: "",
  supabaseAnonKey: "",
  whatsappInviteUrl: "",
  features: {
    joinEnabled: true,
    galleryFromDb: true,
  },
};

let configPromise = null;

/**
 * Public runtime configuration, fetched after build.
 * This keeps the frontend free of build-time env files: only the public
 * Supabase URL + anon key (and public club links) ever live here.
 */
export function loadRuntimeConfig() {
  if (!configPromise) {
    configPromise = fetch("/config.json", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => ({
        ...fallbackConfig,
        ...(data || {}),
        features: {
          ...fallbackConfig.features,
          ...((data && data.features) || {}),
        },
      }))
      .catch(() => fallbackConfig);
  }
  return configPromise;
}
