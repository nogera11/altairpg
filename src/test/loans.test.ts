import { describe, expect, it } from "vitest";
import { calculateLoanSummary, computeLoanProgress } from "@/lib/loans";

describe("ALTAiR loan calculations", () => {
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
});