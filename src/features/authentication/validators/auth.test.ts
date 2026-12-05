import { passwordChangeSchema, passwordResetSchema, signInSchema, signUpSchema } from "./auth";

const base = {
  role: "parent",
  fullName: "  سلمى مصاروة ",
  email: " Salma@Example.COM ",
  phone: "",
  city: "jatt",
  password: "abc12345",
  passwordConfirm: "abc12345",
};

describe("signUpSchema", () => {
  it("normalizes a parent sign-up", () => {
    const result = signUpSchema.parse(base);
    expect(result).toMatchObject({
      role: "parent",
      fullName: "سلمى مصاروة",
      email: "salma@example.com",
      city: "jatt",
    });
    expect(result.phone).toBeUndefined();
  });

  it("never accepts the admin role", () => {
    expect(signUpSchema.safeParse({ ...base, role: "admin" }).success).toBe(false);
  });

  it("requires a phone for instructors and normalizes it to E.164", () => {
    const missing = signUpSchema.safeParse({ ...base, role: "instructor" });
    expect(missing.success).toBe(false);
    expect(missing.error?.issues[0]?.path).toEqual(["phone"]);
    const ok = signUpSchema.parse({
      ...base,
      role: "instructor",
      phone: "050-123-4567",
      instructorKind: "center",
    });
    expect(ok).toMatchObject({ phone: "+972501234567", instructorKind: "center" });
  });

  it("rejects mismatched or weak passwords", () => {
    const mismatch = signUpSchema.safeParse({ ...base, passwordConfirm: "abc12346" });
    expect(mismatch.error?.issues.map((issue) => issue.path[0])).toContain("passwordConfirm");
    expect(
      signUpSchema.safeParse({ ...base, password: "abcdefgh", passwordConfirm: "abcdefgh" }).success,
    ).toBe(false);
  });
});

describe("other auth schemas", () => {
  it("signs in with any non-empty password", () => {
    expect(signInSchema.parse({ email: "A@B.co", password: "x" })).toEqual({
      email: "a@b.co",
      password: "x",
    });
    expect(signInSchema.safeParse({ email: "", password: "x" }).success).toBe(false);
  });

  it("checks reset and change confirmations", () => {
    expect(passwordResetSchema.safeParse({ password: "abc12345", passwordConfirm: "abc12345" }).success).toBe(
      true,
    );
    const same = passwordChangeSchema.safeParse({
      currentPassword: "abc12345",
      password: "abc12345",
      passwordConfirm: "abc12345",
    });
    expect(same.error?.issues[0]?.path).toEqual(["password"]);
  });
});
