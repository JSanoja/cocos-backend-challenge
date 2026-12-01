export type ServiceStatus = 'up' | 'down';

export interface HealthPingResponse {
  /** core-api answered over TCP. */
  status: ServiceStatus;
  /** `SELECT 1` against PostgreSQL. */
  db: ServiceStatus;
}
