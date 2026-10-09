import React, { useEffect, useMemo, useState } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import { api } from '../../services/api';
import { toLocalDateInputValue } from '../../utils/dateTimeUtils';
import { canExport } from '../../utils/permissions';

const asText = (value) => String(value ?? '').trim();
const getTodayDateValue = () => toLocalDateInputValue();
const getDaysAgoDateValue = (days) => {
  const now = new Date();
  now.setDate(now.getDate() - days);
  return toLocalDateInputValue(now);
};

export default function UserActivityTracker() {
  const [rows, setRows] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const [username, setUsername] = useState('');
  const [method, setMethod] = useState('');
  const [status, setStatus] = useState('');
  const [fromDate, setFromDate] = useState(() => getDaysAgoDateValue(7));
  const [toDate, setToDate] = useState(() => getTodayDateValue());

  const loadRows = async () => {
    if (!fromDate || !toDate) {
      setRows([]);
      setErrorMsg('Please select both From Date and To Date to load records.');
      return;
    }

    try {
      setLoading(true);
      setErrorMsg('');

      const hasActiveFilter = Boolean(username || method || status || fromDate || toDate);
      const payload = await api.security.userActivity({
        username: username || undefined,
        method: method || undefined,
        status: status || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        take: hasActiveFilter ? 500000 : 5000
      });

      const list = Array.isArray(payload?.rows) ? payload.rows : (Array.isArray(payload) ? payload : []);
      const mapped = list.map((row) => {
        const usernameValue = row.username ?? row.Username;
        const roleName = row.roleName ?? row.RoleName;
        const department = row.department ?? row.Department;
        const httpMethod = row.httpMethod ?? row.HttpMethod;
        const requestPath = row.requestPath ?? row.RequestPath;
        const actionName = row.actionName ?? row.ActionName;
        const details = row.details ?? row.Details;
        const occurredAt = row.occurredAt ?? row.OccurredAt;
        const statusCode = row.statusCode ?? row.StatusCode;
        const isSuccess = Boolean(row.isSuccess ?? row.IsSuccess);

        return {
          id: row.id ?? row.Id,
          username: usernameValue || '-',
          roleName: roleName || '-',
          department: department || '-',
          method: httpMethod || '-',
          path: requestPath || '-',
          actionName: actionName || '-',
          details: details || '-',
          statusCode: statusCode ?? '-',
          result: isSuccess ? 'Success' : 'Failed',
          time: occurredAt
        };
      });

      setRows(mapped);
    } catch (error) {
      setRows([]);
      setErrorMsg(
        error?.response?.data?.message
          || error?.response?.data?.Message
          || error?.response?.data?.error
          || error?.message
          || 'Unable to load user movement activity.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredRows = useMemo(() => {
    const nameFilter = asText(username).toLowerCase();
    return rows.filter((row) => {
      if (nameFilter && !asText(row.username).toLowerCase().includes(nameFilter)) return false;
      return true;
    });
  }, [rows, username]);

  const columns = [
    { name: 'Time', selector: (row) => row.time, sortable: true, width: '190px' },
    { name: 'User', selector: (row) => row.username, sortable: true, width: '140px' },
    { name: 'Role', selector: (row) => row.roleName, sortable: true, width: '130px' },
    { name: 'Department', selector: (row) => row.department, sortable: true, width: '130px' },
    {
      name: 'Result',
      selector: (row) => row.result,
      sortable: true,
      width: '100px',
      cell: (row) => (
        <span className={`badge ${row.result === 'Success' ? 'bg-success' : 'bg-danger'}`}>
          {row.result}
        </span>
      )
    },
    { name: 'Method', selector: (row) => row.method, sortable: true, width: '90px' },
    { name: 'Status', selector: (row) => row.statusCode, sortable: true, width: '90px' },
    { name: 'Action', selector: (row) => row.actionName, sortable: true, width: '220px' },
    { name: 'Path Accessed', selector: (row) => row.path, sortable: true, grow: 2 },
    { name: 'Details', selector: (row) => row.details, sortable: true, grow: 1.5 }
  ];

  return (
    <>
      <Breadcrumb items={[{ label: 'Security', link: '#' }, { label: 'User Activity Tracker' }]} />

      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4">
        <div>
          <h4><i className="bi bi-person-lines-fill text-primary me-2"></i> User Activity Tracker</h4>
        </div>
      </div>

      {errorMsg && <p className="small mb-2 text-danger"><i className="bi bi-exclamation-circle-fill me-1"></i>{errorMsg}</p>}

      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body p-3">
          <div className="row g-2 align-items-end">
            <div className="col-md-3">
              <label className="form-label fw-bold small">User Name</label>
              <input
                type="text"
                className="form-control"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
              />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Method</label>
              <select className="form-select" value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="">All</option>
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="DELETE">DELETE</option>
                <option value="UI">UI</option>
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Result</label>
              <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">All</option>
                <option value="Success">Success</option>
                <option value="Failed">Failed</option>
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">From Date</label>
              <input type="date" className="form-control" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">To Date</label>
              <input type="date" className="form-control" value={toDate} onChange={(e) => setToDate(e.target.value)} />
            </div>
            <div className="col-md-1 d-grid gap-2">
              <button className="btn btn-primary" onClick={loadRows} disabled={loading} title="Apply">
                <i className="bi bi-search"></i>
              </button>
              <button
                className="btn btn-outline-secondary"
                onClick={() => {
                  const today = getTodayDateValue();
                  const from = getDaysAgoDateValue(7);
                  setUsername('');
                  setMethod('');
                  setStatus('');
                  setFromDate(from);
                  setToDate(today);
                  setRows([]);
                  setErrorMsg('Filters were reset to last 7 days. Click Search to refresh results.');
                }}
                title="Reset"
              >
                <i className="bi bi-arrow-counterclockwise"></i>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-body p-0">
          <DataTable columns={columns} data={filteredRows} searchable={true} exportable={canExport('user-activity-tracker')} title="User_Activity_Tracker" />
        </div>
      </div>
    </>
  );
}
