import React, { useState, useEffect } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/dateTimeUtils';

export default function ReaderStatus() {
  const [lastUpdated, setLastUpdated] = useState(formatDateTime(new Date()));
  const [readers, setReaders] = useState([]);

  useEffect(() => {
    const timer = setInterval(() => {
      setLastUpdated(formatDateTime(new Date()));
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const loadData = async () => {
    try {
      const statusBreakup = await api.rfid.readerStatus();
      const readersList = await api.rfid.readers.list({ take: 200 });
      const breakoutRows = Array.isArray(statusBreakup) ? statusBreakup : [];
      const readerRows = Array.isArray(readersList) ? readersList : [];

      const counts = breakoutRows.reduce((acc, row) => {
        const key = String(row.name ?? row.Name ?? '').toLowerCase();
        acc[key] = Number(row.value ?? row.Value ?? 0);
        return acc;
      }, {});

      const mappedReaders = readerRows.map((row) => ({
        id: row.readerId ?? row.ReaderId,
        name: row.readerName ?? row.ReaderName,
        location: row.locationCode ?? row.LocationCode,
        status: row.status ?? row.Status,
        lastComm: row.lastHeartbeatAt ?? row.LastHeartbeatAt ?? '-'
      }));

      setReaders({
        list: mappedReaders,
        online: counts.online ?? 0,
        offline: counts.offline ?? 0,
        maintenance: counts.maintenance ?? 0,
        network: counts['network issue'] ?? counts.error ?? 0
      });
    } catch {
      setReaders({ list: [], online: 0, offline: 0, maintenance: 0, network: 0 });
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getStatusColor = (status) => {
    switch (status) {
      case 'Online': return 'success';
      case 'Offline': return 'secondary';
      case 'Maintenance': return 'warning';
      case 'Network Issue': return 'danger';
      default: return 'primary';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'Online': return 'bi-check-circle-fill';
      case 'Offline': return 'bi-dash-circle-fill';
      case 'Maintenance': return 'bi-tools';
      case 'Network Issue': return 'bi-exclamation-triangle-fill';
      default: return 'bi-info-circle-fill';
    }
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'RFID Management', link: '#' }, { label: 'Reader Status Dashboard' }]} />
      
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div className="page-title-box">
          <h4><i className="bi bi-activity me-2"></i> Real-Time Reader Status</h4>
        </div>
        <div>
          <span className="badge bg-light text-dark border p-2 rounded-0">
            <i className="bi bi-clock-history me-2"></i> Last Updated: {lastUpdated}
          </span>
        </div>
      </div>

      <div className="row mb-4">
        <div className="col"><div className="card bg-success text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Online Readers</h6><h3>{readers.online || 0}</h3></div></div></div>
        <div className="col"><div className="card bg-secondary text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Offline Readers</h6><h3>{readers.offline || 0}</h3></div></div></div>
        <div className="col"><div className="card bg-warning text-dark rounded-0 shadow-sm"><div className="card-body text-center"><h6>Under Maintenance</h6><h3>{readers.maintenance || 0}</h3></div></div></div>
        <div className="col"><div className="card bg-danger text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Network Issues</h6><h3>{readers.network || 0}</h3></div></div></div>
      </div>

      <div className="card rounded-0 border-0 shadow-sm">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-grid-3x3-gap-fill me-2"></i> Live Status Grid</div>
        <div className="card-body bg-light">
          <div className="row g-3">
            {(readers.list || []).map((reader, index) => (
              <div key={index} className="col-md-3">
                <div className={`card rounded-0 border-0 shadow-sm border-top border-4 border-${getStatusColor(reader.status)} h-100`}>
                  <div className="card-body text-center">
                    <div className="mb-2">
                      <i className={`bi ${getStatusIcon(reader.status)} text-${getStatusColor(reader.status)}`} style={{ fontSize: '2rem' }}></i>
                    </div>
                    <h6 className="fw-bold mb-1">{reader.name}</h6>
                    <small className="text-muted d-block mb-2">{reader.id} | {reader.location}</small>
                    <span className={`badge bg-${getStatusColor(reader.status)} rounded-0 w-100 py-2`}>
                      {reader.status.toUpperCase()}
                    </span>
                    <div className="mt-2 text-muted" style={{ fontSize: '11px' }}>
                      Last Comm: {reader.lastComm}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
