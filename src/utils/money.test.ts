import { agorotToShekels, applyBasisPoints, basisPointsToPercent, shekelsToAgorot } from "./money";

describe("money utilities", () => {
  it("converts between shekels and agorot without floating-point drift", () => {
    expect(shekelsToAgorot(500)).toBe(50_000);
    expect(shekelsToAgorot(19.99)).toBe(1_999);
    expect(shekelsToAgorot(0.1 + 0.2)).toBe(30);
    expect(agorotToShekels(12_550)).toBe(125.5);
  });

  it("calculates the 10% commission on the full course price (₪500 → ₪50)", () => {
    expect(applyBasisPoints(50_000, 1_000)).toBe(5_000);
  });

  it("rounds half away from zero to the nearest agora, like PostgreSQL round()", () => {
    expect(applyBasisPoints(12_345, 1_000)).toBe(1_235); // 1234.5 → 1235
    expect(applyBasisPoints(12_344, 1_000)).toBe(1_234); // 1234.4 → 1234
    expect(applyBasisPoints(-12_345, 1_000)).toBe(-1_235);
  });

  it("handles boundary rates and rejects invalid input", () => {
    expect(applyBasisPoints(50_000, 0)).toBe(0);
    expect(applyBasisPoints(50_000, 10_000)).toBe(50_000);
    expect(() => applyBasisPoints(50_000, 10_001)).toThrow(RangeError);
    expect(() => applyBasisPoints(500.5, 1_000)).toThrow(RangeError);
    expect(() => shekelsToAgorot(Number.NaN)).toThrow(RangeError);
  });

  it("converts basis points to percent", () => {
    expect(basisPointsToPercent(1_000)).toBe(10);
    expect(basisPointsToPercent(1_250)).toBe(12.5);
  });
});
