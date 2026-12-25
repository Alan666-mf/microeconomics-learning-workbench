import {
  Injectable,
  OnModuleDestroy
} from "@nestjs/common";
import Redis from "ioredis";
import { config } from "../config";

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

const maxMemoryEntries = 5_000;
const sweepIntervalMs = 60_000;

@Injectable()
export class RedisService implements OnModuleDestroy {
  private client: Redis | null = null;
  private memory = new Map<string, MemoryEntry>();
  private sweepTimer: ReturnType<typeof setInterval>;

  constructor() {
    try {
      this.client = new Redis(config.redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        retryStrategy(times) {
          return Math.min(times * 1000, 15_000);
        }
      });
      this.client.on("error", () => {
        // Keep client instance alive so ioredis can auto-reconnect cleanly.
      });
      this.client.connect().catch(() => undefined);
    } catch {
      this.client = null;
    }
    this.sweepTimer = setInterval(() => this.sweepMemory(), sweepIntervalMs);
    this.sweepTimer.unref();
  }

  async onModuleDestroy() {
    clearInterval(this.sweepTimer);
    if (this.client) {
      try {
        await this.client.quit();
      } catch {
        this.client.disconnect();
      }
    }
  }

  async get(key: string): Promise<string | null> {
    if (this.client?.status === "ready") {
      try {
        return await this.client.get(key);
      } catch {
        return this.memoryGet(key);
      }
    }
    return this.memoryGet(key);
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    if (this.client?.status === "ready") {
      try {
        await this.client.set(key, value, "EX", ttlSeconds);
        return;
      } catch {
        // Fall through to bounded in-memory cache while Redis reconnects.
      }
    }
    this.memorySet(key, value, Date.now() + ttlSeconds * 1000);
  }

  async delete(key: string): Promise<void> {
    if (this.client?.status === "ready") {
      try {
        await this.client.del(key);
        return;
      } catch {
        // Fall through to memory cleanup.
      }
    }
    this.memory.delete(key);
  }

  async increment(key: string, ttlSeconds: number): Promise<number> {
    if (this.client?.status === "ready") {
      try {
        const next = await this.client.incr(key);
        if (next === 1) {
          await this.client.expire(key, ttlSeconds);
        }
        return next;
      } catch {
        // Fall through to bounded in-memory counter while Redis reconnects.
      }
    }
    const now = Date.now();
    const current = this.memory.get(key);
    const alive = Boolean(current && current.expiresAt > now);
    const next = alive ? Number(current!.value) + 1 : 1;
    const expiresAt = alive ? current!.expiresAt : now + ttlSeconds * 1000;
    this.memorySet(key, String(next), expiresAt);
    return next;
  }

  async health(): Promise<{
    online: boolean;
    backend: "redis" | "memory";
    latencyMs: number;
  }> {
    const startedAt = performance.now();
    if (this.client?.status === "ready") {
      try {
        await this.client.ping();
        return {
          online: true,
          backend: "redis",
          latencyMs: Math.round(performance.now() - startedAt)
        };
      } catch {
        // Report degraded memory fallback until reconnect succeeds.
      }
    }
    return {
      online: false,
      backend: "memory",
      latencyMs: Math.round(performance.now() - startedAt)
    };
  }

  private memoryGet(key: string): string | null {
    const entry = this.memory.get(key);
    if (!entry) {
      return null;
    }
    if (entry.expiresAt <= Date.now()) {
      this.memory.delete(key);
      return null;
    }
    return entry.value;
  }

  private memorySet(key: string, value: string, expiresAt: number) {
    if (this.memory.size >= maxMemoryEntries) {
      this.sweepMemory();
      if (this.memory.size >= maxMemoryEntries) {
        const oldestKey = this.memory.keys().next().value;
        if (oldestKey !== undefined) {
          this.memory.delete(oldestKey);
        }
      }
    }
    this.memory.set(key, { value, expiresAt });
  }

  private sweepMemory() {
    const now = Date.now();
    for (const [key, entry] of this.memory.entries()) {
      if (entry.expiresAt <= now) {
        this.memory.delete(key);
      }
    }
  }
}
