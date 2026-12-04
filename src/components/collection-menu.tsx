import { useEffect, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { collectionMenuBatch, collectionMenuClients, isCollectionMenuDismissSwipe, isCollectionMenuSwipe } from "@/lib/collection-menu";

interface CollectionClient {
  clienteId: string;
  clienteNombre: string;
  clienteDireccion: string;
}

export function CollectionMenu<T extends CollectionClient>({ items, loading, error, needsRoute, onSelect }: {
  items: T[];
  loading: boolean;
  error: boolean;
  needsRoute: boolean;
  onSelect: (item: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [batches, setBatches] = useState(1);
  useEffect(() => {
    let start: { x: number; y: number; at: number; id: number } | null = null;
    const cancel = () => { start = null; };
    const onStart = (event: TouchEvent) => {
      start = null;
      if (event.touches.length !== 1 || document.querySelector('[role="dialog"][data-state="open"]')) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const touch = event.touches.item(0);
      if (!touch || touch.clientX < document.documentElement.clientWidth - 48) return;
      start = { x: touch.clientX, y: touch.clientY, at: performance.now(), id: touch.identifier };
    };
    const onEnd = (event: TouchEvent) => {
      const origin = start;
      start = null;
      const touch = event.changedTouches.item(0);
      if (!origin || !touch || touch.identifier !== origin.id || event.touches.length > 0) return;
      if (isCollectionMenuSwipe({ startX: origin.x, startY: origin.y, endX: touch.clientX, endY: touch.clientY,
        width: document.documentElement.clientWidth, duration: performance.now() - origin.at })) {
        setBatches(1);
        setSearch("");
        setOpen(true);
      }
    };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchend", onEnd, { passive: true });
    document.addEventListener("touchcancel", cancel, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", cancel);
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    let start: { x: number; y: number; at: number; id: number } | null = null;
    const cancel = () => { start = null; };
    const onStart = (event: TouchEvent) => {
      start = null;
      if (event.touches.length !== 1) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const touch = event.touches.item(0);
      if (!touch) return;
      start = { x: touch.clientX, y: touch.clientY, at: performance.now(), id: touch.identifier };
    };
    const onEnd = (event: TouchEvent) => {
      const origin = start;
      start = null;
      const touch = event.changedTouches.item(0);
      if (!origin || !touch || touch.identifier !== origin.id || event.touches.length > 0) return;
      if (isCollectionMenuDismissSwipe({ startX: origin.x, startY: origin.y, endX: touch.clientX, endY: touch.clientY,
        duration: performance.now() - origin.at })) {
        setOpen(false);
      }
    };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchend", onEnd, { passive: true });
    document.addEventListener("touchcancel", cancel, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", cancel);
    };
  }, [open]);
  const clients = collectionMenuClients(items);
  const filtered = clients.filter((client) => client.clienteNombre.toLocaleLowerCase("es").includes(search.trim().toLocaleLowerCase("es")));
  const visible = collectionMenuBatch(filtered, batches);

  return (
    <Sheet open={open} onOpenChange={(value) => { setOpen(value); if (value) { setBatches(1); setSearch(""); } }}>
      <SheetContent side="right" overlayClassName="z-[60]" className="z-[60] flex w-[min(100vw,24rem)] flex-col gap-0 p-0 sm:max-w-sm">
        <SheetHeader className="shrink-0 border-b border-border px-4 py-5 text-left">
          <SheetTitle className="pr-8">Clientes a cobrar</SheetTitle>
          <SheetDescription>{clients.length} {clients.length === 1 ? "cliente pendiente" : "clientes pendientes"} hoy</SheetDescription>
        </SheetHeader>
        <div className="shrink-0 p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Buscar en clientes a cobrar" placeholder="Buscar cliente..." value={search} onChange={(event) => { setSearch(event.target.value); setBatches(1); }} className="pl-9" />
          </div>
        </div>
        <div role="region" aria-label="Lista de clientes a cobrar" className="max-h-[60dvh] min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4" onScroll={(event) => {
          const element = event.currentTarget;
          if (element.scrollHeight - element.scrollTop - element.clientHeight < 48 && visible.length < filtered.length) {
            setBatches((current) => current + 1);
          }
        }}>
          {error ? <p role="alert" className="p-4 text-sm text-muted-foreground">No se pudo cargar la ruta.</p>
            : loading ? <p role="status" className="p-4 text-sm text-muted-foreground">Cargando clientes...</p>
            : needsRoute ? <p className="p-4 text-sm text-muted-foreground">Selecciona una ruta para ver sus clientes.</p>
            : filtered.length === 0 ? <p className="p-4 text-sm text-muted-foreground">{clients.length === 0 ? "No hay cobros pendientes hoy." : "No se encontraron clientes."}</p>
            : <ul className="divide-y divide-border">
              {visible.map((client, index) => <li key={client.clienteId}>
                <Button type="button" variant="ghost" className="h-auto min-h-16 w-full justify-start gap-3 rounded-lg px-3 py-3 text-left" onClick={() => { setOpen(false); onSelect(client); }}>
                  <span className="w-6 shrink-0 text-xs tabular-nums text-muted-foreground">{index + 1}</span>
                  <span className="min-w-0 flex-1 whitespace-normal break-words">
                    <span className="block font-semibold text-foreground">{client.clienteNombre}</span>
                    {client.clienteDireccion && <span className="mt-1 line-clamp-1 block text-xs font-normal text-muted-foreground">{client.clienteDireccion}</span>}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Button>
              </li>)}
            </ul>}
        </div>
      </SheetContent>
    </Sheet>
  );
}