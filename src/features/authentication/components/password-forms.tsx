"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/shared";
import { Alert, Button, FormField, Input } from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, fieldValue, idleFormState } from "@/lib/forms";
import {
  changePasswordAction,
  requestPasswordResetAction,
  resetPasswordAction,
} from "../actions/auth.actions";
import { PASSWORD_MIN_LENGTH } from "../domain/password-policy";

const t = getMessages();

function NewPasswordFields({ state }: { state: Parameters<typeof fieldError>[0] }) {
  return (
    <>
      <FormField
        label={t.auth.newPassword}
        name="password"
        hint={t.auth.passwordHint(PASSWORD_MIN_LENGTH)}
        error={fieldError(state, "password")}
        required
      >
        {(control) => <Input {...control} type="password" autoComplete="new-password" dir="ltr" />}
      </FormField>
      <FormField
        label={t.auth.confirmPassword}
        name="passwordConfirm"
        error={fieldError(state, "passwordConfirm")}
        required
      >
        {(control) => <Input {...control} type="password" autoComplete="new-password" dir="ltr" />}
      </FormField>
    </>
  );
}

/** "Forgot password": asks for the e-mail and always answers the same way. */
export function ForgotPasswordForm({ printsEmails }: { printsEmails: boolean }) {
  const [state, formAction, pending] = useActionState(requestPasswordResetAction, idleFormState);

  if (state.status === "success") {
    return (
      <div className="grid gap-3">
        <FormAlert state={state} />
        {printsEmails && <Alert tone="warning">{t.auth.localEmailNotice}</Alert>}
      </div>
    );
  }

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormAlert state={state} />
      <FormField label={t.auth.email} name="email" error={fieldError(state, "email")} required>
        {(control) => (
          <Input
            {...control}
            type="email"
            inputMode="email"
            autoComplete="email"
            dir="ltr"
            defaultValue={fieldValue(state, "email")}
          />
        )}
      </FormField>
      <Button type="submit" fullWidth isLoading={pending}>
        {t.auth.forgotSubmit}
      </Button>
    </form>
  );
}

/** New password after opening a reset link (recovery session). */
export function ResetPasswordForm() {
  const [state, formAction, pending] = useActionState(resetPasswordAction, idleFormState);
  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormAlert state={state} />
      <NewPasswordFields state={state} />
      <Button type="submit" fullWidth isLoading={pending}>
        {t.auth.resetSubmit}
      </Button>
    </form>
  );
}

/** Password change for a signed-in user (asks for the current password). */
export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(changePasswordAction, idleFormState);
  return (
    <form action={formAction} className="grid max-w-md gap-4" noValidate>
      <FormAlert state={state} />
      <FormField
        label={t.account.security.currentPassword}
        name="currentPassword"
        error={fieldError(state, "currentPassword")}
        required
      >
        {(control) => <Input {...control} type="password" autoComplete="current-password" dir="ltr" />}
      </FormField>
      <NewPasswordFields state={state} />
      <div>
        <Button type="submit" isLoading={pending}>
          {t.account.security.submit}
        </Button>
      </div>
    </form>
  );
}
