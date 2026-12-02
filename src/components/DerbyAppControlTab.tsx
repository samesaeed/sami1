import React, { useMemo, useState } from 'react';
import {
  Users,
  MessageSquare,
  Smartphone,
  Search,
  Crown,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Send,
  RotateCcw,
  Check,
  RefreshCw,
  Copy,
  Sparkles,
  Bell,
  Phone,
  Mail,
  Calendar,
  Settings,
} from 'lucide-react';
import type { ServerSettings } from './AdminDashboardModal';

export type WhatsAppTemplateKey =
  | 'signup'
  | 'reset_password'
  | 'welcome'
  | 'password_changed'
  | 'new_login'
  | 'match_reminder'
  | 'vip_activated';

export interface AppUserAdminItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  provider: 'manual' | 'google';
  status: 'active' | 'suspended';
  planName: string;
  points?: number;
  correctPredictions?: number;
  predictionsCount?: number;
  createdAt: string;
  lastLoginAt: string;
}

export interface WhatsAppAutoEventsState {
  sendWelcomeOnRegister: boolean;
  sendNewLoginAlert: boolean;
  sendPasswordChangedAlert: boolean;
  sendVipActivatedAlert: boolean;
}

interface DerbyAppControlTabProps {
  appUsers: AppUserAdminItem[];
  waStatus: {
    configured?: boolean;
    enabled?: boolean;
    connected?: boolean;
    status?: string;
    phone?: string;
    messagesSent?: number;
    lastError?: string | null;
    templates?: Record<WhatsAppTemplateKey, string>;
    defaultTemplates?: Record<WhatsAppTemplateKey, string>;
    autoEvents?: WhatsAppAutoEventsState;
  } | null;
  templates: Record<WhatsAppTemplateKey, string>;
  defaultTemplates: Record<WhatsAppTemplateKey, string>;
  autoEvents: WhatsAppAutoEventsState;
  settings: ServerSettings;
  onChangeTemplates: (next: Record<WhatsAppTemplateKey, string>) => void;
  onChangeAutoEvents: (next: WhatsAppAutoEventsState) => void;
  onChangeSettings: (next: ServerSettings) => void;
  onSaveSettings: (e: React.FormEvent) => Promise<void> | void;
  savingSettings: boolean;
  settingsSavedToast: boolean;
  buildAuthHeaders: (includeJson?: boolean) => Promise<Record<string, string>>;
  onRefreshAll: () => Promise<void>;
  serverOrigin: string;
}

const TEMPLATE_META: Array<{
  key: WhatsAppTemplateKey;
  title: string;
  badge: string;
  description: string;
  vars: string[];
}> = [
  {
    key: 'signup',
    title: '1. رمز التحقق عند إنشاء حساب جديد',
    badge: 'signup',
    description: 'يُرسل تلقائياً عند طلب التطبيق send-otp مع type: "signup" (أو بدون type).',
    vars: ['${code}'],
  },
  {
    key: 'reset_password',
    title: '2. استعادة كلمة المرور',
    badge: 'reset_password',
    description: 'يُرسل تلقائياً عند طلب التطبيق send-otp مع type: "reset_password".',
    vars: ['${code}'],
  },
  {
    key: 'welcome',
    title: '3. رسالة الترحيب بعد إتمام التسجيل',
    badge: 'welcome',
    description: 'تُرسل تلقائياً فور نجاح إنشاء حساب جديد برقم الهاتف.',
    vars: ['${name}'],
  },
  {
    key: 'password_changed',
    title: '4. تأكيد تغيير كلمة المرور',
    badge: 'password_changed',
    description: 'تُرسل تلقائياً فور نجاح إعادة تعيين كلمة المرور.',
    vars: [],
  },
  {
    key: 'new_login',
    title: '5. تنبيه تسجيل دخول من جهاز جديد',
    badge: 'new_login',
    description: 'يُرسل تلقائياً إذا سجل المستخدم الدخول من deviceId جديد.',
    vars: ['${time}'],
  },
  {
    key: 'match_reminder',
    title: '6. تذكير قبل انطلاق مباراة الفريق المفضل',
    badge: 'match_reminder',
    description: 'يُرسل للمستخدم عبر مسار match-reminder قبل انطلاق المباراة.',
    vars: ['${homeTeam}', '${awayTeam}', '${league}'],
  },
  {
    key: 'vip_activated',
    title: '7. تفعيل العضوية / الباقة',
    badge: 'vip_activated',
    description: 'يُرسل للمستخدم عند ترقية باقته إلى VIP من لوحة التحكم.',
    vars: ['${name}', '${planName}', '${expiryDate}'],
  },
];

