import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Search,
  Zap,
  Gamepad2,
  Smartphone,
  Tv,
  CreditCard,
  MessageCircle,
  CheckCircle2,
  Copy,
  Check,
  RefreshCw,
  Settings,
  Receipt,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';

export interface MegaServiceItem {
  code: string;
  name: string;
  groupId: string;
  groupName: string;
  groupIcon: string;
  category: 'games' | 'yemen_telecom' | 'streaming' | 'cards' | 'chat';
  priceUsd: number;
  priceYer: number;
  priceSar: number;
  isDirect: boolean;
  requiredField: string;
  source: 'megacenter' | 'rasidak';
}

export interface MegaServiceGroup {
  id: string;
  name: string;
  icon: string;
  category: 'games' | 'yemen_telecom' | 'streaming' | 'cards' | 'chat';
  count: number;
}

export interface ServiceOrderRecord {
  id: string;
  transId: string;
  serviceCode: string;
  serviceName: string;
  groupName: string;
  groupIcon: string;
  targetAccount: string;
  playerName?: string;
  quantity: number;
  currency: 'YER' | 'USD' | 'SAR';
  totalPrice: number;
  priceUsd: number;
  priceYer: number;
  status: 'completed' | 'pending' | 'failed';
  mode: 'live_api' | 'instant_sandbox';
  voucherPin?: string;
  message: string;
  createdAt: string;
}

export interface ExternalApiConfig {
  megacenterUrl: string;
  megacenterUserId: string;
  megacenterUsername: string;
  megacenterToken: string;
  rasidakUrl: string;
  rasidakUserId: string;
  rasidakUsername: string;
  rasidakToken: string;
  sandboxMode: boolean;
}

interface DigitalServicesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type CategoryFilter = 'all' | 'games' | 'yemen_telecom' | 'streaming' | 'cards' | 'chat' | 'orders' | 'settings';

