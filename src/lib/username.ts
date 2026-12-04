const SYNTHETIC_DOMAIN = "@altair.local";
const USUARIO_MIN_LONGITUD = 3;

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ".")
    .replace(/[^a-z0-9._-]/g, "");
}

export function toAuthEmail(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (trimmed.includes("@")) return trimmed;
  const normalized = normalizeUsername(trimmed);
  return `${normalized}${SYNTHETIC_DOMAIN}`;
}

export function displayWorkerName(email: string): string {
  if (email.toLowerCase().endsWith(SYNTHETIC_DOMAIN)) {
    return email.slice(0, -SYNTHETIC_DOMAIN.length);
  }
  return email;
}

/**
 * Valida el nombre de usuario de un trabajador: mínimo 3 caracteres y debe
 * mezclar letras y números. Devuelve el mensaje de error o null si es válido.
 */
export function validarUsuario(valor: string): string | null {
  const normalizado = normalizeUsername(valor);
  if (normalizado.length < USUARIO_MIN_LONGITUD) {
    return "El usuario debe tener al menos 3 caracteres (letras, números, . _ -).";
  }
  if (!/[a-z]/.test(normalizado)) {
    return "El usuario debe incluir al menos una letra.";
  }
  if (!/[0-9]/.test(normalizado)) {
    return "El usuario debe incluir al menos un número.";
  }
  return null;
}