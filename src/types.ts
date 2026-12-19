export type TopicId =
  | 'openai'
  | 'claude'
  | 'gemini'
  | 'databricks'
  | 'snowflake'
  | 'graph'
  | 'data-eng';

export type DateWindow = 'latest' | '3d' | '7d' | 'all';

export type MobileTab = 'brief' | 'feed' | 'connections' | 'saved';

export interface Story {
  id: string;
  title: string;
  url: string;
  source: string;
  topic: TopicId;
  publishedAt: string;
  readTimeMinutes: number;
  summary: string;
  whyItMatters: string;
  tags: string[];
  interconnectionIds: string[];
  aiEnriched?: boolean;
}

export interface Interconnection {
  id: string;
  title: string;
  theme: string;
  explanation: string;
  storyIds: string[];
  topics: TopicId[];
}

export interface BriefMeta {
  generatedAt: string;
  editionDate: string;
  editionLabel: string;
  aiMode: 'gemini' | 'deterministic';
  aiModel?: string;
  totalStories: number;
  topicCounts: Record<TopicId, number>;
  sourcesSucceeded: number;
  sourcesAttempted: number;
}

export interface BriefData {
  meta: BriefMeta;
  digestTitle: string;
  digestBullets: string[];
  interconnections: Interconnection[];
  stories: Story[];
}
