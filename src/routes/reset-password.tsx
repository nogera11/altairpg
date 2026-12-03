import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Restablecer contraseña — ALTAiR" },
      { name: "description", content: "Define una nueva contraseña para tu cuenta en ALTAiR." },
      { property: "og:title", content: "Restablecer contraseña — ALTAiR" },
      { property: "og:description", content: "Define una nueva contraseña para tu cuenta en ALTAiR." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash.includes("type=recovery")) {
      setReady(true);
    }
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 6) {
      toast.error("La contraseña debe tener al menos 6 caracteres");
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Contraseña actualizada");
      void navigate({ to: "/ruta", replace: true });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-background px-5 py-8">
      <div className="mx-auto w-full max-w-md space-y-6 rounded-2xl border border-border bg-card p-6">
        <div className="space-y-1 text-center">
          <h1 className="text-2xl font-bold text-foreground">Nueva contraseña</h1>
          <p className="text-sm text-muted-foreground">
            {ready
              ? "Ingresa tu nueva contraseña para ALTAiR."
              : "Abre este enlace desde el correo de recuperación para continuar."}
          </p>
        </div>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="new-password" className="text-sm font-semibold">Nueva contraseña</Label>
            <Input
              id="new-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="h-13 rounded-xl text-base"
              required
            />
          </div>
          <Button type="submit" disabled={saving || !ready} className="h-14 w-full rounded-xl text-base font-bold">
            {saving ? "Guardando..." : "Guardar contraseña"}
          </Button>
        </form>
      </div>
    </div>
  );
}