import React, { useEffect, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Languages,
  SlidersHorizontal,
  Smartphone,
  X,
} from 'lucide-react';
import { Locale } from '../types/editor';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  CAPTION_OFFSET_STORAGE,
  GEMINI_API_KEY_STORAGE,
  getStoredCaptionOffset,
  getStoredGeminiApiKey,
} from '../utils/audioAnalysis';

interface SettingsModalProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
  onToggleLocale: () => void;
  onSaved?: (msg: string) => void;
}

function triggerAssetDownload(url: string, fileName: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function SettingsModal({ open, locale, onClose, onToggleLocale, onSaved }: SettingsModalProps) {
  const isAr = locale === 'ar';
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [captionOffset, setCaptionOffset] = useState(0);
  const [savedFlag, setSavedFlag] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useEffect(() => {
    if (open) {
      setApiKey(getStoredGeminiApiKey());
      setCaptionOffset(getStoredCaptionOffset());
      setSavedFlag(false);
      setShowIOSGuide(false);
    }
  }, [open]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem(GEMINI_API_KEY_STORAGE, apiKey.trim());
      localStorage.setItem(CAPTION_OFFSET_STORAGE, String(captionOffset));
    } catch {
      // ignore storage quota errors
    }
    setSavedFlag(true);
    onSaved?.(
      isAr
        ? 'تم حفظ الإعدادات ومفتاح Gemini API على جهازك بنجاح.'
        : 'Settings and Gemini API key saved locally.'
    );
    window.setTimeout(() => {
      onClose();
    }, 380);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-3xl bg-[#13151D] border border-white/10 shadow-2xl overflow-hidden"
      >
        <div className="shrink-0 px-5 py-4 border-b border-white/8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-[#E2C275]/15 border border-[#E2C275]/35 flex items-center justify-center text-[#E2C275]">
              <SlidersHorizontal className="w-4 h-4" />
            </span>
            <div>
              <h2 id="settings-modal-title" className="text-base font-bold text-[#F4F5F7]">
                {isAr ? 'إعدادات Edit.Adel' : 'Edit.Adel Settings'}
              </h2>
              <p className="text-[11px] text-[#98A0B3]">
                {isAr ? 'تُحفظ البيانات محلياً على جهازك فقط' : 'Saved locally on your device only'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#98A0B3] hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-5 space-y-5 text-sm">
          {/* Official Brand Identity & Google Play Icon Studio */}
          <div className="rounded-2xl bg-[#090A0F] border border-[#E2C275]/30 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/icon-512.png"
                  alt="Edit.Adel Google Play Icon"
                  className="w-13 h-13 rounded-[14px] border border-[#E2C275]/45 object-cover shrink-0 shadow-lg"
                />
                <div className="min-w-0">
                  <div dir="ltr" className="text-sm font-black text-white">
                    Edit<span className="text-[#E2C275]">.</span>Adel
                  </div>
                  <p className="text-[11px] text-[#98A0B3]">
                    {isAr ? 'أيقونة متجر Google Play الجاهزة' : 'Official Google Play Store Icon'}
                  </p>
                </div>
              </div>
              <div
                className="w-10 h-10 rounded-full overflow-hidden border border-white/15 shrink-0"
                title={isAr ? 'معاينة الأيقونة التكيفية الدائرية' : 'Adaptive circle preview'}
              >
                <img
                  src="/icon-512.png"
                  alt="Adaptive Preview"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => triggerAssetDownload('/icon-512.png', 'icon-512.png')}
              className="w-full h-10 px-3 rounded-xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] text-xs font-black flex items-center justify-center gap-1.5 shadow-md shadow-[#E2C275]/20 transition-colors"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? 'تحميل أيقونة Edit.Adel (512×512)'
                  : 'Download Edit.Adel Icon (512×512)'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => triggerAssetDownload('/icon-1024x1024.png', 'Edit-Adel-Adaptive-1024x1024.png')}
                className="h-9 px-2 rounded-xl bg-[#151822] hover:bg-[#1E2230] border border-[#E2C275]/45 text-[#FDE68A] text-[10px] font-bold flex items-center justify-center gap-1 transition-colors"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>1024×1024 PNG</span>
              </button>
              <button
                type="button"
                onClick={() => triggerAssetDownload('/icon.svg', 'Edit-Adel-Icon.svg')}
                className="h-9 px-2 rounded-xl bg-[#151822] hover:bg-[#1E2230] border border-white/15 text-[#D6DCE8] text-[10px] font-bold flex items-center justify-center gap-1 transition-colors"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>SVG</span>
              </button>
            </div>

            {/* In-App PWA Install Action */}
            {!isInstalled && (isInstallable || isIOS) && (
              <div className="pt-2 border-t border-white/8">
                <button
                  type="button"
                  onClick={() => {
                    if (isInstallable) {
                      void install();
                    } else {
                      setShowIOSGuide((s) => !s);
                    }
                  }}
                  className="w-full h-9 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-xs font-bold text-white flex items-center justify-center gap-2 transition-colors"
                >
                  <Smartphone className="w-3.5 h-3.5 text-[#E2C275]" />
                  <span>{isAr ? 'تثبيت تطبيق Edit.Adel على الهاتف' : 'Install Edit.Adel App'}</span>
                </button>
                {showIOSGuide && (
                  <p className="mt-2 text-[11px] text-[#B8BFCE] leading-relaxed text-center">
                    {isAr
                      ? 'اضغط على زر المشاركة (Share) في Safari ثم اختر «إضافة إلى الشاشة الرئيسية».'
                      : 'Tap Share in Safari, then choose "Add to Home Screen".'}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Gemini API Key */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="settings-gemini-key" className="flex items-center gap-1.5 text-xs font-bold text-[#E2C275]">
                <KeyRound className="w-3.5 h-3.5" />
                <span>{isAr ? 'مفتاح Google Gemini API' : 'Google Gemini API Key'}</span>
              </label>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-[11px] text-[#4FD1C5] hover:underline"
              >
                {isAr ? 'الحصول على مفتاح' : 'Get API key'}
              </a>
            </div>
            <div className="relative flex items-center">
              <input
                id="settings-gemini-key"
                type={showKey ? 'text' : 'password'}
                dir="ltr"
                autoComplete="off"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full h-11 ps-3.5 pe-11 rounded-2xl bg-[#090A0F] border border-white/10 text-[#F4F5F7] text-xs font-mono focus:outline-none focus:border-[#E2C275]"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                aria-label={isAr ? 'إظهار أو إخفاء المفتاح' : 'Toggle key visibility'}
                className="absolute end-1.5 w-8 h-8 rounded-xl flex items-center justify-center text-[#98A0B3] hover:text-white"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-[#98A0B3] leading-relaxed">
              {isAr
                ? 'يُستخدم المفتاح لتفريغ كلام الفيديو وتوليد المونتاج الذكي مباشرةً من جهازك دون الحاجة لخادم خارجي.'
                : 'Used directly on-device for speech transcription and AI editing without any backend server.'}
            </p>
          </div>

          {/* Default Caption Offset */}
          <div className="space-y-2 pt-3 border-t border-white/8">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="settings-caption-offset" className="font-semibold text-[#F4F5F7]">
                {isAr ? 'إزاحة توقيت الترجمة الافتراضية' : 'Default Caption Offset'}
              </label>
              <span dir="ltr" className="font-mono tabular-nums font-bold text-[#E2C275]">
                {captionOffset > 0 ? `+${captionOffset.toFixed(2)}s` : `${captionOffset.toFixed(2)}s`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCaptionOffset((v) => Math.max(-2, Number((v - 0.1).toFixed(2))))}
                className="h-8 px-2.5 rounded-xl bg-[#1B1E29] hover:bg-[#242836] text-xs font-mono text-[#F4F5F7]"
              >
                -0.1
              </button>
              <input
                id="settings-caption-offset"
                type="range"
                min={-2}
                max={2}
                step={0.05}
                value={captionOffset}
                onChange={(e) => setCaptionOffset(Number(e.target.value))}
                className="studio-range flex-1"
              />
              <button
                type="button"
                onClick={() => setCaptionOffset((v) => Math.min(2, Number((v + 0.1).toFixed(2))))}
                className="h-8 px-2.5 rounded-xl bg-[#1B1E29] hover:bg-[#242836] text-xs font-mono text-[#F4F5F7]"
              >
                +0.1
              </button>
            </div>
          </div>

          {/* Language Toggle */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/8">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F4F5F7]">
              <Languages className="w-4 h-4 text-[#4FD1C5]" />
              <span>{isAr ? 'لغة الواجهة' : 'Interface Language'}</span>
            </div>
            <button
              type="button"
              onClick={onToggleLocale}
              className="h-9 px-4 rounded-xl bg-[#1B1E29] hover:bg-[#242836] border border-white/10 text-xs font-semibold text-[#F4F5F7]"
            >
              {isAr ? 'English' : 'العربية'}
            </button>
          </div>
        </div>

        <div className="shrink-0 px-5 py-4 bg-[#0F1118] border-t border-white/8 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-2xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-[#98A0B3]"
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="submit"
            className="h-10 px-6 rounded-2xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            {savedFlag && <Check className="w-4 h-4" />}
            <span>{savedFlag ? (isAr ? 'تم الحفظ' : 'Saved') : isAr ? 'حفظ الإعدادات' : 'Save Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
