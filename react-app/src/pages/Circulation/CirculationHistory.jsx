import React, { useEffect, useMemo, useState } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { formatDateTime, toLocalDateInputValue } from '../../utils/dateTimeUtils';
import { canExport } from '../../utils/permissions';

const includesText = (value, text) => String(value || '').toLowerCase().includes(String(text || '').toLowerCase());

const getDateOnly = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return toLocalDateInputValue(date);
};

const extractLocationFromRemarks = (remarks) => {
  const text = String(remarks || '');
  const match = text.match(/location\s*:\s*([^|]+)/i);
  return match ? String(match[1]).trim() : '';
};

const displayValue = (value, fallback = '-') => {
  const text = String(value ?? '').trim();
  return text ? text : fallback;
};

export default function CirculationHistory() {
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [records, setRecords] = useState([]);
  const [filters, setFilters] = useState({ location: '', status: '', armyNumber: '', fromDate: '', toDate: '' });
  const [errorMsg, setErrorMsg] = useState('');
  const [locationOptions, setLocationOptions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    api.masters.locations.list({ take: 2000 }).then(rows => {
      const data = Array.isArray(rows) ? rows : (rows?.data ?? []);
      setLocationOptions(data.map(r => ({ value: r.locationCode ?? r.LocationCode, label: r.locationName ?? r.LocationName })));
    }).catch(() => {});
  }, []);

  const locationNameByCode = useMemo(() => {
    const map = new Map();
    for (const option of locationOptions) {
      map.set(String(option.value), String(option.label));
    }
    return map;
  }, [locationOptions]);

  const resolveLocationName = (value) => {
    const raw = String(value ?? '').trim();
    if (!raw) return '-';

    const mapped = locationNameByCode.get(raw);
    if (mapped) return mapped;

    // Handle path-like values such as "1 / A / B" by mapping known location code segments.
    if (raw.includes('/')) {
      return raw
        .split('/')
        .map((part) => {
          const token = part.trim();
          return locationNameByCode.get(token) ?? token;
        })
        .join(' / ');
    }

    return raw;
  };

  const applyAdvancedFilters = (rows, activeFilters) => {
    const statusFilter = String(activeFilters.status || '').toLowerCase();
    const locationFilter = String(activeFilters.location || '').trim();
    const armyFilter = String(activeFilters.armyNumber || '').trim().toLowerCase();
    const fromDate = String(activeFilters.fromDate || '').trim();
    const toDate = String(activeFilters.toDate || '').trim();

    return rows.filter((row) => {
      const actionType = String(row.actionType ?? row.ActionType ?? '').toLowerCase();
      const status = String(row.status ?? row.Status ?? '').toLowerCase();
      const army = String(row.armyNumber ?? row.ArmyNumber ?? '').toLowerCase();
      const location = [row.toLocation, row.ToLocation, row.fromLocation, row.FromLocation, row.locationCode, row.LocationCode]
        .filter(Boolean)
        .join(' ') 
        .toLowerCase();
      const trxDate = getDateOnly(row.transactionDate ?? row.TransactionDate);

      const statusMatch = !statusFilter
        || (statusFilter === 'issued' && (includesText(actionType, 'issued') || includesText(status, 'issued') || includesText(status, 'in circulation')))
        || (statusFilter === 'deposited' && (includesText(actionType, 'deposited') || includesText(status, 'deposited') || includesText(status, 'active')))
        || (statusFilter === 'transferred' && (includesText(actionType, 'transfer') || includesText(status, 'transfer')))
        || (statusFilter === 'unauthorized' && (includesText(actionType, 'unauthor') || includesText(status, 'unauthor')));

      const locationMatch = !locationFilter || includesText(location, locationFilter);
      const armyMatch = !armyFilter || includesText(army, armyFilter);
      const fromMatch = !fromDate || (trxDate && trxDate >= fromDate);
      const toMatch = !toDate || (trxDate && trxDate <= toDate);

      return statusMatch && locationMatch && armyMatch && fromMatch && toMatch;
    });
  };

  const loadHistory = async (activeFilters = filters) => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const rows = await api.circulation.history({ take: 3000 });
      const allRows = Array.isArray(rows) ? rows : [];
      setRecords(applyAdvancedFilters(allRows, activeFilters));
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to load circulation history.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadHistory(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleView = (row) => {
    setSelectedRecord(row);
    setShowDetailsModal(true);
  };

  const columns = [
    { name: 'SR Name', selector: row => row.fileName, sortable: true, width: '180px' },
    { name: 'Employee Name', selector: row => row.employeeName, sortable: true },
    { name: 'Issue To', selector: row => row.issueTo, sortable: true },
    { name: 'Location', selector: row => row.location, sortable: true },
    { name: 'Issue Date', selector: row => row.issueDate, sortable: true, width: '180px' },
    { name: 'Deposit Date', selector: row => row.depositDate, sortable: true, width: '180px' },
    { name: 'Status', selector: row => row.status, sortable: true, cell: row => <StatusBadge status={row.status} /> },
    {
      name: 'Action',
      cell: row => (
        <div className="d-flex gap-1">
          <button className="btn btn-sm btn-outline-primary py-0 px-1" title="View Details" onClick={() => handleView(row)}><i className="bi bi-eye"></i></button>
          <button className="btn btn-sm btn-outline-secondary py-0 px-1" title="Print Slip"><i className="bi bi-printer"></i></button>
        </div>
      ),
      ignoreRowClick: true,
      button: true,
    }
  ];

  const data = useMemo(() => records.map((row) => {
    const rawLocation = row.toLocation
      ?? row.ToLocation
      ?? row.fromLocation
      ?? row.FromLocation
      ?? row.locationCode
      ?? row.LocationCode
      ?? extractLocationFromRemarks(row.remarks ?? row.Remarks)
      ?? '-';

    return {
      id: row.id ?? row.Id,
      fileName: row.srName ?? row.SrName ?? row.fileName ?? row.FileName ?? row.fileNumber ?? row.FileNumber ?? '-',
      fileNumber: row.fileNumber ?? row.FileNumber ?? row.fileArmyNumber ?? row.FileArmyNumber,
      armyNumber: row.armyNumber ?? row.ArmyNumber,
      employeeName: row.personName ?? row.PersonName ?? row.employeeName ?? row.EmployeeName ?? '-',
      issueTo: row.issueTo ?? row.IssueTo ?? row.personName ?? row.PersonName ?? row.employeeName ?? row.EmployeeName,
      location: resolveLocationName(rawLocation),
      issueDate: formatDateTime(row.issueDate ?? row.IssueDate ?? row.transactionDate ?? row.TransactionDate),
      depositDate: formatDateTime(row.depositDate ?? row.DepositDate ?? row.expectedReturnDate ?? row.ExpectedReturnDate),
      actionType: row.actionType ?? row.ActionType,
      status: row.status ?? row.Status ?? row.actionType ?? row.ActionType,
      remarks: row.remarks ?? row.Remarks,
      rank: row.rankName ?? row.RankName ?? row.rank ?? row.Rank,
      authBy: row.handledBy ?? row.HandledBy ?? row.authorizedBy ?? row.AuthorizedBy ?? row.updatedBy ?? row.UpdatedBy,
      rfid: row.rfidTagId ?? row.RfidTagId ?? row.tagEpc ?? row.TagEpc ?? row.epcTag ?? row.EpcTag
    };
  }), [records, locationNameByCode]);

  const hasText = (value, text) => String(value || '').toLowerCase().includes(text);

  const totals = useMemo(() => ({
    total: data.length,
    issued: data.filter((r) => hasText(r.actionType, 'issued') || hasText(r.status, 'issued') || hasText(r.status, 'in circulation')).length,
    deposited: data.filter((r) => hasText(r.actionType, 'deposited') || hasText(r.status, 'deposited') || hasText(r.status, 'active')).length,
    transferred: data.filter((r) => hasText(r.actionType, 'transfer') || hasText(r.status, 'transfer')).length,
    unauthorized: data.filter((r) => hasText(r.actionType, 'unauthor') || hasText(r.status, 'unauthor')).length
  }), [data]);

  const selectedActionFor = [selectedRecord?.employeeName, selectedRecord?.rank]
    .filter((part) => String(part ?? '').trim())
    .join(' ');

  return (
    <>
      <Breadcrumb items={[{ label: 'Circulation Management', link: '#' }, { label: 'Circulation History' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-clock-history me-2"></i> Circulation History & Logs</h4>
      </div>

      {errorMsg && (
        <div className="alert alert-danger rounded-0 border-0 border-start border-4 border-danger">
          <i className="bi bi-exclamation-circle-fill me-2"></i> {errorMsg}
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="row mb-4">
        <div className="col"><div className="card bg-primary text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Total Transactions</h6><h3>{totals.total}</h3></div></div></div>
        <div className="col"><div className="card bg-info text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Total Issued</h6><h3>{totals.issued}</h3></div></div></div>
        <div className="col"><div className="card bg-success text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Total Deposited</h6><h3>{totals.deposited}</h3></div></div></div>
        <div className="col"><div className="card bg-warning text-dark rounded-0 shadow-sm"><div className="card-body text-center"><h6>Total Transfers</h6><h3>{totals.transferred}</h3></div></div></div>
        <div className="col"><div className="card bg-danger text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Unauthorized</h6><h3>{totals.unauthorized}</h3></div></div></div>
      </div>

      {/* SEARCH FILTERS */}
      <div className="card rounded-0 border-0 shadow-sm mb-4">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-funnel me-2"></i> Advanced Filters</div>
        <div className="card-body bg-light">
          <div className="row g-2 align-items-end">
            <div className="col-md-2">
              <label className="form-label fw-bold small">Location</label>
              <SearchableSelect
                value={filters.location}
                options={locationOptions}
                placeholder="All Locations"
                onChange={(val) => setFilters(prev => ({ ...prev, location: val }))}
              />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Status</label>
              <select className="form-select form-select-sm rounded-0" value={filters.status} onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}>
                <option value="">All</option><option>Issued</option><option>Deposited</option><option>Transferred</option><option>Unauthorized</option>
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Army Number</label>
              <input type="text" className="form-control form-control-sm rounded-0" placeholder="Search..." value={filters.armyNumber} onChange={(e) => setFilters((prev) => ({ ...prev, armyNumber: e.target.value }))} />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">From Date</label>
              <input type="date" className="form-control form-control-sm rounded-0" value={filters.fromDate} onChange={(e) => setFilters((prev) => ({ ...prev, fromDate: e.target.value }))} />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">To Date</label>
              <input type="date" className="form-control form-control-sm rounded-0" value={filters.toDate} onChange={(e) => setFilters((prev) => ({ ...prev, toDate: e.target.value }))} />
            </div>
            <div className="col-md-2 d-flex gap-1">
              <button className="btn btn-sm btn-primary rounded-0 w-100" type="button" onClick={() => loadHistory(filters)} disabled={isLoading}>
                <i className="bi bi-search"></i> {isLoading ? 'Loading...' : 'Search'}
              </button>
              <button
                className="btn btn-sm btn-outline-secondary rounded-0 w-100"
                type="button"
                onClick={() => {
                  const emptyFilters = { location: '', status: '', armyNumber: '', fromDate: '', toDate: '' };
                  setFilters(emptyFilters);
                  loadHistory(emptyFilters);
                }}
                disabled={isLoading}
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* DATA GRID */}
      <div className="card rounded-0 border-0 shadow-sm">
        <div className="card-body p-0">
          <DataTable columns={columns} data={data} exportable={canExport('circulation.history')} searchable={true} />
        </div>
      </div>

      {/* TRANSACTION DETAILS MODAL */}
      {showDetailsModal && (
        <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content rounded-0">
              <div className="modal-header bg-primary text-white rounded-0 py-3">
                <h6 className="modal-title fw-bold"><i className="bi bi-file-text me-2"></i> Transaction Details Slip</h6>
                <button type="button" className="btn-close btn-close-white" onClick={() => setShowDetailsModal(false)}></button>
              </div>
              <div className="modal-body bg-light">
                <div className="row">
                  <div className="col-md-6 mb-4">
                    <h6 className="fw-bold text-primary border-bottom pb-2" style={{ fontSize: '13px' }}>File Details</h6>
                    <table className="table table-sm table-borderless small">
                      <tbody>
                        <tr><td className="text-muted w-50">SR Name:</td><td className="fw-bold">{displayValue(selectedRecord?.fileName)}</td></tr>
                        <tr><td className="text-muted">Employee Name:</td><td className="fw-bold">{displayValue(selectedRecord?.employeeName)}</td></tr>
                        <tr><td className="text-muted">RFID Tag:</td><td className="font-monospace">{displayValue(selectedRecord?.rfid)}</td></tr>
                        <tr><td className="text-muted">Status:</td><td><StatusBadge status={selectedRecord?.status} /></td></tr>
                      </tbody>
                    </table>
                  </div>
                  <div className="col-md-6 mb-4">
                    <h6 className="fw-bold text-primary border-bottom pb-2" style={{ fontSize: '13px' }}>Movement Details</h6>
                    <table className="table table-sm table-borderless small">
                      <tbody>
                        <tr><td className="text-muted w-50">Location:</td><td className="fw-bold">{displayValue(selectedRecord?.location)}</td></tr>
                        <tr><td className="text-muted">Issue Date:</td><td className="fw-bold">{displayValue(selectedRecord?.issueDate)}</td></tr>
                        <tr><td className="text-muted">Deposit Date:</td><td className="fw-bold">{displayValue(selectedRecord?.depositDate)}</td></tr>
                        <tr><td className="text-muted">Remarks:</td><td>{displayValue(selectedRecord?.remarks)}</td></tr>
                      </tbody>
                    </table>
                  </div>
                  <div className="col-md-12">
                    <h6 className="fw-bold text-primary border-bottom pb-2" style={{ fontSize: '13px' }}>Authentication & User Details</h6>
                    <table className="table table-sm table-borderless small">
                      <tbody>
                        <tr><td className="text-muted" style={{width: '25%'}}>Action For:</td><td className="fw-bold">{displayValue(selectedActionFor)}</td></tr>
                        <tr><td className="text-muted">Authorized By:</td><td className="fw-bold">{displayValue(selectedRecord?.authBy)}</td></tr>
                        <tr><td className="text-muted">Action Type:</td><td className="fw-bold">{displayValue(selectedRecord?.actionType)}</td></tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
              <div className="modal-footer bg-white py-3">
                <button type="button" className="btn btn-outline-secondary rounded-0 px-4" onClick={() => setShowDetailsModal(false)}>Close</button>
                <button type="button" className="btn btn-primary rounded-0 px-4"><i className="bi bi-printer me-2"></i> Print Slip</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
