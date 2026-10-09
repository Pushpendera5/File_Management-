import React, { useMemo, useState } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import { api } from '../../services/api';
import { exportToCSV, exportToPDF } from '../../utils/exportUtils';
import { formatDateTime } from '../../utils/dateTimeUtils';

const PAGE_SIZE = 10;

const toDisplayDate = (value) => {
  return formatDateTime(value);
};

const normalizeRows = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.rows)) return payload.rows;
  return [];
};

export default function EmployeeActivityReport() {
  const [employeeNumber, setEmployeeNumber] = useState('');
  const [employeeName, setEmployeeName] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [quickSearch, setQuickSearch] = useState('');
  const [rows, setRows] = useState([]);
  const [fileNameByArmyNumber, setFileNameByArmyNumber] = useState(new Map());
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadReport = async () => {
    try {
      setIsLoading(true);
      setErrorMsg('');

      const payload = await api.reports.employeeActivity({
        employeeNumber,
        employeeName,
        fromDate,
        toDate,
        take: 500000
      });

      setRows(normalizeRows(payload));
      setPage(1);
    } catch (error) {
      setRows([]);
      setPage(1);
      setErrorMsg(error?.response?.data?.message || 'Unable to load employee activity report.');
    } finally {
      setIsLoading(false);
    }
  };

  React.useEffect(() => {
    loadReport();
  }, []);

  React.useEffect(() => {
    const loadFileNames = async () => {
      try {
        const files = await api.files.list({ take: 500000 });
        const byArmy = new Map();
        (Array.isArray(files) ? files : (files?.rows || [])).forEach((file) => {
          const srName = String(file?.srName ?? file?.SrName ?? file?.fileName ?? file?.FileName ?? file?.subject ?? file?.Subject ?? '').trim();
          const armyNumber = String(file?.armyNumber ?? file?.ArmyNumber ?? '').trim().toLowerCase();
          if (armyNumber && srName) byArmy.set(armyNumber, srName);
        });
        setFileNameByArmyNumber(byArmy);
      } catch {
        setFileNameByArmyNumber(new Map());
      }
    };

    loadFileNames();
  }, []);

  const tableRows = useMemo(() =>
    (rows || []).map((row) => {
      const armyVal = row.armyNumber ?? row.ArmyNumber ?? row.fileNumber ?? row.FileNumber ?? '-';
      const armyKey = String(armyVal ?? '').trim().toLowerCase();
      const resolvedSrName = row.srName ?? row.SrName ?? row.fileName ?? row.FileName ?? row.subject ?? row.Subject ?? fileNameByArmyNumber.get(armyKey) ?? '-';

      return {
        transactionDate: row.transactionDate ?? row.TransactionDate,
        actionType: row.actionType ?? row.ActionType,
        fileNumber: armyVal,
        srName: resolvedSrName,
        employeeNumber: row.personArmyNumber ?? row.PersonArmyNumber,
        employeeName: row.personName ?? row.PersonName,
        rankName: row.rankName ?? row.RankName,
        department: row.department ?? row.Department,
        fromLocation: row.fromLocation ?? row.FromLocation,
        toLocation: row.toLocation ?? row.ToLocation,
        handledBy: row.handledBy ?? row.HandledBy,
        remarks: row.remarks ?? row.Remarks
      };
    }), [rows, fileNameByArmyNumber]);

  const filteredRows = useMemo(() => {
    if (!quickSearch) return tableRows;
    const q = quickSearch.toLowerCase();
    return tableRows.filter((row) => Object.values(row).some((value) => String(value ?? '').toLowerCase().includes(q)));
  }, [tableRows, quickSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, currentPage]);

  const showingStart = filteredRows.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const showingEnd = Math.min(currentPage * PAGE_SIZE, filteredRows.length);

  const exportColumns = [
    { key: 'transactionDate', header: 'Date' },
    { key: 'actionType', header: 'Action' },
    { key: 'fileNumber', header: 'Army Number' },
    { key: 'srName', header: 'SR Name' },
    { key: 'employeeNumber', header: 'Employee Number' },
    { key: 'employeeName', header: 'Employee Name' },
    { key: 'rankName', header: 'Rank' },
    { key: 'department', header: 'Department' },
    { key: 'fromLocation', header: 'From Location' },
    { key: 'toLocation', header: 'To Location' },
    { key: 'handledBy', header: 'Handled By' },
    { key: 'remarks', header: 'Remarks' }
  ];

  const exportMeta = {
    'Employee Number': employeeNumber || 'All',
    'Employee Name': employeeName || 'All',
    'From Date': fromDate || 'All',
    'To Date': toDate || 'All'
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'Reports', link: '#' }, { label: 'Employee Activity Report' }]} />

      <div className="page-title-box mb-4">
        <h4><i className="bi bi-person-lines-fill me-2"></i> Employee Activity Report</h4>
        <p className="text-muted small mb-0">Track employee-wise Issue, Transfer, and Deposit file movements.</p>
      </div>

      {errorMsg && (
        <div className="alert alert-danger rounded-0 border-0 border-start border-4 border-danger">
          {errorMsg}
        </div>
      )}

      <div className="card border-0 shadow-sm mb-3" style={{ borderRadius: '12px' }}>
        <div className="card-body">
          <div className="row g-3 align-items-end">
            <div className="col-md-2">
              <label className="form-label small fw-bold">Employee Number</label>
              <input
                type="text"
                className="form-control"
                value={employeeNumber}
                onChange={(e) => setEmployeeNumber(e.target.value)}
                placeholder="e.g. EMP-1001"
              />
            </div>
            <div className="col-md-2">
              <label className="form-label small fw-bold">Employee Name</label>
              <input
                type="text"
                className="form-control"
                value={employeeName}
                onChange={(e) => setEmployeeName(e.target.value)}
                placeholder="Employee name"
              />
            </div>
            <div className="col-md-2">
              <label className="form-label small fw-bold">From Date</label>
              <input type="date" className="form-control" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            </div>
            <div className="col-md-2">
              <label className="form-label small fw-bold">To Date</label>
              <input type="date" className="form-control" value={toDate} onChange={(e) => setToDate(e.target.value)} />
            </div>
            <div className="col-md-2">
              <label className="form-label small fw-bold">Quick Search</label>
              <input
                type="text"
                className="form-control"
                value={quickSearch}
                onChange={(e) => {
                  setQuickSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search in loaded rows"
              />
            </div>
            <div className="col-md-2 d-flex gap-2">
              <button className="btn btn-primary btn-sm px-3" onClick={loadReport} disabled={isLoading}>
                <i className="bi bi-search me-1"></i>{isLoading ? 'Loading...' : 'Search'}
              </button>
              <button
                className="btn btn-outline-success btn-sm px-3"
                onClick={() => exportToCSV(filteredRows, exportColumns, 'Employee_Activity_Report', exportMeta)}
              >
                <i className="bi bi-file-earmark-excel me-1"></i>Excel
              </button>
              <button
                className="btn btn-outline-danger btn-sm px-3"
                onClick={() => exportToPDF(filteredRows, exportColumns, 'Employee Activity Report', exportMeta)}
              >
                <i className="bi bi-file-earmark-pdf me-1"></i>PDF
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm" style={{ borderRadius: '12px' }}>
        <div className="card-header bg-transparent d-flex flex-wrap justify-content-between align-items-center px-3 py-2 border-0">
          <div className="small text-muted fw-semibold">
            Showing {showingStart} to {showingEnd} of {filteredRows.length} records
          </div>
          <div className="small text-muted">Page {currentPage} of {totalPages} | 10 rows per page</div>
        </div>
        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead>
                <tr>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>Date</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>Action</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>Army Number</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>SR Name</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>Employee Number</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>Employee Name</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>Rank</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>Department</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>From Location</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>To Location</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>Handled By</th>
                  <th className="px-3 py-2 small fw-bold" style={{ background: 'var(--primary-color)', color: '#fff' }}>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {pagedRows.length === 0 && (
                  <tr>
                    <td colSpan={11} className="px-3 py-4 text-center text-muted small">
                      No activity found for selected employee filters.
                    </td>
                  </tr>
                )}
                {pagedRows.map((row, index) => (
                  <tr key={`${row.fileNumber}-${row.transactionDate}-${index}`}>
                    <td className="px-3 py-2 small">{toDisplayDate(row.transactionDate)}</td>
                    <td className="px-3 py-2 small">{row.actionType || '-'}</td>
                    <td className="px-3 py-2 small">{row.fileNumber || '-'}</td>
                    <td className="px-3 py-2 small">{row.srName || '-'}</td>
                    <td className="px-3 py-2 small">{row.employeeNumber || '-'}</td>
                    <td className="px-3 py-2 small">{row.employeeName || '-'}</td>
                    <td className="px-3 py-2 small">{row.rankName || '-'}</td>
                    <td className="px-3 py-2 small">{row.department || '-'}</td>
                    <td className="px-3 py-2 small">{row.fromLocation || '-'}</td>
                    <td className="px-3 py-2 small">{row.toLocation || '-'}</td>
                    <td className="px-3 py-2 small">{row.handledBy || '-'}</td>
                    <td className="px-3 py-2 small">{row.remarks || '-'}</td>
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
    </>
  );
}
