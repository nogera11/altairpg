import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AlertTriangle, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  computeCuadreGeneral,
  computeLoanProgress,
  formatCurrency,
  getLocalDateKey,
} from "@/lib/loans";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/resumen")({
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
  const [view, setView] = useState<"resumen" | "cuadre">("resumen");
  const [tab, setTab] = useState<"pagos" | "atrasados">("pagos");

  const { data, isLoading } = useQuery({
    queryKey: ["resumen-data"],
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
            "id, monto, total, cuota_diaria, plazo_dias, fecha_inicio, clientes(nombre, telefono), pagos(monto, created_at)",
          ),
      ]);

      if (pagosRes.error) throw pagosRes.error;
      if (prestamosRes.error) throw prestamosRes.error;

      const todayKey = getLocalDateKey();
      let totalHoy = 0;
      let conteoHoy = 0;

      const pagos = (pagosRes.data ?? []).map((p) => {
        const monto = Number(p.monto);
        if (getLocalDateKey(new Date(p.created_at)) === todayKey) {
          totalHoy += monto;
          conteoHoy += 1;
        }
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

      return { totalHoy, conteoHoy, pagos, atrasados, cuadre };
    },
  });

  const totalHoy = data?.totalHoy ?? 0;
  const conteoHoy = data?.conteoHoy ?? 0;
  const pagos = data?.pagos ?? [];
  const atrasados = data?.atrasados ?? [];
  const cuadre = data?.cuadre;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-foreground">Resumen</h1>

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant={view === "resumen" ? "default" : "outline"}
          onClick={() => setView("resumen")}
          className="h-12 rounded-xl font-bold"
        >
          Resumen
        </Button>
        <Button
          type="button"
          variant={view === "cuadre" ? "default" : "outline"}
          onClick={() => setView("cuadre")}
          className="h-12 rounded-xl font-bold"
        >
          Cuadre General
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-20 animate-pulse rounded-2xl border border-border bg-card" />
          ))}
        </div>
      ) : view === "cuadre" ? (
        <div className="space-y-3">
          <section className="rounded-2xl bg-primary p-5 text-primary-foreground shadow-xs">
            <p className="text-sm font-semibold opacity-90">Total prestado</p>
            <p className="mt-1 text-4xl font-bold tabular-nums">
              {formatCurrency(cuadre?.totalPrestado ?? 0)}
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
        </div>
      ) : (
        <>
          <section className="rounded-2xl bg-success p-5 text-success-foreground shadow-xs">
            <p className="text-sm font-semibold opacity-90">Total cobrado hoy</p>
            <p className="mt-1 text-4xl font-bold tabular-nums">{formatCurrency(totalHoy)}</p>
            <p className="mt-1 text-xs font-medium opacity-90">
              {conteoHoy} {conteoHoy === 1 ? "abono registrado" : "abonos registrados"} hoy
            </p>
          </section>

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
