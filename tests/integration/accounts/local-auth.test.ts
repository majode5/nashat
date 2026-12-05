/**
 * End-to-end service tests for the LOCAL auth provider on the embedded
 * database: sign-up, sessions, sign-in, password reset/change, rate limits,
 * role checks and the parent/instructor account services. Next.js request
 * APIs (cookies, headers, redirect) are replaced by in-memory fakes.
 */
import { getEmbeddedTestDatabase } from "../support/embedded-db";

const cookieJar = new Map<string, string>();
const requestHeaders = new Map<string, string>([["x-forwarded-for", "203.0.113.7"]]);

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name)! } : undefined),
    set: (name: string, value: string) => void cookieJar.set(name, value),
    delete: (name: string) => void cookieJar.delete(name),
    getAll: () => [...cookieJar].map(([name, value]) => ({ name, value })),
  }),
  headers: async () => ({ get: (name: string) => requestHeaders.get(name) ?? null }),
}));

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error(`NEXT_REDIRECT ${url}`), { digest: `NEXT_REDIRECT;${url}` });
  },
}));

const sentEmails: { to: string; link: string }[] = [];

beforeAll(async () => {
  // Share the test database with the app's data access layer.
  (globalThis as { __nashatDatabase?: unknown }).__nashatDatabase = getEmbeddedTestDatabase();
  vi.stubEnv("AUTH_SECRET", "integration-test-secret-integration-test");
  const { createLocalAuthProvider } =
    await import("@/features/authentication/providers/local/local-provider");
  (globalThis as { __nashatAuthProvider?: unknown }).__nashatAuthProvider = createLocalAuthProvider({
    secret: "integration-test-secret-integration-test",
    secureCookies: false,
    deliverEmail: (message) => sentEmails.push(message),
  });
});

afterAll(() => {
  vi.unstubAllEnvs();
});

const auth = () => import("@/features/authentication/services/auth.service");
const session = () => import("@/features/authentication/services/session.service");
const parents = () => import("@/features/parents/services/parents.service");
const instructors = () => import("@/features/instructors/services/own-profile.service");

const signedOut = () => cookieJar.clear();
const setIp = (ip: string) => requestHeaders.set("x-forwarded-for", ip);

const parentSignUp = {
  role: "parent" as const,
  fullName: "سلمى مصاروة",
  email: "salma@example.com",
  city: "zemer",
  instructorKind: "individual" as const,
  password: "abc12345",
  passwordConfirm: "abc12345",
};

