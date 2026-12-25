export type OverallStatus = "operational" | "degraded";

export type ServiceStatus =
  | "operational"
  | "degraded"
  | "standby"
  | "offline";

export interface StatusServiceItem {
  id: string;
  label: string;
  status: ServiceStatus;
  detail: string;
  latencyMs: number | null;
}

export interface TrafficSample {
  at: string;
  rxBps: number;
  txBps: number;
}

export interface StatusCertificate {
  label: string;
  host: string;
  expiresAt: string;
  daysRemaining: number;
  issuer: string;
  status: "valid" | "expiring" | "expired";
}

export interface SiteStatus {
  generatedAt: string;
  overallStatus: OverallStatus;
  site: {
    name: string;
    domain: string;
    ip: string;
    environment: string;
  };
  uptime: {
    serverSeconds: number;
    apiSeconds: number;
    apiStartedAt: string;
  };
  system: {
    platform: string;
    release: string;
    nodeVersion: string;
    cpuCount: number;
    cpuUsagePercent: number;
    loadAverage: number[];
    memory: {
      totalBytes: number;
      freeBytes: number;
      usedBytes: number;
      usedPercent: number;
    };
    disk: {
      totalBytes: number;
      freeBytes: number;
      usedBytes: number;
      usedPercent: number;
    } | null;
  };
  network: {
    interface: string;
    receivedBytes: number;
    transmittedBytes: number;
    currentRxBps: number;
    currentTxBps: number;
    samples: TrafficSample[];
  };
  services: StatusServiceItem[];
  data: {
    students: number;
    questions: number;
    attempts: number;
    chartRecords: number;
    videoProgress: number;
    announcements: number;
  };
  certificates: StatusCertificate[];
  deployment: {
    commit: string;
    date: string;
    title: string;
  } | null;
}
