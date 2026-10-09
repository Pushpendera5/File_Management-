import React from 'react';
import { Link } from 'react-router-dom';

function StartInventory() {
  return (
    <>
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item"><Link to="/">Home</Link></li>
          <li className="breadcrumb-item"><a href="#">Inventory</a></li>
          <li className="breadcrumb-item active" aria-current="page">Start Inventory</li>
        </ol>
      </nav>

      <div className="page-title-box">
        <h4>Run Handheld/Fixed Reader Inventory</h4>
      </div>

      <div className="row">
        <div className="col-md-3">
          <div className="card mb-3">
            <div className="card-header bg-primary text-white">
              <i className="fas fa-cogs"></i> Inventory Settings
            </div>
            <div className="card-body">
              <div className="mb-3">
                <label className="form-label fw-bold">Select Location to Audit</label>
                <select className="form-select">
                  <option>Record Room A</option>
                  <option>Record Room B</option>
                </select>
              </div>
              <div className="mb-3">
                <label className="form-label fw-bold">Target Rack (Optional)</label>
                <select className="form-select">
                  <option>All Racks</option>
                  <option>Rack A</option>
                </select>
              </div>
              <hr />
              <div className="d-grid gap-2">
                <button className="btn btn-success btn-lg"><i className="fas fa-play"></i> Start Scan</button>
                <button className="btn btn-danger"><i className="fas fa-stop"></i> Stop Scan</button>
                <button className="btn btn-outline-primary mt-2"><i className="fas fa-save"></i> Save Results</button>
              </div>
            </div>
          </div>

          {/* Live Counters */}
          <div className="card text-center mb-3">
            <div className="card-body bg-light">
              <h6 className="text-muted text-uppercase fw-bold mb-1">Tags Read</h6>
              <h1 className="text-success m-0" style={{ fontSize: '3rem' }}>0</h1>
            </div>
          </div>
        </div>

        <div className="col-md-9">
          <div className="row mb-3">
            <div className="col-md-4">
              <div className="card kpi-card kpi-success h-100">
                <div className="card-body p-2 text-center">
                  <div className="kpi-label">Audited Files</div>
                  <div className="kpi-value text-success">0</div>
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card kpi-card kpi-danger h-100">
                <div className="card-body p-2 text-center">
                  <div className="kpi-label text-danger">Missing Expected</div>
                  <div className="kpi-value text-danger">0</div>
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card kpi-card kpi-danger h-100">
                <div className="card-body p-2 text-center">
                  <div className="kpi-label text-warning" style={{ color: '#d39e00 !important' }}>Mis-Located Detected</div>
                  <div className="kpi-value" style={{ color: '#d39e00 !important' }}>0</div>
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <i className="fas fa-stream"></i> Live Tag Stream
            </div>
            <div className="card-body p-0" style={{ height: '350px', overflowY: 'auto' }}>
              <table className="table table-striped table-sm mb-0">
                <thead className="sticky-top bg-white">
                  <tr>
                    <th>Time</th>
                    <th>EPC / Tag ID</th>
                    <th>Mapped File</th>
                    <th>Status Evaluation</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan="4" className="text-center text-muted">No records found</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default StartInventory;
