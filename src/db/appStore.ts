import { ensurePostgresSchema, isSqlConfigured, pool } from './index.ts';
import { fetchOverrideByIdFromDb, upsertOverrideInDb } from './portal.ts';
import {
  isSupabaseRestConfigured,
  supaDeleteAppUser,
  supaFetchAllAppPredictions,
  supaFetchAllAppUsers,
  supaFetchAppKvConfig,
  supaUpsertAppKvConfig,
  supaUpsertAppPrediction,
  supaUpsertAppUser,
} from './supabaseRest.ts';
import type { AppPredictionRecord, AppUserRecord } from '../server/appUsers.ts';
import type { WhatsAppAutoEvents, WhatsAppTemplatesMap } from '../server/whatsapp.ts';

export const SYS_WA_CONFIG_OVERRIDE_ID = '__SYS_WA_CONFIG__';

/**
 * Non-secret WhatsApp gateway configuration stored in Cloud Firestore (overrides/__SYS_WA_CONFIG__).
 * SECURITY: apiKey is NEVER stored here because overrides is readable without Firebase Auth.
 */
export interface PublicWhatsAppCloudConfig {
  enabled: boolean;
  gatewayUrl: string;
  defaultCountryCode: string;
  templates: WhatsAppTemplatesMap;
  autoEvents: WhatsAppAutoEvents;
  updatedAt?: string;
}

export async function fetchWhatsAppCloudConfigFromFirestore(): Promise<PublicWhatsAppCloudConfig | null> {
  try {
    const ov = await fetchOverrideByIdFromDb(SYS_WA_CONFIG_OVERRIDE_ID);
    const raw = ov?.serverConfig;
    if (!raw || typeof raw !== 'object') return null;
    return {
      enabled: raw.enabled !== false,
      gatewayUrl: String(raw.gatewayUrl || '').trim(),
      defaultCountryCode: String(raw.defaultCountryCode || '967').replace(/\D/g, '') || '967',
      templates: raw.templates && typeof raw.templates === 'object' ? raw.templates : {},
      autoEvents: raw.autoEvents && typeof raw.autoEvents === 'object' ? raw.autoEvents : {},
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : ov?.updatedAt,
    } as PublicWhatsAppCloudConfig;
  } catch (err) {
    console.error('Failed to read WhatsApp config from Firestore:', err);
    return null;
  }
}

export async function upsertWhatsAppCloudConfigInFirestore(
  cfg: PublicWhatsAppCloudConfig
): Promise<void> {
  try {
    const updatedAt = cfg.updatedAt || new Date().toISOString();
    // Explicit allowlist guarantees secrets (apiKey) can never leak into public Firestore
    const safePayload: PublicWhatsAppCloudConfig = {
      enabled: Boolean(cfg.enabled),
      gatewayUrl: String(cfg.gatewayUrl || '').trim(),
      defaultCountryCode: String(cfg.defaultCountryCode || '967').replace(/\D/g, '') || '967',
      templates: cfg.templates,
      autoEvents: cfg.autoEvents,
      updatedAt,
    };
    await upsertOverrideInDb({
      itemId: SYS_WA_CONFIG_OVERRIDE_ID,
      itemType: 'topic',
      originalName: 'إعدادات وقوالب بوابة الواتساب',
      customName: 'إعدادات وقوالب بوابة الواتساب',
      hidden: false,
      isCustom: false,
      serverConfig: safePayload,
      updatedAt,
    });
  } catch (err) {
    console.error('Failed to persist WhatsApp config to Firestore:', err);
  }
}

export async function fetchAllAppUsersFromDb(): Promise<AppUserRecord[]> {
  if (isSqlConfigured) {
    const ready = await ensurePostgresSchema();
    if (ready) {
      try {
        const res = await pool.query<{ data_json: string }>('SELECT data_json FROM app_users');
        const users: AppUserRecord[] = [];
        for (const row of res.rows) {
          try {
            const parsed = JSON.parse(row.data_json);
            if (parsed && typeof parsed.id === 'string') {
              users.push(parsed as AppUserRecord);
            }
          } catch {}
        }
        return users;
      } catch (err) {
        console.error('PostgreSQL fetchAllAppUsersFromDb error:', err);
      }
    }
  }
  if (isSupabaseRestConfigured) {
    return supaFetchAllAppUsers();
  }
  return [];
}

