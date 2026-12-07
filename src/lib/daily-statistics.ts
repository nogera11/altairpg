import { getLocalDateKey, isLoanCollectionDue } from "@/lib/loans";

export interface DailyStatisticsLoan {
  id: string;
  cliente_id: string;
  total: number;
  cuota_diaria: number;
  fecha_inicio: string;
  clientes: { created_at: string } | null;
  pagos: Array<{ monto: number; created_at: string }>;
}

export function computeDailyStatistics(loans: DailyStatisticsLoan[], now = new Date()) {
  const today = getLocalDateKey(now);
  let totalACobrar = 0;
  let cobradoHoy = 0;
  let creditosVisitados = 0;
  let creditosAbonados = 0;
  let creditosPorCobrar = 0;
  let creditosDelDia = 0;
  const nuevos = new Set<string>();
  const clientesDelDia = new Set<string>();
  const visitados = new Set<string>();

  for (const loan of loans) {
    if (loan.clientes && getLocalDateKey(new Date(loan.clientes.created_at)) === today) nuevos.add(loan.cliente_id);
    let paidBefore = 0;
    let paidToday = 0;
    let visited = false;
    let positive = false;
    for (const payment of loan.pagos) {
      const date = getLocalDateKey(new Date(payment.created_at));
      if (date < today) paidBefore += payment.monto;
      else if (date === today) {
        visited = true;
        paidToday += payment.monto;
        if (payment.monto > 0) positive = true;
      }
    }
    cobradoHoy += paidToday;
    if (!isLoanCollectionDue(loan.fecha_inicio, now)) continue;
    const openingBalance = Math.max(0, loan.total - paidBefore);
    if (openingBalance <= 0) continue;
    creditosDelDia += 1;
    clientesDelDia.add(loan.cliente_id);
    totalACobrar += Math.min(loan.cuota_diaria, openingBalance);
    if (visited) {
      creditosVisitados += 1;
      visitados.add(loan.cliente_id);
    }
    if (positive) creditosAbonados += 1;
    if (!visited && openingBalance - paidToday > 0) creditosPorCobrar += 1;
  }
  const percentage = (value: number, total: number) => total > 0 ? Math.round(value / total * 1000) / 10 : 0;
  return {
    totalACobrar: Math.round(totalACobrar * 100) / 100,
    cobradoHoy: Math.round(cobradoHoy * 100) / 100,
    porcentajeRecaudo: percentage(cobradoHoy, totalACobrar),
    creditosDelDia,
    creditosVisitados,
    creditosAbonados,
    creditosPorCobrar,
    porcentajeVisitados: percentage(creditosVisitados, creditosDelDia),
    porcentajeAbonados: percentage(creditosAbonados, creditosDelDia),
    clientesNuevos: nuevos.size,
    clientesVisitados: visitados.size,
    clientesPorCobrar: [...clientesDelDia].filter((id) => !visitados.has(id)).length,
  };
}