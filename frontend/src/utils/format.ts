const formatters = new Map<string, Intl.NumberFormat>();

/**
 * Venezuelan number format: "18.786,47".
 */
export function formatNumber(value: number, minDecimals: number = 2, maxDecimals: number = minDecimals): string {
  if (value === undefined || value === null || !Number.isFinite(value)) value = 0;
  const key = `${minDecimals}-${maxDecimals}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat('es-VE', {
      minimumFractionDigits: minDecimals,
      maximumFractionDigits: Math.max(minDecimals, maxDecimals),
    });
    formatters.set(key, formatter);
  }
  return formatter.format(value);
}

/**
 * Parses amounts typed as "1.234,56", "1234,56", "1234.56" or "1.000" (thousands).
 * Returns null when the text is not a valid non-negative number.
 */
export function parseLocaleNumber(raw: string): number | null {
  // Tolerates pasted amounts such as "$ 3.200" or "3.200 COP".
  const text = raw.replace(/\s/g, '').replace(/^[^\d.,-]+|[^\d.,]+$/g, '');
  if (!/^\d[\d.,]*$|^[.,]\d+$/.test(text)) return null;

  let normalized: string;
  if (/^\d{1,3}(,\d{3})+\.\d+$/.test(text)) {
    // "1,234.56": comma thousands with a dot decimal.
    normalized = text.replace(/,/g, '');
  } else if (text.includes(',')) {
    if ((text.match(/,/g) || []).length > 1) return null;
    normalized = text.replace(/\./g, '').replace(',', '.');
  } else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(text)) {
    normalized = text.replace(/\./g, '');
  } else {
    if ((text.match(/\./g) || []).length > 1) return null;
    normalized = text;
  }

  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/**
 * "ahora", "hace 5 min", "hace 3 h", "hace 2 d".
 */
export function timeAgo(isoDate: string, nowMs: number): string {
  const then = new Date(isoDate).getTime();
  if (Number.isNaN(then)) return '';
  const minutes = Math.max(0, Math.floor((nowMs - then) / 60000));
  if (minutes < 1) return 'ahora';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `hace ${Math.floor(hours / 24)} d`;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.style.position = 'fixed';
  textArea.style.opacity = '0';
  document.body.appendChild(textArea);
  textArea.select();
  document.execCommand('copy');
  document.body.removeChild(textArea);
}
