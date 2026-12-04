import { describe, expect, it } from "vitest";
import { telHref } from "@/lib/phone";

describe("telHref", () => {
  it("quita espacios y guiones para dejar solo el número", () => {
    expect(telHref("55 1234 5678")).toBe("tel:5512345678");
    expect(telHref("55-123-456-789")).toBe("tel:55123456789");
  });

  it("conserva la lada internacional cuando empieza con más", () => {
    expect(telHref("+52 55 1234 5678")).toBe("tel:+525512345678");
  });

  it("ignora paréntesis y demás símbolos", () => {
    expect(telHref("(55) 1234-5678")).toBe("tel:5512345678");
  });

  it("devuelve null cuando no hay ningún dígito", () => {
    expect(telHref("")).toBeNull();
    expect(telHref("   ")).toBeNull();
    expect(telHref("sin teléfono")).toBeNull();
    expect(telHref(null)).toBeNull();
    expect(telHref(undefined)).toBeNull();
  });
});
