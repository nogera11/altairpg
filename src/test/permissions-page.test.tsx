import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionsPage, Route } from "@/routes/_authenticated/permisos";
import {
  listManagedWorkerPermissions,
  updateManagedWorkerPermissions,
} from "@/lib/worker-permissions.functions";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn().mockResolvedValue({ data: { role: "admin_ruta" }, error: null }),
        })),
      })),
    })),
  },
}));

vi.mock("@/lib/worker-permissions.functions", () => ({
  listManagedWorkerPermissions: vi.fn(),
  updateManagedWorkerPermissions: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const workerId = "3bdd90e2-ddbf-4301-8d67-294f3effac56";
const worker = {
  userId: workerId,
  username: "cobrador2026",
  permissions: {
    crear_prestamos: true,
    registrar_abonos: true,
    anular_registros: true,
    ver_reportes: true,
  },
};

describe("PermissionsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(Route, "useRouteContext").mockReturnValue({ user: { id: "manager-1" } } as ReturnType<typeof Route.useRouteContext>);
    vi.mocked(listManagedWorkerPermissions).mockResolvedValue([worker]);
    vi.mocked(updateManagedWorkerPermissions).mockResolvedValue({
      userId: workerId,
      permissions: { ...worker.permissions, registrar_abonos: false },
    });
  });

  it("saves a revoked payment permission for the selected collector", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={queryClient}><PermissionsPage /></QueryClientProvider>);

    const paymentSwitch = await screen.findByRole("switch", { name: "Registrar abonos para cobrador2026" });
    expect(paymentSwitch).toBeChecked();
    fireEvent.click(paymentSwitch);

    await waitFor(() => expect(updateManagedWorkerPermissions).toHaveBeenCalledWith({
      data: {
        userId: workerId,
        crear_prestamos: true,
        registrar_abonos: false,
        anular_registros: true,
        ver_reportes: true,
      },
    }));
    await waitFor(() => expect(paymentSwitch).not.toBeChecked());
  });
});
