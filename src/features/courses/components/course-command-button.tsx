"use client";

import { useActionState, useState, type ReactNode } from "react";
import { Button, type ButtonProps } from "@/components/ui";
import { getMessages } from "@/i18n";
import { idleFormState } from "@/lib/forms";
import { courseCommandAction } from "../actions/course-editor.actions";

const t = getMessages().dashboard.courses.actions;

export interface CourseCommandButtonProps {
  courseId: string;
  command: "duplicate" | "unpublish" | "archive" | "delete";
  label: string;
  /** When set, a second click on «تأكيد» is required. */
  confirmText?: string;
  variant?: ButtonProps["variant"];
  icon?: ReactNode;
  /** Page to return to after success (shows the confirmation there). */
  returnTo: string;
}

/** One course command (works as a plain form; confirmation for destructive ones). */
export function CourseCommandButton({
  courseId,
  command,
  label,
  confirmText,
  variant = "outline",
  icon,
  returnTo,
}: CourseCommandButtonProps) {
  const [state, formAction, pending] = useActionState(courseCommandAction, idleFormState);
  const [confirming, setConfirming] = useState(false);

  return (
    <form action={formAction} className="contents">
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="command" value={command} />
      <input type="hidden" name="returnTo" value={returnTo} />
      {confirmText && !confirming ? (
        <Button
          type="button"
          variant={variant}
          size="sm"
          startIcon={icon}
          onClick={() => setConfirming(true)}
        >
          {label}
        </Button>
      ) : confirmText ? (
        <div
          className="flex basis-full flex-wrap items-center gap-2 rounded-lg bg-neutral-50 p-2.5"
          role="group"
        >
          <p className="basis-full text-sm">{confirmText}</p>
          <Button
            type="submit"
            size="sm"
            variant={variant === "danger" ? "danger" : "primary"}
            isLoading={pending}
          >
            {t.confirm}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(false)}>
            {getMessages().account.cancel}
          </Button>
        </div>
      ) : (
        <Button type="submit" variant={variant} size="sm" startIcon={icon} isLoading={pending}>
          {label}
        </Button>
      )}
      {state.status === "error" && state.message && (
        <p role="alert" className="basis-full text-sm text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}
