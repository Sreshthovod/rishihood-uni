/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Supabase project URL (public). Cloud features are off when unset. */
  readonly VITE_SUPABASE_URL?: string;
  /** Supabase anon key (public; row-level security protects data). */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
