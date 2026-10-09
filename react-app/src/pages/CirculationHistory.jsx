import React from 'react';
import { Link } from 'react-router-dom';

function CirculationHistory() {
  return (
    <>
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item"><Link to="/">Home</Link></li>
          <li className="breadcrumb-item"><a href="#">Circulation</a></li>
          <li className="breadcrumb-item active" aria-current="page">Circulation History</li>
        </ol>
      </nav>

      <div className="page-title-box">
        <h4>File Movement & Circulation Log</h4>
        <div>
          <button className="btn btn-outline-success"><i className="fas fa-file-excel"></i> Export</button>
        </div>
      </div>

      <div className="search-panel">
        <div className="row align-items-end">
          <div className="col-md-3">
            <label className="form-label fw-bold">File / Army No</label>
            <input type="text" className="form-control" placeholder="Search file..." />
          </div>
          <div className="col-md-2">
            <label className="form-label fw-bold">Action Type</label>
            <select className="form-select">
              <option value="">All</option>
              <option>Issue</option>
              <option>Deposit</option>
              <option>Transfer</option>
            </select>
          </div>
          <div className="col-md-4">
            <label className="form-label fw-bold">Date Range</label>
            <div className="input-group">
              <input type="date" className="form-control" />
              <span className="input-group-text">to</span>
              <input type="date" className="form-control" />
            </div>
          </div>
          <div className="col-md-3">
            <button className="btn btn-primary w-100"><i className="fas fa-filter"></i> Apply Filters</button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-bordered table-striped table-hover mb-0">
              <thead>
                <tr>
                  <th>Date & Time</th>
                  <th>File / Army No</th>
                  <th>Action Type</th>
                  <th>Personnel Involved</th>
                  <th>Authorized By</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan="6" className="text-center text-muted">No records found</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}

export default CirculationHistory;
