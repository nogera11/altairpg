import { describe, expect, it } from "vitest";
import { collectionMenuBatch, collectionMenuClients, isCollectionMenuDismissSwipe, isCollectionMenuSwipe } from "@/lib/collection-menu";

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

describe("Right-edge collection menu swipe", () => {
  const swipe = { startX: 385, startY: 400, endX: 250, endY: 410, width: 390, duration: 250 };

  it("opens when swiping from the right edge towards the left", () => {
    expect(isCollectionMenuSwipe(swipe)).toBe(true);
  });

  it("does not open on a swipe towards the right", () => {
    expect(isCollectionMenuSwipe({ ...swipe, endX: 389 })).toBe(false);
  });

  it("does not open during vertical scrolling", () => {
    expect(isCollectionMenuSwipe({ ...swipe, endY: 650 })).toBe(false);
  });

  it("leaves swipes away from the edge alone", () => {
    expect(isCollectionMenuSwipe({ ...swipe, startX: 300, endX: 150 })).toBe(false);
  });

  it("does not treat a long press as a swipe", () => {
    expect(isCollectionMenuSwipe({ ...swipe, duration: 1200 })).toBe(false);
  });
});

describe("Right-swipe collection menu dismiss", () => {
  const swipe = { startX: 120, startY: 400, endX: 260, endY: 412, duration: 220 };

  it("closes when swiping towards the right", () => {
    expect(isCollectionMenuDismissSwipe(swipe)).toBe(true);
  });

  it("does not close on a swipe towards the left", () => {
    expect(isCollectionMenuDismissSwipe({ ...swipe, startX: 260, endX: 120 })).toBe(false);
  });

  it("does not close during vertical scrolling", () => {
    expect(isCollectionMenuDismissSwipe({ ...swipe, endY: 690 })).toBe(false);
  });

  it("does not close on a short drag", () => {
    expect(isCollectionMenuDismissSwipe({ ...swipe, endX: 160 })).toBe(false);
  });

  it("does not treat a long press as a dismiss swipe", () => {
    expect(isCollectionMenuDismissSwipe({ ...swipe, duration: 1400 })).toBe(false);
  });
});