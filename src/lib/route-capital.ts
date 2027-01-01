import { parseAmountText } from "@/lib/amounts";

export function canAddRouteCapital(role: string | undefined) {
  return role === "admin" || role === "admin_ruta";
}

export function validateCapitalAmount(value: string) {
  const amount = parseAmountText(value);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999999.99) {
    return { amount: 0, error: "Ingresa un capital mayor que cero y menor a un billón." };
  }
  return { amount, error: null };
}

export function capitalMovementAmount(amount: number, action: "agregar" | "retirar") {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Ingresa un monto mayor que cero.");
  return action === "retirar" ? -amount : amount;
}

export interface RouteCash {
  ingresosHoy: number;
  retirosHoy: number;
  capitalHoy: number;
  abonosHoy: number;
  desembolsosHoy: number;
  cajaAnterior: number;
  cajaActual: number;
}

export function computeContinuousCash(cajaAnterior: number, capitalHoy: number, abonosHoy: number, desembolsosHoy: number) {
  return Math.round((cajaAnterior + capitalHoy + abonosHoy - desembolsosHoy) * 100) / 100;
}

export function readRouteCash(value: unknown): RouteCash {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("No se pudo cargar la caja.");
  const row = value as Record<string, unknown>;
  const amount = (key: string) => {
    const n = Number(row[key]);
    if (!Number.isFinite(n)) throw new Error("No se pudo cargar la caja.");
    return n;
  };
  const cash = { ingresosHoy: amount("ingresosHoy"), retirosHoy: amount("retirosHoy"), capitalHoy: amount("capitalHoy"), abonosHoy: amount("abonosHoy"), desembolsosHoy: amount("desembolsosHoy"), cajaAnterior: amount("cajaAnterior"), cajaActual: amount("cajaActual") };
  if (Math.abs(cash.cajaActual - computeContinuousCash(cash.cajaAnterior, cash.capitalHoy, cash.abonosHoy, cash.desembolsosHoy)) > 0.01) throw new Error("No se pudo verificar la caja.");
  return cash;
}