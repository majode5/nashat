import { z } from "zod";
import { getMessages } from "@/i18n";
import { emailSchema, israeliPhoneSchema, requiredText, slugSchema } from "@/validators/common";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, checkPassword } from "../domain/password-policy";
import { SELF_SERVICE_ROLES } from "../domain/roles";

const t = getMessages();
const errors = t.auth.errors;

/** Empty form fields become `undefined`, so optional schemas apply. */
const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

/** New password, checked against the password policy (never trimmed). */
export const newPasswordSchema = z.string({ error: t.validation.required }).superRefine((password, ctx) => {
  const issue = checkPassword(password);
  if (issue === "too_short")
    ctx.addIssue({ code: "custom", message: errors.passwordTooShort(PASSWORD_MIN_LENGTH) });
  else if (issue === "too_long")
    ctx.addIssue({ code: "custom", message: errors.passwordTooLong(PASSWORD_MAX_LENGTH) });
  else if (issue === "composition") ctx.addIssue({ code: "custom", message: errors.passwordComposition });
});

/** Password typed to sign in (only bounded, so old passwords keep working). */
const existingPasswordSchema = z
  .string({ error: t.validation.required })
  .min(1, { error: t.validation.required })
  .max(PASSWORD_MAX_LENGTH, { error: errors.invalidCredentials });

const loginEmailSchema = z.preprocess(
  emptyToUndefined,
  z.string({ error: t.validation.required }).pipe(emailSchema),
);

const confirmed = <T extends { password: string; passwordConfirm: string }>(
  value: T,
  ctx: z.RefinementCtx,
) => {
  if (value.password !== value.passwordConfirm) {
    ctx.addIssue({ code: "custom", path: ["passwordConfirm"], message: errors.passwordsMismatch });
  }
};

export const signUpSchema = z
  .object({
    role: z.enum(SELF_SERVICE_ROLES, { error: t.validation.required }),
    fullName: requiredText(2, 120),
    email: loginEmailSchema,
    phone: z.preprocess(emptyToUndefined, israeliPhoneSchema.optional()),
    city: z.preprocess(emptyToUndefined, slugSchema.optional()),
    instructorKind: z.preprocess(emptyToUndefined, z.enum(["individual", "center"]).default("individual")),
    displayName: z.preprocess(emptyToUndefined, requiredText(2, 120).optional()),
    password: newPasswordSchema,
    passwordConfirm: z.string({ error: t.validation.required }),
  })
  .superRefine((value, ctx) => {
    confirmed(value, ctx);
    // Instructors are contacted by the platform during approval.
    if (value.role === "instructor" && !value.phone) {
      ctx.addIssue({ code: "custom", path: ["phone"], message: t.validation.required });
    }
  });
export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: loginEmailSchema,
  password: existingPasswordSchema,
});
export type SignInInput = z.infer<typeof signInSchema>;

export const passwordResetRequestSchema = z.object({ email: loginEmailSchema });

export const passwordResetSchema = z
  .object({ password: newPasswordSchema, passwordConfirm: z.string({ error: t.validation.required }) })
  .superRefine(confirmed);

export const passwordChangeSchema = z
  .object({
    currentPassword: existingPasswordSchema,
    password: newPasswordSchema,
    passwordConfirm: z.string({ error: t.validation.required }),
  })
  .superRefine(confirmed)
  .superRefine((value, ctx) => {
    if (value.currentPassword === value.password) {
      ctx.addIssue({ code: "custom", path: ["password"], message: errors.samePassword });
    }
  });

/** Own profile (name and phone). The e-mail belongs to the auth provider. */
export const profileUpdateSchema = z.object({
  fullName: requiredText(2, 120),
  phone: z.preprocess(emptyToUndefined, israeliPhoneSchema.optional()),
});
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
