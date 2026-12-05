"use client";

import { Building2, GraduationCap, Users } from "lucide-react";
import { useActionState, useState } from "react";
import { FormAlert } from "@/components/shared";
import { Alert, Button, FormField, Input, Select, type SelectOption } from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, fieldValue, idleFormState } from "@/lib/forms";
import { cn } from "@/utils/cn";
import { signUpAction } from "../actions/auth.actions";
import { PASSWORD_MIN_LENGTH } from "../domain/password-policy";
import type { SelfServiceRole } from "../types";

export interface RegisterFormProps {
  cities: readonly SelectOption[];
  defaultRole?: SelfServiceRole;
}

const choiceClasses =
  "flex cursor-pointer items-start gap-3 rounded-xl border border-line-strong p-4 transition-colors hover:border-primary-400 has-[:checked]:border-primary-600 has-[:checked]:bg-primary-50 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-primary-100";

export function RegisterForm({ cities, defaultRole = "parent" }: RegisterFormProps) {
  const t = getMessages().auth;
  const [state, formAction, pending] = useActionState(signUpAction, idleFormState);
  const submittedRole = fieldValue(state, "role");
  const [role, setRole] = useState<SelfServiceRole>(
    submittedRole === "instructor" || submittedRole === "parent" ? submittedRole : defaultRole,
  );
  const [kind, setKind] = useState(fieldValue(state, "instructorKind", "individual"));
  const isInstructor = role === "instructor";

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      <FormAlert state={state} />

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">{t.accountType}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              { value: "parent", label: t.roleParent, hint: t.roleParentHint, Icon: Users },
              {
                value: "instructor",
                label: t.roleInstructor,
                hint: t.roleInstructorHint,
                Icon: GraduationCap,
              },
            ] as const
          ).map(({ value, label, hint, Icon }) => (
            <label key={value} className={choiceClasses}>
              <input
                type="radio"
                name="role"
                value={value}
                // Uncontrolled: React resets the form after each submission and
                // restores defaultChecked, which follows the current choice.
                defaultChecked={role === value}
                onChange={() => setRole(value)}
                className="sr-only"
              />
              <Icon className="mt-0.5 size-5 shrink-0 text-primary-700" aria-hidden />
              <span className="grid gap-0.5">
                <span className="font-semibold">{label}</span>
                <span className="text-sm text-ink-muted">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <FormField label={t.fullName} name="fullName" error={fieldError(state, "fullName")} required>
        {(control) => <Input {...control} autoComplete="name" defaultValue={fieldValue(state, "fullName")} />}
      </FormField>

      {isInstructor && (
        <fieldset className="grid gap-4 rounded-xl bg-neutral-50 p-4">
          <legend className="sr-only">{t.roleInstructor}</legend>
          <div className="grid gap-2">
            <span className="text-sm font-medium">{t.instructorKind}</span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: "individual", label: t.kindIndividual, Icon: GraduationCap },
                  { value: "center", label: t.kindCenter, Icon: Building2 },
                ] as const
              ).map(({ value, label, Icon }) => (
                <label key={value} className={cn(choiceClasses, "items-center bg-surface p-3")}>
                  <input
                    type="radio"
                    name="instructorKind"
                    value={value}
                    defaultChecked={kind === value}
                    onChange={() => setKind(value)}
                    className="sr-only"
                  />
                  <Icon className="size-4 shrink-0 text-primary-700" aria-hidden />
                  <span className="text-sm font-medium">{label}</span>
                </label>
              ))}
            </div>
          </div>
          <FormField
            label={t.displayName}
            name="displayName"
            hint={t.displayNameHint}
            error={fieldError(state, "displayName")}
          >
            {(control) => (
              <Input
                {...control}
                autoComplete="organization"
                defaultValue={fieldValue(state, "displayName")}
              />
            )}
          </FormField>
          <Alert tone="info">{t.instructorReviewNote}</Alert>
        </fieldset>
      )}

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

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label={t.phone}
          name="phone"
          hint={t.phoneHint}
          error={fieldError(state, "phone")}
          required={isInstructor}
        >
          {(control) => (
            <Input
              {...control}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              defaultValue={fieldValue(state, "phone")}
            />
          )}
        </FormField>
        <FormField label={t.city} name="city" error={fieldError(state, "city")}>
          {(control) => (
            <Select
              {...control}
              options={cities}
              placeholder={t.chooseCity}
              defaultValue={fieldValue(state, "city")}
            />
          )}
        </FormField>
      </div>

      <FormField
        label={t.password}
        name="password"
        hint={t.passwordHint(PASSWORD_MIN_LENGTH)}
        error={fieldError(state, "password")}
        required
      >
        {(control) => <Input {...control} type="password" autoComplete="new-password" dir="ltr" />}
      </FormField>
      <FormField
        label={t.confirmPassword}
        name="passwordConfirm"
        error={fieldError(state, "passwordConfirm")}
        required
      >
        {(control) => <Input {...control} type="password" autoComplete="new-password" dir="ltr" />}
      </FormField>

      <Button type="submit" fullWidth isLoading={pending}>
        {t.registerSubmit}
      </Button>
    </form>
  );
}
