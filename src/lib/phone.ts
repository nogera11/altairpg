/**
 * Convierte el teléfono registrado en un enlace que abre la aplicación de
 * llamadas con el número ya escrito. Devuelve null si no tiene dígitos.
 */
export function telHref(telefono: string | null | undefined): string | null {
  const texto = (telefono ?? "").trim();
  if (!texto) return null;

  const digitos = texto.replace(/\D/g, "");
  if (!digitos) return null;

  return `tel:${texto.startsWith("+") ? "+" : ""}${digitos}`;
}
