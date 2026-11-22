import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const networkSubscriptions = pgTable('network_subscriptions', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  clientName: text('client_name').notNull(),
  phone: text('phone').notNull().default(''),
  planName: text('plan_name').notNull(),
  createdAt: text('created_at').notNull(),
  expiresAt: text('expires_at').notNull(),
  maxDevices: integer('max_devices').notNull().default(500),
  activeDevices: text('active_devices').notNull().default('[]'),
  status: text('status').notNull().default('active'),
  notes: text('notes').default(''),
});

export const contentOverrides = pgTable('content_overrides', {
  itemId: text('item_id').primaryKey(),
  itemType: text('item_type').notNull().default('vod'),
  originalName: text('original_name').notNull(),
  customName: text('custom_name').notNull(),
  customImage: text('custom_image').default(''),
  badge: text('badge').default(''),
  hidden: boolean('hidden').notNull().default(false),
  updatedAt: text('updated_at').notNull(),
});

export const portalSettings = pgTable('portal_settings', {
  key: text('key').primaryKey(),
  brandName: text('brand_name').notNull(),
  announcement: text('announcement').notNull().default(''),
  requireSubscription: boolean('require_subscription').notNull().default(false),
  whatsappNumber: text('whatsapp_number').notNull().default('776668370'),
  defaultFgCode: text('default_fg_code').notNull().default('232425'),
  adminPin: text('admin_pin').notNull().default('1234'),
});
