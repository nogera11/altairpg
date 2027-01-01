import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { listTeamMembers } from "@/lib/admin.functions";
import { getLocalDateKey } from "@/lib/loans";

export type HistoricalSearch = { desde?: string; hasta?: string; ruta?: string };
export type HistoricalDay = { fecha: string; abonos: number; desembolsos: number; ingresos: number; retiros: number; caja_anterior: number; capital: number };

export function historicalContextOptions(viewerId: string) {
  return queryOptions({
    queryKey: ["historico-context", viewerId],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", viewerId).maybeSingle();
      if (error) throw new Error("No se pudo verificar tu acceso al histórico.");
      const role = data?.role ?? "cobrador";
      return { role, team: role === "admin" || role === "admin_ruta" ? await listTeamMembers() : [] };
    },
    staleTime: 0,
  });
}

export function historicalRange(search: HistoricalSearch) {
  const now = new Date();
  const desde = search.desde ?? getLocalDateKey(new Date(now.getFullYear(), now.getMonth(), 1));
  const hasta = search.hasta ?? getLocalDateKey(now);
  const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(new Date(`${value}T12:00:00`).getTime()) && getLocalDateKey(new Date(`${value}T12:00:00`)) === value;
  const days = Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86400000);
  const error = !validDate(desde) || !validDate(hasta) || days < 0 ? "Selecciona fechas válidas; la fecha final debe ser igual o posterior a la inicial." : days > 365 ? "Selecciona un rango de hasta 366 días." : null;
  return { desde, hasta, error, zona: Intl.DateTimeFormat().resolvedOptions().timeZone };
}

export function historicalCashOptions(viewerId: string, search: HistoricalSearch) {
  const range = historicalRange(search);
  return queryOptions({
    queryKey: ["historico-caja", viewerId, search.ruta ?? null, range.desde, range.hasta, range.zona],
    queryFn: async (): Promise<HistoricalDay[]> => {
      if (range.error) throw new Error(range.error);
      const rows: HistoricalDay[] = [];
      for (;;) {
        const { data, error } = await supabase.rpc("consultar_historico_caja", {
          _ruta_id: search.ruta ?? null as unknown as string, _desde: range.desde, _hasta: range.hasta, _zona: range.zona,
        }).range(rows.length, rows.length + 499);
        if (error) throw new Error("No se pudo consultar el histórico. Verifica tu conexión y la ruta seleccionada.");
        if (!data?.length) break;
        for (const item of data) {
          const row = { ...item, abonos: Number(item.abonos), desembolsos: Number(item.desembolsos), ingresos: Number(item.ingresos), retiros: Number(item.retiros), caja_anterior: Number(item.caja_anterior), capital: Number(item.capital) };
          if (!Object.values(row).every((value) => typeof value === "string" || Number.isFinite(value))) throw new Error("El histórico contiene montos inválidos.");
          rows.push(row);
        }
      }
      const expected = Math.round((Date.parse(`${range.hasta}T00:00:00Z`) - Date.parse(`${range.desde}T00:00:00Z`)) / 86400000) + 1;
      if (rows.length !== expected) throw new Error("La consulta está incompleta. Vuelve a generar el histórico antes de descargarlo.");
      return rows;
    },
    staleTime: 0,
  });
}

export function historicalTotals(rows: HistoricalDay[]) {
  const cents = (key: "abonos" | "desembolsos" | "ingresos" | "retiros") => rows.reduce((sum, row) => sum + Math.round(row[key] * 100), 0) / 100;
  return { abonos: cents("abonos"), desembolsos: cents("desembolsos"), ingresos: cents("ingresos"), retiros: cents("retiros"), cajaAnterior: rows[0]?.caja_anterior ?? 0, capital: rows.at(-1)?.capital ?? 0 };
}

export async function exportHistoricalCash(rows: HistoricalDay[], desde: string, hasta: string, routeName: string, zona: string) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const totals = historicalTotals(rows);
  const text = (value: string, fontWeight?: "bold") => ({ type: String, value, ...(fontWeight ? { fontWeight } : {}) });
  const money = (value: number) => ({ type: Number, value, format: '#,##0.00' });
  await writeXlsxFile([
    [text("ALTAiR — Histórico", "bold")],
    [text("Ruta"), text(routeName)],
    [text("Periodo"), text(`${desde} al ${hasta}`)],
    [text("Zona horaria"), text(zona)],
    [text("Capital inicial"), money(totals.cajaAnterior)],
    [text("Capital = caja acumulada al cierre. Los saldos no se suman.")],
    [text("Datos activos actuales; no incluye registros anulados o eliminados.")],
    [],
    ["Fecha", "Abonos", "Desembolsos", "Ingreso", "Retiro", "Capital"].map((value) => text(value, "bold")),
    ...rows.map((row) => [{ type: Date, value: new Date(`${row.fecha}T12:00:00`), format: "dd/mm/yyyy" }, money(row.abonos), money(row.desembolsos), money(row.ingresos), money(row.retiros), money(row.capital)]),
    [text("Totales / cierre", "bold"), money(totals.abonos), money(totals.desembolsos), money(totals.ingresos), money(totals.retiros), money(totals.capital)],
  ], { sheet: "Histórico", columns: [{ width: 24 }, ...Array.from({ length: 5 }, () => ({ width: 20 }))] }, { fileName: `ALTAiR-historico-${desde}-${hasta}.xlsx` });
}
