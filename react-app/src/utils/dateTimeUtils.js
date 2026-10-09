const asText = (value) => String(value ?? '').trim();

export const parseDateValue = (value) => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const text = asText(value);
  if (!text) return null;

  // Pure digits or non-date slash strings like "2026/01", "F/2026", "12345" are not dates
  if (/^\d+$/.test(text)) return null;
  if (/^[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/.test(text) && !/^\d{4}[-/]\d{2}[-/]\d{2}/.test(text) && !/^\d{2}[-/]\d{2}[-/]\d{4}/.test(text)) {
    return null;
  }

  let dateStr = text;
  // Convert "YYYY-MM-DD HH:mm:ss" to ISO
  if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}/.test(dateStr)) {
    dateStr = dateStr.replace(' ', 'T');
  }

  // Strip trailing 'Z' if present so local IST timestamp saved in DB is not double-shifted by +5:30
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/i.test(dateStr)) {
    dateStr = dateStr.replace(/Z$/i, '');
  }

  const parsed = new Date(dateStr);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const toUpperMeridiem = (value) => value.replace(/\b(am|pm)\b/gi, (match) => match.toUpperCase());

const pad2 = (value) => String(value).padStart(2, '0');

const ensureDate = (value) => parseDateValue(value) ?? new Date();

const DATE_ONLY_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric'
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true
});

export const formatDate = (value, fallback = '-') => {
  const parsed = parseDateValue(value);
  if (!parsed) return fallback;

  return DATE_ONLY_FORMATTER.format(parsed);
};

export const formatDateTime = (value, fallback = '-') => {
  const parsed = parseDateValue(value);
  if (!parsed) return fallback;

  return toUpperMeridiem(DATE_TIME_FORMATTER.format(parsed));
};

export const formatDateTimeMultiline = (value, fallback = '-') => {
  const parsed = parseDateValue(value);
  if (!parsed) return fallback;

  return `${formatDate(parsed, fallback)}\n${formatDateTime(parsed, fallback).split(', ').pop()}`;
};

const NON_DATE_KEY_PATTERN = /(armynumber|filenumber|code|id|number|rank|department|location|compactor|rack|shelf|user|rfid|epc|name|remarks|status|action)/i;
const DATE_KEY_PATTERN = /(date|time|timestamp|_at|_on|created|updated|tagged|renewal|destruction|occurred|detected|firstread|lastread)/i;

export const isDateLikeValue = (value, key = '') => {
  if (value == null || value === '') return false;
  const keyStr = String(key || '').trim();
  if (keyStr) {
    if (NON_DATE_KEY_PATTERN.test(keyStr) && !DATE_KEY_PATTERN.test(keyStr)) {
      return false;
    }
  }
  const text = asText(value);
  if (!/^\d{4}[-/]\d{2}[-/]\d{2}/.test(text) && !/^\d{2}[-/]\d{2}[-/]\d{4}/.test(text) && !text.includes('T')) {
    return false;
  }
  return parseDateValue(text) !== null;
};

export const toLocalDateInputValue = (value = new Date()) => {
  const date = ensureDate(value);
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
};

export const toLocalIsoDateTime = (value = new Date()) => {
  const date = ensureDate(value);
  const datePart = toLocalDateInputValue(date);
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  const seconds = pad2(date.getSeconds());
  return `${datePart}T${hours}:${minutes}:${seconds}`;
};
