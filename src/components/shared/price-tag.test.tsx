import { render, screen } from "@testing-library/react";
import { PriceTag } from "./price-tag";

describe("<PriceTag>", () => {
  it("shows the explicit total price in shekels", () => {
    render(<PriceTag amount={65_000} showQualifier />);
    expect(screen.getByText(/650/)).toHaveTextContent("₪");
    expect(screen.getByText("للدورة كاملة")).toBeInTheDocument();
  });
});
