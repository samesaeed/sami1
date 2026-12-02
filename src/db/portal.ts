import { eq } from 'drizzle-orm';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  Firestore,
  initializeFirestore,
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
  limit,
  writeBatch,
} from 'firebase/firestore';
import { db, isSqlConfigured } from './index.ts';
import { contentOverrides, networkSubscriptions, portalSettings } from './schema.ts';
import {
  isSupabaseRestConfigured,
  supaDeleteOverride,
  supaDeleteSubscriptionById,
  supaFetchAllOverrides,
  supaFetchAllSubscriptions,
  supaFetchPortalSettings,
  supaFetchSubscriptionByCode,
  supaUpdateSubscriptionById,
  supaUpsertOverride,
  supaUpsertPortalSettings,
  supaUpsertSubscription,
} from './supabaseRest.ts';
import firebaseConfig from '../../firebase-applet-config.json';

const clientApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
let firestoreDb: Firestore;
try {
  firestoreDb = initializeFirestore(
    clientApp,
    { experimentalForceLongPolling: true },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  firestoreDb = getFirestore(clientApp, firebaseConfig.firestoreDatabaseId);
}

export interface DbSubscriberRecord {
  id: string;
  code: string;
  clientName: string;
  phone: string;
  planName: string;
  createdAt: string;
  expiresAt: string;
  maxDevices: number;
  activeDevices: string[];
  status: 'active' | 'suspended';
  notes?: string;
}

export interface DbContentOverride {
  itemId: string;
  itemType: 'vod' | 'channel' | 'topic';
  originalName: string;
  customName: string;
  customImage?: string;
  badge?: string;
  hidden?: boolean;
  pinned?: boolean;
  customStreamUrl?: string;
  backupStreamUrl?: string;
  customTopicId?: string;
  isCustom?: boolean;
  proxyMode?: 'auto' | 'proxy' | 'direct';
  serverConfig?: any;
  updatedAt: string;
}

export interface DbServerSettings {
  brandName: string;
  announcement: string;
  requireSubscription: boolean;
  whatsappNumber: string;
  defaultFgCode: string;
  adminPin: string;
}

const FIRESTORE_SUBS_COL = 'subscriptions';
const FIRESTORE_SETTINGS_COL = 'settings';
const FIRESTORE_OVERRIDES_COL = 'overrides';

function toSafeFirestoreDocId(rawId: string): string {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned || 'ov_item';
}

function mapDocToSub(data: Record<string, any>, fallbackId?: string): DbSubscriberRecord | null {
  if (!data || typeof data !== 'object') return null;
  const rawCode = String(data.code || '').trim().toUpperCase();
  if (!rawCode) return null;
  let activeDevices: string[] = [];
  if (Array.isArray(data.activeDevices)) {
    activeDevices = data.activeDevices.map((d: any) => String(d));
  } else if (typeof data.activeDevices === 'string') {
    try {
      const parsed = JSON.parse(data.activeDevices);
      if (Array.isArray(parsed)) activeDevices = parsed.map((d: any) => String(d));
    } catch {}
  }
  return {
    id: String(data.id || fallbackId || `sub_${rawCode.toLowerCase()}`),
    code: rawCode,
    clientName: String(data.clientName || `شبكة ${rawCode}`),
    phone: String(data.phone || ''),
    planName: String(data.planName || 'باقة بث شبكة'),
    createdAt: String(data.createdAt || new Date().toISOString()),
    expiresAt: String(
      data.expiresAt || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
    ),
    maxDevices: Number(data.maxDevices) > 0 ? Number(data.maxDevices) : 500,
    activeDevices: activeDevices.length > 0 ? activeDevices : ['__CFG:UNLOCKED__'],
    status: data.status === 'suspended' ? 'suspended' : 'active',
    notes: String(data.notes || ''),
  };
}

function mapRowToSub(r: typeof networkSubscriptions.$inferSelect): DbSubscriberRecord {
  let activeDevices: string[] = [];
  try {
    const parsed = JSON.parse(r.activeDevices || '[]');
    if (Array.isArray(parsed)) activeDevices = parsed;
  } catch {}
  return {
    id: r.id,
    code: r.code,
    clientName: r.clientName,
    phone: r.phone || '',
    planName: r.planName,
    createdAt: r.createdAt,
    expiresAt: r.expiresAt,
    maxDevices: r.maxDevices,
    activeDevices,
    status: r.status === 'suspended' ? 'suspended' : 'active',
    notes: r.notes || '',
  };
}

export async function fetchAllSubscriptionsFromDb(): Promise<DbSubscriberRecord[]> {
  const byCode = new Map<string, DbSubscriberRecord>();

  if (firestoreDb) {
    try {
      const snap = await getDocs(collection(firestoreDb, FIRESTORE_SUBS_COL));
      for (const docSnap of snap.docs) {
        const sub = mapDocToSub(docSnap.data(), docSnap.id);
        if (sub) {
          byCode.set(sub.code.toUpperCase(), sub);
        }
      }
    } catch (error) {
      console.error('Firestore query failed in fetchAllSubscriptionsFromDb:', error);
    }
  }

  if (isSqlConfigured) {
    try {
      const rows = await db.select().from(networkSubscriptions);
      for (const r of rows) {
        const sub = mapRowToSub(r);
        byCode.set(sub.code.toUpperCase(), sub);
      }
    } catch (error) {
      console.error('Database query failed in fetchAllSubscriptionsFromDb:', error);
    }
  } else if (isSupabaseRestConfigured) {
    const supaSubs = await supaFetchAllSubscriptions();
    for (const sub of supaSubs) {
      byCode.set(sub.code.toUpperCase(), sub);
    }
  }

  return Array.from(byCode.values());
}

export async function fetchSubscriptionByCodeFromDb(code: string): Promise<DbSubscriberRecord | null> {
  const upper = code.trim().toUpperCase();
  if (!upper) return null;

  if (firestoreDb) {
    try {
      const q = query(
        collection(firestoreDb, FIRESTORE_SUBS_COL),
        where('code', '==', upper),
        limit(1)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const docSnap = snap.docs[0];
        const found = mapDocToSub(docSnap.data(), docSnap.id);
        if (found) return found;
      }
      const allSnap = await getDocs(collection(firestoreDb, FIRESTORE_SUBS_COL));
      const digits = upper.replace(/[^0-9]/g, '');
      for (const docSnap of allSnap.docs) {
        const sub = mapDocToSub(docSnap.data(), docSnap.id);
        if (!sub) continue;
        if (
          sub.code.toUpperCase() === upper ||
          (digits.length >= 7 && sub.phone && sub.phone.replace(/[^0-9]/g, '') === digits)
        ) {
          return sub;
        }
      }
    } catch (error) {
      console.error('Firestore query failed in fetchSubscriptionByCodeFromDb:', error);
    }
  }

  if (!isSqlConfigured) {
    return isSupabaseRestConfigured ? supaFetchSubscriptionByCode(upper) : null;
  }
  try {
    const rows = await db
      .select()
      .from(networkSubscriptions)
      .where(eq(networkSubscriptions.code, upper));
    if (rows.length === 0) return null;
    return mapRowToSub(rows[0]);
  } catch (error) {
    console.error('Database query failed in fetchSubscriptionByCodeFromDb:', error);
    return null;
  }
}

export async function upsertSubscriptionInDb(sub: DbSubscriberRecord): Promise<DbSubscriberRecord> {
  const upperCode = sub.code.trim().toUpperCase();
  const normalizedSub: DbSubscriberRecord = {
    ...sub,
    code: upperCode,
    phone: sub.phone || '',
    activeDevices: Array.isArray(sub.activeDevices) ? sub.activeDevices : ['__CFG:UNLOCKED__'],
    notes: sub.notes || '',
  };

  if (firestoreDb) {
    try {
      const existingSnap = await getDocs(
        query(collection(firestoreDb, FIRESTORE_SUBS_COL), where('code', '==', upperCode))
      );
      const batch = writeBatch(firestoreDb);
      for (const docSnap of existingSnap.docs) {
        if (docSnap.id !== normalizedSub.id) {
          batch.delete(docSnap.ref);
        }
      }
      const docRef = doc(firestoreDb, FIRESTORE_SUBS_COL, normalizedSub.id);
      batch.set(docRef, {
        id: normalizedSub.id,
        code: normalizedSub.code,
        clientName: normalizedSub.clientName,
        phone: normalizedSub.phone,
        planName: normalizedSub.planName,
        createdAt: normalizedSub.createdAt,
        expiresAt: normalizedSub.expiresAt,
        maxDevices: normalizedSub.maxDevices,
        activeDevices: normalizedSub.activeDevices,
        status: normalizedSub.status,
        notes: normalizedSub.notes || '',
      });
      await batch.commit();
    } catch (error) {
      console.error('Firestore write failed in upsertSubscriptionInDb:', error);
    }
  }

  if (!isSqlConfigured) {
    if (isSupabaseRestConfigured) {
      await supaUpsertSubscription(normalizedSub);
    }
    return normalizedSub;
  }
  try {
    const activeDevicesJson = JSON.stringify(normalizedSub.activeDevices || []);
    const result = await db
      .insert(networkSubscriptions)
      .values({
        id: normalizedSub.id,
        code: upperCode,
        clientName: normalizedSub.clientName,
        phone: normalizedSub.phone || '',
        planName: normalizedSub.planName,
        createdAt: normalizedSub.createdAt,
        expiresAt: normalizedSub.expiresAt,
        maxDevices: normalizedSub.maxDevices,
        activeDevices: activeDevicesJson,
        status: normalizedSub.status,
        notes: normalizedSub.notes || '',
      })
      .onConflictDoUpdate({
        target: networkSubscriptions.code,
        set: {
          clientName: normalizedSub.clientName,
          phone: normalizedSub.phone || '',
          planName: normalizedSub.planName,
          expiresAt: normalizedSub.expiresAt,
          maxDevices: normalizedSub.maxDevices,
          activeDevices: activeDevicesJson,
          status: normalizedSub.status,
          notes: normalizedSub.notes || '',
        },
      })
      .returning();

    return mapRowToSub(result[0]);
  } catch (error) {
    console.error('Database query failed in upsertSubscriptionInDb:', error);
    return normalizedSub;
  }
}

export async function updateSubscriptionByIdInDb(
  id: string,
  patch: Partial<DbSubscriberRecord>
): Promise<DbSubscriberRecord | null> {
  let firestoreUpdated: DbSubscriberRecord | null = null;

  if (firestoreDb) {
    try {
      const docRef = doc(firestoreDb, FIRESTORE_SUBS_COL, id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const current = mapDocToSub(docSnap.data() || {}, id);
        if (current) {
          const merged: DbSubscriberRecord = {
            ...current,
            ...patch,
            code: (patch.code || current.code).trim().toUpperCase(),
            activeDevices:
              patch.activeDevices !== undefined ? patch.activeDevices : current.activeDevices,
          };
          await setDoc(docRef, {
            id: merged.id,
            code: merged.code,
            clientName: merged.clientName,
            phone: merged.phone || '',
            planName: merged.planName,
            createdAt: merged.createdAt,
            expiresAt: merged.expiresAt,
            maxDevices: merged.maxDevices,
            activeDevices: merged.activeDevices || [],
            status: merged.status,
            notes: merged.notes || '',
          });
          firestoreUpdated = merged;
        }
      }
    } catch (error) {
      console.error('Firestore update failed in updateSubscriptionByIdInDb:', error);
    }
  }

  if (!isSqlConfigured) {
    if (isSupabaseRestConfigured) {
      const supaUpdated = await supaUpdateSubscriptionById(id, patch);
      return supaUpdated || firestoreUpdated;
    }
    return firestoreUpdated;
  }
  try {
    const existingRows = await db
      .select()
      .from(networkSubscriptions)
      .where(eq(networkSubscriptions.id, id));
    if (existingRows.length === 0) return firestoreUpdated;
    const current = mapRowToSub(existingRows[0]);
    const updated: DbSubscriberRecord = {
      ...current,
      ...patch,
      activeDevices: patch.activeDevices !== undefined ? patch.activeDevices : current.activeDevices,
    };
    const setFields: Record<string, any> = {
      clientName: updated.clientName,
      phone: updated.phone,
      planName: updated.planName,
      expiresAt: updated.expiresAt,
      maxDevices: updated.maxDevices,
      activeDevices: JSON.stringify(updated.activeDevices || []),
      status: updated.status,
      notes: updated.notes || '',
    };
    if (updated.code) {
      setFields.code = updated.code.trim().toUpperCase();
    }
    const result = await db
      .update(networkSubscriptions)
      .set(setFields)
      .where(eq(networkSubscriptions.id, id))
      .returning();
    return result[0] ? mapRowToSub(result[0]) : firestoreUpdated;
  } catch (error) {
    console.error('Database query failed in updateSubscriptionByIdInDb:', error);
    return firestoreUpdated;
  }
}

export async function deleteSubscriptionByIdInDb(id: string): Promise<void> {
  if (firestoreDb) {
    try {
      await deleteDoc(doc(firestoreDb, FIRESTORE_SUBS_COL, id));
      const extraSnap = await getDocs(
        query(collection(firestoreDb, FIRESTORE_SUBS_COL), where('id', '==', id))
      );
      for (const docSnap of extraSnap.docs) {
        await deleteDoc(docSnap.ref);
      }
    } catch (error) {
      console.error('Firestore delete failed in deleteSubscriptionByIdInDb:', error);
    }
  }

  if (!isSqlConfigured) {
    if (isSupabaseRestConfigured) {
      await supaDeleteSubscriptionById(id);
    }
    return;
  }
  try {
    await db.delete(networkSubscriptions).where(eq(networkSubscriptions.id, id));
  } catch (error) {
    console.error('Database query failed in deleteSubscriptionByIdInDb:', error);
  }
}

export async function fetchPortalSettingsFromDb(): Promise<DbServerSettings | null> {
  if (firestoreDb) {
    try {
      const docSnap = await getDoc(doc(firestoreDb, FIRESTORE_SETTINGS_COL, 'default'));
      if (docSnap.exists()) {
        const d = docSnap.data() || {};
        return {
          brandName: String(d.brandName || 'نَبض البث المباشر'),
          announcement: String(d.announcement || ''),
          requireSubscription: Boolean(d.requireSubscription),
          whatsappNumber: String(d.whatsappNumber || '776668370'),
          defaultFgCode: String(d.defaultFgCode || '232425'),
          adminPin: String(d.adminPin || '1234'),
        };
      }
    } catch (error) {
      console.error('Firestore query failed in fetchPortalSettingsFromDb:', error);
    }
  }

  if (!isSqlConfigured) {
    return isSupabaseRestConfigured ? supaFetchPortalSettings() : null;
  }
  try {
    const rows = await db
      .select()
      .from(portalSettings)
      .where(eq(portalSettings.key, 'default'));
    if (rows.length === 0) return null;
    const r = rows[0];
    return {
      brandName: r.brandName,
      announcement: r.announcement,
      requireSubscription: r.requireSubscription,
      whatsappNumber: r.whatsappNumber,
      defaultFgCode: r.defaultFgCode,
      adminPin: r.adminPin,
    };
  } catch (error) {
    console.error('Database query failed in fetchPortalSettingsFromDb:', error);
    return null;
  }
}

export async function upsertPortalSettingsInDb(settings: DbServerSettings): Promise<DbServerSettings> {
  if (firestoreDb) {
    try {
      await setDoc(doc(firestoreDb, FIRESTORE_SETTINGS_COL, 'default'), {
        brandName: settings.brandName,
        announcement: settings.announcement,
        requireSubscription: settings.requireSubscription,
        whatsappNumber: settings.whatsappNumber,
        defaultFgCode: settings.defaultFgCode,
        adminPin: settings.adminPin,
      });
    } catch (error) {
      console.error('Firestore write failed in upsertPortalSettingsInDb:', error);
    }
  }

  if (!isSqlConfigured) {
    if (isSupabaseRestConfigured) {
      await supaUpsertPortalSettings(settings);
    }
    return settings;
  }
  try {
    const result = await db
      .insert(portalSettings)
      .values({
        key: 'default',
        brandName: settings.brandName,
        announcement: settings.announcement,
        requireSubscription: settings.requireSubscription,
        whatsappNumber: settings.whatsappNumber,
        defaultFgCode: settings.defaultFgCode,
        adminPin: settings.adminPin,
      })
      .onConflictDoUpdate({
        target: portalSettings.key,
        set: {
          brandName: settings.brandName,
          announcement: settings.announcement,
          requireSubscription: settings.requireSubscription,
          whatsappNumber: settings.whatsappNumber,
          defaultFgCode: settings.defaultFgCode,
          adminPin: settings.adminPin,
        },
      })
      .returning();

    const r = result[0];
    return {
      brandName: r.brandName,
      announcement: r.announcement,
      requireSubscription: r.requireSubscription,
      whatsappNumber: r.whatsappNumber,
      defaultFgCode: r.defaultFgCode,
      adminPin: r.adminPin,
    };
  } catch (error) {
    console.error('Database query failed in upsertPortalSettingsInDb:', error);
    return settings;
  }
}

export async function fetchAllOverridesFromDb(): Promise<Record<string, DbContentOverride>> {
  const map: Record<string, DbContentOverride> = {};

  if (firestoreDb) {
    try {
      const snap = await getDocs(collection(firestoreDb, FIRESTORE_OVERRIDES_COL));
      for (const docSnap of snap.docs) {
        const d = docSnap.data() || {};
        const itemId = String(d.itemId || docSnap.id);
        if (!itemId) continue;
        map[itemId] = {
          itemId,
          itemType: (d.itemType as 'vod' | 'channel' | 'topic') || 'vod',
          originalName: String(d.originalName || ''),
          customName: String(d.customName || ''),
          customImage: d.customImage ? String(d.customImage) : undefined,
          badge: d.badge ? String(d.badge) : undefined,
          hidden: Boolean(d.hidden),
          pinned: Boolean(d.pinned),
          customStreamUrl: d.customStreamUrl ? String(d.customStreamUrl) : undefined,
          backupStreamUrl: d.backupStreamUrl ? String(d.backupStreamUrl) : undefined,
          customTopicId: d.customTopicId ? String(d.customTopicId) : undefined,
          isCustom: Boolean(d.isCustom),
          proxyMode: (d.proxyMode as 'auto' | 'proxy' | 'direct') || 'auto',
          serverConfig: d.serverConfig || undefined,
          updatedAt: String(d.updatedAt || new Date().toISOString()),
        };
      }
    } catch (error) {
      console.error('Firestore query failed in fetchAllOverridesFromDb:', error);
    }
  }

  if (!isSqlConfigured) {
    if (isSupabaseRestConfigured) {
      const supaOverrides = await supaFetchAllOverrides();
      for (const [k, v] of Object.entries(supaOverrides)) {
        map[k] = { ...map[k], ...v };
      }
    }
    return map;
  }
  try {
    const rows = await db.select().from(contentOverrides);
    for (const r of rows) {
      const existing = map[r.itemId];
      map[r.itemId] = {
        ...existing,
        itemId: r.itemId,
        itemType: (r.itemType as 'vod' | 'channel' | 'topic') || existing?.itemType || 'vod',
        originalName: r.originalName || existing?.originalName || '',
        customName: r.customName || existing?.customName || '',
        customImage: r.customImage || existing?.customImage || undefined,
        badge: r.badge || existing?.badge || undefined,
        hidden: Boolean(r.hidden ?? existing?.hidden),
        updatedAt: r.updatedAt || existing?.updatedAt || new Date().toISOString(),
      };
    }
    return map;
  } catch (error) {
    console.error('Database query failed in fetchAllOverridesFromDb:', error);
    return map;
  }
}

export async function fetchOverrideByIdFromDb(itemId: string): Promise<DbContentOverride | null> {
  if (firestoreDb) {
    try {
      const safeDocId = toSafeFirestoreDocId(itemId);
      const docSnap = await getDoc(doc(firestoreDb, FIRESTORE_OVERRIDES_COL, safeDocId));
      if (docSnap.exists()) {
        const d = docSnap.data() || {};
        return {
          itemId: String(d.itemId || itemId),
          itemType: (d.itemType as 'vod' | 'channel' | 'topic') || 'topic',
          originalName: String(d.originalName || ''),
          customName: String(d.customName || ''),
          customImage: d.customImage ? String(d.customImage) : undefined,
          badge: d.badge ? String(d.badge) : undefined,
          hidden: Boolean(d.hidden),
          pinned: Boolean(d.pinned),
          customStreamUrl: d.customStreamUrl ? String(d.customStreamUrl) : undefined,
          backupStreamUrl: d.backupStreamUrl ? String(d.backupStreamUrl) : undefined,
          customTopicId: d.customTopicId ? String(d.customTopicId) : undefined,
          isCustom: Boolean(d.isCustom),
          proxyMode: (d.proxyMode as 'auto' | 'proxy' | 'direct') || 'auto',
          serverConfig: d.serverConfig || undefined,
          updatedAt: String(d.updatedAt || new Date().toISOString()),
        };
      }
    } catch (error) {
      console.error('Firestore query failed in fetchOverrideByIdFromDb:', error);
    }
  }
  return null;
}

export async function upsertOverrideInDb(ov: DbContentOverride): Promise<DbContentOverride> {
  if (firestoreDb) {
    try {
      const safeDocId = toSafeFirestoreDocId(ov.itemId);
      await setDoc(doc(firestoreDb, FIRESTORE_OVERRIDES_COL, safeDocId), {
        itemId: String(ov.itemId).slice(0, 128),
        itemType: ov.itemType || 'vod',
        originalName: String(ov.originalName || ''),
        customName: String(ov.customName || ov.originalName || ov.itemId).slice(0, 300),
        customImage: ov.customImage || '',
        badge: ov.badge || '',
        hidden: Boolean(ov.hidden),
        pinned: Boolean(ov.pinned),
        customStreamUrl: ov.customStreamUrl || '',
        backupStreamUrl: ov.backupStreamUrl || '',
        customTopicId: ov.customTopicId || '',
        isCustom: Boolean(ov.isCustom),
        proxyMode: ov.proxyMode || 'auto',
        ...(ov.serverConfig ? { serverConfig: ov.serverConfig } : {}),
        updatedAt: ov.updatedAt || new Date().toISOString(),
      });
    } catch (error) {
      console.error('Firestore write failed in upsertOverrideInDb:', error);
    }
  }

  if (!isSqlConfigured) {
    if (isSupabaseRestConfigured) {
      await supaUpsertOverride(ov);
    }
    return ov;
  }
  try {
    const result = await db
      .insert(contentOverrides)
      .values({
        itemId: ov.itemId,
        itemType: ov.itemType,
        originalName: ov.originalName,
        customName: ov.customName,
        customImage: ov.customImage || '',
        badge: ov.badge || '',
        hidden: Boolean(ov.hidden),
        updatedAt: ov.updatedAt,
      })
      .onConflictDoUpdate({
        target: contentOverrides.itemId,
        set: {
          itemType: ov.itemType,
          originalName: ov.originalName,
          customName: ov.customName,
          customImage: ov.customImage || '',
          badge: ov.badge || '',
          hidden: Boolean(ov.hidden),
          updatedAt: ov.updatedAt,
        },
      })
      .returning();

    const r = result[0];
    return {
      ...ov,
      itemId: r.itemId,
      itemType: (r.itemType as 'vod' | 'channel' | 'topic') || 'vod',
      originalName: r.originalName,
      customName: r.customName,
      customImage: r.customImage || undefined,
      badge: r.badge || undefined,
      hidden: Boolean(r.hidden),
      updatedAt: r.updatedAt,
    };
  } catch (error) {
    console.error('Database query failed in upsertOverrideInDb:', error);
    return ov;
  }
}

export async function deleteOverrideInDb(itemId: string): Promise<void> {
  if (firestoreDb) {
    try {
      const safeDocId = toSafeFirestoreDocId(itemId);
      await deleteDoc(doc(firestoreDb, FIRESTORE_OVERRIDES_COL, safeDocId));
      if (safeDocId !== String(itemId)) {
        try {
          await deleteDoc(doc(firestoreDb, FIRESTORE_OVERRIDES_COL, String(itemId)));
        } catch {}
      }
    } catch (error) {
      console.error('Firestore delete failed in deleteOverrideInDb:', error);
    }
  }

  if (!isSqlConfigured) {
    if (isSupabaseRestConfigured) {
      await supaDeleteOverride(itemId);
    }
    return;
  }
  try {
    await db.delete(contentOverrides).where(eq(contentOverrides.itemId, itemId));
  } catch (error) {
    console.error('Database query failed in deleteOverrideInDb:', error);
  }
}
