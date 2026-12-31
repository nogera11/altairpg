import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  MapPin,
  MessageSquareText,
  Navigation,
  Plus,
  Route as RouteIcon,
  Search,
  Sparkles,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  etiquetaDesdePromedio,
  generarMensajeCobro,
  type GenerarMensajeResult,
} from "@/lib/cobro-ai.functions";
import { optimizeCollectionRoute } from "@/lib/route-optimizer.functions";
import { listTeamMembers } from "@/lib/admin.functions";
import { pendingRouteLoans, resolveRouteWorker } from "@/lib/route-scope";
import { moveRouteItem, orderRouteItems, readStoredRouteOrders, storeRouteOrder } from "@/lib/route-order";
import { validatePaymentAmount } from "@/lib/payment-input";
import { savePaymentWithReceipt, refreshPaymentViews } from "@/lib/payment-save";
import { type PaymentReceipt } from "@/lib/payment-receipt";
import { PaymentReceiptDialog } from "@/components/payment-receipt";
import { useAmountInput } from "@/hooks/use-amount-input";
import { useWorkerPermissions } from "@/hooks/use-worker-permissions";
import { SortableClientList } from "@/components/sortable-client-list";
import { DailyPaymentSquares } from "@/components/daily-payment-squares";
import { CollectionMenu } from "@/components/collection-menu";
import { PhoneLink } from "@/components/phone-link";
import { computeLoanProgress, formatCurrency, getLocalDateKey } from "@/lib/loans";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/ruta")({
  head: () => ({
    meta: [
      { title: "Ruta del día — ALTAiR" },
      { name: "description", content: "Lista de clientes con cobro pendiente hoy y registro rápido de abonos." },
      { property: "og:title", content: "Ruta del día — ALTAiR" },
      { property: "og:description", content: "Lista de clientes con cobro pendiente hoy y registro rápido de abonos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RutaDelDiaPage,
});

interface ClienteComentario {
  id: string;
  situacion: string;
  mensajeGenerado: string;
  calificacion: number;
  etiqueta: string;
  createdAt: string;
}

interface RutaLoanItem {
  id: string;
  clienteId: string;
  clienteNombre: string;
  clienteTelefono: string;
  clienteDireccion: string;
  clienteLatitud: number | null;
  clienteLongitud: number | null;
  cuotaDiaria: number;
  fechaInicio: string;
  plazoDias: number;
  pagos: { monto: number; created_at: string }[];
  saldoRestante: number;
  pagadoHoy: number;
  estaAtrasado: boolean;
  diasAtraso: number;
  promedioComentarios: number | null;
  comentarios: ClienteComentario[];
}

interface OptimizedRouteState {
  origin: { lat: number; lng: number } | null;
  stops: RutaLoanItem[];
  distanceMeters: number;
  durationSeconds: number;
  skippedWithoutGps: number;
}

function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatDuration(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} h ${rem} min` : `${hrs} h`;
}

function buildGoogleMapsRouteUrl(
  origin: { lat: number; lng: number } | null,
  stops: RutaLoanItem[],
): string {
  const coords = stops
    .filter((s) => s.clienteLatitud !== null && s.clienteLongitud !== null)
    .map((s) => `${s.clienteLatitud},${s.clienteLongitud}`);
  if (coords.length === 0) return "https://www.google.com/maps";

  const params = new URLSearchParams({ api: "1", travelmode: "driving" });
  if (origin) {
    params.set("origin", `${origin.lat},${origin.lng}`);
    params.set("destination", coords[coords.length - 1] ?? coords[0] ?? "");
    const middle = coords.slice(0, -1);
    if (middle.length > 0) params.set("waypoints", middle.join("|"));
  } else if (coords.length === 1) {
    params.set("destination", coords[0] ?? "");
  } else {
    params.set("origin", coords[0] ?? "");
    params.set("destination", coords[coords.length - 1] ?? "");
    const middle = coords.slice(1, -1);
    if (middle.length > 0) params.set("waypoints", middle.join("|"));
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function RutaDelDiaPage() {
  const { user } = Route.useRouteContext();
  const { permissions } = useWorkerPermissions(user.id);
  const queryClient = useQueryClient();
  const runGenerarMensaje = useServerFn(generarMensajeCobro);
  const runOptimizeRoute = useServerFn(optimizeCollectionRoute);
  const [search, setSearch] = useState("");
  const [selectedLoan, setSelectedLoan] = useState<RutaLoanItem | null>(null);
  const [receipt, setReceipt] = useState<PaymentReceipt | null>(null);
  const abonoInput = useAmountInput();
  const [aiLoan, setAiLoan] = useState<RutaLoanItem | null>(null);
  const [situacion, setSituacion] = useState("");
  const [aiResult, setAiResult] = useState<GenerarMensajeResult | null>(null);
  const [routeState, setRouteState] = useState<OptimizedRouteState | null>(null);
  const [selectedWorkerId, setSelectedWorkerId] = useState("");
  const [routeDay, setRouteDay] = useState("");
  const [routeOrders, setRouteOrders] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!user.id) return;
    setRouteOrders(readStoredRouteOrders(user.id));
  }, [user.id]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refreshDay = () => {
      const now = new Date();
      setRouteDay(getLocalDateKey(now));
      clearTimeout(timer);
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(refreshDay, tomorrow.getTime() - now.getTime() + 100);
    };
    refreshDay();
    window.addEventListener("focus", refreshDay);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refreshDay);
    };
  }, []);

  const { data: role, isLoading: loadingRole, isError: roleError } = useQuery({
    queryKey: ["user-role", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      return data?.role ?? "cobrador";
    },
  });
  const canSelectRoute = role === "admin" || role === "admin_ruta";
  const { data: team = [], isLoading: loadingTeam, isError: teamError, refetch: refetchTeam } = useQuery({
    queryKey: ["admin-team", user.id],
    enabled: canSelectRoute,
    queryFn: () => listTeamMembers(),
  });
  const workerId = resolveRouteWorker(role, user.id, selectedWorkerId, team);

  const { data: loans = [], isFetching: loadingLoans, isError: loansError, refetch: refetchLoans } = useQuery({
    queryKey: ["ruta-loans", user.id, workerId, routeDay],
    enabled: Boolean(workerId && routeDay),
    refetchOnMount: "always",
    queryFn: async () => {
      if (!workerId) return [];
      const { data, error } = await supabase
        .from("prestamos")
        .select("id, total, cuota_diaria, plazo_dias, fecha_inicio, clientes!inner(id, created_by, nombre, telefono, direccion, latitud, longitud, comentarios_cobro(id, situacion, mensaje_generado, calificacion, etiqueta_calificacion, created_at)), pagos(monto, created_at)")
        .eq("clientes.created_by", workerId)
        .order("created_at", { ascending: false });
      if (error) throw error;

      const items: RutaLoanItem[] = [];
      const now = new Date();
      for (const row of pendingRouteLoans(data ?? [], now)) {
        const cliente = row.clientes;
        if (!cliente) continue;
        const progress = computeLoanProgress(
          {
            total: Number(row.total),
            cuota_diaria: Number(row.cuota_diaria),
            plazo_dias: row.plazo_dias,
            fecha_inicio: row.fecha_inicio,
          },
          (row.pagos ?? []).map((p) => ({ monto: Number(p.monto), created_at: p.created_at })),
          now,
        );
        if (progress.saldoRestante <= 0) continue;
        const comentarios: ClienteComentario[] = (cliente.comentarios_cobro ?? [])
          .map((c) => ({
            id: c.id,
            situacion: c.situacion,
            mensajeGenerado: c.mensaje_generado,
            calificacion: c.calificacion,
            etiqueta: c.etiqueta_calificacion,
            createdAt: c.created_at,
          }))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        const promedioComentarios =
          comentarios.length > 0
            ? Math.round((comentarios.reduce((acc, c) => acc + c.calificacion, 0) / comentarios.length) * 10) / 10
            : null;
        items.push({
          id: row.id,
          clienteId: cliente.id,
          clienteNombre: cliente.nombre,
          clienteTelefono: cliente.telefono,
          clienteDireccion: cliente.direccion,
          clienteLatitud: cliente.latitud,
          clienteLongitud: cliente.longitud,
          cuotaDiaria: Number(row.cuota_diaria),
          fechaInicio: row.fecha_inicio,
          plazoDias: row.plazo_dias,
          pagos: (row.pagos ?? []).map((payment) => ({ monto: Number(payment.monto), created_at: payment.created_at })),
          saldoRestante: progress.saldoRestante,
          pagadoHoy: progress.pagadoHoy,
          estaAtrasado: progress.estaAtrasado,
          diasAtraso: progress.diasAtraso,
          promedioComentarios,
          comentarios,
        });
      }
      return items;
    },
  });

  const registerPayment = useMutation({
    mutationFn: ({ loan, monto }: { loan: RutaLoanItem; monto: number }) =>
      savePaymentWithReceipt(loan.id, monto, loan),
    onSuccess: (result, payment) => {
      setReceipt(result.receipt);
      if (result.receiptUnavailable) toast.warning("El abono está guardado. Reabre el historial para obtener su comprobante.");
      toast.success("Abono registrado correctamente");
      setSelectedLoan(null);
      abonoInput.setAmount("");
      queryClient.setQueryData<RutaLoanItem[]>(["ruta-loans", user.id, workerId, routeDay],
        (items) => items?.filter((item) => item.clienteId !== payment.loan.clienteId));
      setRouteState(null);
      void refreshPaymentViews(queryClient);
    },
    onError: () => {
      toast.error("No se pudo registrar el abono");
    },
  });

  const generateAiMessage = useMutation({
    mutationFn: (item: RutaLoanItem) =>
      runGenerarMensaje({
        data: {
          clienteId: item.clienteId,
          prestamoId: item.id,
          clienteNombre: item.clienteNombre,
          saldoRestante: item.saldoRestante,
          cuotaDiaria: item.cuotaDiaria,
          diasAtraso: item.diasAtraso,
          situacion,
        },
      }),
    onSuccess: (res) => {
      setAiResult(res);
      setSituacion("");
      toast.success("Mensaje generado y comentario calificado");
      void queryClient.invalidateQueries({ queryKey: ["ruta-loans"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "No se pudo generar el mensaje");
    },
  });

  const createOptimalRoute = useMutation({
    mutationFn: async () => {
      const sourceLoans = loans;
      const withGps = sourceLoans.filter(
        (l) => l.clienteLatitud !== null && l.clienteLongitud !== null,
      );
      if (withGps.length === 0) {
        throw new Error("Ningún cliente tiene ubicación GPS guardada todavía.");
      }

      const origin = await new Promise<{ lat: number; lng: number } | null>((resolve) => {
        if (typeof navigator === "undefined" || !navigator.geolocation) {
          resolve(null);
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => resolve(null),
          { enableHighAccuracy: true, timeout: 5000, maximumAge: 60000 },
        );
      });

      const result = await runOptimizeRoute({
        data: {
          origin,
          stops: withGps.map((l) => ({
            id: l.id,
            lat: l.clienteLatitud as number,
            lng: l.clienteLongitud as number,
          })),
        },
      });

      const byId = new Map(withGps.map((l) => [l.id, l]));
      const orderedStops = result.orderedStopIds
        .map((id) => byId.get(id))
        .filter((item): item is RutaLoanItem => Boolean(item));

      return {
        origin,
        stops: orderedStops,
        distanceMeters: result.distanceMeters,
        durationSeconds: result.durationSeconds,
        skippedWithoutGps: sourceLoans.length - withGps.length,
      };
    },
    onSuccess: (data) => {
      setRouteState(data);
      if (data.skippedWithoutGps > 0) {
        toast.info(`${data.skippedWithoutGps} cliente(s) sin GPS no se incluyeron en el trayecto.`);
      }
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "No se pudo crear el trayecto.");
    },
  });

  function openAbonoModal(item: RutaLoanItem) {
    if (!permissions.registrar_abonos) {
      toast.error("Tu administrador de ruta retiró el permiso para registrar abonos.");
      return;
    }
    setSelectedLoan(item);
    const suggested = Math.min(item.cuotaDiaria, item.saldoRestante);
    abonoInput.setAmount(String(suggested));
  }

  function openAiModal(item: RutaLoanItem) {
    setAiLoan(item);
    setSituacion("");
    setAiResult(null);
  }

  function handleGenerateAi(e: FormEvent) {
    e.preventDefault();
    if (!aiLoan) return;
    if (situacion.trim().length < 5) {
      toast.error("Describe la situación de pago del cliente");
      return;
    }
    generateAiMessage.mutate(aiLoan);
  }

  async function handleCopyMessage(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Mensaje copiado");
    } catch {
      toast.error("No se pudo copiar el mensaje");
    }
  }

  function handleConfirmAbono(e: FormEvent) {
    e.preventDefault();
    if (!permissions.registrar_abonos) {
      toast.error("Tu administrador de ruta retiró el permiso para registrar abonos.");
      return;
    }
    if (!selectedLoan || registerPayment.isPending) return;
    const result = validatePaymentAmount(abonoInput.value, selectedLoan.saldoRestante);
    if (result.error) { toast.error(result.error); return; }
    registerPayment.mutate({ loan: selectedLoan, monto: result.amount });
  }

  const term = search.trim().toLowerCase();
  const orderKey = workerId ?? "";
  const orderedLoans = orderRouteItems(loans, routeOrders[orderKey] ?? []);
  const filtered = orderedLoans.filter((l) => l.clienteNombre.toLowerCase().includes(term));
  const pendingTodayCount = loans.length;
  const isLoading = loadingRole || (canSelectRoute && loadingTeam) || loadingLoans;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Ruta del día</h1>
          <p className="text-sm font-medium text-muted-foreground">
            {pendingTodayCount} {pendingTodayCount === 1 ? "cobro pendiente" : "cobros pendientes"} hoy
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={createOptimalRoute.isPending || isLoading || loans.length === 0}
            onClick={() => createOptimalRoute.mutate()}
            className="h-10 rounded-xl font-semibold"
          >
            <RouteIcon className="mr-1.5 h-4 w-4 text-primary" />
            {createOptimalRoute.isPending ? "Calculando..." : "Crear Trayecto"}
          </Button>
          {permissions.crear_prestamos && (
            <Button asChild size="sm" className="h-10 rounded-xl font-semibold">
              <Link to="/nuevo-prestamo">
                <Plus className="mr-1 h-4 w-4" />
                Préstamo
              </Link>
            </Button>
          )}
          <CollectionMenu
            key={`${user.id}:${orderKey}:${routeDay}`}
            items={orderedLoans}
            loading={isLoading}
            error={roleError || teamError || loansError}
            needsRoute={canSelectRoute && !workerId}
            onSelect={openAbonoModal}
          />
        </div>
      </div>

      {canSelectRoute && <div className="space-y-1.5">
        <Label htmlFor="route-worker" className="text-sm font-bold">Seleccionar ruta</Label>
        <select
          id="route-worker"
          value={selectedWorkerId}
          disabled={loadingTeam || createOptimalRoute.isPending || registerPayment.isPending || generateAiMessage.isPending}
          onChange={(e) => {
            setSelectedWorkerId(e.target.value);
            setSearch("");
            setRouteState(null);
            setSelectedLoan(null);
            setAiLoan(null);
            setAiResult(null);
          }}
          className="h-13 w-full rounded-xl border border-input bg-card px-3 text-base font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">{loadingTeam ? "Cargando rutas..." : "Selecciona una ruta"}</option>
          {team.map((worker) => <option key={worker.userId} value={worker.userId}>Ruta de {worker.username}</option>)}
        </select>
      </div>}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar cliente por nombre..."
          className="h-10 rounded-xl bg-card pl-11 text-sm shadow-xs"
        />
      </div>

      {roleError || teamError || loansError ? (
        <div role="alert" className="space-y-3 rounded-xl border border-border bg-card p-4 text-center">
          <p className="text-sm text-muted-foreground">No se pudo cargar la ruta. Verifica tu conexión e inténtalo nuevamente.</p>
          <Button type="button" variant="outline" onClick={() => { void queryClient.invalidateQueries({ queryKey: ["user-role", user.id] }); if (canSelectRoute) void refetchTeam(); if (workerId) void refetchLoans(); }}>Reintentar</Button>
        </div>
      ) : isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-2xl border border-border bg-card" />
          ))}
        </div>
      ) : canSelectRoute && !workerId ? (
        <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          {team.length === 0 ? "No tienes trabajadores con rutas disponibles." : "Selecciona una ruta para ver sus clientes."}
        </div>
      ) : filtered.length === 0 ? (
        <div className="space-y-4 rounded-2xl border border-border bg-card p-8 text-center">
          <p className="text-base font-semibold text-foreground">
            {loans.length === 0 ? "No hay cobros pendientes hoy" : "No se encontraron clientes con ese nombre"}
          </p>
          <p className="text-sm text-muted-foreground">
            {loans.length === 0
              ? "Los clientes con saldo pendiente volverán a aparecer al día siguiente."
              : "Intenta con otro nombre en el buscador."}
          </p>
          {loans.length === 0 && !canSelectRoute && permissions.crear_prestamos && (
            <Button asChild className="h-13 w-full rounded-xl text-base font-bold">
              <Link to="/nuevo-prestamo">Crear préstamo</Link>
            </Button>
          )}
        </div>
      ) : (
        <SortableClientList items={filtered} onMove={(activeId, overId) => {
          const nextOrder = moveRouteItem(orderedLoans, activeId, overId).map((item) => item.id);
          setRouteOrders((orders) => ({ ...orders, [orderKey]: nextOrder }));
          storeRouteOrder(user.id, orderKey, nextOrder);
        }}>
          {(item) => (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-bold text-foreground">{item.clienteNombre}</h2>
                  <div className="flex min-w-0 items-center gap-2 overflow-hidden text-[11px] text-muted-foreground">
                    {item.clienteTelefono && (
                      <PhoneLink telefono={item.clienteTelefono} />
                    )}
                    {item.clienteDireccion && (
                      <span title={item.clienteDireccion} className="inline-flex min-w-0 flex-1 items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{item.clienteDireccion}</span>
                      </span>
                    )}
                    {item.clienteLatitud !== null && item.clienteLongitud !== null && (
                      <a
                        href={`https://www.google.com/maps?q=${item.clienteLatitud},${item.clienteLongitud}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary underline underline-offset-2"
                      >
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        Ver en mapa
                      </a>
                    )}
                    {item.promedioComentarios !== null && (
                      <span className="inline-flex items-center gap-1 font-semibold text-primary">
                        <Star className="h-3.5 w-3.5 fill-current" />
                        {item.promedioComentarios.toFixed(1)}/5 ({etiquetaDesdePromedio(item.promedioComentarios)})
                      </span>
                    )}
                  </div>
                </div>
                {item.pagadoHoy > 0 ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success/15 px-2.5 py-1 text-xs font-bold text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Abonó hoy
                  </span>
                ) : item.estaAtrasado ? (
                  <span className="shrink-0 rounded-full bg-destructive/15 px-2.5 py-1 text-xs font-bold text-destructive">
                    Atrasado {item.diasAtraso}d
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full bg-warning/25 px-2.5 py-1 text-xs font-bold text-warning-foreground">
                    Pendiente
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/70 px-2 py-1">
                <div className="flex flex-wrap items-center justify-between gap-x-1">
                  <p className="text-[10px] font-semibold text-muted-foreground">Saldo restante</p>
                  <p className="text-sm font-bold tabular-nums text-foreground">
                    {formatCurrency(item.saldoRestante)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-1">
                  <p className="text-[10px] font-semibold text-muted-foreground">Cuota diaria</p>
                  <p className="text-sm font-bold tabular-nums text-primary">
                    {formatCurrency(item.cuotaDiaria)}
                  </p>
                </div>
              </div>

              <DailyPaymentSquares fechaInicio={item.fechaInicio} plazoDias={item.plazoDias} pagos={item.pagos} today={routeDay} />

              <div className={permissions.registrar_abonos ? "grid grid-cols-[1fr_auto] gap-2" : "grid grid-cols-1"}>
                {permissions.registrar_abonos && (
                  <Button
                    type="button"
                    onClick={() => openAbonoModal(item)}
                    className="h-8 w-full rounded-lg bg-success text-xs font-bold text-success-foreground hover:bg-success/90"
                  >
                    Registrar Abono
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => openAiModal(item)}
                  className="h-8 rounded-lg px-2 text-xs font-bold"
                >
                  <MessageSquareText className="mr-1 h-3.5 w-3.5 text-primary" />
                  Mensaje IA
                </Button>
              </div>
            </>
          )}
        </SortableClientList>
      )}

      <PaymentReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />
      <Dialog open={permissions.registrar_abonos && Boolean(selectedLoan)} onOpenChange={(open) => !open && setSelectedLoan(null)}>
        <DialogContent className="max-w-[calc(100vw-2rem)] rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Registrar Abono</DialogTitle>
            <DialogDescription>
              {selectedLoan?.clienteNombre} · Saldo restante:{" "}
              <strong className="text-foreground">
                {selectedLoan ? formatCurrency(selectedLoan.saldoRestante) : ""}
              </strong>
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmAbono} className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label htmlFor="abono-monto" className="text-sm font-semibold">
                Monto del abono
              </Label>
              <Input
                id="abono-monto"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                ref={abonoInput.inputRef}
                value={abonoInput.display}
                onChange={abonoInput.onChange}
                placeholder="Ej. 150,50"
                className="h-14 rounded-xl text-2xl font-bold tabular-nums"
                required
              />
            </div>
            {selectedLoan && (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 rounded-xl font-semibold"
                  onClick={() =>
                    abonoInput.setAmount(String(Math.min(selectedLoan.cuotaDiaria, selectedLoan.saldoRestante)))
                  }
                >
                  Cuota ({formatCurrency(Math.min(selectedLoan.cuotaDiaria, selectedLoan.saldoRestante))})
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 rounded-xl font-semibold"
                  onClick={() => abonoInput.setAmount(String(selectedLoan.saldoRestante))}
                >
                  Liquidar saldo
                </Button>
              </div>
            )}
            <Button
              type="submit"
              disabled={registerPayment.isPending}
              className="h-14 w-full rounded-xl bg-success text-base font-bold text-success-foreground hover:bg-success/90"
            >
              {registerPayment.isPending ? "Guardando abono..." : "Confirmar Abono"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(aiLoan)} onOpenChange={(open) => !open && setAiLoan(null)}>
        <DialogContent className="max-h-[90vh] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-bold">
              <Sparkles className="h-5 w-5 text-primary" />
              Mensaje de cobro con IA
            </DialogTitle>
            <DialogDescription>
              {aiLoan?.clienteNombre} · Saldo:{" "}
              <strong className="text-foreground">
                {aiLoan ? formatCurrency(aiLoan.saldoRestante) : ""}
              </strong>
            </DialogDescription>
          </DialogHeader>

          {(() => {
            const currentLoan = loans.find((l) => l.id === aiLoan?.id) ?? aiLoan;
            const promedio = aiResult?.promedio ?? currentLoan?.promedioComentarios ?? null;
            const totalComentarios = aiResult?.totalComentarios ?? currentLoan?.comentarios.length ?? 0;
            const comentarios = currentLoan?.comentarios ?? [];

            return (
              <div className="space-y-4 pt-1">
                {promedio !== null && (
                  <div className="flex items-center justify-between rounded-xl bg-primary/10 px-3.5 py-2.5">
                    <span className="text-xs font-semibold text-foreground">Calificativo promedio</span>
                    <span className="inline-flex items-center gap-1 text-sm font-bold text-primary">
                      <Star className="h-4 w-4 fill-current" />
                      {promedio.toFixed(1)} / 5 · {etiquetaDesdePromedio(promedio)} ({totalComentarios})
                    </span>
                  </div>
                )}

                <form onSubmit={handleGenerateAi} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="situacion-pago" className="text-sm font-semibold">
                      Situación de pago del cliente
                    </Label>
                    <Textarea
                      id="situacion-pago"
                      value={situacion}
                      onChange={(e) => setSituacion(e.target.value)}
                      placeholder="Ej. Prometió abonar mañana por la tarde porque hoy no abrió su negocio..."
                      rows={3}
                      className="rounded-xl text-base"
                      required
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={generateAiMessage.isPending}
                    className="h-13 w-full rounded-xl text-base font-bold"
                  >
                    <Sparkles className="mr-2 h-4 w-4" />
                    {generateAiMessage.isPending ? "Redactando mensaje..." : "Generar mensaje respetuoso"}
                  </Button>
                </form>

                {aiResult && (
                  <div className="space-y-2.5 rounded-xl border border-primary/30 bg-card p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-primary">Mensaje sugerido</span>
                      <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-secondary-foreground">
                        Calificación: {aiResult.calificacion}/5 ({aiResult.etiqueta})
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                      {aiResult.mensajeGenerado}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleCopyMessage(aiResult.mensajeGenerado)}
                      className="h-10 w-full rounded-xl font-semibold"
                    >
                      <Copy className="mr-1.5 h-4 w-4" />
                      Copiar mensaje
                    </Button>
                  </div>
                )}

                {comentarios.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      Comentarios recientes ({comentarios.length})
                    </p>
                    <div className="space-y-2">
                      {comentarios.slice(0, 5).map((c) => (
                        <div key={c.id} className="rounded-xl border border-border bg-muted/40 p-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-foreground">
                              {c.calificacion}/5 · {c.etiqueta}
                            </span>
                            <span className="text-muted-foreground">
                              {new Date(c.createdAt).toLocaleDateString("es-MX", {
                                day: "2-digit",
                                month: "short",
                              })}
                            </span>
                          </div>
                          <p className="mt-1 text-muted-foreground">{c.situacion}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(routeState)} onOpenChange={(open) => !open && setRouteState(null)}>
        <DialogContent className="max-h-[90vh] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-bold">
              <Navigation className="h-5 w-5 text-primary" />
              Mejor trayecto de cobro
            </DialogTitle>
            <DialogDescription>
              {routeState?.stops.length ?? 0}{" "}
              {routeState?.stops.length === 1 ? "parada" : "paradas"} ordenadas por Google Maps
              {routeState?.origin ? " desde tu ubicación actual" : ""}.
            </DialogDescription>
          </DialogHeader>

          {routeState && (
            <div className="space-y-4 pt-1">
              {(routeState.distanceMeters > 0 || routeState.durationSeconds > 0) && (
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-muted/70 p-3">
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground">Distancia total</p>
                    <p className="mt-0.5 text-lg font-bold tabular-nums text-foreground">
                      {formatDistance(routeState.distanceMeters)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground">Tiempo estimado</p>
                    <p className="mt-0.5 text-lg font-bold tabular-nums text-primary">
                      {formatDuration(routeState.durationSeconds)}
                    </p>
                  </div>
                </div>
              )}

              <Button asChild className="h-13 w-full rounded-xl text-base font-bold">
                <a
                  href={buildGoogleMapsRouteUrl(routeState.origin, routeState.stops)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Abrir trayecto en Google Maps
                </a>
              </Button>

              <ol className="space-y-2">
                {routeState.stops.map((stop, idx) => (
                  <li
                    key={stop.id}
                    className="flex items-start gap-3 rounded-xl border border-border bg-card p-3"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-foreground">{stop.clienteNombre}</p>
                      {stop.clienteDireccion && (
                        <p className="truncate text-xs text-muted-foreground">{stop.clienteDireccion}</p>
                      )}
                      <p className="mt-0.5 text-xs font-semibold text-primary">
                        Cuota: {formatCurrency(stop.cuotaDiaria)}
                      </p>
                    </div>
                    <a
                      href={`https://www.google.com/maps?q=${stop.clienteLatitud},${stop.clienteLongitud}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Ver ubicación de ${stop.clienteNombre}`}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-primary hover:bg-muted"
                    >
                      <MapPin className="h-4 w-4" />
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}