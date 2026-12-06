// @vitest-environment node
import { createHmac } from "node:crypto";
import { createSimulatedProvider } from "../providers/simulated";

const SECRET = "x".repeat(32);

describe("simulated payment provider", () => {
  const provider = createSimulatedProvider(SECRET);

  it("creates a hosted checkout on our own simulated page", async () => {
    const checkout = await provider.createCheckout({
      paymentId: "p1",
      amountAgorot: 1000,
      method: "card",
      description: "x",
      returnPath: "/account/bookings/b1",
    });
    expect(checkout).toEqual({ providerReference: "sim_p1", redirectUrl: "/checkout/simulated/p1" });
  });

  it("accepts its own signed notifications", () => {
    const success = provider.simulateNotification("sim_p1", "success");
    expect(provider.verifyNotification(success.body, success.signature)).toEqual({
      type: "payment.succeeded",
      reference: "sim_p1",
    });
    const failure = provider.simulateNotification("sim_p1", "failure");
    expect(provider.verifyNotification(failure.body, failure.signature)).toMatchObject({
      type: "payment.failed",
    });
  });

  it("rejects missing, wrong or tampered signatures", () => {
    const { body, signature } = provider.simulateNotification("sim_p1", "failure");
    const forged = body.replace("payment.failed", "payment.succeeded");
    expect(() => provider.verifyNotification(body, null)).toThrow();
    expect(() => provider.verifyNotification(body, "00")).toThrow();
    expect(() => provider.verifyNotification(forged, signature)).toThrow();
    expect(() => createSimulatedProvider("y".repeat(32)).verifyNotification(body, signature)).toThrow();
  });

  it("rejects well-signed bodies with an unknown shape", () => {
    const body = '{"type":"payment.refunded","reference":"r"}';
    const signature = createHmac("sha256", SECRET).update(body).digest("hex");
    expect(() => provider.verifyNotification(body, signature)).toThrow();
  });

  it("refunds succeed unless the failure switch is on", async () => {
    const request = { refundId: "r1", paymentReference: "sim_p", amountAgorot: 1000 };
    expect(await createSimulatedProvider(SECRET).refund(request)).toMatchObject({ status: "succeeded" });
    expect(await createSimulatedProvider(SECRET, { failRefunds: true }).refund(request)).toEqual({
      status: "failed",
      failureReason: "simulated_refund_failure",
    });
  });
});