export const DigitalServicesModal: React.FC<DigitalServicesModalProps> = ({ isOpen, onClose }) => {
  const [loading, setLoading] = useState(false);
  const [services, setServices] = useState<MegaServiceItem[]>([]);
  const [groups, setGroups] = useState<MegaServiceGroup[]>([]);
  const [orders, setOrders] = useState<ServiceOrderRecord[]>([]);
  const [rasidakAlerts, setRasidakAlerts] = useState<string[]>([]);
  const [exchangeRateYer, setExchangeRateYer] = useState<number>(533.5);

  const [currency, setCurrency] = useState<'YER' | 'USD' | 'SAR'>('YER');
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Selected service for top-up modal
  const [selectedService, setSelectedService] = useState<MegaServiceItem | null>(null);
  const [targetAccount, setTargetAccount] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [quantity, setQuantity] = useState<number>(1);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [completedReceipt, setCompletedReceipt] = useState<ServiceOrderRecord | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // API Settings state
  const [apiConfig, setApiConfig] = useState<ExternalApiConfig>({
    megacenterUrl: 'https://megatec-center.com/api/yemen_robot',
    megacenterUserId: '',
    megacenterUsername: '',
    megacenterToken: '',
    rasidakUrl: 'https://rasidakonline.yemoney.net/api/yr',
    rasidakUserId: '',
    rasidakUsername: '',
    rasidakToken: '',
    sandboxMode: true,
  });
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSavedMsg, setConfigSavedMsg] = useState<string | null>(null);

  const getAdminHeaders = (includeJson = false): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (includeJson) headers['Content-Type'] = 'application/json';
    if (typeof window !== 'undefined') {
      const serverToken =
        localStorage.getItem('streampulse_server_token') ||
        sessionStorage.getItem('streampulse_server_token');
      if (serverToken) {
        headers['Authorization'] = `Bearer ${serverToken}`;
        headers['x-server-token'] = serverToken;
      }
    }
    return headers;
  };

  const fetchCatalog = async (force: boolean = false) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/services/catalog${force ? '?refresh=1' : ''}`, {
        headers: getAdminHeaders(false),
      });
      const data = await res.json();
      if (Array.isArray(data.services)) setServices(data.services);
      if (Array.isArray(data.groups)) setGroups(data.groups);
      if (Array.isArray(data.orders)) setOrders(data.orders);
      if (Array.isArray(data.rasidakAlerts)) setRasidakAlerts(data.rasidakAlerts);
      if (Number(data.exchangeRateYer) > 0) setExchangeRateYer(Number(data.exchangeRateYer));
      if (data.config) setApiConfig(data.config);
    } catch (err) {
      console.error('Failed to load digital services catalog:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && services.length === 0) {
      fetchCatalog(false);
    }
  }, [isOpen]);

  const filteredGroups = useMemo(() => {
    if (activeCategory === 'all' || activeCategory === 'orders' || activeCategory === 'settings') {
      return groups;
    }
    return groups.filter((g) => g.category === activeCategory);
  }, [groups, activeCategory]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services
      .filter((s) => {
        if (activeCategory !== 'all' && activeCategory !== 'orders' && activeCategory !== 'settings') {
          if (s.category !== activeCategory) return false;
        }
        if (selectedGroupId !== 'all' && s.groupId !== selectedGroupId) {
          return false;
        }
        if (q) {
          return (
            s.name.toLowerCase().includes(q) ||
            s.groupName.toLowerCase().includes(q) ||
            s.code.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .slice(0, 180);
  }, [services, activeCategory, selectedGroupId, searchQuery]);

  const formatPrice = (s: MegaServiceItem, mult: number = 1) => {
    if (s.priceYer === 0 && s.code === 'YM-QUERY') return 'مجاني';
    if (currency === 'USD') return `$${(s.priceUsd * mult).toFixed(3)}`;
    if (currency === 'SAR') return `${(s.priceSar * mult).toFixed(2)} ر.س`;
    return `${Math.ceil(s.priceYer * mult).toLocaleString()} ر.ي`;
  };

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(key);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const handleExecuteOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService) return;
    setSubmittingOrder(true);
    setOrderError(null);
    try {
      const res = await fetch('/api/services/order', {
        method: 'POST',
        headers: getAdminHeaders(true),
        body: JSON.stringify({
          serviceCode: selectedService.code,
          targetAccount: targetAccount.trim(),
          playerName: playerName.trim(),
          quantity,
          currency,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.result !== 0) {
        setOrderError(data.error || 'تعذر إتمام عملية الشحن');
      } else if (data.order) {
        setCompletedReceipt(data.order);
        setOrders((prev) => [data.order, ...prev]);
      }
    } catch (err: any) {
      setOrderError(err.message || 'حدث خطأ في الاتصال بالسيرفر');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleSaveApiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setConfigSavedMsg(null);
    try {
      const res = await fetch('/api/services/config', {
        method: 'POST',
        headers: getAdminHeaders(true),
        body: JSON.stringify(apiConfig),
      });
      const data = await res.json();
      if (res.ok && data.config) {
        setApiConfig(data.config);
        setConfigSavedMsg('✅ تم حفظ إعدادات الربط البرمجي بنجاح');
        setTimeout(() => setConfigSavedMsg(null), 4000);
      } else if (data.error) {
        setConfigSavedMsg(`⚠️ ${data.error}`);
      }
    } finally {
      setSavingConfig(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div
        dir="rtl"
        className="bg-[#0B0F17] border border-slate-800 rounded-2xl w-full max-w-6xl h-[92vh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Top Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-gradient-to-l from-amber-500/10 via-blue-600/10 to-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-lg shadow-amber-500/10">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-white">
                  مركز الشحن الفوري والخدمات الرقمية
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {services.length || 1630} خدمة فعّالة
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                مربوط مباشرة بكتالوج ميجا سنتر (`megatec-center.com`) + باقات رصيدك أونلاين (`yemoney.net`)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Currency Switcher */}
            <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-xs">
              {(['YER', 'USD', 'SAR'] as const).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setCurrency(cur)}
                  className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                    currency === cur
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {cur === 'YER' ? 'ريال يمني' : cur === 'SAR' ? 'سعودي' : 'دولار $'}
                </button>
              ))}
            </div>

            <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-300">
              <span>الصرف:</span>
              <strong className="text-amber-400">{exchangeRateYer} ر.ي</strong>
            </span>

            <button
              type="button"
              onClick={() => fetchCatalog(true)}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="تحديث الأسعار والخدمات من المصدر"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-amber-400' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live Alerts Ticker from rasidakonline.yemoney.net */}
        {rasidakAlerts.length > 0 && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-1.5 flex items-center gap-2 text-[11px] text-amber-200 overflow-x-auto whitespace-nowrap shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="font-bold text-amber-400">تحديثات الشبكة المباشرة:</span>
            <span>{rasidakAlerts.join(' • ')}</span>
          </div>
        )}

        {/* Category Navigation Tabs */}
        <div className="px-4 py-2.5 bg-[#101622] border-b border-slate-800/80 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {[
            { id: 'all', label: '🔥 كل الخدمات', icon: Zap },
            { id: 'games', label: '🎮 شدات ببجي والألعاب', icon: Gamepad2 },
            { id: 'yemen_telecom', label: '🇾🇪 رصيدك أونلاين (اتصالات وإنترنت اليمن)', icon: Smartphone },
            { id: 'streaming', label: '📺 اشتراكات البث وbeIN', icon: Tv },
            { id: 'cards', label: '💳 البطاقات الرقمية', icon: CreditCard },
            { id: 'chat', label: '💬 تيك توك وتطبيقات الدردشة', icon: MessageCircle },
            { id: 'orders', label: `🧾 سجل الإيصالات (${orders.length})`, icon: Receipt },
            { id: 'settings', label: '⚙️ إعدادات الربط API', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveCategory(tab.id as CategoryFilter);
                  setSelectedGroupId('all');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/20'
                    : 'bg-slate-900/90 hover:bg-slate-800 text-slate-300 border border-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Main Content Body */}
        {activeCategory === 'orders' ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Receipt className="w-4 h-4 text-amber-400" />
                <span>سجل عمليات الشحن والتسديد الفورية ({orders.length})</span>
              </h3>
            </div>

            {orders.length === 0 ? (
              <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-10 text-center space-y-2">
                <Receipt className="w-8 h-8 text-slate-500 mx-auto" />
                <p className="text-sm font-semibold text-slate-300">لا توجد عمليات شحن مسجلة بعد</p>
                <p className="text-xs text-slate-500">اختر أي باقة أو شدات ببجي واضغط "شحن فوري" لتجربة الشحن وإصدار الإيصال</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={ord.groupIcon}
                          alt={ord.groupName}
                          className="w-10 h-10 rounded-lg object-cover bg-slate-800 border border-slate-700 shrink-0"
                        />
                        <div>
                          <div className="text-xs font-bold text-white">{ord.serviceName}</div>
                          <div className="text-[11px] text-slate-400">
                            الحساب / الرقم: <span className="font-mono text-amber-300">{ord.targetAccount}</span>
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                        مكتمل ✅
                      </span>
                    </div>

                    {ord.voucherPin && (
                      <div className="bg-slate-950 border border-amber-500/30 rounded-lg px-3 py-2 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] text-slate-400 block">كود البطاقة / القسيمة الرقمية:</span>
                          <span className="font-mono text-xs font-bold text-amber-400">{ord.voucherPin}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(ord.id, ord.voucherPin!)}
                          className="px-2 py-1 rounded bg-amber-500/20 text-amber-300 text-[11px] flex items-center gap-1 cursor-pointer"
                        >
                          {copiedText === ord.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>نسخ</span>
                        </button>
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                      <span>رقم المرجع: <strong className="font-mono text-slate-200">{ord.transId}</strong></span>
                      <span className="font-bold text-emerald-400">
                        {ord.currency === 'USD'
                          ? `$${ord.totalPrice}`
                          : ord.currency === 'SAR'
                          ? `${ord.totalPrice} ر.س`
                          : `${ord.totalPrice.toLocaleString()} ر.ي`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : activeCategory === 'settings' ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            <form onSubmit={handleSaveApiConfig} className="max-w-3xl mx-auto space-y-5">
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>وضع التنفيذ والتجربة (Sandbox / Live API)</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      في وضع التجربة الفورية (مفعل افتراضياً)، يمكنك تجربة شحن أي خدمة أو شدات ببجي وإصدار الإيصالات والأكواد فوراً بدون خصم رصيد.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={apiConfig.sandboxMode}
                      onChange={(e) => setApiConfig({ ...apiConfig, sandboxMode: e.target.checked })}
                      className="w-4 h-4 accent-amber-500"
                    />
                    <span className="text-xs font-bold text-amber-400">وضع الشحن التجريبي الفوري</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* MegaCenter API Config */}
                <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-amber-400">1. بيانات ربط ميجا سنتر (megatec-center.com)</h4>
                    <a
                      href="https://megatec-center.com/RestApi.php"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-blue-400 hover:underline flex items-center gap-1"
                    >
                      <span>دليل الربط</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="space-y-2">
                    <label className="block text-[11px] text-slate-400">رابط الـ API</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={apiConfig.megacenterUrl}
                      onChange={(e) => setApiConfig({ ...apiConfig, megacenterUrl: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-[11px] text-slate-400">رقم الحساب (User ID)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={apiConfig.megacenterUserId}
                      onChange={(e) => setApiConfig({ ...apiConfig, megacenterUserId: e.target.value })}
                      placeholder="مثال: 10452"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-[11px] text-slate-400">توكن الربط (API Token)</label>
                    <input
                      type="password"
                      dir="ltr"
                      value={apiConfig.megacenterToken}
                      onChange={(e) => setApiConfig({ ...apiConfig, megacenterToken: e.target.value })}
                      placeholder="أدخل التوكن عند تفعيله من الدعم الفني"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono"
                    />
                  </div>
                </div>

                {/* Rasidak Online API Config */}
                <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-emerald-400">2. بيانات ربط وفر رصيدك (rasidakonline.yemoney.net)</h4>
                    <a
                      href="https://rasidakonline.yemoney.net"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-blue-400 hover:underline flex items-center gap-1"
                    >
                      <span>فتح الموقع</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="space-y-2">
                    <label className="block text-[11px] text-slate-400">رابط بوابة يمن روبوت (`/api/yr`)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={apiConfig.rasidakUrl}
                      onChange={(e) => setApiConfig({ ...apiConfig, rasidakUrl: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-[11px] text-slate-400">رقم الحساب (User ID)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={apiConfig.rasidakUserId}
                      onChange={(e) => setApiConfig({ ...apiConfig, rasidakUserId: e.target.value })}
                      placeholder="رقم الحساب في رصيدك أونلاين"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-[11px] text-slate-400">التوكن (API Token)</label>
                    <input
                      type="password"
                      dir="ltr"
                      value={apiConfig.rasidakToken}
                      onChange={(e) => setApiConfig({ ...apiConfig, rasidakToken: e.target.value })}
                      placeholder="توكن API يمن روبوت"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono"
                    />
                  </div>
                </div>
              </div>

              {configSavedMsg && (
                <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300 font-bold text-center">
                  {configSavedMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={savingConfig}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
              >
                {savingConfig ? 'جاري الحفظ...' : 'حفظ إعدادات الربط البرمجي'}
              </button>
            </form>
          </div>
        ) : (
          <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
            {/* Sidebar: Groups List */}
            <aside className="w-full lg:w-64 bg-[#101622] border-b lg:border-b-0 lg:border-l border-slate-800/80 flex flex-col shrink-0">
              <div className="p-3 border-b border-slate-800/80">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث عن ببجي، فري فاير، يمن موبايل..."
                    className="w-full pr-8 pl-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white placeholder:text-slate-500 focus:outline-hidden focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="flex lg:flex-col overflow-x-auto lg:overflow-y-auto divide-x lg:divide-x-0 lg:divide-y divide-slate-800/40 max-h-36 lg:max-h-full">
                <button
                  type="button"
                  onClick={() => setSelectedGroupId('all')}
                  className={`px-3.5 py-2.5 flex items-center gap-2.5 text-right transition-colors shrink-0 cursor-pointer ${
                    selectedGroupId === 'all'
                      ? 'bg-amber-500/15 text-amber-400 font-bold'
                      : 'text-slate-300 hover:bg-slate-800/50'
                  }`}
                >
                  <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="truncate">
                    <div className="text-xs truncate">جميع الأقسام ({filteredGroups.length})</div>
                  </div>
                </button>

                {filteredGroups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGroupId(g.id)}
                    className={`px-3.5 py-2.5 flex items-center gap-2.5 text-right transition-colors shrink-0 cursor-pointer ${
                      selectedGroupId === g.id
                        ? 'bg-amber-500/15 text-amber-400 font-bold border-r-2 border-amber-500'
                        : 'text-slate-300 hover:bg-slate-800/50'
                    }`}
                  >
                    <img
                      src={g.icon}
                      alt={g.name}
                      loading="lazy"
                      className="w-7 h-7 rounded-md object-cover bg-slate-900 border border-slate-700 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs truncate">{g.name}</div>
                      <div className="text-[10px] text-slate-500">{g.count} باقة/خدمة</div>
                    </div>
                  </button>
                ))}
              </div>
            </aside>

            {/* Services Grid */}
            <div className="flex-1 overflow-y-auto p-4">
              {loading && services.length === 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {Array.from({ length: 12 }).map((_, idx) => (
                    <div key={idx} className="h-28 bg-slate-900/70 border border-slate-800 rounded-xl animate-pulse" />
                  ))}
                </div>
              ) : filteredServices.length === 0 ? (
                <div className="p-12 text-center text-slate-400 text-xs">
                  لا توجد خدمات مطابقة للبحث الحالي. جرّب البحث بكلمة أخرى.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {filteredServices.map((srv) => (
                    <div
                      key={`${srv.source}_${srv.code}`}
                      onClick={() => {
                        setSelectedService(srv);
                        setCompletedReceipt(null);
                        setOrderError(null);
                        setQuantity(1);
                      }}
                      className="group bg-[#121826] hover:bg-[#172033] border border-slate-800/90 hover:border-amber-500/50 rounded-xl p-3.5 flex flex-col justify-between gap-3 transition-all cursor-pointer shadow-sm"
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={srv.groupIcon}
                          alt={srv.groupName}
                          loading="lazy"
                          className="w-11 h-11 rounded-xl object-cover bg-slate-900 border border-slate-700 shrink-0 group-hover:scale-105 transition-transform"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-slate-900 text-slate-400 border border-slate-800">
                              #{srv.code}
                            </span>
                            <span className="text-[10px] text-amber-400 truncate font-medium">
                              {srv.groupName}
                            </span>
                          </div>
                          <h4 className="text-xs font-bold text-white line-clamp-2 leading-relaxed">
                            {srv.name}
                          </h4>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[10px] text-slate-400 block">السعر الفوري</span>
                          <span className="text-sm font-black text-emerald-400">
                            {formatPrice(srv, 1)}
                          </span>
                        </div>

                        <button
                          type="button"
                          className="px-3 py-1.5 rounded-lg bg-amber-500 group-hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Zap className="w-3.5 h-3.5 fill-current" />
                          <span>شحن فوري</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Instant Top-Up Execution Modal Overlay */}
        {selectedService && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
            <div
              dir="rtl"
              className="bg-[#111726] border border-slate-700 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-3">
                  <img
                    src={selectedService.groupIcon}
                    alt={selectedService.groupName}
                    className="w-12 h-12 rounded-xl object-cover bg-slate-900 border border-slate-700"
                  />
                  <div>
                    <span className="text-[11px] text-amber-400 font-semibold block">
                      {selectedService.groupName} • #{selectedService.code}
                    </span>
                    <h3 className="text-sm font-bold text-white">{selectedService.name}</h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedService(null)}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {completedReceipt ? (
                <div className="space-y-4">
                  <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 text-center space-y-2">
                    <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                    <h4 className="text-sm font-bold text-emerald-300">تم تنفيذ الشحن بنجاح فوري! ⚡</h4>
                    <p className="text-xs text-slate-300 leading-relaxed">{completedReceipt.message}</p>
                  </div>

                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">رقم المرجع (Transaction ID):</span>
                      <span className="font-mono font-bold text-white">{completedReceipt.transId}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">المستفيد / Player ID:</span>
                      <span className="font-mono font-bold text-amber-400">{completedReceipt.targetAccount}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">الكمية:</span>
                      <span className="font-bold text-white">{completedReceipt.quantity}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">الإجمالي:</span>
                      <span className="font-bold text-emerald-400">
                        {formatPrice(selectedService, completedReceipt.quantity)}
                      </span>
                    </div>
                  </div>

                  {completedReceipt.voucherPin && (
                    <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3.5 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] text-amber-300 block">كود القسيمة / البطاقة الفوري:</span>
                        <span className="font-mono text-sm font-black text-white tracking-wider">
                          {completedReceipt.voucherPin}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy('receipt_pin', completedReceipt.voucherPin!)}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        {copiedText === 'receipt_pin' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>نسخ الكود</span>
                      </button>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCompletedReceipt(null)}
                      className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      عملية شحن جديدة
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedService(null)}
                      className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs cursor-pointer"
                    >
                      إغلاق
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleExecuteOrder} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      {selectedService.requiredField} *
                    </label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={targetAccount}
                      onChange={(e) => setTargetAccount(e.target.value)}
                      placeholder={
                        selectedService.source === 'rasidak'
                          ? 'مثال: 776668370 أو 01456789'
                          : 'مثال: 5123456789 (Player ID)'
                      }
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm font-mono text-white text-center focus:outline-hidden focus:border-amber-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">اسم اللاعب / المشترك (اختياري)</label>
                      <input
                        type="text"
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        placeholder="للتحقق والتوثيق"
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">الكمية</label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={quantity}
                        onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white text-center font-bold"
                      />
                    </div>
                  </div>

                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between">
                    <span className="text-xs text-slate-400">إجمالي المبلغ المطلوب:</span>
                    <span className="text-base font-black text-emerald-400">
                      {formatPrice(selectedService, quantity)}
                    </span>
                  </div>

                  {orderError && (
                    <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{orderError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submittingOrder}
                    className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 cursor-pointer"
                  >
                    <Zap className="w-4 h-4 fill-current" />
                    <span>{submittingOrder ? 'جاري تنفيذ الشحن الفوري...' : 'تنفيذ وشحن الآن ⚡'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
