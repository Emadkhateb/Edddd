import { FilePlus2, Film, Languages, Maximize2, Minimize2, Redo2, Sparkles, Undo2, Wand2 } from 'lucide-react';
import { UI_COPY, formatTimecode } from '../data/presets';
import { Locale, WorkspaceTab } from '../types/editor';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  onExportClick: () => void;
  locale: Locale;
  canUndo: boolean;
  canRedo: boolean;
  isFullscreen: boolean;
  currentTime: number;
  duration: number;
  fps: number;
  onUndo: () => void;
  onRedo: () => void;
  onNewProject: () => void;
  onAutoEdit: () => void;
  onToggleLocale: () => void;
  onToggleFullscreen: () => void;
}

export function TopBar({
  activeTab,
  onTabChange,
  onExportClick,
  locale,
  canUndo,
  canRedo,
  isFullscreen,
  currentTime,
  duration,
  fps,
  onUndo,
  onRedo,
  onNewProject,
  onAutoEdit,
  onToggleLocale,
  onToggleFullscreen,
}: TopBarProps) {
  const copy = UI_COPY[locale];
  const isAr = locale === 'ar';

  return (
    <header className="h-10 [@media(max-height:520px)]:h-9 lg:h-11 shrink-0 px-2.5 lg:px-3 bg-[#22262E] border-b border-[#111419] flex items-center justify-between gap-2 lg:gap-3 select-none overflow-x-auto no-scrollbar">
      {/* Start Zone: App mark + compact undo/redo + language switch */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onTabChange('editor')}
          className="flex items-center gap-2 text-sm font-bold text-[#E2E8F0] hover:text-[#E88224] transition-colors whitespace-nowrap shrink-0 pe-2 border-e border-[rgba(180,194,214,0.16)]"
        >
          <span className="w-6 h-6 rounded-sm bg-[#E88224] text-[#111419] flex items-center justify-center">
            <Film className="w-3.5 h-3.5" />
          </span>
          <span>{copy.brand}</span>
        </button>

        <button
          type="button"
          onClick={onNewProject}
          title={isAr ? 'بدء مشروع جديد' : 'Start New Project'}
          aria-label={isAr ? 'مشروع جديد' : 'New Project'}
          className="flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-sm bg-[#2D333F] text-[#E2E8F0] hover:bg-[#3A4252] hover:text-[#E88224] border border-[rgba(180,194,214,0.18)] whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-3.5 h-3.5 text-[#E88224]" />
          <span className="hidden sm:inline">{isAr ? 'مشروع جديد' : 'New'}</span>
        </button>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title={`${copy.undo} (Ctrl+Z)`}
            aria-label={copy.undo}
            className="p-1.5 rounded-sm text-[#98A3B3] hover:text-[#E2E8F0] hover:bg-[#323845] disabled:opacity-35 disabled:pointer-events-none"
          >
            {isAr ? <Redo2 className="w-3.5 h-3.5" /> : <Undo2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title={`${copy.redo} (Ctrl+Y)`}
            aria-label={copy.redo}
            className="p-1.5 rounded-sm text-[#98A3B3] hover:text-[#E2E8F0] hover:bg-[#323845] disabled:opacity-35 disabled:pointer-events-none"
          >
            {isAr ? <Undo2 className="w-3.5 h-3.5" /> : <Redo2 className="w-3.5 h-3.5" />}
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleLocale}
          title={isAr ? 'التبديل إلى الإنجليزية' : 'Switch to Arabic'}
          className="flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-sm bg-[#2D333F] text-[#E2E8F0] hover:bg-[#3A4252] border border-[rgba(180,194,214,0.16)] whitespace-nowrap shrink-0"
        >
          <Languages className="w-3 h-3 text-[#E88224]" />
          <span>{copy.langSwitch}</span>
        </button>
      </div>

      {/* Center Zone: Signature 3-Segment Classic Desktop NLE Tabs (Import | Edit | Export) + AI */}
      <nav className="flex items-center gap-1.5" aria-label={copy.navEditor}>
        <button
          type="button"
          onClick={() => onTabChange('media')}
          className={`min-w-[82px] sm:min-w-[104px] h-8 px-4 rounded-sm text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
            activeTab === 'media'
              ? 'bg-[#E88224] text-[#111419] border-[#F29238]'
              : 'bg-[#2F3542] text-[#D8DEE9] hover:bg-[#3A4252] border-[rgba(180,194,214,0.18)]'
          }`}
        >
          {isAr ? 'استيراد' : 'Import'}
        </button>

        <button
          type="button"
          onClick={() => onTabChange('editor')}
          className={`min-w-[92px] sm:min-w-[118px] h-8 px-5 rounded-sm text-xs font-bold transition-colors whitespace-nowrap shrink-0 border ${
            activeTab === 'editor'
              ? 'bg-[#E88224] text-[#111419] border-[#F29238]'
              : 'bg-[#2F3542] text-[#D8DEE9] hover:bg-[#3A4252] border-[rgba(180,194,214,0.18)]'
          }`}
        >
          {isAr ? 'تحرير' : 'Edit'}
        </button>

        <button
          type="button"
          onClick={onExportClick}
          className={`min-w-[82px] sm:min-w-[104px] h-8 px-4 rounded-sm text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
            activeTab === 'export'
              ? 'bg-[#E88224] text-[#111419] border-[#F29238]'
              : 'bg-[#2F3542] text-[#D8DEE9] hover:bg-[#3A4252] border-[rgba(180,194,214,0.18)]'
          }`}
        >
          {isAr ? 'تصدير' : 'Export'}
        </button>

        <button
          type="button"
          onClick={onAutoEdit}
          title={isAr ? 'مونتاج تلقائي بالذكاء الاصطناعي' : 'One-Click AI Auto-Montage'}
          className="h-8 px-3 rounded-sm text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 bg-[#E88224]/20 text-[#F7B270] hover:bg-[#E88224] hover:text-[#111419] border border-[#E88224]"
        >
          <Wand2 className="w-3.5 h-3.5" />
          <span>{isAr ? 'مونتاج ذكي' : 'Auto-Edit'}</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('ai')}
          className={`h-8 px-3 rounded-sm text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
            activeTab === 'ai'
              ? 'bg-[#E88224] text-[#111419] border-[#F29238]'
              : 'bg-[#282E3A] text-[#E2E8F0] hover:bg-[#363D4B] border-[rgba(180,194,214,0.16)]'
          }`}
        >
          <Sparkles className={`w-3.5 h-3.5 ${activeTab === 'ai' ? 'text-[#111419]' : 'text-[#E88224]'}`} />
          <span className="hidden md:inline">{isAr ? 'الذكاء' : 'AI'}</span>
        </button>
      </nav>

      {/* End Zone: Live Timecode + Fullscreen Landscape Lock */}
      <div className="flex items-center gap-2 shrink-0">
        <div
          dir="ltr"
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-[#191C22] border border-[rgba(180,194,214,0.14)] font-mono tabular-nums text-[11px]"
        >
          <span className="text-[#98A3B3]">TC</span>
          <span className="text-[#E2E8F0] font-semibold">{formatTimecode(currentTime, fps)}</span>
          <span className="text-[#5C6676]">/</span>
          <span className="text-[#98A3B3]">{formatTimecode(duration, fps)}</span>
        </div>

        <button
          type="button"
          onClick={onToggleFullscreen}
          title={isFullscreen ? copy.exitFullscreen : copy.landscapeLock}
          aria-label={isFullscreen ? copy.exitFullscreen : copy.landscapeLock}
          className="p-1.5 rounded-sm bg-[#2D333F] text-[#E2E8F0] hover:text-[#E88224] hover:bg-[#3A4252] border border-[rgba(180,194,214,0.16)]"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    </header>
  );
}
