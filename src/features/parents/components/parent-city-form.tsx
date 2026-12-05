"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/shared";
import { Button, FormField, Select, type SelectOption } from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, fieldValue, idleFormState } from "@/lib/forms";
import { updateParentCityAction } from "../actions/parents.actions";

/** The parent's home town (used to suggest nearby courses). */
export function ParentCityForm({
  cities,
  citySlug,
}: {
  cities: readonly SelectOption[];
  citySlug: string | null;
}) {
  const t = getMessages();
  const [state, formAction, pending] = useActionState(updateParentCityAction, idleFormState);
  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormAlert state={state} />
      <FormField label={t.account.profile.city} name="city" error={fieldError(state, "city")}>
        {(control) => (
          <Select
            {...control}
            options={cities}
            placeholder={t.auth.chooseCity}
            defaultValue={fieldValue(state, "city", citySlug ?? "")}
          />
        )}
      </FormField>
      <div>
        <Button type="submit" variant="outline" isLoading={pending}>
          {t.account.save}
        </Button>
      </div>
    </form>
  );
}
