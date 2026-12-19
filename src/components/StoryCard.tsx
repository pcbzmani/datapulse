import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  GitBranch,
  Share2,
  Sparkles,
} from 'lucide-react';
import { TOPICS } from '../constants/topics';
import type { Story } from '../types';
import { formatStoryDate } from '../utils/date';
import { getSafeHref } from '../utils/url';

interface StoryCardProps {
  story: Story;
  relatedStories: Story[];
  isSaved: boolean;
  isRead: boolean;
  isHighlighted: boolean;
  onToggleSave: (storyId: string) => void;
  onMarkRead: (storyId: string) => void;
  onAskAi: (story: Story) => void;
  onShare: (story: Story) => void;
  onJumpToStory: (storyId: string) => void;
}

export function StoryCard({
  story,
  relatedStories,
  isSaved,
  isRead,
  isHighlighted,
  onToggleSave,
  onMarkRead,
  onAskAi,
  onShare,
  onJumpToStory,
}: StoryCardProps) {
  const topicCfg = TOPICS[story.topic];
  const safeUrl = getSafeHref(story.url);

  return (
    <article
      id={`story-${story.id}`}
      className={`scroll-mt-36 rounded-2xl border bg-white p-5 transition-colors dark:bg-[#111827] sm:p-6 ${
        isHighlighted
          ? 'border-sky-500 ring-2 ring-sky-500/25 dark:border-sky-400 dark:ring-sky-400/25'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      {/* Top Meta Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${topicCfg.badgeClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${topicCfg.dotClass}`} aria-hidden="true" />
            {topicCfg.label}
          </span>
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {story.source}
          </span>
        </div>

        <div className="flex items-center gap-2.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
          <span>{formatStoryDate(story.publishedAt)}</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {story.readTimeMinutes}m
          </span>
          {isRead ? (
            <span
              title="Read"
              className="inline-flex items-center gap-1 font-sans text-[11px] font-medium text-emerald-600 dark:text-emerald-400"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Read</span>
            </span>
          ) : (
            <span
              title="Unread"
              className="h-2 w-2 rounded-full bg-sky-500"
              aria-label="Unread story"
            />
          )}
        </div>
      </div>

      {/* Headline */}
      <h3 className="mt-3 text-lg font-bold leading-snug tracking-tight text-slate-900 dark:text-slate-50 sm:text-[19px]">
        {safeUrl ? (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onMarkRead(story.id)}
            className="hover:text-sky-700 hover:underline hover:decoration-sky-400/60 hover:underline-offset-4 dark:hover:text-sky-300"
          >
            {story.title}
          </a>
        ) : (
          story.title
        )}
      </h3>

      {/* Editorial Summary */}
      <p className="mt-2.5 text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
        {story.summary}
      </p>

      {/* Why It Matters Callout */}
      <div
        className={`mt-3.5 rounded-r-xl border-l-3 px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200 ${topicCfg.calloutBorderClass} ${topicCfg.calloutBgClass}`}
      >
        <span className="font-semibold text-slate-900 dark:text-slate-100">Why it matters: </span>
        {story.whyItMatters}
      </div>

      {/* Interconnected With Strip */}
      {relatedStories.length > 0 && (
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
          <span className="inline-flex items-center gap-1 px-1 text-[11px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-400">
            <GitBranch className="h-3 w-3" />
            Interconnected with:
          </span>
          {relatedStories.map((rel) => {
            const relCfg = TOPICS[rel.topic];
            return (
              <button
                key={rel.id}
                type="button"
                onClick={() => onJumpToStory(rel.id)}
                className="inline-flex min-h-[34px] max-w-full items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-left text-xs font-medium text-slate-700 transition-colors hover:border-sky-300 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-600 dark:hover:text-sky-300"
              >
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${relCfg.dotClass}`} />
                <span className="truncate max-w-[210px] sm:max-w-[260px]">
                  {relCfg.shortLabel}: {rel.title}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Thumb-Friendly Action Bar */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800/80">
        <button
          type="button"
          onClick={() => onAskAi(story)}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-100 dark:border-sky-800/80 dark:bg-sky-950/60 dark:text-sky-200 dark:hover:bg-sky-900/60 sm:flex-none"
        >
          <Sparkles className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          <span>Ask Google AI</span>
        </button>

        {safeUrl && (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onMarkRead(story.id)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white sm:flex-none"
          >
            <span>Read Original</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleSave(story.id)}
            aria-label={isSaved ? 'Remove from saved' : 'Save story'}
            aria-pressed={isSaved}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
              isSaved
                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {isSaved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
            <span className="hidden sm:inline">{isSaved ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={() => onShare(story)}
            aria-label="Share story"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
