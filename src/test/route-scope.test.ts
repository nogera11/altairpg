import { describe, expect, it } from "vitest";
import { resolveRouteWorker } from "@/lib/route-scope";

describe("Route worker selection", () => {
  it("keeps a collector on their own clients regardless of selection", () => {
    expect(resolveRouteWorker("cobrador", "cobrador-ana", "cobrador-luis", [{ userId: "cobrador-luis" }])).toBe("cobrador-ana");
  });
  it("allows an administrator to select one worker from their team", () => {
    expect(resolveRouteWorker("admin", "admin-general", "cobrador-luis", [{ userId: "cobrador-ana" }, { userId: "cobrador-luis" }])).toBe("cobrador-luis");
  });
  it("allows route administrators to select their managed worker", () => {
    expect(resolveRouteWorker("admin_ruta", "admin-ruta-norte", "cobrador-ana", [{ userId: "cobrador-ana" }])).toBe("cobrador-ana");
  });
  it("rejects a route outside the route administrator's managed team", () => {
    expect(resolveRouteWorker("admin_ruta", "admin-ruta-norte", "cobrador-sur", [{ userId: "cobrador-ana" }])).toBeNull();
  });
  it("does not combine routes before a manager chooses one", () => {
    expect(resolveRouteWorker("admin", "admin-general", "", [{ userId: "cobrador-ana" }])).toBeNull();
  });
  it("waits until the role has loaded", () => {
    expect(resolveRouteWorker(undefined, "admin-general", "cobrador-ana", [{ userId: "cobrador-ana" }])).toBeNull();
  });
});