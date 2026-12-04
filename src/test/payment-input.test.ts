import { describe, expect, it } from "vitest";
import { validatePaymentAmount } from "@/lib/payment-input";

describe("Abonos desde el historial", () => {
  it("permite una visita con cero", () => {
    expect(validatePaymentAmount("0", 100)).toEqual({ error: null, amount: 0 });
  });
  it("acepta decimales con coma", () => {
    expect(validatePaymentAmount("30,50", 100)).toEqual({ error: null, amount: 30.5 });
  });
  it("rechaza superar el saldo", () => {
    expect(validatePaymentAmount("101", 100).error).toBeTruthy();
  });
  it("rechaza créditos liquidados", () => {
    expect(validatePaymentAmount("0", 0).error).toBeTruthy();
  });
});