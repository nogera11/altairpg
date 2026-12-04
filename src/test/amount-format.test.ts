import { describe, expect, it } from "vitest";
import {
  canonicalizeAmountText,
  caretAfterDigits,
  countDigitsBeforeCaret,
  formatAmountWithThousands,
} from "@/lib/amounts";

describe("formatAmountWithThousands", () => {
  it("pone un punto por cada mil", () => {
    expect(formatAmountWithThousands("1500")).toBe("1.500");
    expect(formatAmountWithThousands("1000")).toBe("1.000");
    expect(formatAmountWithThousands("999")).toBe("999");
    expect(formatAmountWithThousands("1234567")).toBe("1.234.567");
  });

  it("mantiene la coma de los centavos", () => {
    expect(formatAmountWithThousands("1500,50")).toBe("1.500,50");
  });

  it("mantiene el punto de los centavos escrito por el usuario", () => {
    expect(formatAmountWithThousands("1500.5")).toBe("1.500.5");
  });

  it("no agrupa una coma sin dígitos enteros", () => {
    expect(formatAmountWithThousands(",50")).toBe(",50");
  });
});

describe("canonicalizeAmountText", () => {
  it("lee 1.500 como mil quinientos", () => {
    expect(canonicalizeAmountText("1.500")).toBe("1500");
    expect(canonicalizeAmountText("15.000")).toBe("15000");
  });

  it("mantiene la coma de los centavos", () => {
    expect(canonicalizeAmountText("1.500,50")).toBe("1500,50");
  });

  it("mantiene un punto que abre centavos", () => {
    expect(canonicalizeAmountText("1.50")).toBe("1.50");
  });

  it("al borrar un dígito de un número entero se mantiene entero", () => {
    expect(canonicalizeAmountText("1.50", "1500")).toBe("150");
    expect(canonicalizeAmountText("15.00", "15000")).toBe("1500");
  });

  it("al borrar un dígito con centavos no cambia el separador decimal", () => {
    expect(canonicalizeAmountText("1.5", "1.50")).toBe("1.5");
  });

  it("sigue leyendo texto pegado con miles y centavos", () => {
    expect(canonicalizeAmountText("1,234.56")).toBe("1234.56");
  });
});

describe("caret helpers", () => {
  it("cuenta los dígitos escritos antes del cursor", () => {
    expect(countDigitsBeforeCaret("1.500", 4)).toBe(3);
    expect(countDigitsBeforeCaret("1.500", 0)).toBe(0);
  });

  it("devuelve la posición justo después de esos dígitos", () => {
    expect(caretAfterDigits("1.500", 3)).toBe(4);
    expect(caretAfterDigits("1.500", 0)).toBe(0);
    expect(caretAfterDigits("1.500", 9)).toBe(5);
  });
});
