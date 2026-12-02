import type { AppPredictionRecord, AppUserRecord } from '../server/appUsers.ts';
import type {
  DbContentOverride,
  DbServerSettings,
  DbSubscriberRecord,
} from './portal.ts';

function normalizeSupabaseUrl(raw: string | undefined): string {
  const clean = String(raw || '').trim().replace(/\/+$/, '');
  if (!clean) return '';
  try {
    const u = new URL(clean);
    if (u.protocol !== 'https:') return '';
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.startsWith('127.') ||
      host.startsWith('169.254.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return '';
    }
    if (!host.endsWith('.supabase.co') && !host.endsWith('.supabase.in')) {
      return '';
    }
    return `${u.protocol}//${u.host}`;
  } catch {
    return '';
  }
}

const SUPABASE_URL = normalizeSupabaseUrl(process.env.SUPABASE_URL);
const SUPABASE_SECRET_KEY = String(
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || ''
).trim();

export const isSupabaseRestConfigured = Boolean(SUPABASE_URL && SUPABASE_SECRET_KEY);

let missingTableWarned = false;

function buildHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_SECRET_KEY,
    'Content-Type': 'application/json',
    ...extra,
  };
  // Legacy service_role JWT keys require Authorization Bearer; newer sb_secret_ keys are not JWTs
  if (SUPABASE_SECRET_KEY.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${SUPABASE_SECRET_KEY}`;
  }
  return headers;
}

async function supabaseRestFetch<T = any>(
  tablePath: string,
  init: RequestInit & { extraHeaders?: Record<string, string> } = {}
): Promise<T | null> {
  if (!isSupabaseRestConfigured) return null;
  const { extraHeaders, ...fetchOpts } = init;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${tablePath}`, {
      ...fetchOpts,
      headers: buildHeaders(extraHeaders),
      signal: AbortSignal.timeout(8000),
    });
    const text = await res.text();
    if (!res.ok) {
      if (text.includes('PGRST205') || res.status === 404) {
        if (!missingTableWarned) {
          missingTableWarned = true;
          console.warn(
            'Supabase table not initialized yet. Run supabase-schema.sql once in Supabase SQL Editor or set DATABASE_URL.'
          );
        }
        return null;
      }
      console.error(`Supabase REST error (${res.status}) on ${tablePath}:`, text.slice(0, 300));
      return null;
    }
    if (!text) return [] as unknown as T;
    return JSON.parse(text) as T;
  } catch (err) {
    console.error(`Supabase REST request failed on ${tablePath}:`, err);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Subscriptions (network_subscriptions)
// ---------------------------------------------------------------------------
function mapSupaSubRow(r: Record<string, any>): DbSubscriberRecord {
  let activeDevices: string[] = [];
  if (Array.isArray(r.active_devices)) {
    activeDevices = r.active_devices.map(String);
  } else if (typeof r.active_devices === 'string') {
    try {
      const parsed = JSON.parse(r.active_devices);
      if (Array.isArray(parsed)) activeDevices = parsed.map(String);
    } catch {}
  }
  return {
    id: String(r.id || ''),
    code: String(r.code || '').toUpperCase(),
    clientName: String(r.client_name || ''),
    phone: String(r.phone || ''),
    planName: String(r.plan_name || ''),
    createdAt: String(r.created_at || new Date().toISOString()),
    expiresAt: String(r.expires_at || new Date().toISOString()),
    maxDevices: Number(r.max_devices) > 0 ? Number(r.max_devices) : 500,
    activeDevices,
    status: r.status === 'suspended' ? 'suspended' : 'active',
    notes: String(r.notes || ''),
  };
}

export async function supaFetchAllSubscriptions(): Promise<DbSubscriberRecord[]> {
  const rows = await supabaseRestFetch<any[]>('network_subscriptions?select=*');
  if (!Array.isArray(rows)) return [];
  return rows.map(mapSupaSubRow).filter((s) => Boolean(s.code));
}

export async function supaFetchSubscriptionByCode(code: string): Promise<DbSubscriberRecord | null> {
  const upper = code.trim().toUpperCase();
  if (!upper) return null;
  const rows = await supabaseRestFetch<any[]>(
    `network_subscriptions?code=eq.${encodeURIComponent(upper)}&limit=1`
  );
  if (!Array.isArray(rows) || rows.length === 0) return null;
  return mapSupaSubRow(rows[0]);
}

export async function supaUpsertSubscription(sub: DbSubscriberRecord): Promise<void> {
  await supabaseRestFetch('network_subscriptions?on_conflict=code', {
    method: 'POST',
    extraHeaders: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      id: sub.id,
      code: sub.code.trim().toUpperCase(),
      client_name: sub.clientName,
      phone: sub.phone || '',
      plan_name: sub.planName,
      created_at: sub.createdAt,
      expires_at: sub.expiresAt,
      max_devices: sub.maxDevices,
      active_devices: JSON.stringify(sub.activeDevices || []),
      status: sub.status,
      notes: sub.notes || '',
    }),
  });
}

