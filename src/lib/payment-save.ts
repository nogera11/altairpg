import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { createPaymentReceipt } from "@/lib/payment-receipt";

export async function savePaymentWithReceipt(prestamoId: string, monto: number,
  client: { clienteNombre: string; clienteTelefono: string }) {
  const { data: payment, error } = await supabase.from("pagos")
    .insert({ prestamo_id: prestamoId, monto }).select("id, monto, created_at").single();
  if (error) throw error;
  if (monto === 0) return { receipt: null, receiptUnavailable: false };
  // The payment is saved. A later receipt failure must not cause a duplicate insert.
  try {
    const { data: loan, error: readError } = await supabase.from("prestamos")
      .select("total, cuota_diaria, fecha_inicio, pagos(id, monto, created_at)").eq("id", prestamoId).single();
    if (readError || !loan) return { receipt: null, receiptUnavailable: true };
    const payments = (loan.pagos ?? []).filter((item) => item.id !== payment.id)
      .map((item) => ({ id: item.id, monto: Number(item.monto), createdAt: item.created_at }));
    payments.push({ id: payment.id, monto: Number(payment.monto), createdAt: payment.created_at });
    const receipt = createPaymentReceipt({ ...client, fechaInicio: loan.fecha_inicio }, Number(loan.total), Number(loan.cuota_diaria), payments, payment.id);
    return { receipt, receiptUnavailable: !receipt };
  } catch { return { receipt: null, receiptUnavailable: true }; }
}

export function refreshPaymentViews(queryClient: QueryClient) {
  return Promise.all(["historial-creditos", "ruta-loans", "resumen-data", "route-cash", "historico-caja", "existing-client-details",
    "admin-worker-portfolio", "anulaciones"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
}
