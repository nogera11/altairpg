import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { receiptText, receiptWhatsappHref, type PaymentReceipt } from "@/lib/payment-receipt";

export function ReceiptWhatsAppButton({ receipt, compact = false }: { receipt: PaymentReceipt; compact?: boolean }) {
  const href = receiptWhatsappHref(receipt);
  return <div className={compact ? "shrink-0" : "space-y-2"}>
    {href ? <Button asChild variant="outline" className={compact ? "h-7 gap-1 px-2 text-[10px]" : "h-auto min-h-11 w-full gap-2 whitespace-normal"}>
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={compact ? "Reenviar comprobante por WhatsApp" : undefined}>
        <MessageCircle className="h-4 w-4 shrink-0" />{compact ? "WhatsApp" : "Enviar comprobante por WhatsApp"}
      </a>
    </Button> : <>
      <Button disabled variant="outline" className={compact ? "h-7 px-2 text-[10px]" : "h-auto min-h-11 w-full whitespace-normal"}>
        {compact ? "Sin teléfono válido" : "Enviar comprobante por WhatsApp"}
      </Button>
      {!compact && <p className="text-xs text-destructive">El cliente no tiene un teléfono válido registrado. Revisa su número antes de enviar.</p>}
    </>}
  </div>;
}

export function PaymentReceiptDialog({ receipt, onClose }: { receipt: PaymentReceipt | null; onClose: () => void }) {
  return <Dialog open={Boolean(receipt)} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[90vh] max-w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-md">
      <DialogHeader><DialogTitle>Abono registrado</DialogTitle>
        <DialogDescription>El abono ya está guardado. Abre WhatsApp y confirma el envío al cliente.</DialogDescription></DialogHeader>
      {receipt && <><p className="whitespace-pre-line break-words rounded-xl bg-muted p-3 text-sm">{receiptText(receipt)}</p>
        <ReceiptWhatsAppButton receipt={receipt} /></>}
      <Button type="button" variant="secondary" onClick={onClose}>Cerrar</Button>
    </DialogContent>
  </Dialog>;
}
