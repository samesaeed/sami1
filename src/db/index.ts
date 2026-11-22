import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const isSqlConfigured = Boolean(
  process.env.SQL_HOST && process.env.SQL_USER && process.env.SQL_PASSWORD && process.env.SQL_DB_NAME
);

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST || '127.0.0.1',
      user: process.env.SQL_USER || 'postgres',
      password: process.env.SQL_PASSWORD || '',
      database: process.env.SQL_DB_NAME || 'postgres',
      port: process.env.SQL_PORT ? parseInt(process.env.SQL_PORT, 10) : 5432,
      max: isSqlConfigured ? 10 : 1,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: isSqlConfigured ? 5000 : 200,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    });

    global._postgresPool.on('error', (err: any) => {
      // Normal idle client disconnection by PostgreSQL / Cloud SQL idle timeout
      // pg.Pool automatically evicts the disconnected client and re-provisions on demand.
      const msg = err?.message || String(err || '');
      const isExpectedIdleTermination =
        msg.includes('Connection terminated unexpectedly') ||
        msg.includes('terminating connection due to administrator command') ||
        msg.includes('Connection closed') ||
        err?.code === '57P01' ||
        err?.code === 'ECONNRESET';

      if (isExpectedIdleTermination) {
        // Discard normal idle connection reclamation gracefully
        return;
      }

      if (isSqlConfigured) {
        console.warn('Postgres connection pool client warning:', msg);
      }
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });

