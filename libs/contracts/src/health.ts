export type ServiceStatus = 'up' | 'down';

export interface HealthPingResponse {
  status: ServiceStatus;
}
