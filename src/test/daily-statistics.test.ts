import { describe, expect, it } from "vitest";
import { computeDailyStatistics, type DailyStatisticsLoan } from "@/lib/daily-statistics";

const now = new Date(2026, 11, 4, 12);
const timestamp = now.toISOString();
const loan: DailyStatisticsLoan = { id: "loan1", cliente_id: "client1", total: 1200, cuota_diaria: 60, fecha_inicio: "2026-12-01", clientes: { created_at: timestamp }, pagos: [] };

describe("estadísticas diarias", () => {
  it("includes the new loan in the collection goal only from the next day", () => {
    const newLoan = { ...loan, fecha_inicio: "2026-12-07", clientes: { created_at: new Date(2026, 11, 7, 12).toISOString() } };
    const creationDay = computeDailyStatistics([newLoan], new Date(2026, 11, 7, 23, 59));
    expect(creationDay.totalACobrar).toBe(0);
    expect(creationDay.creditosPorCobrar).toBe(0);
    expect(creationDay.clientesPorCobrar).toBe(0);
    expect(creationDay.clientesNuevos).toBe(1);
    const firstCollection = computeDailyStatistics([newLoan], new Date(2026, 11, 8, 0, 0));
    expect(firstCollection.totalACobrar).toBe(60);
    expect(firstCollection.creditosPorCobrar).toBe(1);
    expect(firstCollection.clientesPorCobrar).toBe(1);
  });
  it("cuenta visitas cero sin sumar recaudo ni créditos abonados", () => {
    const stats = computeDailyStatistics([{ ...loan, pagos: [{ monto: 0, created_at: timestamp }] }], now);
    expect(stats.creditosVisitados).toBe(1);
    expect(stats.creditosAbonados).toBe(0);
    expect(stats.creditosPorCobrar).toBe(0);
    expect(stats.cobradoHoy).toBe(0);
    expect(stats.totalACobrar).toBe(60);
    expect(stats.porcentajeVisitados).toBe(100);
  });
  it("deduplica clientes y cuenta cada crédito una sola vez", () => {
    const stats = computeDailyStatistics([loan, { ...loan, id: "loan2", pagos: [{ monto: 30, created_at: timestamp }, { monto: 30, created_at: timestamp }] }], now);
    expect(stats.clientesNuevos).toBe(1);
    expect(stats.clientesVisitados).toBe(1);
    expect(stats.clientesPorCobrar).toBe(0);
    expect(stats.creditosPorCobrar).toBe(1);
    expect(stats.creditosAbonados).toBe(1);
    expect(stats.porcentajeAbonados).toBe(50);
    expect(stats.totalACobrar).toBe(120);
    expect(stats.porcentajeRecaudo).toBe(50);
  });
  it("conserva la meta al liquidar hoy y excluye créditos liquidados antes", () => {
    const yesterday = new Date(2026, 11, 3, 12).toISOString();
    const stats = computeDailyStatistics([
      { ...loan, pagos: [{ monto: 1190, created_at: yesterday }, { monto: 10, created_at: timestamp }] },
      { ...loan, id: "paid", pagos: [{ monto: 1200, created_at: yesterday }] },
    ], now);
    expect(stats.totalACobrar).toBe(10);
    expect(stats.cobradoHoy).toBe(10);
    expect(stats.creditosDelDia).toBe(1);
    expect(stats.porcentajeRecaudo).toBe(100);
  });
  it("usa el día local y descarta préstamos futuros", () => {
    const stats = computeDailyStatistics([{ ...loan, fecha_inicio: "2026-12-05" }], now);
    expect(stats.creditosDelDia).toBe(0);
    expect(stats.totalACobrar).toBe(0);
    expect(stats.porcentajeRecaudo).toBe(0);
  });
});