export async function upsertAppUserInDb(user: AppUserRecord): Promise<void> {
  if (!user?.id) return;
  if (isSqlConfigured) {
    const ready = await ensurePostgresSchema();
    if (ready) {
      try {
        const updatedAt = user.lastLoginAt || user.createdAt || new Date().toISOString();
        await pool.query(
          `INSERT INTO app_users (id, email, phone, provider, status, plan_name, points, updated_at, data_json)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (id) DO UPDATE SET
             email = EXCLUDED.email,
             phone = EXCLUDED.phone,
             provider = EXCLUDED.provider,
             status = EXCLUDED.status,
             plan_name = EXCLUDED.plan_name,
             points = EXCLUDED.points,
             updated_at = EXCLUDED.updated_at,
             data_json = EXCLUDED.data_json`,
          [
            user.id,
            user.email || '',
            user.phone || '',
            user.provider || 'manual',
            user.status || 'active',
            user.planName || 'الباقة المجانية',
            Number(user.points || 0),
            updatedAt,
            JSON.stringify(user),
          ]
        );
        return;
      } catch (err) {
        console.error('PostgreSQL upsertAppUserInDb error:', err);
      }
    }
  }
  if (isSupabaseRestConfigured) {
    await supaUpsertAppUser(user);
  }
}

export async function deleteAppUserFromDb(userId: string): Promise<void> {
  if (!userId) return;
  if (isSqlConfigured) {
    const ready = await ensurePostgresSchema();
    if (ready) {
      try {
        await pool.query('DELETE FROM app_users WHERE id = $1', [userId]);
        return;
      } catch (err) {
        console.error('PostgreSQL deleteAppUserFromDb error:', err);
      }
    }
  }
  if (isSupabaseRestConfigured) {
    await supaDeleteAppUser(userId);
  }
}

export async function fetchAllAppPredictionsFromDb(): Promise<AppPredictionRecord[]> {
  if (isSqlConfigured) {
    const ready = await ensurePostgresSchema();
    if (ready) {
      try {
        const res = await pool.query<{ data_json: string }>('SELECT data_json FROM app_predictions');
        const preds: AppPredictionRecord[] = [];
        for (const row of res.rows) {
          try {
            const parsed = JSON.parse(row.data_json);
            if (parsed && typeof parsed.id === 'string') {
              preds.push(parsed as AppPredictionRecord);
            }
          } catch {}
        }
        return preds;
      } catch (err) {
        console.error('PostgreSQL fetchAllAppPredictionsFromDb error:', err);
      }
    }
  }
  if (isSupabaseRestConfigured) {
    return supaFetchAllAppPredictions();
  }
  return [];
}

export async function upsertAppPredictionInDb(pred: AppPredictionRecord): Promise<void> {
  if (!pred?.id) return;
  if (isSqlConfigured) {
    const ready = await ensurePostgresSchema();
    if (ready) {
      try {
        const updatedAt = pred.updatedAt || pred.createdAt || new Date().toISOString();
        await pool.query(
          `INSERT INTO app_predictions (id, user_id, match_id, game_id, status, updated_at, data_json)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (id) DO UPDATE SET
             user_id = EXCLUDED.user_id,
             match_id = EXCLUDED.match_id,
             game_id = EXCLUDED.game_id,
             status = EXCLUDED.status,
             updated_at = EXCLUDED.updated_at,
             data_json = EXCLUDED.data_json`,
          [
            pred.id,
            pred.userId,
            pred.matchId || '',
            Number(pred.gameId || 0),
            pred.status || 'pending',
            updatedAt,
            JSON.stringify(pred),
          ]
        );
        return;
      } catch (err) {
        console.error('PostgreSQL upsertAppPredictionInDb error:', err);
      }
    }
  }
  if (isSupabaseRestConfigured) {
    await supaUpsertAppPrediction(pred);
  }
}

export async function fetchAppKvConfigFromDb<T = unknown>(key: string): Promise<T | null> {
  if (!key) return null;
  if (isSqlConfigured) {
    const ready = await ensurePostgresSchema();
    if (ready) {
      try {
        const res = await pool.query<{ value_json: string }>(
          'SELECT value_json FROM app_kv_config WHERE key = $1 LIMIT 1',
          [key]
        );
        if (res.rows.length > 0) {
          return JSON.parse(res.rows[0].value_json) as T;
        }
      } catch (err) {
        console.error('PostgreSQL fetchAppKvConfigFromDb error:', err);
      }
    }
  }
  if (isSupabaseRestConfigured) {
    return supaFetchAppKvConfig<T>(key);
  }
  return null;
}

export async function upsertAppKvConfigInDb(key: string, value: unknown): Promise<void> {
  if (!key) return;
  if (isSqlConfigured) {
    const ready = await ensurePostgresSchema();
    if (ready) {
      try {
        const nowIso = new Date().toISOString();
        await pool.query(
          `INSERT INTO app_kv_config (key, value_json, updated_at)
           VALUES ($1, $2, $3)
           ON CONFLICT (key) DO UPDATE SET
             value_json = EXCLUDED.value_json,
             updated_at = EXCLUDED.updated_at`,
          [key, JSON.stringify(value), nowIso]
        );
        return;
      } catch (err) {
        console.error('PostgreSQL upsertAppKvConfigInDb error:', err);
      }
    }
  }
  if (isSupabaseRestConfigured) {
    await supaUpsertAppKvConfig(key, value);
  }
}
