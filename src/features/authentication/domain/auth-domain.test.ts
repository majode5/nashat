import { PASSWORD_MAX_LENGTH, checkPassword } from "./password-policy";
import { RECOVERY_WINDOW_SECONDS, isRecoveryActive } from "./recovery";
import { hasRole, isSelfServiceRole } from "./roles";
import { loginHref, safeRedirectPath } from "./safe-redirect";

describe("password policy", () => {
  it.each([
    ["abc1234", "too_short"],
    ["abcdefgh", "composition"],
    ["12345678", "composition"],
    ["a".repeat(PASSWORD_MAX_LENGTH) + "1", "too_long"],
    ["abc12345", null],
    ["كلمةسر2024", null], // Arabic letters count as letters
  ])("%s → %s", (password, issue) => {
    expect(checkPassword(password)).toBe(issue);
  });
});

describe("safeRedirectPath", () => {
  it("keeps same-site paths", () => {
    expect(safeRedirectPath("/account/children")).toBe("/account/children");
    expect(safeRedirectPath("/courses?city=jatt")).toBe("/courses?city=jatt");
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "javascript:alert(1)",
    "",
    "/login",
    "/register",
    "/auth/callback",
  ])("rejects %j", (value) => {
    expect(safeRedirectPath(value)).toBe("/account");
  });

  it("falls back for non-strings", () => {
    expect(safeRedirectPath(undefined, "/")).toBe("/");
    expect(safeRedirectPath(["/a"])).toBe("/account");
  });

  it("builds login links", () => {
    expect(loginHref("/account/children")).toBe("/login?next=%2Faccount%2Fchildren");
    expect(loginHref("//evil")).toBe("/login");
    expect(loginHref()).toBe("/login");
  });
});

describe("recovery window", () => {
  const now = 1_800_000_000;
  it("is open shortly after a reset link was used", () => {
    expect(isRecoveryActive(now - 60, now)).toBe(true);
  });
  it("closes after the window or without a recovery", () => {
    expect(isRecoveryActive(now - RECOVERY_WINDOW_SECONDS - 1, now)).toBe(false);
    expect(isRecoveryActive(undefined, now)).toBe(false);
  });
});

describe("roles", () => {
  it("only parent and instructor are self-service", () => {
    expect(isSelfServiceRole("parent")).toBe(true);
    expect(isSelfServiceRole("instructor")).toBe(true);
    expect(isSelfServiceRole("admin")).toBe(false);
  });
  it("checks allowed roles", () => {
    expect(hasRole("parent", ["parent"])).toBe(true);
    expect(hasRole("instructor", ["parent"])).toBe(false);
    expect(hasRole("admin", undefined)).toBe(true);
  });
});
