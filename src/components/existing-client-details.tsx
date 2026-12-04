import { useQuery } from "@tanstack/react-query";
import { MapPin, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { IDENTIFICATION_BUCKET } from "@/lib/identification";
import { computeLoanProgress, formatCurrency } from "@/lib/loans";
import { PhoneLink } from "@/components/phone-link";

interface ExistingClientDetailsProps {
  clientId: string;
  viewerId: string;
}

function formatDate(value: string): string {
  const date = value.includes("T") ? new Date(value) : new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" });
}

export function ExistingClientDetails({ clientId, viewerId }: ExistingClientDetailsProps) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["existing-client-details", viewerId, clientId],
    enabled: Boolean(clientId),
    queryFn: async () => {
      const [clientRes, loansRes, messagesRes] = await Promise.all([
        supabase
          .from("clientes")
          .select("id, nombre, tipo_negocio, telefono, fecha_nacimiento, direccion, latitud, longitud, identificacion_path")
          .eq("id", clientId)
          .single(),
        supabase
          .from("prestamos")
          .select("id, monto, interes, plazo_dias, total, cuota_diaria, fecha_inicio, created_at, pagos(monto, created_at)")
          .eq("cliente_id", clientId)
          .order("created_at", { ascending: false }),
        supabase
          .from("comentarios_cobro")
          .select("id, situacion, calificacion, etiqueta_calificacion, created_at")
          .eq("cliente_id", clientId)
          .order("created_at", { ascending: false }),
      ]);

      if (clientRes.error) throw clientRes.error;
      if (loansRes.error) throw loansRes.error;
      if (messagesRes.error) throw messagesRes.error;

      let identificationUrl: string | null = null;
      if (clientRes.data.identificacion_path) {
        const { data: signed } = await supabase.storage
          .from(IDENTIFICATION_BUCKET)
          .createSignedUrl(clientRes.data.identificacion_path, 300);
        identificationUrl = signed?.signedUrl ?? null;
      }

      return {
        client: clientRes.data,
        loans: loansRes.data ?? [],
        messages: messagesRes.data ?? [],
        identificationUrl,
      };
    },
  });

  if (isLoading) {
    return (
      <p className="rounded-xl border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
        Cargando información del cliente...
      </p>
    );
  }

  if (isError || !data?.client) {
    return (
      <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
        No se pudo cargar la información del cliente.
      </p>
    );
  }

  const { client, identificationUrl } = data;
  const loans = data.loans ?? [];
  const messages = data.messages ?? [];
  const hasCoords = client.latitud !== null && client.longitud !== null;
  const avgRating =
    messages.length > 0
      ? Math.round((messages.reduce((sum, m) => sum + m.calificacion, 0) / messages.length) * 10) / 10
      : null;

  return (
    <div className="space-y-4 pt-2">
      <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3 text-sm">
        <h3 className="font-bold text-foreground">Información del cliente</h3>
        <dl className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">Nombre completo</dt>
            <dd className="font-medium text-foreground">{client.nombre}</dd>
          </div>
          {client.tipo_negocio && (
            <div>
              <dt className="text-xs text-muted-foreground">Tipo de negocio</dt>
              <dd className="font-medium text-foreground">{client.tipo_negocio}</dd>
            </div>
          )}
          <div>
            <dt className="text-xs text-muted-foreground">Teléfono</dt>
            <dd className="font-medium text-foreground">
              {client.telefono ? (
                <PhoneLink
                  telefono={client.telefono}
                  className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2"
                />
              ) : (
                "Sin teléfono"
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Fecha de nacimiento</dt>
            <dd className="font-medium text-foreground">
              {client.fecha_nacimiento ? formatDate(client.fecha_nacimiento) : "Sin registrar"}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Dirección</dt>
            <dd className="font-medium text-foreground">{client.direccion || "Sin dirección"}</dd>
          </div>
        </dl>
        {hasCoords && (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${client.latitud},${client.longitud}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary underline-offset-4 hover:underline"
          >
            <MapPin className="h-3.5 w-3.5" />
            Ver ubicación en mapa
          </a>
        )}
        {identificationUrl && (
          <img
            src={identificationUrl}
            alt={`Identificación de ${client.nombre}`}
            className="aspect-[4/3] w-full rounded-lg border border-border bg-muted object-contain"
          />
        )}
      </div>

      <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3">
        <h3 className="text-sm font-bold text-foreground">Préstamos ({loans.length})</h3>
        {loans.length === 0 ? (
          <p className="text-xs text-muted-foreground">Este cliente aún no tiene préstamos registrados.</p>
        ) : (
          <ul className="space-y-2">
            {loans.map((loan) => {
              const progress = computeLoanProgress(loan, loan.pagos ?? []);
              const statusLabel =
                progress.saldoRestante <= 0
                  ? "Liquidado"
                  : progress.estaAtrasado
                    ? `Atrasado (${progress.diasAtraso} d)`
                    : "Al corriente";
              const statusClass =
                progress.saldoRestante <= 0
                  ? "bg-muted text-muted-foreground"
                  : progress.estaAtrasado
                    ? "bg-destructive/15 text-destructive"
                    : "bg-primary/15 text-primary";

              return (
                <li key={loan.id} className="space-y-1 rounded-lg border border-border bg-card p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-foreground tabular-nums">
                      {formatCurrency(loan.monto)} · Total {formatCurrency(loan.total)}
                    </span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 font-semibold ${statusClass}`}>
                      {statusLabel}
                    </span>
                  </div>
                  <p className="text-muted-foreground tabular-nums">
                    Inicio: {formatDate(loan.fecha_inicio)} · Plazo: {loan.plazo_dias} días · Cuota: {formatCurrency(loan.cuota_diaria)}
                  </p>
                  <p className="font-medium text-foreground tabular-nums">
                    Pagado: {formatCurrency(progress.totalPagado)} · Saldo: {formatCurrency(progress.saldoRestante)}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-foreground">Mensajes ({messages.length})</h3>
          {avgRating !== null && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-foreground tabular-nums">
              <Star className="h-3.5 w-3.5 fill-warning text-warning" />
              {avgRating}/5
            </span>
          )}
        </div>
        {messages.length === 0 ? (
          <p className="text-xs text-muted-foreground">No hay mensajes de cobro registrados para este cliente.</p>
        ) : (
          <ul className="space-y-2">
            {messages.map((msg) => (
              <li key={msg.id} className="space-y-1 rounded-lg border border-border bg-card p-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">
                    {msg.calificacion}/5 · {msg.etiqueta_calificacion}
                  </span>
                  <span className="text-muted-foreground">{formatDate(msg.created_at)}</span>
                </div>
                <p className="whitespace-pre-wrap text-foreground">{msg.situacion}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}