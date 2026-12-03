import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_maps";
const MAX_INTERMEDIATES = 25;

export interface RouteStopInput {
  id: string;
  lat: number;
  lng: number;
}

export interface OptimizeRouteInput {
  origin?: { lat: number; lng: number } | null;
  stops: RouteStopInput[];
}

export interface OptimizeRouteResult {
  orderedStopIds: string[];
  distanceMeters: number;
  durationSeconds: number;
}

function isValidCoord(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && lat >= -90 && lat <= 90 && Number.isFinite(lng) && lng >= -180 && lng <= 180;
}

function squaredDistance(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dLat = a.lat - b.lat;
  const dLng = a.lng - b.lng;
  return dLat * dLat + dLng * dLng;
}

function parseDurationSeconds(duration: string | undefined): number {
  if (!duration || !duration.endsWith("s")) return 0;
  const value = Number(duration.slice(0, -1));
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

function toWaypoint(point: { lat: number; lng: number }) {
  return {
    location: {
      latLng: {
        latitude: point.lat,
        longitude: point.lng,
      },
    },
  };
}

export const optimizeCollectionRoute = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: OptimizeRouteInput) => {
    if (!Array.isArray(data.stops) || data.stops.length === 0) {
      throw new Error("No hay clientes con ubicación GPS para crear el trayecto.");
    }
    const validStops = data.stops
      .filter((s) => typeof s.id === "string" && s.id.length > 0 && isValidCoord(s.lat, s.lng))
      .slice(0, MAX_INTERMEDIATES + 1);
    if (validStops.length === 0) {
      throw new Error("Las ubicaciones de los clientes no son válidas.");
    }
    const origin =
      data.origin && isValidCoord(data.origin.lat, data.origin.lng)
        ? { lat: data.origin.lat, lng: data.origin.lng }
        : null;
    return { origin, stops: validStops };
  })
  .handler(async ({ data }): Promise<OptimizeRouteResult> => {
    const lovableApiKey = process.env["LOVABLE_API_KEY"];
    const googleMapsApiKey = process.env["GOOGLE_MAPS_API_KEY"];
    if (!lovableApiKey || !googleMapsApiKey) {
      throw new Error("Faltan las credenciales de Google Maps en el servidor.");
    }

    const { origin, stops } = data;
    const firstStop = stops[0];
    if (!firstStop) {
      throw new Error("No hay paradas válidas para calcular el trayecto.");
    }

    // Single stop without origin: no route calculation needed
    if (stops.length === 1 && !origin) {
      return {
        orderedStopIds: [firstStop.id],
        distanceMeters: 0,
        durationSeconds: 0,
      };
    }

    const startPoint = origin ?? { lat: firstStop.lat, lng: firstStop.lng };
    const remainingStops = origin ? stops : stops.slice(1);

    // Pick the furthest stop from the start point as the final destination
    let furthestIdx = 0;
    let maxDist = -1;
    for (let i = 0; i < remainingStops.length; i++) {
      const candidate = remainingStops[i];
      if (!candidate) continue;
      const dist = squaredDistance(startPoint, candidate);
      if (dist > maxDist) {
        maxDist = dist;
        furthestIdx = i;
      }
    }

    const destinationStop = remainingStops[furthestIdx];
    if (!destinationStop) {
      throw new Error("No se pudo determinar el destino del trayecto.");
    }
    const intermediateStops = remainingStops.filter((_, idx) => idx !== furthestIdx);

    const requestBody: Record<string, unknown> = {
      origin: toWaypoint(startPoint),
      destination: toWaypoint(destinationStop),
      travelMode: "DRIVE",
      routingPreference: "TRAFFIC_AWARE",
      languageCode: "es",
      units: "METRIC",
    };

    if (intermediateStops.length > 0) {
      requestBody["intermediates"] = intermediateStops.map(toWaypoint);
      requestBody["optimizeWaypointOrder"] = true;
    }

    const response = await fetch(`${GATEWAY_URL}/routes/directions/v2:computeRoutes`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        "X-Connection-Api-Key": googleMapsApiKey,
        "Content-Type": "application/json",
        "X-Goog-FieldMask":
          "routes.distanceMeters,routes.duration,routes.optimizedIntermediateWaypointIndex",
      },
      body: JSON.stringify(requestBody),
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
          "La clave de servidor de Google Maps no tiene habilitada Routes API en Google Cloud Console.",
        );
      }
      throw new Error("Google Maps rechazó la solicitud del trayecto (403).");
    }

    if (!response.ok) {
      const errorBody = await response.text();
      console.error(`Google Maps computeRoutes failed [${response.status}]: ${errorBody}`);
      throw new Error("No se pudo calcular el trayecto óptimo con Google Maps.");
    }

    const json = (await response.json()) as {
      routes?: Array<{
        distanceMeters?: number;
        duration?: string;
        optimizedIntermediateWaypointIndex?: number[];
      }>;
    };

    const route = json.routes?.[0];
    if (!route) {
      throw new Error("Google Maps no devolvió un trayecto para estas ubicaciones.");
    }

    const optimizedIndices = route.optimizedIntermediateWaypointIndex;
    const orderedIntermediates: RouteStopInput[] =
      Array.isArray(optimizedIndices) && optimizedIndices.length === intermediateStops.length
        ? optimizedIndices
            .map((i) => intermediateStops[i])
            .filter((s): s is RouteStopInput => Boolean(s))
        : intermediateStops;

    const orderedStopIds: string[] = [
      ...(origin ? [] : [firstStop.id]),
      ...orderedIntermediates.map((s) => s.id),
      destinationStop.id,
    ];

    return {
      orderedStopIds,
      distanceMeters: typeof route.distanceMeters === "number" ? route.distanceMeters : 0,
      durationSeconds: parseDurationSeconds(route.duration),
    };
  });