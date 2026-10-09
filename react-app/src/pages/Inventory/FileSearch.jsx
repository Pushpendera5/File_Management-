import React, { useState, useEffect } from 'react';
import Breadcrumb from '../../components/Breadcrumb';

export default function FileSearch() {
  const [isSearching, setIsSearching] = useState(false);
  const [signal, setSignal] = useState(0);
  const [targetFile, setTargetFile] = useState(null);
  const [searchParams, setSearchParams] = useState({ armyNo: '' });
  const [errorMsg, setErrorMsg] = useState('');

  const handleSearch = () => {
    if (searchParams.armyNo) {
      setErrorMsg('');
      setTargetFile({
        armyNumber: searchParams.armyNo, srName: 'Missing Person', rfid: 'TAG-1234',
        status: 'Missing', expectedLocation: 'HQ (Rack A)'
      });
      setIsSearching(true);
      setSignal(10);
    } else {
      setErrorMsg('Please enter Army Number to search.');
    }
  };

  useEffect(() => {
    let timer;
    if (isSearching) {
      timer = setInterval(() => {
        setSignal(prev => {
          const change = Math.floor(Math.random() * 20) - 5;
          const newVal = prev + change;
          if (newVal >= 100) return 100;
          if (newVal <= 0) return 5;
          return newVal;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isSearching]);

  const handleReset = () => {
    setIsSearching(false);
    setSignal(0);
    setTargetFile(null);
    setSearchParams({ armyNo: '' });
  };

  const getSignalColor = () => {
    if (signal < 30) return 'danger'; // Low
    if (signal < 70) return 'warning'; // Medium
    return 'success'; // Strong
  };

  const getBeepSpeed = () => {
    if (signal < 30) return 'Slow Beep';
    if (signal < 70) return 'Medium Beep';
    if (signal >= 95) return 'Continuous Tone (Found)';
    return 'Fast Beep';
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'Inventory Management', link: '#' }, { label: 'RFID File Search (Geiger Mode)' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-radar me-2"></i> File Search (Geiger Mode)</h4>
      </div>

      {errorMsg && <p className="small mb-2 text-danger"><i className="bi bi-exclamation-circle-fill me-1"></i>{errorMsg}</p>}

      <div className="row">
        {/* SEARCH & FILE INFO */}
        <div className="col-md-5 mb-4">
          <div className="card rounded-0 border-0 shadow-sm mb-4">
            <div className="card-header bg-white fw-bold py-3"><i className="bi bi-search me-2"></i> Locate Target File</div>
            <div className="card-body bg-light">
              <div className="mb-3">
                <label className="form-label fw-bold small">Army Number</label>
                <input type="text" className="form-control rounded-0" placeholder="e.g. AR-3001" value={searchParams.armyNo} onChange={(e) => setSearchParams({armyNo: e.target.value})} disabled={isSearching} />
              </div>
              <div className="mb-3">
                <label className="form-label fw-bold small text-muted">OR RFID Tag ID</label>
                <input type="text" className="form-control rounded-0" disabled={isSearching} />
              </div>
              <div className="d-flex gap-2">
                {!isSearching ? (
                  <button className="btn btn-primary rounded-0 w-100" onClick={handleSearch}><i className="bi bi-radar me-2"></i> Start Tracking</button>
                ) : (
                  <button className="btn btn-danger rounded-0 w-100" onClick={() => setIsSearching(false)}><i className="bi bi-stop-circle me-2"></i> Pause Tracking</button>
                )}
                <button className="btn btn-outline-secondary rounded-0" onClick={handleReset}>Reset</button>
              </div>
            </div>
          </div>

          {targetFile && (
            <div className="card rounded-0 border-0 shadow-sm border-top border-4 border-info">
              <div className="card-header bg-white fw-bold py-3">Target File Details</div>
              <div className="card-body bg-light">
                <table className="table table-sm table-borderless mb-0">
                  <tbody>
                    <tr><td className="text-muted w-50">Army Number</td><td className="fw-bold">{targetFile.armyNumber}</td></tr>
                    <tr><td className="text-muted">SR Name</td><td className="fw-bold">{targetFile.srName}</td></tr>
                    <tr><td className="text-muted">Expected Location</td><td className="fw-bold">{targetFile.expectedLocation}</td></tr>
                    <tr><td className="text-muted">Current Status</td><td><span className="badge bg-danger rounded-0">{targetFile.status}</span></td></tr>
                    <tr><td className="text-muted">Target RFID</td><td className="font-monospace">{targetFile.rfid}</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* GEIGER METER & AUDIO */}
        <div className="col-md-7 mb-4">
          <div className="card rounded-0 border-0 shadow-sm h-100">
            <div className="card-header bg-dark text-white fw-bold py-3"><i className="bi bi-broadcast-pin me-2"></i> Signal Tracker</div>
            <div className="card-body bg-dark text-center p-5 d-flex flex-column justify-content-center">
              
              {!isSearching && signal === 0 ? (
                <div className="text-secondary">
                  <i className="bi bi-radar" style={{ fontSize: '5rem' }}></i>
                  <h5 className="mt-3">Awaiting Target...</h5>
                  <p className="small">Enter an Army Number to start Geiger search.</p>
                </div>
              ) : (
                <>
                  <h6 className={`text-${getSignalColor()} mb-4 text-uppercase fw-bold`}>
                    {signal >= 95 ? 'TARGET LOCATED' : 'SEARCHING...'}
                  </h6>
                  
                  {/* Signal Meter */}
                  <div className="progress rounded-pill mb-4" style={{ height: '40px', backgroundColor: '#333' }}>
                    <div className={`progress-bar bg-${getSignalColor()} progress-bar-striped ${isSearching ? 'progress-bar-animated' : ''}`} style={{ width: `${signal}%` }}></div>
                  </div>
                  
                  <div className="row mt-4">
                    <div className="col-6 border-end border-secondary">
                      <h6 className="text-muted text-uppercase small">RSSI Signal Strength</h6>
                      <h1 className={`text-${getSignalColor()} fw-bold mb-0`} style={{ fontSize: '4rem' }}>{signal}%</h1>
                      <small className="text-secondary">(-{100 - signal} dBm)</small>
                    </div>
                    <div className="col-6">
                      <h6 className="text-muted text-uppercase small">Audio Indication</h6>
                      <div className="mt-3">
                        <i className={`bi bi-volume-up-fill text-${getSignalColor()} mb-2 d-block`} style={{ fontSize: '3rem' }}></i>
                        <h5 className="text-white">{getBeepSpeed()}</h5>
                      </div>
                    </div>
                  </div>
                </>
              )}

            </div>
          </div>
        </div>
      </div>
    </>
  );
}
