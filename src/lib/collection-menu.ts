export const COLLECTION_MENU_BATCH_SIZE = 10;

export function collectionMenuClients<T extends { clienteId: string }>(items: readonly T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.clienteId)) return false;
    seen.add(item.clienteId);
    return true;
  });
}

export function collectionMenuBatch<T>(items: readonly T[], batches: number): T[] {
  return items.slice(0, Math.max(1, batches) * COLLECTION_MENU_BATCH_SIZE);
}