describe("local authentication flows", () => {
  it("signs up a parent, starts a session and resolves the current user", async () => {
    const { signUp } = await auth();
    expect(await signUp(parentSignUp)).toBe("signed_in");
    expect(cookieJar.get("nashat_session")).toBeTruthy();

    const { getCurrentUser } = await session();
    expect(await getCurrentUser()).toMatchObject({
      role: "parent",
      fullName: "سلمى مصاروة",
      email: "salma@example.com",
    });
  });

  it("rejects a second account with the same e-mail (any case)", async () => {
    signedOut();
    const { signUp } = await auth();
    await expect(signUp({ ...parentSignUp, email: "SALMA@example.com" })).rejects.toMatchObject({
      code: "CONFLICT",
      details: { fieldErrors: { email: expect.any(String) } },
    });
  });

  it("signs in with the right password only", async () => {
    signedOut();
    const { signIn } = await auth();
    await expect(signIn({ email: "salma@example.com", password: "wrong123" })).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
    expect(cookieJar.has("nashat_session")).toBe(false);
    await signIn({ email: "salma@example.com", password: "abc12345" });
    expect(cookieJar.has("nashat_session")).toBe(true);
  });

  it("ignores forged session cookies", async () => {
    cookieJar.set("nashat_session", "v1.eyJzdWIiOiJ4IiwiZXhwIjo5OTk5OTk5OTk5fQ.bad");
    const { getSession } = await session();
    expect(await getSession()).toBeNull();
  });

  it("redirects visitors and wrong roles away from protected areas", async () => {
    signedOut();
    const { requireUser } = await session();
    await expect(requireUser({ next: "/account/children" })).rejects.toThrow(
      "NEXT_REDIRECT /login?next=%2Faccount%2Fchildren",
    );

    const { signIn } = await auth();
    await signIn({ email: "salma@example.com", password: "abc12345" });
    await expect(requireUser({ roles: ["instructor"] })).rejects.toThrow("NEXT_REDIRECT /account");
  });

  it("changes the password after checking the current one", async () => {
    const { changePassword, signIn } = await auth();
    await expect(
      changePassword({ currentPassword: "nope1234", password: "newpass99" }),
    ).rejects.toMatchObject({
      details: { fieldErrors: { currentPassword: expect.any(String) } },
    });
    await changePassword({ currentPassword: "abc12345", password: "newpass99" });
    signedOut();
    await expect(signIn({ email: "salma@example.com", password: "abc12345" })).rejects.toBeDefined();
    await signIn({ email: "salma@example.com", password: "newpass99" });
  });

  it("resets a forgotten password with a single-use link", async () => {
    signedOut();
    const {
      requestPasswordReset,
      completeAuthCallback,
      completePasswordReset,
      hasActiveRecoverySession,
      signIn,
    } = await auth();

    await requestPasswordReset("nobody@example.com");
    expect(sentEmails).toHaveLength(0); // unknown address: silently nothing

    await requestPasswordReset("salma@example.com");
    const link = new URL(sentEmails.at(-1)!.link);
    expect(link.pathname).toBe("/auth/callback");
    const params = { tokenHash: link.searchParams.get("token_hash")!, type: link.searchParams.get("type")! };

    await expect(completePasswordReset("reset1234")).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    expect(await completeAuthCallback(params)).toBe(true);
    expect(await hasActiveRecoverySession()).toBe(true);
    await completePasswordReset("reset1234");
    expect(await hasActiveRecoverySession()).toBe(false);

    signedOut();
    expect(await completeAuthCallback(params)).toBe(false); // the link died with the old password
    await signIn({ email: "salma@example.com", password: "reset1234" });
  });

  it("refuses suspended accounts at sign-in", async () => {
    signedOut();
    const { signIn } = await auth();
    const db = await getEmbeddedTestDatabase();
    await db.transaction((tx) =>
      tx.query("update public.users set status = 'suspended' where email = 'salma@example.com'"),
    );
    await expect(signIn({ email: "salma@example.com", password: "reset1234" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(cookieJar.has("nashat_session")).toBe(false);
    await db.transaction((tx) =>
      tx.query("update public.users set status = 'active' where email = 'salma@example.com'"),
    );
  });

  it("rate limits repeated sign-in attempts per e-mail", async () => {
    signedOut();
    setIp("198.51.100.20");
    const { signIn, AUTH_RATE_LIMITS } = await auth();
    for (let i = 0; i < AUTH_RATE_LIMITS.signInPerEmail.limit; i += 1) {
      await expect(signIn({ email: "target@example.com", password: "guess1234" })).rejects.toMatchObject({
        code: "UNAUTHENTICATED",
      });
    }
    await expect(signIn({ email: "target@example.com", password: "guess1234" })).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });
    setIp("203.0.113.7");
  });
});

describe("parent account services", () => {
  beforeAll(async () => {
    signedOut();
    const { signIn } = await auth();
    await signIn({ email: "demo-201@demo.nashat.invalid", password: "demo-1234" });
  });

  it("adds, updates and removes children", async () => {
    const { addChild, getMyChildren, removeChild, updateChild } = await parents();
    const before = (await getMyChildren()).length;
    const child = await addChild({ firstName: "ليان", birthDate: "2018-03-14" });
    await updateChild(child.id, { firstName: "لِيان", birthDate: "2018-03-15" });
    expect(await getMyChildren()).toContainEqual({
      id: child.id,
      firstName: "لِيان",
      birthDate: "2018-03-15",
    });
    await removeChild(child.id);
    expect(await getMyChildren()).toHaveLength(before);
  });

  it("explains why a child with bookings can't be deleted", async () => {
    const db = await getEmbeddedTestDatabase();
    const [booked] = await db.transaction((tx) =>
      tx.query<{ child_id: string }>(
        "select child_id from public.bookings where parent_id = 'd0000000-0000-4000-8000-000000000201' limit 1",
      ),
    );
    expect(booked).toBeDefined();
    const { removeChild } = await parents();
    await expect(removeChild(booked!.child_id)).rejects.toMatchObject({ code: "BUSINESS_RULE_VIOLATION" });
  });

  it("does not touch another parent's child", async () => {
    const db = await getEmbeddedTestDatabase();
    const [foreign] = await db.transaction((tx) =>
      tx.query<{ id: string }>(
        "select id from public.children where parent_id <> 'd0000000-0000-4000-8000-000000000201' limit 1",
      ),
    );
    const { removeChild, updateChild } = await parents();
    await expect(removeChild(foreign!.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(updateChild(foreign!.id, { firstName: "x", birthDate: "2018-01-01" })).rejects.toMatchObject(
      { code: "NOT_FOUND" },
    );
  });

  it("sets the home town", async () => {
    const { getMyParentSettings, updateMyCity } = await parents();
    await updateMyCity("baqa-al-gharbiyye");
    expect(await getMyParentSettings()).toEqual({ citySlug: "baqa-al-gharbiyye" });
    await updateMyCity(null);
    expect(await getMyParentSettings()).toEqual({ citySlug: null });
  });

  it("keeps parents out of instructor services", async () => {
    const { getMyInstructorProfile } = await instructors();
    await expect(getMyInstructorProfile()).rejects.toThrow("NEXT_REDIRECT /account");
  });
});

describe("instructor profile services", () => {
  beforeAll(async () => {
    signedOut();
    const { signIn } = await auth();
    await signIn({ email: "demo-112@demo.nashat.invalid", password: "demo-1234" });
  });

  it("updates the own profile and reports a taken slug", async () => {
    const { getMyInstructorProfile, updateMyInstructorProfile } = await instructors();
    const profile = (await getMyInstructorProfile())!;
    expect(profile.status).toBe("pending");

    const input = {
      kind: "center" as const,
      displayName: "مركز أنس",
      slug: "anas-center",
      headline: "شطرنج للأطفال",
      showContactInfo: false,
    };
    await updateMyInstructorProfile(input);
    expect(await getMyInstructorProfile()).toMatchObject({ ...input, status: "pending" });

    const db = await getEmbeddedTestDatabase();
    const [taken] = await db.transaction((tx) =>
      tx.query<{ slug: string }>(
        "select slug from public.instructor_profiles where user_id <> 'd0000000-0000-4000-8000-000000000112' limit 1",
      ),
    );
    await expect(updateMyInstructorProfile({ ...input, slug: taken!.slug })).rejects.toMatchObject({
      code: "CONFLICT",
      details: { fieldErrors: { slug: expect.any(String) } },
    });
  });
});
