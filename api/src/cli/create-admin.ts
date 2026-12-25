import { randomBytes } from "node:crypto";
import { hash as argonHash, argon2id } from "argon2";
import { Pool } from "pg";

async function main() {
  const username = process.argv[2];
  const password = process.argv[3];
  const displayName = process.argv[4] ?? "课程管理员";
  if (!username || !password) {
    console.error(
      "Usage: npm run create-admin -- <username> <password> [displayName]"
    );
    process.exit(1);
  }
  if (password.length < 10) {
    console.error("Password must be at least 10 characters.");
    process.exit(1);
  }

  const pool = new Pool({
    connectionString:
      process.env.DATABASE_URL ??
      "postgresql://microecon:microecon@127.0.0.1:5432/microecon"
  });
  const passwordHash = await argonHash(password, {
    type: argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1
  });
  const recoveryCode = randomBytes(9)
    .toString("base64url")
    .toUpperCase()
    .replace(/(.{4})(?=.)/g, "$1-")
    .slice(0, 14);
  const recoveryHash = await argonHash(recoveryCode, {
    type: argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1
  });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query<{ id: string }>(
      "SELECT id FROM users WHERE lower(username) = lower($1)",
      [username]
    );
    let userId = existing.rows[0]?.id;
    if (userId) {
      await client.query(
        `UPDATE users
         SET password_hash = $2, role = 'admin', status = 'active',
             recovery_code_hash = $3, updated_at = now()
         WHERE id = $1`,
        [userId, passwordHash, recoveryHash]
      );
      await client.query(
        `UPDATE profiles SET display_name = $2, updated_at = now()
         WHERE user_id = $1`,
        [userId, displayName]
      );
    } else {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO users (
          username, password_hash, role, status, recovery_code_hash,
          consent_version, consented_at
        ) VALUES ($1,$2,'admin','active',$3,'admin-cli',now())
        RETURNING id`,
        [username, passwordHash, recoveryHash]
      );
      userId = inserted.rows[0].id;
      await client.query(
        `INSERT INTO profiles (user_id, display_name, class_name)
         VALUES ($1,$2,'')`,
        [userId, displayName]
      );
    }
    await client.query("COMMIT");
    console.log(`Admin ready: ${username}`);
    console.log(`Recovery code: ${recoveryCode}`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

void main();
