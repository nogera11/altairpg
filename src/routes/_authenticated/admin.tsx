import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Shield, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { listTeamMembers, updateTeamMemberRole } from "@/lib/admin.functions";
import { computeLoanProgress, formatCurrency } from "@/lib/loans";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Administrador — ALTAiR" },
      { name: "description", content: "Panel de administrador para gestionar cartera, préstamos y roles del equipo." },
      { property: "og:title", content: "Administrador — ALTAiR" },
      { property: "og:description", content: "Panel de administrador para gestionar cartera, préstamos y roles del equipo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const [section, setSection] = useState<"cartera" | "equipo">("cartera");

  const { data: role, isLoading: loadingRole } = useQuery({
    queryKey: ["user-role", user.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();
      return data?.role ?? "cobrador";
    },
  });

  const isAdmin = role === "admin";

  const { data: cartera, isLoading: loadingCartera } = useQuery({
    queryKey: ["admin-cartera"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("prestamos")
        .select("id, monto, total, cuota_diaria, plazo_dias, fecha_inicio, clientes(nombre), pagos(monto, created_at)")
        .order("created_at", { ascending: false });
      if (error) throw error;

      let totalPrestado = 0;
      let totalPorCobrar = 0;
      let totalCobrado = 0;

      const prestamos = (data ?? []).map((row) => {
        const progress = computeLoanProgress(
          {
            total: Number(row.total),
            cuota_diaria: Number(row.cuota_diaria),
            plazo_dias: row.plazo_dias,
            fecha_inicio: row.fecha_inicio,
          },
          (row.pagos ?? []).map((p) => ({ monto: Number(p.monto), created_at: p.created_at })),
        );
        totalPrestado += Number(row.monto);
        totalPorCobrar += progress.saldoRestante;
        totalCobrado += progress.totalPagado;
        return {
          id: row.id,
          clienteNombre: row.clientes?.nombre ?? "Cliente",
          total: Number(row.total),
          saldoRestante: progress.saldoRestante,
          estaAtrasado: progress.estaAtrasado,
        };
      });

      return { totalPrestado, totalPorCobrar, totalCobrado, prestamos };
    },
  });

  const { data: team = [], isLoading: loadingTeam } = useQuery({
    queryKey: ["admin-team"],
    enabled: isAdmin && section === "equipo",
    queryFn: () => listTeamMembers(),
  });

  const deleteLoan = useMutation({
    mutationFn: async (loanId: string) => {
      const { error } = await supabase.from("prestamos").delete().eq("id", loanId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Préstamo eliminado");
      void queryClient.invalidateQueries({ queryKey: ["admin-cartera"] });
      void queryClient.invalidateQueries({ queryKey: ["ruta-loans"] });
      void queryClient.invalidateQueries({ queryKey: ["resumen-data"] });
    },
    onError: () => toast.error("No se pudo eliminar el préstamo"),
  });

  const changeRole = useMutation({
    mutationFn: (payload: { targetUserId: string; newRole: "admin" | "cobrador" }) =>
      updateTeamMemberRole({ data: payload }),
    onSuccess: () => {
      toast.success("Rol actualizado");
      void queryClient.invalidateQueries({ queryKey: ["admin-team"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "No se pudo cambiar el rol"),
  });

  if (loadingRole) {
    return <div className="h-40 animate-pulse rounded-2xl border border-border bg-card" />;
  }

  if (!isAdmin) {
    return (
      <div className="space-y-3 rounded-2xl border border-border bg-card p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/12 text-destructive">
          <Shield className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-foreground">Solo para Administradores</h1>
        <p className="text-sm text-muted-foreground">
          Tu cuenta tiene el rol de Cobrador. Pide a un Administrador que te asigne acceso si necesitas gestionar la cartera y el equipo.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-foreground">Panel de Administrador</h1>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs font-semibold text-muted-foreground">Saldo por cobrar</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-primary">
            {formatCurrency(cartera?.totalPorCobrar ?? 0)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs font-semibold text-muted-foreground">Total cobrado</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-success">
            {formatCurrency(cartera?.totalCobrado ?? 0)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant={section === "cartera" ? "default" : "outline"}
          onClick={() => setSection("cartera")}
          className="h-12 rounded-xl font-bold"
        >
          Préstamos ({cartera?.prestamos.length ?? 0})
        </Button>
        <Button
          type="button"
          variant={section === "equipo" ? "default" : "outline"}
          onClick={() => setSection("equipo")}
          className="h-12 rounded-xl font-bold"
        >
          <Users className="mr-1.5 h-4 w-4" />
          Equipo
        </Button>
      </div>

      {section === "cartera" ? (
        loadingCartera ? (
          <div className="h-32 animate-pulse rounded-2xl border border-border bg-card" />
        ) : (cartera?.prestamos.length ?? 0) === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
            No hay préstamos registrados todavía.
          </div>
        ) : (
          <div className="space-y-2.5">
            {cartera?.prestamos.map((loan) => (
              <div
                key={loan.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-foreground">{loan.clienteNombre}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Total: {formatCurrency(loan.total)} · Restante:{" "}
                    <strong className="text-foreground">{formatCurrency(loan.saldoRestante)}</strong>
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Eliminar préstamo de ${loan.clienteNombre}`}
                  disabled={deleteLoan.isPending}
                  onClick={() => {
                    if (window.confirm(`¿Eliminar el préstamo de ${loan.clienteNombre}?`)) {
                      deleteLoan.mutate(loan.id);
                    }
                  }}
                  className="h-11 w-11 shrink-0 rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )
      ) : loadingTeam ? (
        <div className="h-32 animate-pulse rounded-2xl border border-border bg-card" />
      ) : (
        <div className="space-y-2.5">
          {team.map((member) => {
            const isSelf = member.userId === user.id;
            return (
              <div
                key={member.userId}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-foreground">{member.email}</p>
                  <p className="mt-0.5 text-xs font-semibold text-primary">
                    {member.role === "admin" ? "Administrador" : "Cobrador"}
                    {isSelf ? " (Tú)" : ""}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSelf || changeRole.isPending}
                  onClick={() =>
                    changeRole.mutate({
                      targetUserId: member.userId,
                      newRole: member.role === "admin" ? "cobrador" : "admin",
                    })
                  }
                  className="h-10 shrink-0 rounded-xl px-3 text-xs font-bold"
                >
                  {member.role === "admin" ? "Hacer Cobrador" : "Hacer Admin"}
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}