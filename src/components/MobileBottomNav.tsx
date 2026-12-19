import { Bookmark, Coffee, GitBranch, Newspaper } from 'lucide-react';
import type { MobileTab } from '../types';

interface MobileBottomNavProps {
  activeTab: MobileTab;
  savedCount: number;
  onSelectTab: (tab: MobileTab) => void;
}

export function MobileBottomNav({ activeTab, savedCount, onSelectTab }: MobileBottomNavProps) {
  const tabs: { id: MobileTab; label: string; icon: typeof Coffee }[] = [
    { id: 'brief', label: 'Brief', icon: Coffee },
    { id: 'feed', label: 'Feed', icon: Newspaper },
    { id: 'connections', label: 'Connections', icon: GitBranch },
    { id: 'saved', label: 'Saved', icon: Bookmark },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md dark:border-slate-800 dark:bg-[#0b0f17]/95 md:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-4">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                active
                  ? 'text-sky-600 dark:text-sky-400'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {tab.id === 'saved' && savedCount > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 font-mono text-[10px] font-bold text-white">
                    {savedCount > 99 ? '99' : savedCount}
                  </span>
                )}
              </div>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
