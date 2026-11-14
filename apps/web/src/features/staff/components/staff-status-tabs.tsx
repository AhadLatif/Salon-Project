'use client';

interface StaffStatusTabsProps {
  activeTab: 'active' | 'inactive';
  onSelectTab: (tab: 'active' | 'inactive') => void;
  activeCount: number;
  archivedCount: number;
}

export function StaffStatusTabs({
  activeTab,
  onSelectTab,
  activeCount,
  archivedCount,
}: StaffStatusTabsProps) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none select-none">
      <button
        type="button"
        onClick={() => onSelectTab('active')}
        className={`flex items-center gap-2 px-3.5 py-1.5 rounded-pill text-xs font-semibold cursor-pointer select-none transition-colors ${
          activeTab === 'active'
            ? 'bg-primary text-primary-foreground shadow-sm'
            : 'text-muted-foreground hover:text-primary bg-surface-faded/60 border border-border/40 hover:bg-surface-faded'
        }`}
      >
        <span>Active</span>
        <span
          className={`text-2xs px-1.5 py-0.2 rounded-full ${
            activeTab === 'active'
              ? 'bg-primary-foreground/20 text-primary-foreground font-bold'
              : 'bg-surface border border-border text-muted-foreground'
          }`}
        >
          {activeCount}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('inactive')}
        className={`flex items-center gap-2 px-3.5 py-1.5 rounded-pill text-xs font-semibold cursor-pointer select-none transition-colors ${
          activeTab === 'inactive'
            ? 'bg-primary text-primary-foreground shadow-sm'
            : 'text-muted-foreground hover:text-primary bg-surface-faded/60 border border-border/40 hover:bg-surface-faded'
        }`}
      >
        <span>Archived</span>
        {archivedCount > 0 && (
          <span
            className={`text-2xs px-1.5 py-0.2 rounded-full ${
              activeTab === 'inactive'
                ? 'bg-primary-foreground/20 text-primary-foreground font-bold'
                : 'bg-surface border border-border text-muted-foreground'
            }`}
          >
            {archivedCount}
          </span>
        )}
      </button>
    </div>
  );
}
