import React, { useMemo, useState } from 'react';
import { api } from '../../services/api';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';
import { formatDateTime } from '../../utils/dateTimeUtils';

const PAGE_SIZE = 10;

const normalizeRows = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.rows)) return payload.rows;
  return [];
};

const toDisplayDate = (value) => {
  return formatDateTime(value);
};

export default function UnauthorizedMovementReport() {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadReport = async () => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const payload = await api.reports.get('unauthorized-movement-report', {
        fromDate,
        toDate,
        search,
        take: 500000
      });
      setRows(normalizeRows(payload));
      setPage(1);
    } catch (error) {
      setRows([]);
      setPage(1);
      setErrorMsg(error?.response?.data?.message || 'Unable to load unauthorized movement report.');
    } finally {
      setIsLoading(false);
    }
  };

  React.useEffect(() => {
    loadReport();
  }, []);

  const tableRows = useMemo(() =>
    (rows || []).map((row) => ({
      fileNumber: row.armyNumber ?? row.ArmyNumber ?? row.fileNumber ?? row.FileNumber ?? '-',
      fileName: row.srName ?? row.SrName ?? row.fileName ?? row.FileName ?? row.subject ?? row.Subject ?? '-',
      assignedLocation: row.assignedLocation ?? row.AssignedLocation,
      detectedLocations: row.detectedLocations ?? row.DetectedLocations,
      readersDetected: row.readersDetected ?? row.ReadersDetected,
      detectionCount: row.detectionCount ?? row.DetectionCount,
      firstDetected: row.firstDetected ?? row.FirstDetected,
      lastDetected: row.lastDetected ?? row.LastDetected,
      status: row.status ?? row.Status
    })), [rows]);

  const filteredRows = useMemo(() => {
    if (!search) return tableRows;
    const q = search.toLowerCase();
    return tableRows.filter((row) =>
      Object.values(row).some((value) => String(value ?? '').toLowerCase().includes(q))
    );
  }, [tableRows, search]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, currentPage]);

  const showingStart = filteredRows.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const showingEnd = Math.min(currentPage * PAGE_SIZE, filteredRows.length);

  const exportColumns = [
    { key: 'fileNumber', header: 'Army Number' },
    { key: 'fileName', header: 'SR Name' },
    { key: 'assignedLocation', header: 'Assigned Location' },
    { key: 'detectedLocations', header: 'Detected Locations' },
    { key: 'readersDetected', header: 'Readers Detected' },
    { key: 'detectionCount', header: 'Detection Count' },
    { key: 'firstDetected', header: 'First Detected' },
    { key: 'lastDetected', header: 'Last Detected' },
    { key: 'status', header: 'Status' }
  ];

  const exportMeta = {
    'From Date': fromDate || 'All',
    'To Date': toDate || 'All',
    Search: search || 'All'
  };

  const resetFilters = () => {
    setSearch('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  return (
    <div className="container-fluid py-3">
      <h4 className="fw-bold mb-1" style={{ color: 'var(--text-main)' }}>
        <i className="bi bi-shield-x me-2"></i>Unauthorized Movement Report
      </h4>
      <p className="text-muted small mb-3">
        File-wise merged view of all RFID reader detections where the file moved without issue approval.
      </p>

      {errorMsg && (
        <div className="alert alert-danger rounded-0 border-0 border-start border-4 border-danger">{errorMsg}</div>
      )}

      <div className="card border-0 shadow-sm mb-3" style={{ borderRadius: '12px', background: 'var(--card-bg)' }}>
        <div className="card-body">
          <div className="row g-3 align-items-end">
            <div className="col-md-3">
              <label className="form-label small fw-bold">From Date</label>
              <input type="date" className="form-control" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-bold">To Date</label>
              <input type="date" className="form-control" value={toDate} onChange={(e) => setToDate(e.target.value)} />
            </div>
            <div className="col-md-3">
              <label className="form-label small fw-bold">Search</label>
              <input
                type="text"
                className="form-control"
                placeholder="File no., name, location, reader…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div className="col-md-3 d-flex gap-2">
              <button className="btn btn-primary btn-sm px-3" onClick={loadReport} disabled={isLoading}>
                <i className="bi bi-search me-1"></i>{isLoading ? 'Loading...' : 'Search'}
              </button>
              <button className="btn btn-outline-secondary btn-sm px-3" onClick={resetFilters}>
                <i className="bi bi-arrow-counterclockwise me-1"></i>Reset
              </button>
              <button
                className="btn btn-outline-success btn-sm px-3 rounded-0"
                onClick={() => exportToCSV(filteredRows, exportColumns, 'Unauthorized_Movement_Report', exportMeta)}
              >
                <i className="bi bi-file-earmark-excel me-1"></i>Excel
              </button>
              <button
                className="btn btn-outline-danger btn-sm px-3 rounded-0"
                onClick={() => exportToPDF(filteredRows, exportColumns, 'Unauthorized Movement Report', exportMeta)}
              >
                <i className="bi bi-file-earmark-pdf me-1"></i>PDF
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm" style={{ borderRadius: '12px', background: 'var(--card-bg)' }}>
        <div className="card-header bg-transparent d-flex flex-wrap justify-content-between align-items-center px-3 py-2 border-0">
          <div className="small text-muted fw-semibold">
            Showing {showingStart} to {showingEnd} of {filteredRows.length} files
          </div>
          <div className="small text-muted">Page {currentPage} of {totalPages} | 10 rows per page</div>
        </div>
        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead>
                <tr>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>Army Number</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>SR Name</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>Assigned Location</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>Detected Locations</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>Readers Detected</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>Detections</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>First Detected</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>Last Detected</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {pagedRows.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-3 py-4 text-center text-muted small">
                      No unauthorized movement records found for selected filters.
                    </td>
                  </tr>
                )}
                {pagedRows.map((row, index) => (
                  <tr key={`${row.fileNumber}-${index}`}>
                    <td className="px-3 py-2 small">{row.fileNumber || '-'}</td>
                    <td className="px-3 py-2 small">{row.fileName || '-'}</td>
                    <td className="px-3 py-2 small">{row.assignedLocation || '-'}</td>
                    <td className="px-3 py-2 small" style={{ maxWidth: '280px', whiteSpace: 'normal' }}>{row.detectedLocations || '-'}</td>
                    <td className="px-3 py-2 small" style={{ maxWidth: '220px', whiteSpace: 'normal' }}>{row.readersDetected || '-'}</td>
                    <td className="px-3 py-2 small">{row.detectionCount ?? '-'}</td>
                    <td className="px-3 py-2 small">{toDisplayDate(row.firstDetected)}</td>
                    <td className="px-3 py-2 small">{toDisplayDate(row.lastDetected)}</td>
                    <td className="px-3 py-2 small">{row.status || '-'}</td>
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
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1}
          >
            <i className="bi bi-chevron-left me-1"></i>Previous
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages}
          >
            Next<i className="bi bi-chevron-right ms-1"></i>
          </button>
        </div>
      </div>
    </div>
  );
}
