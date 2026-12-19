export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getSafeHref(url: string | null | undefined): string | undefined {
  return isSafeHttpUrl(url) ? url!.trim() : undefined;
}
