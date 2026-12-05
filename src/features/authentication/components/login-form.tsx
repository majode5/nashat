"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormAlert } from "@/components/shared";
import { Button, FormField, Input } from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, fieldValue, idleFormState } from "@/lib/forms";
import { signInAction } from "../actions/auth.actions";

export function LoginForm({ next }: { next?: string }) {
  const t = getMessages().auth;
  const [state, formAction, pending] = useActionState(signInAction, idleFormState);

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormAlert state={state} />
      {next && <input type="hidden" name="next" value={next} />}
      <FormField label={t.email} name="email" error={fieldError(state, "email")} required>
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
      <FormField label={t.password} name="password" error={fieldError(state, "password")} required>
        {(control) => <Input {...control} type="password" autoComplete="current-password" dir="ltr" />}
      </FormField>
      <div className="-mt-1 text-sm">
        <Link href="/forgot-password" className="font-medium text-primary-700 hover:underline">
          {t.forgotPasswordLink}
        </Link>
      </div>
      <Button type="submit" fullWidth isLoading={pending}>
        {t.loginSubmit}
      </Button>
    </form>
  );
}
