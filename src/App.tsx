import { AlertCircle, Bookmark, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExecutiveBrief } from './components/ExecutiveBrief';
import { GoogleAiModal } from './components/GoogleAiModal';
import { Header } from './components/Header';
import { InterconnectionsSpotlight } from './components/InterconnectionsSpotlight';
import { MobileBottomNav } from './components/MobileBottomNav';
import { StoryCard } from './components/StoryCard';
import { Toast } from './components/Toast';
import { TopicFilterBar } from './components/TopicFilterBar';
import { TOPIC_ORDER } from './constants/topics';
import type { BriefData, DateWindow, MobileTab, Story, TopicId } from './types';
import { copyToClipboard } from './utils/aiPrompt';
import { matchesDateWindow } from './utils/date';

const STORAGE_SAVED_KEY = 'dp_saved_ids';
const STORAGE_READ_KEY = 'dp_read_ids';
const STORAGE_THEME_KEY = 'dp_theme';

function loadStringSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function saveStringSet(key: string, values: Set<string>): void {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(values)));
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const [brief, setBrief] = useState<BriefData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false,
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState<TopicId | 'all'>('all');
  const [dateWindow, setDateWindow] = useState<DateWindow>('all');
  const [connectedOnly, setConnectedOnly] = useState(false);
  const [showingSaved, setShowingSaved] = useState(false);
  const [activeMobileTab, setActiveMobileTab] = useState<MobileTab>('brief');

  const [savedIds, setSavedIds] = useState<Set<string>>(() => loadStringSet(STORAGE_SAVED_KEY));
  const [readIds, setReadIds] = useState<Set<string>>(() => loadStringSet(STORAGE_READ_KEY));
  const [activeAiStory, setActiveAiStory] = useState<Story | null>(null);
  const [highlightedStoryId, setHighlightedStoryId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadBrief() {
      try {
        setLoading(true);
        const res = await fetch('./data/brief.json', { cache: 'no-cache' });
        if (!res.ok) {
          throw new Error(`Failed to load brief (${res.status})`);
        }
        const data = (await res.json()) as BriefData;
        if (!cancelled) {
          setBrief(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load daily brief.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    loadBrief();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try {
        localStorage.setItem(STORAGE_THEME_KEY, next ? 'dark' : 'light');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleToggleSave = useCallback(
    (storyId: string) => {
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (next.has(storyId)) {
          next.delete(storyId);
          showToast('Removed from Saved');
        } else {
          next.add(storyId);
          showToast('Saved for later reading');
        }
        saveStringSet(STORAGE_SAVED_KEY, next);
        return next;
      });
    },
    [showToast],
  );

  const handleMarkRead = useCallback((storyId: string) => {
    setReadIds((prev) => {
      if (prev.has(storyId)) return prev;
      const next = new Set(prev);
      next.add(storyId);
      saveStringSet(STORAGE_READ_KEY, next);
      return next;
    });
  }, []);

  const handleShare = useCallback(
    async (story: Story) => {
      const shareText = `${story.title} — via DataPulse`;
      if (navigator.share) {
        try {
          await navigator.share({
            title: story.title,
            text: story.summary,
            url: story.url,
          });
          return;
        } catch {
          // User cancelled or share unsupported; fall back to clipboard
        }
      }
      const ok = await copyToClipboard(`${shareText}\n${story.url}`);
      showToast(ok ? 'Story link copied to clipboard' : 'Unable to copy link');
    },
    [showToast],
  );

  const storiesById = useMemo(() => {
    const map = new Map<string, Story>();
    for (const st of brief?.stories ?? []) {
      map.set(st.id, st);
    }
    return map;
  }, [brief]);

  const relatedStoriesMap = useMemo(() => {
    const map = new Map<string, Story[]>();
    if (!brief) return map;
    for (const conn of brief.interconnections) {
      for (const sid of conn.storyIds) {
        const existing = map.get(sid) ?? [];
        for (const otherId of conn.storyIds) {
          if (otherId === sid) continue;
          const other = storiesById.get(otherId);
          if (other && !existing.some((x) => x.id === other.id)) {
            existing.push(other);
          }
        }
        map.set(sid, existing);
      }
    }
    return map;
  }, [brief, storiesById]);

  const baseWindowStories = useMemo(() => {
    if (!brief) return [];
    const q = searchQuery.trim().toLowerCase();
    return brief.stories.filter((st) => {
      if (showingSaved && !savedIds.has(st.id)) return false;
      if (!showingSaved && !matchesDateWindow(st.publishedAt, dateWindow, brief.meta.generatedAt)) {
        return false;
      }
      if (connectedOnly && st.interconnectionIds.length === 0) return false;
      if (q) {
        const hay = `${st.title} ${st.summary} ${st.whyItMatters} ${st.source} ${st.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [brief, dateWindow, showingSaved, savedIds, connectedOnly, searchQuery]);

  const filteredTopicCounts = useMemo(() => {
    const counts: Record<TopicId, number> = {
      openai: 0,
      claude: 0,
      gemini: 0,
      databricks: 0,
      snowflake: 0,
      graph: 0,
      'data-eng': 0,
    };
    for (const st of baseWindowStories) {
      counts[st.topic] += 1;
    }
    return counts;
  }, [baseWindowStories]);

  const visibleStories = useMemo(() => {
    if (selectedTopic === 'all') return baseWindowStories;
    return baseWindowStories.filter((st) => st.topic === selectedTopic);
  }, [baseWindowStories, selectedTopic]);

  const activeTopicCount = useMemo(() => {
    if (!brief) return 0;
    return TOPIC_ORDER.filter((t) => (brief.meta.topicCounts[t] ?? 0) > 0).length;
  }, [brief]);

  const handleJumpToStory = useCallback((storyId: string) => {
    setShowingSaved(false);
    setSelectedTopic('all');
    setDateWindow('all');
    setConnectedOnly(false);
    setSearchQuery('');
    setActiveMobileTab('feed');
    setHighlightedStoryId(storyId);

    window.setTimeout(() => {
      const el = document.getElementById(`story-${storyId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 60);

    if (highlightTimerRef.current) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedStoryId(null);
    }, 2600);
  }, []);

  const handleSelectMobileTab = useCallback((tab: MobileTab) => {
    setActiveMobileTab(tab);
    if (tab === 'saved') {
      setShowingSaved(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setShowingSaved(false);
    window.setTimeout(() => {
      const targetId =
        tab === 'brief'
          ? 'section-brief'
          : tab === 'connections'
            ? 'section-connections'
            : 'section-feed';
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  }, []);

  const handleResetFilters = useCallback(() => {
    setSelectedTopic('all');
    setDateWindow('all');
    setConnectedOnly(false);
    setSearchQuery('');
    setShowingSaved(false);
    setActiveMobileTab('feed');
  }, []);

  const editionLabel = brief?.meta.editionLabel ?? 'Loading edition…';

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-24 text-slate-900 dark:bg-[#0b0f17] dark:text-slate-100 md:pb-12">
      <Header
        editionLabel={editionLabel}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((v) => !v)}
        savedCount={savedIds.size}
        showingSaved={showingSaved}
        onToggleSavedView={() => {
          setShowingSaved((prev) => {
            const next = !prev;
            setActiveMobileTab(next ? 'saved' : 'feed');
            return next;
          });
        }}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
      />

      <main className="mx-auto max-w-4xl space-y-6 px-4 pt-5 sm:pt-6">
        {loading && (
          <div className="space-y-4">
            <div className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]" />
            <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]" />
            <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]" />
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center dark:border-rose-900/70 dark:bg-rose-950/40">
            <AlertCircle className="mx-auto h-8 w-8 text-rose-600 dark:text-rose-400" />
            <h2 className="mt-2 text-base font-bold text-rose-900 dark:text-rose-200">
              Could not load today&apos;s brief
            </h2>
            <p className="mt-1 text-sm text-rose-700 dark:text-rose-300">{error}</p>
          </div>
        )}

        {!loading && brief && (
          <>
            {!showingSaved && (
              <>
                <ExecutiveBrief
                  brief={brief}
                  dateWindow={dateWindow}
                  onDateWindowChange={setDateWindow}
                  activeTopicCount={activeTopicCount}
                />

                <InterconnectionsSpotlight
                  interconnections={brief.interconnections}
                  storiesById={storiesById}
                  onJumpToStory={handleJumpToStory}
                />
              </>
            )}

            {showingSaved && (
              <section className="flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50/70 px-5 py-4 dark:border-amber-800/70 dark:bg-amber-950/30">
                <div className="flex items-center gap-2.5">
                  <Bookmark className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                      Saved Stories ({savedIds.size})
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Stored locally on this device for quick offline reference.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowingSaved(false);
                    setActiveMobileTab('feed');
                  }}
                  className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  Back to Brief
                </button>
              </section>
            )}

            <TopicFilterBar
              selectedTopic={selectedTopic}
              onSelectTopic={setSelectedTopic}
              topicCounts={filteredTopicCounts}
              totalVisibleCount={baseWindowStories.length}
              connectedOnly={connectedOnly}
              onToggleConnectedOnly={() => setConnectedOnly((v) => !v)}
            />

            {/* Story Feed */}
            <section aria-label="Story feed" className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  Showing {visibleStories.length}{' '}
                  {visibleStories.length === 1 ? 'story' : 'stories'}
                </span>
                {(selectedTopic !== 'all' ||
                  dateWindow !== 'all' ||
                  connectedOnly ||
                  searchQuery ||
                  showingSaved) && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset filters
                  </button>
                )}
              </div>

              {visibleStories.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#111827]">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {showingSaved
                      ? 'No saved stories yet.'
                      : 'No stories match your current filters.'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {showingSaved
                      ? 'Tap Save on any story card to build your reading list.'
                      : 'Try widening the date range or clearing the topic/search filter.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950"
                  >
                    Show All Stories
                  </button>
                </div>
              ) : (
                visibleStories.map((story) => (
                  <StoryCard
                    key={story.id}
                    story={story}
                    relatedStories={relatedStoriesMap.get(story.id) ?? []}
                    isSaved={savedIds.has(story.id)}
                    isRead={readIds.has(story.id)}
                    isHighlighted={highlightedStoryId === story.id}
                    onToggleSave={handleToggleSave}
                    onMarkRead={handleMarkRead}
                    onAskAi={setActiveAiStory}
                    onShare={handleShare}
                    onJumpToStory={handleJumpToStory}
                  />
                ))
              )}
            </section>
          </>
        )}

        {/* Footer */}
        <footer className="border-t border-slate-200/80 pt-6 pb-4 text-center text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
          <p>
            DataPulse — Daily AI &amp; Data Engineering Brief. Updated every morning at 6:00 AM
            Doha (03:00 UTC).
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
            <a
              href="https://manikandanmuthiah.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-sky-600 dark:text-slate-300 dark:decoration-slate-700 dark:hover:text-sky-400"
            >
              manikandanmuthiah.com
            </a>
            <span aria-hidden="true">&middot;</span>
            <a
              href="https://manikandanmuthiah.netlify.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-sky-600 dark:text-slate-300 dark:decoration-slate-700 dark:hover:text-sky-400"
            >
              Netlify Mirror (Zscaler-safe)
            </a>
            <span aria-hidden="true">&middot;</span>
            <a
              href="./data/newsletter-latest.html"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-sky-600 dark:text-slate-300 dark:decoration-slate-700 dark:hover:text-sky-400"
            >
              Morning Newsletter HTML
            </a>
          </div>
        </footer>
      </main>

      <MobileBottomNav
        activeTab={activeMobileTab}
        savedCount={savedIds.size}
        onSelectTab={handleSelectMobileTab}
      />

      <GoogleAiModal
        story={activeAiStory}
        onClose={() => setActiveAiStory(null)}
        onNotify={showToast}
      />

      <Toast message={toastMessage} />
    </div>
  );
}
