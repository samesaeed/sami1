import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Lock,
  Unlock,
  KeyRound,
  Eye,
  EyeOff,
  AlertTriangle,
  RefreshCw,
  Clock,
  Terminal,
  Sparkles,
  LogIn,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export interface VerifiedSubscriptionInfo {
  id: string;
  code: string;
  clientName: string;
  phone: string;
  planName: string;
  remainingDays: number;
}

interface ServerLoginPageProps {
  onSuccess: () => void;
  onSubscriberLoginSuccess?: (sub: VerifiedSubscriptionInfo, target: 'tv' | 'portal') => void;
  onBackToStream?: () => void;
  brandName?: string;
}

interface ServerAuthStatus {
  authenticated: boolean;
  locked: boolean;
  lockoutSeconds: number;
  remainingAttempts: number;
  serverTime: string;
  uptimeSeconds: number;
  fingerprint: string;
  serverBrand?: string;
}

interface SecurityAuditLog {
  id: string;
  timestamp: string;
  event: string;
  ip: string;
  details: string;
}

export const ServerLoginPage: React.FC<ServerLoginPageProps> = ({
  onSuccess,
  onSubscriberLoginSuccess,
  brandName = 'سامي بلس+',
}) => {
  const { signInWithGoogle, getFreshToken } = useAuth();

  // Top-level Segmented Tab: 'subscriber' (المشتركون) | 'admin' (الإدارة)
  const [activeTab, setActiveTab] = useState<'subscriber' | 'admin'>('subscriber');

  // Admin Auth Mode: 'password' | 'pin' | 'google'
  const [authMode, setAuthMode] = useState<'password' | 'pin' | 'google'>('password');
  const [passwordInput, setPasswordInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);

  // Subscriber & Network Form State
  const [subCodeInput, setSubCodeInput] = useState(() => {
    return localStorage.getItem('streampulse_sub_code') || '';
  });
  const [networkPinInput, setNetworkPinInput] = useState('');
  const [verifyingSubscriber, setVerifyingSubscriber] = useState(false);
  const [subscriberError, setSubscriberError] = useState<string | null>(null);

  // States
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [capsLockActive, setCapsLockActive] = useState(false);
  const [status, setStatus] = useState<ServerAuthStatus | null>(null);
  const [cooldown, setCooldown] = useState<number>(0);
  const [showAuditLogs, setShowAuditLogs] = useState(false);
  const [auditLogs, setAuditLogs] = useState<SecurityAuditLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const passwordInputRef = useRef<HTMLInputElement>(null);

  // Fetch current server auth status and anti-brute force counters
  const fetchAuthStatus = useCallback(async () => {
    try {
      const token =
        localStorage.getItem('streampulse_server_token') ||
        sessionStorage.getItem('streampulse_server_token');

      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
        headers['x-server-token'] = token;
      }

      const res = await fetch('/api/admin/auth/status?t=' + Date.now(), {
        cache: 'no-store',
        headers,
      });
      const data: ServerAuthStatus = await res.json();
      setStatus(data);

      if (data.authenticated) {
        onSuccess();
        return;
      }

      if (data.locked && data.lockoutSeconds > 0) {
        setCooldown(data.lockoutSeconds);
      }
    } catch {
      // Ignore transient network errors during status check
    }
  }, [onSuccess]);

  useEffect(() => {
    fetchAuthStatus();
  }, [fetchAuthStatus]);

  // Handle countdown timer for lockout cooldown
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          fetchAuthStatus();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown, fetchAuthStatus]);

  // Detect Caps Lock state
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.getModifierState) {
      setCapsLockActive(e.getModifierState('CapsLock'));
    }
  };

  // Submit Password or PIN for Master Admin
  const handleAdminSubmit = async (e?: React.FormEvent, overridePin?: string) => {
    if (e) e.preventDefault();

    const credential = overridePin || (authMode === 'pin' ? pinInput.trim() : passwordInput.trim());
    if (!credential) {
      setErrorMsg(authMode === 'pin' ? 'يرجى إدخال رمز PIN' : 'يرجى كتابة رمز مرور إدارة السيرفر');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const payload: Record<string, string> = {};
      if (authMode === 'pin' && !overridePin) {
        payload.pin = credential;
      } else {
        payload.password = credential;
      }

      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.status === 429 || data.locked) {
        setCooldown(data.remainingSeconds || 180);
        setErrorMsg(data.error || 'تم تفعيل القفل الأمني المؤقت لحماية السيرفر');
        setStatus((prev) => (prev ? { ...prev, locked: true, remainingAttempts: 0 } : null));
        return;
      }

      if (!res.ok || (!data.success && !data.authenticated)) {
        if (typeof data.remainingAttempts === 'number') {
          setStatus((prev) => (prev ? { ...prev, remainingAttempts: data.remainingAttempts } : null));
        }
        throw new Error(data.error || 'رمز المرور غير صحيح');
      }

      // Login Successful! Store token and clear any cooldown
      setCooldown(0);
      const token = data.token;
      if (rememberSession) {
        localStorage.setItem('streampulse_server_token', token);
      } else {
        sessionStorage.setItem('streampulse_server_token', token);
      }

      onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || 'تعذر الاتصال بالسيرفر. يرجى المحاولة لاحقاً.');
    } finally {
      setLoading(false);
    }
  };

  // Google OAuth Admin Sign-in
  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMsg(null);

    try {
      await signInWithGoogle();
      const idToken = await getFreshToken();
      if (!idToken) {
        throw new Error('تعذر استخراج رمز الجلسة الأمنية من حساب Google');
      }

      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ googleIdToken: idToken }),
      });

      const data = await res.json();
      if (!res.ok || (!data.success && !data.authenticated)) {
        throw new Error(data.error || 'هذا الحساب غير مصرح له بإدارة السيرفر');
      }

      const token = data.token;
      if (rememberSession) {
        localStorage.setItem('streampulse_server_token', token);
      } else {
        sessionStorage.setItem('streampulse_server_token', token);
      }

      onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || 'فشل تسجيل الدخول عبر Google');
    } finally {
      setLoading(false);
    }
  };

  // Handle Subscriber Verification & Entry to Live Stream
  const handleSubscriberVerify = async (e: React.FormEvent, target: 'tv' | 'portal' = 'tv') => {
    e.preventDefault();
    const cleanCode = subCodeInput.trim().toUpperCase();
    if (!cleanCode) {
      setSubscriberError('يرجى إدخال كود اشتراك الشبكة أو الهاتف');
      return;
    }

    setVerifyingSubscriber(true);
    setSubscriberError(null);

    try {
      if (target === 'portal') {
        // Network Owner Dashboard login
        const res = await fetch('/api/network-portal/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: cleanCode,
            pin: networkPinInput.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok || data.result !== 0) {
          throw new Error(data.error || 'فشل تسجيل دخول صاحب الشبكة. تحقق من الكود ورمز PIN.');
        }

        if (data.token) {
          localStorage.setItem('network_owner_token', data.token);
          localStorage.setItem('network_owner_saved_code', cleanCode);
        }
        localStorage.setItem('streampulse_sub_code', cleanCode);

        if (onSubscriberLoginSuccess) {
          onSubscriberLoginSuccess(
            {
              id: cleanCode,
              code: cleanCode,
              clientName: data.network?.clientName || cleanCode,
              phone: data.network?.phone || '',
              planName: data.network?.planName || 'باقة الشبكة المعتمدة',
              remainingDays: data.network?.remainingDays || 30,
            },
            'portal'
          );
        }
      } else {
        // Standard Subscriber live stream verification
        const res = await fetch('/api/subscriptions/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: cleanCode }),
        });

        const data = await res.json();
        if (!res.ok || !data.valid) {
          throw new Error(data.error || 'كود الاشتراك غير صالح أو منتهي الصلاحية');
        }

        localStorage.setItem('streampulse_sub_code', cleanCode);

        if (onSubscriberLoginSuccess) {
          onSubscriberLoginSuccess(data.subscription, 'tv');
        }
      }
    } catch (err: any) {
      setSubscriberError(err.message || 'تعذر التحقق من الاشتراك بالسيرفر');
    } finally {
      setVerifyingSubscriber(false);
    }
  };

  // Fetch security audit logs
  const fetchAuditLogs = async () => {
    setLoadingLogs(true);
    try {
      const token =
        localStorage.getItem('streampulse_server_token') ||
        sessionStorage.getItem('streampulse_server_token');
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/admin/auth/audit-logs', { headers });
      const data = await res.json();
      if (data.logs) setAuditLogs(data.logs);
    } catch {}
    setLoadingLogs(false);
  };

  const remaining = status ? status.remainingAttempts : 5;
  const displayBrand =
    !brandName || brandName === 'نَبض البث المباشر' ? 'سامي بلس+' : brandName;

  return (
    <div
      className="min-h-screen bg-[#05080f] text-[#f8fafc] flex items-center justify-center p-4 sm:p-8 relative overflow-hidden select-none"
      style={{ fontFamily: "'Cairo', sans-serif" }}
      dir="rtl"
    >
      <div className="w-full max-w-[440px] relative z-10">
        {/* Ambient Glow from Variation 4 */}
        <div
          className="absolute w-[300px] h-[300px] -top-[100px] -right-[100px] -z-10 pointer-events-none blur-[60px]"
          style={{
            background: 'radial-gradient(circle, rgba(56, 189, 248, 0.3) 0%, transparent 70%)',
          }}
        />

        {/* Variation 4 Glass Card */}
        <div className="bg-[#0f172a]/60 backdrop-blur-[20px] border border-white/[0.08] rounded-[2rem] p-8 sm:p-10 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)]">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="w-[70px] h-[70px] bg-gradient-to-br from-[#1e293b] to-[#0f172a] border border-[#38bdf8]/20 mx-auto mb-6 rounded-[1.5rem] flex items-center justify-center text-[2rem] shadow-lg">
              <span role="img" aria-label="shield">
                🛡️
              </span>
            </div>
            <h1 className="m-0 font-black text-[1.5rem] text-white tracking-tight">
              {displayBrand}
            </h1>
            <p className="text-[#64748b] text-[0.9rem] mt-1">تسجيل الدخول إلى السيرفر</p>
          </div>

          {/* 2-Column Tabs */}
          <div className="grid grid-cols-2 gap-2 bg-black/20 p-1.5 rounded-2xl mb-8">
            <button
              type="button"
              onClick={() => {
                setActiveTab('subscriber');
                setErrorMsg(null);
                setSubscriberError(null);
              }}
              className={`py-3 px-3 rounded-[0.8rem] text-[0.85rem] text-center cursor-pointer transition-all duration-300 ${
                activeTab === 'subscriber'
                  ? 'bg-[#38bdf8] text-black font-bold shadow-[0_0_15px_rgba(56,189,248,0.25)]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              المشتركون
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('admin');
                setErrorMsg(null);
                setSubscriberError(null);
              }}
              className={`py-3 px-3 rounded-[0.8rem] text-[0.85rem] text-center cursor-pointer transition-all duration-300 ${
                activeTab === 'admin'
                  ? 'bg-[#38bdf8] text-black font-bold shadow-[0_0_15px_rgba(56,189,248,0.25)]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              الإدارة
            </button>
          </div>

          {/* TAB 1: SUBSCRIBERS & NETWORK OWNERS */}
          {activeTab === 'subscriber' && (
            <div>
              {subscriberError && (
                <div className="mb-4 p-3.5 rounded-2xl bg-rose-950/40 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-300">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{subscriberError}</span>
                </div>
              )}

              <form onSubmit={(e) => handleSubscriberVerify(e, 'tv')}>
                <input
                  type="text"
                  value={subCodeInput}
                  onChange={(e) => setSubCodeInput(e.target.value)}
                  placeholder="كود اشتراك الشبكة أو الهاتف"
                  className="w-full bg-white/[0.03] border border-white/10 focus:border-[#38bdf8] focus:shadow-[0_0_10px_rgba(56,189,248,0.3)] px-5 py-4 rounded-2xl text-white placeholder:text-slate-500 text-sm mb-4 outline-none transition-all duration-300"
                  autoFocus
                />

                <input
                  type="password"
                  value={networkPinInput}
                  onChange={(e) => setNetworkPinInput(e.target.value)}
                  placeholder="رمز PIN السري"
                  className="w-full bg-white/[0.03] border border-white/10 focus:border-[#38bdf8] focus:shadow-[0_0_10px_rgba(56,189,248,0.3)] px-5 py-4 rounded-2xl text-white placeholder:text-slate-500 text-sm mb-4 outline-none transition-all duration-300"
                />

                <button
                  type="submit"
                  disabled={verifyingSubscriber}
                  className="w-full bg-[#38bdf8] hover:bg-[#38bdf8]/90 disabled:opacity-50 text-black py-[1.1rem] px-4 rounded-2xl border-none font-black text-base cursor-pointer mb-4 transition-all duration-300 flex items-center justify-center gap-2 shadow-[0_10px_25px_-5px_rgba(56,189,248,0.4)]"
                >
                  {verifyingSubscriber ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>جاري التحقق...</span>
                    </>
                  ) : (
                    <span>دخول ومشاهدة البث</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={(e) => handleSubscriberVerify(e, 'portal')}
                  disabled={verifyingSubscriber}
                  className="w-full bg-transparent hover:bg-white/[0.04] disabled:opacity-50 text-[#94a3b8] hover:text-white border border-white/10 py-4 px-4 rounded-2xl text-sm font-semibold cursor-pointer transition-all duration-300"
                >
                  لوحة تحكم صاحب الشبكة
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: MASTER ADMIN */}
          {activeTab === 'admin' && (
            <div className="space-y-4">
              {/* Anti-Brute-Force Shield Badge & Attempts Meter */}
              <div className="p-3 rounded-2xl bg-black/25 border border-white/[0.08] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      cooldown > 0 ? 'bg-rose-500 animate-ping' : 'bg-[#38bdf8]'
                    }`}
                  />
                  <span className="text-slate-300 font-medium">
                    {cooldown > 0 ? 'القفل الأمني مفعل' : 'حماية الدخول:'}
                  </span>
                </div>

                {cooldown > 0 ? (
                  <span className="font-mono text-rose-400 font-bold flex items-center gap-1 tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{cooldown} ثانية</span>
                  </span>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <span
                          key={i}
                          className={`w-2 h-2 rounded-full transition-all ${
                            i <= remaining ? 'bg-[#38bdf8]' : 'bg-rose-500'
                          }`}
                          title={`محاولة ${i}`}
                        />
                      ))}
                    </div>
                    <span className="font-mono text-slate-400 font-semibold text-[11px] tabular-nums">
                      ({remaining}/5)
                    </span>
                  </div>
                )}
              </div>

              {/* Cooldown Lockdown Alert */}
              {cooldown > 0 && (
                <div className="p-3.5 rounded-2xl bg-rose-950/40 border border-rose-500/30 text-center space-y-1 text-rose-200">
                  <div className="flex items-center justify-center gap-2 text-rose-400 font-bold text-xs">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>تم قفل البوابة مؤقتاً لحماية السيرفر</span>
                  </div>
                  <p className="text-[11px] text-rose-300/80">
                    يرجى الانتظار حتى انتهاء العد التنازلي لإعادة المحاولة.
                  </p>
                </div>
              )}

              {/* Error Message Banner */}
              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-rose-950/40 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-300">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span>{errorMsg}</span>
                    {capsLockActive && (
                      <p className="text-[11px] text-amber-300 font-semibold">
                        ملاحظة: زر Caps Lock مفعل.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Admin Auth Sub-Tabs */}
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-black/20 border border-white/[0.06] rounded-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('password');
                    setErrorMsg(null);
                  }}
                  className={`py-2 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    authMode === 'password'
                      ? 'bg-[#38bdf8]/20 text-[#38bdf8] border border-[#38bdf8]/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>كلمة المرور</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('pin');
                    setErrorMsg(null);
                  }}
                  className={`py-2 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    authMode === 'pin'
                      ? 'bg-[#38bdf8]/20 text-[#38bdf8] border border-[#38bdf8]/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>رمز PIN</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('google');
                    setErrorMsg(null);
                  }}
                  className={`py-2 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    authMode === 'google'
                      ? 'bg-[#38bdf8]/20 text-[#38bdf8] border border-[#38bdf8]/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Google</span>
                </button>
              </div>

              {/* Mode A: Password */}
              {authMode === 'password' && (
                <form onSubmit={handleAdminSubmit} className="space-y-4">
                  <div className="relative">
                    <input
                      ref={passwordInputRef}
                      type={showPassword ? 'text' : 'password'}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      disabled={loading || cooldown > 0}
                      placeholder="كلمة مرور مدير السيرفر"
                      className="w-full bg-white/[0.03] border border-white/10 focus:border-[#38bdf8] focus:shadow-[0_0_10px_rgba(56,189,248,0.3)] px-5 py-4 pl-11 rounded-2xl text-white placeholder:text-slate-500 text-sm outline-none transition-all duration-300"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors p-1 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberSession}
                        onChange={(e) => setRememberSession(e.target.checked)}
                        className="w-4 h-4 rounded bg-slate-900 border-white/20 text-[#38bdf8] focus:ring-0"
                      />
                      <span>تذكر جلسة الإدارة على هذا المتصفح</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || cooldown > 0 || !passwordInput.trim()}
                    className="w-full bg-[#38bdf8] hover:bg-[#38bdf8]/90 disabled:opacity-50 text-black py-[1.1rem] px-4 rounded-2xl border-none font-black text-base cursor-pointer transition-all duration-300 flex items-center justify-center gap-2 shadow-[0_10px_25px_-5px_rgba(56,189,248,0.4)]"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>جاري التحقق...</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="w-4 h-4" />
                        <span>دخول لوحة تحكم السيرفر</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* Mode B: PIN Numpad */}
              {authMode === 'pin' && (
                <div className="space-y-4">
                  <div className="flex justify-center gap-3" dir="ltr">
                    {[0, 1, 2, 3].map((idx) => {
                      const char = pinInput[idx];
                      const isFilled = Boolean(char);
                      return (
                        <div
                          key={idx}
                          className={`w-12 h-14 rounded-2xl border flex items-center justify-center text-xl font-bold font-mono transition-all ${
                            isFilled
                              ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8] shadow-[0_0_12px_rgba(56,189,248,0.3)] scale-105'
                              : 'bg-white/[0.03] border-white/10 text-slate-500'
                          }`}
                        >
                          {isFilled ? '●' : '—'}
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-3 gap-2 max-w-xs mx-auto" dir="ltr">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                      <button
                        key={digit}
                        type="button"
                        disabled={loading || cooldown > 0 || pinInput.length >= 6}
                        onClick={() => {
                          const nextPin = pinInput + digit;
                          setPinInput(nextPin);
                          if (nextPin.length === 4) {
                            handleAdminSubmit(undefined, nextPin);
                          }
                        }}
                        className="h-12 rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-white font-bold text-lg transition-all active:scale-95 cursor-pointer"
                      >
                        {digit}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => setPinInput('')}
                      className="h-12 rounded-2xl bg-white/[0.02] hover:bg-white/[0.06] border border-white/5 text-slate-400 hover:text-white text-xs font-bold transition-all active:scale-95 cursor-pointer"
                    >
                      مسح
                    </button>

                    <button
                      type="button"
                      disabled={loading || cooldown > 0 || pinInput.length >= 6}
                      onClick={() => {
                        const nextPin = pinInput + '0';
                        setPinInput(nextPin);
                        if (nextPin.length === 4) {
                          handleAdminSubmit(undefined, nextPin);
                        }
                      }}
                      className="h-12 rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-white font-bold text-lg transition-all active:scale-95 cursor-pointer"
                    >
                      0
                    </button>

                    <button
                      type="button"
                      onClick={() => setPinInput((prev) => prev.slice(0, -1))}
                      className="h-12 rounded-2xl bg-white/[0.02] hover:bg-white/[0.06] border border-white/5 text-slate-400 hover:text-white text-xs font-bold transition-all active:scale-95 cursor-pointer"
                    >
                      ←
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAdminSubmit(undefined, pinInput)}
                    disabled={loading || cooldown > 0 || pinInput.length < 4}
                    className="w-full bg-[#38bdf8] hover:bg-[#38bdf8]/90 disabled:opacity-50 text-black py-[1.1rem] px-4 rounded-2xl border-none font-black text-base cursor-pointer transition-all duration-300 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>جاري التحقق...</span>
                      </>
                    ) : (
                      <>
                        <Unlock className="w-4 h-4" />
                        <span>تأكيد رمز PIN والدخول</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Mode C: Google OAuth */}
              {authMode === 'google' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 text-center text-xs text-slate-300">
                    تسجيل الدخول الآمن للمشرفين عبر حساب Google المعتمد في السيرفر.
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={loading || cooldown > 0}
                    className="w-full py-4 px-4 rounded-2xl bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-900 text-sm font-black flex items-center justify-center gap-3 transition-all cursor-pointer shadow-lg"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.65v3.03h3.88c2.27-2.09 3.665-5.17 3.665-9.12z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.03c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.26v3.13C3.27 21.39 7.35 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.29c-.25-.72-.38-1.49-.38-2.29s.13-1.57.38-2.29V6.58H1.26C.46 8.18 0 9.99 0 12s.46 3.82 1.26 5.42l4.02-3.13z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.35 0 3.27 2.61 1.26 6.58l4.02 3.13c.95-2.83 3.6-4.96 6.72-4.96z"
                      />
                    </svg>
                    <span>تسجيل الدخول عبر Google</span>
                  </button>
                </div>
              )}

              {/* Admin Audit Log Trigger */}
              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setShowAuditLogs(!showAuditLogs);
                    if (!showAuditLogs) fetchAuditLogs();
                  }}
                  className="text-[11px] text-slate-500 hover:text-[#38bdf8] transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Terminal className="w-3 h-3" />
                  <span>سجل الأحداث الأمنية</span>
                </button>
              </div>

              {showAuditLogs && (
                <div className="p-3 bg-black/40 rounded-2xl border border-white/10 text-[11px] font-mono space-y-2 max-h-40 overflow-y-auto">
                  <div className="flex items-center justify-between text-slate-400 border-b border-white/10 pb-1">
                    <span className="font-semibold text-slate-300">سجل الأمان:</span>
                    {loadingLogs ? (
                      <RefreshCw className="w-3 h-3 animate-spin text-[#38bdf8]" />
                    ) : (
                      <button onClick={fetchAuditLogs} className="hover:text-[#38bdf8] cursor-pointer">
                        تحديث
                      </button>
                    )}
                  </div>

                  {auditLogs.length === 0 ? (
                    <p className="text-slate-600 text-center py-2">لا توجد محاولات مشبوهة مسجلة</p>
                  ) : (
                    auditLogs.map((log) => (
                      <div key={log.id} className="flex flex-col gap-0.5 text-slate-400 border-b border-white/5 pb-1">
                        <div className="flex items-center justify-between text-slate-500 text-[10px]">
                          <span>{new Date(log.timestamp).toLocaleTimeString('ar-YE')}</span>
                          <span className="text-[#38bdf8] font-bold">{log.event}</span>
                        </div>
                        <div className="text-slate-300 text-[10px] break-all">{log.details}</div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* Variation 4 Footer */}
          <div className="mt-8 text-center text-[0.75rem] text-[#475569] tracking-[0.05em]">
            اتصال مشفر 256-bit • سيرفر يعمل بكفاءة 100%
          </div>
        </div>
      </div>
    </div>
  );
};
