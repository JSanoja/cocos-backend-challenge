/** A row of `users`. Both columns are nullable in the existing schema. */
export interface User {
  readonly id: number;
  readonly email: string | null;
  readonly accountNumber: string | null;
}
