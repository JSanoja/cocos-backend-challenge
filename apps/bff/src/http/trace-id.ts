import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export const TRACE_ID_HEADER = 'x-trace-id';

type TracedRequest = Request & { traceId?: string };

/** One traceId per HTTP request (coding-standards.md): response header + every RPC payload. */
export function traceIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const traceId = randomUUID();
  (req as TracedRequest).traceId = traceId;
  res.setHeader(TRACE_ID_HEADER, traceId);
  next();
}

/** The request's traceId; generated on the fly if the middleware did not run. */
export function traceIdOf(req: Request): string {
  const traced = req as TracedRequest;
  traced.traceId ??= randomUUID();
  return traced.traceId;
}
