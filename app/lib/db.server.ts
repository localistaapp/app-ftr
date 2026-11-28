import pg from "pg";

import { env } from "./env.server";

/*
 * One Postgres connection pool for the server process. The database is shared
 * with Slimcrust, so the pool stays small. In development the pool is kept on
 * globalThis, because Vite reloads server modules on every edit and would
 * otherwise open a new pool each time.
 */

const globalForDb = globalThis as typeof globalThis & { __fortePool?: pg.Pool };

function isLocalHost(connectionString: string) {
  const host = new URL(connectionString).hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

export function db(): pg.Pool {
  if (!globalForDb.__fortePool) {
    const connectionString = env.databaseUrl;
    globalForDb.__fortePool = new pg.Pool({
      connectionString,
      // Remote databases (Render) require TLS; verify the certificate.
      ssl: isLocalHost(connectionString) ? false : { rejectUnauthorized: true },
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
    globalForDb.__fortePool.on("error", (error) => {
      console.error("Postgres pool error:", error.message);
    });
  }
  return globalForDb.__fortePool;
}

/** Runs `work` in a transaction: committed if it returns, rolled back if it throws. */
export async function transaction<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await db().connect();
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
