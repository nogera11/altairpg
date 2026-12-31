export function calculateLoanSummary(monto: number, interes: number, plazoDias: number) {
  const safeMonto = Number.isFinite(monto) && monto > 0 ? monto : 0;
  const safeInteres = Number.isFinite(interes) && interes >= 0 ? interes : 0;
  const safePlazo = Number.isFinite(plazoDias) && plazoDias > 0 ? Math.floor(plazoDias) : 1;

  const total = Math.round(safeMonto * (1 + safeInteres / 100) * 100) / 100;
  const cuotaDiaria = Math.round((total / safePlazo) * 100) / 100;

  return { total, cuotaDiaria };
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** fecha_inicio is the issue date; collection starts on the next local calendar day. */
export function isLoanCollectionDue(fechaInicio: string, now: Date = new Date()): boolean {
  return fechaInicio < getLocalDateKey(now);
}

export interface LoanProgress {
  saldoRestante: number;
  totalPagado: number;
  pagadoHoy: number;
  diasTranscurridos: number;
  esperadoHastaHoy: number;
  estaAtrasado: boolean;
  diasAtraso: number;
}

export function computeLoanProgress(
  loan: {
    total: number;
    cuota_diaria: number;
    plazo_dias: number;
    fecha_inicio: string;
  },
  pagos: Array<{ monto: number; created_at: string }>,
  now: Date = new Date(),
): LoanProgress {
  const todayKey = getLocalDateKey(now);
  let totalPagado = 0;
  let pagadoHoy = 0;

  for (const p of pagos) {
    const monto = Number(p.monto) || 0;
    totalPagado += monto;
    if (getLocalDateKey(new Date(p.created_at)) === todayKey) {
      pagadoHoy += monto;
    }
  }

  const saldoRestante = Math.max(0, Math.round((Number(loan.total) - totalPagado) * 100) / 100);

  const startParts = loan.fecha_inicio.split("-").map(Number);
  const startDate = new Date(
    startParts[0] ?? now.getFullYear(),
    (startParts[1] ?? now.getMonth() + 1) - 1,
    startParts[2] ?? now.getDate(),
  );
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.floor(
    (Date.UTC(todayMidnight.getFullYear(), todayMidnight.getMonth(), todayMidnight.getDate()) -
      Date.UTC(startDate.getFullYear(), startDate.getMonth(), startDate.getDate())) /
      (1000 * 60 * 60 * 24),
  );
  const diasTranscurridos = Math.max(0, Math.min(loan.plazo_dias, diffDays));

  // Today's installment is pending; only installments through yesterday can be overdue.
  const esperadoHastaHoy = Math.min(
    Number(loan.total),
    Math.round(diasTranscurridos * Number(loan.cuota_diaria) * 100) / 100,
  );
  const diasVencidos = Math.max(0, Math.min(loan.plazo_dias, diffDays - 1));
  const esperadoHastaAyer = Math.min(
    Number(loan.total),
    Math.round(diasVencidos * Number(loan.cuota_diaria) * 100) / 100,
  );
  const deficit = Math.max(0, esperadoHastaAyer - totalPagado);
  const estaAtrasado = saldoRestante > 0 && deficit > 0.01;
  const diasAtraso =
    estaAtrasado ? Math.max(1, loan.cuota_diaria > 0 ? Math.ceil(deficit / loan.cuota_diaria) : 0) : 0;

  return {
    saldoRestante,
    totalPagado: Math.round(totalPagado * 100) / 100,
    pagadoHoy: Math.round(pagadoHoy * 100) / 100,
    diasTranscurridos,
    esperadoHastaHoy,
    estaAtrasado,
    diasAtraso,
  };
}

export type LoanStatus = "liquidado" | "atrasado" | "al_corriente";

/** One label per credit for the credit history list: paid off, late, or on track. */
export function describeLoanStatus(progress: LoanProgress): LoanStatus {
  if (progress.saldoRestante <= 0) return "liquidado";
  return progress.estaAtrasado ? "atrasado" : "al_corriente";
}

export interface WorkerPortfolioStats {
  montoTotalPrestado: number;
  montoCobrado: number;
  montoAtrasado: number;
  montoEnRiesgo: number;
}

export function computeWorkerPortfolioStats(
  loans: Array<{
    monto: number;
    total: number;
    cuota_diaria: number;
    plazo_dias: number;
    fecha_inicio: string;
    pagos: Array<{ monto: number; created_at: string }>;
  }>,
  now: Date = new Date(),
): WorkerPortfolioStats {
  let montoTotalPrestado = 0;
  let montoCobrado = 0;
  let montoAtrasado = 0;
  let montoEnRiesgo = 0;

  for (const loan of loans) {
    const progress = computeLoanProgress(loan, loan.pagos, now);
    montoTotalPrestado += Number(loan.monto) || 0;
    montoCobrado += progress.totalPagado;
    if (progress.diasAtraso >= 1 && progress.diasAtraso <= 3) {
      montoAtrasado += progress.saldoRestante;
    } else if (progress.diasAtraso > 5) {
      montoEnRiesgo += progress.saldoRestante;
    }
  }

  return {
    montoTotalPrestado: Math.round(montoTotalPrestado * 100) / 100,
    montoCobrado: Math.round(montoCobrado * 100) / 100,
    montoAtrasado: Math.round(montoAtrasado * 100) / 100,
    montoEnRiesgo: Math.round(montoEnRiesgo * 100) / 100,
  };
}

export interface CuadreGeneral {
  totalPrestado: number;
  totalCobrado: number;
  saldoPorCobrar: number;
  cobradoHoy: number;
  esperadoHoy: number;
  diferenciaHoy: number;
  montoAtrasado: number;
  montoEnRiesgo: number;
  prestamosActivos: number;
  clientesAlCorriente: number;
  clientesAtrasados: number;
  clientesEnRiesgo: number;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Cash reconciliation for the whole visible portfolio. */
export function computeCuadreGeneral(
  loans: Array<{
    monto: number;
    total: number;
    cuota_diaria: number;
    plazo_dias: number;
    fecha_inicio: string;
    pagos: Array<{ monto: number; created_at: string }>;
  }>,
  now: Date = new Date(),
): CuadreGeneral {
  let totalPrestado = 0;
  let totalCobrado = 0;
  let saldoPorCobrar = 0;
  let cobradoHoy = 0;
  let esperadoHoy = 0;
  let montoAtrasado = 0;
  let montoEnRiesgo = 0;
  let prestamosActivos = 0;
  let clientesAlCorriente = 0;
  let clientesAtrasados = 0;
  let clientesEnRiesgo = 0;

  for (const loan of loans) {
    const progress = computeLoanProgress(loan, loan.pagos, now);
    const cuota = Number(loan.cuota_diaria) || 0;

    totalPrestado += Number(loan.monto) || 0;
    totalCobrado += progress.totalPagado;
    saldoPorCobrar += progress.saldoRestante;
    cobradoHoy += progress.pagadoHoy;

    if (progress.saldoRestante > 0) {
      prestamosActivos += 1;
      if (isLoanCollectionDue(loan.fecha_inicio, now)) {
        esperadoHoy += Math.min(cuota, progress.saldoRestante);
      }
    }

    if (progress.diasAtraso > 5) {
      montoEnRiesgo += progress.saldoRestante;
      clientesEnRiesgo += 1;
    } else if (progress.diasAtraso >= 1 && progress.diasAtraso <= 3) {
      montoAtrasado += progress.saldoRestante;
      clientesAtrasados += 1;
    } else if (progress.diasAtraso === 0 && progress.saldoRestante > 0) {
      clientesAlCorriente += 1;
    }
  }

  return {
    totalPrestado: round2(totalPrestado),
    totalCobrado: round2(totalCobrado),
    saldoPorCobrar: round2(saldoPorCobrar),
    cobradoHoy: round2(cobradoHoy),
    esperadoHoy: round2(esperadoHoy),
    diferenciaHoy: round2(cobradoHoy - esperadoHoy),
    montoAtrasado: round2(montoAtrasado),
    montoEnRiesgo: round2(montoEnRiesgo),
    prestamosActivos,
    clientesAlCorriente,
    clientesAtrasados,
    clientesEnRiesgo,
  };
}