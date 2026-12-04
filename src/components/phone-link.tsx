import { Phone } from "lucide-react";
import { telHref } from "@/lib/phone";

const DEFAULT_CLASS =
  "inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2";

interface PhoneLinkProps {
  telefono: string | null | undefined;
  className?: string;
}

/**
 * Teléfono que, al tocarlo, abre la aplicación de llamadas con el número ya
 * escrito. No se muestra cuando el teléfono no tiene dígitos.
 */
export function PhoneLink({ telefono, className }: PhoneLinkProps) {
  const href = telHref(telefono);
  if (!href || !telefono) return null;

  return (
    <a href={href} aria-label={`Llamar al ${telefono}`} className={className ?? DEFAULT_CLASS}>
      <Phone className="h-3.5 w-3.5" />
      {telefono}
    </a>
  );
}
