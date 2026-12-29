import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  canonicalizeAmountText,
  caretAfterDigits,
  countDigitsBeforeCaret,
  formatAmountWithThousands,
  sanitizeAmountText,
} from "@/lib/amounts";

/**
 * Money input that shows a dot every thousand while keeping the typed value
 * ready for parseAmountText. The caret stays where the user was typing even
 * though the text is reformatted on every keystroke.
 */
export function useAmountInput(initial = "") {
  const [value, setValue] = useState(() => sanitizeAmountText(initial));
  const inputRef = useRef<HTMLInputElement>(null);
  const caretDigits = useRef<number | null>(null);
  const caretAtEnd = useRef(false);

  useEffect(() => {
    if (caretDigits.current === null) return;
    const input = inputRef.current;
    if (input) {
      const position = caretAtEnd.current ? input.value.length : caretAfterDigits(input.value, caretDigits.current);
      input.setSelectionRange(position, position);
    }
    caretDigits.current = null;
  }, [value]);

  const onChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const typed = input.value;
    const caret = input.selectionStart ?? typed.length;
    caretAtEnd.current = caret === typed.length;
    caretDigits.current = countDigitsBeforeCaret(typed, caret);
    setValue((previous) => canonicalizeAmountText(typed, previous));
  }, []);

  const setAmount = useCallback((next: string) => {
    caretDigits.current = null;
    // Values coming from String(number) use a dot for decimals; the field shows
    // dots as thousands grouping, so a short decimal part is moved to a comma.
    const withDecimalComma = /\.\d{1,2}$/.test(next) ? next.replace(".", ",") : next;
    setValue(sanitizeAmountText(withDecimalComma));
  }, []);

  return {
    /** Text kept in state, ready for parseAmountText. */
    value,
    /** Text to render in the input, with a dot every thousand. */
    display: formatAmountWithThousands(value),
    onChange,
    inputRef,
    setAmount,
  };
}
