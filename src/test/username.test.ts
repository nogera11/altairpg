import { describe, expect, it } from "vitest";
import { validarUsuario } from "@/lib/username";

describe("validarUsuario", () => {
  it("acepta un usuario con letras y números", () => {
    expect(validarUsuario("carlos2026")).toBeNull();
  });

  it("acepta un usuario corto siempre que mezcle letras y números", () => {
    expect(validarUsuario("ca1")).toBeNull();
  });

  it("acepta un usuario con espacios y mayúsculas", () => {
    expect(validarUsuario("  Carlos.Ruta2026 ")).toBeNull();
  });

  it("rechaza un usuario sin números", () => {
    expect(validarUsuario("carlos")).toBe(
      "El usuario debe incluir al menos un número.",
    );
  });

  it("rechaza un usuario sin letras", () => {
    expect(validarUsuario("123456")).toBe(
      "El usuario debe incluir al menos una letra.",
    );
  });

  it("rechaza un usuario de menos de 3 caracteres", () => {
    expect(validarUsuario("c1")).toBe(
      "El usuario debe tener al menos 3 caracteres (letras, números, . _ -).",
    );
  });

  it("rechaza un usuario vacío", () => {
    expect(validarUsuario("   ")).toBe(
      "El usuario debe tener al menos 3 caracteres (letras, números, . _ -).",
    );
  });
});
