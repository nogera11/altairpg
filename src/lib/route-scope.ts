/** UI selection only; database policies remain the authorization boundary. */
export function resolveRouteWorker(
  role: string | undefined,
  userId: string,
  selectedWorkerId: string,
  allowedWorkers: ReadonlyArray<{ userId: string }>,
): string | null {
  if (role === "cobrador") return userId;
  if (role !== "admin" && role !== "admin_ruta") return null;
  return allowedWorkers.some((worker) => worker.userId === selectedWorkerId)
    ? selectedWorkerId
    : null;
}