/**
 * Content Security Policy (see docs/SECURITY.md). Scripts run only with the
 * per-request nonce (`'strict-dynamic'` lets them load the app's chunks), so
 * an injected <script> never executes. Inline style *attributes* stay allowed
 * (`'unsafe-inline'` in style-src): the UI uses a few (e.g. star widths) and
 * styles cannot run code.
 */
export interface CspOptions {
  nonce: string;
  /** Development: React needs eval for its error overlay and stack traces. */
  isDev: boolean;
  /** Supabase project URL (images from Storage, browser auth calls). */
  supabaseUrl?: string;
  /** Add `upgrade-insecure-requests` (HTTPS deployments). */
  upgradeInsecureRequests: boolean;
}

export function buildContentSecurityPolicy({
  nonce,
  isDev,
  supabaseUrl,
  upgradeInsecureRequests,
}: CspOptions): string {
  const supabase = supabaseUrl ? new URL(supabaseUrl).origin : null;
  const directives: [string, ...string[]][] = [
    ["default-src", "'self'"],
    ["script-src", "'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(isDev ? ["'unsafe-eval'"] : [])],
    ["style-src", "'self'", "'unsafe-inline'"],
    ["img-src", "'self'", "data:", "blob:", ...(supabase ? [supabase] : [])],
    ["font-src", "'self'"],
    ["connect-src", "'self'", ...(supabase ? [supabase, supabase.replace(/^https:/, "wss:")] : [])],
    ["object-src", "'none'"],
    ["base-uri", "'self'"],
    // A real payment provider with a hosted checkout must be added here.
    ["form-action", "'self'"],
    ["frame-ancestors", "'none'"],
  ];
  if (upgradeInsecureRequests) directives.push(["upgrade-insecure-requests"]);
  return directives.map((parts) => parts.join(" ")).join("; ");
}

/** A fresh, unguessable nonce (base64 of 16 random bytes). */
export function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}
