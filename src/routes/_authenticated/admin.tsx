import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { BarChart3, MapPin, Pencil, Phone, Shield, Trash2, UserPlus, Users } from "lucide-react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  createWorkerAccount,
  listTeamMembers,
  updateWorkerAccount,
  type AppRole,
  type TeamMember,
} from "@/lib/admin.functions";
import { computeLoanProgress, computeWorkerPortfolioStats, formatCurrency } from "@/lib/loans";
import { validarUsuario } from "@/lib/username";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { IdentificationViewer } from "@/components/identification-viewer";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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

function formatRoleLabel(role: AppRole): string {
  if (role === "admin") return "Administrador";
  if (role === "admin_ruta") return "Admin de ruta";
  return "Cobrador";
}

function AdminPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const [section, setSection] = useState<"estadisticas" | "trabajadores">("estadisticas");
  const [selectedWorkerId, setSelectedWorkerId] = useState("");

  // Create worker form state
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<AppRole>("cobrador");

  // Edit worker dialog state
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [editUsername, setEditUsername] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editRole, setEditRole] = useState<AppRole>("cobrador");
  const [deletingClient, setDeletingClient] = useState<{ id: string; nombre: string } | null>(
    null,
  );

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
  const isRouteAdmin = role === "admin_ruta";
  const canManageTeam = isAdmin || isRouteAdmin;

  const { data: team = [], isLoading: loadingTeam } = useQuery({
    queryKey: ["admin-team"],
    enabled: canManageTeam,
    queryFn: () => listTeamMembers(),
  });

  useEffect(() => {
    if (!selectedWorkerId && team.length > 0 && team[0]) {
      setSelectedWorkerId(team[0].userId);
    }
  }, [selectedWorkerId, team]);

  const { data: workerData, isLoading: loadingWorker } = useQuery({
    queryKey: ["admin-worker-portfolio", selectedWorkerId],
    enabled: canManageTeam && Boolean(selectedWorkerId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clientes")
        .select("id, nombre, telefono, direccion, identificacion_path, prestamos(id, monto, total, cuota_diaria, plazo_dias, fecha_inicio, pagos(monto, created_at))")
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
          identificacionPath: c.identificacion_path,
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

  const createWorker = useMutation({
    mutationFn: (payload: { username: string; password: string; role: AppRole }) =>
      createWorkerAccount({ data: payload }),
    onSuccess: () => {
      toast.success("Trabajador creado correctamente");
      setNewUsername("");
      setNewPassword("");
      setNewRole("cobrador");
      void queryClient.invalidateQueries({ queryKey: ["admin-team"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "No se pudo crear el trabajador"),
  });

  const updateWorker = useMutation({
    mutationFn: (payload: {
      targetUserId: string;
      username?: string;
      password?: string;
      role: AppRole;
    }) => updateWorkerAccount({ data: payload }),
    onSuccess: () => {
      toast.success("Trabajador actualizado");
      setEditingMember(null);
      setEditPassword("");
      void queryClient.invalidateQueries({ queryKey: ["admin-team"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "No se pudo actualizar el trabajador"),
  });

  const deleteClient = useMutation({
    mutationFn: async (clientId: string) => {
      const { error } = await supabase.from("clientes").delete().eq("id", clientId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Cliente eliminado correctamente");
      setDeletingClient(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-worker-portfolio"] });
      void queryClient.invalidateQueries({ queryKey: ["ruta-loans"] });
      void queryClient.invalidateQueries({ queryKey: ["resumen-data"] });
    },
    onError: () =>
      toast.error("No se pudo eliminar el cliente. Verifica que tengas permiso sobre él."),
  });

  function handleCreateWorker(e: FormEvent) {
    e.preventDefault();
    const usuarioError = validarUsuario(newUsername);
    if (usuarioError) {
      toast.error(usuarioError);
      return;
    }
    createWorker.mutate({
      username: newUsername,
      password: newPassword,
      role: isRouteAdmin ? "cobrador" : newRole,
    });
  }

  function openEditDialog(member: TeamMember) {
    setEditingMember(member);
    setEditUsername(member.username);
    setEditPassword("");
    setEditRole(member.role);
  }

  function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingMember) return;
    const payload: {
      targetUserId: string;
      username?: string;
      password?: string;
      role: AppRole;
    } = {
      targetUserId: editingMember.userId,
      role: isRouteAdmin ? "cobrador" : editRole,
    };
    if (editUsername.trim() && editUsername.trim() !== editingMember.username) {
      const nuevoUsuario = editUsername.trim();
      if (!nuevoUsuario.includes("@")) {
        const usuarioError = validarUsuario(nuevoUsuario);
        if (usuarioError) {
          toast.error(usuarioError);
          return;
        }
      }
      payload.username = nuevoUsuario;
    }
    if (editPassword.trim()) {
      payload.password = editPassword.trim();
    }
    updateWorker.mutate(payload);
  }

  if (loadingRole) {
    return <div className="h-40 animate-pulse rounded-2xl border border-border bg-card" />;
  }

  if (!canManageTeam) {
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
      <h1 className="text-2xl font-bold tracking-tight text-foreground">
        {isRouteAdmin ? "Panel de Admin de Ruta" : "Panel de Administrador"}
      </h1>

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant={section === "estadisticas" ? "default" : "outline"}
          onClick={() => setSection("estadisticas")}
          className="h-12 rounded-xl font-bold"
        >
          <BarChart3 className="mr-1.5 h-4 w-4" />
          Estadísticas
        </Button>
        <Button
          type="button"
          variant={section === "trabajadores" ? "default" : "outline"}
          onClick={() => setSection("trabajadores")}
          className="h-12 rounded-xl font-bold"
        >
          <Users className="mr-1.5 h-4 w-4" />
          Trabajadores ({team.length})
        </Button>
      </div>

      {section === "estadisticas" ? (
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
                <option value="">
                  {loadingTeam ? "Cargando trabajadores..." : "Aún no tienes trabajadores creados"}
                </option>
              ) : (
                team.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.username} ({formatRoleLabel(m.role)})
                  </option>
                ))
              )}
            </select>
          </div>

          <section className="rounded-2xl bg-primary p-5 text-primary-foreground shadow-xs">
            <p className="text-sm font-semibold opacity-90">TOTAL CARTERA</p>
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
                  <div className="min-w-0 flex-1">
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
                    <IdentificationViewer path={c.identificacionPath} clientName={c.nombre} />
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <div className="text-right">
                      <p className="text-sm font-bold tabular-nums text-foreground">
                        {formatCurrency(c.saldoTotal)}
                      </p>
                      <p className="text-[11px] font-medium text-muted-foreground">
                        {c.prestamosCount} {c.prestamosCount === 1 ? "préstamo" : "préstamos"}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`Eliminar a ${c.nombre}`}
                      onClick={() => setDeletingClient({ id: c.id, nombre: c.nombre })}
                      className="h-9 w-9 rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-4">
          <form onSubmit={handleCreateWorker} className="space-y-3 rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-primary" />
              <h2 className="text-base font-bold text-foreground">Crear trabajador</h2>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-worker-user" className="text-sm font-semibold">Usuario </Label>
              <Input
                id="new-worker-user"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="ej. carlos2026"
                className="h-13 rounded-xl text-base"
                required
              />
              <p className="text-xs font-medium text-muted-foreground">
                Necesita letras y números, mínimo 3 caracteres.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-worker-pass" className="text-sm font-semibold">Contraseña</Label>
              <Input
                id="new-worker-pass"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="h-13 rounded-xl text-base"
                required
              />
            </div>
            {isAdmin && (
              <div className="space-y-1.5">
                <Label htmlFor="new-worker-role" className="text-sm font-semibold">Rol</Label>
                <select
                  id="new-worker-role"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as AppRole)}
                  className="flex h-13 w-full rounded-xl border border-input bg-background px-3 text-base font-semibold text-foreground"
                >
                  <option value="cobrador">Cobrador</option>
                  <option value="admin_ruta">Administrador de ruta</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>
            )}
            <Button type="submit" disabled={createWorker.isPending} className="h-13 w-full rounded-xl text-base font-bold">
              {createWorker.isPending ? "Creando..." : "Crear trabajador"}
            </Button>
          </form>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-foreground">Trabajadores registrados</h2>
            {loadingTeam ? (
              <div className="h-32 animate-pulse rounded-2xl border border-border bg-card" />
            ) : team.length === 0 ? (
              <div className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
                Aún no has creado trabajadores. Usa el formulario de arriba para agregar el primero.
              </div>
            ) : (
              team.map((member) => {
                const isSelf = member.userId === user.id;
                return (
                  <div
                    key={member.userId}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-foreground">{member.username}</p>
                      <p className="mt-0.5 text-xs font-semibold text-primary">
                        {formatRoleLabel(member.role)}
                        {isSelf ? " (Tú)" : ""}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditDialog(member)}
                      className="h-10 shrink-0 gap-1.5 rounded-xl px-3 text-xs font-bold"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Editar
                    </Button>
                  </div>
                );
              })
            )}
          </section>
        </div>
      )}

      <Dialog open={Boolean(editingMember)} onOpenChange={(open) => !open && setEditingMember(null)}>
        <DialogContent className="max-w-[calc(100vw-2rem)] rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Editar trabajador</DialogTitle>
            <DialogDescription>
              Actualiza el usuario, contraseña o rol de {editingMember?.username}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-worker-user" className="text-sm font-semibold">Usuario</Label>
              <Input
                id="edit-worker-user"
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value)}
                className="h-13 rounded-xl text-base"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-worker-pass" className="text-sm font-semibold">
                Nueva contraseña (opcional)
              </Label>
              <Input
                id="edit-worker-pass"
                type="password"
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder="Déjalo vacío para mantener la actual"
                className="h-13 rounded-xl text-base"
              />
            </div>
            {isAdmin && editingMember?.userId !== user.id && (
              <div className="space-y-1.5">
                <Label htmlFor="edit-worker-role" className="text-sm font-semibold">Rol</Label>
                <select
                  id="edit-worker-role"
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as AppRole)}
                  className="flex h-13 w-full rounded-xl border border-input bg-background px-3 text-base font-semibold text-foreground"
                >
                  <option value="cobrador">Cobrador</option>
                  <option value="admin_ruta">Administrador de ruta</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>
            )}
            <Button type="submit" disabled={updateWorker.isPending} className="h-14 w-full rounded-xl text-base font-bold">
              {updateWorker.isPending ? "Guardando..." : "Guardar cambios"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deletingClient)}
        onOpenChange={(open) => !open && setDeletingClient(null)}
      >
        <DialogContent className="max-w-[calc(100vw-2rem)] rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Eliminar cliente</DialogTitle>
            <DialogDescription>
              ¿Seguro que quieres eliminar a{" "}
              <strong className="text-foreground">{deletingClient?.nombre}</strong>? También se
              eliminarán sus préstamos, pagos y comentarios registrados.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingClient(null)}
              className="h-12 rounded-xl font-semibold"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteClient.isPending || !deletingClient}
              onClick={() => deletingClient && deleteClient.mutate(deletingClient.id)}
              className="h-12 rounded-xl font-bold"
            >
              {deleteClient.isPending ? "Eliminando..." : "Eliminar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}