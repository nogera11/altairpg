import { describe, expect, it } from "vitest";
import { canEditLoanInterest, resolveLoanInterest } from "@/lib/loan-interest";

describe("Only route administrators can change new-loan interest", () => {
  it("allows admin_ruta to choose the interest", () => {
    expect(canEditLoanInterest("admin_ruta")).toBe(true);
    expect(resolveLoanInterest("admin_ruta", 15)).toBe(15);
    expect(resolveLoanInterest("admin_ruta", 0)).toBe(0);
  });
  it("prevents collectors from overriding the existing 20 percent default", () => {
    expect(canEditLoanInterest("cobrador")).toBe(false);
    expect(resolveLoanInterest("cobrador", 15)).toBe(20);
  });
  it("also prevents the general administrator from changing interest", () => {
    expect(canEditLoanInterest("admin")).toBe(false);
    expect(resolveLoanInterest("admin", 30)).toBe(20);
  });
  it("does not allow edits before permissions are known", () => {
    expect(canEditLoanInterest(undefined)).toBe(false);
    expect(resolveLoanInterest(undefined, 0)).toBe(20);
  });
});