import { getLocalDateKey } from "@/lib/loans";

interface DailyPaymentSquaresProps {
  fechaInicio: string;
  plazoDias: number;
  pagos: readonly { monto: number; created_at: string }[];
  today: string;
}

export function DailyPaymentSquares({ fechaInicio, plazoDias, pagos, today }: DailyPaymentSquaresProps) {
  const [year, month, day] = fechaInicio.split("-").map(Number);
  if (!year || !month || !day || !Number.isFinite(plazoDias) || plazoDias <= 0) return null;

  const paymentsByDay = new Map<string, "paid" | "zero">();
  for (const payment of pagos) {
    const date = new Date(payment.created_at);
    if (!Number.isFinite(date.getTime())) continue;
    const key = getLocalDateKey(date);
    if (payment.monto > 0) paymentsByDay.set(key, "paid");
    else if (payment.monto === 0 && !paymentsByDay.has(key)) paymentsByDay.set(key, "zero");
  }

  return (
    <div
      role="list"
      aria-label="Historial diario de pago: verde pagado, rojo sin pago, gris pendiente"
      data-no-card-drag
      className="flex h-3 min-w-0 max-w-full touch-pan-x items-center gap-0.5 overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
    >
      {Array.from({ length: Math.floor(plazoDias) }, (_, index) => {
        const date = new Date(year, month - 1, day + index + 1);
        const key = getLocalDateKey(date);
        const payment = paymentsByDay.get(key);
        const paid = payment === "paid";
        const unpaid = !paid && (payment === "zero" || key < today);
        const status = paid ? "Pagado" : unpaid ? "Sin pago" : key === today ? "Pendiente hoy" : "Pendiente";
        const label = `Día ${index + 1}, ${date.toLocaleDateString("es-MX")}: ${status}`;
        return (
          <span
            key={key}
            role="listitem"
            aria-label={label}
            title={label}
            className={`h-2 min-w-1.5 max-w-3 flex-1 rounded-[2px] ${paid ? "bg-success" : unpaid ? "bg-destructive" : "border border-border bg-muted"}`}
          />
        );
      })}
    </div>
  );
}