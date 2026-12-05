import type { FormState } from "@/lib/forms";
import { Alert } from "@/components/ui/alert";

/** Form-level message for a Server Action result (error or success). */
export function FormAlert({ state, className }: { state: FormState; className?: string }) {
  if (state.status === "idle" || !state.message) return null;
  return (
    <Alert tone={state.status === "success" ? "success" : "danger"} className={className}>
      {state.message}
    </Alert>
  );
}
