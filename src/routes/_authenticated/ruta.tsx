import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { CheckCircle2, MapPin, Phone, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { computeLoanProgress, formatCurrency } from "@/lib/loans";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

interface RutaLoanItem {
  id: string;
  clienteNombre: string;
  clienteTelefono: string;
  clienteDireccion: string;
  cuotaDiaria: number;
  saldoRestante: number;
  pagadoHoy: number;
  estaAtrasado: boolean;
  diasAtraso: number;
}

function RutaDelDiaPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedLoan, setSelectedLoan] = useState<RutaLoanItem | null>(null);
  const [abonoAmount, setAbonoAmount] = useState("");

  const { data: loans = [], isLoading } = useQuery({
    queryKey: ["ruta-loans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("prestamos")
        .select("id, total, cuota_diaria, plazo_dias, fecha_inicio, clientes(nombre, telefono, direccion), pagos(monto, created_at)")
        .order("created_at", { ascending: false });
      if (error) throw error;

      const items: RutaLoanItem[] = [];
      for (const row of data ?? []) {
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
        );
        if (progress.saldoRestante <= 0) continue;
        items.push({
          id: row.id,
          clienteNombre: cliente.nombre,
          clienteTelefono: cliente.telefono,
          clienteDireccion: cliente.direccion,
          cuotaDiaria: Number(row.cuota_diaria),
          saldoRestante: progress.saldoRestante,
          pagadoHoy: progress.pagadoHoy,
          estaAtrasado: progress.estaAtrasado,
          diasAtraso: progress.diasAtraso,
        });
      }
      // Pending today first, then already paid today
      return items.sort((a, b) => Number(a.pagadoHoy > 0) - Number(b.pagadoHoy > 0));
    },
  });

  const registerPayment = useMutation({
    mutationFn: async ({ prestamoId, monto }: { prestamoId: string; monto: number }) => {
      const { error } = await supabase.from("pagos").insert({
        prestamo_id: prestamoId,
        monto,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Abono registrado correctamente");
      setSelectedLoan(null);
      setAbonoAmount("");
      void queryClient.invalidateQueries({ queryKey: ["ruta-loans"] });
      void queryClient.invalidateQueries({ queryKey: ["resumen-data"] });
    },
    onError: () => {
      toast.error("No se pudo registrar el abono");
    },
  });

  function openAbonoModal(item: RutaLoanItem) {
    setSelectedLoan(item);
    const suggested = Math.min(item.cuotaDiaria, item.saldoRestante);
    setAbonoAmount(String(suggested));
  }

  function handleConfirmAbono(e: FormEvent) {
    e.preventDefault();
    if (!selectedLoan) return;
    const monto = Number(abonoAmount);
    if (!Number.isFinite(monto) || monto <= 0) {
      toast.error("Ingresa un monto mayor a cero");
      return;
    }
    if (monto > selectedLoan.saldoRestante + 0.01) {
      toast.error("El abono no puede superar el saldo restante");
      return;
    }
    registerPayment.mutate({ prestamoId: selectedLoan.id, monto });
  }

  const term = search.trim().toLowerCase();
  const filtered = loans.filter((l) => l.clienteNombre.toLowerCase().includes(term));
  const pendingTodayCount = loans.filter((l) => l.pagadoHoy === 0).length;

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Ruta del día</h1>
          <p className="text-sm font-medium text-muted-foreground">
            {pendingTodayCount} {pendingTodayCount === 1 ? "cobro pendiente" : "cobros pendientes"} hoy
          </p>
        </div>
        <Button asChild size="sm" className="h-10 rounded-xl font-semibold">
          <Link to="/nuevo-prestamo">
            <Plus className="mr-1 h-4 w-4" />
            Préstamo
          </Link>
        </Button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar cliente por nombre..."
          className="h-13 rounded-2xl bg-card pl-11 text-base shadow-xs"
        />
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-2xl border border-border bg-card" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="space-y-4 rounded-2xl border border-border bg-card p-8 text-center">
          <p className="text-base font-semibold text-foreground">
            {loans.length === 0 ? "Aún no tienes préstamos activos" : "No se encontraron clientes con ese nombre"}
          </p>
          <p className="text-sm text-muted-foreground">
            {loans.length === 0
              ? "Crea tu primer préstamo para comenzar la ruta diaria."
              : "Intenta con otro nombre en el buscador."}
          </p>
          {loans.length === 0 && (
            <Button asChild className="h-13 w-full rounded-xl text-base font-bold">
              <Link to="/nuevo-prestamo">Crear primer préstamo</Link>
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <article key={item.id} className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-bold text-foreground">{item.clienteNombre}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {item.clienteTelefono && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" />
                        {item.clienteTelefono}
                      </span>
                    )}
                    {item.clienteDireccion && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        {item.clienteDireccion}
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
                  <span className="shrink-0 rounded-full bg-secondary px-2.5 py-1 text-xs font-bold text-secondary-foreground">
                    Pendiente
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl bg-muted/70 p-3">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">Saldo restante</p>
                  <p className="mt-0.5 text-xl font-bold tabular-nums text-foreground">
                    {formatCurrency(item.saldoRestante)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">Cuota diaria</p>
                  <p className="mt-0.5 text-xl font-bold tabular-nums text-primary">
                    {formatCurrency(item.cuotaDiaria)}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                onClick={() => openAbonoModal(item)}
                className="h-14 w-full rounded-xl bg-success text-base font-bold text-success-foreground hover:bg-success/90"
              >
                Registrar Abono
              </Button>
            </article>
          ))}
        </div>
      )}

      <Dialog open={Boolean(selectedLoan)} onOpenChange={(open) => !open && setSelectedLoan(null)}>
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
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                value={abonoAmount}
                onChange={(e) => setAbonoAmount(e.target.value)}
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
                    setAbonoAmount(String(Math.min(selectedLoan.cuotaDiaria, selectedLoan.saldoRestante)))
                  }
                >
                  Cuota ({formatCurrency(Math.min(selectedLoan.cuotaDiaria, selectedLoan.saldoRestante))})
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 rounded-xl font-semibold"
                  onClick={() => setAbonoAmount(String(selectedLoan.saldoRestante))}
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
    </div>
  );
}