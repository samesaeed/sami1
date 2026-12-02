import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

const rawDatabaseUrl = String(process.env.DATABASE_URL || '').trim();
const hasDatabaseUrl = /^postgres(ql)?:\/\//i.test(rawDatabaseUrl);
const hasHostSqlVars = Boolean(
  process.env.SQL_HOST && process.env.SQL_USER && process.env.SQL_PASSWORD && process.env.SQL_DB_NAME
);

export const isSqlConfigured = hasDatabaseUrl || hasHostSqlVars;

function sanitizePgConnectionUrl(rawUrl: string): { connectionString: string; useSsl: boolean } {
  try {
    const u = new URL(rawUrl);
    u.searchParams.delete('channel_binding');
    const host = (u.hostname || '').toLowerCase();
    const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
    const sslMode = (u.searchParams.get('sslmode') || '').toLowerCase();
    const useSsl = !isLocal && sslMode !== 'disable';
    return { connectionString: u.toString(), useSsl };
  } catch {
    return { connectionString: rawUrl, useSsl: !rawUrl.includes('localhost') && !rawUrl.includes('127.0.0.1') };
  }
}

export const createPool = () => {
  if (!global._postgresPool) {
    let config: PoolConfig;
    if (hasDatabaseUrl) {
      const { connectionString, useSsl } = sanitizePgConnectionUrl(rawDatabaseUrl);
      config = {
        connectionString,
        ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
        max: 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 8000,
        keepAlive: true,
        keepAliveInitialDelayMillis: 10000,
      };
    } else {
      config = {
        host: process.env.SQL_HOST || '127.0.0.1',
        user: process.env.SQL_USER || 'postgres',
        password: process.env.SQL_PASSWORD || '',
        database: process.env.SQL_DB_NAME || 'postgres',
        port: process.env.SQL_PORT ? parseInt(process.env.SQL_PORT, 10) : 5432,
        max: hasHostSqlVars ? 10 : 1,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: hasHostSqlVars ? 5000 : 200,
        keepAlive: true,
        keepAliveInitialDelayMillis: 10000,
      };
    }

    global._postgresPool = new Pool(config);

    global._postgresPool.on('error', (err: any) => {
      const msg = err?.message || String(err || '');
      const isExpectedIdleTermination =
        msg.includes('Connection terminated unexpectedly') ||
        msg.includes('terminating connection due to administrator command') ||
        msg.includes('Connection closed') ||
        err?.code === '57P01' ||
        err?.code === 'ECONNRESET';

      if (isExpectedIdleTermination) {
        return;
      }

      if (isSqlConfigured) {
        console.warn('Postgres connection pool client warning:', msg);
      }
    });
  }
  return global._postgresPool;
};

export const pool = createPool();
export const db = drizzle(pool, { schema });

let schemaReady = false;
let schemaPromise: Promise<boolean> | null = null;

export async function ensurePostgresSchema(): Promise<boolean> {
  if (!isSqlConfigured) return false;
  if (schemaReady) return true;
  if (schemaPromise) return schemaPromise;

  schemaPromise = (async () => {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS network_subscriptions (
          id TEXT PRIMARY KEY,
          code TEXT NOT NULL UNIQUE,
          client_name TEXT NOT NULL,
          phone TEXT NOT NULL DEFAULT '',
          plan_name TEXT NOT NULL,
          created_at TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          max_devices INTEGER NOT NULL DEFAULT 500,
          active_devices TEXT NOT NULL DEFAULT '[]',
          status TEXT NOT NULL DEFAULT 'active',
          notes TEXT DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS content_overrides (
          item_id TEXT PRIMARY KEY,
          item_type TEXT NOT NULL DEFAULT 'vod',
          original_name TEXT NOT NULL,
          custom_name TEXT NOT NULL,
          custom_image TEXT DEFAULT '',
          badge TEXT DEFAULT '',
          hidden BOOLEAN NOT NULL DEFAULT FALSE,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS portal_settings (
          key TEXT PRIMARY KEY,
          brand_name TEXT NOT NULL,
          announcement TEXT NOT NULL DEFAULT '',
          require_subscription BOOLEAN NOT NULL DEFAULT FALSE,
          whatsapp_number TEXT NOT NULL DEFAULT '776668370',
          default_fg_code TEXT NOT NULL DEFAULT '232425',
          admin_pin TEXT NOT NULL DEFAULT '1234'
        );

        CREATE TABLE IF NOT EXISTS app_users (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL DEFAULT '',
          phone TEXT NOT NULL DEFAULT '',
          provider TEXT NOT NULL DEFAULT 'manual',
          status TEXT NOT NULL DEFAULT 'active',
          plan_name TEXT NOT NULL DEFAULT 'الباقة المجانية',
          points INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL,
          data_json TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS app_predictions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          match_id TEXT NOT NULL DEFAULT '',
          game_id INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'pending',
          updated_at TEXT NOT NULL,
          data_json TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS app_kv_config (
          key TEXT PRIMARY KEY,
          value_json TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);
      schemaReady = true;
      return true;
    } catch (err) {
      console.error('Failed to ensure PostgreSQL schema:', err);
      return false;
    } finally {
      schemaPromise = null;
    }
  })();

  return schemaPromise;
}
