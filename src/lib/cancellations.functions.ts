import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cancellationInput } from "@/lib/cancellations";

export const listCancellationRecords = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: roleRow, error: roleError } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId).maybeSingle();
    if (roleError || !roleRow) throw new Error("No tienes permiso para consultar anulaciones.");
    let loanQuery = context.supabase.from("prestamos").select("id, monto, created_at, clientes!inner(nombre), pagos(id, monto)").order("created_at", { ascending: false });
    let paymentQuery = context.supabase.from("pagos").select("id, monto, created_at, prestamos!inner(clientes!inner(nombre))").order("created_at", { ascending: false });
    if (roleRow.role === "cobrador") {
      const { data: allowed, error: permissionError } = await context.supabase.rpc("has_worker_permission", { _user_id: context.userId, _permission: "anular_registros" });
      if (permissionError || !allowed) throw new Error("Tu administrador de ruta retiró el permiso para consultar anulaciones.");
      loanQuery = loanQuery.eq("created_by", context.userId);
      paymentQuery = paymentQuery.eq("cobrador_id", context.userId);
    }
    const [loans, payments, history] = await Promise.all([
      loanQuery,
      paymentQuery,
      context.supabase.from("anulaciones").select("id, tipo, registro_id, cliente_nombre, monto, motivo, created_at, anulado_por").order("created_at", { ascending: false }),
    ]);
    if (loans.error || payments.error || history.error) throw new Error("No se pudieron cargar los registros.");
    return {
      prestamos: (loans.data ?? []).map((l) => ({ id: l.id, tipo: "prestamo" as const, cliente: l.clientes.nombre, monto: Number(l.monto), fecha: l.created_at, abonos: (l.pagos ?? []).length, cobrado: (l.pagos ?? []).reduce((sum, p) => sum + Number(p.monto), 0) })),
      abonos: (payments.data ?? []).map((p) => ({ id: p.id, tipo: "abono" as const, cliente: p.prestamos.clientes.nombre, monto: Number(p.monto), fecha: p.created_at, abonos: 0, cobrado: 0 })),
      historial: history.data ?? [],
    };
  });

export const cancelRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => cancellationInput.parse(input))
  .handler(async ({ context, data }) => {
    const { data: id, error } = await context.supabase.rpc("anular_registro", { _tipo: data.tipo, _registro_id: data.registroId, _motivo: data.motivo });
    if (error) throw new Error(error.message);
    return { id };
  });