export const DerbyAppControlTab: React.FC<DerbyAppControlTabProps> = ({
  appUsers,
  waStatus,
  templates,
  defaultTemplates,
  autoEvents,
  settings,
  onChangeTemplates,
  onChangeAutoEvents,
  onChangeSettings,
  onSaveSettings,
  savingSettings,
  settingsSavedToast,
  buildAuthHeaders,
  onRefreshAll,
  serverOrigin,
}) => {
  const [subTab, setSubTab] = useState<'users' | 'templates' | 'app_settings'>('users');
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'active' | 'suspended' | 'vip' | 'has_phone'>('all');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Plan Upgrade Modal State
  const [planModalUser, setPlanModalUser] = useState<AppUserAdminItem | null>(null);
  const [planInput, setPlanInput] = useState('باقة شهرية VIP');
  const [expiryInput, setExpiryInput] = useState(() =>
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [notifyVipWa, setNotifyVipWa] = useState(true);

  // Direct User WhatsApp Notify Modal State
  const [notifyModalUser, setNotifyModalUser] = useState<AppUserAdminItem | null>(null);
  const [notifyTemplate, setNotifyTemplate] = useState<'custom' | WhatsAppTemplateKey>('vip_activated');
  const [notifyCustomMsg, setNotifyCustomMsg] = useState('');
  const [sendingNotify, setSendingNotify] = useState(false);

  // Templates Save & Test State
  const [savingTemplates, setSavingTemplates] = useState(false);
  const [testPhone, setTestPhone] = useState('');
  const [testingKey, setTestingKey] = useState<WhatsAppTemplateKey | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const copyVal = (k: string, val: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(k);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const stats = useMemo(() => {
    const total = appUsers.length;
    const active = appUsers.filter((u) => u.status === 'active').length;
    const vip = appUsers.filter(
      (u) => u.planName && u.planName !== 'الباقة المجانية' && u.planName.trim().length > 0
    ).length;
    const withPhone = appUsers.filter((u) => Boolean(u.phone)).length;
    return { total, active, vip, withPhone };
  }, [appUsers]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return appUsers.filter((u) => {
      if (userFilter === 'active' && u.status !== 'active') return false;
      if (userFilter === 'suspended' && u.status !== 'suspended') return false;
      if (userFilter === 'has_phone' && !u.phone) return false;
      if (userFilter === 'vip' && (!u.planName || u.planName === 'الباقة المجانية')) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        u.planName.toLowerCase().includes(q)
      );
    });
  }, [appUsers, userSearch, userFilter]);

  const handleToggleUserStatus = async (user: AppUserAdminItem) => {
    setBusyUserId(user.id);
    try {
      const headers = await buildAuthHeaders(true);
      const nextStatus = user.status === 'active' ? 'suspended' : 'active';
      const res = await fetch(`/api/admin/app-users/${encodeURIComponent(user.id)}/status`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('err', data.error || 'تعذر تحديث حالة المستخدم');
      } else {
        showToast('ok', nextStatus === 'active' ? `تم تفعيل حساب ${user.name}` : `تم إيقاف حساب ${user.name}`);
        await onRefreshAll();
      }
    } catch {
      showToast('err', 'تعذر الاتصال بالسيرفر');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSaveUserPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planModalUser) return;
    setBusyUserId(planModalUser.id);
    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch(`/api/admin/app-users/${encodeURIComponent(planModalUser.id)}/status`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          planName: planInput.trim(),
          status: 'active',
          notifyVipWhatsApp: notifyVipWa,
          expiryDate: expiryInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('err', data.error || 'تعذر تحديث الباقة');
      } else {
        const waInfo = data.whatsappNotice
          ? data.whatsappNotice.sent
            ? ' وتم إرسال رسالة تفعيل الباقة عبر واتساب ✅'
            : ` (لم يُرسل واتساب: ${data.whatsappNotice.error || 'تحقق من البوابة'})`
          : '';
        showToast('ok', `تم تحديث باقة ${planModalUser.name} إلى "${planInput.trim()}"${waInfo}`);
        setPlanModalUser(null);
        await onRefreshAll();
      }
    } catch {
      showToast('err', 'تعذر الاتصال بالسيرفر');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteUser = async (user: AppUserAdminItem) => {
    setBusyUserId(user.id);
    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch(`/api/admin/app-users/${encodeURIComponent(user.id)}`, {
        method: 'DELETE',
        headers,
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('err', data.error || 'تعذر حذف المستخدم');
      } else {
        showToast('ok', `تم حذف حساب ${user.name}`);
        setConfirmDeleteId(null);
        await onRefreshAll();
      }
    } catch {
      showToast('err', 'تعذر الاتصال بالسيرفر');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSendDirectNotify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyModalUser) return;
    setSendingNotify(true);
    try {
      const headers = await buildAuthHeaders(true);
      const payload =
        notifyTemplate === 'custom'
          ? { message: notifyCustomMsg.trim() }
          : { templateKey: notifyTemplate };
      const res = await fetch(`/api/admin/app-users/${encodeURIComponent(notifyModalUser.id)}/notify`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('err', data.error || 'تعذر إرسال الرسالة');
      } else {
        showToast(
          data.warning ? 'err' : 'ok',
          data.warning || `✅ تم إرسال رسالة الواتساب إلى ${notifyModalUser.name}`
        );
        setNotifyModalUser(null);
        setNotifyCustomMsg('');
      }
    } catch {
      showToast('err', 'تعذر الاتصال بالسيرفر');
    } finally {
      setSendingNotify(false);
    }
  };

  const handleSaveTemplatesAndEvents = async () => {
    setSavingTemplates(true);
    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch('/api/admin/whatsapp/config', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          templates,
          autoEvents,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('err', data.error || 'تعذر حفظ القوالب');
      } else {
        showToast('ok', '✅ تم حفظ جميع قوالب رسائل ديربي لايف والإشعارات التلقائية بنجاح');
        await onRefreshAll();
      }
    } catch {
      showToast('err', 'تعذر الاتصال بالسيرفر');
    } finally {
      setSavingTemplates(false);
    }
  };

  const handleTestTemplate = async (key: WhatsAppTemplateKey) => {
    if (!testPhone.trim()) {
      showToast('err', 'أدخل رقم واتساب للتجربة أعلى قسم القوالب أولاً (رقم غير رقم البوابة)');
      return;
    }
    setTestingKey(key);
    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch('/api/admin/whatsapp/test', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          to: testPhone.trim(),
          templateKey: key,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('err', data.error || 'فشل إرسال تجربة القالب');
      } else {
        showToast(
          data.warning ? 'err' : 'ok',
          data.warning || `✅ تم إرسال نموذج (${key}) بنجاح إلى +${data.to}`
        );
      }
    } catch {
      showToast('err', 'تعذر الاتصال بالسيرفر');
    } finally {
      setTestingKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & KPI Strip */}
      <div className="bg-gradient-to-l from-[#0f172a] via-[#111c33] to-[#0f172a] border border-emerald-500/25 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-emerald-400" />
              <span>لوحة تحكم التطبيق — {settings.brandName || 'ديربي لايف'}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              إدارة مستخدمي التطبيق، ترقية باقات VIP، والتحكم الكامل بقوالب رسائل الواتساب الـ 7 والإشعارات التلقائية.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onRefreshAll()}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 self-start cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>تحديث البيانات</span>
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-[#070b12]/80 border border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-blue-400" /> إجمالي المستخدمين
            </div>
            <div className="text-xl font-black text-white mt-1 tabular-nums">{stats.total}</div>
          </div>
          <div className="bg-[#070b12]/80 border border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> حسابات نشطة / واتساب
            </div>
            <div className="text-xl font-black text-emerald-400 mt-1 tabular-nums">
              {stats.active} <span className="text-xs text-slate-500 font-semibold">/ {stats.withPhone}</span>
            </div>
          </div>
          <div className="bg-[#070b12]/80 border border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 text-amber-400" /> مشتركو باقات VIP
            </div>
            <div className="text-xl font-black text-amber-400 mt-1 tabular-nums">{stats.vip}</div>
          </div>
          <div className="bg-[#070b12]/80 border border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-400" /> بوابة الواتساب 24/7
            </div>
            <div className="text-xs font-bold mt-2">
              {waStatus?.connected && waStatus?.enabled ? (
                <span className="text-emerald-400">متصلة (+{waStatus.phone})</span>
              ) : (
                <span className="text-amber-400">{waStatus?.status || 'غير متصلة'}</span>
              )}
            </div>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => setSubTab('users')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              subTab === 'users'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                : 'bg-[#070b12] text-slate-300 border border-slate-800 hover:border-slate-700'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>مستخدمو التطبيق ({appUsers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('templates')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              subTab === 'templates'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                : 'bg-[#070b12] text-slate-300 border border-slate-800 hover:border-slate-700'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>قوالب الواتساب الـ 7 والإشعارات التلقائية</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('app_settings')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              subTab === 'app_settings'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                : 'bg-[#070b12] text-slate-300 border border-slate-800 hover:border-slate-700'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>هوية التطبيق ومسارات الربط</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold ${
            toast.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : 'bg-red-500/15 border-red-500/40 text-red-300'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* SUB-TAB 1: APP USERS MANAGEMENT */}
      {subTab === 'users' && (
        <div className="space-y-4">
          <div className="bg-[#0f172a] border border-slate-800 rounded-xl p-3.5 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="بحث بالاسم، الهاتف، الإيميل، أو الباقة..."
                className="w-full pr-9 pl-3 py-2 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-emerald-500"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 w-full md:w-auto">
              {(
                [
                  ['all', 'الكل'],
                  ['active', 'نشط'],
                  ['suspended', 'موقوف'],
                  ['vip', 'VIP'],
                  ['has_phone', 'لديهم واتساب'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setUserFilter(key)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    userFilter === key
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#070b12] text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="bg-[#0f172a] border border-slate-800 rounded-2xl p-10 text-center text-slate-400 text-xs">
              لا يوجد مستخدمون مسجلون يطابقون البحث حالياً.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {filteredUsers.map((u) => {
                const isVip = Boolean(u.planName && u.planName !== 'الباقة المجانية');
                return (
                  <div
                    key={u.id}
                    className={`bg-[#0f172a] border rounded-2xl p-4 space-y-3 transition-all ${
                      u.status === 'suspended' ? 'border-rose-500/40 opacity-85' : 'border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-sm font-black text-emerald-400 shrink-0 overflow-hidden">
                          {u.avatar ? (
                            <img src={u.avatar} alt={u.name} className="w-full h-full object-cover" />
                          ) : (
                            u.name.slice(0, 1).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-white truncate">{u.name}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                u.provider === 'google'
                                  ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {u.provider === 'google' ? 'Google' : 'يدوي / واتساب'}
                            </span>
                            {isVip && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                                <Crown className="w-3 h-3" /> {u.planName}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 mt-1">
                            {u.phone && (
                              <span className="flex items-center gap-1 font-mono" dir="ltr">
                                <Phone className="w-3 h-3 text-emerald-400" /> {u.phone}
                              </span>
                            )}
                            {u.email && (
                              <span className="flex items-center gap-1 font-mono truncate" dir="ltr">
                                <Mail className="w-3 h-3 text-slate-500" /> {u.email}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${
                          u.status === 'active'
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {u.status === 'active' ? 'نشط' : 'موقوف'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-800/80">
                      <span>الباقة: <strong className="text-slate-300">{u.planName || 'الباقة المجانية'}</strong></span>
                      <span>النقاط: <strong className="text-slate-300">{u.points || 0}</strong></span>
                      <span>آخر دخول: {new Date(u.lastLoginAt).toLocaleDateString('ar-YE')}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyUserId === u.id}
                        onClick={() => {
                          setPlanModalUser(u);
                          setPlanInput(isVip ? u.planName : 'باقة شهرية VIP');
                          setNotifyVipWa(Boolean(u.phone));
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Crown className="w-3.5 h-3.5" />
                        <span>ترقية / باقة</span>
                      </button>

                      {u.phone && (
                        <button
                          type="button"
                          onClick={() => {
                            setNotifyModalUser(u);
                            setNotifyTemplate('vip_activated');
                            setNotifyCustomMsg('');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>رسالة واتساب</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busyUserId === u.id}
                        onClick={() => handleToggleUserStatus(u)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 cursor-pointer border ${
                          u.status === 'active'
                            ? 'bg-slate-800 hover:bg-slate-700 text-rose-300 border-slate-700'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500'
                        }`}
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>{u.status === 'active' ? 'إيقاف' : 'تفعيل'}</span>
                      </button>

                      {confirmDeleteId === u.id ? (
                        <div className="flex items-center gap-1 mr-auto">
                          <button
                            type="button"
                            disabled={busyUserId === u.id}
                            onClick={() => handleDeleteUser(u)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
                          >
                            تأكيد الحذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-[11px] cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(u.id)}
                          className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 mr-auto cursor-pointer"
                          title="حذف الحساب"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: 7 WHATSAPP TEMPLATES & AUTO EVENTS */}
      {subTab === 'templates' && (
        <div className="space-y-5">
          {/* Auto-trigger Switches + Test Phone */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#0f172a] border border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-emerald-400" />
                <span>الإشعارات التلقائية من السيرفر</span>
              </h3>
              <p className="text-[11px] text-slate-400">
                يتحكم السيرفر بإرسال هذه الرسائل تلقائياً عند حدوثها دون أي تدخل يدوي.
              </p>

              <div className="space-y-2.5 pt-1">
                {(
                  [
                    ['sendWelcomeOnRegister', 'إرسال رسالة الترحيب (welcome) تلقائياً عند التسجيل برقم هاتف'],
                    ['sendNewLoginAlert', 'إرسال تنبيه أمني (new_login) تلقائياً عند الدخول من جهاز جديد'],
                    ['sendPasswordChangedAlert', 'إرسال تأكيد تغيير كلمة المرور (password_changed) تلقائياً'],
                    ['sendVipActivatedAlert', 'إرسال تهنئة تفعيل الباقة (vip_activated) عند ترقية VIP'],
                  ] as const
                ).map(([k, label]) => (
                  <label
                    key={k}
                    className="flex items-center gap-3 p-3 rounded-xl bg-[#070b12] border border-slate-800 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={autoEvents[k]}
                      onChange={(e) => onChangeAutoEvents({ ...autoEvents, [k]: e.target.checked })}
                      className="w-4 h-4 text-emerald-600 rounded bg-slate-900 border-slate-700 cursor-pointer"
                    />
                    <span className="text-xs font-semibold text-slate-200">{label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="bg-[#0f172a] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>تجربة القوالب وحفظ التعديلات</span>
                </h3>
                <p className="text-[11px] text-slate-400">
                  أدخل رقم واتساب آخر (غير رقم البوابة المربوط) لتجربة أي قالب من القوالب السبعة فوراً على جوالك.
                </p>
                <div className="pt-2">
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1.5">
                    رقم الجوال لتجربة القوالب
                  </label>
                  <input
                    type="text"
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    placeholder="73xxxxxxx"
                    dir="ltr"
                    className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-white focus:outline-hidden focus:border-emerald-500"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={savingTemplates}
                onClick={handleSaveTemplatesAndEvents}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{savingTemplates ? 'جاري الحفظ...' : 'حفظ جميع القوالب والإعدادات التلقائية'}</span>
              </button>
            </div>
          </div>

          {/* 7 Template Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {TEMPLATE_META.map((item) => (
              <div
                key={item.key}
                className="bg-[#0f172a] border border-slate-800 rounded-2xl p-4 space-y-3 shadow-lg"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-xs sm:text-sm font-bold text-white">{item.title}</h4>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-[10px] font-mono">
                        {item.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{item.description}</p>
                  </div>
                </div>

                <textarea
                  rows={5}
                  value={templates[item.key] ?? ''}
                  onChange={(e) => onChangeTemplates({ ...templates, [item.key]: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs leading-relaxed text-white focus:outline-hidden focus:border-emerald-500"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.vars.map((v) => (
                      <span
                        key={v}
                        dir="ltr"
                        className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 text-[10px] font-mono"
                      >
                        {v}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeTemplates({
                          ...templates,
                          [item.key]: defaultTemplates[item.key] || templates[item.key],
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>افتراضي</span>
                    </button>
                    <button
                      type="button"
                      disabled={testingKey === item.key}
                      onClick={() => handleTestTemplate(item.key)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      <span>{testingKey === item.key ? 'يرسل...' : 'تجربة'}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: APP IDENTITY & ENDPOINTS */}
      {subTab === 'app_settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-[#0f172a] border border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Settings className="w-4 h-4 text-blue-400" />
              <span>هوية التطبيق وإعلان الشاشة الرئيسية</span>
            </h3>

            {settingsSavedToast && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
                ✅ تم حفظ إعدادات التطبيق في السيرفر بنجاح!
              </div>
            )}

            <form onSubmit={onSaveSettings} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">اسم التطبيق في الرسائل والواجهة</label>
                <input
                  type="text"
                  value={settings.brandName}
                  onChange={(e) => onChangeSettings({ ...settings, brandName: e.target.value })}
                  placeholder="ديربي لايف"
                  className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">شريط الإعلان العاجل</label>
                <input
                  type="text"
                  value={settings.announcement}
                  onChange={(e) => onChangeSettings({ ...settings, announcement: e.target.value })}
                  placeholder="مثال: شاهد قمة اليوم مباشرة على ديربي لايف..."
                  className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">رقم واتساب الدعم الفني</label>
                <input
                  type="text"
                  value={settings.whatsappNumber}
                  onChange={(e) => onChangeSettings({ ...settings, whatsappNumber: e.target.value })}
                  placeholder="776668370"
                  dir="ltr"
                  className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-white focus:outline-hidden focus:border-emerald-500"
                />
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                {savingSettings ? 'جاري الحفظ...' : 'حفظ هوية وإعلانات التطبيق'}
              </button>
            </form>
          </div>

          <div className="bg-[#0f172a] border border-slate-800 rounded-2xl p-5 space-y-3.5">
            <h3 className="text-sm font-bold text-white">مسارات ربط تطبيق ديربي لايف الجاهزة</h3>
            <p className="text-[11px] text-slate-400">
              التطبيق يتصل بهذه المسارات على السيرفر الرئيسي فقط (بدون مفاتيح الواتساب):
            </p>
            <div className="space-y-2.5 text-xs">
              {[
                {
                  id: 'otp',
                  title: 'طلب رمز التحقق (signup أو reset_password)',
                  path: `POST ${serverOrigin}/api/app/whatsapp/send-otp`,
                  body: '{"phone":"77xxxxxxx","type":"signup"}',
                },
                {
                  id: 'verify',
                  title: 'تأكيد الرمز',
                  path: `POST ${serverOrigin}/api/app/whatsapp/verify-otp`,
                  body: '{"phone":"77xxxxxxx","code":"123456"}',
                },
                {
                  id: 'reset',
                  title: 'إعادة تعيين كلمة المرور عبر الواتساب',
                  path: `POST ${serverOrigin}/api/app/whatsapp/reset-password`,
                  body: '{"phone":"77xxxxxxx","code":"123456","newPassword":"..."}',
                },
                {
                  id: 'rem',
                  title: 'إرسال تذكير مباراة للمستخدم المسجل',
                  path: `POST ${serverOrigin}/api/app/whatsapp/match-reminder`,
                  body: '{"homeTeam":"ريال مدريد","awayTeam":"برشلونة","league":"الدوري الإسباني"}',
                },
              ].map((ep) => (
                <div key={ep.id} className="p-3 rounded-xl bg-[#070b12] border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-200 text-[11px]">{ep.title}</span>
                    <button
                      type="button"
                      onClick={() => copyVal(ep.id, `${ep.path}\n${ep.body}`)}
                      className="text-[10px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === ep.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedKey === ep.id ? 'نُسخ' : 'نسخ'}</span>
                    </button>
                  </div>
                  <div className="font-mono text-[11px] text-blue-300 break-all" dir="ltr">
                    {ep.path}
                  </div>
                  <div className="font-mono text-[10px] text-slate-500 break-all" dir="ltr">
                    {ep.body}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PLAN UPGRADE MODAL */}
      {planModalUser && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveUserPlan}
            className="w-full max-w-md bg-[#0f172a] border border-slate-700 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-400" />
                <span>تحديث باقة: {planModalUser.name}</span>
              </h3>
              <button
                type="button"
                onClick={() => setPlanModalUser(null)}
                className="text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                إغلاق
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">الباقة</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {['الباقة المجانية', 'باقة شهرية VIP', 'باقة 3 أشهر VIP', 'باقة سنوية VIP'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPlanInput(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      planInput === preset
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#070b12] text-slate-300 border border-slate-700'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={planInput}
                onChange={(e) => setPlanInput(e.target.value)}
                required
                className="w-full px-3.5 py-2 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>تاريخ الانتهاء الظاهر في رسالة الواتساب</span>
              </label>
              <input
                type="text"
                value={expiryInput}
                onChange={(e) => setExpiryInput(e.target.value)}
                dir="ltr"
                className="w-full px-3.5 py-2 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-white"
              />
            </div>

            {planModalUser.phone && (
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#070b12] border border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyVipWa}
                  onChange={(e) => setNotifyVipWa(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded"
                />
                <span className="text-xs font-semibold text-emerald-300">
                  إرسال إشعار تفعيل الباقة عبر واتساب فوراً ({planModalUser.phone})
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={busyUserId === planModalUser.id}
              className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black rounded-xl cursor-pointer"
            >
              {busyUserId === planModalUser.id ? 'جاري الحفظ...' : 'حفظ الباقة'}
            </button>
          </form>
        </div>
      )}

      {/* DIRECT USER NOTIFY MODAL */}
      {notifyModalUser && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSendDirectNotify}
            className="w-full max-w-md bg-[#0f172a] border border-slate-700 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Send className="w-4 h-4 text-emerald-400" />
                <span>إرسال واتساب إلى: {notifyModalUser.name}</span>
              </h3>
              <button
                type="button"
                onClick={() => setNotifyModalUser(null)}
                className="text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                إغلاق
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">اختر نوع الرسالة</label>
              <select
                value={notifyTemplate}
                onChange={(e) => setNotifyTemplate(e.target.value as 'custom' | WhatsAppTemplateKey)}
                className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white"
              >
                <option value="vip_activated">قالب تفعيل الباقة (vip_activated)</option>
                <option value="welcome">قالب الترحيب (welcome)</option>
                <option value="password_changed">قالب تأكيد الأمان (password_changed)</option>
                <option value="custom">رسالة مخصصة حرة</option>
              </select>
            </div>

            {notifyTemplate === 'custom' && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">نص الرسالة</label>
                <textarea
                  rows={4}
                  required
                  value={notifyCustomMsg}
                  onChange={(e) => setNotifyCustomMsg(e.target.value)}
                  placeholder="اكتب رسالتك هنا..."
                  className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={sendingNotify}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl cursor-pointer"
            >
              {sendingNotify ? 'جاري الإرسال...' : `إرسال الآن إلى ${notifyModalUser.phone}`}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
