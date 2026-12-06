import { buildContentSecurityPolicy, createNonce } from "./csp";

describe("content security policy", () => {
  const base = { nonce: "abc", isDev: false, upgradeInsecureRequests: true };

  it("allows scripts only with the nonce in production", () => {
    const csp = buildContentSecurityPolicy(base);
    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("adds eval only in development and Supabase only when configured", () => {
    const csp = buildContentSecurityPolicy({
      ...base,
      isDev: true,
      upgradeInsecureRequests: false,
      supabaseUrl: "https://xyz.supabase.co/",
    });
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).toContain("img-src 'self' data: blob: https://xyz.supabase.co");
    expect(csp).toContain("connect-src 'self' https://xyz.supabase.co wss://xyz.supabase.co");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });

  it("creates different nonces", () => {
    const a = createNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(createNonce()).not.toBe(a);
  });
});
