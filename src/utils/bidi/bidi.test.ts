import { splitNumberRuns } from ".";

describe("splitNumberRuns", () => {
  it("keeps a phone number with spaces and dashes as one left-to-right run", () => {
    expect(splitNumberRuns("رقمي 050-123 4567 شكراً")).toEqual([
      { text: "رقمي ", ltr: false },
      { text: "050-123 4567", ltr: true },
      { text: " شكراً", ltr: false },
    ]);
  });

  it("handles international prefixes, parentheses and Arabic-Indic digits", () => {
    expect(splitNumberRuns("+972 (50) 1234567").map((s) => s.ltr)).toEqual([true]);
    expect(splitNumberRuns("اتصل ٠٥٠١٢٣٤٥٦٧")).toEqual([
      { text: "اتصل ", ltr: false },
      { text: "٠٥٠١٢٣٤٥٦٧", ltr: true },
    ]);
  });

  it("does not swallow trailing spaces or punctuation", () => {
    expect(splitNumberRuns("الساعة 5. نلتقي")).toEqual([
      { text: "الساعة ", ltr: false },
      { text: "5", ltr: true },
      { text: ". نلتقي", ltr: false },
    ]);
  });

  it("returns plain text untouched", () => {
    expect(splitNumberRuns("مرحبا")).toEqual([{ text: "مرحبا", ltr: false }]);
    expect(splitNumberRuns("")).toEqual([]);
  });
});
