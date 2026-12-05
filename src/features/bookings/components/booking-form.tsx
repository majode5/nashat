"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { FormAlert } from "@/components/shared";
import { Button, Checkbox, FormField, Input, Textarea } from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, fieldValue, idleFormState } from "@/lib/forms";
import { cn } from "@/utils/cn";
import { formatPrice } from "@/utils/format";
import { createBookingAction } from "../actions/bookings.actions";
import { isOnlineOption, paymentSplit, type PaymentOption } from "../domain/booking";
import type { BookingFormData } from "../types";

const t = getMessages().bookings;

export interface BookingFormProps {
  data: BookingFormData;
  /** Generated on the server per page view: a double submit creates one booking. */
  idempotencyKey: string;
  addChildHref: string;
}

/** The parent's booking form: child, payment option, contact phone and consent. */
export function BookingForm({ data, idempotencyKey, addChildHref }: BookingFormProps) {
  const [state, formAction, pending] = useActionState(
    createBookingAction.bind(null, data.course.id),
    idleFormState,
  );
  const { availability } = data;
  const price = availability.priceAgorot ?? 0;
  const selectable = data.children.filter((child) => child.eligible && !child.alreadyBooked);
  const [childId, setChildId] = useState(() =>
    fieldValue(state, "childId", selectable.length === 1 ? selectable[0]!.id : ""),
  );
  const [option, setOption] = useState<PaymentOption>(() => {
    const previous = fieldValue(state, "option");
    return availability.options.find((o) => o === previous) ?? availability.options[0]!;
  });
  const split = paymentSplit(option, price, availability.depositAgorot);
  const online = isOnlineOption(option);

  return (
    <form action={formAction} className="grid gap-6" noValidate>
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <FormAlert state={state} />

      <fieldset className="grid gap-3">
        <legend className="mb-3 text-lg font-bold">{t.form.child}</legend>
        {data.children.length === 0 ? (
          <div className="grid gap-2 rounded-lg border border-dashed border-line-strong p-4 text-sm">
            <p>{t.form.noChildren}</p>
            <Link
              href={addChildHref}
              className="font-medium text-primary-700 underline-offset-4 hover:underline"
            >
              {t.form.addChild}
            </Link>
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {data.children.map((child) => {
              const disabled = !child.eligible || child.alreadyBooked;
              return (
                <label
                  key={child.id}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors",
                    childId === child.id ? "border-primary-600 bg-primary-50" : "border-line-strong",
                    disabled && "cursor-not-allowed opacity-60",
                  )}
                >
                  <input
                    type="radio"
                    name="childId"
                    value={child.id}
                    checked={childId === child.id}
                    disabled={disabled}
                    onChange={() => setChildId(child.id)}
                    className="mt-1 size-4 accent-primary-700"
                  />
                  <span className="grid gap-0.5">
                    <span className="font-medium">{child.firstName}</span>
                    <span className="text-sm text-ink-muted">
                      {child.alreadyBooked
                        ? t.form.alreadyBooked
                        : child.eligible
                          ? t.form.childAge(child.age)
                          : `${t.form.childAge(child.age)} — ${t.form.notEligible(data.course.minAge, data.course.maxAge)}`}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        )}
        {fieldError(state, "childId") && (
          <p role="alert" className="text-sm font-medium text-danger">
            {fieldError(state, "childId")}
          </p>
        )}
        {data.children.length > 0 && (
          <Link
            href={addChildHref}
            className="w-fit text-sm text-primary-700 underline-offset-4 hover:underline"
          >
            {t.form.addChild}
          </Link>
        )}
      </fieldset>

      <fieldset className="grid gap-3">
        <legend className="mb-3 text-lg font-bold">{t.form.payment}</legend>
        <div className="grid gap-2">
          {availability.options.map((value) => {
            const amounts = paymentSplit(value, price, availability.depositAgorot);
            const detail =
              value === "full_online"
                ? t.optionDetails.full_online(formatPrice(price))
                : value === "deposit_online"
                  ? t.optionDetails.deposit_online(
                      formatPrice(amounts.onlineAgorot),
                      formatPrice(amounts.offlineAgorot),
                    )
                  : t.optionDetails.cash(formatPrice(price));
            return (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors",
                  option === value ? "border-primary-600 bg-primary-50" : "border-line-strong",
                )}
              >
                <input
                  type="radio"
                  name="option"
                  value={value}
                  checked={option === value}
                  onChange={() => setOption(value)}
                  className="mt-1 size-4 accent-primary-700"
                />
                <span className="grid gap-0.5">
                  <span className="font-medium">{t.options[value]}</span>
                  <span className="text-sm text-ink-muted">{detail}</span>
                </span>
              </label>
            );
          })}
        </div>
        {fieldError(state, "option") && (
          <p role="alert" className="text-sm font-medium text-danger">
            {fieldError(state, "option")}
          </p>
        )}
        {online && (
          <div className="grid gap-2">
            <p className="text-sm font-medium">{t.form.method}</p>
            <div className="flex flex-wrap gap-2">
              {(["card", "bit"] as const).map((method) => (
                <label
                  key={method}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-line-strong px-3.5 py-2 text-sm has-checked:border-primary-600 has-checked:bg-primary-50"
                >
                  <input
                    type="radio"
                    name="method"
                    value={method}
                    defaultChecked={fieldValue(state, "method", "card") === method}
                    className="size-4 accent-primary-700"
                  />
                  {t.methods[method]}
                </label>
              ))}
            </div>
          </div>
        )}
      </fieldset>

      {!data.phone && (
        <FormField label={t.form.phone} hint={t.form.phoneHint} error={fieldError(state, "phone")} required>
          {(control) => (
            <Input
              {...control}
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              defaultValue={fieldValue(state, "phone")}
              className="text-start"
            />
          )}
        </FormField>
      )}

      <FormField label={t.form.notes} hint={t.form.notesHint} error={fieldError(state, "notes")}>
        {(control) => (
          <Textarea
            {...control}
            name="notes"
            rows={3}
            maxLength={1000}
            defaultValue={fieldValue(state, "notes")}
          />
        )}
      </FormField>

      <section className="grid gap-2 rounded-xl bg-neutral-50 p-4 text-sm" aria-label={t.form.summary}>
        <h2 className="font-bold">{t.form.summary}</h2>
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
          <dt className="text-ink-muted">{t.form.price}</dt>
          <dd className="font-medium">{formatPrice(price)}</dd>
          {split.onlineAgorot > 0 && (
            <>
              <dt className="text-ink-muted">{t.form.payNow}</dt>
              <dd className="font-bold text-primary-800">{formatPrice(split.onlineAgorot)}</dd>
            </>
          )}
          {split.offlineAgorot > 0 && (
            <>
              <dt className="text-ink-muted">{t.form.payLater}</dt>
              <dd className="font-medium">{formatPrice(split.offlineAgorot)}</dd>
            </>
          )}
        </dl>
        {online && <p className="text-ink-muted">{t.form.holdNote(availability.holdMinutes)}</p>}
      </section>

      <div className="grid gap-1.5">
        <Checkbox
          name="consent"
          label={t.form.consent}
          defaultChecked={fieldValue(state, "consent") === "on"}
          aria-invalid={Boolean(fieldError(state, "consent")) || undefined}
        />
        {fieldError(state, "consent") && (
          <p role="alert" className="text-sm font-medium text-danger">
            {fieldError(state, "consent")}
          </p>
        )}
      </div>

      <Button
        type="submit"
        size="lg"
        isLoading={pending}
        disabled={selectable.length === 0}
        className="sm:w-fit"
      >
        {online ? t.form.submitOnline : t.form.submitCash}
      </Button>
    </form>
  );
}
