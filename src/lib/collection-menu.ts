export const COLLECTION_MENU_BATCH_SIZE = 10;

export function isCollectionMenuSwipe({ startX, startY, endX, endY, width, duration }: {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  width: number;
  duration: number;
}): boolean {
  const distance = startX - endX;
  return startX >= width - 48 && startX <= width && distance >= 60
    && Math.abs(endY - startY) <= distance / 2 && duration >= 0 && duration <= 800;
}

export function isCollectionMenuDismissSwipe({ startX, startY, endX, endY, duration }: {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  duration: number;
}): boolean {
  const distance = endX - startX;
  return distance >= 60 && Math.abs(endY - startY) <= distance / 2
    && duration >= 0 && duration <= 800;
}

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