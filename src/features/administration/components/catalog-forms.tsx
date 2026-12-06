"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/shared";
import { Button, Checkbox, FormField, Input, Select } from "@/components/ui";
import { CATEGORY_ICON_KEYS, CategoryIcon } from "@/features/categories";
import { getMessages } from "@/i18n";
import { fieldError, fieldValue, idleFormState, type FormState } from "@/lib/forms";
import type { LocalizedText } from "@/types/common";
import { saveCategoryAction, saveLocationAction, saveRegionAction } from "../actions/admin.actions";
import type { AdminCategory, AdminLocation, AdminRegion } from "../types";

const t = getMessages().admin;
const c = t.catalog;

/** Arabic (required) + Hebrew and English names. */
function NameFields({ state, name }: { state: FormState; name: LocalizedText | undefined }) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <FormField label={c.nameAr} error={fieldError(state, "nameAr")} required>
        {(control) => (
          <Input
            {...control}
            name="nameAr"
            maxLength={80}
            defaultValue={fieldValue(state, "nameAr", name?.ar)}
          />
        )}
      </FormField>
      <FormField label={c.nameHe} error={fieldError(state, "nameHe")}>
        {(control) => (
          <Input
            {...control}
            name="nameHe"
            dir="rtl"
            lang="he"
            maxLength={80}
            defaultValue={fieldValue(state, "nameHe", name?.he)}
          />
        )}
      </FormField>
      <FormField label={c.nameEn} error={fieldError(state, "nameEn")}>
        {(control) => (
          <Input
            {...control}
            name="nameEn"
            dir="ltr"
            lang="en"
            maxLength={80}
            defaultValue={fieldValue(state, "nameEn", name?.en)}
          />
        )}
      </FormField>
      <p className="text-sm text-ink-muted sm:col-span-3">{c.namesHint}</p>
    </div>
  );
}

function SlugField({ state, slug }: { state: FormState; slug: string | undefined }) {
  return (
    <FormField label={c.slug} hint={c.slugHint} error={fieldError(state, "slug")} required>
      {(control) => (
        <Input
          {...control}
          name="slug"
          dir="ltr"
          className="text-start"
          maxLength={60}
          autoCapitalize="off"
          spellCheck={false}
          defaultValue={fieldValue(state, "slug", slug)}
        />
      )}
    </FormField>
  );
}

function SortAndActive({
  state,
  sortOrder,
  isActive,
}: {
  state: FormState;
  sortOrder: number | undefined;
  isActive: boolean;
}) {
  const active = state.status === "error" ? state.values?.isActive === "on" : isActive;
  return (
    <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
      <FormField label={c.sortOrder} error={fieldError(state, "sortOrder")}>
        {(control) => (
          <Input
            {...control}
            name="sortOrder"
            inputMode="numeric"
            dir="ltr"
            className="text-start sm:w-32"
            defaultValue={fieldValue(state, "sortOrder", String(sortOrder ?? 0))}
          />
        )}
      </FormField>
      <Checkbox name="isActive" label={c.isActive} defaultChecked={active} />
    </div>
  );
}

function Submit({ pending, isNew }: { pending: boolean; isNew: boolean }) {
  return (
    <div>
      <Button type="submit" isLoading={pending}>
        {isNew ? t.common.create : t.common.save}
      </Button>
    </div>
  );
}

export function CategoryForm({ category }: { category?: AdminCategory }) {
  const [state, formAction, pending] = useActionState(saveCategoryAction, idleFormState);
  const icon = fieldValue(state, "icon", category?.icon ?? CATEGORY_ICON_KEYS[0]);
  return (
    <form action={formAction} className="grid gap-5" noValidate>
      <FormAlert state={state} />
      {category && <input type="hidden" name="id" value={category.id} />}
      <NameFields state={state} name={category?.name} />
      <FormField label={c.descriptionAr} error={fieldError(state, "description")}>
        {(control) => (
          <Input
            {...control}
            name="description"
            maxLength={300}
            defaultValue={fieldValue(state, "description", category?.description?.ar ?? "")}
          />
        )}
      </FormField>
      <SlugField state={state} slug={category?.slug} />
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">{c.icon}</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_ICON_KEYS.map((key) => (
            <label
              key={key}
              className="grid size-11 cursor-pointer place-items-center rounded-lg border border-line bg-surface has-[:checked]:border-primary-600 has-[:checked]:bg-primary-50 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-primary-100"
            >
              <input
                type="radio"
                name="icon"
                value={key}
                defaultChecked={key === icon}
                className="sr-only"
                aria-label={key}
              />
              <CategoryIcon icon={key} className="size-5" />
            </label>
          ))}
        </div>
      </fieldset>
      <SortAndActive state={state} sortOrder={category?.sortOrder} isActive={category?.isActive ?? true} />
      <Submit pending={pending} isNew={!category} />
    </form>
  );
}

export function RegionForm({ region }: { region?: AdminRegion }) {
  const [state, formAction, pending] = useActionState(saveRegionAction, idleFormState);
  return (
    <form action={formAction} className="grid gap-5" noValidate>
      <FormAlert state={state} />
      {region && <input type="hidden" name="id" value={region.id} />}
      <NameFields state={state} name={region?.name} />
      <SlugField state={state} slug={region?.slug} />
      <SortAndActive state={state} sortOrder={region?.sortOrder} isActive={region?.isActive ?? true} />
      <Submit pending={pending} isNew={!region} />
    </form>
  );
}

export function LocationForm({
  location,
  regions,
  defaultRegionId,
}: {
  location?: AdminLocation;
  regions: readonly { id: string; name: string }[];
  defaultRegionId?: string;
}) {
  const [state, formAction, pending] = useActionState(saveLocationAction, idleFormState);
  const coordinate = (name: "latitude" | "longitude", value: number | null | undefined) => (
    <FormField label={c[name]} error={fieldError(state, name)}>
      {(control) => (
        <Input
          {...control}
          name={name}
          inputMode="decimal"
          dir="ltr"
          className="text-start"
          defaultValue={fieldValue(state, name, value === null || value === undefined ? "" : String(value))}
        />
      )}
    </FormField>
  );
  return (
    <form action={formAction} className="grid gap-5" noValidate>
      <FormAlert state={state} />
      {location && <input type="hidden" name="id" value={location.id} />}
      <FormField label={c.region} error={fieldError(state, "regionId")} required>
        {(control) => (
          <Select
            {...control}
            name="regionId"
            options={regions.map((region) => ({ value: region.id, label: region.name }))}
            defaultValue={fieldValue(
              state,
              "regionId",
              location?.regionId ?? defaultRegionId ?? regions[0]?.id ?? "",
            )}
          />
        )}
      </FormField>
      <NameFields state={state} name={location?.name} />
      <SlugField state={state} slug={location?.slug} />
      <div className="grid gap-4 sm:grid-cols-2">
        {coordinate("latitude", location?.latitude)}
        {coordinate("longitude", location?.longitude)}
        <p className="text-sm text-ink-muted sm:col-span-2">{c.coordinatesHint}</p>
      </div>
      <SortAndActive state={state} sortOrder={location?.sortOrder} isActive={location?.isActive ?? true} />
      <Submit pending={pending} isNew={!location} />
    </form>
  );
}
