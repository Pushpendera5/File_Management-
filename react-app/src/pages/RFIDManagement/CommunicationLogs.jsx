import React from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/dateTimeUtils';
import { canExport } from '../../utils/permissions';

export default function CommunicationLogs() {
  const [rows, setRows] = React.useState([]);
  const [filters, setFilters] = React.useState({ search: '', status: '', fromDate: '', toDate: '' });

  const loadRows = async () => {
    try {
      const records = await api.rfid.communicationLogs(filters);
      setRows((Array.isArray(records) ? records : []).map((row) => ({
        id: row.id ?? row.Id,
        readerId: row.readerId ?? row.ReaderId,
        readerName: row.readerName ?? row.ReaderName ?? '-',
        time: formatDateTime(row.eventDate ?? row.EventDate),
        event: row.direction ?? row.Direction,
        status: row.status ?? row.Status,
        message: row.payload ?? row.Payload
      })));
    } catch {
      setRows([]);
    }
  };

  React.useEffect(() => {
    loadRows();
  }, []);
  const columns = [
    { name: 'Log ID', selector: row => row.id, sortable: true, width: '120px' },
    { name: 'Reader Name', selector: row => row.readerName, sortable: true },
    { name: 'Comm Time', selector: row => row.time, sortable: true },
    { name: 'Event Type', selector: row => row.event, sortable: true },
    { name: 'Status', selector: row => row.status, sortable: true, cell: row => <StatusBadge status={row.status} /> },
    { name: 'Message', selector: row => row.message, sortable: true, wrap: true },
  ];

  const data = rows;

  return (
    <>
      <Breadcrumb items={[{ label: 'RFID Management', link: '#' }, { label: 'Communication Logs' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-journal-text me-2"></i> Reader Communication Logs</h4>
      </div>

      <div className="card rounded-0 border-0 shadow-sm mb-4">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-funnel me-2"></i> Log Filters</div>
        <div className="card-body bg-light">
          <div className="row g-2 align-items-end">
            <div className="col-md-3">
              <label className="form-label fw-bold small">Reader ID / Name</label>
              <input type="text" className="form-control form-control-sm rounded-0" placeholder="Search Reader..." value={filters.search} onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))} />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-bold small">Date Range (From - To)</label>
              <div className="d-flex gap-1">
                <input type="datetime-local" className="form-control form-control-sm rounded-0" value={filters.fromDate} onChange={(e) => setFilters((prev) => ({ ...prev, fromDate: e.target.value }))} />
                <input type="datetime-local" className="form-control form-control-sm rounded-0" value={filters.toDate} onChange={(e) => setFilters((prev) => ({ ...prev, toDate: e.target.value }))} />
              </div>
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Status</label>
              <select className="form-select form-select-sm rounded-0" value={filters.status} onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}><option value="">All Statuses</option><option>Success</option><option>Warning</option><option>Error</option></select>
            </div>
            <div className="col-md-3 d-flex gap-1">
              <button className="btn btn-sm btn-primary rounded-0 w-100" onClick={loadRows}><i className="bi bi-search"></i> Search</button>
              <button className="btn btn-sm btn-outline-secondary rounded-0 w-100" onClick={() => { setFilters({ search: '', status: '', fromDate: '', toDate: '' }); setRows([]); }}>Reset</button>
            </div>
          </div>
        </div>
      </div>

      <div className="card rounded-0 border-0 shadow-sm">
        <div className="card-body p-0">
          <DataTable columns={columns} data={data} exportable={canExport('rfid-management.communication-logs')} searchable={true} />
        </div>
      </div>
    </>
  );
}