export async function supaUpdateSubscriptionById(
  id: string,
  patch: Partial<DbSubscriberRecord>
): Promise<DbSubscriberRecord | null> {
  const setFields: Record<string, any> = {};
  if (patch.code !== undefined) setFields.code = patch.code.trim().toUpperCase();
  if (patch.clientName !== undefined) setFields.client_name = patch.clientName;
  if (patch.phone !== undefined) setFields.phone = patch.phone;
  if (patch.planName !== undefined) setFields.plan_name = patch.planName;
  if (patch.expiresAt !== undefined) setFields.expires_at = patch.expiresAt;
  if (patch.maxDevices !== undefined) setFields.max_devices = patch.maxDevices;
  if (patch.activeDevices !== undefined) {
    setFields.active_devices = JSON.stringify(patch.activeDevices || []);
  }
  if (patch.status !== undefined) setFields.status = patch.status;
  if (patch.notes !== undefined) setFields.notes = patch.notes;
  if (Object.keys(setFields).length === 0) return null;

  const rows = await supabaseRestFetch<any[]>(
    `network_subscriptions?id=eq.${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      extraHeaders: { Prefer: 'return=representation' },
      body: JSON.stringify(setFields),
    }
  );
  if (!Array.isArray(rows) || rows.length === 0) return null;
  return mapSupaSubRow(rows[0]);
}

export async function supaDeleteSubscriptionById(id: string): Promise<void> {
  await supabaseRestFetch(`network_subscriptions?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    extraHeaders: { Prefer: 'return=minimal' },
  });
}

// ---------------------------------------------------------------------------
// Portal Settings (portal_settings)
// ---------------------------------------------------------------------------
export async function supaFetchPortalSettings(): Promise<DbServerSettings | null> {
  const rows = await supabaseRestFetch<any[]>('portal_settings?key=eq.default&limit=1');
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const r = rows[0];
  return {
    brandName: String(r.brand_name || 'نَبض البث المباشر'),
    announcement: String(r.announcement || ''),
    requireSubscription: Boolean(r.require_subscription),
    whatsappNumber: String(r.whatsapp_number || '776668370'),
    defaultFgCode: String(r.default_fg_code || '232425'),
    adminPin: String(r.admin_pin || '1234'),
  };
}

export async function supaUpsertPortalSettings(settings: DbServerSettings): Promise<void> {
  await supabaseRestFetch('portal_settings?on_conflict=key', {
    method: 'POST',
    extraHeaders: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      key: 'default',
      brand_name: settings.brandName,
      announcement: settings.announcement,
      require_subscription: settings.requireSubscription,
      whatsapp_number: settings.whatsappNumber,
      default_fg_code: settings.defaultFgCode,
      admin_pin: settings.adminPin,
    }),
  });
}

// ---------------------------------------------------------------------------
// Content Overrides (content_overrides)
// ---------------------------------------------------------------------------
export async function supaFetchAllOverrides(): Promise<Record<string, DbContentOverride>> {
  const map: Record<string, DbContentOverride> = {};
  const rows = await supabaseRestFetch<any[]>('content_overrides?select=*');
  if (!Array.isArray(rows)) return map;
  for (const r of rows) {
    if (!r?.item_id) continue;
    map[r.item_id] = {
      itemId: String(r.item_id),
      itemType: (r.item_type as 'vod' | 'channel' | 'topic') || 'vod',
      originalName: String(r.original_name || ''),
      customName: String(r.custom_name || ''),
      customImage: r.custom_image ? String(r.custom_image) : undefined,
      badge: r.badge ? String(r.badge) : undefined,
      hidden: Boolean(r.hidden),
      updatedAt: String(r.updated_at || new Date().toISOString()),
    };
  }
  return map;
}

