import { BufferJSON, initAuthCreds, proto } from '@whiskeysockets/baileys';

/**
 * Stores all Baileys WhatsApp credentials, Signal keys, and recent sent messages
 * inside PostgreSQL (Neon.tech) so container restarts never wipe the WhatsApp session
 * or break E2EE retry decryption ("Waiting for this message").
 */
export async function usePostgresAuthState(pool, sessionId = 'default') {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS wa_auth_state (
      session_id TEXT NOT NULL,
      key_id TEXT NOT NULL,
      value_json TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (session_id, key_id)
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS wa_sent_messages (
      session_id TEXT NOT NULL,
      message_id TEXT NOT NULL,
      message_json TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (session_id, message_id)
    );
  `);

  const memoryCache = new Map();

  // Preload all existing auth/session keys for this session in one query
  const existingRows = await pool.query(
    'SELECT key_id, value_json FROM wa_auth_state WHERE session_id = $1',
    [sessionId]
  );

  for (const row of existingRows.rows) {
    try {
      memoryCache.set(row.key_id, JSON.parse(row.value_json, BufferJSON.reviver));
    } catch {
      // ignore corrupted entry
    }
  }

  let creds = memoryCache.get('creds');
  if (!creds) {
    creds = initAuthCreds();
    memoryCache.set('creds', creds);
    await writeEntry('creds', creds);
  }

  async function writeEntry(keyId, value) {
    if (value === null || value === undefined) {
      memoryCache.delete(keyId);
      await pool.query('DELETE FROM wa_auth_state WHERE session_id = $1 AND key_id = $2', [
        sessionId,
        keyId,
      ]);
      return;
    }

    memoryCache.set(keyId, value);
    const serialized = JSON.stringify(value, BufferJSON.replacer);
    await pool.query(
      `
      INSERT INTO wa_auth_state (session_id, key_id, value_json, updated_at)
      VALUES ($1, $2, $3, NOW())
      ON CONFLICT (session_id, key_id)
      DO UPDATE SET value_json = EXCLUDED.value_json, updated_at = NOW()
      `,
      [sessionId, keyId, serialized]
    );
  }

  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const data = {};
          for (const id of ids) {
            const keyId = `${type}-${id}`;
            let value = memoryCache.get(keyId) ?? null;
            if (type === 'app-state-sync-key' && value) {
              value = proto.Message.AppStateSyncKeyData.fromObject(value);
            }
            data[id] = value;
          }
          return data;
        },
        set: async (data) => {
          const tasks = [];
          for (const category of Object.keys(data)) {
            const entries = data[category] || {};
            for (const id of Object.keys(entries)) {
              const keyId = `${category}-${id}`;
              const value = entries[id];
              tasks.push(writeEntry(keyId, value));
            }
          }
          await Promise.all(tasks);
        },
      },
    },
    saveCreds: async () => {
      await writeEntry('creds', creds);
    },
  };
}

export async function saveSentMessageToDb(pool, sessionId, messageId, messageObj) {
  if (!messageId || !messageObj) return;
  try {
    const serialized = JSON.stringify(messageObj, BufferJSON.replacer);
    await pool.query(
      `
      INSERT INTO wa_sent_messages (session_id, message_id, message_json, created_at)
      VALUES ($1, $2, $3, NOW())
      ON CONFLICT (session_id, message_id)
      DO UPDATE SET message_json = EXCLUDED.message_json, created_at = NOW()
      `,
      [sessionId, messageId, serialized]
    );
    // Keep table compact (delete cached payloads older than 7 days)
    await pool
      .query(
        "DELETE FROM wa_sent_messages WHERE session_id = $1 AND created_at < NOW() - INTERVAL '7 days'",
        [sessionId]
      )
      .catch(() => {});
  } catch (err) {
    console.warn('saveSentMessageToDb warning:', err?.message || err);
  }
}

export async function getSentMessageFromDb(pool, sessionId, messageId) {
  if (!messageId) return undefined;
  try {
    const res = await pool.query(
      'SELECT message_json FROM wa_sent_messages WHERE session_id = $1 AND message_id = $2 LIMIT 1',
      [sessionId, messageId]
    );
    const row = res.rows?.[0];
    if (!row?.message_json) return undefined;
    const parsed = JSON.parse(row.message_json, BufferJSON.reviver);
    return parsed ? proto.Message.fromObject(parsed) : undefined;
  } catch {
    return undefined;
  }
}

export async function clearSignalSessions(pool, sessionId = 'default') {
  await pool.query(
    `DELETE FROM wa_auth_state
     WHERE session_id = $1
       AND (key_id LIKE 'session-%' OR key_id LIKE 'sender-key-%')`,
    [sessionId]
  );
}

export async function clearPostgresAuthState(pool, sessionId = 'default') {
  await pool.query('DELETE FROM wa_auth_state WHERE session_id = $1', [sessionId]);
  await pool.query('DELETE FROM wa_sent_messages WHERE session_id = $1', [sessionId]).catch(() => {});
}
