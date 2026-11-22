import React, { useState, useEffect } from 'react';
import {
  Wifi,
  Users,
  Calendar,
  Clock,
  Radio,
  Tv,
  Megaphone,
  Phone,
  Flame,
  Check,
  Copy,
  ExternalLink,
  Lock,
  LogOut,
  RefreshCw,
  Sparkles,
  Save,
  ShieldCheck,
  AlertCircle,
  HelpCircle,
  CheckCircle2,
  Sliders,
  ChevronLeft,
} from 'lucide-react';

interface NetworkOwnerInfo {
  code: string;
  clientName: string;
  phone: string;
  planName: string;
  status: string;
  expiresAt: string;
  remainingDays: number;
  onlineViewers: number;
  maxDevices: number;
  announcement: string;
  whatsapp: string;
  pinnedMatch: string;
  freeMatchesOnly: boolean;
  masterWhatsapp?: string;
}

interface NetworkOwnerPortalProps {
  onBackToApp?: () => void;
  initialCode?: string;
}

export const NetworkOwnerPortal: React.FC<NetworkOwnerPortalProps> = ({ onBackToApp, initialCode }) => {
  const [token, setToken] = useState<string>(() => localStorage.getItem('network_owner_token') || '');
  const [networkInfo, setNetworkInfo] = useState<NetworkOwnerInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Login form state
  const [inputCode, setInputCode] = useState<string>(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('code') || initialCode || localStorage.getItem('network_owner_saved_code') || '';
  });
  const [inputPin, setInputPin] = useState<string>('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Settings form state
  const [editClientName, setEditClientName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAnnouncement, setEditAnnouncement] = useState('');
  const [editWhatsapp, setEditWhatsapp] = useState('');
  const [editPinnedMatch, setEditPinnedMatch] = useState('');
  const [editFreeMatches, setEditFreeMatches] = useState(false);
  const [editPin, setEditPin] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedHotspotCode, setCopiedHotspotCode] = useState(false);

  const fetchDashboard = async (authToken: string) => {
    setLoading(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/network-portal/dashboard', {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = await res.json();
      if (res.ok && data.result === 0) {
        setNetworkInfo(data.network);
        setEditClientName(data.network.clientName || '');
        setEditPhone(data.network.phone || '');
        setEditAnnouncement(data.network.announcement || '');
        setEditWhatsapp(data.network.whatsapp || '');
        setEditPinnedMatch(data.network.pinnedMatch || '');
        setEditFreeMatches(Boolean(data.network.freeMatchesOnly));
      } else {
        setAuthError(data.error || 'تعذر تحميل بيانات الشبكة');
        setToken('');
        localStorage.removeItem('network_owner_token');
      }
    } catch {
      setAuthError('تعذر الاتصال بالسيرفر. يرجى التحقق من اتصال الشبكة.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchDashboard(token);
    }
  }, [token]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputCode.trim()) return;
    setLoggingIn(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/network-portal/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: inputCode.trim(),
          pin: inputPin.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.result === 0 && data.token) {
        localStorage.setItem('network_owner_token', data.token);
        localStorage.setItem('network_owner_saved_code', inputCode.trim().toUpperCase());
        setToken(data.token);
        setNetworkInfo(data.network);
        setEditClientName(data.network.clientName || '');
        setEditPhone(data.network.phone || '');
        setEditAnnouncement(data.network.announcement || '');
        setEditWhatsapp(data.network.whatsapp || '');
        setEditPinnedMatch(data.network.pinnedMatch || '');
        setEditFreeMatches(Boolean(data.network.freeMatchesOnly));
      } else {
        setAuthError(data.error || 'رمز الدخول أو كود الشبكة غير صحيح');
      }
    } catch {
      setAuthError('حدث خطأ أثناء محاولة تسجيل الدخول. حاول مجدداً.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      fetch('/api/network-portal/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      }).catch(() => {});
    }
    setToken('');
    setNetworkInfo(null);
    localStorage.removeItem('network_owner_token');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingSettings(true);
    setSaveSuccess(false);
    try {
      const res = await fetch('/api/network-portal/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          clientName: editClientName,
          phone: editPhone,
          announcement: editAnnouncement,
          whatsapp: editWhatsapp,
          pinnedMatch: editPinnedMatch,
          freeMatchesOnly: editFreeMatches,
          portalPin: editPin || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.result === 0) {
        setSaveSuccess(true);
        setEditPin('');
        if (data.network) {
          setNetworkInfo((prev) => (prev ? { ...prev, ...data.network } : null));
        }
        setTimeout(() => setSaveSuccess(false), 4000);
      } else {
        alert(data.error || 'فشل حفظ الإعدادات');
      }
    } catch {
      alert('حدث خطأ في الاتصال أثناء حفظ الإعدادات');
    } finally {
      setSavingSettings(false);
    }
  };

  const getPortalLiveUrl = () => {
    if (!networkInfo) return '';
    const host = window.location.origin;
    return `${host}/live.html?code=${encodeURIComponent(networkInfo.code)}`;
  };

  const copyLiveLink = () => {
    const url = getPortalLiveUrl();
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const copyMikrotikCode = () => {
    const url = getPortalLiveUrl();
    const code = `<a href="${url}" target="_blank" style="display:inline-block;padding:12px 24px;background:#0b78d0;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;margin:10px 0;">⚽ اضغط هنا لمشاهدة البث المباشر والمباريات مجاناً</a>`;
    navigator.clipboard.writeText(code);
    setCopiedHotspotCode(true);
    setTimeout(() => setCopiedHotspotCode(false), 2500);
  };

  // 1. LOGIN SCREEN
  if (!token || !networkInfo) {
    return (
      <div className="min-h-screen bg-[#070d1e] text-slate-100 flex flex-col justify-center items-center p-4 selection:bg-cyan-500 selection:text-white" dir="rtl">
        <div className="w-full max-w-md bg-[#0f1b38] border border-cyan-500/20 rounded-2xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
          {/* Subtle accent glow */}
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

          {/* Top Brand Header */}
          <div className="flex items-center justify-between mb-6 border-b border-white/5 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <Wifi className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-white">لوحة تحكم مدير الشبكة</h1>
                <p className="text-xs text-slate-400">إدارة صفحة البث والاستراحة الخاصة بشبكتك</p>
              </div>
            </div>
            {onBackToApp && (
              <button
                onClick={onBackToApp}
                className="text-xs text-slate-400 hover:text-white transition-colors flex items-center gap-1"
              >
                <span>الرئيسية</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {authError && (
            <div className="mb-5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                كود اشتراك الشبكة (Network Code)
              </label>
              <input
                type="text"
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                placeholder="مثال: SHABAB-NET"
                required
                className="w-full bg-[#091124] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition font-mono uppercase"
              />
              <p className="text-[11px] text-slate-500 mt-1">كود شبكتك المسجل في السيرفر الرئيسي</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                رمز الدخول السري (PIN Code)
              </label>
              <input
                type="password"
                value={inputPin}
                onChange={(e) => setInputPin(e.target.value)}
                placeholder="الافتراضي: 1234"
                className="w-full bg-[#091124] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition font-mono tracking-widest"
              />
              <p className="text-[11px] text-slate-500 mt-1">الرمز الافتراضي: 1234 أو آخر 4 أرقام من رقمك</p>
            </div>

            <button
              type="submit"
              disabled={loggingIn || !inputCode.trim()}
              className="w-full mt-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold py-2.5 px-4 rounded-xl text-sm transition shadow-lg shadow-cyan-500/20 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loggingIn ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>جاري تسجيل الدخول...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>دخول إلى لوحة التحكم</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-white/5 text-center text-xs text-slate-500">
            <span>تحتاج مساعدة أو تجديد اشتراكك؟ </span>
            <a
              href="https://wa.me/967776668370"
              target="_blank"
              rel="noreferrer"
              className="text-cyan-400 hover:underline font-medium"
            >
              تواصل مع الإدارة العامة
            </a>
          </div>
        </div>
      </div>
    );
  }

  // 2. DASHBOARD VIEW
  return (
    <div className="min-h-screen bg-[#070d1e] text-slate-100 p-3 sm:p-6 selection:bg-cyan-500 selection:text-white" dir="rtl">
      <div className="max-w-4xl mx-auto space-y-6">

        {/* Top Navigation Bar */}
        <header className="bg-[#0f1b38] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-inner">
              <Wifi className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold text-white tracking-tight">{networkInfo.clientName}</h1>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" title="الخدمة نشطة" />
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                <span className="font-mono text-cyan-300 font-semibold">{networkInfo.code}</span>
                <span>·</span>
                <span>{networkInfo.planName}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={getPortalLiveUrl()}
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <span>معاينة صفحة البث</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              onClick={() => fetchDashboard(token)}
              disabled={loading}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 text-xs transition"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={handleLogout}
              className="px-3 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/20 text-xs font-medium flex items-center gap-1.5 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          </div>
        </header>

        {/* Live Metrics Row (High Density, Clean Typography) */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-[#0f1b38] border border-white/10 rounded-2xl p-4 flex flex-col justify-between">
            <span className="text-xs text-slate-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-cyan-400" />
              المتصلون الآن
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-white">{networkInfo.onlineViewers}</span>
              <span className="text-xs text-emerald-400">جهاز نشط</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1">تحديث لحظي لحركة المشاهدين</div>
          </div>

          <div className="bg-[#0f1b38] border border-white/10 rounded-2xl p-4 flex flex-col justify-between">
            <span className="text-xs text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              المتبقي في الباقة
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-white">{networkInfo.remainingDays}</span>
              <span className="text-xs text-slate-300">يوم</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              تنتهي: {new Date(networkInfo.expiresAt).toLocaleDateString('ar-YE')}
            </div>
          </div>

          <div className="bg-[#0f1b38] border border-white/10 rounded-2xl p-4 flex flex-col justify-between">
            <span className="text-xs text-slate-400 flex items-center gap-1.5">
              <Tv className="w-3.5 h-3.5 text-blue-400" />
              سعة الأجهزة المسموحة
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-white">{networkInfo.maxDevices}</span>
              <span className="text-xs text-slate-400">مشترك متزامن</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1">حماية تامة من التكدس</div>
          </div>

          <div className="bg-[#0f1b38] border border-white/10 rounded-2xl p-4 flex flex-col justify-between">
            <span className="text-xs text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              حالة البث والشبكة
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-sm font-bold text-emerald-400">بث محلي موحد</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1">توفير 98% من باقة المودم</div>
          </div>
        </section>

        {/* Success Toast */}
        {saveSuccess && (
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs sm:text-sm flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>تم حفظ التعديلات بنجاح! وسريانها فوراً على جميع زبائن شبكتك في صفحة البث.</span>
          </div>
        )}

        {/* Main Settings Form */}
        <form onSubmit={handleSaveSettings} className="space-y-5">
          {/* Section 1: Live Announcement & Ticker */}
          <div className="bg-[#0f1b38] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">شريط الإعلانات والأخبار لزبائن الشبكة</h2>
                  <p className="text-xs text-slate-400">يظهر متحركاً في أعلى صفحة البث لجميع المشتركين</p>
                </div>
              </div>
            </div>

            <textarea
              rows={2}
              value={editAnnouncement}
              onChange={(e) => setEditAnnouncement(e.target.value)}
              placeholder="مثال: مرحباً بكم في شبكة شباب نت | مباراة الكلاسيكو اليوم منقولة مجاناً لجميع زبائننا | لشحن الكروت تواصلوا على الرقم 734440107"
              className="w-full bg-[#091124] border border-white/10 rounded-xl p-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition leading-relaxed"
            />

            {/* Quick Templates Buttons */}
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="text-slate-500 self-center">قوالب جاهزة:</span>
              <button
                type="button"
                onClick={() => setEditAnnouncement('⚽ مرحباً بكم في شبكتنا | ترقبوا الليلة قمة مباريات اليوم بجودة عالية وبدون أي تقطيع!')}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition text-[11px]"
              >
                + إعلان مباراة الليلة
              </button>
              <button
                type="button"
                onClick={() => setEditAnnouncement('🎁 بمناسبة نهاية الأسبوع: بث المباريات مجاني لجميع المتصلين بالشبكة بدون كرت!')}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition text-[11px]"
              >
                + إعلان البث المجاني
              </button>
              <button
                type="button"
                onClick={() => setEditAnnouncement(`📢 لطلب كروت الشحن وباقات النت تواصلوا على الواتساب: ${editWhatsapp || '734440107'}`)}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition text-[11px]"
              >
                + إعلان نقاط البيع
              </button>
            </div>

            {/* Live Ticker Preview */}
            {editAnnouncement && (
              <div className="mt-3 p-2.5 rounded-xl bg-cyan-950/40 border border-cyan-500/20 text-xs text-cyan-200 overflow-hidden flex items-center gap-2">
                <span className="shrink-0 font-bold text-cyan-400 text-[10px] bg-cyan-500/20 px-2 py-0.5 rounded">
                  معاينة مباشرة:
                </span>
                <span className="truncate">{editAnnouncement}</span>
              </div>
            )}
          </div>

          {/* Section 2: Match of the Day & Content Highlighting */}
          <div className="bg-[#0f1b38] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
                <Flame className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">تحديد مباراة اليوم المميزة</h2>
                <p className="text-xs text-slate-400">تظهر في صدارة قائمة القنوات لزبائنك مع شارة إضاءة خاصة</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  عنوان مباراة القمة اليوم
                </label>
                <input
                  type="text"
                  value={editPinnedMatch}
                  onChange={(e) => setEditPinnedMatch(e.target.value)}
                  placeholder="مثال: ريال مدريد × برشلونة - 10:00 م"
                  className="w-full bg-[#091124] border border-white/10 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  وضع البث المجاني للمباريات
                </label>
                <div
                  onClick={() => setEditFreeMatches(!editFreeMatches)}
                  className={`cursor-pointer w-full p-2.5 rounded-xl border flex items-center justify-between transition select-none ${
                    editFreeMatches
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-[#091124] border-white/10 text-slate-400'
                  }`}
                >
                  <div className="text-xs">
                    <span className="font-semibold block">{editFreeMatches ? 'المباريات مجانية بدون كرت ✅' : 'المباريات مشروطة بكرت'}</span>
                    <span className="text-[10px] text-slate-400">
                      {editFreeMatches ? 'يسمح لجميع زبائن الواي فاي بالمشاهدة' : 'يتطلب تسجيل دخول بالكرت'}
                    </span>
                  </div>
                  <div
                    className={`w-10 h-6 rounded-full p-1 transition-colors ${
                      editFreeMatches ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-transform ${
                        editFreeMatches ? '-translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Network Owner Data & Subscription Details */}
          <div className="bg-[#0f1b38] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">بيانات صاحب الشبكة وتفاصيل الاشتراك</h2>
                  <p className="text-xs text-slate-400">تعديل اسم صاحب الشبكة، أرقام التواصل والواتساب، ورمز المرور السري</p>
                </div>
              </div>

              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-xs font-mono font-bold" dir="ltr">
                {networkInfo.code}
              </span>
            </div>

            {/* Inputs Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  اسم صاحب الشبكة / اسم الشبكة الظاهر للزبائن *
                </label>
                <input
                  type="text"
                  required
                  value={editClientName}
                  onChange={(e) => setEditClientName(e.target.value)}
                  placeholder="مثال: شبكة شباب نت اللاسلكية"
                  className="w-full bg-[#091124] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition"
                />
                <p className="text-[11px] text-slate-500 mt-1">يظهر كاسم رئيسي في أعلى صفحة البث للزبائن</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  رقم هاتف صاحب الشبكة الشخصي (للتواصل الإداري)
                </label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="مثال: 734440107"
                  dir="ltr"
                  className="w-full bg-[#091124] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">رقمك الخاص المسجل لدى إدارة السيرفر المركزي</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  رقم الواتساب لاستقبال طلبات الكروت والمبيعات
                </label>
                <input
                  type="text"
                  value={editWhatsapp}
                  onChange={(e) => setEditWhatsapp(e.target.value)}
                  placeholder="مثال: 734440107"
                  dir="ltr"
                  className="w-full bg-[#091124] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">يظهر كزر واتساب مباشر في صفحة البث للزبائن</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  تغيير رمز المرور السري للدخول إلى هذه اللوحة (PIN)
                </label>
                <input
                  type="password"
                  value={editPin}
                  onChange={(e) => setEditPin(e.target.value)}
                  placeholder="اتركه فارغاً إذا كنت لا تريد تغييره (4 أرقام على الأقل)"
                  className="w-full bg-[#091124] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">رمز الدخول الخاص بك (الافتراضي: 1234 أو آخر 4 أرقام)</p>
              </div>
            </div>

            {/* Read-only Subscription Overview Card with Quick Support Link */}
            <div className="pt-3 border-t border-white/5 space-y-3">
              <h3 className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>ملخص باقة الاشتراك والترقية:</span>
              </h3>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="bg-[#091124] p-2.5 rounded-xl border border-white/5">
                  <span className="text-[11px] text-slate-400 block mb-0.5">الباقة الحالية:</span>
                  <span className="font-bold text-white truncate block">{networkInfo.planName}</span>
                </div>

                <div className="bg-[#091124] p-2.5 rounded-xl border border-white/5">
                  <span className="text-[11px] text-slate-400 block mb-0.5">كود الشبكة:</span>
                  <span className="font-mono font-bold text-cyan-300">{networkInfo.code}</span>
                </div>

                <div className="bg-[#091124] p-2.5 rounded-xl border border-white/5">
                  <span className="text-[11px] text-slate-400 block mb-0.5">تاريخ الانتهاء:</span>
                  <span className="font-bold text-white">
                    {new Date(networkInfo.expiresAt).toLocaleDateString('ar-YE')}
                  </span>
                </div>

                <div className="bg-[#091124] p-2.5 rounded-xl border border-white/5">
                  <span className="text-[11px] text-slate-400 block mb-0.5">حالة البث:</span>
                  <span className="font-bold text-emerald-400">
                    {networkInfo.status === 'active' ? '✅ نشط ويعمل' : '⛔ موقوف مؤقتاً'}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-cyan-950/30 border border-cyan-500/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                <span className="text-cyan-200 text-center sm:text-right">
                  ترغب بتمديد الصلاحية أو زيادة سعة الأجهزة إلى 1000 مشترك؟
                </span>
                <a
                  href={`https://wa.me/967${networkInfo.masterWhatsapp || '776668370'}?text=${encodeURIComponent(
                    `مرحباً إدارة السيرفر، أنا صاحب شبكة ${networkInfo.clientName} (كود: ${networkInfo.code})، أرغب بتجديد أو ترقية باقة اشتراكي.`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold transition shadow-sm whitespace-nowrap shrink-0 flex items-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>طلب تجديد / ترقية الباقة عبر واتساب الإدارة</span>
                </a>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingSettings}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 disabled:opacity-50 transition"
            >
              {savingSettings ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>جاري الحفظ الفوري...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>حفظ التعديلات ونشرها لزبائنك</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Section 4: MikroTik & Hotspot Quick Integration Links */}
        <div className="bg-[#0f1b38] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">روابط صفحة البث للمايكروتك والزبائن</h2>
              <p className="text-xs text-slate-400">استخدم هذه الروابط في صفحة تسجيل الدخول (Hotspot) أو في قروب الواتساب</p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <span className="block text-xs text-slate-400 mb-1">رابط صفحة البث المباشر المخصص لشبكتك:</span>
              <div className="flex items-center gap-2 bg-[#091124] border border-white/10 rounded-xl p-2">
                <input
                  type="text"
                  readOnly
                  value={getPortalLiveUrl()}
                  className="w-full bg-transparent text-xs text-cyan-300 font-mono outline-none px-2"
                />
                <button
                  type="button"
                  onClick={copyLiveLink}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-xs font-semibold shrink-0 transition flex items-center gap-1"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'تم النسخ!' : 'نسخ الرابط'}</span>
                </button>
              </div>
            </div>

            <div>
              <span className="block text-xs text-slate-400 mb-1">كود زر الهوتسبوت الجاهز (لوضعه داخل صفحة Login في المايكروتك):</span>
              <div className="flex items-center gap-2 bg-[#091124] border border-white/10 rounded-xl p-2">
                <input
                  type="text"
                  readOnly
                  value={`<a href="${getPortalLiveUrl()}" target="_blank" class="live-btn">⚽ مشاهدة المباريات مجاناً</a>`}
                  className="w-full bg-transparent text-xs text-slate-300 font-mono outline-none px-2 truncate"
                />
                <button
                  type="button"
                  onClick={copyMikrotikCode}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold shrink-0 transition flex items-center gap-1"
                >
                  {copiedHotspotCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedHotspotCode ? 'تم النسخ!' : 'نسخ الكود'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Support Info */}
        <footer className="text-center text-xs text-slate-500 pt-2 pb-6 space-y-1">
          <p>بوابة إدارة الشبكة المحلية — مرتبطة مباشرة بالسيرفر المركزي</p>
          <p>
            لتجديد الباقة أو ترقية سعة المشتركين، يرجى التواصل مع الدعم العام:{' '}
            <a
              href={`https://wa.me/967${networkInfo.masterWhatsapp || '776668370'}`}
              target="_blank"
              rel="noreferrer"
              className="text-cyan-400 hover:underline font-mono"
            >
              {networkInfo.masterWhatsapp || '776668370'}
            </a>
          </p>
        </footer>

      </div>
    </div>
  );
};
