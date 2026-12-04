import { z } from "zod";

export const cancellationInput = z.object({
  tipo: z.enum(["abono", "prestamo"]),
  registroId: z.string().uuid(),
  motivo: z.string().trim().min(3, "Escribe un motivo de al menos 3 caracteres.").max(500, "El motivo no puede superar 500 caracteres."),
});

export type CancellationInput = z.infer<typeof cancellationInput>;

export function canCancelRecords(role: string | null | undefined) {
  return role === "admin" || role === "admin_ruta" || role === "cobrador";
}