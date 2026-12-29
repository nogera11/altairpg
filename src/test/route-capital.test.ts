import { describe, expect, it } from "vitest";
import { canAddRouteCapital, capitalMovementAmount, computeContinuousCash, readRouteCash, validateCapitalAmount } from "@/lib/route-capital";

describe("Capital adicional por ruta", () => {
  it("permite administradores generales", () => expect(canAddRouteCapital("admin")).toBe(true));
  it("permite administradores de ruta", () => expect(canAddRouteCapital("admin_ruta")).toBe(true));
  it("no permite cobradores", () => expect(canAddRouteCapital("cobrador")).toBe(false));
  it("rechaza un rol no cargado", () => expect(canAddRouteCapital(undefined)).toBe(false));
  it("acepta capital decimal con coma", () => expect(validateCapitalAmount("1500,50")).toEqual({ amount: 1500.5, error: null }));
  it("acepta capital decimal con punto", () => expect(validateCapitalAmount("1500.50").amount).toBe(1500.5));
  it("rechaza cero", () => expect(validateCapitalAmount("0").error).not.toBeNull());
  it("rechaza negativos", () => expect(validateCapitalAmount("-20").error).not.toBeNull());
  it("rechaza vacíos", () => expect(validateCapitalAmount("").error).not.toBeNull());
  it("conserva la caja anterior y el total acumulado recibido", () => {
    expect(readRouteCash({ capitalHoy: 100, abonosHoy: 30, desembolsosHoy: 10, cajaAnterior: 500, cajaActual: 620 }).cajaActual).toBe(620);
  });
  it("no muestra ceros inventados ante una respuesta incompleta", () => expect(() => readRouteCash({})).toThrow());
  it("suma capital sin sustituir abonos ni desembolsos", () => expect(computeContinuousCash(500, 100, 30, 10)).toBe(620));
  it("arrastra el saldo anterior en un día sin movimientos", () => expect(computeContinuousCash(620, 0, 0, 0)).toBe(620));
  it("conserva decimales al incorporar capital", () => expect(computeContinuousCash(-100, 1500.5, 20.2, 50.1)).toBe(1370.6));
  it("Agregar suma el monto ingresado", () => expect(capitalMovementAmount(1500.5, "agregar")).toBe(1500.5));
  it("Retirar descuenta el monto ingresado", () => expect(capitalMovementAmount(1500.5, "retirar")).toBe(-1500.5));
  it("retirar conserva abonos y desembolsos en la caja continua", () => expect(computeContinuousCash(2000, capitalMovementAmount(500, "retirar"), 100, 200)).toBe(1400));
  it("arrastra el retiro al día siguiente", () => expect(computeContinuousCash(1400, 0, 0, 0)).toBe(1400));
});