"use client";

import { useActionState, useState, type ReactNode } from "react";
import { Button, FormField, Input, Textarea, type ButtonProps } from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, idleFormState, type FormState } from "@/lib/forms";

const t = getMessages().admin.common;

type ExtraField = "reason" | "reasonOptional" | "reference" | "notes" | "amount" | "refund";

export interface AdminCommandFormProps {
  /** Server Action receiving the form (with hidden fields + the extra fields). */
  action: (previous: FormState, formData: FormData) => Promise<FormState>;
  hidden: Record<string, string>;
  label: string;
  question: string;
  variant?: ButtonProps["variant"];
  icon?: ReactNode;
  fields?: readonly ExtraField[];
  /** Labels/hints for amount-like fields. */
  labels?: Partial<Record<ExtraField, string>>;
  hints?: Partial<Record<ExtraField, string>>;
}

/**
 * One administrative decision: a button that opens a confirmation step with
 * the fields the decision needs (reason, reference, amount…). The Server
 * Action redirects with ?done= on success; errors stay in the form.
 */
export function AdminCommandForm({
  action,
  hidden,
  label,
  question,
  variant = "outline",
  icon,
  fields = [],
  labels = {},
  hints = {},
}: AdminCommandFormProps) {
  const [state, formAction, pending] = useActionState(action, idleFormState);
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <Button type="button" size="sm" variant={variant} startIcon={icon} onClick={() => setOpen(true)}>
        {label}
      </Button>
    );
  }

  const value = (name: string) => (state.status === "error" ? state.values?.[name] : undefined);
  const known = new Set(fields.map((f) => (f === "reasonOptional" ? "reason" : f)));
  const otherError =
    state.status === "error" && state.message && ![...known].some((name) => fieldError(state, name));

  return (
    <form action={formAction} className="grid basis-full gap-3 rounded-lg bg-neutral-50 p-3" noValidate>
      {Object.entries(hidden).map(([name, val]) => (
        <input key={name} type="hidden" name={name} value={val} />
      ))}
      <p className="text-sm font-medium">{question}</p>
      {fields.includes("reason") || fields.includes("reasonOptional") ? (
        <FormField
          label={labels.reason ?? t.reason}
          hint={hints.reason ?? t.reasonHint}
          error={fieldError(state, "reason")}
          required={fields.includes("reason")}
        >
          {(control) => (
            <Textarea {...control} name="reason" rows={2} maxLength={1000} defaultValue={value("reason")} />
          )}
        </FormField>
      ) : null}
      {fields.includes("amount") && (
        <FormField label={labels.amount} hint={hints.amount} error={fieldError(state, "amount")} required>
          {(control) => (
            <Input
              {...control}
              name="amount"
              inputMode="decimal"
              dir="ltr"
              className="text-start sm:w-40"
              defaultValue={value("amount")}
            />
          )}
        </FormField>
      )}
      {fields.includes("refund") && (
        <FormField label={labels.refund} hint={hints.refund} error={fieldError(state, "refund")}>
          {(control) => (
            <Input
              {...control}
              name="refund"
              inputMode="decimal"
              dir="ltr"
              className="text-start sm:w-40"
              defaultValue={value("refund")}
            />
          )}
        </FormField>
      )}
      {fields.includes("reference") && (
        <FormField
          label={labels.reference}
          hint={hints.reference}
          error={fieldError(state, "reference")}
          required
        >
          {(control) => (
            <Input {...control} name="reference" maxLength={200} defaultValue={value("reference")} />
          )}
        </FormField>
      )}
      {fields.includes("notes") && (
        <FormField label={labels.notes} error={fieldError(state, "notes")}>
          {(control) => <Input {...control} name="notes" maxLength={1000} defaultValue={value("notes")} />}
        </FormField>
      )}
      {otherError && (
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          size="sm"
          variant={variant === "danger" ? "danger" : "primary"}
          isLoading={pending}
        >
          {t.confirm}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          {t.cancel}
        </Button>
      </div>
    </form>
  );
}
