/** Password of every fictional demo account (see database/seeds/demo). Never a real account. */
export const DEMO_PASSWORD = "demo-1234";

export const DEMO_ACCOUNTS = [
  { role: "parent", email: "demo-201@demo.nashat.invalid" },
  { role: "instructor", email: "demo-101@demo.nashat.invalid" },
  { role: "admin", email: "demo-100@demo.nashat.invalid" },
] as const;
