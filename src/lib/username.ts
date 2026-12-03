const SYNTHETIC_DOMAIN = "@altair.local";

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ".")
    .replace(/[^a-z0-9._-]/g, "");
}

export function toAuthEmail(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (trimmed.includes("@")) return trimmed;
  const normalized = normalizeUsername(trimmed);
  return `${normalized}${SYNTHETIC_DOMAIN}`;
}

export function displayWorkerName(email: string): string {
  if (email.toLowerCase().endsWith(SYNTHETIC_DOMAIN)) {
    return email.slice(0, -SYNTHETIC_DOMAIN.length);
  }
  return email;
}