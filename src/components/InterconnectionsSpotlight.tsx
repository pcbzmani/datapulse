import { ArrowDownRight, GitBranch } from 'lucide-react';
import { TOPICS } from '../constants/topics';
import type { Interconnection, Story } from '../types';

interface InterconnectionsSpotlightProps {
  interconnections: Interconnection[];
  storiesById: Map<string, Story>;
  onJumpToStory: (storyId: string) => void;
}

export function InterconnectionsSpotlight({
  interconnections,
  storiesById,
  onJumpToStory,
}: InterconnectionsSpotlightProps) {
  if (interconnections.length === 0) return null;

  return (
    <section
      id="section-connections"
      aria-label="Interconnections Spotlight"
      className="scroll-mt-20 space-y-3"
    >
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Interconnections Spotlight
          </h2>
        </div>
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
          Cross-vendor threads
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {interconnections.map((conn) => {
          const linkedStories = conn.storyIds
            .map((id) => storiesById.get(id))
            .filter((s): s is Story => Boolean(s));

          return (
            <article
              key={conn.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111827] sm:p-5"
            >
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:border-sky-800/70 dark:bg-sky-950/50 dark:text-sky-300">
                    {conn.theme}
                  </span>
                  {conn.topics.map((topicId) => {
                    const cfg = TOPICS[topicId];
                    if (!cfg) return null;
                    return (
                      <span
                        key={topicId}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${cfg.dotClass}`} />
                        {cfg.shortLabel}
                      </span>
                    );
                  })}
                </div>

                <h3 className="mt-2.5 text-base font-bold leading-snug text-slate-900 dark:text-slate-50">
                  {conn.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {conn.explanation}
                </p>
              </div>

              {linkedStories.length > 0 && (
                <div className="mt-3.5 space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {linkedStories.map((st) => {
                    const tCfg = TOPICS[st.topic];
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onJumpToStory(st.id)}
                        className="group flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-left transition-colors hover:border-sky-300 hover:bg-sky-50/60 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-sky-700 dark:hover:bg-sky-950/40"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="mr-1.5 font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            [{tCfg?.shortLabel ?? st.topic}]
                          </span>
                          <span className="line-clamp-1 text-xs font-medium text-slate-800 group-hover:text-sky-800 dark:text-slate-200 dark:group-hover:text-sky-300">
                            {st.title}
                          </span>
                        </div>
                        <ArrowDownRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-400" />
                      </button>
                    );
                  })}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
