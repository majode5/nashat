"use client";

import { Check } from "lucide-react";
import { useActionState, useState } from "react";
import { FormAlert } from "@/components/shared";
import { Button, Checkbox, type ButtonProps } from "@/components/ui";
import { getMessages } from "@/i18n";
import { idleFormState } from "@/lib/forms";
import { formatPrice } from "@/utils/format";
import { cn } from "@/utils/cn";
import {
  bookingAddonAction,
  cancellationAction,
  changePlanAction,
  startTrialAction,
} from "../actions/subscriptions.actions";
import type { SubscriptionAddon, SubscriptionPlan } from "../types";

const t = getMessages();
const s = t.dashboard.subscription;

/** Plan choice + optional add-on, then starts the free trial. */
export function StartTrialForm({
  plans,
  addon,
  defaultPlan,
}: {
  plans: readonly SubscriptionPlan[];
  addon: SubscriptionAddon | null;
  defaultPlan: string;
}) {
  const [state, formAction, pending] = useActionState(startTrialAction, idleFormState);
  return (
    <form action={formAction} className="grid gap-4">
      <FormAlert state={state} />
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="sr-only">{s.changePlan}</legend>
        {plans.map((plan) => (
          <label
            key={plan.code}
            className={cn(
              "grid cursor-pointer gap-1 rounded-xl border border-line bg-surface p-4 transition-colors",
              "has-[:checked]:border-primary-600 has-[:checked]:bg-primary-50 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-primary-100",
            )}
          >
            <span className="flex items-center gap-2">
              <input
                type="radio"
                name="plan"
                value={plan.code}
                defaultChecked={plan.code === defaultPlan}
                className="size-4 accent-primary-700"
              />
              <span className="font-semibold">{plan.name}</span>
            </span>
            <span className="text-lg font-bold">
              {formatPrice(plan.monthlyPriceAgorot)}{" "}
              <span className="text-sm font-normal text-ink-muted">{s.perMonth}</span>
            </span>
            <span className="text-sm text-ink-muted">
              {plan.maxActiveCourses === null ? s.unlimited : s.maxCourses(plan.maxActiveCourses)}
            </span>
          </label>
        ))}
      </fieldset>
      {addon && (
        <div className="grid gap-1">
          <Checkbox
            name="bookingAddon"
            label={`${addon.name} — ${s.addonPrice(formatPrice(addon.monthlyPriceAgorot))}`}
          />
          <p className="ps-7 text-sm text-ink-muted">{s.addonHint}</p>
        </div>
      )}
      <div>
        <Button type="submit" isLoading={pending}>
          {s.trial.start}
        </Button>
      </div>
    </form>
  );
}

type CommandKind = "plan" | "addon" | "cancel";

const ACTIONS = { plan: changePlanAction, addon: bookingAddonAction, cancel: cancellationAction } as const;
const FIELD = { plan: "plan", addon: "enabled", cancel: "cancel" } as const;

/** A one-button subscription change (plan switch, add-on toggle, cancel/resume). */
export function SubscriptionCommand({
  kind,
  value,
  label,
  confirmText,
  variant = "outline",
  disabled,
  fullWidth,
}: {
  kind: CommandKind;
  value: string;
  label: string;
  confirmText?: string;
  variant?: ButtonProps["variant"];
  disabled?: boolean;
  fullWidth?: boolean;
}) {
  const [state, formAction, pending] = useActionState(ACTIONS[kind], idleFormState);
  const [confirming, setConfirming] = useState(false);
  return (
    <form action={formAction} className="grid gap-2">
      <input type="hidden" name={FIELD[kind]} value={value} />
      {confirmText && confirming && <p className="text-sm">{confirmText}</p>}
      <div className="flex flex-wrap gap-2">
        {confirmText && !confirming ? (
          <Button
            type="button"
            size="sm"
            variant={variant}
            disabled={disabled}
            fullWidth={fullWidth}
            onClick={() => setConfirming(true)}
          >
            {label}
          </Button>
        ) : (
          <Button
            type="submit"
            size="sm"
            variant={confirming ? "danger" : variant}
            disabled={disabled}
            fullWidth={fullWidth}
            isLoading={pending}
          >
            {confirming ? t.dashboard.courses.actions.confirm : label}
          </Button>
        )}
        {confirming && (
          <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(false)}>
            {t.account.cancel}
          </Button>
        )}
      </div>
      <FormAlert state={state} />
    </form>
  );
}

/** Plan cards with one shared result message (the chosen card becomes "current" after saving). */
export function PlanChooser({
  plans,
  currentPlan,
  listedCount,
}: {
  plans: readonly SubscriptionPlan[];
  currentPlan: string;
  listedCount: number;
}) {
  const [state, formAction, pending] = useActionState(changePlanAction, idleFormState);
  return (
    <div className="grid gap-3">
      <FormAlert state={state} />
      <ul className="grid gap-3 sm:grid-cols-3">
        {plans.map((plan) => {
          const current = plan.code === currentPlan;
          const fits = plan.maxActiveCourses === null || listedCount <= plan.maxActiveCourses;
          return (
            <li
              key={plan.code}
              className={cn(
                "grid content-between gap-3 rounded-xl border border-line bg-surface p-4",
                current && "border-primary-600 bg-primary-50/40",
              )}
            >
              <div className="grid gap-1">
                <p className="font-semibold">{plan.name}</p>
                <p className="text-lg font-bold">
                  {formatPrice(plan.monthlyPriceAgorot)}{" "}
                  <span className="text-sm font-normal text-ink-muted">{s.perMonth}</span>
                </p>
                <p className="text-sm text-ink-muted">
                  {plan.maxActiveCourses === null ? s.unlimited : s.maxCourses(plan.maxActiveCourses)}
                </p>
                {!fits && !current && (
                  <p className="text-sm text-warning">{s.errors.planBelowUsage(listedCount)}</p>
                )}
              </div>
              {current ? (
                <p className="flex items-center gap-1.5 text-sm font-medium text-primary-800">
                  <Check className="size-4" aria-hidden />
                  {s.currentPlan}
                </p>
              ) : (
                <form action={formAction}>
                  <input type="hidden" name="plan" value={plan.code} />
                  <Button type="submit" size="sm" variant="outline" fullWidth disabled={!fits || pending}>
                    {s.choosePlan}
                  </Button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
