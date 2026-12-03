import { describe, expect, it } from "vitest";
import { computeCuadreGeneral, computeLoanProgress, computeWorkerPortfolioStats, calculateLoanSummary } from "@/lib/loans";

describe("ALTAiR loan calculations", () => {
  const visitLoan = { total: 1200, cuota_diaria: 60, plazo_dias: 20, fecha_inicio: "2026-12-10" };
  const visitDate = new Date(2026, 11, 10, 12);

  it("marks a zero payment today as overdue without reducing the balance or increasing collections", () => {
    const result = computeLoanProgress(visitLoan, [{ monto: 0, created_at: visitDate.toISOString() }], visitDate);
    expect(result.estaAtrasado).toBe(true);
    expect(result.diasAtraso).toBe(1);
    expect(result.saldoRestante).toBe(1200);
    expect(result.totalPagado).toBe(0);
    expect(result.pagadoHoy).toBe(0);
  });

  it("leaves an unvisited loan pending rather than overdue", () => {
    expect(computeLoanProgress(visitLoan, [], visitDate).estaAtrasado).toBe(false);
  });

  it("does not mark a zero visit overdue if a positive payment is also registered today", () => {
    const payments = [0, 60].map((monto) => ({ monto, created_at: visitDate.toISOString() }));
    const result = computeLoanProgress(visitLoan, payments, visitDate);
    expect(result.estaAtrasado).toBe(false);
    expect(result.pagadoHoy).toBe(60);
    expect(result.saldoRestante).toBe(1140);
  });

  it("calculates total with interest and daily installment", () => {
    const res = calculateLoanSummary(1000, 20, 20);
    expect(res.total).toBe(1200);
    expect(res.cuotaDiaria).toBe(60);
  });

  it("detects overdue loans and remaining balance", () => {
    const now = new Date(2026, 11, 10, 12, 0, 0); // 2026-12-10
    const progress = computeLoanProgress(
      {
        total: 1200,
        cuota_diaria: 60,
        plazo_dias: 20,
        fecha_inicio: "2026-12-05", // 5 days elapsed -> expected 300
      },
      [{ monto: 120, created_at: new Date(2026, 11, 6, 10, 0, 0).toISOString() }],
      now,
    );
    expect(progress.saldoRestante).toBe(1080);
    expect(progress.estaAtrasado).toBe(true);
    expect(progress.diasAtraso).toBe(3);
  });

  it("computes worker portfolio totals: prestado, cobrado, atrasado (<=3d), en riesgo (>5d)", () => {
    const now = new Date(2026, 11, 10, 12, 0, 0); // 2026-12-10
    const stats = computeWorkerPortfolioStats(
      [
        {
          // 3 days overdue: started Dec 5 (5 days), expected 300, paid 120 -> deficit 180 (3 days), remaining 1080
          monto: 1000,
          total: 1200,
          cuota_diaria: 60,
          plazo_dias: 20,
          fecha_inicio: "2026-12-05",
          pagos: [{ monto: 120, created_at: new Date(2026, 11, 6, 10, 0, 0).toISOString() }],
        },
        {
          // 6 days overdue: started Dec 2 (8 days), expected 480, paid 120 -> deficit 360 (6 days), remaining 1080
          monto: 1000,
          total: 1200,
          cuota_diaria: 60,
          plazo_dias: 20,
          fecha_inicio: "2026-12-02",
          pagos: [{ monto: 120, created_at: new Date(2026, 11, 3, 10, 0, 0).toISOString() }],
        },
      ],
      now,
    );
    expect(stats.montoTotalPrestado).toBe(2000);
    expect(stats.montoCobrado).toBe(240);
    expect(stats.montoAtrasado).toBe(1080);
    expect(stats.montoEnRiesgo).toBe(1080);
  });

  it("builds the general cash cuadre: prestado, cobrado, saldo, cobrado vs esperado hoy", () => {
    const now = new Date(2026, 11, 10, 12, 0, 0); // 2026-12-10
    const cuadre = computeCuadreGeneral(
      [
        {
          // 3 days overdue -> atrasado, nothing paid today
          monto: 1000,
          total: 1200,
          cuota_diaria: 60,
          plazo_dias: 20,
          fecha_inicio: "2026-12-05",
          pagos: [{ monto: 120, created_at: new Date(2026, 11, 6, 10, 0, 0).toISOString() }],
        },
        {
          // 6 days overdue -> en riesgo, nothing paid today
          monto: 1000,
          total: 1200,
          cuota_diaria: 60,
          plazo_dias: 20,
          fecha_inicio: "2026-12-02",
          pagos: [{ monto: 120, created_at: new Date(2026, 11, 3, 10, 0, 0).toISOString() }],
        },
        {
          // on time, paid today's cuota
          monto: 500,
          total: 600,
          cuota_diaria: 30,
          plazo_dias: 20,
          fecha_inicio: "2026-12-09",
          pagos: [{ monto: 30, created_at: new Date(2026, 11, 10, 9, 0, 0).toISOString() }],
        },
      ],
      now,
    );

    expect(cuadre.totalPrestado).toBe(2500);
    expect(cuadre.totalCobrado).toBe(270);
    expect(cuadre.saldoPorCobrar).toBe(2730);
    expect(cuadre.cobradoHoy).toBe(30);
    expect(cuadre.esperadoHoy).toBe(150);
    expect(cuadre.diferenciaHoy).toBe(-120);
    expect(cuadre.montoAtrasado).toBe(1080);
    expect(cuadre.montoEnRiesgo).toBe(1080);
    expect(cuadre.prestamosActivos).toBe(3);
    expect(cuadre.clientesAlCorriente).toBe(1);
    expect(cuadre.clientesAtrasados).toBe(1);
    expect(cuadre.clientesEnRiesgo).toBe(1);
  });
});