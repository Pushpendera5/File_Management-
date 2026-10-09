const decodeHtmlEntities = (value) => {
  const text = String(value ?? '');
  if (!text.includes('&')) return text;

  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.innerHTML = text;
    return textarea.value;
  }

  return text
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
};

export const parseApprovalPayload = (raw) => {
  if (raw === undefined || raw === null || raw === '') return {};
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw;

  const candidates = [String(raw).trim(), decodeHtmlEntities(raw).trim()]
    .filter((value, index, list) => value && list.indexOf(value) === index);

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      // Try decoded / alternate form next.
    }
  }

  return {};
};
