import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import { mapSecurityMovementRow } from '../../utils/securityDisplayUtils';
import { toLocalDateInputValue } from '../../utils/dateTimeUtils';

const getTodayDateValue = () => toLocalDateInputValue();

const getDaysAgoDateValue = (days) => {
  const now = new Date();
  now.setDate(now.getDate() - days);
  return toLocalDateInputValue(now);
};

export default function UnauthorizedMovementLog() {
  const [data, setData] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [locationFilter, setLocationFilter] = useState('');
  const [movementTypeFilter, setMovementTypeFilter] = useState('');
  const [fromDate, setFromDate] = useState(() => getDaysAgoDateValue(7));
  const [toDate, setToDate] = useState(() => getTodayDateValue());
  const [locationOptions, setLocationOptions] = useState([]);

  useEffect(() => {
    api.masters.locations.list({ take: 2000 }).then((res) => {
      const rows = Array.isArray(res) ? res : (res?.data ?? []);
      setLocationOptions(rows.map((row) => ({
        value: row.locationName ?? row.LocationName ?? row.locationCode ?? row.LocationCode,
        label: row.locationName ?? row.LocationName ?? row.locationCode ?? row.LocationCode
      })));
    }).catch(() => {});
  }, []);

  const loadRows = useCallback(async (criteria = {}) => {
    try {
      setLoading(true);
      setErrorMsg('');
      const rows = await api.security.unauthorizedMovements.list({
        location: criteria.location,
        fromDate: criteria.fromDate,
        toDate: criteria.toDate,
        take: 200000
      });
      const mapped = (Array.isArray(rows) ? rows : []).map(mapSecurityMovementRow);
      const filtered = criteria.movementType
        ? mapped.filter((row) => String(row.movementType).toLowerCase() === String(criteria.movementType).toLowerCase())
        : mapped;
      setData(filtered);
    } catch {
      setErrorMsg('Unable to load security movement log from backend.');
      setData([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRows({ fromDate, toDate, take: 200000 });
  }, [loadRows]);

  const handleSearch = () => {
    loadRows({
      location: locationFilter || undefined,
      movementType: movementTypeFilter || undefined,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined
    });
  };

  const handleReset = () => {
    const from = getDaysAgoDateValue(7);
    const today = getTodayDateValue();
    setLocationFilter('');
    setMovementTypeFilter('');
    setFromDate(from);
    setToDate(today);
    loadRows({ fromDate: from, toDate: today, take: 200000 });
  };

  const columns = [
    { name: 'SR Name', selector: (row) => row.fileName, sortable: true },
    { name: 'RFID Tag', selector: (row) => row.epc, sortable: true, cell: (row) => <span className="font-monospace text-danger fw-bold">{row.epc}</span> },
    { name: 'Movement Type', selector: (row) => row.movementType, sortable: true },
    { name: 'Current Location', selector: (row) => row.locationName, sortable: true },
    { name: 'Reader Name', selector: (row) => row.readerName, sortable: true },
    { name: 'Assigned Location', selector: (row) => row.assignedLocation, sortable: true },
    { name: 'Date Time', selector: (row) => row.dateTime, sortable: true },
    {
      name: 'Status',
      selector: (row) => row.status,
      sortable: true,
      cell: (row) => <StatusBadge status={row.status} />
    }
  ];

  const exportColumns = columns.map((column) => ({
    name: column.name,
    selector: column.selector
  }));

  const totals = useMemo(() => ({
    all: data.length,
    normal: data.filter((row) => String(row.movementType).toLowerCase() === 'normal').length,
    unauthorized: data.filter((row) => String(row.movementType).toLowerCase() === 'unauthorized').length,
    open: data.filter((row) => String(row.status).toLowerCase() === 'open').length
  }), [data]);

  const handleExportExcel = () => exportToExcel(data, exportColumns, 'Security_Movement_Log', {
    Location: locationFilter || 'All',
    MovementType: movementTypeFilter || 'All'
  });
  const handleExportPDF = () => exportToPDF(data, exportColumns, 'Security Movement Log', {
    Location: locationFilter || 'All',
    MovementType: movementTypeFilter || 'All'
  });

  return (
    <>
      <Breadcrumb items={[{ label: 'Security', link: '#' }, { label: 'Unauthorized Movement Log' }]} />

      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4">
        <div>
          <h4><i className="bi bi-shield-exclamation text-danger me-2"></i> Security Movement Log</h4>
        </div>
        <div className="d-flex gap-2 mt-2 mt-sm-0">
          <button className="btn btn-outline-success rounded-0" onClick={handleExportExcel}><i className="bi bi-file-earmark-excel me-1"></i> Export Excel</button>
          <button className="btn btn-outline-danger rounded-0" onClick={handleExportPDF}><i className="bi bi-file-earmark-pdf me-1"></i> Export PDF</button>
        </div>
      </div>

      {errorMsg && <p className="small mb-2 text-danger"><i className="bi bi-exclamation-circle-fill me-1"></i>{errorMsg}</p>}

      <div className="row mb-4">
        <div className="col-md-3 mb-3"><div className="card border-0 shadow-sm"><div className="card-body text-center"><h6 className="text-muted small">Total Movements</h6><h3>{totals.all}</h3></div></div></div>
        <div className="col-md-3 mb-3"><div className="card border-0 shadow-sm"><div className="card-body text-center"><h6 className="text-muted small">Normal</h6><h3 className="text-success">{totals.normal}</h3></div></div></div>
        <div className="col-md-3 mb-3"><div className="card border-0 shadow-sm"><div className="card-body text-center"><h6 className="text-muted small">Unauthorized</h6><h3 className="text-danger">{totals.unauthorized}</h3></div></div></div>
        <div className="col-md-3 mb-3"><div className="card border-0 shadow-sm"><div className="card-body text-center"><h6 className="text-muted small">Open Alerts</h6><h3 className="text-warning">{totals.open}</h3></div></div></div>
      </div>

      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body p-4">
          <div className="row g-3 align-items-end">
            <div className="col-md-3">
              <label className="form-label fw-bold small">Location</label>
              <SearchableSelect value={locationFilter} options={locationOptions} placeholder="All Locations" onChange={setLocationFilter} />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Movement Type</label>
              <select className="form-select" value={movementTypeFilter} onChange={(e) => setMovementTypeFilter(e.target.value)}>
                <option value="">All</option>
                <option value="Normal">Normal</option>
                <option value="Unauthorized">Unauthorized</option>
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
            <div className="col-md-3 d-flex gap-2">
              <button className="btn btn-primary w-100" onClick={handleSearch} disabled={loading}>
                <i className="bi bi-search me-1"></i>{loading ? 'Loading...' : 'Search'}
              </button>
              <button className="btn btn-outline-secondary w-100" onClick={handleReset}>Reset</button>
            </div>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-body p-0">
          <DataTable columns={columns} data={data} exportable={false} searchable={true} />
        </div>
      </div>
    </>
  );
}
