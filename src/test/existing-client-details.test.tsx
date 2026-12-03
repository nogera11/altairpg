import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as loans from "@/lib/loans";
import { ExistingClientDetails } from "@/components/existing-client-details";

const query = vi.hoisted(() => ({ data: undefined as unknown }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: query.data, isLoading: false, isError: false }),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

const client = {
  nombre: "Cliente de prueba",
  latitud: null,
  longitud: null,
  fecha_nacimiento: null,
};
const loan = {
  id: "loan-1",
  monto: 1000,
  total: 1200,
  cuota_diaria: 60,
  plazo_dias: 20,
  fecha_inicio: "2026-12-03",
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  query.data = undefined;
});

describe("Existing client incomplete query results", () => {
  it("does not crash when the messages collection is missing", () => {
    query.data = { client, loans: [] };
    expect(() => render(<ExistingClientDetails clientId="client-1" viewerId="viewer-1" />)).not.toThrow();
  });

  it("does not crash when the loans collection is missing", () => {
    query.data = { client, messages: [] };
    expect(() => render(<ExistingClientDetails clientId="client-1" viewerId="viewer-1" />)).not.toThrow();
  });

  it("calculates a loan with missing payments as an empty payment collection", () => {
    const compute = vi.spyOn(loans, "computeLoanProgress");
    query.data = { client, loans: [loan], messages: [] };
    render(<ExistingClientDetails clientId="client-1" viewerId="viewer-1" />);
    expect(compute).toHaveBeenCalledWith(loan, []);
  });

  it("does not crash when the client record is missing", () => {
    query.data = { loans: [], messages: [] };
    expect(() => render(<ExistingClientDetails clientId="client-1" viewerId="viewer-1" />)).not.toThrow();
  });
});