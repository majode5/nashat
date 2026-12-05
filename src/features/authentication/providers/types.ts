/**
 * Authentication provider contract.
 *
 * The rest of the application never talks to Supabase Auth (or the local
 * development provider) directly; services depend on this interface only.
 * Implementations read and write the session cookie through Next.js
 * `cookies()`, so mutating methods must run in a Server Action or Route Handler.
 */
export type AuthProviderKind = "supabase" | "local";

export interface AuthSession {
  readonly userId: string;
  /** Unix seconds when a password-reset link signed this session in (if it did). */
  readonly recoveredAt?: number;
}

/** Data stored with the login and used to provision the application account. */
export interface SignUpMetadata {
  readonly full_name: string;
  readonly role: "parent" | "instructor";
  readonly phone?: string;
  readonly location_slug?: string;
  readonly instructor_kind?: "individual" | "center";
  readonly display_name?: string;
}

export type SignUpResult =
  /** Signed in immediately. */
  | { readonly kind: "signed_in"; readonly userId: string }
  /** E-mail confirmation pending (also returned for already-registered e-mails when the provider hides them). */
  | { readonly kind: "confirmation_required" }
  | { readonly kind: "email_taken" };

export type SignInResult =
  | { readonly kind: "signed_in"; readonly userId: string }
  | { readonly kind: "invalid_credentials" }
  | { readonly kind: "email_not_confirmed" };

export type PasswordUpdateResult =
  { readonly kind: "updated" } | { readonly kind: "same_password" } | { readonly kind: "weak_password" };

/** Parameters of a link opened from an e-mail (`/auth/callback?...`). */
export interface AuthCallbackParams {
  readonly code?: string;
  readonly tokenHash?: string;
  readonly type?: string;
}

export interface AuthProvider {
  readonly kind: AuthProviderKind;
  /** Whether e-mails are printed to the server console instead of being sent. */
  readonly printsEmails: boolean;

  /** The verified session of the current request, or null. Safe in Server Components. */
  getSession(): Promise<AuthSession | null>;

  signUp(input: {
    email: string;
    password: string;
    metadata: SignUpMetadata;
    redirectTo: string;
  }): Promise<SignUpResult>;
  signIn(input: { email: string; password: string }): Promise<SignInResult>;
  signOut(): Promise<void>;

  /** Sends a reset link when the e-mail is registered; silent otherwise (no account enumeration). */
  sendPasswordReset(input: { email: string; redirectTo: string }): Promise<void>;
  /** Sets a new password for the signed-in user of this request. */
  updatePassword(input: { userId: string; password: string }): Promise<PasswordUpdateResult>;
  /** Checks a password without changing the current session. */
  verifyPassword(input: { userId: string; email: string; password: string }): Promise<boolean>;

  /** Completes an e-mail link (confirmation or recovery) and signs the user in. */
  completeCallback(params: AuthCallbackParams): Promise<{ readonly ok: boolean }>;
}
