import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { toAuthEmail } from "@/lib/username";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Iniciar sesión — ALTAiR" },
      { name: "description", content: "Accede a tu cuenta de Administrador o Cobrador en ALTAiR." },
      { property: "og:title", content: "Iniciar sesión — ALTAiR" },
      { property: "og:description", content: "Accede a tu cuenta de Administrador o Cobrador en ALTAiR." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        void navigate({ to: "/ruta", replace: true });
      }
    });
  }, [navigate]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      toast.error("Ingresa tu usuario o correo");
      return;
    }

    setLoading(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) {
          toast.error(error.message);
          return;
        }
        toast.success("Te enviamos un enlace para restablecer tu contraseña");
        setMode("login");
        return;
      }

      if (password.length < 6) {
        toast.error("La contraseña debe tener al menos 6 caracteres");
        return;
      }

      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) {
          toast.error(error.message);
          return;
        }
        if (!data.session) {
          setConfirmationSent(true);
          toast.success("Revisa tu correo para confirmar tu cuenta");
        } else {
          void navigate({ to: "/ruta", replace: true });
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: toAuthEmail(cleanEmail),
          password,
        });
        if (error) {
          toast.error("Usuario o contraseña incorrectos");
          return;
        }
        void navigate({ to: "/ruta", replace: true });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSocialSignIn(provider: "google" | "lovable") {
    setLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        toast.error("No se pudo iniciar sesión. Intenta de nuevo.");
        return;
      }
      if (result.redirected) return;
      void navigate({ to: "/ruta", replace: true });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-background px-5 py-8">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <img src="/icon.svg" alt="ALTAiR" className="h-14 w-14 rounded-2xl shadow-sm" />
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">ALTAiR</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === "login" && "Ingresa para ver tu ruta de cobro"}
              {mode === "signup" && "Crea tu cuenta de cobrador"}
              {mode === "forgot" && "Recupera el acceso a tu cuenta"}
            </p>
          </div>
        </div>

        {confirmationSent ? (
          <div className="space-y-4 rounded-2xl border border-border bg-card p-6 text-center">
            <h2 className="text-lg font-bold text-foreground">Confirma tu correo</h2>
            <p className="text-sm text-muted-foreground">
              Enviamos un enlace de confirmación a <strong className="text-foreground">{email}</strong>. Ábrelo para entrar a ALTAiR.
            </p>
            <Button
              type="button"
              variant="outline"
              className="h-12 w-full rounded-xl font-semibold"
              onClick={() => {
                setConfirmationSent(false);
                setMode("login");
              }}
            >
              Volver a iniciar sesión
            </Button>
          </div>
        ) : (
          <div className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-xs">
            {mode !== "forgot" && (
              <div className="grid gap-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={loading}
                  onClick={() => void handleSocialSignIn("google")}
                  className="h-13 w-full gap-2.5 rounded-xl border-[#747775] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1F1F1F] hover:bg-[#F2F2F2]"
                >
                  <GoogleLogo />
                  Continuar con Google
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={loading}
                  onClick={() => void handleSocialSignIn("lovable")}
                  className="h-13 w-full gap-2.5 rounded-xl text-sm font-medium"
                >
                  <LovableMark className="h-[18px] w-[18px]" />
                  Continuar con Lovable
                </Button>
                <div className="relative my-1 flex items-center justify-center">
                  <div className="w-full border-t border-border" />
                  <span className="bg-card px-3 text-xs font-medium text-muted-foreground">o con tu correo</span>
                  <div className="w-full border-t border-border" />
                </div>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-sm font-semibold">
                  {mode === "login" ? "Usuario o correo" : "Correo electrónico"}
                </Label>
                <Input
                  id="email"
                  type={mode === "login" ? "text" : "email"}
                  autoComplete="username"
                  placeholder={mode === "login" ? "ej. juan.perez o correo@ejemplo.com" : "cobrador@ejemplo.com"}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-13 rounded-xl text-base"
                  required
                />
              </div>

              {mode !== "forgot" && (
                <div className="space-y-1.5">
                  <Label htmlFor="password" className="text-sm font-semibold">Contraseña</Label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    placeholder="Mínimo 6 caracteres"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-13 rounded-xl text-base"
                    required
                  />
                </div>
              )}

              <Button type="submit" disabled={loading} className="h-14 w-full rounded-xl text-base font-bold">
                {loading
                  ? "Procesando..."
                  : mode === "login"
                    ? "Iniciar sesión"
                    : mode === "signup"
                      ? "Crear cuenta"
                      : "Enviar enlace"}
              </Button>
            </form>

            <div className="flex flex-col gap-2 pt-1 text-center text-sm">
              {mode === "login" && (
                <>
                  <button
                    type="button"
                    onClick={() => setMode("forgot")}
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("signup")}
                    className="text-muted-foreground"
                  >
                    ¿No tienes cuenta? <span className="font-semibold text-foreground">Regístrate</span>
                  </button>
                </>
              )}
              {mode !== "login" && (
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  Ya tengo cuenta · Iniciar sesión
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}