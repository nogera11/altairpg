import { CircleDollarSign, Footprints, HandCoins, Users } from "lucide-react";
import { formatCurrency } from "@/lib/loans";
import { computeDailyStatistics } from "@/lib/daily-statistics";

type Statistics = ReturnType<typeof computeDailyStatistics>;

function ProgressRing({ value, tone, label }: { value: number; tone: "success" | "primary" | "warning"; label: string }) {
  const progress = Math.min(100, Math.max(0, value));
  return (
    <div className="relative h-24 w-24 shrink-0" role="img" aria-label={`${label}: ${value.toFixed(1)}%`}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r="41" fill="none" stroke="currentColor" strokeWidth="9" className="text-muted" />
        <circle cx="50" cy="50" r="41" fill="none" stroke="currentColor" strokeWidth="9" pathLength="100" strokeDasharray={`${progress} 100`} strokeLinecap={progress > 0 ? "round" : "butt"} className={tone === "success" ? "text-success" : tone === "warning" ? "text-warning" : "text-primary"} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-lg font-bold tabular-nums text-foreground">{value.toFixed(1)}%</span>
    </div>
  );
}

export function DailyStatistics({ stats, day }: { stats: Statistics; day: string }) {
  return (
    <section className="space-y-3" aria-label="Estadísticas de hoy">
      <div>
        <h2 className="text-lg font-bold text-foreground">Estadísticas de hoy</h2>
        <p className="mt-0.5 text-sm capitalize text-muted-foreground">{new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${day}T12:00:00`))}</p>
      </div>
      <article className="rounded-lg border border-border bg-card p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><CircleDollarSign className="h-4 w-4 text-success" />Información de recaudo</h3>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <ProgressRing value={stats.porcentajeRecaudo} tone="success" label="Avance de recaudo" />
          <dl className="min-w-0 flex-1 space-y-2">
            <div><dt className="text-sm text-muted-foreground">Total a cobrar</dt><dd className="break-words text-2xl font-bold tabular-nums text-foreground">{formatCurrency(stats.totalACobrar)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Cobrado hoy</dt><dd className="break-words font-bold tabular-nums text-success">{formatCurrency(stats.cobradoHoy)}</dd></div>
          </dl>
        </div>
      </article>
      <div className="grid grid-cols-2 gap-3">
        <article className="flex min-w-0 flex-col items-center rounded-lg border border-border bg-card p-3 text-center">
          <ProgressRing value={stats.porcentajeVisitados} tone="primary" label="Créditos visitados" />
          <p className="mt-2 text-2xl font-bold tabular-nums text-primary">{stats.creditosVisitados}</p>
          <h3 className="mt-1 flex items-center justify-center gap-1.5 text-sm font-medium text-foreground"><Footprints className="h-4 w-4 shrink-0" />Créditos visitados</h3>
        </article>
        <article className="flex min-w-0 flex-col items-center rounded-lg border border-border bg-card p-3 text-center">
          <ProgressRing value={stats.porcentajeAbonados} tone="success" label="Créditos abonados" />
          <p className="mt-2 text-2xl font-bold tabular-nums text-success">{stats.creditosAbonados}</p>
          <h3 className="mt-1 flex items-center justify-center gap-1.5 text-sm font-medium text-foreground"><HandCoins className="h-4 w-4 shrink-0" />Créditos abonados</h3>
        </article>
      </div>
      <article className="rounded-lg border border-border bg-card p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><Users className="h-4 w-4 text-primary" />Información de clientes</h3>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div><dd className="text-2xl font-bold tabular-nums text-primary">{stats.clientesNuevos}</dd><dt className="mt-1 text-xs text-muted-foreground">Nuevos</dt></div>
          <div><dd className="text-2xl font-bold tabular-nums text-warning">{stats.clientesPorCobrar}</dd><dt className="mt-1 text-xs text-muted-foreground">Por cobrar</dt></div>
          <div><dd className="text-2xl font-bold tabular-nums text-success">{stats.clientesVisitados}</dd><dt className="mt-1 text-xs text-muted-foreground">Visitados</dt></div>
        </dl>
      </article>
      <article className="flex items-center gap-3 rounded-lg border border-warning/40 bg-card px-4 py-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-4 border-warning/30 text-lg font-bold tabular-nums text-warning">{stats.creditosPorCobrar}</span>
        <h3 className="font-semibold text-foreground">Créditos por cobrar</h3>
      </article>
    </section>
  );
}