import { describe, expect, it } from "vitest";
import {
  canAccessAuthenticatedPath,
  DEFAULT_WORKER_PERMISSIONS,
  permissionForPath,
  resolveWorkerPermissions,
} from "@/lib/worker-permissions";

describe("worker permissions", () => {
  it("keeps all four functions enabled when a collector has no custom row", () => {
    expect(resolveWorkerPermissions(null)).toEqual(DEFAULT_WORKER_PERMISSIONS);
  });

  it("preserves a revoked permission instead of replacing it with the default", () => {
    expect(resolveWorkerPermissions({ registrar_abonos: false }).registrar_abonos).toBe(false);
  });

  it("maps each protected screen to the function the route administrator controls", () => {
    expect(permissionForPath("/nuevo-prestamo")).toBe("crear_prestamos");
    expect(permissionForPath("/anulaciones")).toBe("anular_registros");
    expect(permissionForPath("/resumen")).toBe("ver_reportes");
    expect(permissionForPath("/historial")).toBe("ver_reportes");
  });

  it("denies a collector a screen whose function was revoked", () => {
    const permissions = resolveWorkerPermissions({ crear_prestamos: false });
    expect(canAccessAuthenticatedPath("/nuevo-prestamo", "cobrador", permissions)).toBe(false);
    expect(canAccessAuthenticatedPath("/ruta", "cobrador", permissions)).toBe(true);
  });

  it("makes permission control exclusive to route administrators", () => {
    expect(canAccessAuthenticatedPath("/permisos", "admin_ruta", DEFAULT_WORKER_PERMISSIONS)).toBe(true);
    expect(canAccessAuthenticatedPath("/permisos", "admin", DEFAULT_WORKER_PERMISSIONS)).toBe(false);
    expect(canAccessAuthenticatedPath("/permisos", "cobrador", DEFAULT_WORKER_PERMISSIONS)).toBe(false);
  });
});
