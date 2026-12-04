import { parseAmountText } from "@/lib/amounts";

export function validatePaymentAmount(text: string, balance: number) {
  const amount = parseAmountText(text);
  if (!Number.isFinite(amount) || amount < 0) return { error: "Ingresa un monto de cero o mayor", amount };
  if (balance <= 0) return { error: "Este crédito ya está liquidado", amount };
  if (amount > balance + 0.01) return { error: "El abono no puede superar el saldo restante", amount };
  return { error: null, amount };
}