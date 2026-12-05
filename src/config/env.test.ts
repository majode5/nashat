import { getPublicEnv, requireSupabasePublicEnv, resetPublicEnvCache } from "./env";
import { getServerEnv, isDesignSystemPageEnabled, resetServerEnvCache } from "./env.server";

describe("environment configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetPublicEnvCache();
    resetServerEnvCache();
  });

  it("boots without Supabase and fails with an actionable message on first use", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    expect(getPublicEnv().NEXT_PUBLIC_SITE_URL).toBe("http://localhost:3000");
    expect(() => requireSupabasePublicEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("rejects malformed values", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "not a url");
    expect(() => getPublicEnv()).toThrow(/Invalid public environment variables/);
  });

  it("hides the design-system page in production unless explicitly enabled", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(isDesignSystemPageEnabled()).toBe(false);
    resetServerEnvCache();
    vi.stubEnv("ENABLE_DESIGN_SYSTEM_PAGE", "true");
    expect(isDesignSystemPageEnabled()).toBe(true);
  });

  it("only accepts known payment providers", () => {
    vi.stubEnv("PAYMENT_PROVIDER", "unknown");
    expect(() => getServerEnv()).toThrow(/PAYMENT_PROVIDER/);
  });
});
