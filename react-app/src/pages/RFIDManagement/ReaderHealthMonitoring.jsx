import React from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { canExport } from '../../utils/permissions';

export default function ReaderHealthMonitoring() {
  const [rows, setRows] = React.useState([]);
  const [filters, setFilters] = React.useState({ readerType: '', status: '', location: '' });
  const [locationOptions, setLocationOptions] = React.useState([]);

  React.useEffect(() => {
    api.masters.locations.list({ take: 2000 }).then(res => {
      const data = Array.isArray(res) ? res : (res?.data ?? []);
      setLocationOptions(data.map(r => ({ value: r.locationCode ?? r.LocationCode, label: r.locationName ?? r.LocationName })));
    }).catch(() => {});
  }, []);

  const loadRows = async () => {
    try {
      const data = await api.rfid.healthMonitoring({
        search: filters.readerType,
        status: filters.status,
        location: filters.location,
        take: 200
      });
      const mapped = (Array.isArray(data) ? data : []).map((row) => ({
        id: row.readerId ?? row.ReaderId,
        name: row.deviceName ?? row.DeviceName ?? row.readerName ?? row.ReaderName,
        cpu: Number(String(row.cpuUsage ?? row.CpuUsage ?? 0).replace('%', '')) || 0,
        memory: Number(String(row.batteryLevel ?? row.BatteryLevel ?? 0).replace('%', '')) || 0,
        network: (row.status ?? row.Status) === 'Online' ? 'Stable' : 'Unstable',
        lastComm: row.lastCheckedAt ?? row.LastCheckedAt,
        health: row.status ?? row.Status
      }));
      setRows(mapped);
    } catch {
      setRows([]);
    }
  };

  React.useEffect(() => {
    loadRows();
  }, []);

  const columns = [
    { name: 'Reader ID', selector: row => row.id, sortable: true, width: '100px' },
    { name: 'Reader Name', selector: row => row.name, sortable: true },
    { name: 'CPU Usage', selector: row => row.cpu, sortable: true, cell: row => (
      <div className="w-100">
        <div className="d-flex justify-content-between mb-1" style={{fontSize: '11px'}}><span>{row.cpu}%</span></div>
        <div className="progress rounded-0" style={{height: '4px'}}><div className={`progress-bar bg-${row.cpu > 80 ? 'danger' : row.cpu > 60 ? 'warning' : 'success'}`} style={{width: `${row.cpu}%`}}></div></div>
      </div>
    )},
    { name: 'Memory Usage', selector: row => row.memory, sortable: true, cell: row => (
      <div className="w-100">
        <div className="d-flex justify-content-between mb-1" style={{fontSize: '11px'}}><span>{row.memory}%</span></div>
        <div className="progress rounded-0" style={{height: '4px'}}><div className={`progress-bar bg-${row.memory > 80 ? 'danger' : row.memory > 60 ? 'warning' : 'success'}`} style={{width: `${row.memory}%`}}></div></div>
      </div>
    )},
    { name: 'Network Status', selector: row => row.network, sortable: true, cell: row => <span className={`badge bg-${row.network === 'Stable' ? 'success' : 'danger'} rounded-0`}>{row.network}</span> },
    { name: 'Last Comm.', selector: row => row.lastComm, sortable: true },
    { name: 'Health Status', selector: row => row.health, sortable: true, cell: row => <span className={`badge bg-${row.health === 'Healthy' ? 'success' : row.health === 'Warning' ? 'warning' : 'danger'} rounded-0 w-100 py-1`}>{row.health}</span> },
  ];

  const data = rows;
  const healthy = rows.filter((row) => String(row.health).toLowerCase() === 'online').length;
  const warning = rows.filter((row) => String(row.health).toLowerCase() === 'maintenance').length;
  const error = rows.filter((row) => String(row.health).toLowerCase() === 'offline').length;

  return (
    <>
      <Breadcrumb items={[{ label: 'RFID Management', link: '#' }, { label: 'Reader Health Monitoring' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-heart-pulse me-2"></i> Reader Health Monitoring</h4>
      </div>

      <div className="row mb-4">
        <div className="col"><div className="card bg-success text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Healthy Readers</h6><h3>{healthy}</h3></div></div></div>
        <div className="col"><div className="card bg-warning text-dark rounded-0 shadow-sm"><div className="card-body text-center"><h6>Warning Readers</h6><h3>{warning}</h3></div></div></div>
        <div className="col"><div className="card bg-danger text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Error Readers</h6><h3>{error}</h3></div></div></div>
        <div className="col"><div className="card bg-secondary text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Maintenance Readers</h6><h3>{warning}</h3></div></div></div>
      </div>

      <div className="card rounded-0 border-0 shadow-sm mb-4">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-funnel me-2"></i> Health Filters</div>
        <div className="card-body bg-light">
          <div className="row g-2 align-items-end">
            <div className="col-md-3">
              <label className="form-label fw-bold small">Reader Type</label>
              <select className="form-select form-select-sm rounded-0" value={filters.readerType} onChange={(e) => setFilters((prev) => ({ ...prev, readerType: e.target.value }))}><option value="">All Types</option><option>Fixed</option><option>Desktop</option><option>Handheld</option></select>
            </div>
            <div className="col-md-3">
              <label className="form-label fw-bold small">Status</label>
              <select className="form-select form-select-sm rounded-0" value={filters.status} onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}><option value="">All Statuses</option><option>Online</option><option>Maintenance</option><option>Offline</option></select>
            </div>
            <div className="col-md-3">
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
              <button className="btn btn-sm btn-outline-secondary rounded-0 w-100" onClick={() => { setFilters({ readerType: '', status: '', location: '' }); setRows([]); }}>Reset</button>
            </div>
          </div>
        </div>
      </div>

      <div className="card rounded-0 border-0 shadow-sm">
        <div className="card-body p-0">
          <DataTable columns={columns} data={data} exportable={canExport('rfid-management.health-monitoring')} searchable={true} />
        </div>
      </div>
    </>
  );
}
