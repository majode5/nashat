import { z } from "zod";
import { AppError } from "@/lib/errors";
import { fieldError, fieldErrorsFromZod, fieldValue, formErrorFromException, formValues } from "./index";

describe("form helpers", () => {
  it("never echoes secret fields or action metadata", () => {
    const data = new FormData();
    data.set("email", "a@b.co");
    data.set("password", "secret");
    data.set("$ACTION_ID_1", "x");
    expect(formValues(data, ["password"])).toEqual({ email: "a@b.co" });
  });

  it("keeps the first error per field", () => {
    const schema = z.object({ name: z.string().min(2, "short").max(1, "never") });
    const result = schema.safeParse({ name: "a" });
    expect(fieldErrorsFromZod(result.error!)).toEqual({ name: "short" });
  });

  it("maps AppErrors and hides unexpected ones", () => {
    const appError = new AppError("CONFLICT", "x", {
      userMessage: "مستخدم",
      details: { fieldErrors: { email: "مستخدم" } },
    });
    const state = formErrorFromException(appError, { email: "a@b.co" }, "عام");
    expect(fieldError(state, "email")).toBe("مستخدم");
    expect(fieldValue(state, "email")).toBe("a@b.co");

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(formErrorFromException(new Error("db password=hunter2"), {}, "عام")).toEqual({
      status: "error",
      message: "عام",
      values: {},
    });
    spy.mockRestore();
  });
});
