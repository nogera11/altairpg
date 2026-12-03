import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { IdCard, LoaderCircle, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { IDENTIFICATION_BUCKET } from "@/lib/identification";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function IdentificationViewer({ path, clientName }: { path: string | null; clientName: string }) {
  const [open, setOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const { data: url, isFetching, isError, refetch } = useQuery({
    queryKey: ["admin-client-identification", path],
    enabled: open && Boolean(path),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    queryFn: async () => {
      if (!path) throw new Error("Sin fotografía de identificación");
      const { data, error } = await supabase.storage.from(IDENTIFICATION_BUCKET).createSignedUrl(path, 300);
      if (error) throw error;
      return data.signedUrl;
    },
  });

  if (!path) return <p className="mt-2 text-xs text-muted-foreground">Sin fotografía de identificación</p>;

  return <>
    <Button type="button" variant="outline" size="sm" className="mt-2 h-auto min-h-11 max-w-full gap-2 whitespace-normal text-left" onClick={() => { setImageError(false); setOpen(true); }}>
      <IdCard className="h-4 w-4 shrink-0" />Ver identificación
    </Button>
    <Dialog open={open} onOpenChange={(value) => { setOpen(value); setImageError(false); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-2rem)] overflow-y-auto rounded-lg sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Identificación del cliente</DialogTitle>
          <DialogDescription className="break-words">{clientName}</DialogDescription>
        </DialogHeader>
        <div className="flex aspect-[4/3] max-h-[65dvh] w-full items-center justify-center rounded-lg border border-border bg-muted">
          {isFetching ? <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="h-5 w-5 animate-spin" />Cargando fotografía...</div>
            : isError || imageError ? <div role="alert" className="space-y-3 p-4 text-center">
              <p className="text-sm text-muted-foreground">No se pudo abrir la fotografía. Verifica tu conexión o tus permisos.</p>
              <Button type="button" variant="outline" onClick={() => { setImageError(false); void refetch(); }}><RefreshCw className="mr-2 h-4 w-4" />Reintentar</Button>
            </div>
            : url ? <img src={url} alt={`Identificación de ${clientName}`} className="h-full max-h-[65dvh] w-full rounded-lg object-contain" onError={() => setImageError(true)} /> : null}
        </div>
      </DialogContent>
    </Dialog>
  </>;
}