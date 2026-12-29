import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useAmountInput } from "@/hooks/use-amount-input";

function AmountField() {
  const amount = useAmountInput("1000");
  return (
    <div>
      <input
        aria-label="monto"
        ref={amount.inputRef}
        value={amount.display}
        onChange={amount.onChange}
      />
      <p data-testid="raw">{amount.value}</p>
      <button type="button" onClick={() => amount.setAmount(String(1234.5))}>
        saldo
      </button>
    </div>
  );
}

function getField() {
  return screen.getByLabelText("monto") as HTMLInputElement;
}

function clearAndType(text: string) {
  const input = getField();
  fireEvent.change(input, { target: { value: "" } });
  for (const char of text) {
    fireEvent.change(input, { target: { value: input.value + char } });
  }
}

describe("useAmountInput", () => {
  it("permite seguir escribiendo montos mayores a 1.000 sin perder dígitos", () => {
    render(<AmountField />);
    clearAndType("1000000");
    expect(getField().value).toBe("1.000.000");
    expect(screen.getByTestId("raw").textContent).toBe("1000000");
  });

  it("permite montos grandes con centavos", () => {
    render(<AmountField />);
    clearAndType("1250000,50");
    expect(getField().value).toBe("1.250.000,50");
    expect(screen.getByTestId("raw").textContent).toBe("1250000,50");
  });

  it("muestra un punto por cada mil al escribir", () => {
    render(<AmountField />);
    expect(getField().value).toBe("1.000");

    clearAndType("1500");
    expect(getField().value).toBe("1.500");
    expect(screen.getByTestId("raw").textContent).toBe("1500");
  });

  it("deja el cursor al final cuando aparece el punto de los miles", () => {
    render(<AmountField />);
    clearAndType("1500");
    const input = getField();
    expect(input.selectionStart).toBe(input.value.length);
  });

  it("mantiene el cursor en su lugar al escribir en medio del número", () => {
    render(<AmountField />);
    clearAndType("1500");
    const input = getField();

    // React only fires onChange when the value changes through the native
    // setter, which is what a real keystroke does.
    const nativeValue = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    )?.set;
    nativeValue?.call(input, "15.500");
    input.setSelectionRange(2, 2);
    fireEvent.change(input);

    expect(input.value).toBe("15.500");
    expect(input.selectionStart).toBe(2);
    expect(screen.getByTestId("raw").textContent).toBe("15500");
  });

  it("al borrar un dígito el monto se mantiene entero", () => {
    render(<AmountField />);
    clearAndType("1500");
    const input = getField();
    fireEvent.change(input, { target: { value: "1.50" } });

    expect(input.value).toBe("150");
    expect(screen.getByTestId("raw").textContent).toBe("150");
  });

  it("muestra los centavos con coma junto a los miles", () => {
    render(<AmountField />);
    clearAndType("1500,50");
    expect(getField().value).toBe("1.500,50");
    expect(screen.getByTestId("raw").textContent).toBe("1500,50");
  });

  it("un botón que escribe el saldo pone los centavos con coma", () => {
    render(<AmountField />);
    fireEvent.click(screen.getByRole("button", { name: "saldo" }));
    expect(getField().value).toBe("1.234,5");
    expect(screen.getByTestId("raw").textContent).toBe("1234,5");
  });
});
