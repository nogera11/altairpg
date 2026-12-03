import { describe, expect, it } from "vitest";
import { isValidIdentificationDataUrl, validateIdentification, IDENTIFICATION_MAX_BYTES, parseIdentificationResult } from "@/lib/identification";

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
  it("accepts valid image data URLs and rejects invalid ones", () => {
    expect(isValidIdentificationDataUrl("data:image/jpeg;base64,/9j/4AAQ")).toBe(true);
    expect(isValidIdentificationDataUrl("data:image/png;base64,iVBORw0KGgo=")).toBe(true);
    expect(isValidIdentificationDataUrl("data:application/pdf;base64,JVBERi0=")).toBe(false);
    expect(isValidIdentificationDataUrl("https://example.com/id.jpg")).toBe(false);
  });
});

describe("Credential data extraction", () => {
  const today = new Date(2026, 11, 3);
  it("returns the full name and birth date for form filling", () => {
    expect(parseIdentificationResult(JSON.stringify({ nombre: " María López García ", fecha_nacimiento: "1990-04-23", direccion: " Calle 10 " }), today))
      .toEqual({ nombre: "María López García", fecha_nacimiento: "1990-04-23", direccion: "Calle 10" });
  });
  it("leaves unreadable birth dates empty without inventing them", () => {
    expect(parseIdentificationResult('{"nombre":"María López García","fecha_nacimiento":""}', today).fecha_nacimiento).toBe("");
  });
  it("does not fill nonexistent or future birth dates", () => {
    for (const fecha_nacimiento of ["1990-02-30", "2027-01-01", "23/04/1990"]) {
      expect(parseIdentificationResult(JSON.stringify({ fecha_nacimiento }), today).fecha_nacimiento).toBe("");
    }
  });
});