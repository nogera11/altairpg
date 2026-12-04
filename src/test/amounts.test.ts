import { describe, expect, it } from "vitest";
import {
  canonicalizeAmountText,
  caretAfterDigits,
  countDigitsBeforeCaret,
  formatAmountWithThousands,
  parseAmountText,
  sanitizeAmountText,
} from "@/lib/amounts";

describe("sanitizeAmountText", () => {
  it("mantiene los decimales escritos con punto", () => {
    expect(sanitizeAmountText("1500.50")).toBe("1500.50");
  });

  it("mantiene los decimales escritos con coma", () => {
    expect(sanitizeAmountText("1500,50")).toBe("1500,50");
  });

  it("recorta los decimales a dos cifras", () => {
    expect(sanitizeAmountText("1500.5555")).toBe("1500.55");
  });

  it("quita letras y separadores extra", () => {
    expect(sanitizeAmountText("1,2.3a4,5")).toBe("1234,5");
  });
});

describe("parseAmountText", () => {
  it("lee 1500.50 como 1500.5", () => {
    expect(parseAmountText("1500.50")).toBe(1500.5);
  });

  it("lee 1500,50 como 1500.5", () => {
    expect(parseAmountText("1500,50")).toBe(1500.5);
  });

  it("lee 0.50 como medio peso", () => {
    expect(parseAmountText("0.50")).toBe(0.5);
  });

  it("trata la coma final como decimal y el punto como agrupación", () => {
    expect(parseAmountText("1.234,56")).toBe(1234.56);
    expect(parseAmountText("1,234.56")).toBe(1234.56);
  });

  it("rechaza texto vacío o incompleto", () => {
    expect(parseAmountText("")).toBeNaN();
    expect(parseAmountText(",")).toBeNaN();
    expect(parseAmountText("abc")).toBeNaN();
  });
});
