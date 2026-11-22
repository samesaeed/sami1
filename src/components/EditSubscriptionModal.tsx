import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Phone,
  Hash,
  Sparkles,
  Calendar,
  Clock,
  Tv,
  CheckCircle2,
  Lock,
  Unlock,
  Megaphone,
  Flame,
  FileText,
  RotateCcw,
  Save,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  KeyRound,
  Globe,
} from 'lucide-react';
import { SubscriberRecord } from './AdminDashboardModal';

interface EditSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  subscription: SubscriberRecord | null;
  onSave: (id: string, payload: Record<string, any>) => Promise<void>;
  serverOrigin?: string;
}

export const EditSubscriptionModal: React.FC<EditSubscriptionModalProps> = ({
  isOpen,
  onClose,
  subscription,
  onSave,
  serverOrigin,
}) => {
  const [activeTab, setActiveTab] = useState<'owner' | 'subscription' | 'network'>('owner');

  // Form states
  const [clientName, setClientName] = useState('');
  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [portalPin, setPortalPin] = useState('');
  const [planName, setPlanName] = useState('');
  const [expiresAtDate, setExpiresAtDate] = useState('');
  const [maxDevices, setMaxDevices] = useState<number>(500);
  const [status, setStatus] = useState<'active' | 'suspended'>('active');
  const [notes, setNotes] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [pinnedMatch, setPinnedMatch] = useState('');
  const [freeMatchesOnly, setFreeMatchesOnly] = useState(false);
  const [boundHost, setBoundHost] = useState('');
  const [networkLockEnabled, setNetworkLockEnabled] = useState(true);
  const [resetDevicesOnSave, setResetDevicesOnSave] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Initialize form when subscription changes or modal opens
  useEffect(() => {
    if (subscription) {
      setClientName(subscription.clientName || '');
      setCode(subscription.code || '');
      setPhone(subscription.phone || '');
      setWhatsapp(subscription.whatsapp || subscription.phone || '');
      setPortalPin(subscription.portalPin || '');
      setPlanName(subscription.planName || 'باقة بث شبكة');
      setMaxDevices(subscription.maxDevices || 500);
      setStatus(subscription.status || 'active');
      setNotes(subscription.notes || '');
      setAnnouncement(subscription.announcement || '');
      setPinnedMatch(subscription.pinnedMatch || '');
      setFreeMatchesOnly(Boolean(subscription.freeMatchesOnly));
      setBoundHost(subscription.boundHost || '');
      setNetworkLockEnabled(subscription.networkLockEnabled !== false);
      setResetDevicesOnSave(false);
      setSaveError(null);
      setSaveSuccess(false);

      // Format ISO string to YYYY-MM-DDTHH:mm for datetime-local input
      if (subscription.expiresAt) {
        try {
          const d = new Date(subscription.expiresAt);
          const pad = (n: number) => String(n).padStart(2, '0');
          const localStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
          setExpiresAtDate(localStr);
        } catch {
          setExpiresAtDate('');
        }
      }
    }
  }, [subscription, isOpen]);

  if (!isOpen || !subscription) return null;

  const generateRandomCode = () => {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const randLetters = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
    const randNum = Math.floor(100 + Math.random() * 900);
    setCode(`NET-${randLetters}-${randNum}`);
  };

  const handleAddDays = (days: number) => {
    try {
      const current = expiresAtDate ? new Date(expiresAtDate).getTime() : Date.now();
      const base = Math.max(Date.now(), current);
      const nextDate = new Date(base + days * 24 * 60 * 60 * 1000);
      const pad = (n: number) => String(n).padStart(2, '0');
      const localStr = `${nextDate.getFullYear()}-${pad(nextDate.getMonth() + 1)}-${pad(nextDate.getDate())}T${pad(nextDate.getHours())}:${pad(nextDate.getMinutes())}`;
      setExpiresAtDate(localStr);
    } catch {
      // fallback
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) {
      setSaveError('يرجى إدخال اسم صاحب الشبكة / العميل');
      return;
    }
    if (!code.trim()) {
      setSaveError('يرجى إدخال كود الشبكة');
      return;
    }

    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    try {
      const payload: Record<string, any> = {
        clientName: clientName.trim(),
        code: code.trim().toUpperCase(),
        phone: phone.trim(),
        whatsapp: whatsapp.trim(),
        portalPin: portalPin.trim(),
        planName: planName.trim(),
        maxDevices: Number(maxDevices) > 0 ? Number(maxDevices) : 500,
        status,
        notes: notes.trim(),
        announcement: announcement.trim(),
        pinnedMatch: pinnedMatch.trim(),
        freeMatchesOnly,
        boundHost: boundHost.trim(),
        networkLockEnabled,
      };

      if (expiresAtDate) {
        payload.expiresAt = new Date(expiresAtDate).toISOString();
      }

      if (resetDevicesOnSave) {
        payload.resetDevices = true;
      }

      await onSave(subscription.id, payload);
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        onClose();
      }, 1200);
    } catch (err: any) {
      setSaveError(err.message || 'حدث خطأ أثناء حفظ التعديلات');
    } finally {
      setSaving(false);
    }
  };

  const origin = serverOrigin || (typeof window !== 'undefined' ? window.location.origin : '');
  const cleanHostForUrl = boundHost.trim().toLowerCase().replace(/^https?:\/\//i, '').split('/')[0].trim();
  const liveUrl = `${origin}/live.html?code=${encodeURIComponent(code || subscription.code)}${cleanHostForUrl ? `&from=${encodeURIComponent(cleanHostForUrl)}` : ''}`;
  const portalUrl = `${origin}/portal.html?code=${encodeURIComponent(code || subscription.code)}`;

  return (
    <div className="fixed inset-0 z-50 bg-[#0B0F17]/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto" dir="rtl">
      <div className="bg-[#0f172a] border border-slate-700/80 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl relative my-auto animate-in fade-in zoom-in-95 duration-150">
        {/* Top Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-[#121d36] border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span>تعديل بيانات صاحب الشبكة والاشتراك</span>
                <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30" dir="ltr">
                  {subscription.code}
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                تعديل الاسم، الكود، الهاتف، الباقة، الصلاحية، وسعة الأجهزة
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 px-5 pt-3 border-b border-slate-800/80 bg-[#0a1122]">
          <button
            type="button"
            onClick={() => setActiveTab('owner')}
            className={`pb-2.5 px-3 text-xs font-bold transition-all border-b-2 flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'owner'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>بيانات المالك والاتصال</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('subscription')}
            className={`pb-2.5 px-3 text-xs font-bold transition-all border-b-2 flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'subscription'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>الباقة والصلاحية والأجهزة</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('network')}
            className={`pb-2.5 px-3 text-xs font-bold transition-all border-b-2 flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'network'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>إعلانات وحماية الشبكة</span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {saveError && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          {saveSuccess && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>تم حفظ كافة بيانات صاحب الشبكة والاشتراك بنجاح!</span>
            </div>
          )}

          {/* TAB 1: OWNER & CONTACT DETAILS */}
          {activeTab === 'owner' && (
            <div className="space-y-4 animate-in fade-in duration-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    اسم صاحب الشبكة / العميل / المنشأة *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="مثال: شبكة شباب نت اللاسلكية"
                      className="w-full pr-9 pl-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-blue-500 transition-colors"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">الاسم الذي يظهر للزبائن وفي لوحة التحكم</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    كود اشتراك الشبكة (Network Code) *
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Hash className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={code}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                        placeholder="مثال: SHABAB-NET"
                        dir="ltr"
                        className="w-full pr-9 pl-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono font-bold text-blue-300 focus:outline-hidden focus:border-blue-500 uppercase"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={generateRandomCode}
                      className="px-2.5 py-2.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-300 text-xs font-bold transition-colors cursor-pointer"
                      title="توليد كود عشوائي جديد"
                    >
                      <Sparkles className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">الكود المستخدم في رابط صفحة البث للمايكروتك</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    رقم هاتف صاحب الشبكة (للتواصل الإداري)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="مثال: 734440107"
                      dir="ltr"
                      className="w-full pr-9 pl-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-white focus:outline-hidden focus:border-blue-500 transition-colors"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">يُستخدم للتواصل عبر واتساب وإرسال بيانات الاشتراك</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    رقم واتساب الشحن والمبيعات (لزبائن الشبكة)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="مثال: 734440107"
                      dir="ltr"
                      className="w-full pr-9 pl-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-white focus:outline-hidden focus:border-blue-500 transition-colors"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">يظهر في صفحة البث كزر واتساب مباشر لشراء الكروت</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    رمز المرور السري للدخول إلى بوابة مدير الشبكة (PIN Code)
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={portalPin}
                      onChange={(e) => setPortalPin(e.target.value)}
                      placeholder="الافتراضي: 1234 أو آخر 4 أرقام من الهاتف"
                      dir="ltr"
                      className="w-full pr-9 pl-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono tracking-widest text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    الرمز السري لدخول صاحب الشبكة إلى بوابته الخاصة
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    دومين صفحة كروت الشبكة لإلزام الدخول منها (مثل: www.1.com)
                  </label>
                  <div className="relative">
                    <Globe className="w-4 h-4 text-sky-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={boundHost}
                      onChange={(e) => setBoundHost(e.target.value)}
                      placeholder="مثال: www.1.com أو 10.0.0.1 (اتركه فارغاً للفتح المباشر)"
                      dir="ltr"
                      className="w-full pr-9 pl-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono text-sky-300 focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    يمنع فتح الرابط مباشرة ويلزم المشاهد بالدخول من صفحة كروت الشبكة
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SUBSCRIPTION, PLAN & LIMITS */}
          {activeTab === 'subscription' && (
            <div className="space-y-4 animate-in fade-in duration-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    اسم ونوع الباقة *
                  </label>
                  <input
                    type="text"
                    required
                    value={planName}
                    onChange={(e) => setPlanName(e.target.value)}
                    placeholder="مثال: باقة سنوية VIP أو باقة شهرية"
                    className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-blue-500"
                  />
                  {/* Preset quick buttons */}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {['باقة شهرية (30 يوم)', 'باقة 3 أشهر', 'باقة 6 أشهر', 'باقة سنوية VIP', 'باقة تجريبية'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setPlanName(preset)}
                        className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold transition-colors cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    حالة اشتراك الشبكة *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setStatus('active')}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        status === 'active'
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-sm'
                          : 'bg-[#070b12] border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>نشط ويعمل ✅</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatus('suspended')}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        status === 'suspended'
                          ? 'bg-rose-500/20 border-rose-500 text-rose-300 shadow-sm'
                          : 'bg-[#070b12] border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Lock className="w-4 h-4" />
                      <span>موقوف مؤقتاً ⛔</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">إيقاف الخدمة فوراً دون حذف البيانات (Kill-Switch)</p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  تاريخ ووقت انتهاء الصلاحية *
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative flex-1">
                    <Calendar className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="datetime-local"
                      required
                      value={expiresAtDate}
                      onChange={(e) => setExpiresAtDate(e.target.value)}
                      className="w-full pr-9 pl-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  {/* Quick extension buttons */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                    <button
                      type="button"
                      onClick={() => handleAddDays(7)}
                      className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      +7 أيام
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddDays(30)}
                      className="px-2.5 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-300 text-xs font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      +30 يوم
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddDays(90)}
                      className="px-2.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      +90 يوم
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddDays(365)}
                      className="px-2.5 py-2 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/30 text-purple-300 text-xs font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      +سنة (365)
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  الحد الأقصى للمشاهدين المتزامنين (سعة الأجهزة) *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div className="relative">
                    <Tv className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={maxDevices}
                      onChange={(e) => setMaxDevices(Number(e.target.value))}
                      className="w-full pr-9 pl-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs font-mono font-bold text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[50, 100, 250, 500, 1000, 2000].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setMaxDevices(num)}
                        className={`px-2 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          maxDevices === num
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {num} جهاز
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  ملاحظات إدارية خاصة بالاشتراك (اختياري)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثال: موقع الشبكة، تفاصيل الدفع، وسيط الاشتراك..."
                  className="w-full px-3.5 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-blue-500"
                />
              </div>
            </div>
          )}

          {/* TAB 3: NETWORK ANNOUNCEMENT, PINNED MATCH & PROTECTION */}
          {activeTab === 'network' && (
            <div className="space-y-4 animate-in fade-in duration-100">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  شريط الإعلانات والأخبار لزبائن هذه الشبكة
                </label>
                <textarea
                  rows={2}
                  value={announcement}
                  onChange={(e) => setAnnouncement(e.target.value)}
                  placeholder="مثال: مرحباً بكم في شبكتنا | الليلة سهرة كروية مميزة | لشحن الكروت تواصلوا معنا..."
                  className="w-full p-3 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-blue-500 leading-relaxed"
                />
                <p className="text-[11px] text-slate-500 mt-1">يظهر كشريط متحرك في أعلى صفحة البث لزبائن هذا الكود</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    مباراة اليوم المثبتة
                  </label>
                  <div className="relative">
                    <Flame className="w-4 h-4 text-amber-500 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={pinnedMatch}
                      onChange={(e) => setPinnedMatch(e.target.value)}
                      placeholder="مثال: ريال مدريد × برشلونة - 10:00 م"
                      className="w-full pr-9 pl-3 py-2.5 bg-[#070b12] border border-slate-700 rounded-xl text-xs text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    وضع البث المجاني للمباريات
                  </label>
                  <div
                    onClick={() => setFreeMatchesOnly(!freeMatchesOnly)}
                    className={`cursor-pointer p-2.5 rounded-xl border flex items-center justify-between transition-colors select-none ${
                      freeMatchesOnly
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-[#070b12] border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="text-xs">
                      <span className="font-bold block">{freeMatchesOnly ? 'المباريات مجانية بدون كرت' : 'المباريات مشروطة بكرت'}</span>
                      <span className="text-[10px] text-slate-500">
                        {freeMatchesOnly ? 'مسموح لأي متصل بالمودم المشاهدة' : 'يتطلب تسجيل دخول بالكرت'}
                      </span>
                    </div>
                    <div className={`w-9 h-5 rounded-full p-0.5 transition-colors ${freeMatchesOnly ? 'bg-emerald-500' : 'bg-slate-700'}`}>
                      <div className={`w-4 h-4 rounded-full bg-white transition-transform ${freeMatchesOnly ? '-translate-x-4' : 'translate-x-0'}`} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#070b12] border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-sky-400" />
                      <span>حماية الشبكة ومنع مشاركة الكود</span>
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {networkLockEnabled
                        ? 'مفعل: مقفل على راوتر واحد وبصمة IP موحدة لمنع استغلاله من شبكات أخرى'
                        : 'معطل: مسموح بتشغيل الكود عبر عدة خطوط وراوترات متزامنة (Multi-WAN)'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNetworkLockEnabled(!networkLockEnabled)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                      networkLockEnabled
                        ? 'bg-blue-600/20 border-blue-500/40 text-blue-300'
                        : 'bg-amber-600/20 border-amber-500/40 text-amber-300'
                    }`}
                  >
                    {networkLockEnabled ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    <span>{networkLockEnabled ? 'قفل راوتر واحد' : 'متعدد الخطوط'}</span>
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-800/80 space-y-2">
                  <label className="block text-xs font-semibold text-slate-300">
                    إلزام الدخول من صفحة هوت سبوت صاحب الشبكة (منع فتح الرابط مباشرة)
                  </label>
                  <div className="relative">
                    <Globe className="w-4 h-4 text-sky-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={boundHost}
                      onChange={(e) => setBoundHost(e.target.value)}
                      placeholder="مثال: www.1.com أو 10.0.0.1 (اتركه فارغاً للسماح بالفتح المباشر)"
                      dir="ltr"
                      className="w-full pr-9 pl-3 py-2 bg-[#0b111e] border border-slate-700 rounded-xl text-xs font-mono text-sky-300 focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">
                    عند كتابة دومين الشبكة هنا (مثل www.1.com)، لن يفتح البث لأي شخص ينسخ الرابط ويفتحه مباشرة، بل يشترط دخوله من صفحة الشبكة
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-300 block">تصفير بصمة الأجهزة والراوتر</span>
                    <span className="text-[11px] text-slate-500">
                      مسح الأجهزة المتصلة حالياً وإعادة التقاط الـ IP عند أول اتصال جديد
                    </span>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-rose-300">
                    <input
                      type="checkbox"
                      checked={resetDevicesOnSave}
                      onChange={(e) => setResetDevicesOnSave(e.target.checked)}
                      className="rounded border-slate-700 text-rose-500 focus:ring-0"
                    />
                    <span>تصفير عند الحفظ</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Quick Links Preview Box */}
          <div className="p-3 rounded-xl bg-[#070b12] border border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-400">روابط سريعة لهذه الشبكة:</span>
            <div className="flex items-center gap-2">
              <a
                href={liveUrl}
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-blue-300 text-[11px] font-semibold flex items-center gap-1"
              >
                <span>صفحة البث</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={portalUrl}
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1 rounded-lg bg-cyan-600/15 hover:bg-cyan-600/25 border border-cyan-500/30 text-cyan-300 text-[11px] font-semibold flex items-center gap-1"
              >
                <span>بوابة صاحب الشبكة</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* Footer Controls */}
          <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
            >
              إلغاء
            </button>

            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-bold transition-all shadow-lg shadow-blue-600/20 flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>جاري حفظ التعديلات...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>حفظ كافة التعديلات فوراً</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
