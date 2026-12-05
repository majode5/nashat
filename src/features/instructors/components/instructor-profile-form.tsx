"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/shared";
import {
  Button,
  Card,
  CardBody,
  Checkbox,
  FormField,
  Input,
  Select,
  Textarea,
  type SelectOption,
} from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, fieldValue, idleFormState, type FormState } from "@/lib/forms";
import { updateInstructorProfileAction } from "../actions/own-profile.actions";
import type { OwnInstructorProfile } from "../types";

const toLocalPhone = (phone: string | null) =>
  phone?.startsWith("+972") ? `0${phone.slice(4)}` : (phone ?? "");

export interface InstructorProfileFormProps {
  profile: OwnInstructorProfile;
  cities: readonly SelectOption[];
}

/** The instructor's own public-profile editor. */
export function InstructorProfileForm({ profile, cities }: InstructorProfileFormProps) {
  const t = getMessages();
  const f = t.account.instructor;
  const [state, formAction, pending] = useActionState(updateInstructorProfileAction, idleFormState);
  const value = (name: string, fallback: string | number | null) =>
    fieldValue(state, name, fallback?.toString() ?? "");
  const showContact =
    state.status === "error" ? state.values?.showContactInfo === "on" : profile.showContactInfo;

  return (
    <form action={formAction} className="grid gap-6" noValidate>
      <FormAlert state={state} />
      <Card>
        <CardBody className="grid gap-4">
          <h2 className="text-lg font-semibold">{f.basicsTitle}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={f.displayName}
              name="displayName"
              error={fieldError(state, "displayName")}
              required
            >
              {(control) => <Input {...control} defaultValue={value("displayName", profile.displayName)} />}
            </FormField>
            <FormField label={f.kind} name="kind" error={fieldError(state, "kind")} required>
              {(control) => (
                <Select
                  {...control}
                  options={[
                    { value: "individual", label: t.auth.kindIndividual },
                    { value: "center", label: t.auth.kindCenter },
                  ]}
                  defaultValue={value("kind", profile.kind)}
                />
              )}
            </FormField>
          </div>
          <FormField label={f.slug} name="slug" hint={f.slugHint} error={fieldError(state, "slug")} required>
            {(control) => (
              <Input {...control} dir="ltr" autoComplete="off" defaultValue={value("slug", profile.slug)} />
            )}
          </FormField>
          <FormField
            label={f.headline}
            name="headline"
            hint={f.headlineHint}
            error={fieldError(state, "headline")}
          >
            {(control) => (
              <Input {...control} maxLength={160} defaultValue={value("headline", profile.headline)} />
            )}
          </FormField>
          <FormField label={f.bio} name="bio" error={fieldError(state, "bio")}>
            {(control) => (
              <Textarea {...control} rows={6} maxLength={4000} defaultValue={value("bio", profile.bio)} />
            )}
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={f.yearsExperience}
              name="yearsExperience"
              error={fieldError(state, "yearsExperience")}
            >
              {(control) => (
                <Input
                  {...control}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={80}
                  defaultValue={value("yearsExperience", profile.yearsExperience)}
                />
              )}
            </FormField>
            <FormField label={f.city} name="city" error={fieldError(state, "city")}>
              {(control) => (
                <Select
                  {...control}
                  options={cities}
                  placeholder={t.auth.chooseCity}
                  defaultValue={value("city", profile.citySlug)}
                />
              )}
            </FormField>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="grid gap-4">
          <div className="grid gap-1">
            <h2 className="text-lg font-semibold">{f.contactTitle}</h2>
            <p className="text-sm text-ink-muted">{f.contactSubtitle}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <ContactField
              state={state}
              name="publicPhone"
              label={f.publicPhone}
              type="tel"
              value={toLocalPhone(profile.publicPhone)}
            />
            <ContactField
              state={state}
              name="publicWhatsapp"
              label={f.publicWhatsapp}
              type="tel"
              value={toLocalPhone(profile.publicWhatsapp)}
            />
            <ContactField
              state={state}
              name="publicEmail"
              label={f.publicEmail}
              type="email"
              value={profile.publicEmail ?? ""}
            />
            <ContactField
              state={state}
              name="websiteUrl"
              label={f.websiteUrl}
              type="url"
              hint={f.websiteHint}
              value={profile.websiteUrl ?? ""}
            />
          </div>
          <Checkbox
            key={String(showContact)}
            name="showContactInfo"
            label={f.showContactInfo}
            defaultChecked={showContact}
          />
        </CardBody>
      </Card>

      <div>
        <Button type="submit" isLoading={pending}>
          {t.account.save}
        </Button>
      </div>
    </form>
  );
}

function ContactField({
  state,
  name,
  label,
  type,
  hint,
  value,
}: {
  state: FormState;
  name: string;
  label: string;
  type: "tel" | "email" | "url";
  hint?: string;
  value: string;
}) {
  return (
    <FormField label={label} name={name} hint={hint} error={fieldError(state, name)}>
      {(control) => (
        <Input {...control} type={type} dir="ltr" defaultValue={fieldValue(state, name, value)} />
      )}
    </FormField>
  );
}
