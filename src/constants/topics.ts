import type { TopicId } from '../types';

export interface TopicConfig {
  id: TopicId;
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
  calloutBorderClass: string;
  calloutBgClass: string;
}

export const TOPIC_ORDER: TopicId[] = [
  'openai',
  'claude',
  'gemini',
  'databricks',
  'snowflake',
  'graph',
  'data-eng',
];

export const TOPICS: Record<TopicId, TopicConfig> = {
  openai: {
    id: 'openai',
    label: 'OpenAI',
    shortLabel: 'OpenAI',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
    dotClass: 'bg-emerald-500',
    calloutBorderClass: 'border-l-emerald-500',
    calloutBgClass: 'bg-emerald-50/50 dark:bg-emerald-950/25',
  },
  claude: {
    id: 'claude',
    label: 'Anthropic Claude',
    shortLabel: 'Claude',
    badgeClass:
      'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800/60',
    dotClass: 'bg-orange-500',
    calloutBorderClass: 'border-l-orange-500',
    calloutBgClass: 'bg-orange-50/50 dark:bg-orange-950/25',
  },
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    shortLabel: 'Gemini',
    badgeClass:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/60',
    dotClass: 'bg-blue-500',
    calloutBorderClass: 'border-l-blue-500',
    calloutBgClass: 'bg-blue-50/50 dark:bg-blue-950/25',
  },
  databricks: {
    id: 'databricks',
    label: 'Databricks',
    shortLabel: 'Databricks',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
    dotClass: 'bg-rose-500',
    calloutBorderClass: 'border-l-rose-500',
    calloutBgClass: 'bg-rose-50/50 dark:bg-rose-950/25',
  },
  snowflake: {
    id: 'snowflake',
    label: 'Snowflake',
    shortLabel: 'Snowflake',
    badgeClass:
      'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800/60',
    dotClass: 'bg-cyan-500',
    calloutBorderClass: 'border-l-cyan-500',
    calloutBgClass: 'bg-cyan-50/50 dark:bg-cyan-950/25',
  },
  graph: {
    id: 'graph',
    label: 'Neo4j & Graph',
    shortLabel: 'Neo4j & Graph',
    badgeClass:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/60',
    dotClass: 'bg-violet-500',
    calloutBorderClass: 'border-l-violet-500',
    calloutBgClass: 'bg-violet-50/50 dark:bg-violet-950/25',
  },
  'data-eng': {
    id: 'data-eng',
    label: 'Data Eng Blogs',
    shortLabel: 'Data Eng Blogs',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700',
    dotClass: 'bg-slate-500',
    calloutBorderClass: 'border-l-slate-500',
    calloutBgClass: 'bg-slate-100/70 dark:bg-slate-800/40',
  },
};
