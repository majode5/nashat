"use client";

import { useActionState, useState } from "react";
import { MessageCircleQuestion } from "lucide-react";
import { FormAlert } from "@/components/shared";
import { Button, FormField, Textarea } from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, fieldValue, idleFormState } from "@/lib/forms";
import { startConversationAction } from "../actions/messaging.actions";
import { MESSAGE_MAX_LENGTH } from "../domain/messaging";

const t = getMessages().messaging.ask;

export interface AskInstructorFormProps {
  instructorId: string;
  instructorName: string;
  courseId?: string;
  courseTitle?: string;
}

/**
 * "Ask the instructor" for signed-in parents: opens a short form; sending it
 * starts (or continues) the conversation and goes to it.
 */
export function AskInstructorForm({
  instructorId,
  instructorName,
  courseId,
  courseTitle,
}: AskInstructorFormProps) {
  const [state, formAction, pending] = useActionState(startConversationAction, idleFormState);
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <Button
        type="button"
        variant="outline"
        startIcon={<MessageCircleQuestion className="size-4" />}
        onClick={() => setOpen(true)}
      >
        {t.button}
      </Button>
    );
  }

  return (
    <form action={formAction} className="grid gap-3 rounded-xl border border-line bg-surface p-4" noValidate>
      <input type="hidden" name="instructorId" value={instructorId} />
      <input type="hidden" name="courseId" value={courseId ?? ""} />
      <div className="grid gap-0.5">
        <p className="font-semibold">{t.title(instructorName)}</p>
        {courseTitle && <p className="text-sm text-ink-muted">{t.aboutCourse(courseTitle)}</p>}
      </div>
      <FormField
        label={getMessages().messaging.composer.label}
        hint={t.privacy}
        error={fieldError(state, "body")}
        required
      >
        {(control) => (
          <Textarea
            {...control}
            name="body"
            rows={4}
            maxLength={MESSAGE_MAX_LENGTH}
            placeholder={t.placeholder}
            defaultValue={fieldValue(state, "body")}
          />
        )}
      </FormField>
      <FormAlert state={state.status === "error" && fieldError(state, "body") ? idleFormState : state} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" isLoading={pending}>
          {t.send}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          {t.cancel}
        </Button>
      </div>
    </form>
  );
}
