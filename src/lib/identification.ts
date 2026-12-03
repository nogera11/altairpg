export const IDENTIFICATION_BUCKET = "identificaciones-clientes";
export const IDENTIFICATION_MAX_BYTES = 10 * 1024 * 1024;

export function validateIdentification(file: Pick<File, "type" | "size">): string | null {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return "Selecciona una fotografía JPG, PNG o WebP.";
  }
  if (file.size === 0) return "La fotografía está vacía. Tómala nuevamente.";
  if (file.size > IDENTIFICATION_MAX_BYTES) return "La fotografía debe pesar como máximo 10 MB.";
  return null;
}