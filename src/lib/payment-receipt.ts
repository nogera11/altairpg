import { formatCurrency } from "@/lib/loans";

export interface ReceiptPayment { id: string; monto: number; createdAt: string }
export interface PaymentReceipt {
  clienteNombre: string; clienteTelefono: string; fechaInicio?: string; monto: number; createdAt: string; saldo: number; cuotasRestantes: number;
}

export function whatsappNumber(phone: string | null | undefined): string | null {
  const text = (phone ?? "").trim();
  if (/[a-z]/i.test(text)) return null;
  let digits = text.replace(/\D/g, "");
  const international = text.startsWith("+") || text.startsWith("00");
  if (text.startsWith("00")) digits = digits.slice(2);
  if (!international && digits.length === 10) digits = `52${digits}`;
  if (!/^[1-9]\d{9,14}$/.test(digits)) return null;
  return digits;
}

/** Replay saved payments; resending an old receipt uses its historical balance. */
export function createPaymentReceipt(client: { clienteNombre: string; clienteTelefono: string; fechaInicio?: string },
  total: number, cuota: number, payments: ReceiptPayment[], paymentId: string): PaymentReceipt | null {
  const ordered = [...payments].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() || a.id.localeCompare(b.id));
  const index = ordered.findIndex((payment) => payment.id === paymentId);
  const payment = ordered[index];
  if (!payment || payment.monto <= 0 || !Number.isFinite(payment.monto) || !Number.isFinite(new Date(payment.createdAt).getTime())) return null;
  const paid = ordered.slice(0, index + 1).reduce((sum, item) => sum + item.monto, 0);
  const saldo = Math.max(0, Math.round((total - paid) * 100) / 100);
  // Partial installments and the final rounding remainder count as a remaining installment.
  const cuotaCents = Math.round(cuota * 100);
  return { ...client, monto: payment.monto, createdAt: payment.createdAt, saldo,
    cuotasRestantes: cuotaCents > 0 ? Math.ceil(Math.round(saldo * 100) / cuotaCents) : 0 };
}

export function receiptText(receipt: PaymentReceipt): string {
  const date = new Intl.DateTimeFormat("es-MX", {
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).format(new Date(receipt.createdAt));
  const inicio = receipt.fechaInicio ? new Date(`${receipt.fechaInicio}T00:00:00`) : null;
  const fechaInicio = inicio && Number.isFinite(inicio.getTime())
    ? new Intl.DateTimeFormat("es-MX", { year: "numeric", month: "2-digit", day: "2-digit" }).format(inicio)
    : "No disponible";
  return ["ALTAiR", "Comprobante de abono", `Cliente: ${receipt.clienteNombre}`,
    `Fecha de inicio del crédito: ${fechaInicio}`, `Fecha y hora del abono: ${date}`,
    `Monto abonado: ${formatCurrency(receipt.monto)}`, `Saldo restante: ${formatCurrency(receipt.saldo)}`].join("\n");
}

export function receiptWhatsappHref(receipt: PaymentReceipt): string | null {
  const number = whatsappNumber(receipt.clienteTelefono);
  if (!number || receipt.monto <= 0) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(receiptText(receipt))}`;
}
