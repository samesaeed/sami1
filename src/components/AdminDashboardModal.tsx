import React, { useEffect, useState } from 'react';
import {
  X,
  Users,
  Edit3,
  Settings,
  Code2,
  Plus,
  Trash2,
  Copy,
  Check,
  RefreshCw,
  ShieldCheck,
  Ban,
  CheckCircle2,
  RotateCcw,
  CalendarPlus,
  Sparkles,
  Download,
  ExternalLink,
  Radio,
  LogIn,
  LogOut,
  Lock,
  Unlock,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { EditSubscriptionModal } from './EditSubscriptionModal.tsx';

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
  onlineViewers?: number;
  activeIps?: string[];
  networkLockEnabled?: boolean;
  boundIp?: string;
  boundHost?: string;
  sharedAlert?: string;
  status: 'active' | 'suspended';
  notes?: string;
  announcement?: string;
  whatsapp?: string;
  portalPin?: string;
  pinnedMatch?: string;
  freeMatchesOnly?: boolean;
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
  serverConfig?: any;
  updatedAt: string;
}

export interface ServerSettings {
  brandName: string;
  announcement: string;
  requireSubscription: boolean;
  whatsappNumber: string;
  defaultFgCode: string;
}

interface AdminDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSettingsUpdated: () => void;
  initialEditItem?: {
    id: string;
    type: 'vod' | 'channel' | 'topic';
    originalName: string;
    currentName: string;
    currentImage?: string;
    currentBadge?: string;
  } | null;
}

