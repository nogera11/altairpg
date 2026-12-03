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