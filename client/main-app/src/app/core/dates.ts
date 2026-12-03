/**
 * The server serialises `LocalDateTime` either as an ISO string without a zone
 * ("2026-12-01T10:15:30.123456") or, when timestamps are enabled, as an array
 * ([2026, 12, 1, 10, 15, 30, 123456789]). Accept both.
 */
export function parseServerDate(value: unknown): Date | null {
  if (value == null) return null;
  if (Array.isArray(value) && value.length >= 3) {
    const [y, mo, d, h = 0, mi = 0, s = 0, nano = 0] = value as number[];
    return new Date(y, mo - 1, d, h, mi, s, Math.floor(nano / 1_000_000));
  }
  if (typeof value === 'string') {
    // Trim fractional seconds to milliseconds so every browser parses it.
    const normalised = value.replace(/(\.\d{3})\d+/, '$1');
    const date = new Date(normalised);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

export function timeAgo(date: Date | null, now: Date = new Date()): string {
  if (!date) return '';
  const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
