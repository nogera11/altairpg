import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createPaymentReceipt, receiptText, receiptWhatsappHref, whatsappNumber } from "@/lib/payment-receipt";
import { PaymentReceiptDialog, ReceiptWhatsAppButton } from "@/components/payment-receipt";

const client = { clienteNombre: "María & José", clienteTelefono: "(55) 1234-5678" };
const payments = [
  { id: "p2", monto: 100, createdAt: "2026-12-29T12:00:00Z" },
  { id: "p0", monto: 0, createdAt: "2026-12-27T12:00:00Z" },
  { id: "p1", monto: 60, createdAt: "2026-12-28T12:00:00Z" },
];
afterEach(cleanup);

describe("WhatsApp receipts", () => {
  it("adds 52 to a local 10-digit phone and cleans punctuation", () => {
    expect(whatsappNumber(client.clienteTelefono)).toBe("525512345678");
  });
  it("preserves existing international codes", () => {
    expect(whatsappNumber("+1 (212) 555-0123")).toBe("12125550123");
    expect(whatsappNumber("52 55 1234 5678")).toBe("525512345678");
    expect(whatsappNumber("0034 612 345 678")).toBe("34612345678");
  });
  it.each(["", "1234", "sin teléfono", "000000000000", "1234567890123456", null])("rejects invalid number %s", (phone) => {
    expect(whatsappNumber(phone)).toBeNull();
  });
  it("resends the original payment date and historical balance, excluding later payments", () => {
    const receipt = createPaymentReceipt(client, 1200, 60, payments, "p1");
    expect(receipt).toMatchObject({ monto: 60, createdAt: payments[2]?.createdAt, saldo: 1140, cuotasRestantes: 19 });
    expect(createPaymentReceipt(client, 1200, 60, payments, "p2")).toMatchObject({ saldo: 1040, cuotasRestantes: 18 });
  });
  it("calculates partial installments and payoff in cents", () => {
    expect(createPaymentReceipt(client, 100, 33.33, [{ id: "p", monto: 33.33, createdAt: payments[0]!.createdAt }], "p"))
      .toMatchObject({ saldo: 66.67, cuotasRestantes: 3 });
    expect(createPaymentReceipt(client, 60, 60, payments, "p1")).toMatchObject({ saldo: 0, cuotasRestantes: 0 });
  });
  it("does not offer a receipt for a zero visit", () => {
    expect(createPaymentReceipt(client, 1200, 60, payments, "p0")).toBeNull();
  });
  it("uses PRESTAMO and encodes every requested detail in the link", () => {
    const receipt = createPaymentReceipt(client, 1200, 60, payments, "p1")!;
    const url = new URL(receiptWhatsappHref(receipt)!);
    expect(url.pathname).toBe("/525512345678");
    expect(url.searchParams.get("text")).toBe(receiptText(receipt));
    expect(receiptText(receipt)).toContain("PRESTAMO\nComprobante de abono");
    expect(receiptText(receipt)).toContain("Cliente: María & José");
    expect(receiptText(receipt)).toContain("Monto abonado: $60.00");
    expect(receiptText(receipt)).toContain("Saldo restante: $1,140.00");
    expect(receiptText(receipt)).toContain("Cuotas restantes: 19");
    expect(receiptText(receipt)).toMatch(/Fecha y hora:.*2026/);
  });
  it("shows the send link only in the saved-payment confirmation", () => {
    render(<PaymentReceiptDialog receipt={createPaymentReceipt(client, 1200, 60, payments, "p1")} onClose={() => {}} />);
    expect(screen.getByRole("dialog", { name: "Abono registrado" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Enviar comprobante por WhatsApp" })).toHaveAttribute("href", expect.stringContaining("https://wa.me/525512345678?text="));
  });
  it("disables sending and explains a missing phone", () => {
    const receipt = createPaymentReceipt({ ...client, clienteTelefono: "" }, 1200, 60, payments, "p1")!;
    render(<ReceiptWhatsAppButton receipt={receipt} />);
    expect(screen.getByRole("button", { name: "Enviar comprobante por WhatsApp" })).toBeDisabled();
    expect(screen.getByText(/El cliente no tiene un teléfono válido/)).toBeInTheDocument();
  });
});
