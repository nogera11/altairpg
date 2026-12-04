import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Ban, Search } from "lucide-react";
import { toast } from "sonner";
import { listCancellationRecords, cancelRecord } from "@/lib/cancellations.functions";
import { cancellationInput } from "@/lib/cancellations";
import { formatCurrency } from "@/lib/loans";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const recordsOptions = (viewerId: string) => queryOptions({
  queryKey: ["anulaciones", viewerId],
  queryFn: () => listCancellationRecords(),
});

export const Route = createFileRoute("/_authenticated/anulaciones")({
  head: () => ({ meta: [
    { title: "Anulaciones — ALTAiR" },
    { name: "description", content: "Anulación de abonos y préstamos e historial de movimientos anulados." },
    { property: "og:title", content: "Anulaciones — ALTAiR" },
    { property: "og:description", content: "Anulación de abonos y préstamos e historial de movimientos anulados." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: CancellationsPage,
});

type RecordItem = Awaited<ReturnType<typeof listCancellationRecords>>["abonos"][number] | Awaited<ReturnType<typeof listCancellationRecords>>["prestamos"][number];
const dateLabel = (date: string) => new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" }).format(new Date(date));

function CancellationsPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery(recordsOptions(user.id));
  const runCancel = useServerFn(cancelRecord);
  const [tab, setTab] = useState<"abonos" | "prestamos" | "historial">("abonos");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<RecordItem | null>(null);
  const [motivo, setMotivo] = useState("");
  const mutation = useMutation({
    mutationFn: (item: RecordItem) => runCancel({ data: cancellationInput.parse({ tipo: item.tipo, registroId: item.id, motivo }) }),
    onSuccess: async () => {
      setSelected(null);
      setMotivo("");
      await queryClient.invalidateQueries();
      toast.success("Registro anulado; saldos y cobros actualizados.");
    },
    onError: (error) => toast.error(error.message),
  });
  const matches = (name: string) => name.toLocaleLowerCase("es").includes(search.trim().toLocaleLowerCase("es"));
  if (isLoading) return <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />;
  if (isError || !data) return (
    <div className="rounded-2xl border border-border bg-card p-6 text-center">
      <p className="text-sm text-muted-foreground">No se pudieron cargar las anulaciones o no tienes acceso.</p>
      <Button variant="outline" className="mt-3" onClick={() => void refetch()}>Reintentar</Button>
    </div>
  );
  const records = tab === "historial" ? [] : data[tab].filter((item) => matches(item.cliente));
  const history = data.historial.filter((item) => matches(item.cliente_nombre));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-foreground">Anulaciones</h1>
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1" role="tablist" aria-label="Anulaciones">
        {(["abonos", "prestamos", "historial"] as const).map((value) => (
          <Button key={value} variant={tab === value ? "default" : "ghost"} role="tab" aria-selected={tab === value} onClick={() => setTab(value)} className="min-h-11 px-2">
            {{ abonos: "Abonos", prestamos: "Préstamos", historial: "Historial" }[value]}
          </Button>
        ))}
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" aria-hidden="true" />
        <Input aria-label="Buscar cliente" placeholder="Buscar cliente" value={search} onChange={(event) => setSearch(event.target.value)} className="h-11 pl-10" />
      </div>
      <div className="space-y-2" role="tabpanel">
        {tab === "historial" ? history.length ? history.map((item) => (
          <article key={item.id} className="rounded-lg border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="min-w-0 break-words font-semibold text-foreground">{item.cliente_nombre}</h2>
              <span className="font-bold tabular-nums text-foreground">{formatCurrency(Number(item.monto))}</span>
            </div>
            <p className="mt-1 text-sm text-destructive">{item.tipo === "abono" ? "Abono anulado" : "Préstamo anulado"}</p>
            <p className="mt-2 break-words text-sm text-foreground">{item.motivo}</p>
            <p className="mt-2 text-xs text-muted-foreground">{dateLabel(item.created_at)}</p>
          </article>
        )) : <p className="py-10 text-center text-muted-foreground">No hay anulaciones{search ? " para este cliente" : " registradas"}.</p>
        : records.length ? records.map((item) => (
          <article key={item.id} className="flex items-center gap-3 rounded-lg border border-border bg-card p-4">
            <div className="min-w-0 flex-1">
              <h2 className="break-words font-semibold text-foreground">{item.cliente}</h2>
              <p className="mt-1 text-lg font-bold tabular-nums text-foreground">{formatCurrency(item.monto)}</p>
              <p className="text-xs text-muted-foreground">{dateLabel(item.fecha)}</p>
              {item.tipo === "prestamo" && item.abonos > 0 && <p className="mt-1 text-xs text-muted-foreground">{item.abonos} abonos · {formatCurrency(item.cobrado)} cobrado</p>}
            </div>
            <Button variant="outline" className="min-h-11 shrink-0 gap-2 text-destructive" aria-label={`Anular ${item.tipo === "abono" ? "abono" : "préstamo"} de ${item.cliente}`} onClick={() => { setSelected(item); setMotivo(""); }}>
              <Ban className="h-4 w-4" />Anular
            </Button>
          </article>
        )) : <p className="py-10 text-center text-muted-foreground">No hay {tab === "abonos" ? "abonos" : "préstamos"}{search ? " para este cliente" : " disponibles"}.</p>}
      </div>
      <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open && !mutation.isPending) setSelected(null); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Anular {selected?.tipo === "abono" ? "abono" : "préstamo"}</DialogTitle>
            <DialogDescription>
              {selected?.cliente} · {formatCurrency(selected?.monto ?? 0)}.
              {selected?.tipo === "prestamo" ? ` Se retirará el préstamo de la cartera y también sus ${selected.abonos} abonos (${formatCurrency(selected.cobrado)}).` : " Se descontará del cobro y se recalculará el saldo pendiente."}
              {" "}Se conservará una copia en el historial. Esta acción no se puede deshacer desde la aplicación.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="cancel-reason">Motivo de anulación</Label>
            <Textarea id="cancel-reason" maxLength={500} value={motivo} disabled={mutation.isPending} onChange={(event) => setMotivo(event.target.value)} />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" disabled={mutation.isPending} onClick={() => setSelected(null)}>Volver</Button>
            <Button variant="destructive" disabled={mutation.isPending || motivo.trim().length < 3} onClick={() => { if (selected) mutation.mutate(selected); }}>
              <Ban className="mr-2 h-4 w-4" />{mutation.isPending ? "Anulando…" : "Confirmar anulación"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}