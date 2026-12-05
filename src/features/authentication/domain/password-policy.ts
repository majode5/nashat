/**
 * Password rules shared by sign-up, reset and change. Length is capped at 72
 * characters, the limit of Supabase Auth (bcrypt) — longer passwords would be
 * silently truncated there.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export type PasswordIssue = "too_short" | "too_long" | "composition";

/** Returns the first rule the password breaks, or `null` when it is acceptable. */
export function checkPassword(password: string): PasswordIssue | null {
  if (password.length < PASSWORD_MIN_LENGTH) return "too_short";
  if (password.length > PASSWORD_MAX_LENGTH) return "too_long";
  // At least one letter (any script) and one digit.
  if (!/\p{L}/u.test(password) || !/\p{Nd}/u.test(password)) return "composition";
  return null;
}
