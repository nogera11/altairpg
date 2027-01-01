import { z } from "zod";

export const WORKER_PERMISSION_DEFINITIONS = [
  {
    key: "crear_prestamos",
    label: "Crear clientes y préstamos",
    description: "Abrir Nuevo préstamo y guardar clientes y créditos.",
  },
  {
    key: "registrar_abonos",
    label: "Registrar abonos",
    description: "Registrar cobros desde Ruta e Historial de crédito.",
  },
  {
    key: "anular_registros",
    label: "Anular registros",
    description: "Anular sus propios abonos y préstamos.",
  },
  {
    key: "ver_reportes",
    label: "Ver resumen e historial",
    description: "Consultar Resumen, Cuadre General e Historial de crédito.",
  },
] as const;

export type WorkerPermissionKey = (typeof WORKER_PERMISSION_DEFINITIONS)[number]["key"];
export type WorkerRole = "admin" | "admin_ruta" | "cobrador";

export interface WorkerPermissions {
  crear_prestamos: boolean;
  registrar_abonos: boolean;
  anular_registros: boolean;
  ver_reportes: boolean;
}

export const DEFAULT_WORKER_PERMISSIONS: WorkerPermissions = {
  crear_prestamos: true,
  registrar_abonos: true,
  anular_registros: true,
  ver_reportes: true,
};

export const workerPermissionsInput = z.object({
  userId: z.string().uuid(),
  crear_prestamos: z.boolean(),
  registrar_abonos: z.boolean(),
  anular_registros: z.boolean(),
  ver_reportes: z.boolean(),
});

export function resolveWorkerPermissions(
  row?: Partial<WorkerPermissions> | null,
): WorkerPermissions {
  return {
    crear_prestamos: row?.crear_prestamos ?? true,
    registrar_abonos: row?.registrar_abonos ?? true,
    anular_registros: row?.anular_registros ?? true,
    ver_reportes: row?.ver_reportes ?? true,
  };
}

export function permissionForPath(pathname: string): WorkerPermissionKey | null {
  if (pathname === "/nuevo-prestamo") return "crear_prestamos";
  if (pathname === "/anulaciones") return "anular_registros";
  if (pathname === "/resumen" || pathname === "/historial") return "ver_reportes";
  return null;
}

export function canAccessAuthenticatedPath(
  pathname: string,
  role: WorkerRole | undefined,
  permissions: WorkerPermissions,
): boolean {
  if (!role) return false;
  if (pathname === "/historico") return role === "admin" || role === "admin_ruta";
  if (pathname === "/permisos") return role === "admin_ruta";
  if (role !== "cobrador") return true;
  const permission = permissionForPath(pathname);
  return permission ? permissions[permission] : true;
}
