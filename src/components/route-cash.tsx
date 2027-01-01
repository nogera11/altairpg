import { useState, type ComponentProps } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CuadreDiario } from "@/components/cuadre-diario";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useAmountInput } from "@/hooks/use-amount-input";
import { supabase } from "@/integrations/supabase/client";
import { canAddRouteCapital, capitalMovementAmount, readRouteCash, validateCapitalAmount } from "@/lib/route-capital";

type Props = Omit<ComponentProps<typeof CuadreDiario>, "caja" | "onAddCapital"> & {
  viewerId: string; role: string | undefined; routeId: string | null; day: string; routeName: string;
};

export function RouteCash({ viewerId, role, routeId, day, routeName, ...props }: Props) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const amountInput = useAmountInput();
  const cash = useQuery({
    queryKey: ["route-cash", viewerId, routeId, day],
    enabled: Boolean(day),
    queryFn: async () => {
      const start = new Date(`${day}T00:00:00`);
      const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
      const { data, error } = await supabase.rpc("consultar_caja_ruta", { _ruta_id: routeId as string, _fecha: day, _inicio: start.toISOString(), _fin: end.toISOString() });
      if (error) throw error;
      return readRouteCash(data);
    },
  });
  const save = useMutation({
    mutationFn: async ({ amount, action }: { amount: number; action: "agregar" | "retirar" }) => {
      if (!canAddRouteCapital(role) || !routeId) throw new Error("Selecciona una ruta autorizada.");
      const { error } = await supabase.from("aportes_capital").insert({ ruta_id: routeId, monto: capitalMovementAmount(amount, action), fecha: day, creado_por: viewerId });
      if (error) throw error;
    },
    onSuccess: async (_data, { action }) => {
      setOpen(false);
      amountInput.setAmount("");
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["route-cash"] }), queryClient.invalidateQueries({ queryKey: ["historico-caja"] })]);
      toast.success(action === "agregar" ? "Capital agregado a la ruta" : "Capital retirado de la ruta");
    },
    onError: () => toast.error("No se pudo guardar el movimiento. Verifica tu permiso y conexión."),
  });
  const submit = (action: "agregar" | "retirar") => {
    if (save.isPending) return;
    const result = validateCapitalAmount(amountInput.value);
    if (result.error) { toast.error(result.error); return; }
    save.mutate({ amount: result.amount, action });
  };
  if (cash.isError) return <div role="alert" className="rounded-xl border border-border p-4">No se pudo cargar la caja. <Button variant="outline" onClick={() => cash.refetch()}>Reintentar</Button></div>;
  if (!cash.data) return <p role="status">Cargando caja...</p>;
  const allowed = canAddRouteCapital(role) && Boolean(routeId);
  return <>
    <CuadreDiario {...props} caja={cash.data} {...(allowed ? { onAddCapital: () => setOpen(true) } : {})} />
    {canAddRouteCapital(role) && !routeId && <p className="text-sm text-muted-foreground">Selecciona una ruta para editar capital.</p>}
    <Dialog open={open && allowed} onOpenChange={(value) => { if (!save.isPending) setOpen(value); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Editar capital</DialogTitle><DialogDescription>{routeName}. Agregar suma el monto a la caja; retirar lo descuenta. El saldo se conserva para los días siguientes.</DialogDescription></DialogHeader>
        <form onSubmit={(event) => event.preventDefault()} className="space-y-4">
          <Label htmlFor="capital-monto">Monto de capital</Label>
          <Input id="capital-monto" type="text" inputMode="decimal" required autoComplete="off" ref={amountInput.inputRef} value={amountInput.display} onChange={amountInput.onChange} disabled={save.isPending} />
          <div className="grid grid-cols-2 gap-3">
            <Button type="button" onClick={() => submit("agregar")} disabled={save.isPending}>Agregar</Button>
            <Button type="button" variant="outline" onClick={() => submit("retirar")} disabled={save.isPending}>Retirar</Button>
          </div>
          {save.isPending && <p role="status" className="text-sm text-muted-foreground">Guardando movimiento...</p>}
        </form>
      </DialogContent>
    </Dialog>
  </>;
}