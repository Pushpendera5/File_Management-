import React, { useMemo, useState } from 'react';
import { api } from '../../services/api';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';
import { formatDateTime, isDateLikeValue as checkIsDateLike } from '../../utils/dateTimeUtils';
import KpiCard from '../../components/KpiCard';
import { canExport } from '../../utils/permissions';

const toReadable = (key) =>
  key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

const HIDDEN_COLUMN_KEYS = new Set([
  'id',
  'createdat',
  'updatedat',
  'deletedat',
  'payloadjson',
  'locationcode',
  'compactorcode',
  'rackcode',
  'shelfcode',
  'password',
  'passwordhash',
  'filenumber',
  'epc',
  'epcnumber',
  'epcno',
  'epctagid',
  'taggedby',
  'taggedon',
  'taggedat',
  'taggeddate'
]);

const HEADER_LABEL_OVERRIDES = {
  armynumber: 'Army Number',
  personarmynumber: 'Employee Number',
  employeenumber: 'Employee Number',
  srname: 'SR Name',
  rfidtagid: 'RFID Tag ID',
  epcnumber: 'EPC Number',
  tagid: 'Tag ID',
  taggingstatus: 'Tagging Status'
};

const normalizeKey = (key) => String(key || '').replace(/[_\s-]+/g, '').toLowerCase();

const shouldHideColumn = (key) => HIDDEN_COLUMN_KEYS.has(normalizeKey(key));

const getHeaderLabel = (key) => {
  const normalized = normalizeKey(key);
  if (HEADER_LABEL_OVERRIDES[normalized]) return HEADER_LABEL_OVERRIDES[normalized];
  return toReadable(key);
};

const normalizeRows = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.rows)) return payload.rows;
  return [];
};

const formatCellValue = (value, key = '') => {
  if (value == null) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (checkIsDateLike(value, key)) {
    return formatDateTime(value);
  }
  return String(value);
};

const PAGE_SIZE = 10;

