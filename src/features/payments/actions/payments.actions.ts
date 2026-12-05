"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getMessages } from "@/i18n";
import { formErrorFromException, type FormState } from "@/lib/forms";
import { completeSimulatedCheckout } from "../services/payments.service";

const outcomeSchema = z.enum(["success", "failure"]);
const RESULT_PARAM = {
  confirmed: "success",
  failed: "failed",
  refund_required: "late",
  already_processed: "",
} as const;

/** The payer's choice on the simulated provider's page (bound to the payment id). */
export async function simulatedCheckoutAction(
  paymentId: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const outcome = outcomeSchema.safeParse(formData.get("outcome"));
  if (!outcome.success || !z.uuid().safeParse(paymentId).success) {
    return { status: "error", message: getMessages().payments.errors.notFound };
  }
  let destination: string;
  try {
    const result = await completeSimulatedCheckout(paymentId, outcome.data);
    const param = RESULT_PARAM[result.outcome];
    destination = `/account/bookings/${result.bookingId}${param ? `?payment=${param}` : ""}`;
  } catch (error) {
    return formErrorFromException(error, {}, getMessages().bookings.errors.generic);
  }
  revalidatePath("/", "layout");
  redirect(destination);
}
