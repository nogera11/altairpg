import { arrayMove } from "@dnd-kit/sortable";

export function orderRouteItems<T extends { id: string }>(items: readonly T[], order: readonly string[]): T[] {
  const ranks = new Map(order.map((id, index) => [id, index]));
  return [...items].sort((a, b) => (ranks.get(a.id) ?? order.length) - (ranks.get(b.id) ?? order.length));
}

export function moveRouteItem<T extends { id: string }>(items: readonly T[], activeId: string, overId: string): T[] {
  const from = items.findIndex((item) => item.id === activeId);
  const to = items.findIndex((item) => item.id === overId);
  if (from < 0 || to < 0 || from === to) return [...items];
  return arrayMove([...items], from, to);
}

const ROUTE_ORDER_PREFIX = "altair:route-order:";

export function routeOrderStorageKey(userId: string): string {
  return `${ROUTE_ORDER_PREFIX}${userId}`;
}

export function readStoredRouteOrders(userId: string): Record<string, string[]> {
  if (typeof window === "undefined" || !userId) return {};
  try {
    const raw = window.localStorage.getItem(routeOrderStorageKey(userId));
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const orders: Record<string, string[]> = {};
    for (const [workerId, ids] of Object.entries(parsed)) {
      if (Array.isArray(ids)) orders[workerId] = ids.filter((id): id is string => typeof id === "string");
    }
    return orders;
  } catch {
    return {};
  }
}

export function storeRouteOrder(userId: string, workerId: string, ids: readonly string[]): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    const orders = readStoredRouteOrders(userId);
    orders[workerId] = [...ids];
    window.localStorage.setItem(routeOrderStorageKey(userId), JSON.stringify(orders));
  } catch {
    // Storage is full or blocked: the order still lives in memory for this session.
  }
}