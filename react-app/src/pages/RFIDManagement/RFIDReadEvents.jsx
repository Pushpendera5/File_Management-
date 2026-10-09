import React from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { canExport } from '../../utils/permissions';

export default function RFIDReadEvents() {
  const [rows, setRows] = React.useState([]);
  const [filters, setFilters] = React.useState({ search: '', rfidTagId: '', fromDate: '', toDate: '', location: '' });
  const [locationOptions, setLocationOptions] = React.useState([]);

  const locationNameByCode = React.useMemo(() => {
    const map = new Map();
    locationOptions.forEach((opt) => {
      map.set(String(opt.value || '').trim(), String(opt.label || '').trim());
    });
    return map;
  }, [locationOptions]);

  React.useEffect(() => {
    api.masters.locations.list({ take: 2000 }).then(res => {
      const data = Array.isArray(res) ? res : (res?.data ?? []);
      setLocationOptions(data.map(r => ({ value: r.locationCode ?? r.LocationCode, label: r.locationName ?? r.LocationName })));
    }).catch(() => {});
  }, []);

  const loadRows = async () => {
    try {
      const records = await api.rfid.readEvents(filters);
      setRows((Array.isArray(records) ? records : []).map((row) => ({
        id: row.id ?? row.Id,
        rfid: row.rfidTagId ?? row.RfidTagId,
        epc: row.epcNumber ?? row.EpcNumber,
        readerName: row.readerId ?? row.ReaderId,
        locationCode: row.locationCode ?? row.LocationCode,
        location: locationNameByCode.get(String(row.locationCode ?? row.LocationCode ?? '').trim()) || '-',
        time: row.readAt ?? row.ReadAt,
        status: row.status ?? row.Status ?? 'Success'
      })));
    } catch {
      setRows([]);
    }
  };

  React.useEffect(() => {
    loadRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationOptions]);
  const columns = [
    { name: 'Event ID', selector: row => row.id, sortable: true, width: '120px' },
    { name: 'RFID Tag ID', selector: row => row.rfid, sortable: true },
    { name: 'EPC Number', selector: row => row.epc, sortable: true },
    { name: 'Reader Name', selector: row => row.readerName, sortable: true },
    { name: 'Location', selector: row => row.location, sortable: true },
    { name: 'Read Time', selector: row => row.time, sortable: true },
    { name: 'Status', selector: row => row.status, sortable: true, cell: row => <StatusBadge status={row.status} /> },
  ];

  const data = rows;
  const totalReads = rows.length;
  const successReads = rows.filter((row) => String(row.status).toLowerCase() === 'success').length;
  const failedReads = rows.filter((row) => String(row.status).toLowerCase().includes('fail')).length;

  return (
    <>
      <Breadcrumb items={[{ label: 'RFID Management', link: '#' }, { label: 'RFID Read Events' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-upc-scan me-2"></i> RFID Read Events Log</h4>
      </div>

      <div className="row mb-4">
        <div className="col"><div className="card bg-primary text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Total Reads</h6><h3>{totalReads}</h3></div></div></div>
        <div className="col"><div className="card bg-success text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Successful Reads</h6><h3>{successReads}</h3></div></div></div>
        <div className="col"><div className="card bg-danger text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Failed Reads (Unknown)</h6><h3>{failedReads}</h3></div></div></div>
        <div className="col"><div className="card bg-info text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Today's Reads</h6><h3>{totalReads}</h3></div></div></div>
      </div>

      <div className="card rounded-0 border-0 shadow-sm mb-4">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-funnel me-2"></i> Event Filters</div>
        <div className="card-body bg-light">
          <div className="row g-2 align-items-end">
            <div className="col-md-2">
              <label className="form-label fw-bold small">Reader ID / Name</label>
              <input type="text" className="form-control form-control-sm rounded-0" placeholder="Search..." value={filters.search} onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))} />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">RFID Tag ID</label>
              <input type="text" className="form-control form-control-sm rounded-0" placeholder="Search..." value={filters.rfidTagId} onChange={(e) => setFilters((prev) => ({ ...prev, rfidTagId: e.target.value }))} />
            </div>
            <div className="col-md-3">
              <label className="form-label fw-bold small">Date Range (From - To)</label>
              <div className="d-flex gap-1">
                <input type="date" className="form-control form-control-sm rounded-0" value={filters.fromDate} onChange={(e) => setFilters((prev) => ({ ...prev, fromDate: e.target.value }))} />
                <input type="date" className="form-control form-control-sm rounded-0" value={filters.toDate} onChange={(e) => setFilters((prev) => ({ ...prev, toDate: e.target.value }))} />
              </div>
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Location</label>
              <SearchableSelect
                value={filters.location}
                options={locationOptions}
                placeholder="All Locations"
                onChange={(val) => setFilters(prev => ({ ...prev, location: val }))}
              />
            </div>
            <div className="col-md-3 d-flex gap-1">
              <button className="btn btn-sm btn-primary rounded-0 w-100" onClick={loadRows}><i className="bi bi-search"></i></button>
              <button className="btn btn-sm btn-outline-secondary rounded-0 w-100" onClick={() => { setFilters({ search: '', rfidTagId: '', fromDate: '', toDate: '', location: '' }); setRows([]); }}>Reset</button>
            </div>
          </div>
        </div>
      </div>

      <div className="card rounded-0 border-0 shadow-sm">
        <div className="card-body p-0">
          <DataTable columns={columns} data={data} exportable={canExport('rfid-management.read-events')} searchable={true} />
        </div>
      </div>
    </>
  );
}
