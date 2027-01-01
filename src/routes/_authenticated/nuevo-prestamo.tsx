import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { LocateFixed, MapPin } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { reverseGeocodeCoords } from "@/lib/geocoding.functions";
import { calculateLoanSummary, formatCurrency, getLocalDateKey } from "@/lib/loans";
import { parseAmountText } from "@/lib/amounts";
import { useAmountInput } from "@/hooks/use-amount-input";
import { canEditLoanInterest, DEFAULT_LOAN_INTEREST, resolveLoanInterest } from "@/lib/loan-interest";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { IdentificationPhoto } from "@/components/identification-photo";
import { ExistingClientDetails } from "@/components/existing-client-details";
import { fileToDataUrl, IDENTIFICATION_BUCKET } from "@/lib/identification";
import { validarFechaNacimiento } from "@/lib/client-fields";
import { escanearCredencial } from "@/lib/identification-ai.functions";
import { renewalClientSearch } from "@/lib/loan-renewal";

export const Route = createFileRoute("/_authenticated/nuevo-prestamo")({
  validateSearch: renewalClientSearch,
  head: () => ({
    meta: [
      { title: "Nuevo Préstamo — ALTAiR" },
      { name: "description", content: "Registra un nuevo préstamo diario seleccionando o creando un cliente." },
      { property: "og:title", content: "Nuevo Préstamo — ALTAiR" },
      { property: "og:description", content: "Registra un nuevo préstamo diario seleccionando o creando un cliente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NuevoPrestamoPage,
});

function NuevoPrestamoPage() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const runReverseGeocode = useServerFn(reverseGeocodeCoords);
  const runScanCredential = useServerFn(escanearCredencial);
  const { cliente } = Route.useSearch();
  const [clientSearch, setClientSearch] = useState("");

  const [clientMode, setClientMode] = useState<"new" | "existing">(cliente ? "existing" : "new");
  const [selectedClientId, setSelectedClientId] = useState(cliente ?? "");
  useEffect(() => {
    if (cliente) { setClientMode("existing"); setSelectedClientId(cliente); }
  }, [cliente]);
  const [tipoNegocio, setTipoNegocio] = useState("");
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [fechaNacimiento, setFechaNacimiento] = useState("");
  const [direccion, setDireccion] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [gpsMessage, setGpsMessage] = useState("");
  const [identificationFile, setIdentificationFile] = useState<File | null>(null);
  const savedClientId = useRef<string | null>(null);

  const montoInput = useAmountInput("1000");
  const [interes, setInteres] = useState(String(DEFAULT_LOAN_INTEREST));
  const [plazoDias, setPlazoDias] = useState("20");

  const { data: role, isLoading: loadingRole, isError: roleError } = useQuery({
    queryKey: ["user-role", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      return data?.role ?? "cobrador";
    },
  });
  const canChangeInterest = canEditLoanInterest(role);

  const captureGps = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGpsStatus("error");
      setGpsMessage("Este dispositivo no soporta geolocalización GPS.");
      return;
    }
    setGpsStatus("loading");
    setGpsMessage("Obteniendo ubicación GPS actual...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Math.round(pos.coords.latitude * 1_000_000) / 1_000_000;
        const lng = Math.round(pos.coords.longitude * 1_000_000) / 1_000_000;
        setCoords({ lat, lng });
        setGpsMessage(`${lat.toFixed(6)}, ${lng.toFixed(6)} · Buscando dirección...`);
        try {
          const result = await runReverseGeocode({ data: { lat, lng } });
          if (result.address) {
            setDireccion(result.address);
          }
          setGpsStatus("ok");
          setGpsMessage(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
        } catch (err) {
          setGpsStatus("ok");
          setGpsMessage(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
          toast.error(
            err instanceof Error ? err.message : "Se guardaron las coordenadas, pero no se pudo obtener la dirección.",
          );
        }
      },
      (err) => {
        setGpsStatus("error");
        if (err.code === err.PERMISSION_DENIED) {
          setGpsMessage("Permiso de ubicación denegado. Actívalo y toca Reintentar.");
        } else {
          setGpsMessage("No se pudo obtener la ubicación GPS. Toca Reintentar.");
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }, [runReverseGeocode]);

  useEffect(() => {
    if (clientMode === "new" && gpsStatus === "idle") {
      captureGps();
    }
  }, [clientMode, gpsStatus, captureGps]);

  const { data: clients = [] } = useQuery({
    queryKey: ["clientes-list", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clientes")
        .select("id, nombre, telefono")
        .order("nombre", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const parsedMonto = parseAmountText(montoInput.value);
  const parsedInteres = resolveLoanInterest(role, Number(interes));
  const parsedPlazo = Number(plazoDias);
  const summary = calculateLoanSummary(parsedMonto, parsedInteres, parsedPlazo);

  const scanCredential = useMutation({
    mutationFn: async (file: File) => {
      const imageDataUrl = await fileToDataUrl(file);
      return runScanCredential({ data: { imageDataUrl } });
    },
    onSuccess: (result) => {
      if (result.nombre) setNombre(result.nombre);
      if (result.direccion) setDireccion(result.direccion);
      if (result.fecha_nacimiento) setFechaNacimiento(result.fecha_nacimiento);
      if (result.nombre || result.direccion || result.fecha_nacimiento) {
        toast.success("Datos de la credencial rellenados. Verifica que estén correctos.");
      } else {
        toast.error("No se pudieron leer datos claros de la credencial. Intenta con otra foto.");
      }
    },
    onError: (error) => {
      toast.error(error.message || "No se pudo escanear la credencial.");
    },
  });

  const createLoan = useMutation({
    mutationFn: async () => {
      if (loadingRole || roleError) throw new Error("No se pudieron verificar tus permisos. Inténtalo nuevamente.");
      let clienteId = selectedClientId;

      if (clientMode === "new" && savedClientId.current) {
        clienteId = savedClientId.current;
      } else if (clientMode === "new") {
        const id = crypto.randomUUID();
        let identificationPath: string | null = null;
        if (identificationFile) {
          const extension = identificationFile.type === "image/png" ? "png" : identificationFile.type === "image/webp" ? "webp" : "jpg";
          identificationPath = `${user.id}/${id}/${crypto.randomUUID()}.${extension}`;
          const { error } = await supabase.storage.from(IDENTIFICATION_BUCKET).upload(identificationPath, identificationFile, { contentType: identificationFile.type, upsert: false });
          if (error) throw new Error("No se pudo guardar la fotografía. Inténtalo nuevamente.");
        }
        const { data: newClient, error: clientError } = await supabase
          .from("clientes")
          .insert({
            id,
            tipo_negocio: tipoNegocio.trim(),
            nombre: nombre.trim(),
            telefono: telefono.trim(),
            fecha_nacimiento: fechaNacimiento.trim() || null,
            direccion: direccion.trim(),
            latitud: coords?.lat ?? null,
            longitud: coords?.lng ?? null,
            created_by: user.id,
            identificacion_path: identificationPath,
          })
          .select("id")
          .single();
        if (clientError) {
          if (identificationPath) await supabase.storage.from(IDENTIFICATION_BUCKET).remove([identificationPath]);
          throw clientError;
        }
        clienteId = newClient.id;
        savedClientId.current = clienteId;
      }

      const { error: loanError } = await supabase.from("prestamos").insert({
        cliente_id: clienteId,
        monto: parsedMonto,
        interes: parsedInteres,
        plazo_dias: Math.floor(parsedPlazo),
        total: summary.total,
        cuota_diaria: summary.cuotaDiaria,
        fecha_inicio: getLocalDateKey(),
        created_by: user.id,
      });
      if (loanError) throw loanError;
    },
    onSuccess: () => {
      toast.success("Préstamo creado correctamente");
      void queryClient.invalidateQueries({ queryKey: ["ruta-loans"] });
      void queryClient.invalidateQueries({ queryKey: ["clientes-list"] });
      void queryClient.invalidateQueries({ queryKey: ["resumen-data"] });
      void queryClient.invalidateQueries({ queryKey: ["route-cash"] });
      void queryClient.invalidateQueries({ queryKey: ["historico-caja"] });
      void queryClient.invalidateQueries({ queryKey: ["historial-creditos", user.id] });
      void queryClient.invalidateQueries({ queryKey: ["existing-client-details", user.id] });
      void navigate({ to: "/ruta" });
    },
    onError: (error) => {
      toast.error(error.message || "No se pudo guardar el préstamo");
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (scanCredential.isPending) return;
    if (loadingRole || roleError) {
      toast.error("No se pudieron verificar tus permisos. Inténtalo nuevamente.");
      return;
    }
    if (clientMode === "new" && !nombre.trim()) {
      toast.error("Ingresa el nombre del cliente");
      return;
    }
    if (clientMode === "existing" && !selectedClientId) {
      toast.error("Selecciona un cliente");
      return;
    }
    if (clientMode === "new") {
      const errorFecha = validarFechaNacimiento(fechaNacimiento);
      if (errorFecha) {
        toast.error(errorFecha);
        return;
      }
    }
    if (!Number.isFinite(parsedMonto) || parsedMonto <= 0) {
      toast.error("El monto prestado debe ser mayor a cero");
      return;
    }
    if (!Number.isFinite(parsedInteres) || parsedInteres < 0) {
      toast.error("El porcentaje de interés no puede ser negativo");
      return;
    }
    if (!Number.isFinite(parsedPlazo) || parsedPlazo < 1) {
      toast.error("El plazo debe ser de al menos 1 día");
      return;
    }
    createLoan.mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Nuevo Préstamo</h1>
        <p className="text-sm text-muted-foreground">
          Registra el cliente y calcula la cuota diaria automáticamente.
        </p>
      </div>

      <section className="space-y-4 rounded-2xl border border-border bg-card p-4">
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={clientMode === "new" ? "default" : "outline"}
            className="h-12 rounded-xl font-bold"
            onClick={() => setClientMode("new")}
          >
            Cliente nuevo
          </Button>
          <Button
            type="button"
            variant={clientMode === "existing" ? "default" : "outline"}
            className="h-12 rounded-xl font-bold"
            onClick={() => setClientMode("existing")}
          >
            Cliente existente
          </Button>
        </div>

        {clientMode === "new" ? (
          <fieldset disabled={createLoan.isPending || scanCredential.isPending || Boolean(savedClientId.current)} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="cliente-tipo-negocio" className="text-sm font-semibold">Tipo de negocio</Label>
              <Input
                id="cliente-tipo-negocio"
                value={tipoNegocio}
                onChange={(e) => setTipoNegocio(e.target.value)}
                placeholder="Ej. Abarrotes, papelería, restaurante"
                className="h-13 rounded-xl text-base"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cliente-nombre" className="text-sm font-semibold">Nombre completo</Label>
              <Input
                id="cliente-nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. María López"
                className="h-13 rounded-xl text-base"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cliente-telefono" className="text-sm font-semibold">Teléfono</Label>
              <Input
                id="cliente-telefono"
                type="tel"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="Ej. 555 123 4567"
                className="h-13 rounded-xl text-base"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cliente-fecha-nacimiento" className="text-sm font-semibold">Fecha de nacimiento</Label>
              <Input
                id="cliente-fecha-nacimiento"
                type="date"
                value={fechaNacimiento}
                max={new Date().toLocaleDateString("en-CA")}
                onChange={(e) => setFechaNacimiento(e.target.value)}
                className="h-13 rounded-xl text-base"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cliente-direccion" className="text-sm font-semibold">Dirección</Label>
              <Input
                id="cliente-direccion"
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
                placeholder="Calle, número y referencia"
                className="h-13 rounded-xl text-base"
              />
            </div>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/50 p-3">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  Ubicación GPS
                </p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {gpsMessage || "Sin capturar"}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={gpsStatus === "loading"}
                onClick={captureGps}
                className="h-10 shrink-0 gap-1.5 rounded-xl px-3 text-xs font-bold"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                {gpsStatus === "loading" ? "Buscando..." : coords ? "Actualizar" : "Reintentar"}
              </Button>
            </div>
            <IdentificationPhoto
              file={identificationFile}
              onChange={setIdentificationFile}
              disabled={createLoan.isPending || Boolean(savedClientId.current)}
              onScan={(file) => scanCredential.mutate(file)}
              scanning={scanCredential.isPending}
            />
          </fieldset>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="cliente-existente" className="text-sm font-semibold">Selecciona un cliente</Label>
            <Input
              type="search"
              value={clientSearch}
              onChange={(e) => setClientSearch(e.target.value)}
              placeholder="Buscar por nombre o teléfono"
              aria-label="Buscar cliente"
              className="h-12 rounded-xl text-base"
            />
            <select
              id="cliente-existente"
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="flex h-13 w-full rounded-xl border border-input bg-background px-3 text-base font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              required
            >
              <option value="">-- Elegir cliente --</option>
              {clients
                .filter((c) => {
                  const q = clientSearch.trim().toLowerCase();
                  return !q || c.id === selectedClientId || `${c.nombre} ${c.telefono ?? ""}`.toLowerCase().includes(q);
                })
                .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} {c.telefono ? `(${c.telefono})` : ""}
                </option>
              ))}
            </select>
            {selectedClientId && (
              <ExistingClientDetails clientId={selectedClientId} viewerId={user.id} />
            )}
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-base font-bold text-foreground">Condiciones del préstamo</h2>
        <div className="space-y-1.5">
          <Label htmlFor="prestamo-monto" className="text-sm font-semibold">Monto prestado</Label>
          <Input
            id="prestamo-monto"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            ref={montoInput.inputRef}
            value={montoInput.display}
            onChange={montoInput.onChange}
            placeholder="Ej. 1.500,50"
            className="h-13 rounded-xl text-lg font-bold tabular-nums"
            required
          />
          <p className="text-xs text-muted-foreground">
            Un punto por cada mil. Para centavos usa coma o punto, por ejemplo 1.500,50
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="prestamo-interes" className="text-sm font-semibold">Interés (%)</Label>
            <Input
              id="prestamo-interes"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.5"
              value={canChangeInterest ? interes : String(DEFAULT_LOAN_INTEREST)}
              disabled={!canChangeInterest || createLoan.isPending}
              onChange={(e) => { if (canChangeInterest) setInteres(e.target.value); }}
              className="h-13 rounded-xl text-lg font-bold tabular-nums"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prestamo-plazo" className="text-sm font-semibold">Plazo (días)</Label>
            <Input
              id="prestamo-plazo"
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              value={plazoDias}
              onChange={(e) => setPlazoDias(e.target.value)}
              className="h-13 rounded-xl text-lg font-bold tabular-nums"
              required
            />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 rounded-2xl bg-primary p-4 text-primary-foreground">
        <div>
          <p className="text-xs font-medium opacity-85">Total a pagar</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{formatCurrency(summary.total)}</p>
        </div>
        <div>
          <p className="text-xs font-medium opacity-85">Cuota diaria</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{formatCurrency(summary.cuotaDiaria)}</p>
        </div>
      </section>

      <Button
        type="submit"
        disabled={createLoan.isPending || scanCredential.isPending || loadingRole || roleError}
        className="h-14 w-full rounded-2xl text-base font-bold"
      >
        {createLoan.isPending ? "Guardando préstamo..." : "Guardar Préstamo"}
      </Button>
    </form>
  );
}