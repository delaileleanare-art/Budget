/* ──────────────────────────────────────────────
   App configuration
   Fill these in to turn on sign-in and cloud sync.
   Both values are safe to publish: the publishable
   key only allows what the database's Row Level
   Security policies allow (each user sees only
   their own data).
   Leave them empty and the app runs on this
   device only, using the browser's storage.
   ────────────────────────────────────────────── */
window.BUDGET_CONFIG = {
  SUPABASE_URL: "",
  SUPABASE_PUBLISHABLE_KEY: "",
  CURRENCY: "FJD",
  LOCALE: "en-FJ",
};
