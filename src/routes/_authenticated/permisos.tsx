import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  listManagedWorkerPermissions,
  updateManagedWorkerPermissions,
  type ManagedWorkerPermissions,
} from "@/lib/worker-permissions.functions";
import {
  WORKER_PERMISSION_DEFINITIONS,
  type WorkerPermissionKey,
  type WorkerPermissions,
} from "@/lib/worker-permissions";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authenticated/permisos")({
  head: () => ({
    meta: [
      { title: "Control de permisos — ALTAiR" },
      { name: "description", content: "Control exclusivo del administrador de ruta para otorgar o quitar funciones a sus cobradores." },
      { property: "og:title", content: "Control de permisos — ALTAiR" },
      { property: "og:description", content: "Control exclusivo del administrador de ruta para otorgar o quitar funciones a sus cobradores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PermissionsPage,
});

export function PermissionsPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const queryKey = ["managed-worker-permissions", user.id];
  const { data: role, isLoading: loadingRole } = useQuery({
    queryKey: ["user-role", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data?.role ?? "cobrador";
    },
  });
  const allowed = role === "admin_ruta";
  const { data: workers = [], isLoading, isError, refetch } = useQuery({
    queryKey,
    enabled: allowed,
    queryFn: () => listManagedWorkerPermissions(),
  });

  const updatePermissions = useMutation({
    mutationFn: ({ worker, key, enabled }: { worker: ManagedWorkerPermissions; key: WorkerPermissionKey; enabled: boolean }) =>
      updateManagedWorkerPermissions({
        data: {
          userId: worker.userId,
          ...worker.permissions,
          [key]: enabled,
        },
      }),
    onSuccess: async (result) => {
      queryClient.setQueryData<ManagedWorkerPermissions[]>(queryKey, (current) =>
        current?.map((worker) => worker.userId === result.userId
          ? { ...worker, permissions: result.permissions }
          : worker),
      );
      await queryClient.invalidateQueries({ queryKey: ["worker-permissions", result.userId] });
      toast.success("Permisos actualizados");
    },
    onError: (error) => toast.error(error.message),
  });

  if (loadingRole) {
    return <div className="h-52 animate-pulse rounded-2xl border border-border bg-card" />;
  }
  if (!allowed) {
    return (
      <section className="rounded-2xl border border-border bg-card p-6 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-muted-foreground" />
        <h1 className="mt-3 text-xl font-bold">Acceso exclusivo</h1>
        <p className="mt-2 text-sm text-muted-foreground">Solo el administrador de ruta puede controlar los permisos de sus cobradores.</p>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center gap-2">
          <KeyRound className="h-6 w-6 text-primary" aria-hidden="true" />
          <h1 className="text-2xl font-bold tracking-tight">Control de permisos</h1>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Otorga o quita funciones a cada cobrador que hayas creado.</p>
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1, 2].map((item) => <div key={item} className="h-64 animate-pulse rounded-2xl border border-border bg-card" />)}</div>
      ) : isError ? (
        <div className="rounded-2xl border border-border bg-card p-6 text-center">
          <p className="text-sm text-muted-foreground">No se pudieron cargar los cobradores.</p>
          <Button variant="outline" className="mt-3" onClick={() => void refetch()}>Reintentar</Button>
        </div>
      ) : workers.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <Users className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 font-semibold">Aún no tienes cobradores</p>
          <p className="mt-1 text-sm text-muted-foreground">Crea cobradores desde el panel de administración para asignarles permisos.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {workers.map((worker) => (
            <section key={worker.userId} className="rounded-2xl border border-border bg-card p-4" aria-label={`Permisos de ${worker.username}`}>
              <div className="flex items-center gap-3 border-b border-border pb-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 font-bold text-primary">{worker.username.slice(0, 1).toUpperCase()}</div>
                <div>
                  <h2 className="font-bold text-foreground">{worker.username}</h2>
                  <p className="text-xs text-muted-foreground">Cobrador</p>
                </div>
              </div>
              <div className="divide-y divide-border">
                {WORKER_PERMISSION_DEFINITIONS.map((definition) => {
                  const pending = updatePermissions.isPending && updatePermissions.variables?.worker.userId === worker.userId;
                  return (
                    <div key={definition.key} className="flex min-h-20 items-center justify-between gap-4 py-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground">{definition.label}</p>
                        <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{definition.description}</p>
                      </div>
                      <Switch
                        checked={worker.permissions[definition.key]}
                        disabled={pending}
                        aria-label={`${definition.label} para ${worker.username}`}
                        onCheckedChange={(enabled) => updatePermissions.mutate({ worker, key: definition.key, enabled })}
                        className="h-6 w-11 [&>span]:h-5 [&>span]:w-5 data-[state=checked]:[&>span]:translate-x-5"
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