export const AdminDashboardModal: React.FC<AdminDashboardModalProps> = ({
  isOpen,
  onClose,
  onSettingsUpdated,
  initialEditItem,
}) => {
  const { user, signInWithGoogle, logout, getFreshToken } = useAuth();
  const [activeTab, setActiveTab] = useState<'subs' | 'overrides' | 'settings' | 'api'>('subs');
  const [loading, setLoading] = useState(false);

  const [subscriptions, setSubscriptions] = useState<SubscriberRecord[]>([]);
  const [editingSubscription, setEditingSubscription] = useState<SubscriberRecord | null>(null);
  const [overrides, setOverrides] = useState<ContentOverride[]>([]);
  const [settings, setSettings] = useState<ServerSettings>({
    brandName: 'نَبض البث المباشر',
    announcement: '',
    requireSubscription: false,
    whatsappNumber: '',
    defaultFgCode: '232425',
  });

  // New Subscription Form State
  const [clientName, setClientName] = useState('');
  const [phone, setPhone] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [planDays, setPlanDays] = useState<number>(30);
  const [maxDevices, setMaxDevices] = useState<number>(500);
  const [notes, setNotes] = useState('');
  const [creatingSub, setCreatingSub] = useState(false);

  // Content Override Form State
  const [ovItemId, setOvItemId] = useState('');
  const [ovItemType, setOvItemType] = useState<'vod' | 'channel' | 'topic'>('vod');
  const [ovOriginalName, setOvOriginalName] = useState('');
  const [ovCustomName, setOvCustomName] = useState('');
  const [ovCustomImage, setOvCustomImage] = useState('');
  const [ovBadge, setOvBadge] = useState('');
  const [savingOverride, setSavingOverride] = useState(false);

  // Settings Form State
  const [savingSettings, setSavingSettings] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      const headers = await buildAuthHeaders(false);
      const res = await fetch(`/api/admin/data?t=${Date.now()}`, { cache: 'no-store', headers });
      const data = await res.json();
      if (data.settings) setSettings(data.settings);
      if (Array.isArray(data.subscriptions)) setSubscriptions(data.subscriptions);
      if (Array.isArray(data.overrides)) setOverrides(data.overrides);
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchAdminData();
      if (initialEditItem) {
        setActiveTab('overrides');
        setOvItemId(initialEditItem.id);
        setOvItemType(initialEditItem.type);
        setOvOriginalName(initialEditItem.originalName);
        setOvCustomName(initialEditItem.currentName);
        setOvCustomImage(initialEditItem.currentImage || '');
        setOvBadge(initialEditItem.currentBadge || '');
      }
    }
  }, [isOpen, initialEditItem]);

  if (!isOpen) return null;

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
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
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.subscription) {
        setSubscriptions((prev) => [data.subscription, ...prev]);
        setClientName('');
        setPhone('');
        setCustomCode('');
        setNotes('');
        onSettingsUpdated();
      }
    } finally {
      setCreatingSub(false);
    }
  };

  const handleUpdateSubscription = async (id: string, payload: Record<string, any>) => {
    // Instant optimistic update (0ms latency)
    setSubscriptions((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const updated = { ...s, ...payload };
        if (payload.status) updated.status = payload.status;
        if (payload.clientName) updated.clientName = payload.clientName;
        if (payload.code) updated.code = payload.code;
        if (payload.phone !== undefined) updated.phone = payload.phone;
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

  const handleDeleteSubscription = async (id: string) => {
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

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ovItemId.trim() || !ovCustomName.trim()) return;
    setSavingOverride(true);
    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch('/api/admin/override', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          itemId: ovItemId.trim(),
          itemType: ovItemType,
          originalName: ovOriginalName.trim() || ovCustomName.trim(),
          customName: ovCustomName.trim(),
          customImage: ovCustomImage.trim(),
          badge: ovBadge.trim(),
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
        onSettingsUpdated();
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const serverOrigin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://ais-pre-i5gmyegjqeeavqyda4k2dy-30504030341.europe-west2.run.app';

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div className="bg-[#121824] border border-slate-800 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#0d121c]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                لوحة إدارة السيرفر والاشتراكات والربط (المشروع الثاني)
              </h2>
              <p className="text-xs text-slate-400">
                تحكم كامل بأكواد المشتركين، تعديل أسماء المسلسلات والقنوات، وواجهات البرمجة API
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <button
                onClick={logout}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                title={user.email || ''}
              >
                <LogOut className="w-3.5 h-3.5 text-slate-400" />
                <span className="hidden sm:inline">{user.email}</span>
              </button>
            ) : (
              <button
                onClick={() => signInWithGoogle().catch(() => {})}
                className="px-2.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-xs text-blue-300 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>تسجيل دخول</span>
              </button>
            )}
            <button
              onClick={fetchAdminData}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 pt-3 border-b border-slate-800 bg-[#0f1520] flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab('subs')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'subs'
                ? 'border-blue-500 text-blue-400 bg-blue-500/10'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>إدارة الاشتراكات والأكواد ({subscriptions.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('overrides')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'overrides'
                ? 'border-blue-500 text-blue-400 bg-blue-500/10'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Edit3 className="w-4 h-4" />
            <span>تعديل أسماء المسلسلات والقنوات ({overrides.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'settings'
                ? 'border-blue-500 text-blue-400 bg-blue-500/10'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>إعدادات السيرفر وبوابة الدخول</span>
          </button>

          <button
            onClick={() => setActiveTab('api')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-t-lg border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'api'
                ? 'border-blue-500 text-blue-400 bg-blue-500/10'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Code2 className="w-4 h-4" />
            <span>ربط المشروع الثاني (API الجاهز)</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: SUBSCRIPTIONS MANAGEMENT */}
          {activeTab === 'subs' && (
            <div className="space-y-6">
              {/* Create New Code Card */}
              <form
                onSubmit={handleCreateSubscription}
                className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Plus className="w-4 h-4 text-blue-400" />
                    <span>إصدار كود اشتراك جديد لعميل</span>
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    يعمل الكود فوراً على هذا السيرفر وعلى المشروع الثاني
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">اسم الشبكة / الاستراحة / العميل</label>
                    <input
                      type="text"
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="مثال: شبكة شباب نت / استراحة المجد"
                      className="w-full px-3 py-2 bg-[#121824] border border-slate-700 rounded-lg text-xs text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">رقم الهاتف / الواتساب</label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="مثال: 734440107"
                      dir="ltr"
                      className="w-full px-3 py-2 bg-[#121824] border border-slate-700 rounded-lg text-xs text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">مدة الباقة</label>
                    <select
                      value={planDays}
                      onChange={(e) => setPlanDays(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[#121824] border border-slate-700 rounded-lg text-xs text-white focus:outline-hidden focus:border-blue-500"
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
                    <label className="block text-[11px] text-slate-400 mb-1">سعة الشبكة / الأجهزة</label>
                    <select
                      value={maxDevices}
                      onChange={(e) => setMaxDevices(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[#121824] border border-slate-700 rounded-lg text-xs text-white focus:outline-hidden focus:border-blue-500"
                    >
                      <option value={500}>شبكة مفتوحة (500 جهاز)</option>
                      <option value={1000}>شبكة كبرى (1000 جهاز)</option>
                      <option value={100}>استراحة / كافيه (100 جهاز)</option>
                      <option value={50}>شبكة صغيرة (50 جهاز)</option>
                      <option value={5}>عائلي (5 أجهزة)</option>
                      <option value={1}>شخصي (جهاز واحد)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      كود الشبكة (أو اتركه للتوليد التلقائي)
                    </label>
                    <input
                      type="text"
                      value={customCode}
                      onChange={(e) => setCustomCode(e.target.value)}
                      placeholder="مثال: SHABAB-NET"
                      dir="ltr"
                      className="w-full px-3 py-2 bg-[#121824] border border-slate-700 rounded-lg text-xs font-mono text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="ملاحظات إضافية عن الاشتراك (اختياري)..."
                    className="flex-1 px-3 py-2 bg-[#121824] border border-slate-800 rounded-lg text-xs text-white focus:outline-hidden focus:border-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={creatingSub}
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0 flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{creatingSub ? 'جاري الإنشاء...' : 'توليد وتفعيل الكود'}</span>
                  </button>
                </div>
              </form>

              {/* Subscribers Table */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-200">
                    قائمة المشتركين والأكواد الفعالة ({subscriptions.length})
                  </h4>
                  <button
                    type="button"
                    onClick={handleUnlockAllNetworks}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/30 hover:bg-sky-500/25 flex items-center gap-1.5 cursor-pointer transition-colors"
                    title="إلغاء قفل الشبكة لجميع الأكواد للسماح بدمج الخطوط Multi-WAN فوراً دون أي حظر"
                  >
                    <Unlock className="w-3 h-3" />
                    <span>فتح دمج الخطوط للكل (Multi-WAN)</span>
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-900/90 text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="py-3 px-4">كود الشبكة</th>
                        <th className="py-3 px-4">اسم الشبكة / العميل</th>
                        <th className="py-3 px-4">الباقة والصلاحية</th>
                        <th className="py-3 px-4">المتصلون الآن / السعة</th>
                        <th className="py-3 px-4">حالة البث</th>
                        <th className="py-3 px-4">ملف live.html والتحكم الفوري</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {subscriptions.map((sub) => {
                        const remDays = Math.ceil(
                          (new Date(sub.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
                        );
                        const isExpired = remDays <= 0;
                        const livePageUrl = `${serverOrigin}/live.html?code=${encodeURIComponent(sub.code)}`;
                        const downloadHtmlUrl = `/api/admin/download-live-html?code=${encodeURIComponent(sub.code)}&origin=${encodeURIComponent(serverOrigin)}`;
                        const whatsappMsg = `مرحباً ${sub.clientName}،\nتم تفعيل اشتراك صفحة البث المباشر والاستراحة بنجاح!\n🔑 كود الشبكة: ${sub.code}\n📅 الباقة: ${sub.planName} (صالح لغاية ${new Date(sub.expiresAt).toLocaleDateString('ar-EG')})\n📺 رابط صفحة البث المباشر للشبكة:\n${livePageUrl}`;

                        return (
                          <tr key={sub.id} className="hover:bg-slate-800/30">
                            <td className="py-3 px-4 font-mono font-bold text-blue-400" dir="ltr">
                              {sub.code}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-white">{sub.clientName}</div>
                              {sub.phone && (
                                <div className="text-[11px] text-slate-400" dir="ltr">
                                  {sub.phone}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div className="text-slate-200">{sub.planName}</div>
                              <div
                                className={`text-[11px] ${
                                  isExpired ? 'text-rose-400' : 'text-emerald-400'
                                }`}
                              >
                                {isExpired ? 'منتهي الصلاحية' : `متبقي ${remDays} يوم`}
                              </div>
                            </td>
                            <td className="py-3 px-4 tabular-nums">
                              <div className="flex flex-col gap-1">
                                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[11px] font-semibold w-fit">
                                  <Radio className="w-3 h-3 animate-pulse" />
                                  <span>نشط الآن: {sub.onlineViewers || 0}</span>
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  الأجهزة: {sub.activeDevices.length} / {sub.maxDevices}
                                </span>
                                {sub.boundIp && (
                                  <span
                                    className="text-[10px] font-mono text-sky-400 bg-sky-500/10 px-1.5 py-0.5 rounded w-fit"
                                    dir="ltr"
                                    title="عنوان الـ IP العام المقفل لهذه الشبكة لمنع تشغيل الكود في شبكة ثانية"
                                  >
                                    IP: {sub.boundIp}
                                    {sub.boundHost ? ` (${sub.boundHost})` : ''}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex flex-col gap-1.5">
                                {sub.status === 'suspended' ? (
                                  <span className="px-2.5 py-1 rounded-md bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold w-fit">
                                    ⛔ موقوف (Kill-Switch)
                                  </span>
                                ) : isExpired ? (
                                  <span className="px-2.5 py-1 rounded-md bg-amber-500/15 text-amber-400 font-medium w-fit">
                                    ⏰ منتهي
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-400 font-bold w-fit">
                                    ✅ يعمل ويبث
                                  </span>
                                )}

                                <span
                                  className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded w-fit ${
                                    sub.networkLockEnabled !== false
                                      ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                                      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                  }`}
                                >
                                  {sub.networkLockEnabled !== false ? (
                                    <>
                                      <Lock className="w-2.5 h-2.5" />
                                      <span>محمي ضد المشاركة (شبكة واحدة)</span>
                                    </>
                                  ) : (
                                    <>
                                      <Unlock className="w-2.5 h-2.5" />
                                      <span>مسموح لأكثر من خط/شبكة</span>
                                    </>
                                  )}
                                </span>

                                {sub.sharedAlert && (
                                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-rose-950/90 border border-rose-500/50 text-rose-200 text-[10px] font-bold">
                                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                    <span>🚨 {sub.sharedAlert}</span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateSubscription(sub.id, { clearSharedAlert: true })
                                      }
                                      className="mr-auto text-rose-400 hover:text-white underline cursor-pointer"
                                    >
                                      مسح
                                    </button>
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingSubscription(sub)}
                                  className="px-2.5 py-1.5 rounded-lg bg-blue-600/25 hover:bg-blue-600/40 border border-blue-500/40 text-blue-300 font-bold flex items-center gap-1 cursor-pointer transition-colors"
                                  title="تعديل بيانات صاحب الشبكة وكافة تفاصيل الاشتراك"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>تعديل</span>
                                </button>

                                <a
                                  href={downloadHtmlUrl}
                                  download={`live-${sub.code}.html`}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/30 text-emerald-300 font-semibold flex items-center gap-1 cursor-pointer"
                                  title="تحميل ملف live.html مبرمج وجاهز بالربط وكود هذه الشبكة لرفعه على سيرفر المايكروتك"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>ملف live.html</span>
                                </a>

                                <button
                                  onClick={() => copyText(`link_${sub.id}`, livePageUrl)}
                                  className="px-2.5 py-1.5 rounded-lg bg-purple-600/20 hover:bg-purple-600/35 border border-purple-500/30 text-purple-300 flex items-center gap-1 cursor-pointer"
                                  title="نسخ رابط صفحة البث المستضافة مباشرة لهذه الشبكة"
                                >
                                  {copiedKey === `link_${sub.id}` ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                                  ) : (
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  )}
                                  <span>رابط البث</span>
                                </button>

                                <button
                                  onClick={() =>
                                    handleUpdateSubscription(sub.id, {
                                      status: sub.status === 'active' ? 'suspended' : 'active',
                                    })
                                  }
                                  className={`px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1 cursor-pointer ${
                                    sub.status === 'active'
                                      ? 'bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/30 text-rose-300'
                                      : 'bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-300'
                                  }`}
                                  title={
                                    sub.status === 'active'
                                      ? 'إيقاف البث فوراً عن صفحة live.html الخاصة بهذه الشبكة'
                                      : 'إعادة تشغيل وتفعيل البث لهذه الشبكة'
                                  }
                                >
                                  {sub.status === 'active' ? (
                                    <>
                                      <Ban className="w-3.5 h-3.5" />
                                      <span>إيقاف البث</span>
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>تفعيل البث</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  onClick={() =>
                                    handleUpdateSubscription(sub.id, {
                                      toggleNetworkLock: true,
                                      networkLockEnabled: sub.networkLockEnabled === false,
                                    })
                                  }
                                  className={`px-2 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer text-[11px] font-semibold ${
                                    sub.networkLockEnabled !== false
                                      ? 'bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/30 text-blue-300'
                                      : 'bg-amber-600/20 hover:bg-amber-600/35 border border-amber-500/30 text-amber-300'
                                  }`}
                                  title={
                                    sub.networkLockEnabled !== false
                                      ? 'قفل الشبكة مفعل: يمنع مشاركة الكود مع شبكة ثانية. اضغط للسماح بعدة خطوط لنفس الشبكة.'
                                      : 'قفل الشبكة متوقف: اضغط لتفعيل منع مشاركة الكود مع أي شبكة أخرى.'
                                  }
                                >
                                  {sub.networkLockEnabled !== false ? (
                                    <>
                                      <Lock className="w-3.5 h-3.5" />
                                      <span>قفل الشبكة</span>
                                    </>
                                  ) : (
                                    <>
                                      <Unlock className="w-3.5 h-3.5" />
                                      <span>متعدد الخطوط</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  onClick={() => copyText(sub.id, whatsappMsg)}
                                  className="px-2 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 flex items-center gap-1 cursor-pointer"
                                  title="نسخ رسالة التفعيل لإرسالها لصاحب الشبكة عبر واتساب"
                                >
                                  {copiedKey === sub.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>

                                <button
                                  onClick={() =>
                                    handleUpdateSubscription(sub.id, { resetDevices: true })
                                  }
                                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                                  title="تصفير الأجهزة المتصلة وإعادة ربط بصمة الـ IP والراوتر للشبكة"
                                >
                                  <RotateCcw className="w-3.5 h-3.5 text-blue-400" />
                                </button>

                                <button
                                  onClick={() => handleUpdateSubscription(sub.id, { addDays: 30 })}
                                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                                  title="تمديد 30 يوم إضافي"
                                >
                                  <CalendarPlus className="w-3.5 h-3.5 text-emerald-400" />
                                </button>

                                <button
                                  onClick={() => handleDeleteSubscription(sub.id)}
                                  className="p-1.5 rounded-lg bg-rose-950/50 hover:bg-rose-900/60 text-rose-400 cursor-pointer"
                                  title="حذف الكود نهائياً"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CONTENT OVERRIDES & RENAMING SERIES/CHANNELS */}
          {activeTab === 'overrides' && (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveOverride}
                className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-blue-400" />
                    <span>تعديل اسم مسلسل أو فيلم أو قناة على السيرفر</span>
                  </h3>
                  <span className="text-xs text-slate-400">
                    يمكنك أيضاً الضغط على أيقونة القلم ✏️ فوق أي مسلسل أو قناة في الواجهة الرئيسية لتعديله مباشرة!
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      معرف المسلسل أو القناة (ID)
                    </label>
                    <input
                      type="text"
                      required
                      value={ovItemId}
                      onChange={(e) => setOvItemId(e.target.value)}
                      placeholder="يُملأ تلقائياً عند الضغط على ✏️"
                      dir="ltr"
                      className="w-full px-3 py-2 bg-[#121824] border border-slate-700 rounded-lg text-xs font-mono text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      الاسم الجديد الذي سيظهر للعملاء
                    </label>
                    <input
                      type="text"
                      required
                      value={ovCustomName}
                      onChange={(e) => setOvCustomName(e.target.value)}
                      placeholder="اكتب الاسم الجديد هنا..."
                      className="w-full px-3 py-2 bg-[#121824] border border-slate-700 rounded-lg text-xs text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      شارة مميزة فوق البوستر (اختياري)
                    </label>
                    <input
                      type="text"
                      value={ovBadge}
                      onChange={(e) => setOvBadge(e.target.value)}
                      placeholder="مثال: حصرياً على شبكتنا"
                      className="w-full px-3 py-2 bg-[#121824] border border-slate-700 rounded-lg text-xs text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      رابط صورة بوستر جديد (اختياري)
                    </label>
                    <input
                      type="url"
                      value={ovCustomImage}
                      onChange={(e) => setOvCustomImage(e.target.value)}
                      placeholder="https://..."
                      dir="ltr"
                      className="w-full px-3 py-2 bg-[#121824] border border-slate-700 rounded-lg text-xs font-mono text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingOverride}
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    {savingOverride ? 'جاري حفظ التعديل...' : 'حفظ وتطبيق الاسم الجديد فوراً'}
                  </button>
                </div>
              </form>

              {/* Active Overrides List */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800">
                  <h4 className="text-xs font-bold text-slate-200">
                    المسلسلات والقنوات التي قمت بتعديل أسمائها ({overrides.length})
                  </h4>
                </div>

                {overrides.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    لم تقم بتعديل اسم أي مسلسل أو قناة بعد. اضغط على أيقونة التعديل بجانب أي مسلسل أو قناة في الموقع لتغيير اسمه فوراً.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800/60">
                    {overrides.map((ov) => (
                      <div
                        key={ov.itemId}
                        className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-800/30"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-white">{ov.customName}</span>
                            {ov.badge && (
                              <span className="px-2 py-0.5 rounded bg-blue-600/20 text-blue-400 text-[10px] font-semibold">
                                {ov.badge}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            الاسم الأصلي: <span className="line-through">{ov.originalName}</span> · المعرف:{' '}
                            <span className="font-mono">{ov.itemId}</span>
                          </div>
                        </div>

                        <button
                          onClick={() => handleDeleteOverride(ov.itemId)}
                          className="px-3 py-1.5 rounded-lg bg-rose-950/50 hover:bg-rose-900/60 text-rose-300 text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>استعادة الاسم الأصلي</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: SERVER SETTINGS & SUBSCRIBER LOCK */}
          {activeTab === 'settings' && (
            <form onSubmit={handleSaveSettings} className="space-y-5 max-w-2xl">
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#121824] border border-slate-800">
                  <div>
                    <h4 className="text-sm font-bold text-white">
                      تفعيل قفل المنصة للمشتركين فقط (نظام الاشتراكات الإجباري)
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      عند التفعيل، سيُطلب من أي زائر إدخال كود الاشتراك الفعال الخاص به قبل فتح القنوات والمسلسلات.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.requireSubscription}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, requireSubscription: e.target.checked }))
                    }
                    className="w-5 h-5 accent-blue-600 cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    اسم المنصة / الشبكة (يظهر في الهيدر وللمشتركين)
                  </label>
                  <input
                    type="text"
                    value={settings.brandName}
                    onChange={(e) => setSettings((s) => ({ ...s, brandName: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-[#121824] border border-slate-700 rounded-lg text-sm text-white focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    شريط الإعلانات والتنبيهات العام (يظهر أعلى الموقع لجميع العملاء)
                  </label>
                  <input
                    type="text"
                    value={settings.announcement}
                    onChange={(e) => setSettings((s) => ({ ...s, announcement: e.target.value }))}
                    placeholder="مثال: أهلاً بكم في شبكتنا — لطلب كود اشتراك تواصل معنا عبر الواتساب..."
                    className="w-full px-3.5 py-2.5 bg-[#121824] border border-slate-700 rounded-lg text-sm text-white focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      رقم الواتساب لطلب وتجديد الاشتراكات
                    </label>
                    <input
                      type="text"
                      value={settings.whatsappNumber}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, whatsappNumber: e.target.value }))
                      }
                      placeholder="مثال: 967777000000"
                      dir="ltr"
                      className="w-full px-3.5 py-2.5 bg-[#121824] border border-slate-700 rounded-lg text-sm font-mono text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      كود FG الافتراضي للسيرفر
                    </label>
                    <input
                      type="text"
                      value={settings.defaultFgCode}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, defaultFgCode: e.target.value }))
                      }
                      dir="ltr"
                      className="w-full px-3.5 py-2.5 bg-[#121824] border border-slate-700 rounded-lg text-sm font-mono text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    {savingSettings ? 'جاري الحفظ...' : 'حفظ إعدادات السيرفر'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* TAB 4: SECOND PROJECT API INTEGRATION */}
          {activeTab === 'api' && (
            <div className="space-y-4">
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      نقاط الربط الجاهزة للمشروع الثاني (Server & Subscriptions API)
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      هذا السيرفر يعمل الآن كسيرفر مركزي (Backend) يدير الاشتراكات، القنوات، المسلسلات، والتحميل المباشر.
                    </p>
                  </div>
                  <button
                    onClick={() => copyText('origin', serverOrigin)}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey === 'origin' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>نسخ رابط السيرفر الرئيسي</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-[#121824] border border-emerald-500/30 space-y-1">
                    <div className="font-semibold text-emerald-400">1. رابط صفحة البث الجاهزة للشبكات (live.html)</div>
                    <div className="font-mono text-slate-200 select-all" dir="ltr">
                      {serverOrigin}/live.html?code=SHABAB-NET
                    </div>
                    <p className="text-[11px] text-slate-400">
                      تفتح صفحة استراحة البث المباشر مربوطة بالكود ومحمية بنظام الإيقاف الفوري (Kill-Switch).
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#121824] border border-blue-500/30 space-y-1">
                    <div className="font-semibold text-blue-400">2. فحص حالة الشبكة والإيقاف الفوري (GET)</div>
                    <div className="font-mono text-slate-200 select-all" dir="ltr">
                      {serverOrigin}/api/network-status?code=SHABAB-NET
                    </div>
                    <p className="text-[11px] text-slate-400">
                      تتصل به صفحة <code>live.html</code> كل 25 ثانية للتحقق من سريان الاشتراك وإغلاق الشاشة فوراً عند الإيقاف.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#121824] border border-slate-800 space-y-1">
                    <div className="font-semibold text-purple-400">3. المسلسلات والأفلام مع الأسماء المعدلة (GET)</div>
                    <div className="font-mono text-slate-200 select-all" dir="ltr">
                      {serverOrigin}/api/vod/shows?topicId=most_watched&code=SHABAB-NET
                    </div>
                    <p className="text-[11px] text-slate-400">
                      يعيد قائمة المسلسلات والأفلام مع تطبيق جميع التعديلات والأسماء الجديدة التي حفظتها.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#121824] border border-slate-800 space-y-1">
                    <div className="font-semibold text-amber-400">4. تحميل ملف live.html مخصص لأي شبكة (GET)</div>
                    <div className="font-mono text-slate-200 select-all" dir="ltr">
                      {serverOrigin}/api/admin/download-live-html?code=SHABAB-NET
                    </div>
                    <p className="text-[11px] text-slate-400">
                      يقوم بتوليد وتحميل ملف <code>live.html</code> جاهز ومحقون برابط السيرفر وكود الشبكة لرفعه على المايكروتك.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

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
