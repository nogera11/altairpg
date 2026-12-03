import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { MapPin, Phone, Shield, Users } from "lucide-react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { listTeamMembers, updateTeamMemberRole } from "@/lib/admin.functions";
import { computeLoanProgress, computeWorkerPortfolioStats, formatCurrency } from "@/lib/loans";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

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
  const [selectedWorkerId, setSelectedWorkerId] = useState("");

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

  const { data: team = [], isLoading: loadingTeam } = useQuery({
    queryKey: ["admin-team"],
    enabled: isAdmin,
    queryFn: () => listTeamMembers(),
  });

  useEffect(() => {
    if (!selectedWorkerId && team.length > 0 && team[0]) {
      setSelectedWorkerId(team[0].userId);
    }
  }, [selectedWorkerId, team]);

  const { data: workerData, isLoading: loadingWorker } = useQuery({
    queryKey: ["admin-worker-portfolio", selectedWorkerId],
    enabled: isAdmin && Boolean(selectedWorkerId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clientes")
        .select("id, nombre, telefono, direccion, prestamos(id, monto, total, cuota_diaria, plazo_dias, fecha_inicio, pagos(monto, created_at))")
        .eq("created_by", selectedWorkerId)
        .order("created_at", { ascending: false });
      if (error) throw error;

      const allLoans: Array<{
        monto: number;
        total: number;
        cuota_diaria: number;
        plazo_dias: number;
        fecha_inicio: string;
        pagos: Array<{ monto: number; created_at: string }>;
      }> = [];

      const clientes = (data ?? []).map((c) => {
        let saldoTotal = 0;
        let prestadoTotal = 0;
        let maxDiasAtraso = 0;

        for (const row of c.prestamos ?? []) {
          const loanObj = {
            monto: Number(row.monto),
            total: Number(row.total),
            cuota_diaria: Number(row.cuota_diaria),
            plazo_dias: row.plazo_dias,
            fecha_inicio: row.fecha_inicio,
            pagos: (row.pagos ?? []).map((p) => ({ monto: Number(p.monto), created_at: p.created_at })),
          };
          allLoans.push(loanObj);
          const progress = computeLoanProgress(loanObj, loanObj.pagos);
          saldoTotal += progress.saldoRestante;
          prestadoTotal += loanObj.monto;
          if (progress.diasAtraso > maxDiasAtraso) maxDiasAtraso = progress.diasAtraso;
        }

        return {
          id: c.id,
          nombre: c.nombre,
          telefono: c.telefono,
          direccion: c.direccion,
          prestamosCount: (c.prestamos ?? []).length,
          prestadoTotal: Math.round(prestadoTotal * 100) / 100,
          saldoTotal: Math.round(saldoTotal * 100) / 100,
          maxDiasAtraso,
        };
      });

      const stats = computeWorkerPortfolioStats(allLoans);
      return { clientes, stats };
    },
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

  const stats = workerData?.stats ?? {
    montoTotalPrestado: 0,
    montoCobrado: 0,
    montoAtrasado: 0,
    montoEnRiesgo: 0,
  };
  const clientes = workerData?.clientes ?? [];

  const chartData = [
    { name: "Cobrado", monto: stats.montoCobrado, fill: "var(--success)" },
    { name: "Atrasado (≤3d)", monto: stats.montoAtrasado, fill: "var(--warning)" },
    { name: "En riesgo (>5d)", monto: stats.montoEnRiesgo, fill: "var(--destructive)" },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-foreground">Panel de Administrador</h1>

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant={section === "cartera" ? "default" : "outline"}
          onClick={() => setSection("cartera")}
          className="h-12 rounded-xl font-bold"
        >
          Por trabajador
        </Button>
        <Button
          type="button"
          variant={section === "equipo" ? "default" : "outline"}
          onClick={() => setSection("equipo")}
          className="h-12 rounded-xl font-bold"
        >
          <Users className="mr-1.5 h-4 w-4" />
          Roles ({team.length})
        </Button>
      </div>

      {section === "cartera" ? (
        <div className="space-y-4">
          <div className="space-y-1.5 rounded-2xl border border-border bg-card p-4">
            <Label htmlFor="worker-select" className="text-sm font-bold text-foreground">
              Seleccionar trabajador
            </Label>
            <select
              id="worker-select"
              value={selectedWorkerId}
              onChange={(e) => setSelectedWorkerId(e.target.value)}
              disabled={loadingTeam}
              className="flex h-13 w-full rounded-xl border border-input bg-background px-3 text-base font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {team.length === 0 ? (
                <option value="">Cargando trabajadores...</option>
              ) : (
                team.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.email} ({m.role === "admin" ? "Administrador" : "Cobrador"})
                  </option>
                ))
              )}
            </select>
          </div>

          <section className="rounded-2xl bg-primary p-5 text-primary-foreground shadow-xs">
            <p className="text-sm font-semibold opacity-90">Monto total prestado a todos sus clientes</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">
              {formatCurrency(stats.montoTotalPrestado)}
            </p>
          </section>

          <section className="space-y-4 rounded-2xl border border-border bg-card p-4">
            <h2 className="text-base font-bold text-foreground">Estado de cartera</h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => `$${v}`}
                    width={56}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatCurrency(value), "Monto"]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid var(--border)",
                      backgroundColor: "var(--card)",
                    }}
                  />
                  <Bar dataKey="monto" radius={[10, 10, 0, 0]} maxBarSize={64}>
                    {chartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-success/12 p-2.5">
                <p className="text-[11px] font-semibold text-success">Cobrado</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-foreground">
                  {formatCurrency(stats.montoCobrado)}
                </p>
              </div>
              <div className="rounded-xl bg-warning/20 p-2.5">
                <p className="text-[11px] font-semibold text-warning-foreground">Atrasado ≤3d</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-foreground">
                  {formatCurrency(stats.montoAtrasado)}
                </p>
              </div>
              <div className="rounded-xl bg-destructive/12 p-2.5">
                <p className="text-[11px] font-semibold text-destructive">En riesgo &gt;5d</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-foreground">
                  {formatCurrency(stats.montoEnRiesgo)}
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-foreground">
              Clientes registrados ({clientes.length})
            </h2>
            {loadingWorker ? (
              <div className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
            ) : clientes.length === 0 ? (
              <div className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
                Este trabajador aún no tiene clientes registrados.
              </div>
            ) : (
              clientes.map((c) => (
                <div
                  key={c.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-border bg-card p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-foreground">{c.nombre}</p>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      {c.telefono && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5" />
                          {c.telefono}
                        </span>
                      )}
                      {c.direccion && (
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          {c.direccion}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold tabular-nums text-foreground">
                      {formatCurrency(c.saldoTotal)}
                    </p>
                    <p className="text-[11px] font-medium text-muted-foreground">
                      {c.prestamosCount} {c.prestamosCount === 1 ? "préstamo" : "préstamos"}
                    </p>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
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