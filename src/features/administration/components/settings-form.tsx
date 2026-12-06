"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/shared";
import { Button, Checkbox, FormField, Input } from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, idleFormState } from "@/lib/forms";
import { saveSettingsAction } from "../actions/admin.actions";
import { SETTING_FIELDS, type SettingField } from "../domain/admin";

const s = getMessages().admin.settings;
const GROUPS = ["billing", "trial", "courses", "bookings", "messaging"] as const;

/** All editable platform settings, grouped; saved together in one transaction. */
export function SettingsForm({ values }: { values: Readonly<Record<string, string>> }) {
  const [state, formAction, pending] = useActionState(saveSettingsAction, idleFormState);
  const current = (key: string) =>
    state.status === "error" ? (state.values?.[key] ?? "") : (values[key] ?? "");

  const control = (field: SettingField) => {
    const text = s.fields[field.key];
    if (field.kind === "boolean") {
      return (
        <Checkbox
          key={field.key}
          name={field.key}
          label={text.label}
          description={text.hint || undefined}
          defaultChecked={current(field.key) === "on"}
        />
      );
    }
    return (
      <FormField
        key={field.key}
        label={text.label}
        hint={text.hint || undefined}
        error={fieldError(state, field.key)}
      >
        {(props) => (
          <Input
            {...props}
            name={field.key}
            inputMode={field.kind === "percent" ? "decimal" : field.kind === "integer" ? "numeric" : "text"}
            dir="ltr"
            className="text-start sm:w-48"
            defaultValue={current(field.key)}
          />
        )}
      </FormField>
    );
  };

  return (
    <form action={formAction} className="grid gap-6" noValidate>
      <FormAlert state={state} />
      {GROUPS.map((group) => (
        <fieldset key={group} className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
          <legend className="px-1 text-base font-semibold">{s.groups[group]}</legend>
          {SETTING_FIELDS.filter((field) => field.group === group).map(control)}
        </fieldset>
      ))}
      <div>
        <Button type="submit" isLoading={pending}>
          {s.save}
        </Button>
      </div>
    </form>
  );
}
