import React, { useRef, useState } from 'react';
import {
  FileText,
  Mic,
  Palette,
  Send,
  Share2,
  Subtitles,
  Upload,
  Volume2,
} from 'lucide-react';
import { AI_VOICES } from '../data/presets';
import { CaptionItem, ColorGrade, Locale, ProjectState } from '../types/editor';

type AiSection = 'script' | 'voiceover' | 'color' | 'transcribe' | 'publish';

interface ScriptResult {
  title: string;
  hook: string;
  voiceoverText: string;
  scenes: { start: number; end: number; caption: string; visualNote: string }[];
}

interface ViralPackResult {
  titles: string[];
  description: string;
  hashtags: string[];
  pinnedComment: string;
  editingTips: string[];
}

interface AiStudioViewProps {
  project: ProjectState;
  duration: number;
  locale: Locale;
  onCaptureFrameBase64: () => string | null;
  onApplyCaptions: (items: CaptionItem[]) => void;
  onApplyVoiceover: (audioUrl: string, label: string, durationHint?: number) => Promise<void>;
  onApplyAiGrade: (patch: Partial<ColorGrade>, note: string) => void;
  onUpdateProjectTitle: (title: string) => void;
}

export function AiStudioView({
  project,
  duration,
  locale,
  onCaptureFrameBase64,
  onApplyCaptions,
  onApplyVoiceover,
  onApplyAiGrade,
  onUpdateProjectTitle,
}: AiStudioViewProps) {
  const isAr = locale === 'ar';
  const [section, setSection] = useState<AiSection>('script');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Script state
  const [topic, setTopic] = useState(isAr ? 'رحلة يومية من البحر إلى قهوة الصباح وحِرفة الفخار' : 'A visual day from coastal dawn to morning coffee and pottery craft');
  const [platform, setPlatform] = useState(isAr ? 'ريلز / تيك توك' : 'Reels / TikTok');
  const [tone, setTone] = useState(isAr ? 'سينمائي دافئ' : 'Warm Cinematic');
  const [targetSec, setTargetSec] = useState(Math.round(duration));
  const [scriptResult, setScriptResult] = useState<ScriptResult | null>(null);

  // Voiceover state
  const [voText, setVoText] = useState(
    project.captions.map((c) => c.text).join('. ') ||
      (isAr ? 'كل لحظة تبدأ من زاوية مختلفة، والتفاصيل الصغيرة هي التي تصنع الحكاية.' : 'Every story begins from a quiet frame.')
  );
  const [voiceId, setVoiceId] = useState('Charon');
  const [voiceStyle, setVoiceStyle] = useState(
    isAr ? 'معلّق وثائقي هادئ وواضح بنبرة دافئة' : 'Warm, clear documentary narrator with natural pacing'
  );
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState<string | null>(null);

  // AI Color Director state
  const [colorMood, setColorMood] = useState(isAr ? 'سينمائي دافئ ومتوازن' : 'Warm balanced cinema');
  const [colorNote, setColorNote] = useState<string | null>(null);

  // Transcription state
  const audioUploadRef = useRef<HTMLInputElement>(null);
  const [transcriptText, setTranscriptText] = useState<string>('');

  // Publishing Pack state
  const [viralResult, setViralResult] = useState<ViralPackResult | null>(null);

  const navItems: { id: AiSection; label: string; icon: React.ReactNode }[] = [
    { id: 'script', label: isAr ? 'كاتب السيناريو' : 'Script Writer', icon: <FileText className="w-4 h-4" /> },
    { id: 'voiceover', label: isAr ? 'التعليق الصوتي' : 'Voiceover TTS', icon: <Mic className="w-4 h-4" /> },
    { id: 'color', label: isAr ? 'المُلوِّن الذكي' : 'Smart Color', icon: <Palette className="w-4 h-4" /> },
    { id: 'transcribe', label: isAr ? 'تفريغ الصوت' : 'Transcribe', icon: <Subtitles className="w-4 h-4" /> },
    { id: 'publish', label: isAr ? 'حزمة النشر' : 'Publishing Pack', icon: <Share2 className="w-4 h-4" /> },
  ];

  const readJsonWithTimeout = async (url: string, body: Record<string, unknown>, timeoutMs = 28000) => {
    const controller = new AbortController();
    const tid = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify(body),
      });
      const ct = resp.headers.get('content-type') || '';
      const raw = await resp.text();
      if (!ct.includes('application/json') || raw.trimStart().startsWith('<')) {
        throw new Error(
          isAr ? 'انتهت مهلة الاتصال بخدمة الذكاء الاصطناعي — حاول مرة أخرى.' : 'AI request timed out — please retry.'
        );
      }
      const data = JSON.parse(raw);
      if (!resp.ok) {
        throw new Error(data.error || (isAr ? 'فشل الطلب، حاول مرة أخرى.' : 'AI request failed.'));
      }
      return data;
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        throw new Error(
          isAr ? 'استغرق الطلب وقتاً طويلاً — جرّب مرة أخرى.' : 'Request took too long — please try again.'
        );
      }
      throw err;
    } finally {
      window.clearTimeout(tid);
    }
  };

  const handleGenerateScript = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = await readJsonWithTimeout('/api/ai/script', {
        topic,
        tone,
        platform,
        durationSec: targetSec,
        locale,
      });
      setScriptResult(data);
      if (data.voiceoverText) setVoText(data.voiceoverText);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleApplyScriptToTimeline = () => {
    if (!scriptResult) return;
    if (scriptResult.title) onUpdateProjectTitle(scriptResult.title);
    const items: CaptionItem[] = scriptResult.scenes.map((sc, idx) => ({
      id: `cap-ai-${Date.now()}-${idx}`,
      text: sc.caption,
      start: Math.max(0, Number(sc.start)),
      end: Math.max(Number(sc.start) + 1.0, Number(sc.end)),
      style: idx === 0 ? 'bold-pop' : 'cinema',
      positionY: 84,
      fontScale: 1,
      color: idx === 0 ? '#F5D08A' : '#FFFFFF',
    }));
    onApplyCaptions(items);
  };

  const handleGenerateVoiceover = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = await readJsonWithTimeout(
        '/api/ai/voiceover',
        {
          text: voText,
          voice: voiceId,
          style: voiceStyle,
          locale,
        },
        32000
      );
      if (!data.audioBase64) throw new Error(isAr ? 'لم يتم إرجاع ملف صوتي.' : 'No audio returned.');
      const byteStr = atob(data.audioBase64);
      const bytes = new Uint8Array(byteStr.length);
      for (let i = 0; i < byteStr.length; i++) bytes[i] = byteStr.charCodeAt(i);
      const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      setGeneratedAudioUrl(url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleAddVoiceoverToTimeline = async () => {
    if (!generatedAudioUrl) return;
    const voiceLabel = AI_VOICES.find((v) => v.id === voiceId);
    const label = isAr
      ? `تعليق صوتي (${voiceLabel?.labelAr || voiceId})`
      : `AI Voiceover (${voiceId})`;
    await onApplyVoiceover(generatedAudioUrl, label);
  };

  const handleAiColor = async () => {
    const img = onCaptureFrameBase64();
    if (!img) {
      setError(isAr ? 'افتح تبويب المحرّر أولاً لالتقاط الإطار الحالي.' : 'Open Editor first to capture frame.');
      return;
    }
    setBusy(true);
    setError(null);
    setColorNote(null);
    try {
      const data = await readJsonWithTimeout('/api/ai/auto-color', {
        imageBase64: img,
        mood: colorMood,
        locale,
      });
      const { note, ...gradePatch } = data;
      onApplyAiGrade(gradePatch, note || '');
      setColorNote(note || (isAr ? 'تم تطبيق التدرّج المقترح على اللقطة المختارة.' : 'Applied AI grade.'));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleTranscribeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 55 * 1024 * 1024) {
      setError(isAr ? 'حجم الملف كبير جداً (الحد الأقصى 55 ميجابايت).' : 'File must be under 55 MB.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 55000);
      try {
        const res = await fetch(`/api/ai/extract-and-transcribe?locale=${encodeURIComponent(locale)}`, {
          method: 'POST',
          headers: { 'Content-Type': file.type || 'video/mp4' },
          body: file,
          signal: controller.signal,
        });
        const text = await res.text();
        if (text.trimStart().startsWith('<')) {
          throw new Error(isAr ? 'تعذّر الاتصال بخدمة التفريغ على الخادم.' : 'Server returned invalid response.');
        }
        const data = JSON.parse(text || '{}') as { text?: string; error?: string };
        if (!res.ok) {
          throw new Error(data.error || (isAr ? 'فشل تفريغ الصوت.' : 'Transcription failed.'));
        }
        setTranscriptText((data.text || '').trim());
        if (!data.text?.trim()) {
          setError(isAr ? 'لم يتم رصد كلام واضح في هذا الملف.' : 'No clear speech detected in this file.');
        }
      } finally {
        window.clearTimeout(timer);
      }
    } catch (err) {
      const msg = (err as Error).name === 'AbortError'
        ? isAr ? 'انتهت مهلة تفريغ الصوت. جرّب مقطعاً أقصر.' : 'Transcription timed out.'
        : (err as Error).message;
      setError(msg);
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleConvertTranscriptToCaptions = () => {
    if (!transcriptText.trim()) return;
    const clauses = transcriptText
      .replace(/\s+/g, ' ')
      .trim()
      .split(/(?<=[.!?؟؛،,;:])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const chunks: string[] = [];
    for (const clause of clauses) {
      const words = clause.split(/\s+/).filter(Boolean);
      if (words.length <= 5) {
        chunks.push(words.join(' '));
      } else {
        for (let i = 0; i < words.length; i += 4) {
          const piece = words.slice(i, i + 4).join(' ').trim();
          if (piece) chunks.push(piece);
        }
      }
    }
    if (!chunks.length) return;
    const totalW = chunks.reduce((s, p) => s + Math.max(3, p.length), 0);
    let cursor = 0.08;
    const usable = Math.max(1.2, duration - 0.16);
    const items: CaptionItem[] = chunks.map((text, i) => {
      const span = (Math.max(3, text.length) / totalW) * usable;
      const start = Number(cursor.toFixed(2));
      cursor += span;
      const end = Number(Math.max(start + 0.5, Math.min(duration, cursor - 0.05)).toFixed(2));
      return {
        id: `cap-tr-${Date.now()}-${i}`,
        text,
        start,
        end,
        style: 'bold-pop',
        positionY: 82,
        fontScale: 1,
        color: '#FFFFFF',
      };
    });
    onApplyCaptions(items);
  };

  const handleGenerateViralPack = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = await readJsonWithTimeout('/api/ai/viral-pack', {
        projectTitle: project.title,
        captions: project.captions.map((c) => c.text),
        platform,
        locale,
      });
      setViralResult(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto studio-scroll bg-[#090A0F]">
      <div className="max-w-6xl mx-auto p-6 lg:p-8 flex flex-col lg:flex-row gap-6 items-start">
        {/* Clean Side Menu */}
        <nav className="w-full lg:w-56 shrink-0 flex lg:flex-col gap-1 overflow-x-auto no-scrollbar pb-2 lg:pb-0 border-b lg:border-b-0 lg:border-e border-[rgba(148,163,184,0.14)] lg:pe-4">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setError(null);
                }}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 text-start ${
                  active
                    ? 'bg-[#E2C275]/15 text-[#E2C275]'
                    : 'text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#13151D]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Tool Panel */}
        <div className="flex-1 min-w-0 w-full space-y-5">
          {error && (
            <div className="p-3.5 rounded-md bg-rose-500/10 border border-rose-500/35 text-xs text-rose-300">
              {error}
            </div>
          )}

          {section === 'script' && (
            <div className="space-y-5">
              <div className="space-y-1">
                <h1 className="text-xl font-semibold text-[#E6EDF3]">
                  {isAr ? 'كاتب السيناريو وتخطيط المشاهد' : 'AI Script & Scene Planner'}
                </h1>
                <p className="text-sm text-[#8B949E]">
                  {isAr
                    ? 'اكتب فكرة الفيديو وسيبني لك نصاً متكاملاً مع جُمل الترجمة وتوزيع المشاهد حسب المدة.'
                    : 'Describe your idea to generate a timed narration script and on-screen caption plan.'}
                </p>
              </div>

              <div className="p-5 rounded-md bg-[#13151D] border border-[rgba(148,163,184,0.14)] space-y-4">
                <label className="block space-y-1.5 text-xs">
                  <span className="text-[#8B949E]">{isAr ? 'موضوع أو فكرة الفيديو' : 'Video Topic'}</span>
                  <textarea
                    rows={3}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="w-full bg-[#090A0F] text-sm text-[#E6EDF3] p-3 rounded border border-[rgba(148,163,184,0.18)] resize-none"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <label className="space-y-1.5">
                    <span className="text-[#8B949E]">{isAr ? 'المنصّة المستهدفة' : 'Platform'}</span>
                    <select
                      value={platform}
                      onChange={(e) => setPlatform(e.target.value)}
                      className="w-full bg-[#090A0F] text-[#E6EDF3] px-3 py-2 rounded border border-[rgba(148,163,184,0.18)]"
                    >
                      <option>{isAr ? 'ريلز / تيك توك' : 'Reels / TikTok'}</option>
                      <option>{isAr ? 'يوتيوب قصير (شورتس)' : 'YouTube Shorts'}</option>
                      <option>{isAr ? 'يوتيوب عرض أفقي' : 'YouTube Widescreen'}</option>
                      <option>{isAr ? 'إعلان قصير' : 'Promo Ad'}</option>
                    </select>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-[#8B949E]">{isAr ? 'أسلوب الطرح' : 'Tone'}</span>
                    <select
                      value={tone}
                      onChange={(e) => setTone(e.target.value)}
                      className="w-full bg-[#090A0F] text-[#E6EDF3] px-3 py-2 rounded border border-[rgba(148,163,184,0.18)]"
                    >
                      <option>{isAr ? 'سينمائي دافئ' : 'Warm Cinematic'}</option>
                      <option>{isAr ? 'حماسي وسريع' : 'Energetic Fast'}</option>
                      <option>{isAr ? 'تعليمي مبسّط' : 'Clear Educational'}</option>
                      <option>{isAr ? 'قصصي وثائقي' : 'Documentary Story'}</option>
                    </select>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-[#8B949E]">{isAr ? 'المدة المستهدفة (ثانية)' : 'Duration (sec)'}</span>
                    <input
                      type="number"
                      min={8}
                      max={180}
                      value={targetSec}
                      onChange={(e) => setTargetSec(Number(e.target.value) || 18)}
                      className="w-full bg-[#090A0F] text-[#E6EDF3] font-mono tabular-nums px-3 py-2 rounded border border-[rgba(148,163,184,0.18)]"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGenerateScript}
                  className="px-5 py-2.5 rounded-md text-xs font-semibold bg-[#E2C275] text-[#090A0F] hover:bg-[#ECD08B] disabled:opacity-60 transition-colors"
                >
                  {busy
                    ? isAr
                      ? 'جارٍ كتابة السيناريو...'
                      : 'Writing script...'
                    : isAr
                      ? 'توليد السيناريو والمشاهد'
                      : 'Generate Script & Scenes'}
                </button>
              </div>

              {scriptResult && (
                <div className="p-5 rounded-md bg-[#13151D] border border-[rgba(148,163,184,0.14)] space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[rgba(148,163,184,0.12)]">
                    <div className="space-y-1">
                      <h2 className="text-base font-semibold text-[#E6EDF3]">{scriptResult.title}</h2>
                      <p className="text-xs text-[#E2C275]">{scriptResult.hook}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleApplyScriptToTimeline}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[rgba(148,163,184,0.18)]"
                      >
                        <Subtitles className="w-3.5 h-3.5 text-[#E2C275]" />
                        <span>{isAr ? 'إدراج كترجمات' : 'Apply Captions'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSection('voiceover')}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-[#E2C275] text-[#090A0F] hover:bg-[#ECD08B]"
                      >
                        <Mic className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تحويل إلى تعليق صوتي' : 'Send to Voiceover'}</span>
                      </button>
                    </div>
                  </div>

                  <p className="text-sm text-[#E6EDF3] leading-relaxed bg-[#090A0F] p-3.5 rounded border border-[rgba(148,163,184,0.12)]">
                    {scriptResult.voiceoverText}
                  </p>

                  <div className="divide-y divide-[rgba(148,163,184,0.12)] border-t border-[rgba(148,163,184,0.12)]">
                    {scriptResult.scenes.map((sc, i) => (
                      <div key={i} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono tabular-nums text-[#E2C275] shrink-0" dir="ltr">
                            {sc.start}s – {sc.end}s
                          </span>
                          <span className="font-medium text-[#E6EDF3]">{sc.caption}</span>
                        </div>
                        <span className="text-[#8B949E] text-[11px]">{sc.visualNote}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {section === 'voiceover' && (
            <div className="space-y-5">
              <div className="space-y-1">
                <h1 className="text-xl font-semibold text-[#E6EDF3]">
                  {isAr ? 'التعليق الصوتي بالذكاء الاصطناعي' : 'AI Voiceover Generator'}
                </h1>
                <p className="text-sm text-[#8B949E]">
                  {isAr
                    ? 'حوّل أي سكريبت أو ترجمة إلى صوت استوديو طبيعي وأدرجه مباشرةً في المسار الصوتي على المخطط الزمني.'
                    : 'Turn any script into natural studio narration and drop it straight onto your audio track.'}
                </p>
              </div>

              <div className="p-5 rounded-md bg-[#13151D] border border-[rgba(148,163,184,0.14)] space-y-4">
                <label className="block space-y-1.5 text-xs">
                  <span className="text-[#8B949E]">{isAr ? 'نص التعليق الصوتي' : 'Narration Text'}</span>
                  <textarea
                    rows={4}
                    value={voText}
                    onChange={(e) => setVoText(e.target.value)}
                    className="w-full bg-[#090A0F] text-sm text-[#E6EDF3] p-3 rounded border border-[rgba(148,163,184,0.18)] resize-none leading-relaxed"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {AI_VOICES.map((v) => {
                    const active = voiceId === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setVoiceId(v.id)}
                        className={`p-3 rounded border text-start transition-colors ${
                          active
                            ? 'border-[#E2C275] bg-[#E2C275]/12 text-[#E6EDF3]'
                            : 'border-[rgba(148,163,184,0.14)] bg-[#090A0F] text-[#8B949E] hover:text-[#E6EDF3]'
                        }`}
                      >
                        <div className="text-xs font-semibold">{isAr ? v.labelAr : v.labelEn}</div>
                        <div className="text-[11px] text-[#8B949E] mt-0.5">{isAr ? v.toneAr : v.toneEn}</div>
                      </button>
                    );
                  })}
                </div>

                <label className="block space-y-1.5 text-xs">
                  <span className="text-[#8B949E]">{isAr ? 'توجيه أسلوب الإلقاء' : 'Delivery Style'}</span>
                  <input
                    type="text"
                    value={voiceStyle}
                    onChange={(e) => setVoiceStyle(e.target.value)}
                    className="w-full bg-[#090A0F] text-xs text-[#E6EDF3] px-3 py-2 rounded border border-[rgba(148,163,184,0.18)]"
                  />
                </label>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGenerateVoiceover}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-md text-xs font-semibold bg-[#E2C275] text-[#090A0F] hover:bg-[#ECD08B] disabled:opacity-60 transition-colors"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>
                    {busy
                      ? isAr
                        ? 'جارٍ تسجيل الصوت...'
                        : 'Generating voiceover...'
                      : isAr
                        ? 'توليد التعليق الصوتي'
                        : 'Generate Voiceover'}
                  </span>
                </button>
              </div>

              {generatedAudioUrl && (
                <div className="p-5 rounded-md bg-[#13151D] border border-[#E2C275]/40 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[#E6EDF3]">
                      {isAr ? 'التعليق الصوتي جاهز للمعاينة والإدراج' : 'Voiceover Ready'}
                    </span>
                    <button
                      type="button"
                      onClick={handleAddVoiceoverToTimeline}
                      className="flex items-center gap-1.5 px-4 py-2 rounded text-xs font-semibold bg-[#E2C275] text-[#090A0F] hover:bg-[#ECD08B]"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إدراج في المخطط الزمني' : 'Add to Audio Track'}</span>
                    </button>
                  </div>
                  <audio controls src={generatedAudioUrl} className="w-full" />
                </div>
              )}
            </div>
          )}

          {section === 'color' && (
            <div className="space-y-5">
              <div className="space-y-1">
                <h1 className="text-xl font-semibold text-[#E6EDF3]">
                  {isAr ? 'المُلوِّن السينمائي الذكي' : 'AI Smart Color Director'}
                </h1>
                <p className="text-sm text-[#8B949E]">
                  {isAr
                    ? 'يحلّل الإطار الحالي في شاشة المعاينة ويضبط التعرّض والتباين والحرارة والظلال تلقائياً.'
                    : 'Reads your current frame visually and dials in tailored cinematic color grading values.'}
                </p>
              </div>

              <div className="p-5 rounded-md bg-[#13151D] border border-[rgba(148,163,184,0.14)] space-y-4">
                <label className="block space-y-1.5 text-xs">
                  <span className="text-[#8B949E]">{isAr ? 'الطابع اللوني المطلوب' : 'Target Mood'}</span>
                  <select
                    value={colorMood}
                    onChange={(e) => setColorMood(e.target.value)}
                    className="w-full bg-[#090A0F] text-sm text-[#E6EDF3] px-3 py-2.5 rounded border border-[rgba(148,163,184,0.18)]"
                  >
                    <option>{isAr ? 'سينمائي دافئ ومتوازن' : 'Warm balanced cinema'}</option>
                    <option>{isAr ? 'فيلم بارد بظلال عميقة' : 'Cool slate moody film'}</option>
                    <option>{isAr ? 'إعلان ساطع ونقي' : 'Bright clean commercial'}</option>
                    <option>{isAr ? 'وثائقي طبيعي بألوان الفيلم' : 'Natural documentary film'}</option>
                    <option>{isAr ? 'أبيض وأسود درامي' : 'Dramatic monochrome noir'}</option>
                  </select>
                </label>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleAiColor}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-md text-xs font-semibold bg-[#E2C275] text-[#090A0F] hover:bg-[#ECD08B] disabled:opacity-60"
                >
                  <Palette className="w-4 h-4" />
                  <span>
                    {busy
                      ? isAr
                        ? 'جارٍ تحليل الإطار وتلوينه...'
                        : 'Analyzing frame...'
                      : isAr
                        ? 'تحليل وتطبيق التلوين الذكي'
                        : 'Analyze & Apply Grade'}
                  </span>
                </button>

                {colorNote && (
                  <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 p-3 rounded">
                    {colorNote}
                  </p>
                )}
              </div>
            </div>
          )}

          {section === 'transcribe' && (
            <div className="space-y-5">
              <div className="space-y-1">
                <h1 className="text-xl font-semibold text-[#E6EDF3]">
                  {isAr ? 'تفريغ الصوت إلى ترجمات تلقائية' : 'Audio Transcription to Captions'}
                </h1>
                <p className="text-sm text-[#8B949E]">
                  {isAr
                    ? 'ارفع ملف فيديو أو صوت (حتى 55 ميجابايت) لاستخراج الكلام الحقيقي وتحويله إلى ترجمة متفاعلة فوق الفيديو.'
                    : 'Upload any video or audio file (up to 55 MB) to extract real speech into synced word-by-word captions.'}
                </p>
              </div>

              <div className="p-5 rounded-md bg-[#13151D] border border-[rgba(148,163,184,0.14)] space-y-4">
                <input
                  ref={audioUploadRef}
                  type="file"
                  accept="audio/*,video/*"
                  className="hidden"
                  onChange={handleTranscribeFile}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => audioUploadRef.current?.click()}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-md text-xs font-semibold bg-[#E2C275] text-[#090A0F] hover:bg-[#ECD08B] disabled:opacity-60"
                >
                  <Upload className="w-4 h-4" />
                  <span>
                    {busy
                      ? isAr
                        ? 'جارٍ التفريغ...'
                        : 'Transcribing...'
                      : isAr
                        ? 'اختر ملفاً صوتياً للتفريغ'
                        : 'Upload Audio to Transcribe'}
                  </span>
                </button>

                {transcriptText && (
                  <div className="space-y-3 pt-2">
                    <textarea
                      rows={5}
                      value={transcriptText}
                      onChange={(e) => setTranscriptText(e.target.value)}
                      className="w-full bg-[#090A0F] text-sm text-[#E6EDF3] p-3 rounded border border-[rgba(148,163,184,0.18)] leading-relaxed"
                    />
                    <button
                      type="button"
                      onClick={handleConvertTranscriptToCaptions}
                      className="flex items-center gap-1.5 px-4 py-2 rounded text-xs font-semibold bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[rgba(148,163,184,0.18)]"
                    >
                      <Subtitles className="w-3.5 h-3.5 text-[#E2C275]" />
                      <span>{isAr ? 'تحويل النص إلى ترجمات زمنية' : 'Insert as Timeline Captions'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {section === 'publish' && (
            <div className="space-y-5">
              <div className="space-y-1">
                <h1 className="text-xl font-semibold text-[#E6EDF3]">
                  {isAr ? 'حزمة النشر ومقترحات التحسين' : 'Publishing Pack & Pacing Tips'}
                </h1>
                <p className="text-sm text-[#8B949E]">
                  {isAr
                    ? 'يقترح عناوين جذابة ووصفاً ووسوماً وتعليقاً مثبتاً وملاحظات لتحسين إيقاع الفيديو قبل التصدير.'
                    : 'Generates high-retention titles, description, hashtags, pinned comment, and editing notes.'}
                </p>
              </div>

              <div className="p-5 rounded-md bg-[#13151D] border border-[rgba(148,163,184,0.14)] flex flex-wrap items-center justify-between gap-4">
                <div className="text-xs text-[#8B949E]">
                  {isAr
                    ? `سيتم تحليل المشروع "${project.title}" (${project.captions.length} جملة ترجمة)`
                    : `Analyzes "${project.title}" (${project.captions.length} caption lines)`}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGenerateViralPack}
                  className="px-5 py-2.5 rounded-md text-xs font-semibold bg-[#E2C275] text-[#090A0F] hover:bg-[#ECD08B] disabled:opacity-60"
                >
                  {busy
                    ? isAr
                      ? 'جارٍ إعداد الحزمة...'
                      : 'Preparing pack...'
                    : isAr
                      ? 'توليد حزمة النشر'
                      : 'Generate Publishing Pack'}
                </button>
              </div>

              {viralResult && (
                <div className="p-5 rounded-md bg-[#13151D] border border-[rgba(148,163,184,0.14)] space-y-5 text-sm">
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-[#E2C275]">
                      {isAr ? 'عناوين مقترحة' : 'Suggested Titles'}
                    </h3>
                    <div className="divide-y divide-[rgba(148,163,184,0.12)]">
                      {viralResult.titles.map((t, i) => (
                        <div key={i} className="py-2 flex items-center justify-between gap-3">
                          <span className="text-[#E6EDF3]">{t}</span>
                          <button
                            type="button"
                            onClick={() => onUpdateProjectTitle(t)}
                            className="text-xs text-[#E2C275] hover:underline shrink-0"
                          >
                            {isAr ? 'اعتماد' : 'Use'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-3 border-t border-[rgba(148,163,184,0.12)]">
                    <h3 className="text-xs font-semibold text-[#E2C275]">
                      {isAr ? 'الوصف والوسوم' : 'Description & Tags'}
                    </h3>
                    <p className="text-xs text-[#E6EDF3] leading-relaxed">{viralResult.description}</p>
                    <p className="text-xs text-[#8B949E] pt-1">{viralResult.hashtags.join('  ')}</p>
                  </div>

                  <div className="space-y-1.5 pt-3 border-t border-[rgba(148,163,184,0.12)]">
                    <h3 className="text-xs font-semibold text-[#E2C275]">
                      {isAr ? 'تعليق مثبّت مقترح' : 'Pinned Comment'}
                    </h3>
                    <p className="text-xs text-[#E6EDF3]">{viralResult.pinnedComment}</p>
                  </div>

                  <div className="space-y-1.5 pt-3 border-t border-[rgba(148,163,184,0.12)]">
                    <h3 className="text-xs font-semibold text-[#E2C275]">
                      {isAr ? 'ملاحظات المونتاج والإيقاع' : 'Editing & Pacing Notes'}
                    </h3>
                    <ul className="space-y-1 text-xs text-[#8B949E] list-disc list-inside">
                      {viralResult.editingTips.map((tip, i) => (
                        <li key={i}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
