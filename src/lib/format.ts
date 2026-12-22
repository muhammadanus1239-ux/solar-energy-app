export function formatPKR(amount: number): string {
  const safe = Math.round(Number(amount) || 0);
  return `PKR ${safe.toLocaleString('en-PK')}`;
}

export function getReadableErrorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (!raw) return fallback;

  let candidate = raw.trim();
  if (candidate.startsWith('{')) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed?.error) {
        candidate = String(parsed.error);
      } else {
        return fallback;
      }
    } catch {
      return fallback;
    }
  }

  const lower = candidate.toLowerCase();
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return 'Permission denied for this operation.';
  }
  if (lower.includes('resource-exhausted') || lower.includes('quota exceeded')) {
    return 'Service daily limit temporarily reached. Please try again shortly.';
  }
  if (
    lower.includes('client is offline') ||
    lower.includes('network') ||
    lower.includes('failed to fetch') ||
    lower.includes('unavailable')
  ) {
    return 'No internet connection. Please check your Wi-Fi or mobile data and try again.';
  }
  if (lower.includes('deadline-exceeded') || lower.includes('timed out')) {
    return 'Request timed out. Please try again.';
  }
  if (/firebase|firestore|permission-denied|auth\/|code=|\brole\b/i.test(candidate)) {
    return fallback;
  }

  return candidate;
}

export function calculateDiscountPercent(price: number, oldPrice?: number): number {
  if (!oldPrice || oldPrice <= price || oldPrice <= 0) return 0;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}

export function calculateDeliveryFee(_subtotal: number): number {
  return 0;
}

export function isValidPakistaniPhone(phone: string): boolean {
  return /^03\d{9}$/.test(phone.trim());
}

export function buildSearchKeywords(name: string, brand: string, categoryId: string): string[] {
  const raw = `${name} ${brand} ${categoryId}`.toLowerCase();
  const tokens = raw
    .split(/[^a-z0-9]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
  return Array.from(new Set(tokens)).slice(0, 20);
}

export function formatTimestamp(ts: any): string {
  if (!ts) return 'Just now';
  try {
    const date = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    if (isNaN(date.getTime())) return 'Just now';
    return date.toLocaleDateString('en-PK', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Just now';
  }
}

export function formatDateTime(ts: any): string {
  if (!ts) return 'Just now';
  try {
    const date = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    if (isNaN(date.getTime())) return 'Just now';
    return date.toLocaleString('en-PK', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Just now';
  }
}
