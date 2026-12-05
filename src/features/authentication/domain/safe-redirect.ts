/**
 * Validates a post-login destination taken from the URL (`?next=`).
 * Only same-site absolute paths are allowed, so a crafted link can't send a
 * user to another website after signing in (open redirect).
 */
export function safeRedirectPath(value: unknown, fallback = "/account"): string {
  if (typeof value !== "string") return fallback;
  const path = value.trim();
  if (
    path.length === 0 ||
    path.length > 512 ||
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.includes("\\") ||
    // Control characters (e.g. "/\t/evil.com" is normalized to "//evil.com" by browsers).
    /[\u0000-\u001f\u007f]/.test(path)
  ) {
    return fallback;
  }
  // Never bounce back into the authentication pages themselves.
  if (/^\/(login|register|auth\/)/.test(path)) return fallback;
  return path;
}

/** `/login?next=…` for a protected path. */
export function loginHref(next?: string): string {
  const target = next ? safeRedirectPath(next, "") : "";
  return target ? `/login?next=${encodeURIComponent(target)}` : "/login";
}
