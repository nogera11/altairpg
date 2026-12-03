import { describe, expect, it } from "vitest";
import { validarFechaNacimiento } from "@/lib/client-fields";

const HOY = new Date(2026, 11, 3); // 3 de diciembre de 2026

describe("validarFechaNacimiento", () => {
  it("acepta la fecha vacía porque el campo es opcional", () => {
    expect(validarFechaNacimiento("", HOY)).toBeNull();
  });

  it("acepta una fecha pasada", () => {
    expect(validarFechaNacimiento("1988-05-14", HOY)).toBeNull();
  });

  it("rechaza una fecha futura", () => {
    expect(validarFechaNacimiento("2027-01-01", HOY)).toBe(
      "La fecha de nacimiento no puede ser futura.",
    );
  });

  it("rechaza una fecha inexistente", () => {
    expect(validarFechaNacimiento("2001-02-30", HOY)).toBe(
      "Esa fecha de nacimiento no existe en el calendario.",
    );
  });

  it("rechaza un texto que no es una fecha", () => {
    expect(validarFechaNacimiento("14/05/1988", HOY)).toBe(
      "Ingresa una fecha de nacimiento válida (AAAA-MM-DD).",
    );
  });

  it("rechaza edades imposibles", () => {
    expect(validarFechaNacimiento("1900-01-01", HOY)).toBe(
      "Revisa la fecha de nacimiento: el cliente tendría más de 120 años.",
    );
  });
});
