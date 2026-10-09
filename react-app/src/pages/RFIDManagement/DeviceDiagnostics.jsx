import React, { useEffect, useMemo, useState } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import { api } from '../../services/api';
import { exportToPDF } from '../../utils/exportUtils';
import StatusBadge from '../../components/StatusBadge';

const asText = (value) => String(value ?? '').trim();

export default function DeviceDiagnostics() {
  const [isRunning, setIsRunning] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [readers, setReaders] = useState([]);
  const [diagnostics, setDiagnostics] = useState([]);
  const [readerId, setReaderId] = useState('');

  const selectedReader = useMemo(() => {
    if (!readerId) return null;
    return readers.find((row) => asText(row.readerId ?? row.ReaderId) === asText(readerId)) || null;
  }, [readerId, readers]);

  const loadReaders = async () => {
    try {
      const rows = await api.rfid.readers.list({ take: 2000 });
      const list = Array.isArray(rows) ? rows : [];
      setReaders(list);
      if (!readerId && list.length > 0) {
        setReaderId(asText(list[0].readerId ?? list[0].ReaderId));
      }
    } catch {
      setReaders([]);
    }
  };

  const loadDiagnostics = async (targetReaderId = readerId) => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const rows = await api.rfid.diagnostics({
        readerId: asText(targetReaderId) || undefined,
        take: 200
      });
      setDiagnostics(Array.isArray(rows) ? rows : []);
    } catch (error) {
      setDiagnostics([]);
      setErrorMsg(error?.response?.data?.message || 'Unable to load diagnostics from backend.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReaders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadDiagnostics(readerId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readerId]);

  const handleRunDiagnostics = async () => {
    setIsRunning(true);
    try {
      await api.rfid.diagnosticRescan();
      await loadDiagnostics(readerId);
    } finally {
      setIsRunning(false);
    }
  };

  const resultRows = diagnostics.map((row) => ({
    id: row.id ?? row.Id,
    readerId: row.readerId ?? row.ReaderId,
    deviceName: row.deviceName ?? row.DeviceName,
    readerType: row.readerType ?? row.ReaderType,
    status: row.status ?? row.Status,
    cpuUsage: row.cpuUsage ?? row.CpuUsage ?? '-',
    temperature: row.temperature ?? row.Temperature ?? '-',
    batteryLevel: row.batteryLevel ?? row.BatteryLevel ?? '-',
    checkedAt: row.lastCheckedAt ?? row.LastCheckedAt,
    remarks: row.remarks ?? row.Remarks ?? '-'
  }));

  const handleExportReport = () => {
    if (resultRows.length === 0) return;
    const rows = resultRows.map((row) => ({
      readerId: row.readerId,
      deviceName: row.deviceName,
      type: row.readerType,
      status: row.status,
      cpu: row.cpuUsage,
      temp: row.temperature,
      battery: row.batteryLevel,
      checkedAt: row.checkedAt,
      details: row.remarks
    }));
    const cols = [
      { name: 'Reader ID', selector: (row) => row.readerId },
      { name: 'Device', selector: (row) => row.deviceName },
      { name: 'Type', selector: (row) => row.type },
      { name: 'Status', selector: (row) => row.status },
      { name: 'CPU', selector: (row) => row.cpu },
      { name: 'Temperature', selector: (row) => row.temp },
      { name: 'Battery', selector: (row) => row.battery },
      { name: 'Checked At', selector: (row) => row.checkedAt },
      { name: 'Details', selector: (row) => row.details }
    ];
    exportToPDF(rows, cols, 'Device Diagnostics Report', { Reader: readerId || 'All Readers' });
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'RFID Management', link: '#' }, { label: 'Device Diagnostics' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-tools me-2"></i> Device Diagnostics & Troubleshooting</h4>
      </div>

      {errorMsg && <p className="small mb-2 text-danger"><i className="bi bi-exclamation-circle-fill me-1"></i>{errorMsg}</p>}

      <div className="row">
        {/* DEVICE SELECTOR */}
        <div className="col-md-12 mb-4">
          <div className="card rounded-0 border-0 shadow-sm">
            <div className="card-body bg-light d-flex align-items-center gap-3">
              <label className="fw-bold mb-0">Select Reader to Diagnose:</label>
              <select className="form-select w-25 rounded-0" value={readerId} onChange={(e) => setReaderId(e.target.value)}>
                <option value="">All Readers</option>
                {readers.map((row) => {
                  const id = asText(row.readerId ?? row.ReaderId);
                  const name = asText(row.readerName ?? row.ReaderName) || id;
                  return <option key={id} value={id}>{id} ({name})</option>;
                })}
              </select>
              <button className="btn btn-primary rounded-0 fw-bold px-4" onClick={handleRunDiagnostics} disabled={isRunning}>
                {isRunning ? <><span className="spinner-border spinner-border-sm me-2"></span> Running...</> : <><i className="bi bi-play-fill me-2"></i> Run Diagnostics</>}
              </button>
              {resultRows.length > 0 && <button className="btn btn-outline-danger rounded-0 ms-auto" onClick={handleExportReport}><i className="bi bi-file-earmark-pdf me-2"></i> Export Report</button>}
            </div>
          </div>
        </div>

        {/* DEVICE INFO */}
        <div className="col-md-4 mb-4">
          <div className="card rounded-0 border-0 shadow-sm h-100 border-top border-4 border-info">
            <div className="card-header bg-white fw-bold py-3"><i className="bi bi-info-circle me-2"></i> Device Information</div>
            <div className="card-body bg-light">
              <table className="table table-borderless table-sm mb-0">
                <tbody>
                  <tr><td className="text-muted w-50">Reader ID</td><td className="fw-bold">{asText(selectedReader?.readerId ?? selectedReader?.ReaderId) || '-'}</td></tr>
                  <tr><td className="text-muted">Reader Name</td><td className="fw-bold">{asText(selectedReader?.readerName ?? selectedReader?.ReaderName) || '-'}</td></tr>
                  <tr><td className="text-muted">Type</td><td>{asText(selectedReader?.readerType ?? selectedReader?.ReaderType) || '-'}</td></tr>
                  <tr><td className="text-muted">Firmware</td><td>{asText(selectedReader?.remarks ?? selectedReader?.Remarks) || '-'}</td></tr>
                  <tr><td className="text-muted">IP Address</td><td className="font-monospace">{asText(selectedReader?.ipAddress ?? selectedReader?.IpAddress) || '-'}</td></tr>
                  <tr><td className="text-muted">MAC Address</td><td className="font-monospace">{asText(selectedReader?.macAddress ?? selectedReader?.MacAddress) || '-'}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* DIAGNOSTICS PANEL */}
        <div className="col-md-8 mb-4">
          <div className="card rounded-0 border-0 shadow-sm h-100 border-top border-4 border-primary">
            <div className="card-header bg-white fw-bold py-3"><i className="bi bi-clipboard2-pulse me-2"></i> Diagnostics Results</div>
            <div className="card-body">
              {!isRunning && !isLoading && resultRows.length === 0 && (
                <div className="text-center text-muted py-5">
                  <i className="bi bi-pc-display" style={{ fontSize: '3rem' }}></i>
                  <h6 className="mt-3">No diagnostics records available</h6>
                  <p className="small">Run diagnostics or check if the reader monitor is writing to diagnostics table.</p>
                </div>
              )}

              {(isRunning || isLoading) && (
                <div className="text-center py-5">
                  <div className="spinner-border text-primary mb-3" style={{ width: '3rem', height: '3rem' }}></div>
                  <h5>Loading diagnostics...</h5>
                  <p className="text-muted small">Fetching the latest live health data from backend.</p>
                </div>
              )}

              {resultRows.length > 0 && !(isRunning || isLoading) && (
                <div className="list-group list-group-flush">
                  {resultRows.map((row) => (
                    <div className="list-group-item px-0 py-3" key={row.id}>
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <h6 className="mb-0 fw-bold"><i className="bi bi-cpu me-2"></i>{row.readerId} - {row.deviceName || '-'}</h6>
                        <StatusBadge status={row.status} />
                      </div>
                      <div className="text-muted small bg-light p-2 border mb-2">
                        <strong>Type:</strong> {row.readerType || '-'} | <strong>CPU:</strong> {row.cpuUsage || '-'} | <strong>Temp:</strong> {row.temperature || '-'} | <strong>Battery:</strong> {row.batteryLevel || '-'}
                      </div>
                      <div className="text-muted font-monospace small bg-light p-2 border"><strong>{row.checkedAt || '-'}</strong> | {row.remarks || '-'}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
