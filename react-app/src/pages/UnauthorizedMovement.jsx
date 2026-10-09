import React from 'react';
import { Link } from 'react-router-dom';

function UnauthorizedMovement() {
  return (
    <>
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item"><Link to="/">Home</Link></li>
          <li className="breadcrumb-item"><a href="#">Security</a></li>
          <li className="breadcrumb-item active" aria-current="page">Unauthorized Movement Log</li>
        </ol>
      </nav>

      <div className="page-title-box">
        <h4>Security Alarms & Unauthorized Movements</h4>
      </div>

      <div className="card border-danger">
        <div className="card-header bg-danger text-white">
          <i className="fas fa-exclamation-triangle"></i> Security Incident Logs
        </div>
        <div className="card-body p-0">
          <table className="table table-hover table-striped mb-0">
            <thead>
              <tr>
                <th>Date & Time</th>
                <th>File No</th>
                <th>RFID Tag EPC</th>
                <th>Reader / Location</th>
                <th>Alarm Status</th>
                <th className="text-center">Acknowledge</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan="6" className="text-center text-muted">No security incidents found</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export default UnauthorizedMovement;
