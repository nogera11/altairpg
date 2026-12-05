import { beforeEach, describe, expect, it, vi } from "vitest";
import { listManagedWorkerPermissions } from "@/lib/worker-permissions.functions";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  listUsers: vi.fn(),
  eq: vi.fn(),
  order: vi.fn(),
}));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      inputValidator: () => builder,
      handler: (handler: (input: unknown) => unknown) => () => handler({
        context: { userId: "manager-1", supabase: { rpc: mocks.rpc } },
      }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: mocks.from, auth: { admin: { listUsers: mocks.listUsers } } },
}));

describe("managed permissions loading", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    const rolesQuery = { eq: mocks.eq, order: mocks.order };
    mocks.eq.mockReturnValue(rolesQuery);
    // Mirror the actual roles schema: a timestamp order must fail this regression.
    mocks.order.mockImplementation((column: string) => Promise.resolve(
      column === "user_id"
        ? { data: [{ user_id: "collector-1" }], error: null }
        : { data: null, error: { message: `column ${column} does not exist` } },
    ));
    mocks.from.mockImplementation((table: string) => ({
      select: () => table === "user_roles" ? rolesQuery : {
        in: () => Promise.resolve({ data: [], error: null }),
      },
    }));
    mocks.listUsers.mockResolvedValue({
      data: { users: [{ id: "collector-1", email: "cobrador2026@altair.local" }] },
      error: null,
    });
  });

  it("loads the route administrator's collectors using an existing ordering column", async () => {
    await expect(listManagedWorkerPermissions()).resolves.toEqual([{
      userId: "collector-1",
      username: "cobrador2026",
      permissions: { crear_prestamos: true, registrar_abonos: true, anular_registros: true, ver_reportes: true },
    }]);
    expect(mocks.eq).toHaveBeenCalledWith("created_by", "manager-1");
    expect(mocks.eq).toHaveBeenCalledWith("role", "cobrador");
  });

  it("rejects access before loading workers when the caller is not a route administrator", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    await expect(listManagedWorkerPermissions()).rejects.toThrow("Solo el administrador de ruta");
    expect(mocks.from).not.toHaveBeenCalled();
  });
});