import { describe, expect, it } from "vitest";
import { computeCuadreGeneral, computeLoanProgress, isLoanCollectionDue } from "@/lib/loans";

const loan = { monto: 1000, total: 1200, cuota_diaria: 60, plazo_dias: 20, fecha_inicio: "2026-12-07", pagos: [] };

describe("primer cobro al siguiente día", () => {
  it("no exige una cuota el 7 de diciembre y exige la primera el 8", () => {
    const today = computeLoanProgress(loan, [], new Date(2026, 11, 7, 23, 59));
    const tomorrow = computeLoanProgress(loan, [], new Date(2026, 11, 8, 0, 0));
    expect(today.esperadoHastaHoy).toBe(0);
    expect(today.estaAtrasado).toBe(false);
    expect(tomorrow.esperadoHastaHoy).toBe(60);
    expect(tomorrow.diasTranscurridos).toBe(1);
  });
  it("activa el primer cobro al cambiar el año sin esperar 24 horas", () => {
    expect(isLoanCollectionDue("2026-12-31", new Date(2026, 11, 31, 23, 59))).toBe(false);
    expect(isLoanCollectionDue("2026-12-31", new Date(2027, 0, 1, 0, 0))).toBe(true);
  });
  it("excluye el préstamo de esperado hoy sin quitar su desembolso ni saldo", () => {
    const today = computeCuadreGeneral([loan], new Date(2026, 11, 7));
    expect(today.esperadoHoy).toBe(0);
    expect(today.totalPrestado).toBe(1000);
    expect(today.saldoPorCobrar).toBe(1200);
    expect(today.prestamosActivos).toBe(1);
    expect(computeCuadreGeneral([loan], new Date(2026, 11, 8)).esperadoHoy).toBe(60);
  });
});