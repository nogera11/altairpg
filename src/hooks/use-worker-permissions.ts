import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { resolveWorkerPermissions } from "@/lib/worker-permissions";

export const workerPermissionsQueryOptions = (userId: string) => queryOptions({
  queryKey: ["worker-permissions", userId],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("cobrador_permisos")
      .select("crear_prestamos, registrar_abonos, anular_registros, ver_reportes")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    return resolveWorkerPermissions(data);
  },
});

export function useWorkerPermissions(userId: string) {
  const query = useQuery(workerPermissionsQueryOptions(userId));
  return {
    ...query,
    permissions: query.data ?? resolveWorkerPermissions(),
  };
}
