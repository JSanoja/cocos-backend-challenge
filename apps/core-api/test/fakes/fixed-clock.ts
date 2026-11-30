import type { Clock } from '../../src/shared/application/clock';

export class FixedClock implements Clock {
  constructor(private readonly instant = new Date('2026-11-30T15:00:00.000Z')) {}

  now(): Date {
    return new Date(this.instant);
  }
}
