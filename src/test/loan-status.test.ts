import { describe, expect, it } from "vitest";

import { computeLoanProgress, describeLoanStatus } from "@/lib/loans";

describe("Historial de crédito: estado del crédito", () => {
  const loan = { total: 1200, cuota_diaria: 60, plazo_dias: 20, fecha_inicio: "2026-12-01" };
  const now = new Date(2026, 11, 10, 12);

  it("calls a fully paid credit liquidado", () => {
    const progress = computeLoanProgress(
      loan,
      [{ monto: 1200, created_at: "2026-12-09T18:00:00.000Z" }],
      now,
    );
    expect(describeLoanStatus(progress)).toBe("liquidado");
  });

  it("calls an unpaid credit atrasado", () => {
    const progress = computeLoanProgress(loan, [], now);
    expect(describeLoanStatus(progress)).toBe("atrasado");
  });

  it("calls a credit that keeps up al_corriente", () => {
    const progress = computeLoanProgress(
      loan,
      [{ monto: 600, created_at: "2026-12-09T18:00:00.000Z" }],
      now,
    );
    expect(describeLoanStatus(progress)).toBe("al_corriente");
  });
});
