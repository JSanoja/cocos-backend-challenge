/**
 * Codes the domain can raise. They are deliberately declared here and NOT imported
 * from `@app/contracts` (domain/ is transport-agnostic, architecture.md). The RPC
 * filter maps each one to a contract code; that mapping is a
 * `Record<DomainErrorCode, ErrorCode>`, so a code without a contract counterpart
 * fails to compile (ADR-015).
 */
export type DomainErrorCode =
  | 'VALIDATION_ERROR'
  | 'USER_NOT_FOUND'
  | 'INSTRUMENT_NOT_FOUND'
  | 'ORDER_NOT_FOUND'
  | 'ORDER_NOT_CANCELLABLE';

export class DomainError extends Error {
  constructor(
    readonly code: DomainErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}
