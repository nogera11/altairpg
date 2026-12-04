export function renewalClientSearch(search: Record<string, unknown>): { cliente?: string } {
  const cliente = search["cliente"];
  return typeof cliente === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cliente)
    ? { cliente }
    : {};
}

export function canRenewCredit(status: string, clientId: string): boolean {
  return status === "liquidado" && Boolean(clientId);
}