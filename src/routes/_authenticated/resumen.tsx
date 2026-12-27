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
import { RouteCash } from "@/components/route-cash";
import { Label } from "@/components/ui/label";

type ResumenSearch = { vista?: "resumen" | "cuadre"; ruta?: string };

export const Route = createFileRoute("/_authenticated/resumen")({
  validateSearch: (search: Record<string, unknown>): ResumenSearch => ({
    vista: search["vista"] === "cuadre" ? "cuadre" : "resumen",
    ...(typeof search["ruta"] === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(search["ruta"]) ? { ruta: search["ruta"] } : {}),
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
  const selectedRoute = Route.useSearch().ruta;
  const navigate = Route.useNavigate();
  const [tab, setTab] = useState<"pagos" | "atrasados">("pagos");
  const [day, setDay] = useState("");
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    if (view !== "cuadre") return;
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [view]);
  const usuarioNombre = String(user.user_metadata?.["username"] ?? user.email?.split("@")[0] ?? "Usuario");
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
  const isManager = role === "admin" || role === "admin_ruta";
  const routeId = role === "cobrador" ? user.id : selectedRoute ?? null;
  const validRoute = !selectedRoute || selectedRoute === user.id || team.some((worker) => worker.userId === selectedRoute && worker.role === "cobrador");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["resumen-data", user.id, day, view === "cuadre" ? routeId : null],
    enabled: Boolean(day) && Boolean(role) && (view !== "cuadre" || validRoute),
    queryFn: async () => {
      let loansQuery = supabase.from("prestamos").select("id, cliente_id, monto, total, cuota_diaria, plazo_dias, fecha_inicio, clientes!inner(nombre, telefono, created_at, created_by), pagos(monto, created_at, cobrador_id)");
      if (view === "cuadre" && routeId) loansQuery = loansQuery.eq("clientes.created_by", routeId);
      const [pagosRes, prestamosRes] = await Promise.all([
        supabase
          .from("pagos")
          .select("id, monto, created_at, prestamos(clientes(nombre))")
          .order("created_at", { ascending: false })
          .limit(100),
        loansQuery,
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
      const ventasHoy = (prestamosRes.data ?? [])
        .filter((row) => row.fecha_inicio === todayKey)
        .reduce((sum, row) => sum + Number(row.monto), 0);
      return { totalHoy, pagos, atrasados, cuadre, collectionPayments, dailyStats, ventasHoy };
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
      {view === "cuadre" && isManager && <div className="space-y-2 print:hidden">
        <Label htmlFor="cash-route">Ruta del cuadre</Label>
        <select id="cash-route" className="h-11 w-full rounded-xl border border-input bg-card px-3" value={selectedRoute ?? ""}
          onChange={(event) => { const ruta = event.target.value; void navigate({ search: { vista: "cuadre", ...(ruta ? { ruta } : {}) } }); }}>
          <option value="">Todas las rutas autorizadas</option>
          <option value={user.id}>Mi ruta</option>
          {team.filter((worker) => worker.role === "cobrador" && worker.userId !== user.id).map((worker) => <option key={worker.userId} value={worker.userId}>{worker.username}</option>)}
        </select>
        {teamError && <div role="alert">No se pudieron cargar las rutas. <Button variant="outline" onClick={() => refetchTeam()}>Reintentar rutas</Button></div>}
      </div>}

      {view !== "cuadre" && data && day && !isError && <DailyStatistics stats={data.dailyStats} day={day} />}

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
      ) : view === "cuadre" && !validRoute ? <p role="alert">Selecciona una ruta de tu equipo.</p> : view === "cuadre" ? (
        <RouteCash
          viewerId={user.id}
          role={role}
          routeId={routeId}
          day={day}
          routeName={routeId === user.id ? "Mi ruta" : team.find((worker) => worker.userId === routeId)?.username ?? "Ruta"}
          usuario={usuarioNombre}
          now={now}
          stats={data?.dailyStats}
          ventasHoy={data?.ventasHoy ?? 0}
          atrasos={cuadre?.montoAtrasado ?? 0}
        />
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
