export interface SubscriberRecord {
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
  onlineViewers?: number;
  activeIps?: string[];
  networkLockEnabled?: boolean;
  boundIp?: string;
  boundHost?: string;
  sharedAlert?: string;
  announcement?: string;
  whatsapp?: string;
  portalPin?: string;
  pinnedMatch?: string;
  freeMatchesOnly?: boolean;
}

export interface GlobalServerControlConfig {
  enableMasstv: boolean;
  enableDramaLive: boolean;
  primarySource: 'masstv_first' | 'dramalive_first';
  defaultPlayMode: 'auto' | 'proxy' | 'direct';
  hiddenMainSections: string[];
  xtreamHost?: string;
  xtreamUsername?: string;
  xtreamPassword?: string;
}

export interface ContentOverride {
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
  serverConfig?: GlobalServerControlConfig;
  updatedAt: string;
}

export interface ServerSettings {
  brandName: string;
  announcement: string;
  requireSubscription: boolean;
  whatsappNumber: string;
  defaultFgCode: string;
  adminPin: string;
}

export interface ServerDatabase {
  settings: ServerSettings;
  subscriptions: SubscriberRecord[];
  overrides: Record<string, ContentOverride>;
}

export interface NetworkLockMeta {
  networkLockEnabled: boolean;
  boundIp: string;
  boundHost: string;
  sharedAlert: string;
  announcement?: string;
  whatsapp?: string;
  portalPin?: string;
  pinnedMatch?: string;
  freeMatchesOnly?: boolean;
  realDevices: string[];
}

export interface StreamSourceOption {
  label: string;
  rawUrl: string;
  agent: string;
  quality?: string;
}

export interface StreamOptionResult {
  streamUrl: string;
  headers: Record<string, string>;
  swap: Record<string, string>;
  mediaType: string;
  iframeUrl?: string;
  directIframeUrl?: string;
  drm?: any;
}
