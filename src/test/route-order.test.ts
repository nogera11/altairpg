import { describe, expect, it } from "vitest";
import { moveRouteItem, orderRouteItems } from "@/lib/route-order";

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