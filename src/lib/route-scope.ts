import { getLocalDateKey, isLoanCollectionDue } from "@/lib/loans";

/** Hide the entire client after any recorded visit today, including zero payments. */
export function pendingRouteLoans<T extends {
  fecha_inicio: string;
  clientes: { id: string } | null;
  pagos: ReadonlyArray<{ created_at: string }> | null;
}>(loans: ReadonlyArray<T>, now: Date = new Date()): T[] {
  const today = getLocalDateKey(now);
  const visitedClients = new Set(
    loans.filter((loan) => loan.pagos?.some((payment) =>
      getLocalDateKey(new Date(payment.created_at)) === today,
    )).map((loan) => loan.clientes?.id),
  );
  return loans.filter((loan) => isLoanCollectionDue(loan.fecha_inicio, now) && loan.clientes && !visitedClients.has(loan.clientes.id));
}

/** UI selection only; database policies remain the authorization boundary. */
export function resolveRouteWorker(
  role: string | undefined,
  userId: string,
  selectedWorkerId: string,
  allowedWorkers: ReadonlyArray<{ userId: string }>,
): string | null {
  if (role === "cobrador") return userId;
  if (role !== "admin" && role !== "admin_ruta") return null;
  return allowedWorkers.some((worker) => worker.userId === selectedWorkerId)
    ? selectedWorkerId
    : null;
}