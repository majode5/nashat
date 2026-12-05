import { ownInstructorProfileSchema } from "./own-profile";

const base = {
  kind: "individual",
  displayName: "أنس جابر",
  slug: "Anas-Chess",
  headline: "",
  bio: "",
  yearsExperience: "",
  city: "",
  publicPhone: "",
  publicWhatsapp: "",
  publicEmail: "",
  websiteUrl: "",
};

describe("ownInstructorProfileSchema", () => {
  it("normalizes optional fields and the slug", () => {
    const result = ownInstructorProfileSchema.parse({ ...base, showContactInfo: "on", yearsExperience: "5" });
    expect(result).toMatchObject({ slug: "anas-chess", yearsExperience: 5, showContactInfo: true });
    expect(result.headline).toBeUndefined();
    expect(result.publicPhone).toBeUndefined();
  });

  it("treats a missing checkbox as false", () => {
    expect(ownInstructorProfileSchema.parse(base).showContactInfo).toBe(false);
  });

  it.each([
    ["slug", "has space"],
    ["slug", "ab"],
    ["websiteUrl", "http://insecure.example"],
    ["yearsExperience", "81"],
    ["publicPhone", "123"],
  ])("rejects %s = %j", (field, value) => {
    expect(ownInstructorProfileSchema.safeParse({ ...base, [field]: value }).success).toBe(false);
  });
});
