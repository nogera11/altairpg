/** Matches the existing new-loan form default and the database guard. */
export const DEFAULT_LOAN_INTEREST = 20;

export function canEditLoanInterest(role: string | undefined): boolean {
  return role === "admin_ruta";
}

export function resolveLoanInterest(role: string | undefined, requested: number): number {
  return canEditLoanInterest(role) ? requested : DEFAULT_LOAN_INTEREST;
}