export async function supaUpsertOverride(ov: DbContentOverride): Promise<void> {
  await supabaseRestFetch('content_overrides?on_conflict=item_id', {
    method: 'POST',
    extraHeaders: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      item_id: ov.itemId,
      item_type: ov.itemType || 'vod',
      original_name: ov.originalName || '',
      custom_name: ov.customName || '',
      custom_image: ov.customImage || '',
      badge: ov.badge || '',
      hidden: Boolean(ov.hidden),
      updated_at: ov.updatedAt || new Date().toISOString(),
    }),
  });
}

export async function supaDeleteOverride(itemId: string): Promise<void> {
  await supabaseRestFetch(`content_overrides?item_id=eq.${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
    extraHeaders: { Prefer: 'return=minimal' },
  });
}

// ---------------------------------------------------------------------------
// Sports App Users, Predictions & KV Config
// ---------------------------------------------------------------------------
export async function supaFetchAllAppUsers(): Promise<AppUserRecord[]> {
  const rows = await supabaseRestFetch<any[]>('app_users?select=data_json');
  if (!Array.isArray(rows)) return [];
  const users: AppUserRecord[] = [];
  for (const row of rows) {
    try {
      const parsed = JSON.parse(row.data_json);
      if (parsed && typeof parsed.id === 'string') {
        users.push(parsed as AppUserRecord);
      }
    } catch {}
  }
  return users;
}

export async function supaUpsertAppUser(user: AppUserRecord): Promise<void> {
  if (!user?.id) return;
  const updatedAt = user.lastLoginAt || user.createdAt || new Date().toISOString();
  await supabaseRestFetch('app_users?on_conflict=id', {
    method: 'POST',
    extraHeaders: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      id: user.id,
      email: user.email || '',
      phone: user.phone || '',
      provider: user.provider || 'manual',
      status: user.status || 'active',
      plan_name: user.planName || 'الباقة المجانية',
      points: Number(user.points || 0),
      updated_at: updatedAt,
      data_json: JSON.stringify(user),
    }),
  });
}

export async function supaDeleteAppUser(userId: string): Promise<void> {
  if (!userId) return;
  await supabaseRestFetch(`app_users?id=eq.${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    extraHeaders: { Prefer: 'return=minimal' },
  });
}

export async function supaFetchAllAppPredictions(): Promise<AppPredictionRecord[]> {
  const rows = await supabaseRestFetch<any[]>('app_predictions?select=data_json');
  if (!Array.isArray(rows)) return [];
  const preds: AppPredictionRecord[] = [];
  for (const row of rows) {
    try {
      const parsed = JSON.parse(row.data_json);
      if (parsed && typeof parsed.id === 'string') {
        preds.push(parsed as AppPredictionRecord);
      }
    } catch {}
  }
  return preds;
}

export async function supaUpsertAppPrediction(pred: AppPredictionRecord): Promise<void> {
  if (!pred?.id) return;
  const updatedAt = pred.updatedAt || pred.createdAt || new Date().toISOString();
  await supabaseRestFetch('app_predictions?on_conflict=id', {
    method: 'POST',
    extraHeaders: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      id: pred.id,
      user_id: pred.userId,
      match_id: pred.matchId || '',
      game_id: Number(pred.gameId || 0),
      status: pred.status || 'pending',
      updated_at: updatedAt,
      data_json: JSON.stringify(pred),
    }),
  });
}

export async function supaFetchAppKvConfig<T = unknown>(key: string): Promise<T | null> {
  if (!key) return null;
  const rows = await supabaseRestFetch<any[]>(
    `app_kv_config?key=eq.${encodeURIComponent(key)}&select=value_json&limit=1`
  );
  if (!Array.isArray(rows) || rows.length === 0) return null;
  try {
    return JSON.parse(rows[0].value_json) as T;
  } catch {
    return null;
  }
}

export async function supaUpsertAppKvConfig(key: string, value: unknown): Promise<void> {
  if (!key) return;
  await supabaseRestFetch('app_kv_config?on_conflict=key', {
    method: 'POST',
    extraHeaders: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      key,
      value_json: JSON.stringify(value),
      updated_at: new Date().toISOString(),
    }),
  });
}
