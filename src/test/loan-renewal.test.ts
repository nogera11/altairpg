import { describe, expect, it } from "vitest";
import { canRenewCredit, renewalClientSearch } from "@/lib/loan-renewal";

describe("Nuevo préstamo desde liquidados", () => {
  const cliente = "aaaaaaaa-1111-4111-8111-111111111111";
  it("permite renovar un crédito liquidado", () => {
    expect(canRenewCredit("liquidado", cliente)).toBe(true);
    expect(canRenewCredit("atrasado", cliente)).toBe(false);
    expect(canRenewCredit("al_corriente", cliente)).toBe(false);
  });
  it("conserva el cliente seleccionado para el formulario", () => {
    expect(renewalClientSearch({ cliente })).toEqual({ cliente });
  });
  it("no selecciona un cliente con identificador inválido o ausente", () => {
    expect(renewalClientSearch({ cliente: "invalido" })).toEqual({});
    expect(renewalClientSearch({})).toEqual({});
  });
});