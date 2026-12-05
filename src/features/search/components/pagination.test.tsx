import { render, screen } from "@testing-library/react";
import { parseSearchParams } from "../domain/search-params";
import { Pagination, pageWindow } from "./pagination";

describe("Pagination", () => {
  it("computes a compact page window", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
    expect(pageWindow(2, 4)).toEqual([1, 2, 3, 4]);
  });

  it("renders links that keep the current filters", () => {
    render(<Pagination query={parseSearchParams({ city: "jatt", page: "2" })} total={30} pageSize={12} />);
    expect(screen.getByRole("link", { name: "التالي" })).toHaveAttribute("href", "/courses?city=jatt&page=3");
    expect(screen.getByRole("link", { name: "السابق" })).toHaveAttribute("href", "/courses?city=jatt");
    expect(screen.getByRole("link", { current: "page" })).toHaveTextContent("2");
  });

  it("renders nothing for a single page", () => {
    const { container } = render(<Pagination query={parseSearchParams({})} total={5} pageSize={12} />);
    expect(container).toBeEmptyDOMElement();
  });
});
