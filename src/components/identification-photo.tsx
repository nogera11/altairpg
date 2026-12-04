import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, ScanText, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { validateIdentification } from "@/lib/identification";

export function IdentificationPhoto({ file, onChange, disabled, onScan, scanning }: {
  file: File | null;
  onChange: (file: File | null) => void;
  disabled: boolean;
  onScan?: (file: File) => void;
  scanning?: boolean;
}) {
  const gallery = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function selectFile(input: HTMLInputElement) {
    const selected = input.files?.[0];
    input.value = "";
    if (!selected) return;
    const error = validateIdentification(selected);
    if (error) { toast.error(error); return; }
    onChange(selected);
    onScan?.(selected);
  }

  return <div className="space-y-3 border-t border-border pt-4">
    <h2 className="text-sm font-semibold text-foreground">Fotografía de identificación <span className="font-normal text-muted-foreground">(opcional)</span></h2>
    <input ref={gallery} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Elegir fotografía de identificación" className="hidden" disabled={disabled || scanning} onChange={(e) => selectFile(e.currentTarget)} />
    {preview && <img src={preview} alt="Fotografía de la identificación del cliente" className="aspect-[4/3] w-full rounded-lg border border-border bg-muted object-contain" />}
    <div className="flex flex-wrap gap-2">
      <Button asChild className="relative h-12 gap-2 overflow-hidden focus-within:ring-2 focus-within:ring-ring" disabled={disabled || scanning}>
        <label>
          <Camera className="h-5 w-5" aria-hidden="true" />{file ? "Volver a tomar" : "Tomar fotografía"}
          <input type="file" accept="image/*" capture="environment" aria-label="Tomar fotografía de identificación" className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed" disabled={disabled || scanning} onChange={(e) => selectFile(e.currentTarget)} />
        </label>
      </Button>
      <Button type="button" variant="outline" disabled={disabled || scanning} className="h-12 gap-2" onClick={() => gallery.current?.click()}><ImagePlus className="h-5 w-5" />Elegir foto</Button>
      {file && onScan && (
        <Button type="button" variant="secondary" disabled={disabled || scanning} className="h-12 gap-2 font-semibold" onClick={() => onScan(file)}>
          {scanning ? <Loader2 className="h-5 w-5 animate-spin" /> : <ScanText className="h-5 w-5" />}
          {scanning ? "Escaneando..." : "Escanear Credencial"}
        </Button>
      )}
      {file && <Button type="button" variant="ghost" size="icon" disabled={disabled || scanning} className="h-12 w-12 text-destructive" aria-label="Quitar fotografía" title="Quitar fotografía" onClick={() => onChange(null)}><Trash2 className="h-5 w-5" /></Button>}
    </div>
  </div>;
}