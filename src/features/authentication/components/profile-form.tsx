"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/shared";
import { Button, FormField, Input } from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, fieldValue, idleFormState } from "@/lib/forms";
import { updateProfileAction } from "../actions/auth.actions";

export interface ProfileFormProps {
  fullName: string;
  email: string | null;
  /** Stored E.164 phone, shown in local format for editing. */
  phone: string | null;
}

const toLocalPhone = (phone: string | null) =>
  phone?.startsWith("+972") ? `0${phone.slice(4)}` : (phone ?? "");

export function ProfileForm({ fullName, email, phone }: ProfileFormProps) {
  const t = getMessages();
  const [state, formAction, pending] = useActionState(updateProfileAction, idleFormState);

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormAlert state={state} />
      <FormField label={t.auth.fullName} name="fullName" error={fieldError(state, "fullName")} required>
        {(control) => (
          <Input {...control} autoComplete="name" defaultValue={fieldValue(state, "fullName", fullName)} />
        )}
      </FormField>
      {/* Read-only: the login e-mail belongs to the auth provider. */}
      <div className="grid gap-1.5">
        <label htmlFor="account-email" className="text-sm font-medium text-ink">
          {t.auth.email}
        </label>
        <Input
          id="account-email"
          type="email"
          dir="ltr"
          value={email ?? ""}
          readOnly
          disabled
          aria-describedby="account-email-hint"
        />
        <p id="account-email-hint" className="text-sm text-ink-muted">
          {t.account.profile.emailHint}
        </p>
      </div>
      <FormField label={t.auth.phone} name="phone" hint={t.auth.phoneHint} error={fieldError(state, "phone")}>
        {(control) => (
          <Input
            {...control}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            dir="ltr"
            defaultValue={fieldValue(state, "phone", toLocalPhone(phone))}
          />
        )}
      </FormField>
      <div>
        <Button type="submit" isLoading={pending}>
          {t.account.save}
        </Button>
      </div>
    </form>
  );
}
