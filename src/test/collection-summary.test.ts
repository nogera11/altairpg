import { describe, expect, it } from "vitest";
import { summarizeCollections } from "@/lib/collection-summary";

const now = new Date(2026, 11, 3, 13);
const payment = (monto: number, day: number, cobrador_id: string | null) => ({
  monto,
  created_at: new Date(2026, 10, day, 10).toISOString(),
  cobrador_id,
});

describe("collection comparisons", () => {
  it("groups collections by the collector who registered each payment", () => {
    const result = summarizeCollections([
      payment(60, 30, "ana"), payment(40, 31, "ana"), payment(75, 30, "luis"),
    ], ["ana", "luis", "zero"], now);
    expect(result.workers).toEqual([
      { id: "ana", total: 100, count: 2 },
      { id: "luis", total: 75, count: 1 },
      { id: "zero", total: 0, count: 0 },
    ]);
  });

  it("shows seven local calendar days including zero days, excluding older and future payments", () => {
    const result = summarizeCollections([
      payment(500, 26, "ana"), payment(20, 27, "ana"), payment(35, 30, "ana"),
      payment(10, 33, "ana"), payment(900, 34, "ana"),
    ], ["ana"], now);
    expect(result.days).toEqual([
      { id: "2026-11-27", total: 20, count: 1 },
      { id: "2026-11-28", total: 0, count: 0 },
      { id: "2026-11-29", total: 0, count: 0 },
      { id: "2026-11-30", total: 35, count: 1 },
      { id: "2026-12-01", total: 0, count: 0 },
      { id: "2026-12-02", total: 0, count: 0 },
      { id: "2026-12-03", total: 10, count: 1 },
    ]);
    expect(result.workers).toEqual([{ id: "ana", total: 65, count: 3 }]);
  });
});