import { hashPassword, verifyPassword } from "./password-hash";
import { createSignedToken, readSignedToken } from "./signed-token";

const SECRET = "test-secret-test-secret-test-secret-123";

describe("local password hashing (scrypt)", () => {
  it("hashes with a random salt and verifies", async () => {
    const first = await hashPassword("abc12345");
    const second = await hashPassword("abc12345");
    expect(first).toMatch(/^scrypt\$16384\$8\$1\$/);
    expect(first).not.toBe(second);
    expect(await verifyPassword("abc12345", first)).toBe(true);
    expect(await verifyPassword("abc12346", first)).toBe(false);
  });

  it("verifies the demo seed hash (demo-1234)", async () => {
    const demoHash = "scrypt$16384$8$1$SnGEiupaGPfAuwHnjgmbHA$b3oiKOIYc6kMEOEPOc41jJGA7CWHcWALTf9PbwrM06c";
    expect(await verifyPassword("demo-1234", demoHash)).toBe(true);
  });

  it("rejects missing or malformed hashes", async () => {
    expect(await verifyPassword("x", null)).toBe(false);
    expect(await verifyPassword("x", "bcrypt$abc")).toBe(false);
  });
});

describe("signed tokens", () => {
  const now = 1_800_000_000;

  it("round-trips a payload", () => {
    const token = createSignedToken({ sub: "u1", exp: now + 60 }, SECRET, "session");
    expect(readSignedToken(token, SECRET, "session", now)).toEqual({ sub: "u1", exp: now + 60 });
  });

  it("rejects expired, tampered, foreign-secret and cross-purpose tokens", () => {
    const token = createSignedToken({ sub: "u1", exp: now + 60 }, SECRET, "session");
    expect(readSignedToken(token, SECRET, "session", now + 61)).toBeNull();
    expect(readSignedToken(token, `${SECRET}x`, "session", now)).toBeNull();
    expect(readSignedToken(token, SECRET, "recovery", now)).toBeNull();

    const [version, payload, signature] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ sub: "admin", exp: now + 60 })).toString("base64url");
    expect(readSignedToken(`${version}.${forged}.${signature}`, SECRET, "session", now)).toBeNull();
    expect(readSignedToken(`${version}.${payload}`, SECRET, "session", now)).toBeNull();
    expect(readSignedToken(undefined, SECRET, "session", now)).toBeNull();
  });
});
