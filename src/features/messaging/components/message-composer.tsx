"use client";

import { useActionState } from "react";
import { Send } from "lucide-react";
import { FormAlert } from "@/components/shared";
import { Button, FormField, Textarea } from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, fieldValue, idleFormState } from "@/lib/forms";
import { sendMessageAction } from "../actions/messaging.actions";
import { MESSAGE_MAX_LENGTH } from "../domain/messaging";

const t = getMessages().messaging.composer;

/** Reply box of a conversation. React resets the form after a successful send. */
export function MessageComposer({ conversationId }: { conversationId: string }) {
  const [state, formAction, pending] = useActionState(sendMessageAction, idleFormState);
  return (
    <form action={formAction} className="grid gap-3" noValidate>
      <input type="hidden" name="conversationId" value={conversationId} />
      <FormField label={t.label} hint={t.hint} error={fieldError(state, "body")} required>
        {(control) => (
          <Textarea
            {...control}
            name="body"
            rows={3}
            maxLength={MESSAGE_MAX_LENGTH}
            placeholder={t.placeholder}
            defaultValue={fieldValue(state, "body")}
          />
        )}
      </FormField>
      <FormAlert state={state.status === "error" && fieldError(state, "body") ? idleFormState : state} />
      <div>
        <Button type="submit" isLoading={pending} startIcon={<Send className="size-4 rtl:-scale-x-100" />}>
          {t.send}
        </Button>
      </div>
    </form>
  );
}
