import { Printer } from "lucide-react";
import { formatCurrency } from "@/lib/loans";
import type { computeDailyStatistics } from "@/lib/daily-statistics";
import type { RouteCash } from "@/lib/route-capital";
import { Button } from "@/components/ui/button";

type Props = {
  usuario: string;
  now: Date | null;
  stats: ReturnType<typeof computeDailyStatistics> | undefined;
  ventasHoy: number;
  atrasos: number;
  caja: RouteCash;
  onAddCapital?: () => void;
};

const pad = (n: number) => String(n).padStart(2, "0");

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-3 py-1 ${strong ? "font-bold text-primary" : "text-muted-foreground"}`}>
      <span className="min-w-0">{label}</span>
      <span className={`shrink-0 tabular-nums ${strong ? "" : "text-foreground"}`}>{value}</span>
    </div>
  );
}

export function CuadreDiario({ usuario, now, stats, ventasHoy, atrasos, caja, onAddCapital }: Props) {
  const fecha = now ? `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}` : "—";
  const hora = now ? `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}` : "—";
  const abonos = caja.abonosHoy;
  const movimientos = caja.capitalHoy + abonos - caja.desembolsosHoy;
  return (
    <div className="space-y-4">
      <div className="flex justify-end print:hidden">
        <button type="button" onClick={() => window.print()} aria-label="Imprimir cuadre"
          className="rounded-2xl border border-border bg-card p-3 text-primary shadow-sm">
          <Printer className="size-6" />
        </button>
      </div>
      <section className="space-y-1 px-2 text-base">
        <Row label="Usuario" value={usuario} />
        <Row label="Fecha" value={fecha} />
        <Row label="Hora" value={hora} />
      </section>
      <section className="rounded-3xl border border-border bg-card p-5 shadow-md">
        <Row label="Total a cobrar" value={formatCurrency(stats?.totalACobrar ?? 0)} />
        <Row label="Abonos" value={formatCurrency(abonos)} />
        <Row label="Desembolsos" value={formatCurrency(caja.desembolsosHoy)} />
        <Row label="Ingreso" value={formatCurrency(caja.ingresosHoy)} />
        <Row label="Retiro" value={formatCurrency(caja.retirosHoy)} />
        <h2 className="py-3 text-center text-lg font-bold text-primary">Totales principales</h2>
        <Row label="Atrasos" value={formatCurrency(atrasos)} />
        <div className="mt-3 border-t border-border pt-2">
          <Row label="Total movimientos" value={formatCurrency(movimientos)} strong />
          <Row label="Caja anterior" value={formatCurrency(caja.cajaAnterior)} />
          <Row label="Total caja actual" value={formatCurrency(caja.cajaActual)} strong />
          {onAddCapital && <Button type="button" variant="outline" className="mt-2 w-full print:hidden" onClick={onAddCapital}>Editar capital</Button>}
        </div>
      </section>
      <section className="rounded-3xl border border-border bg-card p-5 shadow-md">
        <Row label="Cant. créditos a cobrar" value={String(stats?.creditosDelDia ?? 0)} />
        <Row label="Cant. clientes a cobrar" value={String((stats?.clientesPorCobrar ?? 0) + (stats?.clientesVisitados ?? 0))} />
        <Row label="Cant. créditos que abonaron" value={String(stats?.creditosAbonados ?? 0)} />
        <Row label="Cant. créditos visitados" value={String(stats?.creditosVisitados ?? 0)} />
        <Row label="Cant. clientes nuevos" value={String(stats?.clientesNuevos ?? 0)} />
      </section>
    </div>
  );
}
