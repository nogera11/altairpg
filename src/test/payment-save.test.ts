import { beforeEach, describe, expect, it, vi } from "vitest";
import { savePaymentWithReceipt, refreshPaymentViews } from "@/lib/payment-save";
import { QueryClient } from "@tanstack/react-query";
const mock = vi.hoisted(() => ({ insert: vi.fn(), read: vi.fn(), select: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => table === "pagos" ? {
  insert: (value: unknown) => { mock.insert(value); return { select: () => ({ single: mock.select }) }; },
} : { select: () => ({ eq: () => ({ single: mock.read }) }) } } }));
const client = { clienteNombre: "Cliente de prueba", clienteTelefono: "5512345678" };
beforeEach(() => {
  vi.clearAllMocks();
  mock.select.mockResolvedValue({ data: { id: "p1", monto: 60, created_at: "2026-12-29T17:00:00Z" }, error: null });
  mock.read.mockResolvedValue({ data: { total: 1200, cuota_diaria: 60, pagos: [] }, error: null });
});
describe("saved payment receipts", () => {
  it("uses the saved payment timestamp and does not double count the inserted row", async () => {
    mock.read.mockResolvedValue({ data: { total: 1200, cuota_diaria: 60, pagos: [{ id: "p1", monto: 60, created_at: "2026-12-29T17:00:00Z" }] }, error: null });
    const result = await savePaymentWithReceipt("loan", 60, client);
    expect(result.receipt).toMatchObject({ saldo: 1140, cuotasRestantes: 19, createdAt: "2026-12-29T17:00:00Z" });
    expect(mock.insert).toHaveBeenCalledTimes(1);
  });
  it("keeps zero visits saved without a receipt", async () => {
    expect(await savePaymentWithReceipt("loan", 0, client)).toEqual({ receipt: null, receiptUnavailable: false });
    expect(mock.insert).toHaveBeenCalledWith({ prestamo_id: "loan", monto: 0 });
    expect(mock.read).not.toHaveBeenCalled();
  });
  it("does not offer a receipt when the insert failed", async () => {
    mock.select.mockResolvedValue({ data: null, error: new Error("denied") });
    await expect(savePaymentWithReceipt("loan", 60, client)).rejects.toThrow("denied");
    expect(mock.read).not.toHaveBeenCalled();
  });
  it("does not retry or fail a saved payment when reading its receipt fails", async () => {
    mock.read.mockRejectedValue(new Error("offline"));
    expect(await savePaymentWithReceipt("loan", 60, client)).toEqual({ receipt: null, receiptUnavailable: true });
    expect(mock.insert).toHaveBeenCalledTimes(1);
  });
  it("refreshes all payment-dependent screens", async () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    await refreshPaymentViews(queryClient);
    for (const key of ["historial-creditos", "ruta-loans", "resumen-data", "route-cash", "existing-client-details", "admin-worker-portfolio", "anulaciones"])
      expect(invalidate).toHaveBeenCalledWith({ queryKey: [key] });
  });
});
