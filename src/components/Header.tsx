import { Bookmark, Mail, Moon, Search, Sun, X } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface HeaderProps {
  editionLabel: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  searchOpen: boolean;
  onToggleSearch: () => void;
  savedCount: number;
  showingSaved: boolean;
  onToggleSavedView: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function Header({
  editionLabel,
  searchQuery,
  onSearchChange,
  searchOpen,
  onToggleSearch,
  savedCount,
  showingSaved,
  onToggleSavedView,
  isDark,
  onToggleTheme,
}: HeaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (searchOpen) {
      inputRef.current?.focus();
    }
  }, [searchOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#0b0f17]/95">
      <div className="mx-auto max-w-4xl px-4">
        <div className="flex h-16 items-center justify-between gap-2">
          {/* Brand + Edition */}
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 dark:bg-slate-800">
              <svg viewBox="0 0 64 64" className="h-6 w-6" fill="none" aria-hidden="true">
                <path
                  d="M11 36h10l5-15 9 25 6-14h12"
                  stroke="#38bdf8"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="53" cy="32" r="4" fill="#fbbf24" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-lg">
                  DataPulse
                </span>
                <span className="hidden rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-300 sm:inline-block">
                  {editionLabel}
                </span>
              </div>
              <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400 sm:hidden">
                {editionLabel}
              </p>
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={onToggleSearch}
              aria-label={searchOpen ? 'Close search' : 'Search stories'}
              aria-expanded={searchOpen}
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border text-sm font-medium transition-colors ${
                searchOpen || searchQuery
                  ? 'border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                  : 'border-transparent text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onToggleSavedView}
              aria-label="View saved stories"
              className={`hidden min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors sm:inline-flex ${
                showingSaved
                  ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Bookmark className="h-4 w-4" />
              <span>Saved</span>
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {savedCount}
              </span>
            </button>

            <a
              href="./data/newsletter-latest.html"
              target="_blank"
              rel="noopener noreferrer"
              title="Preview Morning Newsletter HTML"
              aria-label="Preview Morning Newsletter"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:px-3"
            >
              <Mail className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <span className="hidden md:inline">Newsletter</span>
            </a>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-600" />}
            </button>
          </div>
        </div>

        {/* Collapsible Search Row */}
        {searchOpen && (
          <div className="pb-3 pt-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={inputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search headlines, vendors, tags (e.g., Iceberg, MCP, GraphRAG)..."
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400 dark:focus:bg-slate-900"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search query"
                  className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
