import { createFileRoute, Link } from "@tanstack/react-router";
import { canRenewCredit } from "@/lib/loan-renewal";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent } from "react";
import { ChevronDown, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { useAmountInput } from "@/hooks/use-amount-input";
import { useWorkerPermissions } from "@/hooks/use-worker-permissions";
import { validatePaymentAmount } from "@/lib/payment-input";
import { savePaymentWithReceipt, refreshPaymentViews } from "@/lib/payment-save";
import { createPaymentReceipt, type PaymentReceipt } from "@/lib/payment-receipt";
import { PaymentReceiptDialog, ReceiptWhatsAppButton } from "@/components/payment-receipt";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import {
  computeLoanProgress,
  describeLoanStatus,
  formatCurrency,
  type LoanStatus,
} from "@/lib/loans";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type StatusFilter = "todos" | "activo" | "atrasado" | "liquidado";

interface CreditPayment {
  id: string;
  monto: number;
  createdAt: string;
}

interface CreditRow {
  id: string;
  clienteId: string;
  clienteNombre: string;
  clienteTelefono: string;
  monto: number;
  total: number;
  cuotaDiaria: number;
  plazoDias: number;
  fechaInicio: string;
  createdAt: string;
  pagado: number;
  saldo: number;
  diasAtraso: number;
  status: LoanStatus;
  pagos: CreditPayment[];
}

export const Route = createFileRoute("/_authenticated/historial")({
  head: () => ({
    meta: [
      { title: "Historial de crédito — ALTAiR" },
      {
        name: "description",
        content:
          "Cada crédito con sus abonos, saldo y estado: al corriente, atrasado o liquidado.",
      },
      { property: "og:title", content: "Historial de crédito — ALTAiR" },
      {
        property: "og:description",
        content:
          "Cada crédito con sus abonos, saldo y estado: al corriente, atrasado o liquidado.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HistorialPage,
});

const FILTERS: Array<{ id: StatusFilter; label: string }> = [
  { id: "todos", label: "Todos" },
  { id: "activo", label: "Activos" },
  { id: "atrasado", label: "Atrasados" },
  { id: "liquidado", label: "Liquidados" },
];

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function formatDayShort(iso: string): string {
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
  }).format(new Date(iso));
}

function StatusBadge({ status }: { status: LoanStatus }) {
  if (status === "liquidado")
    return (
      <Badge variant="secondary" className="h-5 shrink-0 px-1.5 text-[10px]">
        Liquidado
      </Badge>
    );
  if (status === "atrasado")
    return (
      <Badge variant="destructive" className="h-5 shrink-0 px-1.5 text-[10px]">
        Atrasado
      </Badge>
    );
  return (
    <Badge
      variant="outline"
      className="h-5 shrink-0 border-success/50 px-1.5 text-[10px] text-success"
    >
      Al corriente
    </Badge>
  );
}

function MiniStat({
  label,
  value,
  valueClass = "",
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="min-w-0 rounded-lg bg-muted/60 px-1 py-0 text-center">
      <p className="truncate text-[9px] font-semibold leading-none text-muted-foreground">
        {label}
      </p>
      <p
        className={`mt-0.5 truncate text-[10px] font-bold leading-none tabular-nums text-foreground ${valueClass}`}
      >
        {value}
      </p>
    </div>
  );
}

function HistorialPage() {
  const { user } = Route.useRouteContext();
  const { permissions } = useWorkerPermissions(user.id);
  const [filter, setFilter] = useState<StatusFilter>("todos");
  const [search, setSearch] = useState("");
  const [openIds, setOpenIds] = useState<string[]>([]);
  const queryClient = useQueryClient();
  const [selectedCredit, setSelectedCredit] = useState<CreditRow | null>(null);
  const [receipt, setReceipt] = useState<PaymentReceipt | null>(null);
  const amountInput = useAmountInput();
  const registerPayment = useMutation({
    mutationFn: ({ credit, amount }: { credit: CreditRow; amount: number }) =>
      savePaymentWithReceipt(credit.id, amount, credit),
    onSuccess: async (result) => {
      setSelectedCredit(null);
      amountInput.setAmount("");
      toast.success("Abono registrado correctamente");
      setReceipt(result.receipt);
      if (result.receiptUnavailable) toast.warning("El abono está guardado. Reabre el historial para obtener su comprobante.");
      await refreshPaymentViews(queryClient);
    },
    onError: () => toast.error("No se pudo registrar el abono"),
  });
  function confirmPayment(event: FormEvent) {
    event.preventDefault();
    if (!permissions.registrar_abonos) {
      toast.error("Tu administrador de ruta retiró el permiso para registrar abonos.");
      return;
    }
    if (!selectedCredit || registerPayment.isPending) return;
    const result = validatePaymentAmount(amountInput.value, selectedCredit.saldo);
    if (result.error) { toast.error(result.error); return; }
    registerPayment.mutate({ credit: selectedCredit, amount: result.amount });
  }

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["historial-creditos", user.id],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("prestamos")
        .select(
          "id, cliente_id, monto, total, cuota_diaria, plazo_dias, fecha_inicio, created_at, clientes(nombre, telefono), pagos(id, monto, created_at, cobrador_id)",
        )
        .order("created_at", { ascending: false });

      if (error) throw error;

      return (rows ?? []).map((row): CreditRow => {
        const pagos: CreditPayment[] = (row.pagos ?? []).map((payment) => ({
          id: payment.id,
          monto: Number(payment.monto),
          createdAt: payment.created_at,
        }));
        const progress = computeLoanProgress(
          {
            total: Number(row.total),
            cuota_diaria: Number(row.cuota_diaria),
            plazo_dias: row.plazo_dias,
            fecha_inicio: row.fecha_inicio,
          },
          pagos.map((payment) => ({ monto: payment.monto, created_at: payment.createdAt })),
        );

        return {
          id: row.id,
          clienteId: row.cliente_id,
          clienteNombre: row.clientes?.nombre ?? "Cliente",
          clienteTelefono: row.clientes?.telefono ?? "",
          monto: Number(row.monto),
          total: Number(row.total),
          cuotaDiaria: Number(row.cuota_diaria),
          plazoDias: row.plazo_dias,
          fechaInicio: row.fecha_inicio,
          createdAt: row.created_at,
          pagado: progress.totalPagado,
          saldo: progress.saldoRestante,
          diasAtraso: progress.diasAtraso,
          status: describeLoanStatus(progress),
          pagos: [...pagos].sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          ),
        };
      });
    },
  });

  const credits = data ?? [];

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return credits.filter((credit) => {
      if (filter === "activo" && credit.status === "liquidado") return false;
      if (filter === "atrasado" && credit.status !== "atrasado") return false;
      if (filter === "liquidado" && credit.status !== "liquidado") return false;
      if (term && !credit.clienteNombre.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [credits, filter, search]);

  const totals = useMemo(
    () =>
      visible.reduce(
        (acc, credit) => ({
          pagado: acc.pagado + credit.pagado,
          saldo: acc.saldo + credit.saldo,
        }),
        { pagado: 0, saldo: 0 },
      ),
    [visible],
  );

  const toggleAbonos = (id: string) =>
    setOpenIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <h1 className="text-lg font-bold tracking-tight text-foreground">
          Historial de crédito
        </h1>
        <p className="text-xs font-medium text-muted-foreground">
          {credits.length} {credits.length === 1 ? "crédito" : "créditos"}
        </p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar cliente"
          aria-label="Buscar cliente"
          className="h-9 rounded-xl pl-9 text-sm"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <Button
            key={item.id}
            type="button"
            variant={filter === item.id ? "default" : "outline"}
            onClick={() => setFilter(item.id)}
            className="h-7 rounded-lg px-3 text-[11px] font-semibold"
          >
            {item.label}
          </Button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-1.5">
        <p className="text-[11px] font-semibold text-muted-foreground">
          Pagado{" "}
          <span className="font-bold tabular-nums text-success">
            {formatCurrency(totals.pagado)}
          </span>
        </p>
        <p className="text-[11px] font-semibold text-muted-foreground">
          Saldo{" "}
          <span className="font-bold tabular-nums text-foreground">
            {formatCurrency(totals.saldo)}
          </span>
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-2xl border border-border bg-card"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="py-6 text-center">
          <p className="text-destructive">No se pudo cargar el historial.</p>
          <Button variant="outline" className="mt-3" onClick={() => refetch()}>
            Reintentar
          </Button>
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <p className="font-semibold text-foreground">Sin créditos que mostrar</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Cambia el filtro o busca otro cliente.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map((credit) => {
            const expanded = openIds.includes(credit.id);
            return (
              <article
                key={credit.id}
                className="rounded-xl border border-border bg-card p-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-sm font-bold text-foreground">
                    {credit.clienteNombre}
                  </p>
                  <StatusBadge status={credit.status} />
                </div>

                <div className="mt-1 grid grid-cols-4 gap-1">
                  <MiniStat label="Monto" value={formatCurrency(credit.monto)} />
                  <MiniStat label="Total" value={formatCurrency(credit.total)} />
                  <MiniStat
                    label="Pagado"
                    value={formatCurrency(credit.pagado)}
                    valueClass="text-success"
                  />
                  <MiniStat label="Saldo" value={formatCurrency(credit.saldo)} />
                </div>

                <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <p className="min-w-0 flex-1 truncate text-[10px] font-medium text-muted-foreground">
                    {formatDayShort(credit.createdAt)} · Cuota{" "}
                    {formatCurrency(credit.cuotaDiaria)} · {credit.plazoDias} días ·
                    inicio {formatDayShort(credit.fechaInicio)}
                    {credit.status === "atrasado"
                      ? ` · ${credit.diasAtraso} ${credit.diasAtraso === 1 ? "día" : "días"} atraso`
                      : ""}
                  </p>
                  <div className="flex shrink-0 items-center gap-1">
                    {credit.saldo > 0 && permissions.registrar_abonos && (
                      <Button
                        type="button"
                        size="sm"
                        className="h-5.5 gap-1 rounded-lg px-2 text-[10px] font-semibold"
                        onClick={() => {
                          setSelectedCredit(credit);
                          amountInput.setAmount(String(Math.min(credit.cuotaDiaria, credit.saldo)));
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" /> Abono
                      </Button>
                    )}
                    {permissions.crear_prestamos && canRenewCredit(credit.status, credit.clienteId) && (
                      <Button
                        asChild
                        size="sm"
                        variant="outline"
                        className="h-5.5 gap-1 rounded-lg px-2 text-[10px] font-semibold"
                      >
                        <Link to="/nuevo-prestamo" search={{ cliente: credit.clienteId }}>
                          <Plus className="h-3.5 w-3.5" /> Préstamo
                        </Link>
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => toggleAbonos(credit.id)}
                      aria-expanded={expanded}
                      className="h-7 gap-1 rounded-lg px-2 text-[11px] font-semibold"
                    >
                      <span>Abonos ({credit.pagos.length})</span>
                      <ChevronDown
                        className={
                          expanded
                            ? "h-3.5 w-3.5 rotate-180 transition-transform"
                            : "h-3.5 w-3.5 transition-transform"
                        }
                      />
                    </Button>
                  </div>
                </div>

                {expanded ? (
                  credit.pagos.length === 0 ? (
                    <p className="mt-1 rounded-lg bg-muted/60 p-2 text-xs text-muted-foreground">
                      Este crédito aún no tiene abonos.
                    </p>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {credit.pagos.map((payment) => {
                        const savedReceipt = createPaymentReceipt(credit, credit.total, credit.cuotaDiaria, credit.pagos, payment.id);
                        return (
                        <li
                          key={payment.id}
                          className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-2 py-1.5"
                        >
                          <span className="text-xs text-muted-foreground">
                            {formatDateTime(payment.createdAt)}
                          </span>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="text-xs font-bold tabular-nums text-foreground">
                            {payment.monto === 0
                              ? "Visita sin cobro"
                              : `+${formatCurrency(payment.monto)}`}
                          </span>
                          {savedReceipt && <ReceiptWhatsAppButton receipt={savedReceipt} compact />}
                          </div>
                        </li>
                      ); })}
                    </ul>
                  )
                ) : null}
              </article>
            );
          })}
        </div>
      )}
      <PaymentReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />
      <Dialog open={permissions.registrar_abonos && Boolean(selectedCredit)} onOpenChange={(open) => { if (!open && !registerPayment.isPending) setSelectedCredit(null); }}>
        <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Registrar abono</DialogTitle>
            <DialogDescription>{selectedCredit?.clienteNombre} · Saldo restante: {formatCurrency(selectedCredit?.saldo ?? 0)}</DialogDescription>
          </DialogHeader>
          <form onSubmit={confirmPayment} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="historial-abono">Monto del abono</Label>
              <Input id="historial-abono" type="text" inputMode="decimal" autoComplete="off" required
                ref={amountInput.inputRef} value={amountInput.display} onChange={amountInput.onChange}
                disabled={registerPayment.isPending} className="h-14 text-2xl font-bold tabular-nums" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" disabled={registerPayment.isPending}
                onClick={() => amountInput.setAmount(String(Math.min(selectedCredit?.cuotaDiaria ?? 0, selectedCredit?.saldo ?? 0)))}>Cuota diaria</Button>
              <Button type="button" variant="outline" disabled={registerPayment.isPending}
                onClick={() => amountInput.setAmount(String(selectedCredit?.saldo ?? 0))}>Liquidar saldo</Button>
            </div>
            <Button type="submit" disabled={registerPayment.isPending} className="h-14 w-full font-bold">
              {registerPayment.isPending ? "Guardando abono..." : "Confirmar abono"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
