import { buildContactOptions, formatIsraeliPhone, toInternationalDigits } from "./contact-options";

describe("instructor contact options", () => {
  it("formats Israeli numbers for display", () => {
    expect(formatIsraeliPhone("+972501234567")).toBe("050-123-4567");
    expect(formatIsraeliPhone("0501234567")).toBe("050-123-4567");
    expect(formatIsraeliPhone("+97246123456")).toBe("04-612-3456");
    expect(formatIsraeliPhone("12345")).toBe("12345");
  });

  it("converts local numbers to international digits", () => {
    expect(toInternationalDigits("050-123-4567")).toBe("972501234567");
    expect(toInternationalDigits("+972501234567")).toBe("972501234567");
  });

  it("builds only working links for the details provided", () => {
    expect(
      buildContactOptions({
        phone: "+972501234567",
        whatsapp: "0521112222",
        email: "coach@example.com",
        website: "https://example.com/",
      }),
    ).toEqual([
      { kind: "whatsapp", href: "https://wa.me/972521112222", display: "052-111-2222" },
      { kind: "phone", href: "tel:+972501234567", display: "050-123-4567" },
      { kind: "email", href: "mailto:coach@example.com", display: "coach@example.com" },
      { kind: "website", href: "https://example.com/", display: "example.com" },
    ]);
    expect(buildContactOptions({ phone: null, whatsapp: null, email: null, website: null })).toEqual([]);
    expect(
      buildContactOptions({ phone: null, whatsapp: null, email: null, website: "javascript:alert(1)" }),
    ).toEqual([]);
  });
});
