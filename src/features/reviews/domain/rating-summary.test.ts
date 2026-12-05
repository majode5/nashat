import { summarizeRatings } from "./rating-summary";

describe("summarizeRatings", () => {
  it("computes average and distribution", () => {
    expect(
      summarizeRatings(
        new Map([
          [5, 2],
          [4, 1],
        ]),
      ),
    ).toEqual({ average: 4.67, count: 3, distribution: [0, 0, 0, 1, 2] });
  });

  it("handles no reviews and ignores invalid star values", () => {
    expect(summarizeRatings(new Map([[7, 3]]))).toEqual({
      average: null,
      count: 0,
      distribution: [0, 0, 0, 0, 0],
    });
  });
});
