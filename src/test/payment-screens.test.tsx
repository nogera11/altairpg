import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Route as HistoryRoute } from "@/routes/_authenticated/historial";
import { Route as DailyRoute } from "@/routes/_authenticated/ruta";

const state = vi.hoisted(() => ({ amount: 60, insert: vi.fn(), error: false }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options, useRouteContext: () => ({ user: { id: "viewer" } }) }),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/cobro-ai.functions", () => ({ generarMensajeCobro: vi.fn(), etiquetaDesdePromedio: () => "Regular" }));
vi.mock("@/lib/route-optimizer.functions", () => ({ optimizeCollectionRoute: vi.fn() }));
vi.mock("@/lib/admin.functions", () => ({ listTeamMembers: vi.fn() }));
vi.mock("@/hooks/use-worker-permissions", () => ({ useWorkerPermissions: () => ({ permissions: { registrar_abonos: true, crear_prestamos: true } }) }));
vi.mock("@/components/collection-menu", () => ({ CollectionMenu: () => null }));

const credit = { id: "loan", clienteId: "client", clienteNombre: "Cliente de prueba", clienteTelefono: "5512345678",
  monto: 1000, total: 1200, cuotaDiaria: 60, plazoDias: 20, fechaInicio: "2026-12-01", createdAt: "2026-12-01T12:00:00Z",
  pagado: 0, saldo: 1200, diasAtraso: 0, status: "al_corriente", pagos: [] };
const daily = { ...credit, clienteDireccion: "Dirección de prueba", clienteLatitud: null, clienteLongitud: null,
  saldoRestante: 1200, pagadoHoy: 0, estaAtrasado: false, promedioComentarios: null, comentarios: [] };
vi.mock("@tanstack/react-query", async (importOriginal) => {
  const original = await importOriginal<typeof import("@tanstack/react-query")>();
  return { ...original, useQuery: ({ queryKey }: { queryKey: string[] }) => ({
    data: queryKey[0] === "historial-creditos" ? [credit] : queryKey[0] === "ruta-loans" ? [daily] : "cobrador",
    isLoading: false, isFetching: false, isError: false, refetch: vi.fn(),
  }) };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => table === "pagos" ? {
  insert: (value: { monto: number }) => {
    state.amount = value.monto; state.insert(value);
    return { select: () => ({ single: async () => state.error ? { data: null, error: new Error("failed") } : {
      data: { id: "payment", monto: value.monto, created_at: "2026-12-29T17:23:00Z" }, error: null,
    } }) };
  },
} : { select: () => ({ eq: () => ({ single: async () => ({
  data: { total: 1200, cuota_diaria: 60, pagos: [] }, error: null,
}) }) }) } } }));

beforeEach(() => { state.error = false; state.insert.mockClear(); });
afterEach(cleanup);

for (const [name, route, openName, confirmName] of [
  ["Ruta", DailyRoute, "Registrar Abono", "Confirmar Abono"],
  ["Historial", HistoryRoute, "Abono", "Confirmar abono"],
] as const) {
  describe(`Comprobante en ${name}`, () => {
    function mount() {
      const Page = route.options.component! as React.ComponentType;
      const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
      render(<QueryClientProvider client={client}><Page /></QueryClientProvider>);
      fireEvent.click(screen.getByRole("button", { name: openName }));
    }
    it("offers a receipt only after saving a positive payment", async () => {
      mount();
      expect(screen.queryByRole("link", { name: "Enviar comprobante por WhatsApp" })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: confirmName }));
      const link = await screen.findByRole("link", { name: "Enviar comprobante por WhatsApp" });
      expect(state.insert).toHaveBeenCalledWith({ prestamo_id: "loan", monto: 60 });
      expect(link).toHaveAttribute("href", expect.stringContaining("wa.me/525512345678?text="));
      expect(screen.getByText(/Cuotas restantes: 19/)).toBeInTheDocument();
    });
    it("accepts a zero visit without offering a payment receipt", async () => {
      mount();
      fireEvent.change(screen.getByLabelText("Monto del abono", { exact: true }), { target: { value: "0" } });
      fireEvent.click(screen.getByRole("button", { name: confirmName }));
      await waitFor(() => expect(state.insert).toHaveBeenCalledWith({ prestamo_id: "loan", monto: 0 }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(screen.queryByRole("link", { name: "Enviar comprobante por WhatsApp" })).not.toBeInTheDocument();
    });
    it("rejects a payment beyond the remaining balance", async () => {
      mount();
      fireEvent.change(screen.getByLabelText("Monto del abono", { exact: true }), { target: { value: "1201" } });
      fireEvent.click(screen.getByRole("button", { name: confirmName }));
      expect(state.insert).not.toHaveBeenCalled();
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
    it("does not show a receipt for a failed payment", async () => {
      state.error = true;
      mount();
      fireEvent.click(screen.getByRole("button", { name: confirmName }));
      await waitFor(() => expect(state.insert).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(screen.getByRole("button", { name: confirmName })).not.toBeDisabled());
      expect(screen.queryByRole("link", { name: "Enviar comprobante por WhatsApp" })).not.toBeInTheDocument();
    });
  });
}
