import { UI_COPY } from '../data/presets';
import { Locale, WorkspaceTab } from '../types/editor';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  onExportClick: () => void;
  locale: Locale;
}

export function TopBar({ activeTab, onTabChange, onExportClick, locale }: TopBarProps) {
  const copy = UI_COPY[locale];

  const tabs: { id: WorkspaceTab; label: string }[] = [
    { id: 'editor', label: copy.navEditor },
    { id: 'media', label: copy.navMedia },
    { id: 'captions', label: copy.navCaptions },
    { id: 'export', label: copy.navExport },
  ];

  return (
    <header className="h-14 shrink-0 px-5 lg:px-6 bg-[#141921] border-b border-[rgba(148,163,184,0.14)] flex items-center justify-between gap-8">
      {/* Zone 1: Single-line brand wordmark */}
      <button
        type="button"
        onClick={() => onTabChange('editor')}
        className="text-lg font-bold tracking-tight text-[#E6EDF3] hover:text-[#E59838] transition-colors whitespace-nowrap shrink-0 font-[Manrope,sans-serif]"
      >
        ClearCut
      </button>

      {/* Zone 2: Concise single-line workspace navigation */}
      <nav className="flex items-center gap-5 lg:gap-7 overflow-x-auto no-scrollbar" aria-label="Workspace">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive ? 'text-[#E6EDF3]' : 'text-[#8B949E] hover:text-[#E6EDF3]'
              }`}
            >
              {tab.label}
              {isActive && (
                <span className="absolute inset-x-0 -bottom-[11px] h-[2px] bg-[#E59838]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <button
        type="button"
        onClick={onExportClick}
        className="px-4 py-2 text-xs font-semibold bg-[#E59838] text-[#0D1117] rounded-md hover:bg-[#F0A84D] transition-colors whitespace-nowrap shrink-0"
      >
        {copy.exportBtn}
      </button>
    </header>
  );
}
