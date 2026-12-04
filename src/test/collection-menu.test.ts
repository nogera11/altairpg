import { describe, expect, it } from "vitest";
import { collectionMenuBatch, collectionMenuClients } from "@/lib/collection-menu";

describe("Collection menu", () => {
  const clients = Array.from({ length: 25 }, (_, index) => ({ clienteId: `client-${index}` }));

  it("starts with ten clients and reveals ten more per scroll batch", () => {
    expect(collectionMenuBatch(clients, 1)).toEqual(clients.slice(0, 10));
    expect(collectionMenuBatch(clients, 2)).toEqual(clients.slice(0, 20));
    expect(collectionMenuBatch(clients, 3)).toEqual(clients);
  });

  it("lists a client only once even when they have multiple loans", () => {
    expect(collectionMenuClients([clients[0] ?? { clienteId: "fallback" }, ...clients])).toEqual(clients);
  });
});