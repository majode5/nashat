"use client";

import { useActionState, useState, type ReactNode } from "react";
import { Button, FormField, Input, type ButtonProps } from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, idleFormState } from "@/lib/forms";
import { instructorBookingAction } from "../actions/bookings.actions";

const t = getMessages().bookings.instructor.actions;

export interface BookingCommandFormProps {
  bookingId: string;
  command: "confirm" | "reject" | "cancel" | "record_payment";
  label: string;
  question: string;
  variant?: ButtonProps["variant"];
  icon?: ReactNode;
  /** Ask for a reason shown to the parent (reject / cancel). */
  withReason?: boolean;
  /** Ask for the refund amount (cancel of a booking paid online). Formatted maximum. */
  refundMax?: string;
  returnTo: string;
}

/** One instructor decision on a booking, with a confirmation step. */
export function BookingCommandForm({
  bookingId,
  command,
  label,
  question,
  variant = "outline",
  icon,
  withReason = false,
  refundMax,
  returnTo,
}: BookingCommandFormProps) {
  const [state, formAction, pending] = useActionState(instructorBookingAction, idleFormState);
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <Button type="button" size="sm" variant={variant} startIcon={icon} onClick={() => setOpen(true)}>
        {label}
      </Button>
    );
  }

  return (
    <form action={formAction} className="grid basis-full gap-3 rounded-lg bg-neutral-50 p-3" noValidate>
      <input type="hidden" name="bookingId" value={bookingId} />
      <input type="hidden" name="command" value={command} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <p className="text-sm font-medium">{question}</p>
      {withReason && (
        <FormField label={t.reason} error={fieldError(state, "reason")}>
          {(control) => <Input {...control} name="reason" maxLength={1000} />}
        </FormField>
      )}
      {refundMax && (
        <FormField label={t.refund} hint={t.refundHint(refundMax)} error={fieldError(state, "refund")}>
          {(control) => (
            <Input {...control} name="refund" inputMode="decimal" dir="ltr" className="text-start sm:w-40" />
          )}
        </FormField>
      )}
      {state.status === "error" && state.message && !fieldError(state, "refund") && (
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
          {t.submit}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          {t.back}
        </Button>
      </div>
    </form>
  );
}
