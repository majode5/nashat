/**
 * Client-safe public API of the authentication feature: types, pure rules
 * and UI components. Server Actions are imported by the components below.
 */
export type { AccountStatus, CurrentUser, SelfServiceRole, UserRole } from "./types";
export { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, checkPassword } from "./domain/password-policy";
export { loginHref, safeRedirectPath } from "./domain/safe-redirect";
export { hasRole, isSelfServiceRole } from "./domain/roles";
export { AuthCard } from "./components/auth-card";
export { LoginForm } from "./components/login-form";
export { RegisterForm, type RegisterFormProps } from "./components/register-form";
export { ChangePasswordForm, ForgotPasswordForm, ResetPasswordForm } from "./components/password-forms";
export { ProfileForm, type ProfileFormProps } from "./components/profile-form";
export { UserMenu } from "./components/user-menu";
export { signOutAction } from "./actions/auth.actions";
