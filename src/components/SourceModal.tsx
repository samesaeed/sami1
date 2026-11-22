import React, { useState } from 'react';
import { X, KeyRound, Link2, PlusCircle, CheckCircle2, AlertTriangle } from 'lucide-react';

interface SourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentFgCode: string;
  onApplyFgCode: (code: string) => void;
  onImportM3uChannels: (channels: any[], sourceName: string) => void;
  onAddCustomChannel: (channel: { name: string; url: string; group: string }) => void;
}

export const SourceModal: React.FC<SourceModalProps> = ({
  isOpen,
  onClose,
  currentFgCode,
  onApplyFgCode,
  onImportM3uChannels,
  onAddCustomChannel,
}) => {
  const [activeTab, setActiveTab] = useState<'fg' | 'm3u' | 'direct'>('fg');
  const [fgInput, setFgInput] = useState(currentFgCode);
  const [m3uUrl, setM3uUrl] = useState('');
  const [m3uContent, setM3uContent] = useState('');
  const [loadingM3u, setLoadingM3u] = useState(false);
  const [m3uError, setM3uError] = useState<string | null>(null);

  const [directName, setDirectName] = useState('');
  const [directUrl, setDirectUrl] = useState('');
  const [directGroup, setDirectGroup] = useState('قنواتي الخاصة');

  if (!isOpen) return null;

  const handleFgSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = fgInput.replace(/.*fgcode\.org\//i, '').trim() || '232425';
    onApplyFgCode(cleaned);
    onClose();
  };

  const handleM3uSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!m3uUrl.trim() && !m3uContent.trim()) return;
    setLoadingM3u(true);
    setM3uError(null);
    try {
      const res = await fetch('/api/parse-m3u', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: m3uUrl.trim(), content: m3uContent.trim() }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'تعذر قراءة القائمة');
      }
      onImportM3uChannels(data.channels || [], 'قائمة M3U مخصصة');
      onClose();
    } catch (err: any) {
      setM3uError(err.message);
    } finally {
      setLoadingM3u(false);
    }
  };

  const handleDirectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!directName.trim() || !directUrl.trim()) return;
    onAddCustomChannel({
      name: directName.trim(),
      url: directUrl.trim(),
      group: directGroup.trim() || 'قنواتي الخاصة',
    });
    setDirectName('');
    setDirectUrl('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#121824] border border-slate-800 rounded-xl w-full max-w-lg overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <h3 className="text-base font-bold text-white">إدارة مصادر البث والأكواد</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Control Tabs */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800/80">
            <button
              onClick={() => setActiveTab('fg')}
              className={`py-2 px-3 rounded-md text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'fg'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>كود FG</span>
            </button>
            <button
              onClick={() => setActiveTab('m3u')}
              className={`py-2 px-3 rounded-md text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'm3u'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>ملف / رابط M3U</span>
            </button>
            <button
              onClick={() => setActiveTab('direct')}
              className={`py-2 px-3 rounded-md text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'direct'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>قناة مباشرة</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5">
          {activeTab === 'fg' && (
            <form onSubmit={handleFgSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  كود التفعيل (FG Code) أو الرابط
                </label>
                <input
                  type="text"
                  value={fgInput}
                  onChange={(e) => setFgInput(e.target.value)}
                  placeholder="مثال: 232425 أو fgcode.org/232425"
                  dir="ltr"
                  className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-lg text-sm font-mono text-white focus:outline-hidden focus:border-blue-500"
                />
                <p className="text-xs text-slate-400 leading-relaxed">
                  الكود المدمج افتراضياً هو <span className="font-mono text-slate-200">232425</span> ويقوم بفتح جميع الباقات الرياضية والعربية والعالمية مع فك التشفير التلقائي.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-400">حالة الاتصال بالسيرفر</span>
                <span className="text-emerald-400 font-medium flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>متصل ومفعل ({currentFgCode})</span>
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer"
                >
                  تفعيل وتحديث الباقات
                </button>
              </div>
            </form>
          )}

          {activeTab === 'm3u' && (
            <form onSubmit={handleM3uSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  رابط قائمة القنوات (M3U / M3U8 URL)
                </label>
                <input
                  type="url"
                  value={m3uUrl}
                  onChange={(e) => setM3uUrl(e.target.value)}
                  placeholder="https://example.com/playlist.m3u"
                  dir="ltr"
                  className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm font-mono text-white focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  أو الصق محتوى ملف M3U مباشرة
                </label>
                <textarea
                  rows={4}
                  value={m3uContent}
                  onChange={(e) => setM3uContent(e.target.value)}
                  placeholder="#EXTM3U&#10;#EXTINF:-1,Channel Name&#10;https://stream.url/live.m3u8"
                  dir="ltr"
                  className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs font-mono text-white focus:outline-hidden focus:border-blue-500"
                />
              </div>

              {m3uError && (
                <div className="p-3 rounded-lg bg-red-950/50 border border-red-800/60 text-red-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{m3uError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={loadingM3u}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white transition-colors cursor-pointer"
                >
                  {loadingM3u ? 'جاري استيراد القنوات...' : 'استيراد القائمة'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'direct' && (
            <form onSubmit={handleDirectSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">اسم القناة</label>
                <input
                  type="text"
                  required
                  value={directName}
                  onChange={(e) => setDirectName(e.target.value)}
                  placeholder="مثال: قناة الرياضية HD"
                  className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  رابط البث المباشر (M3U8 / TS / MP4)
                </label>
                <input
                  type="url"
                  required
                  value={directUrl}
                  onChange={(e) => setDirectUrl(e.target.value)}
                  placeholder="https://example.com/live/index.m3u8"
                  dir="ltr"
                  className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm font-mono text-white focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer"
                >
                  تشغيل وإضافة القناة
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
