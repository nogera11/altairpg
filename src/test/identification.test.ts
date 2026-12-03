import { describe, expect, it } from "vitest";
import { validateIdentification, IDENTIFICATION_MAX_BYTES } from "@/lib/identification";

describe("Identification photo validation", () => {
  it("accepts camera JPEG photos", () => {
    expect(validateIdentification({ type: "image/jpeg", size: 1000 })).toBeNull();
  });
  it("rejects non-image documents", () => {
    expect(validateIdentification({ type: "application/pdf", size: 1000 })).not.toBeNull();
  });
  it("accepts 10 MB and rejects larger photos", () => {
    expect(validateIdentification({ type: "image/png", size: IDENTIFICATION_MAX_BYTES })).toBeNull();
    expect(validateIdentification({ type: "image/png", size: IDENTIFICATION_MAX_BYTES + 1 })).not.toBeNull();
  });
  it("rejects empty photos", () => {
    expect(validateIdentification({ type: "image/jpeg", size: 0 })).not.toBeNull();
  });
});