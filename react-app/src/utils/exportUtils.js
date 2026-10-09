import * as XLSX from 'xlsx';
import { formatDateTime, toLocalDateInputValue } from './dateTimeUtils';

const sanitizeFileName = (title) => String(title || 'Report').replace(/[^a-zA-Z0-9-_ ]/g, '').trim().replace(/\s+/g, '_');

const getColumnLabel = (column, index) => {
  const raw = column?.header ?? column?.name ?? column?.label ?? column?.key ?? `Column ${index + 1}`;
  return String(raw);
};

const getByPath = (obj, path) => String(path || '').split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), obj);

const normalizeValue = (value) => {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value;
  if (value instanceof Date) return formatDateTime(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

const getCellValue = (row, column, index) => {
  if (typeof column?.selector === 'function') {
    return normalizeValue(column.selector(row, index));
  }
  if (typeof column?.key === 'string' && column.key.length) {
    return normalizeValue(column.key.includes('.') ? getByPath(row, column.key) : row?.[column.key]);
  }
  if (typeof column?.id === 'string' && column.id.length) {
    return normalizeValue(row?.[column.id]);
  }
  return '';
};

const normalizeRowsForExport = (data, columns) => {
  const safeData = Array.isArray(data) ? data : [];
  const safeColumns = Array.isArray(columns) ? columns : [];

  return safeData.map((row, rowIndex) => {
    const out = {};
    safeColumns.forEach((column, colIndex) => {
      out[getColumnLabel(column, colIndex)] = getCellValue(row, column, rowIndex);
    });
    return out;
  });
};

const getMetaRows = (meta) => {
  if (!meta || typeof meta !== 'object') return [];
  return Object.entries(meta).map(([key, value]) => [String(key), normalizeValue(value)]);
};

export function exportToCSV(data, columns, title = 'Report', meta = {}) {
  const normalized = normalizeRowsForExport(data, columns);
  const ws = XLSX.utils.json_to_sheet(normalized);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const BOM = '\uFEFF';
  const metaRows = getMetaRows(meta);
  const metaText = metaRows.length
    ? `${metaRows.map(([k, v]) => `${k},${v}`).join('\n')}\n\n`
    : '';
  const payload = `${BOM}${title}\nGenerated,${formatDateTime(new Date())}\n${metaText}${csv}`;

  const blob = new Blob([payload], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFileName(title)}_${toLocalDateInputValue()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportToExcel(data, columns, title = 'Report', meta = {}) {
  const normalized = normalizeRowsForExport(data, columns);
  const wb = XLSX.utils.book_new();

  const metaRows = [
    ['Report', title],
    ['Generated', formatDateTime(new Date())],
    ...getMetaRows(meta),
    []
  ];

  // Initialize worksheet with metadata rows first so we don't overwrite data
  const ws = XLSX.utils.aoa_to_sheet(metaRows);

  // Append JSON data starting after the metadata rows
  XLSX.utils.sheet_add_json(ws, normalized, { origin: `A${metaRows.length + 1}` });

  XLSX.utils.book_append_sheet(wb, ws, 'Report');

  XLSX.writeFile(wb, `${sanitizeFileName(title)}_${toLocalDateInputValue()}.xlsx`);
}

export function exportToPDF(data, columns, title = 'Report', meta = {}) {
  const normalized = normalizeRowsForExport(data, columns);
  const labels = (Array.isArray(columns) ? columns : []).map((c, i) => getColumnLabel(c, i));
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  const escapeHtml = (value) => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const tableRows = normalized.map((row) =>
    `<tr>${labels.map((label) => `<td style="padding:6px 10px;border:1px solid #ddd;font-size:12px">${escapeHtml(row[label] ?? '')}</td>`).join('')}</tr>`
  ).join('');

  const metaBlock = getMetaRows(meta).map(([k, v]) => `<div><strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</div>`).join('');

  const html = `<!DOCTYPE html><html><head><title>${escapeHtml(title)}</title>
    <style>body{font-family:system-ui,-apple-system,sans-serif;padding:20px}
    h2{color:#1e3a5f;margin-bottom:6px}table{border-collapse:collapse;width:100%}
    th{background:#1e3a5f;color:#fff;padding:8px 10px;font-size:12px;text-align:left;border:1px solid #1e3a5f}
    td{padding:6px 10px;border:1px solid #ddd;font-size:12px;vertical-align:top}
    tr:nth-child(even){background:#f8f9fa}.meta{color:#666;font-size:13px;margin-bottom:15px}</style></head>
    <body><h2>${escapeHtml(title)}</h2><p class="meta">Generated: ${escapeHtml(formatDateTime(new Date()))}</p>
    ${metaBlock ? `<div class="meta">${metaBlock}</div>` : ''}
    <table><thead><tr>${labels.map((label) => `<th>${escapeHtml(label)}</th>`).join('')}</tr></thead>
    <tbody>${tableRows}</tbody></table></body></html>`;

  printWindow.document.write(html);
  printWindow.document.close();
  setTimeout(() => printWindow.print(), 350);
}
