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
