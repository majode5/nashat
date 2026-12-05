import type { z } from "zod";
import { isAppError } from "@/lib/errors";

/**
 * Result of a form Server Action, consumed with React's `useActionState`.
 * Safe to send to the browser: messages are user-facing, `values` echo the
 * submitted non-secret fields so the form keeps them after a failed attempt.
 */
export type FormState =
  | { readonly status: "idle" }
  | {
      readonly status: "error";
      readonly message?: string;
      readonly fieldErrors?: Readonly<Record<string, string>>;
      readonly values?: Readonly<Record<string, string>>;
    }
  | { readonly status: "success"; readonly message?: string };

export const idleFormState: FormState = { status: "idle" };

/** First error message per top-level field. */
export function fieldErrorsFromZod(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !(key in fieldErrors)) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

/**
 * Plain object of the submitted text fields. Fields named in `omit`
 * (passwords) and files are left out, so they are never echoed back.
 */
export function formValues(formData: FormData, omit: readonly string[] = []): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !key.startsWith("$") && !omit.includes(key)) values[key] = value;
  }
  return values;
}

/** Field error for `name`, when the state carries one. */
export function fieldError(state: FormState, name: string): string | undefined {
  return state.status === "error" ? state.fieldErrors?.[name] : undefined;
}

/** Submitted value for `name` (to refill the form), or `fallback`. */
export function fieldValue(state: FormState, name: string, fallback = ""): string {
  return state.status === "error" ? (state.values?.[name] ?? fallback) : fallback;
}

/**
 * Turns an exception thrown by a service into a form error. Only `AppError`
 * user messages reach the browser; anything unexpected is logged on the
 * server and replaced by a generic message.
 */
export function formErrorFromException(
  error: unknown,
  values: Record<string, string>,
  genericMessage: string,
): FormState {
  if (isAppError(error)) {
    const fieldErrors = error.details?.fieldErrors as Record<string, string> | undefined;
    return { status: "error", message: error.userMessage ?? genericMessage, fieldErrors, values };
  }
  console.error(error);
  return { status: "error", message: genericMessage, values };
}
