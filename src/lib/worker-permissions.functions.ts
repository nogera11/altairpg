import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { displayWorkerName } from "@/lib/username";
import {
  resolveWorkerPermissions,
  workerPermissionsInput,
  type WorkerPermissions,
} from "@/lib/worker-permissions";

export interface ManagedWorkerPermissions {
  userId: string;
  username: string;
  permissions: WorkerPermissions;
}

async function requireRouteAdmin(
  supabase: { rpc: (fn: "has_role", args: { _user_id: string; _role: "admin_ruta" }) => PromiseLike<{ data: boolean | null; error: unknown }> },
  userId: string,
) {
  const { data: allowed, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin_ruta",
  });
  if (error || !allowed) {
    throw new Error("Solo el administrador de ruta puede controlar estos permisos.");
  }
}

export const listManagedWorkerPermissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ManagedWorkerPermissions[]> => {
    await requireRouteAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: workers, error: workersError } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("created_by", context.userId)
      .eq("role", "cobrador")
      .order("created_at", { ascending: false });
    if (workersError) throw new Error("No se pudo cargar el equipo.");
    if (!workers?.length) return [];

    const userIds = workers.map((worker) => worker.user_id);
    const [{ data: permissionRows, error: permissionsError }, { data: usersData, error: usersError }] = await Promise.all([
      supabaseAdmin
        .from("cobrador_permisos")
        .select("user_id, crear_prestamos, registrar_abonos, anular_registros, ver_reportes")
        .in("user_id", userIds),
      supabaseAdmin.auth.admin.listUsers({ perPage: 200 }),
    ]);
    if (permissionsError || usersError) throw new Error("No se pudieron cargar los permisos.");

    const emailById = new Map((usersData?.users ?? []).map((user) => [user.id, user.email ?? ""]));
    const permissionsById = new Map((permissionRows ?? []).map((row) => [row.user_id, row]));
    return userIds.map((userId) => ({
      userId,
      username: displayWorkerName(emailById.get(userId) ?? "cobrador"),
      permissions: resolveWorkerPermissions(permissionsById.get(userId)),
    }));
  });

export const updateManagedWorkerPermissions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => workerPermissionsInput.parse(input))
  .handler(async ({ context, data }) => {
    await requireRouteAdmin(context.supabase, context.userId);
    const [{ data: managed, error: managedError }, { data: isCollector, error: roleError }] = await Promise.all([
      context.supabase.rpc("is_managed_by", { _worker_id: data.userId, _manager_id: context.userId }),
      context.supabase.rpc("has_role", { _user_id: data.userId, _role: "cobrador" }),
    ]);
    if (managedError || roleError || !managed || !isCollector) {
      throw new Error("Solo puedes cambiar permisos de cobradores creados por ti.");
    }

    const permissions = resolveWorkerPermissions(data);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("cobrador_permisos").upsert({
      user_id: data.userId,
      ...permissions,
      updated_by: context.userId,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error("No se pudieron guardar los permisos.");
    return { userId: data.userId, permissions };
  });
