/** Port: current time. Orders are stamped by the server (A-10); tests use a fixed clock. */
export interface Clock {
  now(): Date;
}

export const CLOCK = Symbol('CLOCK');
