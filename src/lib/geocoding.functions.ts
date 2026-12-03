import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_maps";

export const reverseGeocodeCoords = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { lat: number; lng: number }) => {
    if (!Number.isFinite(data.lat) || data.lat < -90 || data.lat > 90) {
      throw new Error("Latitud inválida.");
    }
    if (!Number.isFinite(data.lng) || data.lng < -180 || data.lng > 180) {
      throw new Error("Longitud inválida.");
    }
    return { lat: data.lat, lng: data.lng };
  })
  .handler(async ({ data }): Promise<{ address: string | null }> => {
    const lovableApiKey = process.env["LOVABLE_API_KEY"];
    const googleMapsApiKey = process.env["GOOGLE_MAPS_API_KEY"];
    if (!lovableApiKey || !googleMapsApiKey) {
      throw new Error("Faltan las credenciales de Google Maps en el servidor.");
    }

    const url = `${GATEWAY_URL}/maps/api/geocode/json?latlng=${encodeURIComponent(`${data.lat},${data.lng}`)}&language=es`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        "X-Connection-Api-Key": googleMapsApiKey,
      },
    });

    if (response.status === 403) {
      const body = (await response.json().catch(() => null)) as {
        error?: { details?: Array<{ reason?: string }> };
      } | null;
      const reason = body?.error?.details?.find((d) => d.reason)?.reason;
      if (reason === "API_KEY_HTTP_REFERRER_BLOCKED") {
        throw new Error(
          'La clave de servidor de Google Maps tiene restricción por referente HTTP. Cámbiala a "Ninguna" o "Direcciones IP" en Google Cloud Console.',
        );
      }
      if (reason === "API_KEY_SERVICE_BLOCKED") {
        throw new Error(
          "La clave de servidor de Google Maps no tiene habilitada Geocoding API en Google Cloud Console.",
        );
      }
      throw new Error("Google Maps rechazó la solicitud de dirección (403).");
    }

    if (!response.ok) {
      const errorBody = await response.text();
      console.error(`Google Maps geocode failed [${response.status}]: ${errorBody}`);
      throw new Error("No se pudo obtener la dirección desde las coordenadas.");
    }

    const json = (await response.json()) as {
      status?: string;
      results?: Array<{ formatted_address?: string }>;
    };
    const address = json.results?.[0]?.formatted_address?.trim() ?? null;
    return { address };
  });