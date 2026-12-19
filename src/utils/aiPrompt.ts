import { TOPICS } from '../constants/topics';
import type { Story } from '../types';

export const QUICK_FOLLOW_UP_CHIPS = [
  'Deep-dive technical architecture',
  'Compare with Databricks / Snowflake / BigQuery',
  'What does this mean for a Senior Data Engineer?',
  'Explain with a real-world use case',
] as const;

export function buildRichAiPrompt(story: Story, question: string): string {
  const topicLabel = TOPICS[story.topic]?.label ?? story.topic;
  const trimmedQ = question.trim() || QUICK_FOLLOW_UP_CHIPS[0];
  return [
    `Context — ${topicLabel} (${story.source}): "${story.title}"`,
    `Summary: ${story.summary}`,
    `Why it matters: ${story.whyItMatters}`,
    `Source URL: ${story.url}`,
    '',
    `Follow-up question: ${trimmedQ}`,
    'Please give a practical, technical answer tailored for a Senior Data & AI Engineer.',
  ].join('\n');
}

export function buildGoogleAiModeUrl(story: Story, question: string): string {
  const topicLabel = TOPICS[story.topic]?.label ?? story.topic;
  const trimmedQ = question.trim() || QUICK_FOLLOW_UP_CHIPS[0];
  const compactQuery = `${trimmedQ} — regarding ${topicLabel}: "${story.title}" (${story.source}). ${story.summary}`.slice(
    0,
    460,
  );
  return `https://www.google.com/search?udm=50&q=${encodeURIComponent(compactQuery)}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
