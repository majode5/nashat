import { getMessages } from ".";
import { localize } from "./localize";
import { plural } from "./plural";

describe("i18n helpers", () => {
  it("applies Arabic plural categories", () => {
    const forms = {
      zero: "لا دورات",
      one: "دورة واحدة",
      two: "دورتان",
      few: "{n} دورات",
      many: "{n} دورة",
      other: "{n} دورة",
    };
    expect([0, 1, 2, 3, 10, 11, 99, 100].map((n) => plural(n, forms))).toEqual([
      "لا دورات",
      "دورة واحدة",
      "دورتان",
      "3 دورات",
      "10 دورات",
      "11 دورة",
      "99 دورة",
      "100 دورة",
    ]);
  });

  it("produces grammatical seat counts", () => {
    const t = getMessages().common;
    expect(t.seatsLeft(1)).toBe("بقي مكان واحد");
    expect(t.seatsLeft(2)).toBe("بقي مكانان");
    expect(t.seatsLeft(7)).toBe("بقي 7 أماكن");
    expect(t.seatsLeft(15)).toBe("بقي 15 مكانًا");
  });

  it("localizes JSONB text with an Arabic fallback", () => {
    expect(localize({ ar: "جت", he: "ג'ת" })).toBe("جت");
    expect(localize(null)).toBe("");
  });
});
