import type { DateWindow } from '../types';

export function formatStoryDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = Date.now();
  const diffMs = now - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

  if (diffHours >= 0 && diffHours < 1) {
    const mins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
    return `${mins}m ago`;
  }
  if (diffHours >= 1 && diffHours < 24) {
    return `${diffHours}h ago`;
  }
  if (diffHours >= 24 && diffHours < 48) {
    return 'Yesterday';
  }

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function matchesDateWindow(iso: string, window: DateWindow, referenceIso?: string): boolean {
  if (window === 'all') return true;
  const date = new Date(iso).getTime();
  if (Number.isNaN(date)) return true;

  const refTime = referenceIso ? new Date(referenceIso).getTime() : Date.now();
  const baseTime = Number.isNaN(refTime) ? Date.now() : Math.max(refTime, Date.now());
  const ageHours = (baseTime - date) / (1000 * 60 * 60);

  if (window === 'latest') return ageHours <= 48;
  if (window === '3d') return ageHours <= 72;
  if (window === '7d') return ageHours <= 168;
  return true;
}
