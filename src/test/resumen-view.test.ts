import { describe, expect, it } from "vitest";

import { Route } from "@/routes/_authenticated/resumen";

const validateSearch = Route.options.validateSearch as (
  search: Record<string, unknown>,
) => { vista?: "resumen" | "cuadre" };

describe("Vista del Resumen", () => {
  it("abre el Cuadre General desde el enlace del menú lateral", () => {
    expect(validateSearch({ vista: "cuadre" }).vista).toBe("cuadre");
  });

  it("muestra el Resumen cuando el enlace no trae vista", () => {
    expect(validateSearch({}).vista).toBe("resumen");
  });

  it("ignora una vista desconocida y vuelve al Resumen", () => {
    expect(validateSearch({ vista: "otra" }).vista).toBe("resumen");
  });
});
