"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/shared";
import { Button, Checkbox, FormField, Input } from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, fieldValue, idleFormState, type FormState } from "@/lib/forms";
import { agorotToShekels } from "@/utils/money";
import { saveAddonAction, savePlanAction } from "../actions/admin.actions";
import type { AdminAddon, AdminPlan } from "../types";

const t = getMessages().admin;
const p = t.pricing;

function CommonFields({ state, item }: { state: FormState; item: AdminPlan | AdminAddon }) {
  const text = (name: string, fallback: string) => fieldValue(state, name, fallback);
  return (
    <>
      <input type="hidden" name="id" value={item.id} />
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label={t.catalog.nameAr} error={fieldError(state, "nameAr")} required>
          {(control) => (
            <Input {...control} name="nameAr" maxLength={80} defaultValue={text("nameAr", item.name.ar)} />
          )}
        </FormField>
        <FormField label={t.catalog.nameHe} error={fieldError(state, "nameHe")}>
          {(control) => (
            <Input
              {...control}
              name="nameHe"
              lang="he"
              maxLength={80}
              defaultValue={text("nameHe", item.name.he ?? "")}
            />
          )}
        </FormField>
        <FormField label={t.catalog.nameEn} error={fieldError(state, "nameEn")}>
          {(control) => (
            <Input
              {...control}
              name="nameEn"
              lang="en"
              dir="ltr"
              maxLength={80}
              defaultValue={text("nameEn", item.name.en ?? "")}
            />
          )}
        </FormField>
      </div>
      <FormField label={p.description} error={fieldError(state, "description")}>
        {(control) => (
          <Input
            {...control}
            name="description"
            maxLength={200}
            defaultValue={text("description", item.description?.ar ?? "")}
          />
        )}
      </FormField>
      <FormField label={p.price} error={fieldError(state, "price")} required>
        {(control) => (
          <Input
            {...control}
            name="price"
            inputMode="decimal"
            dir="ltr"
            className="text-start sm:w-40"
            defaultValue={text("price", String(agorotToShekels(item.monthlyPriceAgorot)))}
          />
        )}
      </FormField>
    </>
  );
}

const checked = (state: FormState, fallback: boolean) =>
  state.status === "error" ? state.values?.isActive === "on" : fallback;

export function PlanForm({ plan }: { plan: AdminPlan }) {
  const [state, formAction, pending] = useActionState(savePlanAction, idleFormState);
  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormAlert state={state} />
      <CommonFields state={state} item={plan} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={p.maxCourses} hint={p.maxCoursesHint} error={fieldError(state, "maxCourses")}>
          {(control) => (
            <Input
              {...control}
              name="maxCourses"
              inputMode="numeric"
              dir="ltr"
              className="text-start sm:w-32"
              defaultValue={fieldValue(
                state,
                "maxCourses",
                plan.maxActiveCourses === null ? "" : String(plan.maxActiveCourses),
              )}
            />
          )}
        </FormField>
        <FormField label={p.sortOrder} error={fieldError(state, "sortOrder")}>
          {(control) => (
            <Input
              {...control}
              name="sortOrder"
              inputMode="numeric"
              dir="ltr"
              className="text-start sm:w-32"
              defaultValue={fieldValue(state, "sortOrder", String(plan.sortOrder))}
            />
          )}
        </FormField>
      </div>
      <Checkbox name="isActive" label={p.isActive} defaultChecked={checked(state, plan.isActive)} />
      <div>
        <Button type="submit" isLoading={pending}>
          {t.common.save}
        </Button>
      </div>
    </form>
  );
}

export function AddonForm({ addon }: { addon: AdminAddon }) {
  const [state, formAction, pending] = useActionState(saveAddonAction, idleFormState);
  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <FormAlert state={state} />
      <CommonFields state={state} item={addon} />
      <Checkbox name="isActive" label={p.isActive} defaultChecked={checked(state, addon.isActive)} />
      <div>
        <Button type="submit" isLoading={pending}>
          {t.common.save}
        </Button>
      </div>
    </form>
  );
}
