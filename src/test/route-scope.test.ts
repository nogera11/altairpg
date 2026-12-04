import { describe, expect, it } from "vitest";
import { pendingRouteLoans, resolveRouteWorker } from "@/lib/route-scope";

describe("Daily route after registering an installment", () => {
  const today = new Date(2026, 11, 4, 23, 59);
  const makeLoan = (id: string, clientId: string, monto?: number) => ({
    id,
    clientes: { id: clientId },
    pagos: monto === undefined ? [] : [{ monto, created_at: today.toISOString() }],
  });

  it("hides a client after a partial installment today", () => {
    expect(pendingRouteLoans([makeLoan("loan-1", "ana", 10), makeLoan("loan-2", "luis")], today)
      .map((loan) => loan.id)).toEqual(["loan-2"]);
  });
  it("also hides a persisted zero installment visit today", () => {
    expect(pendingRouteLoans([makeLoan("loan-1", "ana", 0)], today)).toEqual([]);
  });
  it("hides every loan belonging to the client who paid", () => {
    expect(pendingRouteLoans([makeLoan("loan-1", "ana", 10), makeLoan("loan-2", "ana")], today)).toEqual([]);
  });
  it("returns the client at the next local calendar day, not after 24 hours", () => {
    const loan = makeLoan("loan-1", "ana", 10);
    expect(pendingRouteLoans([loan], new Date(2026, 11, 5, 0, 0))).toEqual([loan]);
  });
  it("keeps clients without any installment visible", () => {
    const loan = makeLoan("loan-1", "ana");
    expect(pendingRouteLoans([loan], today)).toEqual([loan]);
  });
});

describe("Route worker selection", () => {
  it("keeps a collector on their own clients regardless of selection", () => {
    expect(resolveRouteWorker("cobrador", "cobrador-ana", "cobrador-luis", [{ userId: "cobrador-luis" }])).toBe("cobrador-ana");
  });
  it("allows an administrator to select one worker from their team", () => {
    expect(resolveRouteWorker("admin", "admin-general", "cobrador-luis", [{ userId: "cobrador-ana" }, { userId: "cobrador-luis" }])).toBe("cobrador-luis");
  });
  it("allows route administrators to select their managed worker", () => {
    expect(resolveRouteWorker("admin_ruta", "admin-ruta-norte", "cobrador-ana", [{ userId: "cobrador-ana" }])).toBe("cobrador-ana");
  });
  it("rejects a route outside the route administrator's managed team", () => {
    expect(resolveRouteWorker("admin_ruta", "admin-ruta-norte", "cobrador-sur", [{ userId: "cobrador-ana" }])).toBeNull();
  });
  it("does not combine routes before a manager chooses one", () => {
    expect(resolveRouteWorker("admin", "admin-general", "", [{ userId: "cobrador-ana" }])).toBeNull();
  });
  it("waits until the role has loaded", () => {
    expect(resolveRouteWorker(undefined, "admin-general", "cobrador-ana", [{ userId: "cobrador-ana" }])).toBeNull();
  });
});