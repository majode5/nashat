import { NextResponse } from "next/server";
import { SIGNATURE_HEADER, processPaymentNotification } from "@/features/payments/server";
import { isAppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * Payment provider notifications (webhooks). The body is verified with the
 * provider's signature before anything is recorded; processing is
 * idempotent, so providers may retry safely. Real providers use their own
 * signature header — see the provider adapter.
 */
export async function POST(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const rawBody = await request.text();
  if (rawBody.length > 64 * 1024) return NextResponse.json({ error: "payload_too_large" }, { status: 413 });
  try {
    const result = await processPaymentNotification(provider, rawBody, request.headers.get(SIGNATURE_HEADER));
    return NextResponse.json({ received: true, outcome: result.outcome });
  } catch (error) {
    if (isAppError(error) && (error.code === "FORBIDDEN" || error.code === "NOT_FOUND")) {
      return NextResponse.json({ error: error.code.toLowerCase() }, { status: error.httpStatus });
    }
    console.error(error);
    return NextResponse.json({ error: "processing_failed" }, { status: 500 });
  }
}
