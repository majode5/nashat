import {
  activeFilterKeys,
  parseSearchParams,
  searchHref,
  searchTerms,
  toSearchParams,
  withoutFilter,
} from "./search-params";

describe("parseSearchParams", () => {
  it("returns defaults for an empty query", () => {
    expect(parseSearchParams({})).toEqual({
      q: undefined,
      category: undefined,
      city: undefined,
      age: undefined,
      minPrice: undefined,
      maxPrice: undefined,
      startFrom: undefined,
      startTo: undefined,
      days: [],
      minRating: undefined,
      available: false,
      sort: "soonest",
      page: 1,
    });
  });

  it("parses every supported filter", () => {
    const query = parseSearchParams({
      q: "  سباحة   للمبتدئين ",
      category: "swimming",
      city: "jatt",
      age: "7",
      minPrice: "100",
      maxPrice: "600",
      startFrom: "2027-01-01",
      startTo: "2027-02-01",
      days: ["2", "0", "2"],
      minRating: "4",
      available: "1",
      sort: "price_desc",
      page: "3",
    });
    expect(query).toMatchObject({
      q: "سباحة للمبتدئين",
      category: "swimming",
      city: "jatt",
      age: 7,
      minPrice: 100,
      maxPrice: 600,
      startFrom: "2027-01-01",
      startTo: "2027-02-01",
      days: [0, 2],
      minRating: 4,
      available: true,
      sort: "price_desc",
      page: 3,
    });
  });

  it("drops invalid values instead of failing", () => {
    const query = parseSearchParams({
      category: "Swimming; drop table",
      age: "-3",
      minPrice: "abc",
      startFrom: "2027-13-45",
      days: ["9", "x"],
      minRating: "2",
      sort: "random",
      page: "0",
    });
    expect(query).toMatchObject({
      category: undefined,
      age: undefined,
      minPrice: undefined,
      startFrom: undefined,
      days: [],
      minRating: undefined,
      sort: "soonest",
      page: 1,
    });
  });

  it("swaps inverted ranges and ignores 'all days'", () => {
    const query = parseSearchParams({
      minPrice: "500",
      maxPrice: "100",
      startFrom: "2027-03-01",
      startTo: "2027-01-01",
      days: ["0", "1", "2", "3", "4", "5", "6"],
    });
    expect(query).toMatchObject({
      minPrice: 100,
      maxPrice: 500,
      startFrom: "2027-01-01",
      startTo: "2027-03-01",
      days: [],
    });
  });

  it("caps free text length", () => {
    expect(parseSearchParams({ q: "ا".repeat(300) }).q).toHaveLength(100);
  });
});

describe("query serialization", () => {
  it("round-trips through URL parameters", () => {
    const raw = {
      q: "رسم",
      category: "drawing-arts",
      age: "6",
      days: ["1", "3"],
      available: "1",
      sort: "rating",
      page: "2",
    };
    const query = parseSearchParams(raw);
    const params = toSearchParams(query);
    expect(
      parseSearchParams(Object.fromEntries([...params.keys()].map((key) => [key, params.getAll(key)]))),
    ).toEqual(query);
  });

  it("omits defaults from URLs", () => {
    expect(searchHref(parseSearchParams({}))).toBe("/courses");
    expect(searchHref({ category: "chess" })).toBe("/courses?category=chess");
  });

  it("removes a single filter and resets the page", () => {
    const query = parseSearchParams({ city: "zemer", age: "8", available: "1", page: "4" });
    expect(activeFilterKeys(query)).toEqual(["city", "age", "available"]);
    const next = withoutFilter(query, "age");
    expect(activeFilterKeys(next)).toEqual(["city", "available"]);
    expect(next.page).toBe(1);
    expect(withoutFilter(query, "available").available).toBe(false);
  });

  it("splits search terms", () => {
    expect(searchTerms("كرة  قدم")).toEqual(["كرة", "قدم"]);
    expect(searchTerms(undefined)).toEqual([]);
  });
});
