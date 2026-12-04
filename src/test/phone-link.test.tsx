import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PhoneLink } from "@/components/phone-link";

afterEach(cleanup);

describe("PhoneLink", () => {
  it("abre la aplicación de llamadas con el número ya escrito", () => {
    render(<PhoneLink telefono="55 1234 5678" />);
    const link = screen.getByRole("link", { name: "Llamar al 55 1234 5678" });
    expect(link.getAttribute("href")).toBe("tel:5512345678");
    expect(link.textContent).toContain("55 1234 5678");
  });

  it("no se muestra cuando el teléfono no tiene dígitos", () => {
    const { container } = render(<PhoneLink telefono="sin teléfono" />);
    expect(container).toBeEmptyDOMElement();
  });
});
