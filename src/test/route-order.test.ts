import { describe, expect, it } from "vitest";
import { moveRouteItem, orderRouteItems, readStoredRouteOrders, routeOrderStorageKey, storeRouteOrder } from "@/lib/route-order";

describe("Manual client order", () => {
  const items = [{ id: "ana" }, { id: "luis" }, { id: "rosa" }];
  it("moves a client down to the dropped position", () => {
    expect(moveRouteItem(items, "ana", "rosa").map((item) => item.id)).toEqual(["luis", "rosa", "ana"]);
    expect(items.map((item) => item.id)).toEqual(["ana", "luis", "rosa"]);
  });
  it("moves a client up to the dropped position", () => {
    expect(moveRouteItem(items, "rosa", "ana").map((item) => item.id)).toEqual(["rosa", "ana", "luis"]);
  });
  it("preserves manual order after payment removes a client and a new client appears", () => {
    expect(orderRouteItems([{ id: "ana" }, { id: "rosa" }, { id: "nuevo" }], ["rosa", "luis", "ana"])
      .map((item) => item.id)).toEqual(["rosa", "ana", "nuevo"]);
  });
  it("does not change the order when a drag has no valid target", () => {
    expect(moveRouteItem(items, "ana", "missing")).toEqual(items);
  });
});

describe("Stored manual client order", () => {
  it("keeps the arranged order for a route after saving it", () => {
    window.localStorage.clear();
    storeRouteOrder("user-1", "worker-a", ["rosa", "ana"]);
    expect(readStoredRouteOrders("user-1")).toEqual({ "worker-a": ["rosa", "ana"] });
  });

  it("saves each route separately and overwrites only the moved one", () => {
    window.localStorage.clear();
    storeRouteOrder("user-1", "worker-a", ["ana"]);
    storeRouteOrder("user-1", "worker-b", ["luis", "rosa"]);
    storeRouteOrder("user-1", "worker-a", ["rosa", "ana"]);
    expect(readStoredRouteOrders("user-1")).toEqual({
      "worker-a": ["rosa", "ana"],
      "worker-b": ["luis", "rosa"],
    });
  });

  it("does not share the order between users", () => {
    window.localStorage.clear();
    storeRouteOrder("user-1", "worker-a", ["ana"]);
    expect(readStoredRouteOrders("user-2")).toEqual({});
  });

  it("ignores corrupt stored data", () => {
    window.localStorage.clear();
    window.localStorage.setItem(routeOrderStorageKey("user-1"), "not json");
    expect(readStoredRouteOrders("user-1")).toEqual({});
  });

  it("drops stored entries that are not text ids", () => {
    window.localStorage.clear();
    window.localStorage.setItem(routeOrderStorageKey("user-1"), JSON.stringify({ "worker-a": ["ana", 5, null] }));
    expect(readStoredRouteOrders("user-1")).toEqual({ "worker-a": ["ana"] });
  });

  it("returns nothing when there is no signed-in user", () => {
    expect(readStoredRouteOrders("")).toEqual({});
  });
});