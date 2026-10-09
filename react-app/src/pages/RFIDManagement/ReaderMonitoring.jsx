import React, { useEffect, useMemo, useState } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { canExport } from '../../utils/permissions';

const asText = (value) => String(value ?? '').trim();

export default function ReaderMonitoring() {
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedReader, setSelectedReader] = useState(null);
  const [rows, setRows] = useState([]);
  const [filters, setFilters] = useState({ readerType: '', location: '', status: '' });
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [locationOptions, setLocationOptions] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.masters.locations.list({ take: 2000 })
      .then((res) => {
        const data = Array.isArray(res) ? res : (res?.data ?? []);
        setLocationOptions(data.map((r) => ({
          value: asText(r.locationCode ?? r.LocationCode),
          label: asText(r.locationName ?? r.LocationName)
        })).filter((opt) => opt.value));
      })
      .catch(() => {});
  }, []);

  const loadRows = async (activeFilters = filters) => {
    try {
      setLoading(true);
      setErrorMsg('');
      const records = await api.rfid.readerMonitoring({
        search: activeFilters.readerType,
        location: activeFilters.location,
        status: activeFilters.status,
        take: 500000
      });
      setRows(Array.isArray(records) ? records : []);
    } catch (error) {
      setRows([]);
      setErrorMsg(error?.response?.data?.message || 'Unable to load reader monitoring data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const data = useMemo(() => rows.map((row) => ({
    id: asText(row.readerId ?? row.ReaderId),
    name: asText(row.readerName ?? row.ReaderName) || '-',
    type: asText(row.readerType ?? row.ReaderType) || '-',
    ip: asText(row.ipAddress ?? row.IpAddress) || '-',
    location: asText(row.locationCode ?? row.LocationCode) || '-',
    signal: asText(row.signalStrength ?? row.SignalStrength) || '-',
    firmware: asText(row.firmwareVersion ?? row.FirmwareVersion ?? row.remarks ?? row.Remarks) || '-',
    lastComm: row.lastHeartbeatAt ?? row.LastHeartbeatAt ?? row.createdAt ?? row.CreatedAt,
    status: asText(row.status ?? row.Status) || 'Offline'
  })), [rows]);

  const handleDetails = (row) => {
    setSelectedReader(row);
    setShowDetailsModal(true);
  };

  const handlePing = async (row) => {
    try {
      setErrorMsg('');
      const diagnostics = await api.rfid.diagnostics({ readerId: row.id, take: 1 });
      const latest = Array.isArray(diagnostics) ? diagnostics[0] : null;
      if (latest) {
        const diagStatus = asText(latest.status ?? latest.Status) || 'Unknown';
        const cpu = asText(latest.cpuUsage ?? latest.CpuUsage) || '-';
        const temp = asText(latest.temperature ?? latest.Temperature) || '-';
        setInfoMsg(`Reader ${row.id} live status: ${diagStatus} | CPU ${cpu} | Temp ${temp}`);
      } else {
        setInfoMsg(`No diagnostics row found for reader ${row.id}.`);
      }
      setTimeout(() => setInfoMsg(''), 3000);
    } catch {
      setErrorMsg(`Unable to check live diagnostics for reader ${row.id}.`);
    }
  };

  const handleRestartLikeCycle = async (row) => {
    const isFixed = asText(row.type).toLowerCase().includes('fixed');
    if (!isFixed) {
      setInfoMsg('Runtime cycle action is available only for fixed readers.');
      setTimeout(() => setInfoMsg(''), 2500);
      return;
    }

    try {
      setErrorMsg('');
      await api.rfid.deactivateFixedReader(row.id);
      await api.rfid.activateFixedReader(row.id);
      setSuccessMsg(`Runtime cycle completed for fixed reader ${row.id}.`);
      setTimeout(() => setSuccessMsg(''), 2500);
      loadRows(filters);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || `Unable to run runtime cycle for reader ${row.id}.`);
    }
  };

  const columns = [
    { name: 'Reader ID', selector: (row) => row.id, sortable: true, width: '120px' },
    { name: 'Reader Name', selector: (row) => row.name, sortable: true },
    { name: 'Type', selector: (row) => row.type, sortable: true },
    { name: 'IP Address', selector: (row) => row.ip, sortable: true },
    { name: 'Location', selector: (row) => row.location, sortable: true },
    { name: 'Signal', selector: (row) => row.signal, sortable: true },
    { name: 'Firmware / Notes', selector: (row) => row.firmware, sortable: true },
    { name: 'Last Comm.', selector: (row) => row.lastComm, sortable: true },
    { name: 'Status', selector: (row) => row.status, sortable: true, cell: (row) => <StatusBadge status={row.status} /> },
    {
      name: 'Action',
      cell: (row) => (
        <div className="d-flex gap-1">
          <button className="btn btn-sm btn-outline-info py-0 px-1" title="Live Check" onClick={() => handlePing(row)}><i className="bi bi-wifi"></i></button>
          <button className="btn btn-sm btn-outline-warning py-0 px-1" title="Runtime Cycle" onClick={() => handleRestartLikeCycle(row)}><i className="bi bi-arrow-repeat"></i></button>
          <button className="btn btn-sm btn-outline-primary py-0 px-1" title="View Details" onClick={() => handleDetails(row)}><i className="bi bi-eye"></i></button>
        </div>
      ),
      ignoreRowClick: true,
      button: true,
      width: '130px'
    }
  ];

  return (
    <>
      <Breadcrumb items={[{ label: 'RFID Management', link: '#' }, { label: 'Reader Monitoring' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-pc-display-horizontal me-2"></i> Reader Monitoring Console</h4>
      </div>

      {errorMsg && <p className="small mb-2 text-danger"><i className="bi bi-exclamation-circle-fill me-1"></i>{errorMsg}</p>}
      {infoMsg && <p className="small mb-2 text-primary"><i className="bi bi-info-circle-fill me-1"></i>{infoMsg}</p>}
      {successMsg && <p className="small mb-2 text-success"><i className="bi bi-check-circle-fill me-1"></i>{successMsg}</p>}

      <div className="card rounded-0 border-0 shadow-sm mb-4">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-funnel me-2"></i> Monitor Filters</div>
        <div className="card-body bg-light">
          <div className="row g-2 align-items-end">
            <div className="col-md-3">
              <label className="form-label fw-bold small">Reader Type</label>
              <select className="form-select form-select-sm rounded-0" value={filters.readerType} onChange={(e) => setFilters((prev) => ({ ...prev, readerType: e.target.value }))}>
                <option value="">All</option>
                <option>Fixed Reader</option>
                <option>Desktop Reader</option>
                <option>Handheld Reader</option>
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label fw-bold small">Location</label>
              <SearchableSelect
                value={filters.location}
                options={locationOptions}
                placeholder="All Locations"
                onChange={(val) => setFilters((prev) => ({ ...prev, location: val }))}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label fw-bold small">Status</label>
              <select className="form-select form-select-sm rounded-0" value={filters.status} onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}>
                <option value="">All</option>
                <option>Online</option>
                <option>Offline</option>
                <option>Error</option>
                <option>Maintenance</option>
              </select>
            </div>
            <div className="col-md-3 d-flex gap-1">
              <button className="btn btn-sm btn-primary rounded-0 w-100" onClick={() => loadRows(filters)} disabled={loading}><i className="bi bi-search"></i></button>
              <button
                className="btn btn-sm btn-outline-secondary rounded-0 w-100"
                onClick={() => {
                  const empty = { readerType: '', location: '', status: '' };
                  setFilters(empty);
                  loadRows(empty);
                }}
                disabled={loading}
              >
                Reset
              </button>
              <button className="btn btn-sm btn-success rounded-0 w-100" onClick={() => loadRows(filters)} disabled={loading}><i className="bi bi-arrow-clockwise"></i> Refresh</button>
            </div>
          </div>
        </div>
      </div>

      <div className="card rounded-0 border-0 shadow-sm">
        <div className="card-body p-0">
          <DataTable columns={columns} data={data} exportable={canExport('rfid-management.reader-monitoring')} searchable={true} />
        </div>
      </div>

      {showDetailsModal && (
        <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content rounded-0">
              <div className="modal-header bg-primary text-white rounded-0 py-2">
                <h6 className="modal-title fw-bold"><i className="bi bi-info-circle me-2"></i> Reader Details: {selectedReader?.id}</h6>
                <button type="button" className="btn-close btn-close-white" onClick={() => setShowDetailsModal(false)}></button>
              </div>
              <div className="modal-body bg-light">
                <div className="row">
                  <div className="col-md-6 mb-3">
                    <h6 className="fw-bold border-bottom pb-2">Device Information</h6>
                    <table className="table table-sm table-borderless">
                      <tbody>
                        <tr><td className="text-muted w-50">Reader Name:</td><td className="fw-bold">{selectedReader?.name}</td></tr>
                        <tr><td className="text-muted">Type:</td><td>{selectedReader?.type}</td></tr>
                        <tr><td className="text-muted">Location:</td><td>{selectedReader?.location}</td></tr>
                        <tr><td className="text-muted">Firmware / Notes:</td><td>{selectedReader?.firmware}</td></tr>
                      </tbody>
                    </table>
                  </div>
                  <div className="col-md-6 mb-3">
                    <h6 className="fw-bold border-bottom pb-2">Network & Health</h6>
                    <table className="table table-sm table-borderless">
                      <tbody>
                        <tr><td className="text-muted w-50">IP Address:</td><td className="font-monospace">{selectedReader?.ip}</td></tr>
                        <tr><td className="text-muted">Status:</td><td><StatusBadge status={selectedReader?.status} /></td></tr>
                        <tr><td className="text-muted">Signal Strength:</td><td>{selectedReader?.signal}</td></tr>
                        <tr><td className="text-muted">Last Communication:</td><td>{selectedReader?.lastComm}</td></tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
              <div className="modal-footer py-2">
                <button className="btn btn-sm btn-outline-secondary rounded-0" onClick={() => setShowDetailsModal(false)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
