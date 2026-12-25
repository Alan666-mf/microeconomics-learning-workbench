import {
  Injectable,
  OnModuleDestroy,
  OnModuleInit
} from "@nestjs/common";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  Pool,
  type PoolClient,
  type QueryResultRow
} from "pg";
import { config } from "../config";

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private pool = new Pool({
    connectionString: config.databaseUrl,
    max: 12,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000
  });

  async onModuleInit() {
    await this.runMigrations();
  }

  async onModuleDestroy() {
    await this.pool.end();
  }

  async query<T extends QueryResultRow>(
    text: string,
    values: unknown[] = []
  ): Promise<T[]> {
    const result = await this.pool.query<T>(text, values);
    return result.rows;
  }

  async one<T extends QueryResultRow>(
    text: string,
    values: unknown[] = []
  ): Promise<T | null> {
    const rows = await this.query<T>(text, values);
    return rows[0] ?? null;
  }

  async transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await callback(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private async runMigrations() {
    const files = (await readdir(config.migrationsDir))
      .filter((file) => file.endsWith(".sql"))
      .sort();
    await this.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
        name text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )`
    );
    const applied = new Set(
      (
        await this.query<{ name: string }>(
          "SELECT name FROM schema_migrations"
        )
      ).map((row) => row.name)
    );
    for (const file of files) {
      if (applied.has(file)) {
        continue;
      }
      const sql = await readFile(join(config.migrationsDir, file), "utf8");
      await this.transaction(async (client) => {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (name) VALUES ($1)",
          [file]
        );
      });
    }
  }
}
