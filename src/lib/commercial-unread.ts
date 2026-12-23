/** Normalize UTC Postgres timestamps without truncating microseconds. */
export function commercialWatermark(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 40) return null;
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?(?:Z|\+00:00)$/.exec(value);
  if (!match) return null;
  const base = match[1];
  if (!Number.isFinite(Date.parse(base + 'Z')) || new Date(base + 'Z').toISOString().slice(0, 19) !== base) return null;
  return base + '.' + (match[2] ?? '').padEnd(6, '0') + 'Z';
}

export function commercialBadge(count: number) {
  return count > 9 ? '9+' : count > 0 ? String(count) : '';
}
