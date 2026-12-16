/**
 * Formatting helpers scoped to the Admin Dashboard.
 * Preserves actual source data and never fabricates missing numeric values.
 */

export function formatINR(value, fallback = 'Not provided') {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatINRPrecise(value, fallback = 'Not provided') {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDate(value, { utc = false, fallback = 'Not provided' } = {}) {
  if (!value) return fallback;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(utc ? { timeZone: 'UTC' } : {}),
  });
}

export function formatDateTime(value, fallback = 'Not provided') {
  if (!value) return fallback;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortId(id) {
  if (!id) return '—';
  const str = String(id).trim();
  if (str.length <= 8) return `#${str.toUpperCase()}`;
  return `#${str.slice(-6).toUpperCase()}`;
}

export function formatText(value, fallback = 'Not provided') {
  if (value === null || value === undefined) return fallback;
  const str = String(value).trim();
  return str || fallback;
}

export function formatList(items, fallback = 'Not specified') {
  if (!Array.isArray(items) || items.length === 0) return fallback;
  const cleaned = items.map((item) => String(item || '').trim()).filter(Boolean);
  return cleaned.length > 0 ? cleaned.join(', ') : fallback;
}

export function resolveMediaUrl(source) {
  const value = typeof source === 'string' ? source.trim() : '';
  if (!value) return '';
  if (/^(https?:|data:|blob:|\/\/)/i.test(value)) {
    return value.startsWith('//') ? `${window.location.protocol}${value}` : value;
  }
  const apiUrl = import.meta.env.VITE_API_URL || '/api';
  const apiOrigin = new URL(apiUrl, window.location.origin).origin;
  return new URL(value.startsWith('/') ? value : `/${value}`, apiOrigin).toString();
}
