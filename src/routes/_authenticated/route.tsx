import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, ListChecks, LogOut, PlusCircle, Shield } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      throw redirect({ to: "/auth" });
    }
    return { user: data.user };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const { data: role } = useQuery({
    queryKey: ["user-role", user.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();
      return data?.role ?? "cobrador";
    },
  });

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  const navItems = [
    { to: "/ruta" as const, label: "Ruta", icon: ListChecks },
    { to: "/nuevo-prestamo" as const, label: "Nuevo", icon: PlusCircle },
    { to: "/resumen" as const, label: "Resumen", icon: BarChart3 },
    ...(role === "admin" || role === "admin_ruta"
      ? [{ to: "/admin" as const, label: "Admin", icon: Shield }]
      : []),
  ];

  const roleLabel =
    role === "admin"
      ? "Administrador"
      : role === "admin_ruta"
        ? "Admin de ruta"
        : "Cobrador";

  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="relative mx-auto flex h-16 max-w-lg items-center justify-end px-4">
          <div className="absolute left-1/2 flex -translate-x-1/2 items-center gap-2.5">
            <img src="/icon.svg" alt="ALTAiR" className="h-9 w-9 rounded-xl" />
            <div>
              <p className="font-[var(--font-display)] text-lg font-bold leading-none text-foreground">
                ALTAiR
              </p>
              <p className="mt-0.5 text-xs font-semibold text-primary">
                {roleLabel}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleSignOut()}
            className="h-10 gap-1.5 rounded-xl px-3 font-semibold"
          >
            <LogOut className="h-4 w-4" />
            Salir
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 pt-4">
        <Outlet />
      </main>

      <nav
        aria-label="Navegación principal"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/98 pb-[env(safe-area-inset-bottom)] shadow-lg"
      >
        <div
          className={
            navItems.length === 4
              ? "mx-auto grid max-w-lg grid-cols-4 gap-1 px-2 py-2"
              : "mx-auto grid max-w-lg grid-cols-3 gap-1 px-2 py-2"
          }
        >
          {navItems.map(({ to, label, icon: Icon }) => {
            const active = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                className={
                  active
                    ? "flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl bg-primary text-primary-foreground font-bold transition-colors"
                    : "flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-muted-foreground font-medium hover:bg-muted transition-colors"
                }
              >
                <Icon className="h-5 w-5" />
                <span className="text-xs">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}