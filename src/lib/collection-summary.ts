import { getLocalDateKey } from "@/lib/loans";

interface CollectionPayment {
  monto: number;
  created_at: string;
  cobrador_id: string | null;
}

interface CollectionGroup {
  id: string;
  total: number;
  count: number;
}

/** Both comparisons use the same seven local calendar days and visible payments. */
export function summarizeCollections(
  payments: CollectionPayment[],
  workerIds: string[],
  now: Date = new Date(),
) {
  const days = new Map<string, CollectionGroup>();
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const id = getLocalDateKey(day);
    days.set(id, { id, total: 0, count: 0 });
  }
  const workers = new Map<string, CollectionGroup>(
    workerIds.map((id) => [id, { id, total: 0, count: 0 }]),
  );
  for (const payment of payments) {
    const day = days.get(getLocalDateKey(new Date(payment.created_at)));
    if (!day) continue;
    const id = payment.cobrador_id ?? "unassigned";
    const worker = workers.get(id) ?? { id, total: 0, count: 0 };
    const amount = Number(payment.monto) || 0;
    day.total += amount;
    day.count += 1;
    worker.total += amount;
    worker.count += 1;
    workers.set(id, worker);
  }
  const roundGroup = (group: CollectionGroup) => ({
    ...group,
    total: Math.round(group.total * 100) / 100,
  });
  return {
    days: [...days.values()].map(roundGroup),
    workers: [...workers.values()].map(roundGroup).sort((a, b) => b.total - a.total || a.id.localeCompare(b.id)),
  };
}