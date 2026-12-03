import { validarFechaNacimiento } from "@/lib/client-fields";

export const IDENTIFICATION_BUCKET = "identificaciones-clientes";
export const IDENTIFICATION_MAX_BYTES = 10 * 1024 * 1024;
export const IDENTIFICATION_MAX_DATA_URL_LENGTH = Math.ceil((IDENTIFICATION_MAX_BYTES * 4) / 3) + 128;

export function validateIdentification(file: Pick<File, "type" | "size">): string | null {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return "Selecciona una fotografía JPG, PNG o WebP.";
  }
  if (file.size === 0) return "La fotografía está vacía. Tómala nuevamente.";
  if (file.size > IDENTIFICATION_MAX_BYTES) return "La fotografía debe pesar como máximo 10 MB.";
  return null;
}

export function isValidIdentificationDataUrl(value: string): boolean {
  if (!value || value.length > IDENTIFICATION_MAX_DATA_URL_LENGTH) return false;
  return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("No se pudo leer la fotografía."));
    };
    reader.onerror = () => reject(new Error("No se pudo leer la fotografía."));
    reader.readAsDataURL(file);
  });
}

export function parseIdentificationResult(rawJson: string, today: Date = new Date()) {
  const parsed: unknown = JSON.parse(rawJson);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("La respuesta de IA no tuvo el formato esperado.");
  }
  const nombre = "nombre" in parsed && typeof parsed.nombre === "string" ? parsed.nombre.trim() : "";
  const direccion = "direccion" in parsed && typeof parsed.direccion === "string" ? parsed.direccion.trim() : "";
  const fecha = "fecha_nacimiento" in parsed && typeof parsed.fecha_nacimiento === "string" ? parsed.fecha_nacimiento.trim() : "";
  return { nombre, direccion, fecha_nacimiento: validarFechaNacimiento(fecha, today) ? "" : fecha };
}