import { render, screen } from "@testing-library/react";
import { FormField } from "../form-field";
import { Input } from "../input";

describe("<FormField>", () => {
  it("associates label, hint and control", () => {
    render(
      <FormField label="اسم الدورة" hint="اسم واضح" required>
        {(control) => <Input {...control} />}
      </FormField>,
    );
    const input = screen.getByLabelText(/اسم الدورة/);
    expect(input).toHaveAccessibleDescription("اسم واضح");
    expect(input).toBeRequired();
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("announces errors and marks the control invalid", () => {
    render(
      <FormField label="السعر" error="يجب أن يكون السعر أكبر من صفر">
        {(control) => <Input {...control} />}
      </FormField>,
    );
    const input = screen.getByLabelText(/السعر/);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("يجب أن يكون السعر أكبر من صفر");
    expect(screen.getByRole("alert")).toHaveTextContent("يجب أن يكون السعر أكبر من صفر");
  });

  it("marks optional fields", () => {
    render(<FormField label="الهاتف">{(control) => <Input {...control} />}</FormField>);
    expect(screen.getByText(/اختياري/)).toBeInTheDocument();
  });
});
