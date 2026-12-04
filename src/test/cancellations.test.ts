import { describe, expect, it } from "vitest";
import { cancellationInput, canCancelRecords } from "@/lib/cancellations";

describe("anulaciones", () => {
  const input = { registroId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", motivo: "Registro duplicado" };
  it("permite anular abonos", () => {
    expect(cancellationInput.parse({ ...input, tipo: "abono" }).tipo).toBe("abono");
  });
  it("permite anular préstamos", () => {
    expect(cancellationInput.parse({ ...input, tipo: "prestamo" }).tipo).toBe("prestamo");
  });
  it("rechaza motivos vacíos", () => {
    expect(cancellationInput.safeParse({ ...input, tipo: "abono", motivo: "   " }).success).toBe(false);
  });
  it("rechaza identificadores inválidos", () => {
    expect(cancellationInput.safeParse({ ...input, tipo: "abono", registroId: "" }).success).toBe(false);
  });
  it("permite la opción a administradores y cobradores", () => {
    expect(canCancelRecords("admin")).toBe(true);
    expect(canCancelRecords("admin_ruta")).toBe(true);
    expect(canCancelRecords("cobrador")).toBe(true);
    expect(canCancelRecords("invitado")).toBe(false);
    expect(canCancelRecords(undefined)).toBe(false);
  });
});