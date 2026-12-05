"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/shared";
import { Button } from "@/components/ui";
import { getMessages } from "@/i18n";
import { idleFormState } from "@/lib/forms";
import { simulatedCheckoutAction } from "../actions/payments.actions";

const t = getMessages().payments.checkout;

/** The simulated provider's two outcomes (no card details are ever asked for). */
export function SimulatedCheckoutForm({ paymentId }: { paymentId: string }) {
  const [state, formAction, pending] = useActionState(
    simulatedCheckoutAction.bind(null, paymentId),
    idleFormState,
  );
  return (
    <form action={formAction} className="grid gap-3">
      <FormAlert state={state} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="outcome" value="success" size="lg" disabled={pending}>
          {t.succeed}
        </Button>
        <Button type="submit" name="outcome" value="failure" size="lg" variant="outline" disabled={pending}>
          {t.fail}
        </Button>
      </div>
    </form>
  );
}
