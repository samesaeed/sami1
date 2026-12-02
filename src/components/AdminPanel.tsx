import React, { useEffect, useState, useMemo } from 'react';
import {
  Users,
  Plus,
  Trash2,
  Copy,
  Check,
  RefreshCw,
  ShieldCheck,
  RotateCcw,
  Sparkles,
  Download,
  ExternalLink,
  Radio,
  Lock,
  Unlock,
  AlertTriangle,
  ArrowRight,
  Search,
  Sliders,
  Tv,
  Globe,
  MessageSquare,
  Activity,
  Server,
  Zap,
  CheckCircle2,
  Clock,
  Phone,
  Hash,
  Share2,
  Calendar,
  Layers,
  Settings,
  Code2,
  ChevronDown,
  Edit3,
  SlidersHorizontal,
  Smartphone,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { SubscriberRecord, ContentOverride, ServerSettings } from './AdminDashboardModal';
import { EditSubscriptionModal } from './EditSubscriptionModal.tsx';
import {
  DerbyAppControlTab,
  type AppUserAdminItem,
  type WhatsAppTemplateKey,
  type WhatsAppAutoEventsState,
} from './DerbyAppControlTab.tsx';

interface AdminPanelProps {
  onBack: () => void;
  onSettingsUpdated: () => void;
  onLogout?: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ onBack, onSettingsUpdated, onLogout }) => {
  const { user, signInWithGoogle, logout, getFreshToken } = useAuth();

  const [activeTab, setActiveTab] = useState<'subs' | 'create' | 'app' | 'settings' | 'overrides' | 'api' | 'diagnostics'>('subs');
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended' | 'expired' | 'alerts'>('all');

  const [subscriptions, setSubscriptions] = useState<SubscriberRecord[]>([]);
  const [appUsers, setAppUsers] = useState<AppUserAdminItem[]>([]);
  const [editingSubscription, setEditingSubscription] = useState<SubscriberRecord | null>(null);
  const [overrides, setOverrides] = useState<ContentOverride[]>([]);
  const [settings, setSettings] = useState<ServerSettings>({
    brandName: 'نَبض البث المباشر',
    announcement: '',
    requireSubscription: false,
    whatsappNumber: '',
    defaultFgCode: '232425',
  });

  // Diagnostics state
  const [diagRunning, setDiagRunning] = useState(false);
  const [diagResults, setDiagResults] = useState<{
    serverHealth?: { ok: boolean; rtt: number };
    streamProxy?: { ok: boolean; rtt: number };
    dbStatus?: { ok: boolean; count: number };
  } | null>(null);

  // New Subscription Form State
  const [clientName, setClientName] = useState('');
  const [phone, setPhone] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [planDays, setPlanDays] = useState<number>(30);
  const [maxDevices, setMaxDevices] = useState<number>(500);
  const [boundHost, setBoundHost] = useState('');
  const [notes, setNotes] = useState('');
  const [creatingSub, setCreatingSub] = useState(false);
  const [createSuccessMsg, setCreateSuccessMsg] = useState<string | null>(null);

  // Content & Server Studio State
  const [studioSubTab, setStudioSubTab] = useState<'servers' | 'channels' | 'vod' | 'add_custom' | 'active_list'>('channels');
  const [serverControl, setServerControl] = useState<{
    enableMasstv: boolean;
    enableDramaLive: boolean;
    primarySource: 'masstv_first' | 'dramalive_first';
    defaultPlayMode: 'auto' | 'proxy' | 'direct';
    hiddenMainSections: string[];
    xtreamHost: string;
    xtreamUsername: string;
    xtreamPassword: string;
  }>({
    enableMasstv: true,
    enableDramaLive: true,
    primarySource: 'masstv_first',
    defaultPlayMode: 'auto',
    hiddenMainSections: [],
    xtreamHost: 'http://a1.24tv.tn',
    xtreamUsername: '',
    xtreamPassword: '',
  });
  const [savingServerControl, setSavingServerControl] = useState(false);
  const [serverControlToast, setServerControlToast] = useState<string | null>(null);

  // Catalog Browser State
  const [catalogTopics, setCatalogTopics] = useState<any[]>([]);
  const [selectedCatalogTopic, setSelectedCatalogTopic] = useState<string>('hot_now');
  const [catalogChannels, setCatalogChannels] = useState<any[]>([]);
  const [catalogChannelSearch, setCatalogChannelSearch] = useState('');
  const [catalogChannelFilter, setCatalogChannelFilter] = useState<'all' | 'visible' | 'hidden' | 'modified'>('all');
  const [loadingCatalog, setLoadingCatalog] = useState(false);

  const [catalogVodMode, setCatalogVodMode] = useState<'movies' | 'series'>('movies');
  const [catalogVodItems, setCatalogVodItems] = useState<any[]>([]);
  const [catalogVodSearch, setCatalogVodSearch] = useState('');
  const [loadingVodCatalog, setLoadingVodCatalog] = useState(false);

  // Quick Edit Drawer/Modal State for any Channel / Topic / VOD item
  const [editingCatalogItem, setEditingCatalogItem] = useState<{
    id: string;
    itemType: 'channel' | 'topic' | 'vod';
    originalName: string;
    customName: string;
    customImage: string;
    badge: string;
    hidden: boolean;
    pinned: boolean;
    customStreamUrl: string;
    backupStreamUrl: string;
    customTopicId: string;
    isCustom: boolean;
    proxyMode: 'auto' | 'proxy' | 'direct';
  } | null>(null);

  // Content Override / Add Custom Item Form State
  const [ovItemId, setOvItemId] = useState('');
  const [ovItemType, setOvItemType] = useState<'vod' | 'channel' | 'topic'>('channel');
  const [ovOriginalName, setOvOriginalName] = useState('');
  const [ovCustomName, setOvCustomName] = useState('');
  const [ovCustomImage, setOvCustomImage] = useState('');
  const [ovBadge, setOvBadge] = useState('');
  const [ovCustomStreamUrl, setOvCustomStreamUrl] = useState('');
  const [ovBackupStreamUrl, setOvBackupStreamUrl] = useState('');
  const [ovCustomTopicId, setOvCustomTopicId] = useState('hot_now');
  const [ovPinned, setOvPinned] = useState(true);
  const [ovProxyMode, setOvProxyMode] = useState<'auto' | 'proxy' | 'direct'>('auto');
  const [savingOverride, setSavingOverride] = useState(false);
  const [overrideToast, setOverrideToast] = useState<string | null>(null);

  // Settings Form State
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedToast, setSettingsSavedToast] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // WhatsApp Gateway State
  const [waUrl, setWaUrl] = useState('');
  const [waApiKey, setWaApiKey] = useState('');
  const [waCountryCode, setWaCountryCode] = useState('967');
  const [waEnabled, setWaEnabled] = useState(true);
  const [waStatus, setWaStatus] = useState<{
    configured?: boolean;
    enabled?: boolean;
    connected?: boolean;
    status?: string;
    phone?: string;
    hasApiKey?: boolean;
    messagesSent?: number;
    lastError?: string | null;
  } | null>(null);
  const [savingWa, setSavingWa] = useState(false);
  const [waToast, setWaToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [waTestPhone, setWaTestPhone] = useState('');
  const [sendingWaTest, setSendingWaTest] = useState(false);
  const [waTemplates, setWaTemplates] = useState<Record<WhatsAppTemplateKey, string>>({
    signup: '',
    reset_password: '',
    welcome: '',
    password_changed: '',
    new_login: '',
    match_reminder: '',
    vip_activated: '',
  });
  const [waDefaultTemplates, setWaDefaultTemplates] = useState<Record<WhatsAppTemplateKey, string>>({
    signup: '',
    reset_password: '',
    welcome: '',
    password_changed: '',
    new_login: '',
    match_reminder: '',
    vip_activated: '',
  });
  const [waAutoEvents, setWaAutoEvents] = useState<WhatsAppAutoEventsState>({
    sendWelcomeOnRegister: true,
    sendNewLoginAlert: true,
    sendPasswordChangedAlert: true,
    sendVipActivatedAlert: true,
  });

  const buildAuthHeaders = async (includeJson: boolean = true): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    if (includeJson) headers['Content-Type'] = 'application/json';
    const serverToken =
      typeof window !== 'undefined'
        ? localStorage.getItem('streampulse_server_token') || sessionStorage.getItem('streampulse_server_token')
        : null;
    const token = (await getFreshToken()) || serverToken;
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (serverToken) headers['x-server-token'] = serverToken;
    return headers;
  };

  const handleServerLogout = async () => {
    try {
      const headers = await buildAuthHeaders(true);
      await fetch('/api/admin/auth/logout', { method: 'POST', headers });
    } catch {}
    localStorage.removeItem('streampulse_server_token');
    sessionStorage.removeItem('streampulse_server_token');
    if (logout) {
      try {
        await logout();
      } catch {}
    }
    if (onLogout) {
      onLogout();
    } else {
      onBack();
    }
  };

  const fetchServerControl = async () => {
    try {
      const headers = await buildAuthHeaders(false);
      const res = await fetch(`/api/admin/server-control?t=${Date.now()}`, { cache: 'no-store', headers });
      const data = await res.json();
      if (res.ok && data.serverConfig) {
        setServerControl((prev) => ({
          ...prev,
          ...data.serverConfig,
          hiddenMainSections: Array.isArray(data.serverConfig.hiddenMainSections)
            ? data.serverConfig.hiddenMainSections
            : [],
        }));
      }
    } catch {}
  };

  const fetchCatalogTopics = async () => {
    try {
      const headers = await buildAuthHeaders(false);
      const res = await fetch(`/api/admin/content-catalog?mode=topics&t=${Date.now()}`, {
        cache: 'no-store',
        headers,
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        setCatalogTopics(data.items);
      }
    } catch {}
  };

  const fetchCatalogChannels = async (topicIdParam?: string, queryParam?: string) => {
    setLoadingCatalog(true);
    try {
      const headers = await buildAuthHeaders(false);
      const tId = topicIdParam !== undefined ? topicIdParam : selectedCatalogTopic;
      const qStr = queryParam !== undefined ? queryParam : catalogChannelSearch;
      const res = await fetch(
        `/api/admin/content-catalog?mode=channels&topicId=${encodeURIComponent(tId)}&q=${encodeURIComponent(qStr)}&t=${Date.now()}`,
        { cache: 'no-store', headers }
      );
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        setCatalogChannels(data.items);
      }
    } catch {
    } finally {
      setLoadingCatalog(false);
    }
  };

  const fetchCatalogVod = async (vodModeParam?: 'movies' | 'series', queryParam?: string) => {
    setLoadingVodCatalog(true);
    try {
      const headers = await buildAuthHeaders(false);
      const m = vodModeParam || catalogVodMode;
      const qStr = queryParam !== undefined ? queryParam : catalogVodSearch;
      const res = await fetch(
        `/api/admin/content-catalog?mode=${m}&q=${encodeURIComponent(qStr)}&t=${Date.now()}`,
        { cache: 'no-store', headers }
      );
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        setCatalogVodItems(data.items);
      }
    } catch {
    } finally {
      setLoadingVodCatalog(false);
    }
  };

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      const headers = await buildAuthHeaders(false);
      const res = await fetch(`/api/admin/data?t=${Date.now()}`, { cache: 'no-store', headers });
      const data = await res.json();
      if (data.settings) setSettings(data.settings);
      if (Array.isArray(data.subscriptions)) setSubscriptions(data.subscriptions);
      if (Array.isArray(data.overrides)) setOverrides(data.overrides);
      if (Array.isArray(data.appUsers)) setAppUsers(data.appUsers);
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchWhatsAppStatus = async () => {
    try {
      const headers = await buildAuthHeaders(false);
      const res = await fetch(`/api/admin/whatsapp/status?t=${Date.now()}`, { cache: 'no-store', headers });
      const data = await res.json();
      if (res.ok) {
        setWaStatus(data);
        if (data.gatewayUrl) setWaUrl((prev) => prev || data.gatewayUrl);
        if (data.defaultCountryCode) setWaCountryCode(data.defaultCountryCode);
        if (typeof data.enabled === 'boolean' && data.configured) setWaEnabled(data.enabled);
        if (data.templates) setWaTemplates(data.templates);
        if (data.defaultTemplates) setWaDefaultTemplates(data.defaultTemplates);
        if (data.autoEvents) setWaAutoEvents(data.autoEvents);
      }
    } catch {}
  };

  useEffect(() => {
    fetchAdminData();
    fetchServerControl();
    fetchWhatsAppStatus();
  }, []);

  useEffect(() => {
    if (activeTab === 'settings' || activeTab === 'app') {
      fetchWhatsAppStatus();
    }
    if (activeTab === 'app') {
      fetchAdminData();
    }
    if (activeTab === 'overrides') {
      fetchCatalogTopics();
      if (studioSubTab === 'channels') {
        fetchCatalogChannels(selectedCatalogTopic, catalogChannelSearch);
      } else if (studioSubTab === 'vod') {
        fetchCatalogVod(catalogVodMode, catalogVodSearch);
      }
    }
  }, [activeTab, studioSubTab]);

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const generateRandomCode = () => {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const randLetters = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
    const randNum = Math.floor(100 + Math.random() * 900);
    setCustomCode(`NET-${randLetters}-${randNum}`);
  };

  const getPlanLabel = (days: number) => {
    if (days === 1) return 'تجريبي 24 ساعة';
    if (days === 7) return 'باقة أسبوعية';
    if (days === 30) return 'باقة شهرية';
    if (days === 90) return 'باقة 3 أشهر';
    if (days === 180) return 'باقة 6 أشهر';
    if (days >= 365) return 'باقة سنوية VIP';
    return `باقة ${days} يوم`;
  };

  const handleCreateSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingSub(true);
    setCreateSuccessMsg(null);
    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch('/api/admin/subscriptions', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          code: customCode.trim(),
          clientName: clientName.trim() || 'مشترك جديد',
          phone: phone.trim(),
          planName: getPlanLabel(planDays),
          durationDays: planDays,
          maxDevices,
          boundHost: boundHost.trim(),
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.subscription) {
        setSubscriptions((prev) => [data.subscription, ...prev]);
        setCreateSuccessMsg(`✅ تم إصدار الكود بنجاح: ${data.subscription.code}`);
        setClientName('');
        setPhone('');
        setCustomCode('');
        setBoundHost('');
        setNotes('');
        onSettingsUpdated();
        setTimeout(() => setCreateSuccessMsg(null), 5000);
      }
    } finally {
      setCreatingSub(false);
    }
  };

  const handleUpdateSubscription = async (id: string, payload: Record<string, any>) => {
    // 1. Instant optimistic update in UI (0ms latency - updates immediately without waiting)
    setSubscriptions((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const updated = { ...s, ...payload };
        if (payload.status) updated.status = payload.status;
        if (payload.clientName) updated.clientName = payload.clientName;
        if (payload.code) updated.code = payload.code;
        if (payload.phone !== undefined) updated.phone = payload.phone;
        if (payload.boundHost !== undefined) updated.boundHost = payload.boundHost;
        if (payload.planName) updated.planName = payload.planName;
        if (payload.maxDevices) updated.maxDevices = payload.maxDevices;
        if (payload.notes !== undefined) updated.notes = payload.notes;
        if (payload.expiresAt) updated.expiresAt = payload.expiresAt;
        if (payload.resetDevices) {
          updated.activeDevices = [];
          updated.onlineViewers = 0;
          updated.sharedAlert = '';
        }
        if (payload.toggleNetworkLock) {
          updated.networkLockEnabled = !updated.networkLockEnabled;
          if (!updated.networkLockEnabled) updated.sharedAlert = '';
        }
        if (typeof payload.networkLockEnabled === 'boolean') {
          updated.networkLockEnabled = payload.networkLockEnabled;
          if (!updated.networkLockEnabled) updated.sharedAlert = '';
        }
        if (payload.clearSharedAlert) {
          updated.sharedAlert = '';
        }
        if (Number(payload.addDays) > 0) {
          const baseTime = Math.max(Date.now(), new Date(updated.expiresAt).getTime());
          updated.expiresAt = new Date(baseTime + Number(payload.addDays) * 86400000).toISOString();
        }
        return updated;
      })
    );

    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch(`/api/admin/subscriptions/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.subscription) {
        setSubscriptions((prev) => prev.map((s) => (s.id === id ? data.subscription : s)));
        onSettingsUpdated();
      } else {
        fetchAdminData();
        throw new Error(data.error || 'فشل تحديث بيانات الاشتراك');
      }
    } catch (err) {
      fetchAdminData();
      throw err;
    }
  };

  const handleUnlockAllNetworks = async () => {
    // Instant optimistic update (0ms)
    setSubscriptions((prev) =>
      prev.map((s) => ({
        ...s,
        networkLockEnabled: false,
        sharedAlert: '',
        boundIp: '',
      }))
    );
    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch('/api/admin/unlock-all-networks', {
        method: 'POST',
        headers,
      });
      const data = await res.json();
      if (res.ok && data.subscriptions) {
        setSubscriptions(data.subscriptions);
        onSettingsUpdated();
      }
    } catch {
      fetchAdminData();
    }
  };

  const handleDeleteSubscription = async (id: string, name: string) => {
    if (!confirm(`هل أنت متأكد من حذف اشتراك "${name}" نهائياً من السيرفر؟`)) return;
    // Instant optimistic removal
    setSubscriptions((prev) => prev.filter((s) => s.id !== id));
    try {
      const headers = await buildAuthHeaders(false);
      const res = await fetch(`/api/admin/subscriptions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      if (res.ok) {
        onSettingsUpdated();
      } else {
        fetchAdminData();
      }
    } catch {
      fetchAdminData();
    }
  };

  const handleSaveServerControl = async (nextPartial?: Partial<typeof serverControl>) => {
    const payload = nextPartial ? { ...serverControl, ...nextPartial } : serverControl;
    setServerControl(payload);
    setSavingServerControl(true);
    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch('/api/admin/server-control', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.serverConfig) {
        setServerControl((prev) => ({
          ...prev,
          ...data.serverConfig,
        }));
        setServerControlToast('✅ تم حفظ وتطبيق إعدادات السيرفرات والأقسام فوراً');
        setTimeout(() => setServerControlToast(null), 3000);
        onSettingsUpdated();
      }
    } finally {
      setSavingServerControl(false);
    }
  };

  const handleToggleMainSection = (sectionKey: string) => {
    const exists = serverControl.hiddenMainSections.includes(sectionKey);
    const nextHidden = exists
      ? serverControl.hiddenMainSections.filter((s) => s !== sectionKey)
      : [...serverControl.hiddenMainSections, sectionKey];
    handleSaveServerControl({ hiddenMainSections: nextHidden });
  };

  const handleQuickOverrideAction = async (
    item: any,
    itemType: 'channel' | 'topic' | 'vod',
    patch: Partial<ContentOverride>
  ) => {
    const itemId = String(item.id || item.itemId);
    const existing = overrides.find((o) => o.itemId === itemId);
    const nextOverridePayload = {
      itemId,
      itemType,
      originalName: existing?.originalName || item.originalName || item.name || itemId,
      customName:
        patch.customName !== undefined
          ? patch.customName
          : existing?.customName || item.name || itemId,
      customImage:
        patch.customImage !== undefined ? patch.customImage : existing?.customImage || item.image || '',
      badge: patch.badge !== undefined ? patch.badge : existing?.badge || item.badge || '',
      hidden: patch.hidden !== undefined ? patch.hidden : Boolean(existing?.hidden ?? item.hidden),
      pinned: patch.pinned !== undefined ? patch.pinned : Boolean(existing?.pinned ?? item.pinned),
      customStreamUrl:
        patch.customStreamUrl !== undefined
          ? patch.customStreamUrl
          : existing?.customStreamUrl || item.customStreamUrl || '',
      backupStreamUrl:
        patch.backupStreamUrl !== undefined
          ? patch.backupStreamUrl
          : existing?.backupStreamUrl || item.backupStreamUrl || '',
      customTopicId:
        patch.customTopicId !== undefined
          ? patch.customTopicId
          : existing?.customTopicId || item.customTopicId || selectedCatalogTopic,
      isCustom:
        patch.isCustom !== undefined ? patch.isCustom : Boolean(existing?.isCustom ?? item.isCustom),
      proxyMode:
        patch.proxyMode !== undefined
          ? patch.proxyMode
          : existing?.proxyMode || item.proxyMode || 'auto',
    };

    // Optimistic UI update across catalog lists
    if (itemType === 'channel') {
      setCatalogChannels((prev) =>
        prev.map((ch) =>
          String(ch.id) === itemId
            ? {
                ...ch,
                name: nextOverridePayload.customName,
                image: nextOverridePayload.customImage || ch.image,
                badge: nextOverridePayload.badge,
                hidden: nextOverridePayload.hidden,
                pinned: nextOverridePayload.pinned,
                customStreamUrl: nextOverridePayload.customStreamUrl,
                backupStreamUrl: nextOverridePayload.backupStreamUrl,
                proxyMode: nextOverridePayload.proxyMode,
                isOverridden: true,
              }
            : ch
        )
      );
    } else if (itemType === 'topic') {
      setCatalogTopics((prev) =>
        prev.map((tp) =>
          String(tp.id) === itemId
            ? {
                ...tp,
                name: nextOverridePayload.customName,
                badge: nextOverridePayload.badge,
                hidden: nextOverridePayload.hidden,
                pinned: nextOverridePayload.pinned,
                isOverridden: true,
              }
            : tp
        )
      );
    } else if (itemType === 'vod') {
      setCatalogVodItems((prev) =>
        prev.map((v) =>
          String(v.id) === itemId
            ? {
                ...v,
                name: nextOverridePayload.customName,
                image: nextOverridePayload.customImage || v.image,
                badge: nextOverridePayload.badge,
                hidden: nextOverridePayload.hidden,
                pinned: nextOverridePayload.pinned,
                customStreamUrl: nextOverridePayload.customStreamUrl,
                backupStreamUrl: nextOverridePayload.backupStreamUrl,
                isOverridden: true,
              }
            : v
        )
      );
    }

    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch('/api/admin/override', {
        method: 'POST',
        headers,
        body: JSON.stringify(nextOverridePayload),
      });
      const data = await res.json();
      if (res.ok && data.override) {
        setOverrides((prev) => {
          const filtered = prev.filter((o) => o.itemId !== data.override.itemId);
          return [data.override, ...filtered];
        });
        setOverrideToast(`✅ تم تحديث "${nextOverridePayload.customName}" بنجاح`);
        setTimeout(() => setOverrideToast(null), 2500);
        onSettingsUpdated();
      }
    } catch {}
  };

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ovCustomName.trim()) return;
    setSavingOverride(true);
    try {
      const generatedId =
        ovItemId.trim() ||
        `custom_${ovItemType}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const isNewCustom = !ovItemId.trim() || generatedId.startsWith('custom_');
      const headers = await buildAuthHeaders(true);
      const res = await fetch('/api/admin/override', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          itemId: generatedId,
          itemType: ovItemType,
          originalName: ovOriginalName.trim() || ovCustomName.trim(),
          customName: ovCustomName.trim(),
          customImage: ovCustomImage.trim(),
          badge: ovBadge.trim() || (isNewCustom ? '⭐ خاص' : ''),
          customStreamUrl: ovCustomStreamUrl.trim(),
          backupStreamUrl: ovBackupStreamUrl.trim(),
          customTopicId: ovCustomTopicId || 'hot_now',
          pinned: ovPinned,
          isCustom: isNewCustom,
          proxyMode: ovProxyMode,
          hidden: false,
        }),
      });
      const data = await res.json();
      if (res.ok && data.override) {
        setOverrides((prev) => {
          const filtered = prev.filter((o) => o.itemId !== data.override.itemId);
          return [data.override, ...filtered];
        });
        setOvItemId('');
        setOvOriginalName('');
        setOvCustomName('');
        setOvCustomImage('');
        setOvBadge('');
        setOvCustomStreamUrl('');
        setOvBackupStreamUrl('');
        setOverrideToast(`✅ تم حفظ وإضافة "${data.override.customName}" بنجاح`);
        setTimeout(() => setOverrideToast(null), 3500);
        onSettingsUpdated();
      }
    } finally {
      setSavingOverride(false);
    }
  };

  const handleDeleteOverride = async (itemId: string) => {
    const headers = await buildAuthHeaders(false);
    const res = await fetch(`/api/admin/override/${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
      headers,
    });
    if (res.ok) {
      setOverrides((prev) => prev.filter((o) => o.itemId !== itemId));
      setCatalogChannels((prev) =>
        prev.map((ch) => (String(ch.id) === itemId ? { ...ch, hidden: false, pinned: false, isOverridden: false } : ch))
      );
      setCatalogTopics((prev) =>
        prev.map((tp) => (String(tp.id) === itemId ? { ...tp, hidden: false, pinned: false, isOverridden: false } : tp))
      );
      setCatalogVodItems((prev) =>
        prev.map((v) => (String(v.id) === itemId ? { ...v, hidden: false, pinned: false, isOverridden: false } : v))
      );
      setOverrideToast('✅ تم استعادة الإعداد الأصلي وإلغاء الحجب/التعديل');
      setTimeout(() => setOverrideToast(null), 2500);
      onSettingsUpdated();
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers,
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setSettingsSavedToast(true);
        setTimeout(() => setSettingsSavedToast(false), 3000);
        onSettingsUpdated();
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveWhatsAppConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWa(true);
    setWaToast(null);
    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch('/api/admin/whatsapp/config', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          enabled: waEnabled,
          gatewayUrl: waUrl.trim(),
          apiKey: waApiKey.trim() || undefined,
          defaultCountryCode: waCountryCode.trim() || '967',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setWaStatus(data);
        setWaApiKey('');
        setWaToast({
          type: data.connected ? 'ok' : 'err',
          text: data.connected
            ? `✅ تم ربط وتفعيل بوابة الواتساب بنجاح (+${data.phone || 'متصل'})`
            : `تم حفظ الإعدادات، لكن حالة البوابة الآن: ${data.lastError || data.status || 'بانتظار الاتصال'}`,
        });
      } else {
        setWaToast({ type: 'err', text: data.error || 'تعذر حفظ إعدادات بوابة الواتساب' });
      }
    } catch (err: any) {
      setWaToast({ type: 'err', text: err?.message || 'حدث خطأ أثناء الاتصال بالسيرفر' });
    } finally {
      setSavingWa(false);
    }
  };

  const handleSendWhatsAppTest = async () => {
    if (!waTestPhone.trim()) {
      setWaToast({ type: 'err', text: 'يرجى إدخال رقم هاتف للاختبار' });
      return;
    }
    setSendingWaTest(true);
    setWaToast(null);
    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch('/api/admin/whatsapp/test', {
        method: 'POST',
        headers,
        body: JSON.stringify({ to: waTestPhone.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setWaToast({
          type: data.warning ? 'err' : 'ok',
          text: data.warning
            ? `${data.warning} (تمت المحاولة إلى +${data.to})`
            : `✅ تم إرسال رسالة الاختبار بنجاح إلى +${data.to}`,
        });
      } else {
        setWaToast({ type: 'err', text: data.error || 'فشل إرسال رسالة الاختبار' });
      }
    } catch (err: any) {
      setWaToast({ type: 'err', text: err?.message || 'تعذر إرسال رسالة الاختبار' });
    } finally {
      setSendingWaTest(false);
    }
  };

  const runDiagnostics = async () => {
    setDiagRunning(true);
    try {
      const t0 = performance.now();
      const r1 = await fetch('/api/health?t=' + Date.now());
      const rtt1 = Math.round(performance.now() - t0);

      const t1 = performance.now();
      const r2 = await fetch('/api/server-status?t=' + Date.now());
      const rtt2 = Math.round(performance.now() - t1);

      setDiagResults({
        serverHealth: { ok: r1.ok, rtt: rtt1 },
        streamProxy: { ok: r2.ok, rtt: rtt2 },
        dbStatus: { ok: true, count: subscriptions.length },
      });
    } catch {
      setDiagResults({
        serverHealth: { ok: false, rtt: 999 },
        streamProxy: { ok: false, rtt: 999 },
        dbStatus: { ok: false, count: subscriptions.length },
      });
    } finally {
      setDiagRunning(false);
    }
  };

  const PUBLIC_STUDIO_ORIGIN =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://samilive1.ai.studio';
  const serverOrigin = PUBLIC_STUDIO_ORIGIN;

  // Filtered subscriptions list
  const filteredSubscriptions = useMemo(() => {
    return subscriptions.filter((sub) => {
      const query = searchQuery.trim().toLowerCase();
      const matchSearch =
        !query ||
        sub.clientName.toLowerCase().includes(query) ||
        sub.code.toLowerCase().includes(query) ||
        (sub.phone && sub.phone.includes(query)) ||
        (sub.notes && sub.notes.toLowerCase().includes(query));

      if (!matchSearch) return false;

      const remDays = Math.ceil((new Date(sub.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      const isExpired = remDays <= 0;

      if (statusFilter === 'active') return sub.status === 'active' && !isExpired;
      if (statusFilter === 'suspended') return sub.status === 'suspended';
      if (statusFilter === 'expired') return isExpired;
      if (statusFilter === 'alerts') return Boolean(sub.sharedAlert);

      return true;
    });
  }, [subscriptions, searchQuery, statusFilter]);

  // Real-time calculation of key metrics
  const metrics = useMemo(() => {
    const total = subscriptions.length;
    let active = 0;
    let suspended = 0;
    let expired = 0;
    let onlineViewers = 0;
    let alerts = 0;

    subscriptions.forEach((s) => {
      const remDays = Math.ceil((new Date(s.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      if (s.sharedAlert) alerts++;
      if (s.status === 'suspended') {
        suspended++;
      } else if (remDays <= 0) {
        expired++;
      } else {
        active++;
      }
      onlineViewers += s.onlineViewers || 0;
    });

    return { total, active, suspended, expired, onlineViewers, alerts };
  }, [subscriptions]);

  return (
    <div className="min-h-screen bg-[#070b12] text-slate-100 flex flex-col font-sans" dir="rtl">
      {/* Top Header Control Center */}
      <header className="sticky top-0 z-40 bg-[#0d121c]/95 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0 shadow-lg shadow-blue-500/10">
            <Server className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-white tracking-wide">
                مركز إدارة وتحكم السيرفر المباشر
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                السيرفر متصل
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">
              إدارة اشتراكات الشبكات، بث المايكروتك، وتخصيص الباقات والقنوات
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={fetchAdminData}
            disabled={loading}
            className="p-2 sm:px-3 sm:py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700/80 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
            title="تحديث البيانات فوراً"
          >
            <RefreshCw className={`w-4 h-4 text-blue-400 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden md:inline">تحديث</span>
          </button>

          <button
            onClick={handleServerLogout}
            className="p-2 sm:px-3 sm:py-2 rounded-lg bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/30 text-rose-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
            title="قفل جلسة السيرفر وتسجيل الخروج"
          >
            <Lock className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">قفل الجلسة والخروج</span>
          </button>

          <button
            onClick={onBack}
            className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-blue-600/20 cursor-pointer"
          >
            <Tv className="w-4 h-4" />
            <span>عرض البث المباشر</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* KPI Metrics Dashboard Bar */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-[#0f172a]/70 border border-slate-800/80 rounded-xl p-3.5 flex flex-col justify-between">
            <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-blue-400" /> إجمالي الشبكات
            </span>
            <span className="text-xl sm:text-2xl font-black text-white mt-2 tabular-nums">
              {metrics.total}
            </span>
          </div>

          <div className="bg-[#0f172a]/70 border border-slate-800/80 rounded-xl p-3.5 flex flex-col justify-between">
            <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> باقات نشطة
            </span>
            <span className="text-xl sm:text-2xl font-black text-emerald-400 mt-2 tabular-nums">
              {metrics.active}
            </span>
          </div>

          <div className="bg-[#0f172a]/70 border border-slate-800/80 rounded-xl p-3.5 flex flex-col justify-between">
            <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-sky-400 animate-pulse" /> مشاهدون الآن
            </span>
            <span className="text-xl sm:text-2xl font-black text-sky-400 mt-2 tabular-nums">
              {metrics.onlineViewers}
            </span>
          </div>

          <div className="bg-[#0f172a]/70 border border-slate-800/80 rounded-xl p-3.5 flex flex-col justify-between">
            <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" /> منتهية الصلاحية
            </span>
            <span className="text-xl sm:text-2xl font-black text-amber-400 mt-2 tabular-nums">
              {metrics.expired}
            </span>
          </div>

          <div className="bg-[#0f172a]/70 border border-slate-800/80 rounded-xl p-3.5 flex flex-col justify-between">
            <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-rose-400" /> إيقاف مؤقت
            </span>
            <span className="text-xl sm:text-2xl font-black text-rose-400 mt-2 tabular-nums">
              {metrics.suspended}
            </span>
          </div>

          <div className="bg-[#0f172a]/70 border border-slate-800/80 rounded-xl p-3.5 flex flex-col justify-between">
            <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-purple-400" /> محاولات مشاركة
            </span>
            <span className="text-xl sm:text-2xl font-black text-purple-400 mt-2 tabular-nums">
              {metrics.alerts}
            </span>
          </div>
        </section>

        {/* Navigation Tabs Bar */}
        <nav className="flex items-center gap-1.5 bg-[#0d121c] p-1.5 rounded-xl border border-slate-800/80 overflow-x-auto">
          <button
            onClick={() => setActiveTab('subs')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'subs'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>قائمة المشتركين والشبكات ({subscriptions.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('create')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'create'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>إصدار وتفعيل كود شبكة جديد</span>
          </button>

          <button
            onClick={() => setActiveTab('app')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'app'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-emerald-300 hover:text-white hover:bg-emerald-950/50 border border-emerald-500/20'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>لوحة تحكم التطبيق ({appUsers.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>إعدادات وهوية السيرفر</span>
          </button>

          <button
            onClick={() => setActiveTab('overrides')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'overrides'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>
              إدارة المحتوى والسيرفرات الشاملة ({overrides.filter((o) => o.itemId !== '__SYS_SERVER_CONFIG__' && o.itemId !== '__SYS_WA_CONFIG__').length})
            </span>
          </button>

          <button
            onClick={() => setActiveTab('api')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'api'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Code2 className="w-4 h-4" />
            <span>ربط المايكروتك وواجهة API</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('diagnostics');
              runDiagnostics();
            }}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'diagnostics'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>فحص استقرار السيرفر</span>
          </button>
        </nav>

        {/* TAB 1: SUBSCRIBERS LIST & MANAGEMENT */}
        {activeTab === 'subs' && (
          <div className="space-y-4">
            {/* Search and Filters Bar */}
            <div className="bg-[#0f172a]/90 border border-slate-800 rounded-xl p-3 sm:p-4 flex flex-col md:flex-row items-center justify-between gap-3">
              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث بالاسم، الكود، الهاتف..."
                  className="w-full pr-9 pl-3 py-2 bg-[#070b12] border border-slate-700/80 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-blue-500 transition-colors"
                />
              </div>

              <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
                <button
                  onClick={() => setStatusFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    statusFilter === 'all'
                      ? 'bg-slate-800 text-white border border-slate-600'
                      : 'text-slate-400 hover:text-white bg-slate-900/40'
                  }`}
                >
                  الكل ({subscriptions.length})
                </button>
                <button
                  onClick={() => setStatusFilter('active')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    statusFilter === 'active'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'text-slate-400 hover:text-white bg-slate-900/40'
                  }`}
                >
                  النشطة ({metrics.active})
                </button>
                <button
                  onClick={() => setStatusFilter('expired')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    statusFilter === 'expired'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'text-slate-400 hover:text-white bg-slate-900/40'
                  }`}
                >
                  المنتهية ({metrics.expired})
                </button>
                <button
                  onClick={() => setStatusFilter('suspended')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    statusFilter === 'suspended'
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      : 'text-slate-400 hover:text-white bg-slate-900/40'
                  }`}
                >
                  الموقوفة ({metrics.suspended})
                </button>
                {metrics.alerts > 0 && (
                  <button
                    onClick={() => setStatusFilter('alerts')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      statusFilter === 'alerts'
                        ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                        : 'text-slate-400 hover:text-white bg-slate-900/40'
                    }`}
                  >
                    تنبيه مشاركة ({metrics.alerts})
                  </button>
                )}

                <button
                  onClick={handleUnlockAllNetworks}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer bg-sky-500/15 text-sky-300 border border-sky-500/30 hover:bg-sky-500/25 flex items-center gap-1.5 md:mr-auto"
                  title="إلغاء قفل الـ IP لجميع الأكواد للسماح بدمج الخطوط Multi-WAN فوراً دون أي حظر"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>فتح دمج الخطوط للكل (Multi-WAN)</span>
                </button>
              </div>
            </div>

            {/* Subscribers Grid / Table */}
            {filteredSubscriptions.length === 0 ? (
              <div className="bg-[#0f172a]/60 border border-slate-800 rounded-xl p-12 text-center space-y-3">
                <Users className="w-10 h-10 text-slate-600 mx-auto" />
                <h3 className="text-sm font-bold text-slate-300">لا توجد شبكات مطابقة</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  لم يتم العثور على أي كود أو شبكة تطابق البحث أو الفلتر المحدد. يمكنك إصدار كود جديد فوراً.
                </p>
                <button
                  onClick={() => setActiveTab('create')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> إصدار كود جديد
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredSubscriptions.map((sub) => {
                  const remDays = Math.ceil(
                    (new Date(sub.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
                  );
                  const isExpired = remDays <= 0;
                  const cleanSubHost = (sub.boundHost || '').trim();
                  const livePageUrl = `${serverOrigin}/live.html?code=${encodeURIComponent(sub.code)}${cleanSubHost ? `&from=${encodeURIComponent(cleanSubHost)}` : ''}`;
                  const openLiveHref = `/live.html?code=${encodeURIComponent(sub.code)}${cleanSubHost ? `&from=${encodeURIComponent(cleanSubHost)}` : ''}`;
                  const downloadHtmlUrl = `/api/admin/download-live-html?code=${encodeURIComponent(sub.code)}&origin=${encodeURIComponent(serverOrigin)}`;
                  const cleanPhone = (sub.phone || '').replace(/[^0-9]/g, '');
                  const whatsappMsg = `مرحباً ${sub.clientName}،\nتم تفعيل اشتراك صفحة البث المباشر لشبكتكم بنجاح!\n🔑 كود الشبكة: ${sub.code}\n📅 الباقة: ${sub.planName} (صالحة لغاية ${new Date(sub.expiresAt).toLocaleDateString('ar-EG')})${cleanSubHost ? `\n🌐 مربوط بصفحة الشبكة: ${cleanSubHost}` : ''}\n📺 رابط صفحة البث المباشر:\n${livePageUrl}`;

                  return (
                    <div
                      key={sub.id}
                      className="bg-[#0f172a]/85 border border-slate-800 hover:border-slate-700/80 rounded-xl p-4 flex flex-col justify-between gap-4 transition-all shadow-md"
                    >
                      {/* Top Row: Network Name, Code, and Status Badge */}
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                              {sub.clientName}
                            </h3>
                            <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-400">
                              <span className="font-mono font-bold text-blue-400 tracking-wider" dir="ltr">
                                {sub.code}
                              </span>
                              {sub.phone && (
                                <span className="text-[11px] text-slate-500" dir="ltr">
                                  · {sub.phone}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setEditingSubscription(sub)}
                              className="px-2 py-0.5 rounded-md bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/40 text-blue-300 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                              title="تعديل بيانات صاحب الشبكة والاشتراك"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>تعديل</span>
                            </button>
                            {sub.status === 'suspended' ? (
                              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-500/15 border border-rose-500/30 text-rose-300">
                                ⛔ موقوف
                              </span>
                            ) : isExpired ? (
                              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/15 border border-amber-500/30 text-amber-300">
                                ⏰ منتهي
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                                ✅ نشط
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Shared Network Alert Warning */}
                        {sub.sharedAlert && (
                          <div className="p-2 rounded-lg bg-rose-950/80 border border-rose-500/50 text-[11px] text-rose-200 flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1 font-bold">
                              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                              {sub.sharedAlert}
                            </span>
                            <button
                              onClick={() => handleUpdateSubscription(sub.id, { clearSharedAlert: true })}
                              className="text-xs text-rose-300 underline cursor-pointer shrink-0"
                            >
                              مسح
                            </button>
                          </div>
                        )}

                        {/* Bound Hotspot Host Badge */}
                        {sub.boundHost && (
                          <div className="px-2.5 py-1.5 rounded-lg bg-sky-500/10 border border-sky-500/30 text-[11px] text-sky-300 flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 font-semibold" dir="ltr">
                              <Globe className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                              <span>صفحة الشبكة: {sub.boundHost}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpdateSubscription(sub.id, { boundHost: '' })}
                              className="text-[10px] text-slate-400 hover:text-rose-300 underline cursor-pointer shrink-0"
                              title="إلغاء إلزام الدخول من صفحة الشبكة"
                            >
                              فتح مباشر
                            </button>
                          </div>
                        )}

                        {/* Info details chips */}
                        <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-slate-400">
                          <div className="bg-[#070b12] p-2 rounded-lg border border-slate-800/80">
                            <span className="text-slate-500 block mb-0.5">الصلاحية:</span>
                            <span className={isExpired ? 'text-rose-400 font-bold' : 'text-slate-200 font-semibold'}>
                              {isExpired ? 'انتهت' : `متبقي ${remDays} يوم`}
                            </span>
                          </div>

                          <div className="bg-[#070b12] p-2 rounded-lg border border-slate-800/80">
                            <span className="text-slate-500 block mb-0.5">المشاهدون الآن:</span>
                            <span className="text-sky-400 font-bold flex items-center gap-1">
                              <Radio className="w-3 h-3 animate-pulse" />
                              {sub.onlineViewers || 0} متصل
                            </span>
                          </div>
                        </div>

                        {/* Device / Anti-Sharing info */}
                        <div className="flex items-center justify-between text-[11px] pt-1 text-slate-400">
                          <span>
                            الأجهزة: {sub.activeDevices.length} / {sub.maxDevices}
                          </span>
                          <button
                            onClick={() =>
                              handleUpdateSubscription(sub.id, {
                                toggleNetworkLock: true,
                                networkLockEnabled: sub.networkLockEnabled === false,
                              })
                            }
                            className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded cursor-pointer transition-colors ${
                              sub.networkLockEnabled !== false
                                ? 'bg-blue-500/10 text-blue-300 border border-blue-500/30 hover:bg-blue-500/20'
                                : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/20'
                            }`}
                            title="انقر لتبديل وضع حظر الـ IP أو السماح بدمج الخطوط Multi-WAN"
                          >
                            {sub.networkLockEnabled !== false ? (
                              <>
                                <Lock className="w-2.5 h-2.5" />
                                <span>مقفل على راوتر واحد</span>
                              </>
                            ) : (
                              <>
                                <Unlock className="w-2.5 h-2.5" />
                                <span>مفتوح لدمج الخطوط (Multi-WAN)</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Action Buttons Grid */}
                      <div className="space-y-2 pt-2 border-t border-slate-800/80">
                        {/* Fast Copy & Share Row */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          <a
                            href={openLiveHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/40 text-amber-300 text-[11px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                            title="فتح صفحة البث المباشر SAMI PLUS+ لهذه الشبكة"
                          >
                            <Tv className="w-3 h-3" />
                            <span>فتح البث</span>
                          </a>

                          <button
                            onClick={() => copyText(`code_${sub.id}`, sub.code)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                            title="نسخ الكود"
                          >
                            {copiedKey === `code_${sub.id}` ? <Check className="w-3 h-3 text-emerald-400" /> : <Hash className="w-3 h-3" />}
                            <span>نسخ الكود</span>
                          </button>

                          <button
                            onClick={() => copyText(`url_${sub.id}`, livePageUrl)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                            title="نسخ رابط المشاهدة"
                          >
                            {copiedKey === `url_${sub.id}` ? <Check className="w-3 h-3 text-emerald-400" /> : <ExternalLink className="w-3 h-3" />}
                            <span>رابط البث</span>
                          </button>

                          <a
                            href={downloadHtmlUrl}
                            download={`live-${sub.code}.html`}
                            className="p-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                            title="تحميل ملف live.html المبرمج لهذه الشبكة"
                          >
                            <Download className="w-3 h-3" />
                            <span>ملف live.html</span>
                          </a>
                        </div>

                        {/* WhatsApp Direct Notification button */}
                        {cleanPhone && (
                          <a
                            href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(whatsappMsg)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>إرسال بيانات الاشتراك عبر واتساب للعميل</span>
                          </a>
                        )}

                        {/* Dedicated Edit Network Owner & Subscription button */}
                        <button
                          type="button"
                          onClick={() => setEditingSubscription(sub)}
                          className="w-full py-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/40 text-blue-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-blue-400" />
                          <span>تعديل بيانات صاحب الشبكة والاشتراك</span>
                        </button>

                        {/* Renewal & Control Row */}
                        <div className="flex items-center justify-between gap-1.5 pt-1">
                          {/* Quick Extend dropdown / buttons */}
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleUpdateSubscription(sub.id, { addDays: 30 })}
                              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer"
                              title="تجديد +30 يوم"
                            >
                              +30 يوم
                            </button>
                            <button
                              onClick={() => handleUpdateSubscription(sub.id, { addDays: 90 })}
                              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer"
                              title="تجديد +90 يوم"
                            >
                              +90 يوم
                            </button>
                            <button
                              onClick={() => handleUpdateSubscription(sub.id, { resetDevices: true })}
                              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer"
                              title="تصفير الأجهزة المسجلة"
                            >
                              تصفير الأجهزة
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              onClick={() =>
                                handleUpdateSubscription(sub.id, {
                                  status: sub.status === 'active' ? 'suspended' : 'active',
                                })
                              }
                              className={`p-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                sub.status === 'active'
                                  ? 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
                                  : 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                              }`}
                              title={sub.status === 'active' ? 'إيقاف البث مؤقتاً (Kill-Switch)' : 'إعادة تفعيل البث'}
                            >
                              {sub.status === 'active' ? 'إيقاف' : 'تفعيل'}
                            </button>

                            <button
                              onClick={() => handleDeleteSubscription(sub.id, sub.clientName)}
                              className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/60 text-rose-400 hover:text-white transition-colors cursor-pointer"
                              title="حذف هذا الكود نهائياً"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: CREATE NEW SUBSCRIPTION GENERATOR */}
        {activeTab === 'create' && (
          <div className="max-w-2xl mx-auto bg-[#0f172a] border border-slate-800 rounded-2xl p-6 space-y-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Plus className="w-5 h-5 text-blue-400" />
                  <span>إصدار وتفعيل اشتراك شبكة جديد</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  توليد كود فوري مخصص مع باقة وسعة الأجهزة المسموحة
                </p>
              </div>

              <button
                type="button"
                onClick={generateRandomCode}
                className="px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>توليد كود عشوائي</span>
              </button>
            </div>

            {createSuccessMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-between">
                <span>{createSuccessMsg}</span>
                <button
                  onClick={() => setActiveTab('subs')}
                  className="px-2.5 py-1 bg-emerald-600 text-white rounded text-[11px] font-bold"
                >
                  الانتقال لقائمة المشتركين
                </button>
              </div>
            )}

            <form onSubmit={handleCreateSubscription} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    اسم الشبكة / العميل / الاستراحة *
                  </label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="مثال: شبكة الريان نت"
                    className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-blue-500 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    رقم الهاتف / الواتساب (اختياري)
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="مثال: 776668370"
                    dir="ltr"
                    className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-blue-500 transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">مدة الباقة *</label>
                  <select
                    value={planDays}
                    onChange={(e) => setPlanDays(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-blue-500"
                  >
                    <option value={1}>تجريبي (24 ساعة)</option>
                    <option value={7}>أسبوعي (7 أيام)</option>
                    <option value={30}>شهري (30 يوم)</option>
                    <option value={90}>3 أشهر (90 يوم)</option>
                    <option value={180}>6 أشهر (180 يوم)</option>
                    <option value={365}>سنوي VIP (365 يوم)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">سعة الأجهزة المتصلة</label>
                  <select
                    value={maxDevices}
                    onChange={(e) => setMaxDevices(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-blue-500"
                  >
                    <option value={500}>شبكة قياسية (500 جهاز)</option>
                    <option value={1000}>شبكة كبرى (1000 جهاز)</option>
                    <option value={200}>استراحة / كافيه (200 جهاز)</option>
                    <option value={50}>شبكة صغيرة (50 جهاز)</option>
                    <option value={5}>عائلي (5 أجهزة)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    كود الشبكة المخصص
                  </label>
                  <input
                    type="text"
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value)}
                    placeholder="NET-XXXX-123"
                    dir="ltr"
                    className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-blue-400 font-bold focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    دومين صفحة كروت الشبكة لإلزام الدخول منها (اختياري)
                  </label>
                  <input
                    type="text"
                    value={boundHost}
                    onChange={(e) => setBoundHost(e.target.value)}
                    placeholder="مثال: www.1.com أو 10.0.0.1 (اتركه فارغاً للفتح المباشر)"
                    dir="ltr"
                    className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-sky-300 focus:outline-hidden focus:border-blue-500"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    إذا كتبت دومين الشبكة هنا، لن يفتح الرابط مباشرة إلا لمن دخل من صفحة الشبكة
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">ملاحظات داخلية (اختياري)</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="مثال: تم سداد الاشتراك نقداً، راوتر بيكو ستيشن"
                    className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={creatingSub}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{creatingSub ? 'جاري إصدار وتثبيت الكود في قاعدة البيانات...' : 'توليد وتفعيل الكود فوراً'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 3: SERVER SETTINGS & BRANDING */}
        {activeTab === 'settings' && (
          <div className="max-w-2xl mx-auto space-y-6">
          <div className="bg-[#0f172a] border border-slate-800 rounded-2xl p-6 space-y-6 shadow-xl">
            <div className="border-b border-slate-800/80 pb-4">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Settings className="w-5 h-5 text-blue-400" />
                <span>إعدادات وهوية السيرفر وبوابة الدخول</span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                التحكم بالاسم المعروض، شريط الأخبار العاجلة، ورقم واتساب الدعم الفني
              </p>
            </div>

            {settingsSavedToast && (
              <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
                ✅ تم حفظ إعدادات السيرفر بنجاح في قاعدة البيانات PostgreSQL!
              </div>
            )}

            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">اسم السيرفر / العلامة التجارية</label>
                <input
                  type="text"
                  value={settings.brandName}
                  onChange={(e) => setSettings({ ...settings, brandName: e.target.value })}
                  placeholder="مثال: نَبض البث المباشر / شباب نت"
                  className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  شريط الإعلانات العاجلة (يظهر أعلى المشغل في كل الصفحات)
                </label>
                <input
                  type="text"
                  value={settings.announcement}
                  onChange={(e) => setSettings({ ...settings, announcement: e.target.value })}
                  placeholder="مثال: ترقبوا اليوم نقل قمة الدوري الإنجليزي في تمام التاسعة مساءً..."
                  className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  رقم واتساب الإدارة (يظهر للعملاء لتجديد الاشتراك عند الإيقاف)
                </label>
                <input
                  type="text"
                  value={settings.whatsappNumber}
                  onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
                  placeholder="مثال: 776668370"
                  dir="ltr"
                  className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div className="p-4 rounded-xl bg-[#070b12] border border-slate-800 space-y-2">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.requireSubscription}
                    onChange={(e) => setSettings({ ...settings, requireSubscription: e.target.checked })}
                    className="w-4 h-4 text-blue-600 rounded bg-slate-900 border-slate-700 cursor-pointer"
                  />
                  <div>
                    <span className="text-xs font-bold text-white block">
                      إلزام كود اشتراك نشط للدخول ومشاهدة البث
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      عند التفعيل، لن يتمكن أي زائر من فتح القنوات إلا بكود اشتراك شبكة صالح
                    </span>
                  </div>
                </label>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{savingSettings ? 'جاري الحفظ...' : 'حفظ الإعدادات في السيرفر'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* WhatsApp 24/7 Gateway Configuration Card */}
          <div className="bg-[#0f172a] border border-emerald-500/30 rounded-2xl p-6 space-y-5 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-emerald-400" />
                  <span>ربط بوابة الواتساب المستقلة (WhatsApp OTP 24/7)</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  اربط بوابة الواتساب الخارجية هنا ليتمكن التطبيق فوراً من إرسال رموز التحقق (OTP)
                </p>
              </div>
              <button
                type="button"
                onClick={fetchWhatsAppStatus}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 self-start cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>فحص الحالة</span>
              </button>
            </div>

            {waStatus && (
              <div
                className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between flex-wrap gap-2 ${
                  waStatus.connected && waStatus.enabled
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                }`}
              >
                <span>
                  {waStatus.connected && waStatus.enabled
                    ? `متصل بالواتساب (+${waStatus.phone || ''}) — جاهز للإرسال`
                    : waStatus.configured
                    ? `الحالة: ${waStatus.lastError || waStatus.status || 'غير متصل'}`
                    : 'غير مربوطة بعد — أدخل رابط البوابة ومفتاح الأمان بالأسفل'}
                </span>
                {typeof waStatus.messagesSent === 'number' && waStatus.configured && (
                  <span className="text-[11px] opacity-80">الرسائل المرسلة: {waStatus.messagesSent}</span>
                )}
              </div>
            )}

            {waToast && (
              <div
                className={`p-3.5 rounded-xl border text-xs font-bold ${
                  waToast.type === 'ok'
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-red-500/15 border-red-500/40 text-red-300'
                }`}
              >
                {waToast.text}
              </div>
            )}

            <form onSubmit={handleSaveWhatsAppConfig} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  رابط بوابة الواتساب (Gateway URL)
                </label>
                <input
                  type="url"
                  value={waUrl}
                  onChange={(e) => setWaUrl(e.target.value)}
                  placeholder="https://whatsapp-gateway.ethiodeploy.app"
                  dir="ltr"
                  required
                  className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-white focus:outline-hidden focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    مفتاح الأمان (WA_API_KEY)
                  </label>
                  <input
                    type="password"
                    value={waApiKey}
                    onChange={(e) => setWaApiKey(e.target.value)}
                    placeholder={waStatus?.hasApiKey ? 'محفوظ (اتركه فارغاً للإبقاء عليه)' : 'أدخل كلمة سر البوابة'}
                    dir="ltr"
                    className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-white focus:outline-hidden focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    رمز الدولة الافتراضي
                  </label>
                  <input
                    type="text"
                    value={waCountryCode}
                    onChange={(e) => setWaCountryCode(e.target.value)}
                    placeholder="967"
                    dir="ltr"
                    className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-white focus:outline-hidden focus:border-emerald-500"
                  />
                </div>
              </div>

              <label className="flex items-center gap-3 p-3.5 rounded-xl bg-[#070b12] border border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={waEnabled}
                  onChange={(e) => setWaEnabled(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded bg-slate-900 border-slate-700 cursor-pointer"
                />
                <span className="text-xs font-bold text-white">تفعيل إرسال رموز التحقق عبر بوابة الواتساب</span>
              </label>

              <button
                type="submit"
                disabled={savingWa}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{savingWa ? 'جاري الربط والتحقق...' : 'حفظ وتفعيل بوابة الواتساب'}</span>
              </button>
            </form>

            <div className="pt-4 border-t border-slate-800/80 space-y-2.5">
              <label className="block text-xs font-semibold text-slate-300">
                تجربة الإرسال الفوري (أدخل رقم واتساب آخر غير الرقم المربوط بالبوابة)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={waTestPhone}
                  onChange={(e) => setWaTestPhone(e.target.value)}
                  placeholder="73xxxxxxx"
                  dir="ltr"
                  className="flex-1 px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-white focus:outline-hidden focus:border-emerald-500"
                />
                <button
                  type="button"
                  disabled={sendingWaTest}
                  onClick={handleSendWhatsAppTest}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-emerald-300 text-xs font-bold rounded-xl border border-emerald-500/30 cursor-pointer"
                >
                  {sendingWaTest ? 'جاري الإرسال...' : 'إرسال اختبار'}
                </button>
              </div>
            </div>
          </div>
          </div>
        )}

        {/* TAB 4: COMPREHENSIVE CONTENT & SERVER CONTROL STUDIO */}
        {activeTab === 'overrides' && (
          <div className="space-y-5">
            {/* Top Studio Sub-Navigation */}
            <div className="bg-[#0f172a] border border-slate-800 rounded-2xl p-4 shadow-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
                <div>
                  <h2 className="text-base font-black text-white flex items-center gap-2">
                    <SlidersHorizontal className="w-5 h-5 text-blue-400" />
                    <span>استوديو التحكم الشامل بالمحتوى والباقات والسيرفرات</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    حجب أو إظهار أي قسم أو باقة أو قناة أو فيلم بضغطة زر، تعديل الأسماء والشعارات، تغيير روابط البث، والتحكم بمصادر السيرفرات
                  </p>
                </div>

                {(overrideToast || serverControlToast) && (
                  <div className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold animate-pulse">
                    {overrideToast || serverControlToast}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStudioSubTab('channels')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    studioSubTab === 'channels'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                      : 'bg-[#070b12] text-slate-300 border border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <Tv className="w-4 h-4" />
                  <span>📺 الباقات والقنوات المباشرة (حجب / تعديل / سيرفرات)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStudioSubTab('servers')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    studioSubTab === 'servers'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                      : 'bg-[#070b12] text-slate-300 border border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <Server className="w-4 h-4" />
                  <span>🌐 التحكم بالسيرفرات والأقسام الرئيسية</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStudioSubTab('vod')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    studioSubTab === 'vod'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                      : 'bg-[#070b12] text-slate-300 border border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  <span>🎬 الأفلام والمسلسلات (حجب / تعديل)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStudioSubTab('add_custom')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    studioSubTab === 'add_custom'
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                      : 'bg-[#070b12] text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/10'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  <span>➕ إضافة قناة أو محتوى خاص</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStudioSubTab('active_list')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    studioSubTab === 'active_list'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                      : 'bg-[#070b12] text-slate-300 border border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <Edit3 className="w-4 h-4" />
                  <span>
                    📋 المحجوبات والتعديلات النشطة (
                    {overrides.filter((o) => o.itemId !== '__SYS_SERVER_CONFIG__' && o.itemId !== '__SYS_WA_CONFIG__').length})
                  </span>
                </button>
              </div>
            </div>

            {/* SUB-TAB 1: SERVERS & MAIN SECTIONS CONTROL */}
            {studioSubTab === 'servers' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Main Website Sections Visibility */}
                <div className="bg-[#0f172a] border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
                  <div className="border-b border-slate-800 pb-3">
                    <h3 className="text-sm font-black text-white flex items-center gap-2">
                      <Layers className="w-4 h-4 text-sky-400" />
                      <span>إظهار أو حجب الأقسام الرئيسية في صفحة المشاهدة (live.html)</span>
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-1">
                      اضغط على أي قسم لإخفائه تماماً عن المشاهدين أو إعادة إظهاره فوراً
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { key: 'tv', title: '📺 باقات البث المباشر', desc: 'قنوات التلفزيون والرياضة المباشرة' },
                      { key: 'matches', title: '⚽ المباريات والملخصات', desc: 'جدول مباريات اليوم والملخصات' },
                      { key: 'movies', title: '🎬 قسم الأفلام', desc: 'جميع باقات الأفلام العربية والأجنبية' },
                      { key: 'vod', title: '🍿 قسم المسلسلات', desc: 'جميع المسلسلات والحلقات الرمضانية' },
                      { key: 'favorites', title: '⭐ قسم المفضلة', desc: 'زر القنوات المفضلة في الشريط العلوي' },
                      { key: 'hero', title: '🖼️ البانر السينمائي المتحرك', desc: 'واجهة العرض العلوية في الصفحة الرئيسية' },
                    ].map((sec) => {
                      const isHidden = serverControl.hiddenMainSections.includes(sec.key);
                      return (
                        <div
                          key={sec.key}
                          className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-3 ${
                            isHidden
                              ? 'bg-rose-950/20 border-rose-500/40'
                              : 'bg-[#070b12] border-slate-800'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-xs font-extrabold text-white">{sec.title}</div>
                              <div className="text-[11px] text-slate-400 mt-0.5">{sec.desc}</div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                                isHidden
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              }`}
                            >
                              {isHidden ? 'محجوب 🚫' : 'ظاهر ✅'}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleMainSection(sec.key)}
                            className={`w-full py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                              isHidden
                                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                : 'bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30'
                            }`}
                          >
                            {isHidden ? 'إظهار هذا القسم للمشاهدين ✅' : 'حجب وإخفاء هذا القسم 🚫'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Upstream Streaming Servers & Xtream Config */}
                <div className="bg-[#0f172a] border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
                  <div className="border-b border-slate-800 pb-3">
                    <h3 className="text-sm font-black text-white flex items-center gap-2">
                      <Server className="w-4 h-4 text-blue-400" />
                      <span>التحكم بمصادر وسيرفرات البث (MASSTV + DramaLive)</span>
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-1">
                      تفعيل أو إيقاف أي مصدر بث، ترتيب الأولوية، وتحديث بيانات سيرفر الـ IPTV
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div className="p-3.5 rounded-xl bg-[#070b12] border border-slate-800 flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-white">سيرفر البث الرئيسي (MASSTV Xtream)</div>
                        <div className="text-[11px] text-slate-400">
                          يزود القنوات الرياضية متعددة الجودات والأفلام والمسلسلات المباشرة
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleSaveServerControl({ enableMasstv: !serverControl.enableMasstv })
                        }
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                          serverControl.enableMasstv
                            ? 'bg-emerald-600 text-white'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {serverControl.enableMasstv ? 'مفعّل ✅' : 'متوقف 🚫'}
                      </button>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#070b12] border border-slate-800 flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-white">سيرفر البث الثاني (DramaLive)</div>
                        <div className="text-[11px] text-slate-400">
                          يزود باقات التلفزيون الاحتياطية وجدول المباريات ومكتبة المصدر الأول
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleSaveServerControl({
                            enableDramaLive: !serverControl.enableDramaLive,
                          })
                        }
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                          serverControl.enableDramaLive
                            ? 'bg-emerald-600 text-white'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {serverControl.enableDramaLive ? 'مفعّل ✅' : 'متوقف 🚫'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          أولوية ترتيب الباقات والبحث
                        </label>
                        <select
                          value={serverControl.primarySource}
                          onChange={(e) =>
                            handleSaveServerControl({
                              primarySource: e.target.value as 'masstv_first' | 'dramalive_first',
                            })
                          }
                          className="w-full px-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white"
                        >
                          <option value="masstv_first">تقديم سيرفر MASSTV أولاً (موصى به)</option>
                          <option value="dramalive_first">تقديم سيرفر DramaLive أولاً</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          وضع تمرير البث الافتراضي
                        </label>
                        <select
                          value={serverControl.defaultPlayMode}
                          onChange={(e) =>
                            handleSaveServerControl({
                              defaultPlayMode: e.target.value as 'auto' | 'proxy' | 'direct',
                            })
                          }
                          className="w-full px-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white"
                        >
                          <option value="auto">تلقائي ذكي (Auto Proxy)</option>
                          <option value="proxy">عبر البروكسي السحابي دائماً</option>
                          <option value="direct">اتصال مباشر من المصدر (Direct)</option>
                        </select>
                      </div>
                    </div>

                    {/* Xtream IPTV Credentials Editor */}
                    <div className="p-4 rounded-xl bg-[#070b12] border border-slate-800 space-y-3 mt-2">
                      <div className="text-xs font-bold text-sky-400 flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5" />
                        <span>إعدادات اتصال سيرفر Xtream IPTV (لتغيير أو تحديث هوست واشتراك السيرفر)</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">رابط السيرفر (Host)</label>
                          <input
                            type="text"
                            dir="ltr"
                            value={serverControl.xtreamHost}
                            onChange={(e) =>
                              setServerControl({ ...serverControl, xtreamHost: e.target.value })
                            }
                            placeholder="http://a1.24tv.tn"
                            className="w-full px-2.5 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-xs font-mono text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">اسم المستخدم (User)</label>
                          <input
                            type="text"
                            dir="ltr"
                            value={serverControl.xtreamUsername}
                            onChange={(e) =>
                              setServerControl({ ...serverControl, xtreamUsername: e.target.value })
                            }
                            placeholder="Username"
                            className="w-full px-2.5 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-xs font-mono text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">كلمة المرور (Pass)</label>
                          <input
                            type="text"
                            dir="ltr"
                            value={serverControl.xtreamPassword}
                            onChange={(e) =>
                              setServerControl({ ...serverControl, xtreamPassword: e.target.value })
                            }
                            placeholder="Password"
                            className="w-full px-2.5 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-xs font-mono text-white"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={savingServerControl}
                        onClick={() => handleSaveServerControl()}
                        className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                      >
                        {savingServerControl
                          ? 'جاري حفظ وتحديث السيرفرات...'
                          : '💾 حفظ وتحديث بيانات السيرفرات الآن'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SUB-TAB 2: LIVE BOUQUETS & CHANNELS VISUAL BROWSER */}
            {studioSubTab === 'channels' && (
              <div className="space-y-4">
                {/* Bouquets Bar */}
                <div className="bg-[#0f172a] border border-slate-800 rounded-2xl p-4 shadow-xl space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black text-white">
                        1️⃣ اختر الباقة أو تحكم بظهور الباقات ({catalogTopics.length} باقة)
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        اضغط على اسم الباقة لعرض قنواتها، أو احجب/أظهر الباقة بالكامل بضغطة زر
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        fetchCatalogTopics();
                        fetchCatalogChannels(selectedCatalogTopic, catalogChannelSearch);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 self-start cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingCatalog ? 'animate-spin' : ''}`} />
                      <span>تحديث القائمة</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 overflow-x-auto pb-2">
                    {catalogTopics.map((tp) => {
                      const isSelected = selectedCatalogTopic === String(tp.id) && !catalogChannelSearch;
                      return (
                        <div
                          key={tp.id}
                          className={`shrink-0 p-2 rounded-xl border transition-all flex items-center gap-2 ${
                            tp.hidden
                              ? 'bg-rose-950/30 border-rose-500/40 opacity-75'
                              : isSelected
                              ? 'bg-blue-600/20 border-blue-500'
                              : 'bg-[#070b12] border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setCatalogChannelSearch('');
                              setSelectedCatalogTopic(String(tp.id));
                              fetchCatalogChannels(String(tp.id), '');
                            }}
                            className="text-right cursor-pointer"
                          >
                            <div className="text-xs font-bold text-white flex items-center gap-1">
                              {tp.pinned && <span title="مثبتة في المقدمة">📌</span>}
                              <span>{tp.name}</span>
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {tp.source} • {tp.hidden ? '🚫 باقة محجوبة' : '✅ باقة ظاهرة'}
                            </div>
                          </button>

                          <div className="flex items-center gap-1 border-r border-slate-800 pr-2 mr-1">
                            <button
                              type="button"
                              title={tp.hidden ? 'إظهار الباقة' : 'حجب الباقة كاملة'}
                              onClick={() =>
                                handleQuickOverrideAction(tp, 'topic', { hidden: !tp.hidden })
                              }
                              className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                                tp.hidden
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-rose-500/20 text-rose-300 hover:bg-rose-600 hover:text-white'
                              }`}
                            >
                              {tp.hidden ? 'إظهار' : 'حجب'}
                            </button>
                            <button
                              type="button"
                              title="تعديل اسم الباقة أو تثبيتها"
                              onClick={() =>
                                setEditingCatalogItem({
                                  id: String(tp.id),
                                  itemType: 'topic',
                                  originalName: tp.originalName || tp.name,
                                  customName: tp.name,
                                  customImage: tp.image || '',
                                  badge: tp.badge || '',
                                  hidden: Boolean(tp.hidden),
                                  pinned: Boolean(tp.pinned),
                                  customStreamUrl: '',
                                  backupStreamUrl: '',
                                  customTopicId: '',
                                  isCustom: Boolean(tp.isCustom),
                                  proxyMode: 'auto',
                                })
                              }
                              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Channels Search & Filter Bar */}
                <div className="bg-[#0f172a] border border-slate-800 rounded-2xl p-4 shadow-xl space-y-4">
                  <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                    <div className="flex-1 flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={catalogChannelSearch}
                          onChange={(e) => setCatalogChannelSearch(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              fetchCatalogChannels(selectedCatalogTopic, catalogChannelSearch);
                            }
                          }}
                          placeholder="ابحث عن أي قناة في جميع السيرفرات (مثل: بي إن، الكاس، MBC، روتانا)..."
                          className="w-full pr-9 pl-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-blue-500"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          fetchCatalogChannels(selectedCatalogTopic, catalogChannelSearch)
                        }
                        className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl cursor-pointer shrink-0"
                      >
                        بحث فوري
                      </button>
                      {catalogChannelSearch && (
                        <button
                          type="button"
                          onClick={() => {
                            setCatalogChannelSearch('');
                            fetchCatalogChannels(selectedCatalogTopic, '');
                          }}
                          className="px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl cursor-pointer shrink-0"
                        >
                          مسح
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto">
                      {[
                        { key: 'all', label: 'الكل' },
                        { key: 'visible', label: 'الظاهرة ✅' },
                        { key: 'hidden', label: 'المحجوبة 🚫' },
                        { key: 'modified', label: 'المثبتة والمعدلة ⭐' },
                      ].map((f) => (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() => setCatalogChannelFilter(f.key as any)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                            catalogChannelFilter === f.key
                              ? 'bg-blue-600 text-white'
                              : 'bg-[#070b12] text-slate-400 border border-slate-800'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Channels Grid */}
                  {loadingCatalog ? (
                    <div className="p-10 text-center text-xs text-slate-400">
                      ⏳ جاري جلب القنوات من السيرفرات...
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[620px] overflow-y-auto pr-1">
                      {catalogChannels
                        .filter((ch) => {
                          if (catalogChannelFilter === 'visible') return !ch.hidden;
                          if (catalogChannelFilter === 'hidden') return Boolean(ch.hidden);
                          if (catalogChannelFilter === 'modified')
                            return Boolean(ch.pinned || ch.isOverridden || ch.customStreamUrl);
                          return true;
                        })
                        .map((ch) => (
                          <div
                            key={ch.id}
                            className={`p-3 rounded-xl border transition-all flex flex-col justify-between gap-3 ${
                              ch.hidden
                                ? 'bg-rose-950/20 border-rose-500/40'
                                : ch.pinned
                                ? 'bg-blue-950/25 border-blue-500/50'
                                : 'bg-[#070b12] border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <img
                                src={ch.image || '/1.webp'}
                                alt={ch.name}
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).src = '/1.webp';
                                }}
                                className="w-11 h-11 rounded-lg object-contain bg-slate-900 border border-slate-800 p-1 shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-extrabold text-white truncate flex items-center gap-1">
                                  {ch.pinned && <span title="مثبتة في المقدمة">📌</span>}
                                  <span className="truncate">{ch.name}</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-1 mt-1">
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                                    {ch.source || 'TV'}
                                  </span>
                                  {ch.badge && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 font-bold">
                                      {ch.badge}
                                    </span>
                                  )}
                                  {ch.customStreamUrl && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">
                                      🔗 سيرفر خاص
                                    </span>
                                  )}
                                  <span
                                    className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                                      ch.hidden
                                        ? 'bg-rose-500/20 text-rose-300'
                                        : 'bg-emerald-500/15 text-emerald-300'
                                    }`}
                                  >
                                    {ch.hidden ? 'محجوبة 🚫' : 'ظاهرة ✅'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-800/80">
                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickOverrideAction(ch, 'channel', { hidden: !ch.hidden })
                                }
                                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                                  ch.hidden
                                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                    : 'bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30'
                                }`}
                              >
                                {ch.hidden ? 'إظهار ✅' : 'حجب 🚫'}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickOverrideAction(ch, 'channel', { pinned: !ch.pinned })
                                }
                                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                                  ch.pinned
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                                }`}
                              >
                                {ch.pinned ? 'مثبتة 📌' : 'تثبيت 📌'}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setEditingCatalogItem({
                                    id: String(ch.id),
                                    itemType: 'channel',
                                    originalName: ch.originalName || ch.name,
                                    customName: ch.name,
                                    customImage: ch.image || '',
                                    badge: ch.badge || '',
                                    hidden: Boolean(ch.hidden),
                                    pinned: Boolean(ch.pinned),
                                    customStreamUrl: ch.customStreamUrl || '',
                                    backupStreamUrl: ch.backupStreamUrl || '',
                                    customTopicId: ch.customTopicId || selectedCatalogTopic,
                                    isCustom: Boolean(ch.isCustom),
                                    proxyMode: ch.proxyMode || 'auto',
                                  })
                                }
                                className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-blue-600 text-slate-200 hover:text-white text-[11px] font-bold transition-colors cursor-pointer"
                              >
                                تعديل / سيرفر ⚙️
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SUB-TAB 3: MOVIES & SERIES VISUAL BROWSER */}
            {studioSubTab === 'vod' && (
              <div className="bg-[#0f172a] border border-slate-800 rounded-2xl p-4 shadow-xl space-y-4">
                <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCatalogVodMode('movies');
                        fetchCatalogVod('movies', catalogVodSearch);
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                        catalogVodMode === 'movies'
                          ? 'bg-blue-600 text-white'
                          : 'bg-[#070b12] text-slate-300 border border-slate-800'
                      }`}
                    >
                      🎬 الأفلام (Movies)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCatalogVodMode('series');
                        fetchCatalogVod('series', catalogVodSearch);
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                        catalogVodMode === 'series'
                          ? 'bg-blue-600 text-white'
                          : 'bg-[#070b12] text-slate-300 border border-slate-800'
                      }`}
                    >
                      🍿 المسلسلات (Series)
                    </button>
                  </div>

                  <div className="flex-1 flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={catalogVodSearch}
                        onChange={(e) => setCatalogVodSearch(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            fetchCatalogVod(catalogVodMode, catalogVodSearch);
                          }
                        }}
                        placeholder="ابحث عن فيلم أو مسلسل لحجبه أو تعديله أو تثبيته..."
                        className="w-full pr-9 pl-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => fetchCatalogVod(catalogVodMode, catalogVodSearch)}
                      className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl cursor-pointer"
                    >
                      بحث
                    </button>
                  </div>
                </div>

                {loadingVodCatalog ? (
                  <div className="p-10 text-center text-xs text-slate-400">
                    ⏳ جاري جلب قائمة الأفلام والمسلسلات...
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[620px] overflow-y-auto pr-1">
                    {catalogVodItems.map((item) => (
                      <div
                        key={item.id}
                        className={`p-3 rounded-xl border transition-all flex flex-col justify-between gap-3 ${
                          item.hidden
                            ? 'bg-rose-950/20 border-rose-500/40'
                            : item.pinned
                            ? 'bg-blue-950/25 border-blue-500/50'
                            : 'bg-[#070b12] border-slate-800'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <img
                            src={item.image || '/1.webp'}
                            alt={item.name}
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = '/1.webp';
                            }}
                            className="w-12 h-16 rounded-lg object-cover bg-slate-900 border border-slate-800 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-extrabold text-white line-clamp-2">
                              {item.pinned && '📌 '}
                              {item.name}
                            </div>
                            <div className="flex flex-wrap items-center gap-1 mt-1.5">
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                                {item.source}
                              </span>
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                                  item.hidden
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : 'bg-emerald-500/15 text-emerald-300'
                                }`}
                              >
                                {item.hidden ? 'محجوب 🚫' : 'ظاهر ✅'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-800/80">
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickOverrideAction(item, 'vod', { hidden: !item.hidden })
                            }
                            className={`py-1.5 px-2 rounded-lg text-[11px] font-bold cursor-pointer ${
                              item.hidden
                                ? 'bg-emerald-600 text-white'
                                : 'bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30'
                            }`}
                          >
                            {item.hidden ? 'إظهار ✅' : 'حجب 🚫'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickOverrideAction(item, 'vod', { pinned: !item.pinned })
                            }
                            className={`py-1.5 px-2 rounded-lg text-[11px] font-bold cursor-pointer ${
                              item.pinned
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                            }`}
                          >
                            {item.pinned ? 'مثبت 📌' : 'تثبيت 📌'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingCatalogItem({
                                id: String(item.id),
                                itemType: 'vod',
                                originalName: item.originalName || item.name,
                                customName: item.name,
                                customImage: item.image || '',
                                badge: item.badge || '',
                                hidden: Boolean(item.hidden),
                                pinned: Boolean(item.pinned),
                                customStreamUrl: item.customStreamUrl || '',
                                backupStreamUrl: item.backupStreamUrl || '',
                                customTopicId: '',
                                isCustom: Boolean(item.isCustom),
                                proxyMode: item.proxyMode || 'auto',
                              })
                            }
                            className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-blue-600 text-slate-200 hover:text-white text-[11px] font-bold cursor-pointer"
                          >
                            تعديل ⚙️
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* SUB-TAB 4: ADD CUSTOM CHANNEL / VOD / BOUQUET */}
            {studioSubTab === 'add_custom' && (
              <div className="bg-[#0f172a] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                <div className="border-b border-slate-800/80 pb-3">
                  <h3 className="text-sm font-black text-white flex items-center gap-2">
                    <Plus className="w-4 h-4 text-emerald-400" />
                    <span>إضافة قناة بث مباشر خاصة أو فيلم أو تعديل بمعرّف محدد</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    يمكنك إضافة قناة جديدة خاصة بشبكتك مع رابط البث المباشر (`m3u8` أو `mp4`) وستظهر فوراً للمشاهدين في الباقة المختارة
                  </p>
                </div>

                <form onSubmit={handleSaveOverride} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">نوع المحتوى</label>
                    <select
                      value={ovItemType}
                      onChange={(e) => setOvItemType(e.target.value as any)}
                      className="w-full px-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white"
                    >
                      <option value="channel">📺 قناة بث مباشر</option>
                      <option value="vod">🎬 فيلم أو فيديو خاص</option>
                      <option value="topic">📂 قسم / باقة جديدة</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      الاسم المعروض للمشاهدين *
                    </label>
                    <input
                      type="text"
                      required
                      value={ovCustomName}
                      onChange={(e) => setOvCustomName(e.target.value)}
                      placeholder="مثال: قناة شباب نت الرياضية 1 HD"
                      className="w-full px-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      الباقة التي تظهر فيها القناة
                    </label>
                    <select
                      value={ovCustomTopicId}
                      onChange={(e) => setOvCustomTopicId(e.target.value)}
                      className="w-full px-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white"
                    >
                      <option value="hot_now">الأكثر مشاهدة 🔥 (تظهر في الرئيسية أيضاً)</option>
                      {catalogTopics.map((tp) => (
                        <option key={tp.id} value={tp.id}>
                          {tp.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      رابط سيرفر البث الأساسي (m3u8 أو mp4)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={ovCustomStreamUrl}
                      onChange={(e) => setOvCustomStreamUrl(e.target.value)}
                      placeholder="https://example.com/live/stream.m3u8"
                      className="w-full px-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-sky-300"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      رابط سيرفر احتياطي ثانٍ (اختياري)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={ovBackupStreamUrl}
                      onChange={(e) => setOvBackupStreamUrl(e.target.value)}
                      placeholder="https://backup-server.com/stream.m3u8"
                      className="w-full px-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-slate-300"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      رابط الشعار / الصورة (اختياري)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={ovCustomImage}
                      onChange={(e) => setOvCustomImage(e.target.value)}
                      placeholder="https://example.com/logo.png"
                      className="w-full px-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      شارة مميزة (Badge)
                    </label>
                    <input
                      type="text"
                      value={ovBadge}
                      onChange={(e) => setOvBadge(e.target.value)}
                      placeholder="مثال: حصري 4K"
                      className="w-full px-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      معرّف مخصص (اتركه فارغاً للتوليد التلقائي)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={ovItemId}
                      onChange={(e) => setOvItemId(e.target.value)}
                      placeholder="تلقائي للقنوات الجديدة أو اكتب ID قناة حالية"
                      className="w-full px-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-slate-400"
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ovPinned}
                        onChange={(e) => setOvPinned(e.target.checked)}
                        className="w-4 h-4 rounded text-blue-600"
                      />
                      <span>📌 تثبيت في أول القائمة (تظهر في المقدمة دائماً)</span>
                    </label>

                    <button
                      type="submit"
                      disabled={savingOverride}
                      className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                    >
                      {savingOverride ? 'جاري الحفظ...' : '➕ حفظ ونشر فوراً'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* SUB-TAB 5: ACTIVE OVERRIDES & BLOCKED ITEMS TABLE */}
            {studioSubTab === 'active_list' && (
              <div className="bg-[#0f172a] border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-white">
                    جميع القنوات والباقات والأفلام المحجوبة أو المعدلة حالياً (
                    {overrides.filter((o) => o.itemId !== '__SYS_SERVER_CONFIG__' && o.itemId !== '__SYS_WA_CONFIG__').length})
                  </h3>
                </div>
                {overrides.filter((o) => o.itemId !== '__SYS_SERVER_CONFIG__' && o.itemId !== '__SYS_WA_CONFIG__').length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    لا توجد عناصر محجوبة أو معدلة حالياً.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-[#070b12] text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="py-2.5 px-4">الاسم</th>
                          <th className="py-2.5 px-4">النوع</th>
                          <th className="py-2.5 px-4">الحالة</th>
                          <th className="py-2.5 px-4">الشارة / السيرفر</th>
                          <th className="py-2.5 px-4">إجراء</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {overrides
                          .filter((o) => o.itemId !== '__SYS_SERVER_CONFIG__' && o.itemId !== '__SYS_WA_CONFIG__')
                          .map((ov) => (
                            <tr key={ov.itemId} className="hover:bg-slate-800/40">
                              <td className="py-2.5 px-4">
                                <div className="text-white font-bold">
                                  {ov.pinned && '📌 '}
                                  {ov.customName || ov.originalName}
                                </div>
                                <div className="text-[10px] font-mono text-slate-500">{ov.itemId}</div>
                              </td>
                              <td className="py-2.5 px-4 text-slate-300">
                                {ov.itemType === 'channel'
                                  ? '📺 قناة'
                                  : ov.itemType === 'topic'
                                  ? '📂 باقة'
                                  : '🎬 فيلم/مسلسل'}
                              </td>
                              <td className="py-2.5 px-4">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    ov.hidden
                                      ? 'bg-rose-500/20 text-rose-300'
                                      : 'bg-emerald-500/20 text-emerald-300'
                                  }`}
                                >
                                  {ov.hidden ? 'محجوب 🚫' : 'ظاهر ومعدل ✅'}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-sky-400 font-semibold">
                                {ov.badge || '-'}
                                {ov.customStreamUrl ? ' • 🔗 سيرفر خاص' : ''}
                              </td>
                              <td className="py-2.5 px-4 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingCatalogItem({
                                      id: ov.itemId,
                                      itemType: ov.itemType,
                                      originalName: ov.originalName || ov.customName,
                                      customName: ov.customName,
                                      customImage: ov.customImage || '',
                                      badge: ov.badge || '',
                                      hidden: Boolean(ov.hidden),
                                      pinned: Boolean(ov.pinned),
                                      customStreamUrl: ov.customStreamUrl || '',
                                      backupStreamUrl: ov.backupStreamUrl || '',
                                      customTopicId: ov.customTopicId || 'hot_now',
                                      isCustom: Boolean(ov.isCustom),
                                      proxyMode: ov.proxyMode || 'auto',
                                    })
                                  }
                                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-blue-600 text-slate-200 hover:text-white text-[11px] font-bold cursor-pointer"
                                >
                                  تعديل
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteOverride(ov.itemId)}
                                  className="px-2.5 py-1 rounded bg-rose-500/15 hover:bg-rose-600 text-rose-300 hover:text-white text-[11px] font-bold cursor-pointer"
                                >
                                  إلغاء / استعادة الأصلي
                                </button>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* MODAL FOR EDITING ANY CHANNEL / TOPIC / VOD & ITS STREAM SERVERS */}
            {editingCatalogItem && (
              <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-[#0f172a] border border-slate-700 rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div>
                      <h3 className="text-sm font-black text-white">
                        ⚙️ تعديل العنصر والتحكم بالسيرفر ({editingCatalogItem.originalName})
                      </h3>
                      <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                        ID: {editingCatalogItem.id}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingCatalogItem(null)}
                      className="text-slate-400 hover:text-white text-sm font-bold cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        الاسم المخصص للعرض
                      </label>
                      <input
                        type="text"
                        value={editingCatalogItem.customName}
                        onChange={(e) =>
                          setEditingCatalogItem({
                            ...editingCatalogItem,
                            customName: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          الشارة المميزة (Badge)
                        </label>
                        <input
                          type="text"
                          value={editingCatalogItem.badge}
                          onChange={(e) =>
                            setEditingCatalogItem({
                              ...editingCatalogItem,
                              badge: e.target.value,
                            })
                          }
                          placeholder="مثال: FHD • بدون تقطيع"
                          className="w-full px-3 py-2 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          رابط صورة / شعار مخصص
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={editingCatalogItem.customImage}
                          onChange={(e) =>
                            setEditingCatalogItem({
                              ...editingCatalogItem,
                              customImage: e.target.value,
                            })
                          }
                          placeholder="https://..."
                          className="w-full px-3 py-2 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-white"
                        />
                      </div>
                    </div>

                    {editingCatalogItem.itemType !== 'topic' && (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-sky-400 mb-1">
                            🔗 رابط سيرفر البث المخصص الأساسي (يستبدل السيرفر الأصلي فوراً)
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={editingCatalogItem.customStreamUrl}
                            onChange={(e) =>
                              setEditingCatalogItem({
                                ...editingCatalogItem,
                                customStreamUrl: e.target.value,
                              })
                            }
                            placeholder="اتركه فارغاً لاستخدام سيرفر القناة الأصلي، أو ضع رابط .m3u8 / .mp4"
                            className="w-full px-3 py-2 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-sky-300"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">
                              رابط سيرفر احتياطي ثانٍ (اختياري)
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              value={editingCatalogItem.backupStreamUrl}
                              onChange={(e) =>
                                setEditingCatalogItem({
                                  ...editingCatalogItem,
                                  backupStreamUrl: e.target.value,
                                })
                              }
                              placeholder="https://backup.m3u8"
                              className="w-full px-3 py-2 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-slate-300"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1">
                              طريقة تمرير البث
                            </label>
                            <select
                              value={editingCatalogItem.proxyMode}
                              onChange={(e) =>
                                setEditingCatalogItem({
                                  ...editingCatalogItem,
                                  proxyMode: e.target.value as 'auto' | 'proxy' | 'direct',
                                })
                              }
                              className="w-full px-3 py-2 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white"
                            >
                              <option value="auto">تلقائي (عبر بروكسي السيرفر)</option>
                              <option value="proxy">إجبار البروكسي السحابي</option>
                              <option value="direct">مباشر بدون بروكسي (Direct)</option>
                            </select>
                          </div>
                        </div>
                      </>
                    )}

                    <div className="flex flex-wrap items-center gap-4 pt-2">
                      <label className="flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingCatalogItem.pinned}
                          onChange={(e) =>
                            setEditingCatalogItem({
                              ...editingCatalogItem,
                              pinned: e.target.checked,
                            })
                          }
                          className="w-4 h-4 rounded"
                        />
                        <span>📌 تثبيت في أول القائمة</span>
                      </label>

                      <label className="flex items-center gap-2 text-xs font-bold text-rose-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingCatalogItem.hidden}
                          onChange={(e) =>
                            setEditingCatalogItem({
                              ...editingCatalogItem,
                              hidden: e.target.checked,
                            })
                          }
                          className="w-4 h-4 rounded"
                        />
                        <span>🚫 حجب وإخفاء عن المشاهدين</span>
                      </label>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => setEditingCatalogItem(null)}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await handleQuickOverrideAction(
                          { id: editingCatalogItem.id, originalName: editingCatalogItem.originalName },
                          editingCatalogItem.itemType,
                          {
                            customName: editingCatalogItem.customName,
                            customImage: editingCatalogItem.customImage,
                            badge: editingCatalogItem.badge,
                            hidden: editingCatalogItem.hidden,
                            pinned: editingCatalogItem.pinned,
                            customStreamUrl: editingCatalogItem.customStreamUrl,
                            backupStreamUrl: editingCatalogItem.backupStreamUrl,
                            customTopicId: editingCatalogItem.customTopicId,
                            isCustom: editingCatalogItem.isCustom,
                            proxyMode: editingCatalogItem.proxyMode,
                          }
                        );
                        setEditingCatalogItem(null);
                      }}
                      className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
                    >
                      💾 حفظ التعديلات فوراً
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: MIKROTIK INTEGRATION & API */}
        {activeTab === 'api' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="bg-[#0f172a] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Code2 className="w-5 h-5 text-blue-400" />
                <span>ربط شبكات المايكروتك (Hotspot Integration)</span>
              </h2>
              <p className="text-xs text-slate-400">
                يمكنك دمج زر البث المباشر داخل صفحة الدخول `login.html` أو صفحة الحالة `status.html` في سيرفر المايكروتك بنقرة واحدة.
              </p>

              <div className="space-y-3 pt-2">
                <div className="p-3.5 rounded-xl bg-[#070b12] border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-300">1. كود الزر لصفحة المايكروتك (HTML):</span>
                    <button
                      onClick={() =>
                        copyText(
                          'mikrotik_btn',
                          `<a href="${serverOrigin}/live.html?code=YOUR_CODE_HERE" target="_blank" style="display:inline-block;padding:12px 24px;background:#2563eb;color:#fff;border-radius:12px;font-weight:bold;text-decoration:none;">📺 البث المباشر والمباريات</a>`
                        )
                      }
                      className="text-blue-400 hover:text-blue-300 text-xs font-semibold cursor-pointer flex items-center gap-1"
                    >
                      {copiedKey === 'mikrotik_btn' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>نسخ الكود</span>
                    </button>
                  </div>
                  <pre className="p-2.5 rounded bg-black/60 text-[11px] font-mono text-emerald-400 overflow-x-auto text-left" dir="ltr">
{`<a href="${serverOrigin}/live.html?code=YOUR_CODE_HERE" target="_blank">
  📺 البث المباشر والمباريات
</a>`}
                  </pre>
                </div>

                <div className="p-3.5 rounded-xl bg-[#070b12] border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-300">2. رابط الـ API للتحقق من كود الشبكة برمجياً:</span>
                    <button
                      onClick={() => copyText('api_endpoint', `${serverOrigin}/api/subscriptions/verify`)}
                      className="text-blue-400 hover:text-blue-300 text-xs font-semibold cursor-pointer flex items-center gap-1"
                    >
                      {copiedKey === 'api_endpoint' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>نسخ الرابط</span>
                    </button>
                  </div>
                  <pre className="p-2.5 rounded bg-black/60 text-[11px] font-mono text-sky-400 overflow-x-auto text-left" dir="ltr">
{`POST ${serverOrigin}/api/subscriptions/verify
Headers: { "Content-Type": "application/json" }
Body: { "code": "NET-XXXX" }`}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB: DERBY LIVE APP CONTROL PANEL */}
        {activeTab === 'app' && (
          <DerbyAppControlTab
            appUsers={appUsers}
            waStatus={waStatus}
            templates={waTemplates}
            defaultTemplates={waDefaultTemplates}
            autoEvents={waAutoEvents}
            settings={settings}
            onChangeTemplates={setWaTemplates}
            onChangeAutoEvents={setWaAutoEvents}
            onChangeSettings={setSettings}
            onSaveSettings={handleSaveSettings}
            savingSettings={savingSettings}
            settingsSavedToast={settingsSavedToast}
            buildAuthHeaders={buildAuthHeaders}
            onRefreshAll={async () => {
              await Promise.all([fetchAdminData(), fetchWhatsAppStatus()]);
            }}
            serverOrigin={serverOrigin}
          />
        )}

        {/* TAB 6: SERVER DIAGNOSTICS & STABILITY */}
        {activeTab === 'diagnostics' && (
          <div className="max-w-2xl mx-auto bg-[#0f172a] border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Activity className="w-5 h-5 text-blue-400" />
                  <span>فحص صحة واستقرار السيرفر وقاعدة البيانات</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  قياس سرعة الاستجابة الحية (Latency) وفحص اتصال السيرفر وسرعة وسيط البث
                </p>
              </div>

              <button
                onClick={runDiagnostics}
                disabled={diagRunning}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${diagRunning ? 'animate-spin' : ''}`} />
                <span>{diagRunning ? 'جاري الفحص...' : 'إعادة الفحص'}</span>
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-[#070b12] border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-white">سيرفر واجهة الويب والـ API</div>
                  <div className="text-[11px] text-slate-500">جاهزية منفذ التطبيق واستجابة السيرفر</div>
                </div>
                <div className="text-left font-mono">
                  {diagResults?.serverHealth?.ok ? (
                    <span className="text-emerald-400 text-xs font-bold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> يعمل ({diagResults.serverHealth.rtt}ms)
                    </span>
                  ) : (
                    <span className="text-rose-400 text-xs font-bold">غير مستجيب</span>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#070b12] border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-white">وسيط تحويل البث (Stream Proxy)</div>
                  <div className="text-[11px] text-slate-500">جاهزية ضغط 360p وتجاوز حماية الدومين</div>
                </div>
                <div className="text-left font-mono">
                  {diagResults?.streamProxy?.ok ? (
                    <span className="text-emerald-400 text-xs font-bold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> جاهز ({diagResults.streamProxy.rtt}ms)
                    </span>
                  ) : (
                    <span className="text-rose-400 text-xs font-bold">فشل الاتصال</span>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#070b12] border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-white">قاعدة البيانات السحابية (PostgreSQL)</div>
                  <div className="text-[11px] text-slate-500">مزامنة اشتراكات الشبكات والتعديلات المخصصة</div>
                </div>
                <div className="text-left font-mono">
                  {diagResults?.dbStatus?.ok ? (
                    <span className="text-emerald-400 text-xs font-bold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> متصلة ({diagResults.dbStatus.count} سجل)
                    </span>
                  ) : (
                    <span className="text-rose-400 text-xs font-bold">خطأ في الاتصال</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <EditSubscriptionModal
        isOpen={Boolean(editingSubscription)}
        onClose={() => setEditingSubscription(null)}
        subscription={editingSubscription}
        onSave={async (id, payload) => {
          await handleUpdateSubscription(id, payload);
          setEditingSubscription(null);
        }}
        serverOrigin={serverOrigin}
      />
    </div>
  );
};
