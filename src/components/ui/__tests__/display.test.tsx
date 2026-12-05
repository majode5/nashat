import { render, screen } from "@testing-library/react";
import { getInitials } from "../avatar";
import { RatingStars } from "../rating-stars";
import { Select } from "../select";

describe("display primitives", () => {
  it("labels star ratings for screen readers and clamps out-of-range values", () => {
    const { rerender } = render(<RatingStars value={4.5} />);
    expect(screen.getByRole("img")).toHaveAccessibleName("4.5 من 5");
    rerender(<RatingStars value={9} />);
    expect(screen.getByRole("img")).toHaveAccessibleName("5.0 من 5");
  });

  it("derives Arabic initials", () => {
    expect(getInitials("سارة خليل")).toBe("سخ");
    expect(getInitials("  مركز   النجوم الرياضي ")).toBe("من");
    expect(getInitials("ال")).toBe("ا");
  });

  it("renders native select options with an optional placeholder", () => {
    render(<Select aria-label="البلد" placeholder="كل البلدات" options={[{ value: "jatt", label: "جت" }]} />);
    const options = screen.getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["كل البلدات", "جت"]);
  });
});
