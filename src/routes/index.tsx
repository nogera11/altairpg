import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Banknote, ClipboardList, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ALTAiR — Préstamos y Cobro Diario" },
      { name: "description", content: "Controla tu ruta de cobro diario, nuevos préstamos y clientes atrasados desde el teléfono." },
      { property: "og:title", content: "ALTAiR — Préstamos y Cobro Diario" },
      { property: "og:description", content: "Controla tu ruta de cobro diario, nuevos préstamos y clientes atrasados desde el teléfono." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      if (data.user) {
        void navigate({ to: "/ruta", replace: true });
      } else {
        setChecking(false);
      }
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <div className="flex min-h-screen flex-col justify-between bg-background px-5 py-8">
      <header className="mx-auto flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-3">
          <img src="/icon.svg" alt="ALTAiR" className="h-10 w-10 rounded-xl shadow-sm" />
          <span className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-foreground">
            ALTAiR
          </span>
        </div>
        <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
          Cobro diario
        </span>
      </header>

      <main className="mx-auto my-auto flex w-full max-w-md flex-col gap-8 py-10">
        <div className="space-y-4">
          <h1 className="text-4xl font-bold leading-tight tracking-tight text-foreground sm:text-5xl">
            Tu ruta de cobro en una sola mano
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            Registra abonos al instante, calcula préstamos diarios automáticamente y detecta clientes atrasados sin perder tiempo.
          </p>
        </div>

        <div className="grid gap-3">
          <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-success/15 text-success">
              <Banknote className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-foreground">Ruta del día</p>
              <p className="text-sm text-muted-foreground">Saldo restante, cuota diaria y registro rápido de abonos.</p>
            </div>
          </div>
          <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-foreground">Préstamos e historial</p>
              <p className="text-sm text-muted-foreground">Cálculo automático de total y control de cobros atrasados.</p>
            </div>
          </div>
          <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-foreground">Roles de equipo</p>
              <p className="text-sm text-muted-foreground">Acceso seguro para Administrador y Cobrador.</p>
            </div>
          </div>
        </div>

        <Button asChild size="lg" className="h-14 w-full rounded-2xl text-base font-bold shadow-sm" disabled={checking}>
          <Link to="/auth">
            {checking ? "Verificando sesión..." : "Entrar a ALTAiR"}
            <ArrowRight className="ml-2 h-5 w-5" />
          </Link>
        </Button>
      </main>

      <footer className="mx-auto w-full max-w-md text-center text-xs text-muted-foreground">
        ALTAiR · Aplicación instalable para gestión de cobro diario
      </footer>
    </div>
  );
}
