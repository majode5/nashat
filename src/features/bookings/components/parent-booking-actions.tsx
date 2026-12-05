"use client";

import { CreditCard, Smartphone } from "lucide-react";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui";
import { getMessages } from "@/i18n";
import { idleFormState } from "@/lib/forms";
import { cancelMyBookingAction, payBookingAction } from "../actions/bookings.actions";

const t = getMessages().bookings;

/** «Pay» (card / Bit) for an unpaid online booking whose seat is still held. */
export function PayBookingButtons({ bookingId }: { bookingId: string }) {
  const [state, formAction, pending] = useActionState(payBookingAction, idleFormState);
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="bookingId" value={bookingId} />
      <Button
        type="submit"
        name="method"
        value="card"
        size="sm"
        startIcon={<CreditCard />}
        disabled={pending}
      >
        {t.parent.payWith(t.methods.card)}
      </Button>
      <Button
        type="submit"
        name="method"
        value="bit"
        size="sm"
        variant="outline"
        startIcon={<Smartphone />}
        disabled={pending}
      >
        {t.parent.payWith(t.methods.bit)}
      </Button>
      {state.status === "error" && state.message && (
        <p role="alert" className="basis-full text-sm text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}

/** Cancel a pending booking, with a confirmation step. */
export function CancelBookingButton({ bookingId }: { bookingId: string }) {
  const [state, formAction, pending] = useActionState(cancelMyBookingAction, idleFormState);
  const [confirming, setConfirming] = useState(false);
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="bookingId" value={bookingId} />
      {confirming ? (
        <div
          className="flex basis-full flex-wrap items-center gap-2 rounded-lg bg-neutral-50 p-2.5"
          role="group"
        >
          <p className="basis-full text-sm">{t.parent.cancelQuestion}</p>
          <Button type="submit" size="sm" variant="danger" isLoading={pending}>
            {t.parent.confirm}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(false)}>
            {t.parent.keep}
          </Button>
        </div>
      ) : (
        <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(true)}>
          {t.parent.cancel}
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
