import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { execFile } from "node:child_process";
import { X509Certificate } from "node:crypto";
import { access, readFile, statfs } from "node:fs/promises";
import os from "node:os";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { config } from "../config";
import { DatabaseService } from "../database/database.service";
import { RedisService } from "../redis/redis.service";

const execFileAsync = promisify(execFile);
const sampleIntervalMs = 10_000;
const maxSamples = 60;
const cacheTtlMs = 5_000;

interface CounterSample {
  at: number;
  rx: number;
  tx: number;
  cpuIdle: number;
  cpuTotal: number;
}

interface TrafficSample {
  at: string;
  rxBps: number;
  txBps: number;
}

interface ServiceState {
  id: string;
  label: string;
  status: "operational" | "degraded" | "standby" | "offline";
  detail: string;
  latencyMs: number | null;
}

interface CountRow {
  students: number;
  questions: number;
  attempts: number;
  chartRecords: number;
  videoProgress: number;
  announcements: number;
}

@Injectable()
export class StatusService implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | undefined;
  private lastCounters: CounterSample | null = null;
  private trafficSamples: TrafficSample[] = [];
  private interfaceName = "";
  private cpuPercent = 0;
  private sampling = false;
  private cachedAt = 0;
  private cachedValue: Awaited<ReturnType<StatusService["buildStatus"]>> | null =
    null;
  private inFlight: Promise<
    Awaited<ReturnType<StatusService["buildStatus"]>>
  > | null = null;
  private readonly apiStartedAt = new Date();

  constructor(
    private readonly database: DatabaseService,
    private readonly redis: RedisService
  ) {}

  onModuleInit() {
    void this.sample();
    this.timer = setInterval(() => void this.sample(), sampleIntervalMs);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  async getStatus() {
    if (this.cachedValue && Date.now() - this.cachedAt < cacheTtlMs) {
      return this.cachedValue;
    }
    if (!this.inFlight) {
      this.inFlight = this.buildStatus()
        .then((value) => {
          this.cachedValue = value;
          this.cachedAt = Date.now();
          return value;
        })
        .finally(() => {
          this.inFlight = null;
        });
    }
    return this.inFlight;
  }

  private async sample() {
    if (this.sampling) {
      return;
    }
    this.sampling = true;
    try {
      const [network, cpu] = await Promise.all([
        this.readNetworkCounters(),
        Promise.resolve(this.readCpuTotals())
      ]);
      const at = Date.now();
      if (this.lastCounters) {
        const seconds = Math.max(
          1,
          (at - this.lastCounters.at) / 1000
        );
        const rxBps = Math.max(
          0,
          network.rx - this.lastCounters.rx
        ) / seconds;
        const txBps = Math.max(
          0,
          network.tx - this.lastCounters.tx
        ) / seconds;
        const totalDelta = cpu.total - this.lastCounters.cpuTotal;
        const idleDelta = Math.max(0, cpu.idle - this.lastCounters.cpuIdle);
        this.cpuPercent =
          totalDelta > 0
            ? Math.round(
                Math.max(0, Math.min(1, 1 - idleDelta / totalDelta)) * 1000
              ) / 10
            : 0;
        this.trafficSamples.push({
          at: new Date(at).toISOString(),
          rxBps: Math.round(rxBps),
          txBps: Math.round(txBps)
        });
        if (this.trafficSamples.length > maxSamples) {
          this.trafficSamples = this.trafficSamples.slice(-maxSamples);
        }
      }
      this.lastCounters = {
        at,
        rx: network.rx,
        tx: network.tx,
        cpuIdle: cpu.idle,
        cpuTotal: cpu.total
      };
    } finally {
      this.sampling = false;
    }
  }

  private async readNetworkCounters() {
    try {
      const raw = await readFile("/proc/net/dev", "utf8");
      const candidates = Object.entries(os.networkInterfaces())
        .filter(([, addresses]) =>
          addresses?.some(
            (address) => !address.internal && address.family === "IPv4"
          )
        )
        .map(([name]) => name);
      if (!this.interfaceName) {
        this.interfaceName =
          candidates.find((name) => /^(eth|ens|enp)/.test(name)) ??
          candidates[0] ??
          "";
      }
      const line = raw
        .split("\n")
        .find((entry) => entry.trim().startsWith(`${this.interfaceName}:`));
      if (!line) {
        return { rx: 0, tx: 0 };
      }
      const fields = line.split(":")[1]?.trim().split(/\s+/) ?? [];
      return {
        rx: Number(fields[0] ?? 0),
        tx: Number(fields[8] ?? 0)
      };
    } catch {
      return { rx: 0, tx: 0 };
    }
  }

  private readCpuTotals() {
    return os.cpus().reduce(
      (total, cpu) => {
        const times = cpu.times;
        total.idle += times.idle;
        total.total +=
          times.user +
          times.nice +
          times.sys +
          times.idle +
          times.irq;
        return total;
      },
      { idle: 0, total: 0 }
    );
  }

  private async readDisk() {
    try {
      const stats = await statfs("/");
      const blockSize = Number(stats.bsize);
      const total = Number(stats.blocks) * blockSize;
      const free = Number(stats.bavail) * blockSize;
      return {
        totalBytes: total,
        freeBytes: free,
        usedBytes: Math.max(0, total - free),
        usedPercent: total
          ? Math.round(((total - free) / total) * 1000) / 10
          : 0
      };
    } catch {
      return null;
    }
  }

  private async readGitInfo() {
    try {
      const repoRoot = resolve(process.cwd(), "..");
      const { stdout } = await execFileAsync(
        "git",
        ["-C", repoRoot, "show", "-s", "--format=%h%n%cs%n%s", "HEAD"],
        { timeout: 2_500 }
      );
      const [commit, date, title] = stdout.trim().split("\n");
      return {
        commit,
        date,
        title
      };
    } catch {
      return null;
    }
  }

  private async readCertificates() {
    const candidates = [
      {
        label: "域名证书",
        host: "microecon.cc.cd",
        path: "/etc/nginx/certs/microecon.cc.cd/fullchain.pem"
      },
      {
        label: "IP 证书",
        host: "115.29.188.27",
        path: "/etc/letsencrypt/live/115.29.188.27/fullchain.pem"
      }
    ];
    const results = await Promise.all(
      candidates.map(async (item) => {
        try {
          const pem = await readFile(item.path, "utf8");
          const certificate = new X509Certificate(pem);
          const expiresAt = new Date(certificate.validTo);
          const daysRemaining = Math.ceil(
            (expiresAt.getTime() - Date.now()) / 86_400_000
          );
          return {
            label: item.label,
            host: item.host,
            expiresAt: expiresAt.toISOString(),
            daysRemaining,
            issuer:
              certificate.issuer
                .split("\n")
                .find((line) => line.startsWith("O="))
                ?.slice(2) ?? "Unknown",
            status:
              daysRemaining < 0
                ? "expired"
                : daysRemaining <= 14
                  ? "expiring"
                  : "valid"
          };
        } catch {
          return null;
        }
      })
    );
    return results.filter(
      (item): item is NonNullable<typeof item> => Boolean(item)
    );
  }

  private async nginxActive() {
    try {
      const { stdout } = await execFileAsync(
        "systemctl",
        ["is-active", "nginx"],
        { timeout: 1_500 }
      );
      return stdout.trim() === "active";
    } catch {
      return false;
    }
  }

  private async mediaAvailable() {
    try {
      await access("/srv/microeconomics-media/videos");
      return true;
    } catch {
      return false;
    }
  }

  private async buildStatus() {
    const databaseStartedAt = performance.now();
    let counts: CountRow | null = null;
    try {
      counts = await this.database.one<CountRow>(
        `SELECT
           (SELECT count(*)::int FROM users
            WHERE role = 'student' AND status <> 'deleted') AS students,
           (SELECT count(*)::int FROM questions
            WHERE status = 'published') AS questions,
           (SELECT count(*)::int FROM attempts) AS attempts,
           (SELECT count(*)::int FROM chart_records) AS "chartRecords",
           (SELECT count(*)::int FROM video_progress) AS "videoProgress",
           (SELECT count(*)::int FROM announcements) AS announcements`
      );
    } catch {
      counts = null;
    }
    const databaseLatencyMs = Math.round(
      performance.now() - databaseStartedAt
    );
    const [redisHealth, nginx, media, certificates, deployment] =
      await Promise.all([
        this.redis.health(),
        this.nginxActive(),
        this.mediaAvailable(),
        this.readCertificates(),
        this.readGitInfo()
      ]);
    const databaseOnline = counts !== null;
    const services: ServiceState[] = [
      {
        id: "web",
        label: "Web 入口",
        status: nginx ? "operational" : "offline",
        detail: nginx ? "Nginx TLS 与反向代理正常" : "Nginx 状态异常",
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
        status: databaseOnline ? "operational" : "offline",
        detail: databaseOnline ? "主数据存储正常" : "数据库查询失败",
        latencyMs: databaseLatencyMs
      },
      {
        id: "redis",
        label: "Redis",
        status: redisHealth.online ? "operational" : "degraded",
        detail: redisHealth.online ? "缓存与限流正常" : "已回退到进程内缓存",
        latencyMs: redisHealth.latencyMs
      },
      {
        id: "media",
        label: "课程视频",
        status: media ? "operational" : "offline",
        detail: media ? "MP4 媒体目录可读" : "媒体目录不可用",
        latencyMs: null
      },
      {
        id: "ai",
        label: "AI 服务",
        status: config.aiEnabled ? "operational" : "standby",
        detail: config.aiEnabled
          ? `${config.deepseekModel} 已启用`
          : "AI 功能未启用",
        latencyMs: null
      }
    ];
    const memoryTotal = os.totalmem();
    const memoryFree = os.freemem();
    const disk = await this.readDisk();
    const rx = this.lastCounters?.rx ?? 0;
    const tx = this.lastCounters?.tx ?? 0;
    const latestTraffic = this.trafficSamples.at(-1);
    const certificateHealthy =
      certificates.length > 0 &&
      certificates.every((certificate) => certificate.status !== "expired");
    return {
      generatedAt: new Date().toISOString(),
      overallStatus:
        databaseOnline &&
        redisHealth.online &&
        nginx &&
        media &&
        certificateHealthy
          ? "operational"
          : "degraded",
      site: {
        name: "微观经济学学习工作台",
        domain: "microecon.cc.cd",
        ip: "115.29.188.27",
        environment: process.env.NODE_ENV ?? "development"
      },
      uptime: {
        serverSeconds: Math.round(os.uptime()),
        apiSeconds: Math.round(process.uptime()),
        apiStartedAt: this.apiStartedAt.toISOString()
      },
      system: {
        platform: os.platform(),
        release: os.release(),
        nodeVersion: process.version,
        cpuCount: os.cpus().length,
        cpuUsagePercent: this.cpuPercent,
        loadAverage: os.loadavg().map(
          (value) => Math.round(value * 100) / 100
        ),
        memory: {
          totalBytes: memoryTotal,
          freeBytes: memoryFree,
          usedBytes: memoryTotal - memoryFree,
          usedPercent:
            memoryTotal > 0
              ? Math.round(
                  ((memoryTotal - memoryFree) / memoryTotal) * 1000
                ) / 10
              : 0
        },
        disk
      },
      network: {
        interface: this.interfaceName || "unknown",
        receivedBytes: rx,
        transmittedBytes: tx,
        currentRxBps: latestTraffic?.rxBps ?? 0,
        currentTxBps: latestTraffic?.txBps ?? 0,
        samples: this.trafficSamples
      },
      services,
      data: {
        students: counts?.students ?? 0,
        questions: counts?.questions ?? 0,
        attempts: counts?.attempts ?? 0,
        chartRecords: counts?.chartRecords ?? 0,
        videoProgress: counts?.videoProgress ?? 0,
        announcements: counts?.announcements ?? 0
      },
      certificates,
      deployment
    };
  }
}
