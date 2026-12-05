import "server-only";

/**
 * Server-only public API of the authentication feature.
 * Pages and other features use these functions; they never reach into the
 * providers or repositories directly.
 */
export { getCurrentUser, getSession, requireUser, type RequireUserOptions } from "./services/session.service";
export {
  AUTH_RATE_LIMITS,
  completeAuthCallback,
  demoLoginAvailable,
  emailsArePrinted,
  hasActiveRecoverySession,
} from "./services/auth.service";
export { getAuthProvider, resolveAuthProviderKind, type AuthProviderKind } from "./providers";
export { DEMO_ACCOUNTS, DEMO_PASSWORD } from "./domain/demo";
export { setMyPhone } from "./services/profile.service";
