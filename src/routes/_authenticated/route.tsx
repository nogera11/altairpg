import { useEffect, useState } from "react";
import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, BarChart3, History, KeyRound, ListChecks, LogOut, PlusCircle, Scale, Shield } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { canCancelRecords } from "@/lib/cancellations";
import { useWorkerPermissions } from "@/hooks/use-worker-permissions";
import { canAccessAuthenticatedPath } from "@/lib/worker-permissions";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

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
  const searchStr = useRouterState({ select: (s) => s.location.searchStr });
  const [menuOpen, setMenuOpen] = useState(false);

  const { data: role, isLoading: loadingRole } = useQuery({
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

  const { permissions, isLoading: loadingPermissions } = useWorkerPermissions(user.id);

  useEffect(() => {
    if (role === "cobrador") {
      void queryClient.invalidateQueries({ queryKey: ["worker-permissions", user.id] });
    }
  }, [pathname, queryClient, role, user.id]);

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  const navItems = [
    { to: "/ruta" as const, label: "Ruta", icon: ListChecks },
    ...(role !== "cobrador" || permissions.crear_prestamos
      ? [{ to: "/nuevo-prestamo" as const, label: "Nuevo", icon: PlusCircle }]
      : []),
    ...(role !== "cobrador" || permissions.ver_reportes
      ? [{ to: "/resumen" as const, label: "Resumen", icon: BarChart3 }]
      : []),
    ...(role === "admin" || role === "admin_ruta"
      ? [{ to: "/admin" as const, label: "Admin", icon: Shield }]
      : []),
  ];

  const isMenuItemActive = (to: string) =>
    pathname === to && !(to === "/resumen" && searchStr.includes("vista=cuadre"));

  const roleLabel =
    role === "admin"
      ? "Administrador"
      : role === "admin_ruta"
        ? "Admin de ruta"
        : "Cobrador";

  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="relative mx-auto flex h-17 max-w-lg items-center justify-end px-4">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Abrir ajustes"
            onClick={() => setMenuOpen(true)}
            className="absolute left-0 top-1/2 h-10 w-10 -translate-y-1/2 rounded-xl [&_svg]:size-6"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinejoin="round"
            >
              <rect x="2" y="2" width="20" height="20" rx="4" />
              <rect x="6" y="5.8" width="12" height="3" rx="1.1" fill="currentColor" stroke="none" />
              <rect x="6" y="10.5" width="12" height="3" rx="1.1" fill="currentColor" stroke="none" />
              <rect x="6" y="15.2" width="12" height="3" rx="1.1" fill="currentColor" stroke="none" />
            </svg>
          </Button>
          <div className="absolute left-1/2 flex -translate-x-1/2 items-center gap-1.5">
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

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="left"
          className="flex w-72 flex-col gap-0 p-0"
        >
          <SheetHeader className="border-b border-border px-5 py-4 text-left">
            <div className="flex items-center gap-2.5">
              <img src="/icon.svg" alt="ALTAiR" className="h-9 w-9 rounded-xl" />
              <div>
                <SheetTitle className="font-[var(--font-display)] text-lg font-bold leading-none">
                  ALTAiR
                </SheetTitle>
                <p className="mt-0.5 text-xs font-semibold text-primary">
                  {roleLabel}
                </p>
              </div>
            </div>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-3 py-3">
            <p className="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Ajustes
            </p>
            <nav className="flex flex-col gap-1" aria-label="Ajustes">
              {(role !== "cobrador" || permissions.ver_reportes) && <SheetClose asChild>
                <Link
                  to="/historial"
                  className={
                    pathname === "/historial"
                      ? "flex min-h-12 items-center gap-3 rounded-xl bg-primary px-3 font-bold text-primary-foreground"
                      : "flex min-h-12 items-center gap-3 rounded-xl px-3 font-medium text-muted-foreground transition-colors hover:bg-muted"
                  }
                >
                  <History className="h-5 w-5" aria-hidden="true" />
                  <span>Historial de crédito</span>
                </Link>
              </SheetClose>}
              {(role !== "cobrador" || permissions.ver_reportes) && <SheetClose asChild>
                <Link
                  to="/resumen"
                  search={{ vista: "cuadre" }}
                  className={
                    pathname === "/resumen" && searchStr.includes("vista=cuadre")
                      ? "flex min-h-12 items-center gap-3 rounded-xl bg-primary px-3 font-bold text-primary-foreground"
                      : "flex min-h-12 items-center gap-3 rounded-xl px-3 font-medium text-muted-foreground transition-colors hover:bg-muted"
                  }
                >
                  <Scale className="h-5 w-5" />
                  <span>Cuadre General</span>
                </Link>
              </SheetClose>}
              {canCancelRecords(role) && (role !== "cobrador" || permissions.anular_registros) && (
                <SheetClose asChild>
                  <Link to="/anulaciones" className={pathname === "/anulaciones"
                    ? "flex min-h-12 items-center gap-3 rounded-xl bg-primary px-3 font-bold text-primary-foreground"
                    : "flex min-h-12 items-center gap-3 rounded-xl px-3 font-medium text-muted-foreground transition-colors hover:bg-muted"}>
                    <Ban className="h-5 w-5" aria-hidden="true" />
                    <span>Anulaciones</span>
                  </Link>
                </SheetClose>
              )}
              {(role === "admin" || role === "admin_ruta") && (
                <SheetClose asChild>
                  <Link to="/historico" className={pathname === "/historico"
                    ? "flex min-h-12 items-center gap-3 rounded-xl bg-primary px-3 font-bold text-primary-foreground"
                    : "flex min-h-12 items-center gap-3 rounded-xl px-3 font-medium text-muted-foreground transition-colors hover:bg-muted"}>
                    <History className="h-5 w-5" aria-hidden="true" />
                    <span>Histórico</span>
                  </Link>
                </SheetClose>
              )}
              {role === "admin_ruta" && (
                <SheetClose asChild>
                  <Link to="/permisos" className={pathname === "/permisos"
                    ? "flex min-h-12 items-center gap-3 rounded-xl bg-primary px-3 font-bold text-primary-foreground"
                    : "flex min-h-12 items-center gap-3 rounded-xl px-3 font-medium text-muted-foreground transition-colors hover:bg-muted"}>
                    <KeyRound className="h-5 w-5" aria-hidden="true" />
                    <span>Control de permisos</span>
                  </Link>
                </SheetClose>
              )}
            </nav>
          </div>
          <SheetFooter className="border-t border-border p-3">
            <SheetClose asChild>
              <Button
                type="button"
                variant="outline"
                className="w-full justify-start gap-2 rounded-xl font-semibold"
                onClick={() => void handleSignOut()}
              >
                <LogOut className="h-4 w-4" />
                Cerrar sesión
              </Button>
            </SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <main className="mx-auto max-w-lg px-4 pt-4">
        {loadingRole || loadingPermissions ? (
          <div className="h-52 animate-pulse rounded-2xl border border-border bg-card" />
        ) : canAccessAuthenticatedPath(pathname, role, permissions) ? (
          <Outlet />
        ) : (
          <section className="rounded-2xl border border-border bg-card p-6 text-center">
            <Shield className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden="true" />
            <h1 className="mt-3 text-xl font-bold text-foreground">Función no autorizada</h1>
            <p className="mt-2 text-sm text-muted-foreground">{pathname === "/permisos"
              ? "Solo el administrador de ruta puede controlar los permisos de sus cobradores."
              : "Tu administrador de ruta retiró este acceso. Si lo necesitas, solicita que vuelva a activarlo."}</p>
          </section>
        )}
      </main>

      <nav
        aria-label="Navegación principal"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/98 pb-[env(safe-area-inset-bottom)] shadow-lg"
      >
        <div
          className="mx-auto grid max-w-lg gap-1 px-2 py-2"
          style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
        >
          {navItems.map(({ to, label, icon: Icon }) => {
            const active = isMenuItemActive(to);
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