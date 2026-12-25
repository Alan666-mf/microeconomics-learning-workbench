const now = Date.now();

export const statusFixture = {
  generatedAt: new Date(now).toISOString(),
  overallStatus: "operational",
  site: {
    name: "微观经济学学习工作台",
    domain: "microecon.cc.cd",
    ip: "115.29.188.27",
    environment: "production"
  },
  uptime: {
    serverSeconds: 428_400,
    apiSeconds: 86_400,
    apiStartedAt: new Date(now - 86_400_000).toISOString()
  },
  system: {
    platform: "linux",
    release: "5.15.0",
    nodeVersion: "v24.14.0",
    cpuCount: 2,
    cpuUsagePercent: 18.6,
    loadAverage: [0.42, 0.35, 0.31],
    memory: {
      totalBytes: 4 * 1024 * 1024 * 1024,
      freeBytes: 2.4 * 1024 * 1024 * 1024,
      usedBytes: 1.6 * 1024 * 1024 * 1024,
      usedPercent: 40
    },
    disk: {
      totalBytes: 40 * 1024 * 1024 * 1024,
      freeBytes: 22 * 1024 * 1024 * 1024,
      usedBytes: 18 * 1024 * 1024 * 1024,
      usedPercent: 45
    }
  },
  network: {
    interface: "eth0",
    receivedBytes: 8.8 * 1024 * 1024 * 1024,
    transmittedBytes: 32 * 1024 * 1024 * 1024,
    currentRxBps: 1_248_000,
    currentTxBps: 3_460_000,
    samples: Array.from({ length: 24 }, (_, index) => ({
      at: new Date(now - (23 - index) * 10_000).toISOString(),
      rxBps: Math.round(600_000 + Math.sin(index / 3) * 380_000 + index * 12_000),
      txBps: Math.round(1_500_000 + Math.cos(index / 4) * 900_000 + index * 18_000)
    }))
  },
  services: [
    {
      id: "web",
      label: "Web 入口",
      status: "operational",
      detail: "Nginx TLS 与反向代理正常",
      latencyMs: null
    },
    {
      id: "api",
      label: "应用 API",
      status: "operational",
      detail: "NestJS 运行时",
      latencyMs: null
    },
    {
      id: "postgresql",
      label: "PostgreSQL",
      status: "operational",
      detail: "主数据存储正常",
      latencyMs: 4
    },
    {
      id: "redis",
      label: "Redis",
      status: "operational",
      detail: "缓存与限流正常",
      latencyMs: 2
    },
    {
      id: "media",
      label: "课程视频",
      status: "operational",
      detail: "MP4 媒体目录可读",
      latencyMs: null
    },
    {
      id: "ai",
      label: "AI 服务",
      status: "operational",
      detail: "deepseek-chat 已启用",
      latencyMs: null
    }
  ],
  data: {
    students: 24,
    questions: 279,
    attempts: 168,
    chartRecords: 82,
    videoProgress: 46,
    announcements: 3
  },
  certificates: [
    {
      label: "域名证书",
      host: "microecon.cc.cd",
      expiresAt: new Date(now + 80 * 86_400_000).toISOString(),
      daysRemaining: 80,
      issuer: "Let's Encrypt",
      status: "valid"
    },
    {
      label: "IP 证书",
      host: "115.29.188.27",
      expiresAt: new Date(now + 5 * 86_400_000).toISOString(),
      daysRemaining: 5,
      issuer: "Let's Encrypt",
      status: "expiring"
    }
  ],
  deployment: {
    commit: "adee183",
    date: "2026-11-20",
    title: "feat: add verified domain entrypoint"
  }
};
