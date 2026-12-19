import { Coffee, GitBranch, Layers, Newspaper } from 'lucide-react';
import type { BriefData, DateWindow } from '../types';

interface ExecutiveBriefProps {
  brief: BriefData;
  dateWindow: DateWindow;
  onDateWindowChange: (window: DateWindow) => void;
  activeTopicCount: number;
}

const DATE_WINDOWS: { id: DateWindow; label: string }[] = [
  { id: 'latest', label: 'Latest' },
  { id: '3d', label: '3 Days' },
  { id: '7d', label: '7 Days' },
  { id: 'all', label: 'All' },
];

export function ExecutiveBrief({
  brief,
  dateWindow,
  onDateWindowChange,
  activeTopicCount,
}: ExecutiveBriefProps) {
  return (
    <section
      id="section-brief"
      aria-label="Morning Executive Brief"
      className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111827] sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-800 dark:border-sky-800/70 dark:bg-sky-950/50 dark:text-sky-300">
          <Coffee className="h-3.5 w-3.5" />
          <span>Morning Brief</span>
        </div>

        {/* Date Window Selector */}
        <div
          role="group"
          aria-label="Filter by date range"
          className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900"
        >
          {DATE_WINDOWS.map((opt) => {
            const active = dateWindow === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onDateWindowChange(opt.id)}
                className={`min-h-[36px] rounded-lg px-2.5 text-xs font-semibold transition-colors sm:px-3 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <h1 className="mt-4 text-xl font-bold leading-snug tracking-tight text-slate-900 dark:text-slate-50 sm:text-2xl">
        {brief.digestTitle}
      </h1>

      <ul className="mt-4 space-y-2.5">
        {brief.digestBullets.map((bullet, idx) => (
          <li
            key={idx}
            className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300"
          >
            <span
              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500 dark:bg-sky-400"
              aria-hidden="true"
            />
            <span>{bullet}</span>
          </li>
        ))}
      </ul>

      {/* Compact Stats Bar */}
      <div className="mt-5 grid grid-cols-3 gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800/80">
        <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-900/70">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Newspaper className="h-3.5 w-3.5 text-slate-400" />
            <span>Stories</span>
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
            {brief.meta.totalStories}
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-900/70">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <GitBranch className="h-3.5 w-3.5 text-sky-500" />
            <span>Connections</span>
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
            {brief.interconnections.length}
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-900/70">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Layers className="h-3.5 w-3.5 text-indigo-500" />
            <span>Topics</span>
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
            {activeTopicCount}
          </div>
        </div>
      </div>
    </section>
  );
}
