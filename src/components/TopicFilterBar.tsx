import { GitBranch } from 'lucide-react';
import { TOPIC_ORDER, TOPICS } from '../constants/topics';
import type { TopicId } from '../types';

interface TopicFilterBarProps {
  selectedTopic: TopicId | 'all';
  onSelectTopic: (topic: TopicId | 'all') => void;
  topicCounts: Record<TopicId, number>;
  totalVisibleCount: number;
  connectedOnly: boolean;
  onToggleConnectedOnly: () => void;
}

export function TopicFilterBar({
  selectedTopic,
  onSelectTopic,
  topicCounts,
  totalVisibleCount,
  connectedOnly,
  onToggleConnectedOnly,
}: TopicFilterBarProps) {
  return (
    <div
      id="section-feed"
      className="sticky top-16 z-20 -mx-4 scroll-mt-16 border-y border-slate-200/80 bg-[#f8fafc]/95 px-4 py-2.5 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0b0f17]/95"
    >
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => onSelectTopic('all')}
          className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
            selectedTopic === 'all'
              ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <span>All</span>
          <span
            className={`font-mono text-[11px] ${
              selectedTopic === 'all' ? 'opacity-80' : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {totalVisibleCount}
          </span>
        </button>

        {TOPIC_ORDER.map((topicId) => {
          const cfg = TOPICS[topicId];
          const active = selectedTopic === topicId;
          const count = topicCounts[topicId] ?? 0;

          return (
            <button
              key={topicId}
              type="button"
              onClick={() => onSelectTopic(topicId)}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${cfg.dotClass}`} aria-hidden="true" />
              <span>{cfg.shortLabel}</span>
              <span
                className={`font-mono text-[11px] ${
                  active ? 'opacity-80' : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}

        <div className="mx-0.5 h-5 w-px shrink-0 bg-slate-200 dark:bg-slate-800" aria-hidden="true" />

        <button
          type="button"
          onClick={onToggleConnectedOnly}
          aria-pressed={connectedOnly}
          className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
            connectedOnly
              ? 'border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <GitBranch className="h-3.5 w-3.5" />
          <span>Connected Only</span>
        </button>
      </div>
    </div>
  );
}
