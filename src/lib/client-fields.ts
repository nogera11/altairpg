const NACIMIENTO_MAX_EDAD = 120;

function toLocalDate(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

/**
 * Valida la fecha de nacimiento escrita como AAAA-MM-DD (la que entrega un
 * <input type="date">). Devuelve el mensaje de error o null si es válida.
 */
export function validarFechaNacimiento(valor: string, hoy: Date = new Date()): string | null {
  const texto = valor.trim();
  if (!texto) return null;

  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!partes) return "Ingresa una fecha de nacimiento válida (AAAA-MM-DD).";

  const [, anioTexto = "", mesTexto = "", diaTexto = ""] = partes;
  const anio = Number(anioTexto);
  const mes = Number(mesTexto);
  const dia = Number(diaTexto);
  const fecha = new Date(anio, mes - 1, dia);

  if (fecha.getFullYear() !== anio || fecha.getMonth() !== mes - 1 || fecha.getDate() !== dia) {
    return "Esa fecha de nacimiento no existe en el calendario.";
  }

  const hoyLocal = toLocalDate(hoy);
  if (fecha.getTime() > hoyLocal.getTime()) {
    return "La fecha de nacimiento no puede ser futura.";
  }

  let edad = hoyLocal.getFullYear() - fecha.getFullYear();
  const cumpleAunNoLlega =
    hoyLocal.getMonth() < fecha.getMonth() ||
    (hoyLocal.getMonth() === fecha.getMonth() && hoyLocal.getDate() < fecha.getDate());
  if (cumpleAunNoLlega) edad -= 1;

  if (edad > NACIMIENTO_MAX_EDAD) {
    return "Revisa la fecha de nacimiento: el cliente tendría más de 120 años.";
  }

  return null;
}