export default function ApiReportPage({
  reportName,
  title,
  icon,
  hiddenColumnKeys = [],
  resolveLocationCodeFields = [],
  includeFileName = true,
  searchPlaceholder = 'Search file no., name, action…',
  searchHint = ''
}) {
  const reportHiddenKeys = useMemo(
    () => new Set(hiddenColumnKeys.map(normalizeKey)),
    [hiddenColumnKeys]
  );

  const isHiddenColumn = (key) => shouldHideColumn(key) || reportHiddenKeys.has(normalizeKey(key));
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [rows, setRows] = useState([]);
  const [locationMap, setLocationMap] = useState(new Map());
  const [compactorMap, setCompactorMap] = useState(new Map());
  const [rackMap, setRackMap] = useState(new Map());
  const [shelfMap, setShelfMap] = useState(new Map());
  const [fileNameByArmyNumber, setFileNameByArmyNumber] = useState(new Map());
  const [fileNameByFileNumber, setFileNameByFileNumber] = useState(new Map());
  const [taggingStatus, setTaggingStatus] = useState('Tagged');
  const [summary, setSummary] = useState(null);
  const [page, setPage] = useState(1);
  const [errorMsg, setErrorMsg] = useState('');

  const loadRows = async () => {
    try {
      setErrorMsg('');
      const params = { fromDate, toDate, search, take: 500000 };
      if (reportName === 'tagging-report') {
        params.taggingStatus = taggingStatus;
      }
      const payload = await api.reports.get(reportName, params);
      const data = normalizeRows(payload);
      setRows(data);
      if (payload?.summary) {
        setSummary(payload.summary);
      } else {
        setSummary(null);
      }
      setPage(1);
    } catch (error) {
      setRows([]);
      setSummary(null);
      setPage(1);
      setErrorMsg(error?.response?.data?.message || 'Unable to load report data.');
    }
  };

  React.useEffect(() => {
    loadRows();
  }, [reportName, taggingStatus]);

  React.useEffect(() => {
    const loadMasterLookups = async () => {
      const [locationsRes, compactorsRes, racksRes, shelvesRes] = await Promise.allSettled([
        api.masters.locations.list({ take: 500000 }),
        api.masters.compactors.list({ take: 500000 }),
        api.masters.racks.list({ take: 500000 }),
        api.masters.shelves.list({ take: 500000 })
      ]);

      const toMap = (res, codeKeys, nameKeys) => {
        const items = res.status === 'fulfilled' ? res.value : [];
        const map = new Map();
        (Array.isArray(items) ? items : []).forEach((item) => {
            const code = codeKeys.map((k) => item?.[k]).find((v) => v != null && String(v).trim() !== '');
            const name = nameKeys.map((k) => item?.[k]).find((v) => v != null && String(v).trim() !== '');
            if (!code) return;
            map.set(String(code).trim().toLowerCase(), String(name ?? code).trim());
          });
          return map;
        };

        setLocationMap(toMap(locationsRes, ['locationCode', 'LocationCode'], ['locationName', 'LocationName']));
        setCompactorMap(toMap(compactorsRes, ['compactorCode', 'CompactorCode'], ['compactorName', 'CompactorName']));
        setRackMap(toMap(racksRes, ['rackCode', 'RackCode'], ['rackName', 'RackName']));
        setShelfMap(toMap(shelvesRes, ['shelfCode', 'ShelfCode'], ['shelfName', 'ShelfName']));
    };

    loadMasterLookups();
  }, []);

  React.useEffect(() => {
    const loadFileNames = async () => {
      try {
        const files = await api.files.list({ take: 500000 });
        const byArmy = new Map();
        const byFile = new Map();

        (Array.isArray(files) ? files : (files?.rows || [])).forEach((file) => {
          const srName = String(file?.srName ?? file?.SrName ?? file?.fileName ?? file?.FileName ?? file?.subject ?? file?.Subject ?? '').trim();
          if (!srName) return;

          const armyNumber = String(file?.armyNumber ?? file?.ArmyNumber ?? '').trim().toLowerCase();
          const fileNumber = String(file?.fileNumber ?? file?.FileNumber ?? '').trim().toLowerCase();
          if (armyNumber) byArmy.set(armyNumber, srName);
          if (fileNumber) byFile.set(fileNumber, srName);
        });

        setFileNameByArmyNumber(byArmy);
        setFileNameByFileNumber(byFile);
      } catch {
        setFileNameByArmyNumber(new Map());
        setFileNameByFileNumber(new Map());
      }
    };

    loadFileNames();
  }, []);

  const displayRows = useMemo(() => {
    const resolve = (map, value) => {
      const key = String(value ?? '').trim().toLowerCase();
      if (!key) return '';
      return map.get(key) ?? String(value);
    };

    return rows.map((row) => {
      const next = { ...(row || {}) };

      const armyVal = row?.armyNumber ?? row?.ArmyNumber ?? row?.fileNumber ?? row?.FileNumber ?? row?.armynumber ?? row?.filenumber;
      
      delete next.fileNumber;
      delete next.FileNumber;
      delete next.filenumber;
      delete next.ArmyNumber;
      delete next.armynumber;

      next.armyNumber = armyVal ?? '-';

      const armyKey = String(armyVal ?? '').trim().toLowerCase();
      const fileKey = String(row?.fileNumber ?? row?.FileNumber ?? '').trim().toLowerCase();
      const existingSrName = row?.srName ?? row?.SrName ?? row?.srname ?? row?.fileName ?? row?.FileName ?? row?.filename ?? row?.fileSrName ?? row?.FileSrName ?? row?.subject ?? row?.Subject ?? row?.fileSubject ?? row?.FileSubject ?? row?.name ?? row?.Name;
      
      delete next.srName;
      delete next.srname;
      delete next.fileName;
      delete next.FileName;
      delete next.filename;
      delete next.fileSrName;
      delete next.FileSrName;
      delete next.fileSubject;
      delete next.FileSubject;
      delete next.subject;

      next.SrName =
        existingSrName ??
        fileNameByArmyNumber.get(armyKey) ??
        fileNameByFileNumber.get(fileKey) ??
        '-';

      const locationCode = row?.locationCode ?? row?.LocationCode;
      const locationName = row?.locationName ?? row?.LocationName;
      next.LocationName = locationName ?? resolve(locationMap, locationCode);

      const compactorCode = row?.compactorCode ?? row?.CompactorCode;
      const compactorName = row?.compactorName ?? row?.CompactorName;
      next.CompactorName = compactorName ?? resolve(compactorMap, compactorCode);

      const rackCode = row?.rackCode ?? row?.RackCode;
      const rackName = row?.rackName ?? row?.RackName;
      next.RackName = rackName ?? resolve(rackMap, rackCode);

      const shelfCode = row?.shelfCode ?? row?.ShelfCode;
      const shelfName = row?.shelfName ?? row?.ShelfName;
      next.ShelfName = shelfName ?? resolve(shelfMap, shelfCode);

      resolveLocationCodeFields.forEach((fieldKey) => {
        const camelKey = fieldKey.charAt(0).toLowerCase() + fieldKey.slice(1);
        const value = row?.[fieldKey] ?? row?.[camelKey];
        const resolved = resolve(locationMap, value);
        if (fieldKey in (row || {})) next[fieldKey] = resolved;
        else if (camelKey in (row || {})) next[camelKey] = resolved;
      });

      const rawTag = String(row?.rfidTagId ?? row?.RfidTagId ?? row?.epcNumber ?? row?.EpcNumber ?? '').trim();
      const isTagged = rawTag && rawTag !== '-' && rawTag.toLowerCase() !== 'not tagged';

      if (reportName === 'tagging-report' || rawTag) {
        delete next.epcNumber;
        delete next.EpcNumber;
        delete next.epc;
        delete next.rfidTagId;

        next.RfidTagId = isTagged ? rawTag : 'Not Tagged';
        next.TaggingStatus = isTagged ? 'Tagged' : 'Not Tagged';
      }

      return next;
    });
  }, [rows, locationMap, compactorMap, rackMap, shelfMap, resolveLocationCodeFields, includeFileName, fileNameByArmyNumber, fileNameByFileNumber, reportName]);

  const filtered = useMemo(() => {
    if (!search) return displayRows;
    const q = search.toLowerCase();
    return displayRows.filter((row) => Object.values(row || {}).some((value) => String(value ?? '').toLowerCase().includes(q)));
  }, [displayRows, search]);

  const columns = useMemo(() => {
    const keySet = new Set();
    displayRows.forEach((row) => {
      Object.keys(row || {}).forEach((key) => keySet.add(key));
    });

    const list = Array.from(keySet).filter((key) => !isHiddenColumn(key));

    list.sort((a, b) => {
      const normA = normalizeKey(a);
      const normB = normalizeKey(b);
      if (normA === 'armynumber') return -4;
      if (normB === 'armynumber') return 4;
      if (normA === 'srname') return -3;
      if (normB === 'srname') return 3;
      if (normA === 'rfidtagid') return -2;
      if (normB === 'rfidtagid') return 2;
      if (normA === 'taggingstatus') return -1;
      if (normB === 'taggingstatus') return 1;
      return 0;
    });

    return list.map((key) => ({ key, header: getHeaderLabel(key) }));
  }, [displayRows, reportHiddenKeys]);

  const taggingMetrics = useMemo(() => {
    const totalFiles = summary?.totalFiles ?? rows.length;

    let taggedCount = summary?.taggedCount;
    let untaggedCount = summary?.untaggedCount;

    if (taggedCount == null) {
      taggedCount = rows.filter((r) => {
        const tag = String(r?.rfidTagId ?? r?.RfidTagId ?? r?.epcNumber ?? r?.EpcNumber ?? '').trim();
        return tag && tag !== '-' && tag.toLowerCase() !== 'not tagged';
      }).length;
    }

    if (untaggedCount == null) {
      untaggedCount = Math.max(0, totalFiles - taggedCount);
    }

    return {
      totalFiles,
      taggedCount,
      untaggedCount,
      filteredCount: filtered.length
    };
  }, [summary, rows, filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  const canPrev = currentPage > 1;
  const canNext = currentPage < totalPages;

  const resetFilters = () => {
    setSearch('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const showingStart = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const showingEnd = Math.min(currentPage * PAGE_SIZE, filtered.length);

  const exportMeta = {
    'From Date': fromDate || 'All',
    'To Date': toDate || 'All',
    Search: search || 'All'
  };

  return (
    <div className="container-fluid py-3">
      <h4 className="fw-bold mb-3" style={{ color: 'var(--text-main)' }}><i className={`bi ${icon} me-2`}></i>{title}</h4>

      {errorMsg && <div className="alert alert-danger rounded-0 border-0 border-start border-4 border-danger">{errorMsg}</div>}

      {/* Summary KPI Bar for Tagging Report or Reports with Summary Data */}
      {(reportName === 'tagging-report' || summary) && (
        <div className="row g-3 mb-3">
          <div className="col-md-3">
            <KpiCard
              title="Total System Files"
              value={taggingMetrics.totalFiles.toLocaleString()}
              iconClass="bi bi-folder2-open"
              colorClass="primary"
            />
          </div>
          <div className="col-md-3">
            <KpiCard
              title="Total Tagged Files"
              value={taggingMetrics.taggedCount.toLocaleString()}
              iconClass="bi bi-upc-scan"
              colorClass="success"
            />
          </div>
          <div className="col-md-3">
            <KpiCard
              title="Untagged Files"
              value={taggingMetrics.untaggedCount.toLocaleString()}
              iconClass="bi bi-dash-circle"
              colorClass="warning"
            />
          </div>
          <div className="col-md-3">
            <KpiCard
              title="Filtered Result Count"
              value={taggingMetrics.filteredCount.toLocaleString()}
              iconClass="bi bi-funnel"
              colorClass="info"
            />
          </div>
        </div>
      )}

      <div className="card border-0 shadow-sm mb-3" style={{ borderRadius: '12px', background: 'var(--card-bg)' }}>
        <div className="card-body">
          <div className="row g-3 align-items-end">
            {reportName === 'tagging-report' && (
              <div className="col-md-2">
                <label className="form-label small fw-bold">Tagging Filter</label>
                <select className="form-select form-select-sm" value={taggingStatus} onChange={(e) => setTaggingStatus(e.target.value)}>
                  <option value="Tagged">Tagged Files Only</option>
                  <option value="Untagged">Untagged Files Only</option>
                  <option value="All">All Files</option>
                </select>
              </div>
            )}
            <div className={reportName === 'tagging-report' ? 'col-md-2' : 'col-md-3'}>
              <label className="form-label small fw-bold">From Date</label>
              <input type="date" className="form-control form-control-sm" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            </div>
            <div className={reportName === 'tagging-report' ? 'col-md-2' : 'col-md-3'}>
              <label className="form-label small fw-bold">To Date</label>
              <input type="date" className="form-control form-control-sm" value={toDate} onChange={(e) => setToDate(e.target.value)} />
            </div>
            <div className={reportName === 'tagging-report' ? 'col-md-3' : 'col-md-3'}>
              <label className="form-label small fw-bold">Search</label>
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder={searchPlaceholder}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {searchHint ? (
                <div className="form-text text-muted" style={{ fontSize: '0.72rem' }}>
                  {searchHint}
                </div>
              ) : null}
            </div>
            <div className={reportName === 'tagging-report' ? 'col-md-3 d-flex gap-2' : 'col-md-3 d-flex gap-2'}>
              <button className="btn btn-primary btn-sm px-3" onClick={loadRows}><i className="bi bi-search me-1"></i>Search</button>
              <button className="btn btn-outline-secondary btn-sm px-3" onClick={resetFilters}><i className="bi bi-arrow-counterclockwise me-1"></i>Reset</button>
              {canExport('reports') && <button className="btn btn-outline-success btn-sm px-3 rounded-0" onClick={() => exportToCSV(filtered, columns, title.replace(/\s+/g, '_'), exportMeta)}><i className="bi bi-file-earmark-excel me-1"></i>Excel</button>}
              {canExport('reports') && <button className="btn btn-outline-danger btn-sm px-3 rounded-0" onClick={() => exportToPDF(filtered, columns, title, exportMeta)}><i className="bi bi-file-earmark-pdf me-1"></i>PDF</button>}
            </div>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm" style={{ borderRadius: '12px', background: 'var(--card-bg)' }}>
        <div className="card-header bg-transparent d-flex flex-wrap justify-content-between align-items-center px-3 py-2 border-0">
          <div className="small text-muted fw-semibold">
            Showing {showingStart} to {showingEnd} of {filtered.length} records
          </div>
          <div className="small text-muted">
            Page {currentPage} of {totalPages} | 10 rows per page
          </div>
        </div>
        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead>
                <tr>
                  {columns.map((column) => (
                    <th key={column.key} className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>
                      {column.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pagedRows.length === 0 && (
                  <tr>
                    <td colSpan={Math.max(columns.length, 1)} className="px-3 py-4 text-center text-muted small">
                      No records found for selected filters.
                    </td>
                  </tr>
                )}
                {pagedRows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {columns.map((column) => (
                      <td key={`${rowIndex}-${column.key}`} className="px-3 py-2 small">{formatCellValue(row?.[column.key], column.key)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card-footer bg-transparent d-flex justify-content-end gap-2 py-2">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => canPrev && setPage((p) => Math.max(1, p - 1))}
            disabled={!canPrev}
          >
            <i className="bi bi-chevron-left me-1"></i>Previous
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => canNext && setPage((p) => Math.min(totalPages, p + 1))}
            disabled={!canNext}
          >
            Next<i className="bi bi-chevron-right ms-1"></i>
          </button>
        </div>
      </div>
    </div>
  );
}
