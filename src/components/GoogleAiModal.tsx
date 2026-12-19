import { Copy, ExternalLink, Search, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { TOPICS } from '../constants/topics';
import type { Story } from '../types';
import {
  QUICK_FOLLOW_UP_CHIPS,
  buildGoogleAiModeUrl,
  buildRichAiPrompt,
  copyToClipboard,
} from '../utils/aiPrompt';

interface GoogleAiModalProps {
  story: Story | null;
  onClose: () => void;
  onNotify: (message: string) => void;
}

export function GoogleAiModal({ story, onClose, onNotify }: GoogleAiModalProps) {
  const [question, setQuestion] = useState<string>(QUICK_FOLLOW_UP_CHIPS[0]);

  useEffect(() => {
    if (story) {
      setQuestion(QUICK_FOLLOW_UP_CHIPS[0]);
    }
  }, [story]);

  useEffect(() => {
    if (!story) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [story, onClose]);

  if (!story) return null;

  const topicCfg = TOPICS[story.topic];
  const fullPrompt = buildRichAiPrompt(story, question);
  const googleAiUrl = buildGoogleAiModeUrl(story, question);

  const handleOpenGoogleAi = async () => {
    const copied = await copyToClipboard(fullPrompt);
    onNotify(
      copied
        ? 'Full context prompt copied — opening Google AI Mode'
        : 'Opening Google AI Mode',
    );
    window.open(googleAiUrl, '_blank', 'noopener,noreferrer');
  };

  const handleOpenGemini = async () => {
    const copied = await copyToClipboard(fullPrompt);
    onNotify(
      copied
        ? 'Prompt copied — paste directly into Gemini (Ctrl/Cmd+V)'
        : 'Opening Gemini',
    );
    window.open('https://gemini.google.com/app', '_blank', 'noopener,noreferrer');
  };

  const handleCopyPrompt = async () => {
    const copied = await copyToClipboard(fullPrompt);
    onNotify(copied ? 'Rich AI follow-up prompt copied to clipboard' : 'Could not copy prompt');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-[#111827] sm:max-w-xl sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-950/80 dark:text-sky-300">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="ai-modal-title"
                className="text-base font-bold text-slate-900 dark:text-slate-50"
              >
                Ask Google AI Mode
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                1-tap technical follow-up with full article context
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Story Context Card */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${topicCfg.badgeClass}`}
            >
              {topicCfg.label}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">{story.source}</span>
          </div>
          <p className="mt-1.5 text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100">
            {story.title}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {story.summary}
          </p>
        </div>

        {/* 4 Smart 1-Tap Follow-Up Chips */}
        <div className="mt-4">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Quick Follow-Up Prompts
          </label>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {QUICK_FOLLOW_UP_CHIPS.map((chip) => {
              const selected = question === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setQuestion(chip)}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-medium leading-snug transition-colors ${
                    selected
                      ? 'border-sky-500 bg-sky-50 text-sky-900 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-200'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Question Input */}
        <div className="mt-4">
          <label
            htmlFor="custom-ai-question"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
          >
            Your Follow-Up Question
          </label>
          <textarea
            id="custom-ai-question"
            rows={2}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask anything about architecture, migration, cost, or benchmarks..."
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        {/* Action Buttons */}
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleOpenGoogleAi}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-sky-700 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            <Search className="h-4 w-4" />
            <span>Ask in Google AI Mode</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-80" />
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleOpenGemini}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Sparkles className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
              <span>Open in Gemini</span>
            </button>

            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy Prompt</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
