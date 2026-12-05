"use client";

import { Baby, Pencil, Plus, Trash2 } from "lucide-react";
import { useActionState } from "react";
import { FormAlert } from "@/components/shared";
import { Button, Card, CardBody, EmptyState, FormField, Input } from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, fieldValue, idleFormState } from "@/lib/forms";
import { formatDate } from "@/utils/format";
import { addChildAction, deleteChildAction, updateChildAction } from "../actions/parents.actions";
import { MIN_CHILD_BIRTH_DATE, ageInYears } from "../domain/children";
import type { Child } from "../types";

const t = getMessages();

function ChildFields({
  state,
  child,
  today,
}: {
  state: Parameters<typeof fieldError>[0];
  child?: Child;
  today: string;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField
        label={t.account.children.firstName}
        name="firstName"
        error={fieldError(state, "firstName")}
        required
      >
        {(control) => (
          <Input
            {...control}
            autoComplete="off"
            defaultValue={fieldValue(state, "firstName", child?.firstName)}
          />
        )}
      </FormField>
      <FormField
        label={t.account.children.birthDate}
        name="birthDate"
        error={fieldError(state, "birthDate")}
        required
      >
        {(control) => (
          <Input
            {...control}
            type="date"
            min={MIN_CHILD_BIRTH_DATE}
            max={today}
            defaultValue={fieldValue(state, "birthDate", child?.birthDate)}
          />
        )}
      </FormField>
    </div>
  );
}

function AddChildForm({ today }: { today: string }) {
  const [state, formAction, pending] = useActionState(addChildAction, idleFormState);
  return (
    <Card>
      <CardBody>
        <form action={formAction} className="grid gap-4" noValidate>
          <h2 className="text-lg font-semibold">{t.account.children.addTitle}</h2>
          <FormAlert state={state} />
          {/* React resets the form after each submission, ready for the next child. */}
          <ChildFields state={state} today={today} />
          <div>
            <Button type="submit" startIcon={<Plus />} isLoading={pending}>
              {t.account.children.add}
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}

function ChildRow({ child, today }: { child: Child; today: string }) {
  const [updateState, updateAction, updating] = useActionState(updateChildAction, idleFormState);
  const [deleteState, deleteAction, deleting] = useActionState(deleteChildAction, idleFormState);
  const age = ageInYears(child.birthDate, today);

  return (
    <li className="grid gap-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-accent-50 text-accent-800">
          <Baby className="size-5" aria-hidden />
        </span>
        <div className="grid min-w-0 flex-1">
          <span className="font-semibold">{child.firstName}</span>
          <span className="text-sm text-ink-muted">
            {t.account.children.age(age)} · {formatDate(child.birthDate)}
          </span>
        </div>
      </div>
      <FormAlert state={deleteState.status === "error" ? deleteState : updateState} />
      <div className="flex flex-wrap gap-2">
        <details className="open:basis-full">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-primary-700 hover:bg-primary-50 [&::-webkit-details-marker]:hidden">
            <Pencil className="size-4" aria-hidden />
            {t.account.children.edit}
          </summary>
          <form action={updateAction} className="mt-3 grid gap-4 rounded-xl bg-neutral-50 p-4" noValidate>
            <input type="hidden" name="childId" value={child.id} />
            <ChildFields state={updateState} child={child} today={today} />
            <div>
              <Button type="submit" size="sm" isLoading={updating}>
                {t.account.save}
              </Button>
            </div>
          </form>
        </details>
        <details className="open:basis-full">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-danger hover:bg-danger-soft [&::-webkit-details-marker]:hidden">
            <Trash2 className="size-4" aria-hidden />
            {t.account.children.delete}
          </summary>
          <form
            action={deleteAction}
            className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-danger-soft p-4"
          >
            <input type="hidden" name="childId" value={child.id} />
            <p className="text-sm">{t.account.children.deleteQuestion(child.firstName)}</p>
            <Button type="submit" variant="danger" size="sm" isLoading={deleting}>
              {t.account.children.confirmDelete}
            </Button>
          </form>
        </details>
      </div>
    </li>
  );
}

export interface ChildrenManagerProps {
  items: readonly Child[];
  /** Today's date (Asia/Jerusalem), computed on the server. */
  today: string;
}

/** Lists, edits, deletes and adds the parent's children. */
export function ChildrenManager({ items, today }: ChildrenManagerProps) {
  return (
    <div className="grid gap-6">
      {items.length === 0 ? (
        <EmptyState icon={Baby} title={t.account.children.empty} />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {items.map((child) => (
              <ChildRow key={child.id} child={child} today={today} />
            ))}
          </ul>
        </Card>
      )}
      <AddChildForm today={today} />
    </div>
  );
}
