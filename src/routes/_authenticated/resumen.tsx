import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { AlertTriangle, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  computeCuadreGeneral,
  computeLoanProgress,
  formatCurrency,
  getLocalDateKey,
} from "@/lib/loans";
import { Button } from "@/components/ui/button";
import { listTeamMembers } from "@/lib/admin.functions";
import { summarizeCollections } from "@/lib/collection-summary";
import { computeDailyStatistics } from "@/lib/daily-statistics";
import { DailyStatistics } from "@/components/daily-statistics";

type ResumenSearch = { vista?: "resumen" | "cuadre" };

export const Route = createFileRoute("/_authenticated/resumen")({
  validateSearch: (search: Record<string, unknown>): ResumenSearch => ({
    vista: search["vista"] === "cuadre" ? "cuadre" : "resumen",
  }),
  head: () => ({
    meta: [
      { title: "Resumen — ALTAiR" },
      { name: "description", content: "Total cobrado hoy, pagos recibidos, clientes atrasados y el cuadre general de la cartera." },
      { property: "og:title", content: "Resumen — ALTAiR" },
      { property: "og:description", content: "Total cobrado hoy, pagos recibidos, clientes atrasados y el cuadre general de la cartera." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResumenPage,
});

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function ResumenPage() {
  const { user } = Route.useRouteContext();
  const runListTeam = useServerFn(listTeamMembers);
  const view = Route.useSearch().vista ?? "resumen";
  const [tab, setTab] = useState<"pagos" | "atrasados">("pagos");
  const [day, setDay] = useState("");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refreshDay = () => {
      const now = new Date();
      setDay(getLocalDateKey(now));
      clearTimeout(timer);
      timer = setTimeout(refreshDay, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime() + 100);
    };
    refreshDay();
    window.addEventListener("focus", refreshDay);
    return () => { clearTimeout(timer); window.removeEventListener("focus", refreshDay); };
  }, []);
  const { data: role } = useQuery({
    queryKey: ["user-role", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      return data?.role ?? "cobrador";
    },
  });
  const { data: team = [], isError: teamError, refetch: refetchTeam } = useQuery({
    queryKey: ["admin-team", user.id],
    enabled: view === "cuadre" && (role === "admin" || role === "admin_ruta"),
    queryFn: () => runListTeam(),
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["resumen-data", user.id, day],
    enabled: Boolean(day),
    queryFn: async () => {
      const [pagosRes, prestamosRes] = await Promise.all([
        supabase
          .from("pagos")
          .select("id, monto, created_at, prestamos(clientes(nombre))")
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("prestamos")
          .select(
            "id, cliente_id, monto, total, cuota_diaria, plazo_dias, fecha_inicio, clientes(nombre, telefono, created_at), pagos(monto, created_at, cobrador_id)",
          ),
      ]);

      if (pagosRes.error) throw pagosRes.error;
      if (prestamosRes.error) throw prestamosRes.error;

      const todayKey = getLocalDateKey();
      const collectionPayments = (prestamosRes.data ?? []).flatMap((row) =>
        (row.pagos ?? []).map((payment) => ({ ...payment, monto: Number(payment.monto) })),
      );
      const todayPayments = collectionPayments.filter((payment) => getLocalDateKey(new Date(payment.created_at)) === todayKey);
      const totalHoy = todayPayments.reduce((sum, payment) => sum + payment.monto, 0);

      const pagos = (pagosRes.data ?? []).map((p) => {
        const monto = Number(p.monto);
        return {
          id: p.id,
          monto,
          createdAt: p.created_at,
          clienteNombre: p.prestamos?.clientes?.nombre ?? "Cliente",
        };
      });

      const atrasados = (prestamosRes.data ?? [])
        .map((row) => {
          const progress = computeLoanProgress(
            {
              total: Number(row.total),
              cuota_diaria: Number(row.cuota_diaria),
              plazo_dias: row.plazo_dias,
              fecha_inicio: row.fecha_inicio,
            },
            (row.pagos ?? []).map((p) => ({ monto: Number(p.monto), created_at: p.created_at })),
          );
          return {
            id: row.id,
            clienteNombre: row.clientes?.nombre ?? "Cliente",
            clienteTelefono: row.clientes?.telefono ?? "",
            saldoRestante: progress.saldoRestante,
            cuotaDiaria: Number(row.cuota_diaria),
            estaAtrasado: progress.estaAtrasado,
            diasAtraso: progress.diasAtraso,
          };
        })
        .filter((item) => item.estaAtrasado)
        .sort((a, b) => b.diasAtraso - a.diasAtraso);

      const cuadre = computeCuadreGeneral(
        (prestamosRes.data ?? []).map((row) => ({
          monto: Number(row.monto),
          total: Number(row.total),
          cuota_diaria: Number(row.cuota_diaria),
          plazo_dias: row.plazo_dias,
          fecha_inicio: row.fecha_inicio,
          pagos: (row.pagos ?? []).map((p) => ({ monto: Number(p.monto), created_at: p.created_at })),
        })),
      );

      const dailyStats = computeDailyStatistics((prestamosRes.data ?? []).map((row) => ({
        id: row.id, cliente_id: row.cliente_id, total: Number(row.total), cuota_diaria: Number(row.cuota_diaria), fecha_inicio: row.fecha_inicio,
        clientes: row.clientes,
        pagos: (row.pagos ?? []).map((payment) => ({ monto: Number(payment.monto), created_at: payment.created_at })),
      })));
      return { totalHoy, pagos, atrasados, cuadre, collectionPayments, dailyStats };
    },
  });

  const pagos = data?.pagos ?? [];
  const atrasados = data?.atrasados ?? [];
  const cuadre = data?.cuadre;
  const collections = summarizeCollections(
    data?.collectionPayments ?? [],
    role === "cobrador" ? [user.id] : team.filter((worker) => worker.role === "cobrador").map((worker) => worker.userId),
  );
  const workerNames = new Map(team.map((worker) => [worker.userId, worker.username]));
  const dayLabel = (date: string) => new Intl.DateTimeFormat("es-MX", {
    weekday: "short", day: "2-digit", month: "short",
  }).format(new Date(`${date}T12:00:00`));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-foreground">
        {view === "cuadre" ? "Cuadre General" : "Resumen"}
      </h1>

      {data && day && !isError && <DailyStatistics stats={data.dailyStats} day={day} />}

      {isLoading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
          ))}
        </div>
      ) : isError ? (
        <div className="py-6 text-center">
          <p className="text-destructive">No se pudo cargar el resumen.</p>
          <Button variant="outline" className="mt-3" onClick={() => refetch()}>Reintentar</Button>
        </div>
      ) : view === "cuadre" ? (
        <div className="space-y-3">
          <section className="rounded-2xl bg-primary p-5 text-primary-foreground shadow-xs">
            <p className="text-sm font-semibold opacity-90">Total a Cobrar</p>
            <p className="mt-1 text-4xl font-bold tabular-nums">
              {formatCurrency(cuadre?.cobradoHoy ?? 0)}
            </p>
            <p className="mt-1 text-xs font-medium opacity-90">
              {cuadre?.prestamosActivos ?? 0}{" "}
              {cuadre?.prestamosActivos === 1 ? "préstamo activo" : "préstamos activos"}
            </p>
          </section>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-xs font-semibold text-muted-foreground">Total cobrado</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-success">
                {formatCurrency(cuadre?.totalCobrado ?? 0)}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-xs font-semibold text-muted-foreground">Saldo por cobrar</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
                {formatCurrency(cuadre?.saldoPorCobrar ?? 0)}
              </p>
            </div>
          </div>

          <section className="rounded-2xl border border-border bg-card p-4">
            <p className="text-sm font-bold text-foreground">Cuadre de hoy</p>
            <div className="mt-2 space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Cobrado hoy</span>
                <span className="font-bold tabular-nums text-success">
                  {formatCurrency(cuadre?.cobradoHoy ?? 0)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Esperado hoy</span>
                <span className="font-bold tabular-nums text-foreground">
                  {formatCurrency(cuadre?.esperadoHoy ?? 0)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-1.5">
                <span className="font-semibold text-foreground">Diferencia</span>
                <span
                  className={
                    (cuadre?.diferenciaHoy ?? 0) < 0
                      ? "font-bold tabular-nums text-destructive"
                      : "font-bold tabular-nums text-success"
                  }
                >
                  {formatCurrency(cuadre?.diferenciaHoy ?? 0)}
                </span>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-warning/40 bg-card p-4">
              <p className="text-xs font-semibold text-muted-foreground">Atrasado (1–3 días)</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-warning">
                {formatCurrency(cuadre?.montoAtrasado ?? 0)}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {cuadre?.clientesAtrasados ?? 0} {cuadre?.clientesAtrasados === 1 ? "cliente" : "clientes"}
              </p>
            </div>
            <div className="rounded-2xl border border-destructive/40 bg-card p-4">
              <p className="text-xs font-semibold text-muted-foreground">En riesgo (+5 días)</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-destructive">
                {formatCurrency(cuadre?.montoEnRiesgo ?? 0)}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {cuadre?.clientesEnRiesgo ?? 0} {cuadre?.clientesEnRiesgo === 1 ? "cliente" : "clientes"}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-sm font-semibold text-foreground">
              {cuadre?.clientesAlCorriente ?? 0} clientes al corriente
            </p>
          </div>
          <section className="border-t border-border pt-5">
            <h2 className="text-lg font-bold text-foreground">Cobros de los últimos 7 días</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {dayLabel(collections.days[0]?.id ?? getLocalDateKey())} — {dayLabel(getLocalDateKey())}
            </p>
            <div className="mt-4 grid gap-6 md:grid-cols-2">
              <section className="min-w-0">
                <h3 className="mb-2 font-bold text-foreground">Por cobrador</h3>
                {teamError && (
                  <div className="mb-3 text-sm text-destructive">
                    No se pudieron cargar los nombres del equipo.
                    <Button variant="outline" size="sm" className="mt-2" onClick={() => refetchTeam()}>Reintentar</Button>
                  </div>
                )}
                {collections.workers.length === 0 ? (
                  <p className="py-4 text-sm text-muted-foreground">Sin cobros ni cobradores disponibles.</p>
                ) : collections.workers.map((worker) => (
                  <div key={worker.id} className="flex items-center justify-between gap-3 border-b border-border py-3">
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-foreground">
                        {workerNames.get(worker.id) ?? (worker.id === user.id ? "Mis cobros" : worker.id === "unassigned" ? "Sin cobrador asignado" : "Cobrador")}
                      </p>
                      <p className="text-xs text-muted-foreground">{worker.count} {worker.count === 1 ? "abono" : "abonos"}</p>
                    </div>
                    <p className="shrink-0 font-bold tabular-nums text-success">{formatCurrency(worker.total)}</p>
                  </div>
                ))}
              </section>
              <section className="min-w-0">
                <h3 className="mb-2 font-bold text-foreground">Por día</h3>
                {collections.days.map((day) => (
                  <div key={day.id} className="flex items-center justify-between gap-3 border-b border-border py-3">
                    <div className="min-w-0">
                      <p className="font-semibold capitalize text-foreground">{dayLabel(day.id)}</p>
                      <p className="text-xs text-muted-foreground">{day.count} {day.count === 1 ? "abono" : "abonos"}</p>
                    </div>
                    <p className="shrink-0 font-bold tabular-nums text-success">{formatCurrency(day.total)}</p>
                  </div>
                ))}
              </section>
            </div>
          </section>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={tab === "pagos" ? "default" : "outline"}
              onClick={() => setTab("pagos")}
              className="h-12 rounded-xl font-bold"
            >
              Pagos recibidos
            </Button>
            <Button
              type="button"
              variant={tab === "atrasados" ? "destructive" : "outline"}
              onClick={() => setTab("atrasados")}
              className="h-12 rounded-xl font-bold"
            >
              Atrasados ({atrasados.length})
            </Button>
          </div>

          {tab === "pagos" ? (
            pagos.length === 0 ? (
              <div className="rounded-2xl border border-border bg-card p-8 text-center">
                <p className="font-semibold text-foreground">Sin pagos registrados aún</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Los abonos que registres en la ruta aparecerán aquí con fecha y hora.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {pagos.map((pago) => (
                  <div
                    key={pago.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-foreground">{pago.clienteNombre}</p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        {formatDateTime(pago.createdAt)}
                      </p>
                    </div>
                    <p className="shrink-0 text-lg font-bold tabular-nums text-success">
                      +{formatCurrency(pago.monto)}
                    </p>
                  </div>
                ))}
              </div>
            )
          ) : atrasados.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center">
              <p className="font-semibold text-foreground">Sin clientes atrasados</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Todos los préstamos activos están al corriente.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {atrasados.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-card p-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
                      <p className="truncate font-bold text-foreground">{item.clienteNombre}</p>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-destructive">
                      {item.diasAtraso} {item.diasAtraso === 1 ? "día" : "días"} de atraso · Cuota{" "}
                      {formatCurrency(item.cuotaDiaria)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold tabular-nums text-foreground">
                      {formatCurrency(item.saldoRestante)}
                    </p>
                    <Link to="/ruta" className="text-xs font-semibold text-primary underline">
                      Cobrar
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
