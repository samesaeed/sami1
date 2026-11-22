import { db, isSqlConfigured } from './index.ts';
import { users } from './schema.ts';

export async function getOrCreateUser(uid: string, email: string) {
  if (!isSqlConfigured) {
    return {
      uid,
      email,
      createdAt: new Date().toISOString(),
    };
  }
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
        },
      })
      .returning();

    return result[0];
  } catch {
    return {
      uid,
      email,
      createdAt: new Date().toISOString(),
    };
  }
}
