const MAX_DECIMALS = 2;

/**
 * Keeps digits plus one decimal separator (comma or dot) so the amount can be
 * typed with either separator on any mobile keyboard. Extra separators are
 * treated as thousands grouping and dropped.
 */
export function sanitizeAmountText(value: string): string {
  const cleaned = value.replace(/[^\d.,]/g, "");
  const lastSeparator = Math.max(cleaned.lastIndexOf(","), cleaned.lastIndexOf("."));
  if (lastSeparator < 0) return cleaned;

  const head = cleaned.slice(0, lastSeparator).replace(/[.,]/g, "");
  const separator = cleaned[lastSeparator];
  const decimals = cleaned.slice(lastSeparator + 1).replace(/[.,]/g, "");
  return head + separator + decimals.slice(0, MAX_DECIMALS);
}

/**
 * Reads an amount typed with a comma or a dot as the decimal separator.
 * The last separator wins and anything before it is thousands grouping, so
 * "1,234.56" and "1.234,56" both mean 1234.56.
 * Returns NaN for empty or incomplete text.
 */
export function parseAmountText(value: string): number {
  const raw = value.trim();
  if (!raw) return NaN;

  const lastSeparator = Math.max(raw.lastIndexOf(","), raw.lastIndexOf("."));
  const normalized = lastSeparator < 0
    ? raw
    : raw.slice(0, lastSeparator).replace(/[.,]/g, "") + "." + raw.slice(lastSeparator + 1).replace(/[.,]/g, "");

  if (!/\d/.test(normalized)) return NaN;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : NaN;
}

/** A dot that only groups whole thousands, like "1.500" or "15.000". */
const THOUSANDS_ONLY = /^\d{1,3}(?:\.\d{3})+$/;

/** Grouped thousands followed by a decimal separator, like "1.500,50". */
const GROUPED_WITH_DECIMAL = /^(\d{1,3}(?:\.\d{3})*)([.,])(\d{0,2})$/;

function groupDigits(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Shows a typed amount with a dot every thousand: "1500" becomes "1.500" and
 * "1500,50" becomes "1.500,50". The decimal separator the user typed is kept.
 */
export function formatAmountWithThousands(value: string): string {
  const lastSeparator = Math.max(value.lastIndexOf(","), value.lastIndexOf("."));
  if (lastSeparator < 0) return groupDigits(value.replace(/\D/g, ""));

  const head = value.slice(0, lastSeparator).replace(/[.,]/g, "");
  const separator = value.charAt(lastSeparator);
  const decimals = value.slice(lastSeparator + 1).replace(/[.,]/g, "").slice(0, MAX_DECIMALS);
  return groupDigits(head) + separator + decimals;
}

/**
 * Turns the displayed text back into the value kept in state. A dot that only
 * groups thousands ("1.500") joins the whole number, while a dot or comma that
 * opens decimals ("1.50", "1.500,50") stays the decimal separator. Deleting a
 * digit from a whole number keeps it a whole number, so backspacing over
 * "1.500" gives "150" and not "1.50".
 */
export function canonicalizeAmountText(value: string, previous = ""): string {
  const cleaned = value.replace(/[^\d.,]/g, "");
  if (!cleaned) return "";

  const digitCount = (text: string) => text.replace(/\D/g, "").length;
  const previousHadDecimal = /[.,]\d?$/.test(previous) || /[.,]\d/.test(previous);

  // Reuse the known whole-number state: its displayed dots are grouping,
  // even while the next keystroke temporarily leaves four digits after a dot.
  const previousSeparators = formatAmountWithThousands(previous).replace(/\d/g, "");
  if (previous && !previousHadDecimal && cleaned.replace(/\d/g, "") === previousSeparators) {
    return cleaned.replace(/\D/g, "");
  }

  if (digitCount(cleaned) < digitCount(previous) && !previousHadDecimal) {
    return cleaned.replace(/\D/g, "");
  }

  if (THOUSANDS_ONLY.test(cleaned)) return cleaned.replace(/\./g, "");

  const grouped = GROUPED_WITH_DECIMAL.exec(cleaned);
  if (grouped) {
    const [, integerPart = "", decimalSeparator = "", decimals = ""] = grouped;
    return integerPart.replace(/\./g, "") + decimalSeparator + decimals;
  }

  return sanitizeAmountText(cleaned);
}

/** Counts the digits typed before the caret so it can be put back in place. */
export function countDigitsBeforeCaret(value: string, caret: number): number {
  const end = Math.max(0, Math.min(caret, value.length));
  return value.slice(0, end).replace(/\D/g, "").length;
}

/** Position in `value` that sits right after the given number of digits. */
export function caretAfterDigits(value: string, digits: number): number {
  if (digits <= 0) {
    const first = value.search(/\d/);
    return first < 0 ? value.length : first;
  }

  let seen = 0;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      seen += 1;
      if (seen === digits) return i + 1;
    }
  }
  return value.length;
}
