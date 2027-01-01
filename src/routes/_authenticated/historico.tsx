import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Download, History } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/loans";
import { historicalContextOptions, historicalCashOptions, historicalRange, historicalTotals, exportHistoricalCash, type HistoricalSearch } from "@/lib/historical-cash";

export const Route = createFileRoute("/_authenticated/historico")({
  validateSearch: (search: Record<string, unknown>): HistoricalSearch => ({
    ...(typeof search["desde"] === "string" ? { desde: search["desde"] } : {}),
    ...(typeof search["hasta"] === "string" ? { hasta: search["hasta"] } : {}),
    ...(typeof search["ruta"] === "string" && search["ruta"] ? { ruta: search["ruta"] } : {}),
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(historicalContextOptions(context.user.id)).then(() => undefined),
  pendingComponent: () => <p role="status">Cargando histórico...</p>,
  errorComponent: ({ error }) => {
    const router = useRouter();
    return <div role="alert" className="space-y-3"><p>{error instanceof Error ? error.message : "No se pudo abrir el histórico."}</p><Button variant="outline" onClick={() => router.invalidate()}>Reintentar</Button></div>;
  },
  notFoundComponent: () => <p>Histórico no encontrado.</p>,
  head: () => ({ meta: [
    { title: "Histórico — ALTAiR" },
    { name: "description", content: "Consulta y exporta a Excel los abonos, desembolsos, ingresos, retiros y capital por fechas y rutas autorizadas." },
    { property: "og:title", content: "Histórico — ALTAiR" },
    { property: "og:description", content: "Histórico diario de caja y exportación Excel para administradores de ALTAiR." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: HistoricalPage,
});

function HistoricalPage() {
  const { user } = Route.useRouteContext();
  const { data } = useSuspenseQuery(historicalContextOptions(user.id));
  if (data.role !== "admin" && data.role !== "admin_ruta") return <p role="alert">Solo los administradores pueden consultar el histórico.</p>;
  return <HistoricalTable team={data.team} viewerId={user.id} />;
}

function HistoricalTable({ team, viewerId }: { team: Awaited<ReturnType<typeof import("@/lib/admin.functions").listTeamMembers>>; viewerId: string }) {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const range = historicalRange(search);
  const [exporting, setExporting] = useState(false);
  const [generated, setGenerated] = useState<string | null>(null);
  const validRoute = !search.ruta || search.ruta === viewerId || team.some((worker) => worker.userId === search.ruta && worker.role === "cobrador");
  const signature = JSON.stringify([range.desde, range.hasta, search.ruta ?? null, range.zona]);
  const report = useQuery({ ...historicalCashOptions(viewerId, search), enabled: generated === signature && !range.error && validRoute });
  const rows = generated === signature ? report.data : undefined;
  const totals = historicalTotals(rows ?? []);
  const routeName = !search.ruta ? "Todas las rutas autorizadas" : search.ruta === viewerId ? "Mi ruta" : team.find((worker) => worker.userId === search.ruta)?.username ?? "Ruta";
  const update = (values: HistoricalSearch) => { setGenerated(null); void navigate({ search: { ...search, ...values }, replace: true }); };
  async function download() {
    if (!rows?.length || report.isFetching || report.isError) return;
    setExporting(true);
    try { await exportHistoricalCash(rows, range.desde, range.hasta, routeName, range.zona); }
    catch { toast.error("No se pudo descargar el Excel. Inténtalo de nuevo."); }
    finally { setExporting(false); }
  }
  return <div className="space-y-4">
    <div className="flex items-center gap-2"><History className="h-6 w-6 text-primary" /><h1 className="text-2xl font-bold">Histórico</h1></div>
    <p className="text-sm text-muted-foreground">Consulta movimientos diarios y descarga tu tabla en Excel.</p>
    <form className="space-y-3 rounded-2xl border border-border bg-card p-4" onSubmit={(event) => { event.preventDefault(); if (!range.error && validRoute) { setGenerated(signature); void report.refetch(); } }}>
      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0 space-y-1.5"><Label htmlFor="historico-desde">Fecha inicial</Label><Input id="historico-desde" type="date" className="min-w-0" required value={range.desde} onChange={(event) => update({ desde: event.target.value })} /></div>
        <div className="min-w-0 space-y-1.5"><Label htmlFor="historico-hasta">Fecha final</Label><Input id="historico-hasta" type="date" className="min-w-0" required value={range.hasta} onChange={(event) => update({ hasta: event.target.value })} /></div>
      </div>
      <div className="space-y-1.5"><Label htmlFor="historico-ruta">Ruta</Label>
        <select id="historico-ruta" className="h-11 w-full rounded-xl border border-input bg-card px-3" value={search.ruta ?? ""} onChange={(event) => update({ ruta: event.target.value })}>
          <option value="">Todas las rutas autorizadas</option><option value={viewerId}>Mi ruta</option>
          {team.filter((worker) => worker.role === "cobrador" && worker.userId !== viewerId).map((worker) => <option key={worker.userId} value={worker.userId}>{worker.username}</option>)}
        </select>
      </div>
      {range.error && <p role="alert" className="text-sm text-destructive">{range.error}</p>}
      {!validRoute && <p role="alert" className="text-sm text-destructive">Selecciona una ruta de tu equipo.</p>}
      <Button type="submit" className="w-full" disabled={!!range.error || !validRoute || report.isFetching}> {report.isFetching ? "Consultando..." : "Generar tabla"}</Button>
    </form>
    {generated === signature && report.isFetching && <p role="status">Cargando movimientos...</p>}
    {generated === signature && report.isError && <div role="alert" className="space-y-2"><p className="text-destructive">{report.error.message}</p><Button variant="outline" onClick={() => report.refetch()}>Reintentar consulta</Button></div>}
    {rows && !report.isError && <>
      <div className="space-y-1 text-sm"><p><strong>{routeName}</strong></p><p>Capital inicial: {formatCurrency(totals.cajaAnterior)}</p></div>
      <div className="overflow-x-auto rounded-xl border border-border bg-card" role="region" aria-label="Tabla del histórico" tabIndex={0}>
        <table className="w-full min-w-160 text-right text-xs tabular-nums"><caption className="sr-only">Movimientos del {range.desde} al {range.hasta}</caption>
          <thead className="bg-muted"><tr>{["Fecha", "Abonos", "Desembolsos", "Ingreso", "Retiro", "Capital"].map((label) => <th scope="col" key={label} className="whitespace-nowrap px-3 py-3 font-semibold">{label}</th>)}</tr></thead>
          <tbody>{rows.map((row) => <tr key={row.fecha} className="border-t border-border"><th scope="row" className="whitespace-nowrap px-3 py-3 font-medium">{new Intl.DateTimeFormat("es-MX").format(new Date(`${row.fecha}T12:00:00`))}</th>{[row.abonos, row.desembolsos, row.ingresos, row.retiros, row.capital].map((value, index) => <td key={index} className="whitespace-nowrap px-3 py-3">{formatCurrency(value)}</td>)}</tr>)}</tbody>
          <tfoot className="border-t border-border bg-muted font-bold"><tr><th scope="row" className="whitespace-nowrap px-3 py-3">Totales / cierre</th>{[totals.abonos, totals.desembolsos, totals.ingresos, totals.retiros, totals.capital].map((value, index) => <td key={index} className="whitespace-nowrap px-3 py-3">{formatCurrency(value)}</td>)}</tr></tfoot>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">Capital es la caja acumulada al cierre de cada día. El cierre final no suma los saldos diarios. Desliza la tabla para ver todas las columnas.</p>
      <p className="text-xs text-muted-foreground">Datos activos actuales: no incluye registros anulados o eliminados. Fechas en {range.zona}.</p>
      <Button className="w-full gap-2" onClick={() => void download()} disabled={exporting || report.isFetching || !rows.length}><Download className="h-4 w-4" />{exporting ? "Preparando Excel..." : "Descargar Excel"}</Button>
    </>}
  </div>;
}
