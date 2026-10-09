import React, { useState, useEffect } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { formatDateTime, toLocalDateInputValue } from '../../utils/dateTimeUtils';
import { canExport } from '../../utils/permissions';

export default function StartInventory() {
  const [isRunning, setIsRunning] = useState(false);
  const [scanDuration, setScanDuration] = useState(0);
  const [tagsRead, setTagsRead] = useState(0);
  const [liveData, setLiveData] = useState([]);
  const [selectedLocation, setSelectedLocation] = useState('');
  const [locationOptions, setLocationOptions] = useState([]);

  useEffect(() => {
    api.masters.locations.list({ take: 2000 }).then(res => {
      const data = Array.isArray(res) ? res : (res?.data ?? []);
      setLocationOptions(data.map(r => ({ value: r.locationCode ?? r.LocationCode, label: r.locationName ?? r.LocationName })));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    let timer;
    if (isRunning) {
      timer = setInterval(() => {
        setScanDuration(prev => prev + 1);
        setTagsRead(prev => prev + Math.floor(Math.random() * 5) + 1);
        
        const newTag = {
          id: `TAG-${Math.floor(Math.random() * 10000)}`,
          epc: `E280 6890 0000 0000 1234 ${Math.floor(Math.random() * 9999)}`,
          time: formatDateTime(new Date()),
          signal: `-${Math.floor(Math.random() * 40 + 40)} dBm`,
          status: 'Audited'
        };
        setLiveData(prev => [newTag, ...prev].slice(0, 50)); // Keep last 50
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isRunning]);

  const handleStart = () => setIsRunning(true);
  const handleStop = () => setIsRunning(false);
  const handleReset = () => {
    setIsRunning(false);
    setScanDuration(0);
    setTagsRead(0);
    setLiveData([]);
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const columns = [
    { name: 'RFID Tag ID', selector: row => row.id, sortable: true },
    { name: 'EPC Number', selector: row => row.epc, sortable: true },
    { name: 'Read Time', selector: row => row.time, sortable: true },
    { name: 'Signal Strength', selector: row => row.signal, sortable: true },
    { name: 'Status', selector: row => row.status, sortable: true, cell: row => <span className="badge bg-success rounded-0">{row.status}</span> },
  ];

  return (
    <>
      <Breadcrumb items={[{ label: 'Inventory Management', link: '#' }, { label: 'Start Inventory' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-play-circle-fill me-2"></i> Start Inventory</h4>
      </div>

      <div className="row">
        {/* CONFIGURATION PANEL */}
        <div className="col-md-4 mb-4">
          <div className="card rounded-0 border-0 shadow-sm h-100">
            <div className="card-header bg-white fw-bold py-3"><i className="bi bi-gear-fill me-2"></i> Configuration</div>
            <div className="card-body bg-light">
              <div className="mb-3">
                <label className="form-label fw-bold small">Location <span className="text-danger">*</span></label>
                <SearchableSelect
                  value={selectedLocation}
                  options={locationOptions}
                  placeholder="Select Location"
                  disabled={isRunning}
                  onChange={(val) => setSelectedLocation(val)}
                />
              </div>
              <div className="mb-3">
                <label className="form-label fw-bold small">Reader Device</label>
                <select className="form-select rounded-0" disabled={isRunning}><option>Handheld-01 (192.168.1.50)</option><option>Fixed Gate-1</option></select>
              </div>
              <div className="mb-3">
                <label className="form-label fw-bold small">Inventory Type</label>
                <select className="form-select rounded-0" disabled={isRunning}><option>Full Inventory</option><option>Partial Inventory</option><option>Audit Verification</option></select>
              </div>
              <div className="mb-4">
                <label className="form-label fw-bold small">Date</label>
                <input type="date" className="form-control rounded-0 bg-secondary-subtle" defaultValue={toLocalDateInputValue()} readOnly />
              </div>
              
              <div className="d-flex flex-column gap-2">
                {!isRunning ? (
                  <button className="btn btn-primary rounded-0 py-2 fw-bold" onClick={handleStart}><i className="bi bi-play-fill me-2"></i> START INVENTORY</button>
                ) : (
                  <button className="btn btn-danger rounded-0 py-2 fw-bold" onClick={handleStop}><i className="bi bi-stop-fill me-2"></i> STOP INVENTORY</button>
                )}
                <button className="btn btn-outline-secondary rounded-0" onClick={handleReset} disabled={isRunning}>Reset</button>
              </div>
            </div>
          </div>
        </div>

        {/* LIVE PANEL & SUMMARY */}
        <div className="col-md-8 mb-4">
          <div className="card rounded-0 border-0 shadow-sm mb-4">
            <div className="card-body bg-dark text-white p-4">
              <div className="row align-items-center text-center">
                <div className="col-md-4 border-end border-secondary">
                  <h6 className="text-uppercase text-muted small mb-3">Scanner Status</h6>
                  {isRunning ? (
                    <div className="text-success fw-bold"><i className="bi bi-broadcast spinner-grow spinner-grow-sm me-2"></i> SCANNING ACTIVE</div>
                  ) : (
                    <div className="text-secondary fw-bold"><i className="bi bi-pause-circle me-2"></i> STANDBY</div>
                  )}
                </div>
                <div className="col-md-4 border-end border-secondary">
                  <h6 className="text-uppercase text-muted small mb-3">Scan Duration</h6>
                  <h2 className="mb-0 font-monospace text-info">{formatTime(scanDuration)}</h2>
                </div>
                <div className="col-md-4">
                  <h6 className="text-uppercase text-muted small mb-3">Total Tags Read</h6>
                  <h2 className="mb-0 font-monospace text-warning">{tagsRead}</h2>
                </div>
              </div>
            </div>
          </div>

          <div className="row">
            <div className="col-md-4"><div className="card border-0 shadow-sm rounded-0 border-top border-4 border-success"><div className="card-body text-center"><h6 className="text-muted">Audited Files</h6><h3>{Math.floor(tagsRead * 0.9)}</h3></div></div></div>
            <div className="col-md-4"><div className="card border-0 shadow-sm rounded-0 border-top border-4 border-danger"><div className="card-body text-center"><h6 className="text-muted">Missing Files</h6><h3>{Math.floor(tagsRead * 0.05)}</h3></div></div></div>
            <div className="col-md-4"><div className="card border-0 shadow-sm rounded-0 border-top border-4 border-warning"><div className="card-body text-center"><h6 className="text-muted">Mis-Located</h6><h3>{Math.floor(tagsRead * 0.05)}</h3></div></div></div>
          </div>
        </div>
      </div>

      {/* LIVE DATA GRID */}
      <div className="card rounded-0 border-0 shadow-sm">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-table me-2"></i> Live RFID Tags Log</div>
        <div className="card-body p-0">
          <DataTable columns={columns} data={liveData} exportable={canExport('inventory.start-inventory')} searchable={true} />
        </div>
      </div>
    </>
  );
}
