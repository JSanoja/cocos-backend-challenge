import { type Observable, of, throwError } from 'rxjs';

type Handler = (payload: Record<string, unknown>) => Observable<unknown>;

/** Stands in for the TCP ClientProxy: answers by pattern and records every call. */
export class FakeCoreApiClient {
  readonly calls: { pattern: string; payload: Record<string, unknown> }[] = [];
  private readonly handlers = new Map<string, Handler>();

  on(pattern: string, handler: Handler): this {
    this.handlers.set(pattern, handler);
    return this;
  }

  send(pattern: string, payload: Record<string, unknown>): Observable<unknown> {
    this.calls.push({ pattern, payload });
    const handler = this.handlers.get(pattern);
    return handler ? handler(payload) : throwError(() => new Error(`no fake for ${pattern}`));
  }

  connect(): Promise<void> {
    return Promise.resolve();
  }

  close(): void {}
}

export const reply = (value: unknown) => () => of(value);
export const rpcError =
  (code: string, message = code) =>
  () =>
    throwError(() => ({ code, message }));
