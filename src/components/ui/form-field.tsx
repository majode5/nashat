import { useId, type ReactNode } from "react";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";

/** Props a FormField hands to its control so label, hint and error are wired for assistive tech. */
export interface FieldControlProps {
  id: string;
  name?: string;
  invalid: boolean;
  required?: boolean;
  "aria-describedby"?: string;
}

export interface FormFieldProps {
  label: ReactNode;
  name?: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  className?: string;
  children: (control: FieldControlProps) => ReactNode;
}

/**
 * Label + control + hint + error, with correct `htmlFor`/`aria-describedby`.
 *
 * @example
 * <FormField label="اسم الدورة" name="title" error={errors.title} required>
 *   {(control) => <Input {...control} />}
 * </FormField>
 */
export function FormField({ label, name, hint, error, required, className, children }: FormFieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  const t = getMessages();

  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
        {required ? (
          <span className="ms-1 text-danger" aria-hidden>
            *
          </span>
        ) : (
          <span className="ms-1.5 text-xs font-normal text-ink-subtle">({t.common.optional})</span>
        )}
      </label>
      {children({ id, name, invalid: Boolean(error), required, "aria-describedby": describedBy })}
      {hint && !error && (
        <p id={hintId} className="text-sm text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
