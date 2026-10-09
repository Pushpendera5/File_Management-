import React from 'react';
import Breadcrumb from '../../components/Breadcrumb';

export default function SystemConfiguration() {
  return (
    <>
      <Breadcrumb items={[{ label: 'Settings', link: '#' }, { label: 'System Configuration' }]} />
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div className="page-title-box">
          <h4><i className="bi bi-hdd-network-fill me-2"></i> System Configuration</h4>
        </div>
        <button className="btn btn-primary rounded-0 fw-bold"><i className="bi bi-arrow-clockwise me-2"></i>Refresh Status</button>
      </div>

      <div className="card rounded-0 border-0 shadow-sm">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-info-circle me-2"></i> Readonly System Information</div>
        <div className="card-body bg-light p-4">
          <div className="row g-4">
            <div className="col-md-6">
              <div className="p-3 border bg-white d-flex justify-content-between align-items-center">
                <span className="fw-bold text-muted">System Version</span>
                <span className="font-monospace fs-5">v2.4.1 (Stable)</span>
              </div>
            </div>
            <div className="col-md-6">
              <div className="p-3 border bg-white d-flex justify-content-between align-items-center">
                <span className="fw-bold text-muted">Build Version</span>
                <span className="font-monospace fs-5">B-20260615.104</span>
              </div>
            </div>
            <div className="col-md-6">
              <div className="p-3 border bg-white d-flex justify-content-between align-items-center">
                <span className="fw-bold text-muted">Database Type</span>
                <span className="font-monospace fs-5 text-primary">Microsoft SQL Server 2022</span>
              </div>
            </div>
            <div className="col-md-6">
              <div className="p-3 border bg-white d-flex justify-content-between align-items-center">
                <span className="fw-bold text-muted">Server Name</span>
                <span className="font-monospace fs-5">DEF-MIS-PROD-01</span>
              </div>
            </div>
            <div className="col-md-12">
              <div className="p-3 border bg-white d-flex justify-content-between align-items-center border-start border-4 border-success">
                <span className="fw-bold text-muted">Last System Backup Date</span>
                <span className="font-monospace fs-5 text-success"><i className="bi bi-check-circle-fill me-2"></i>16-Jun-2026 02:00:00 AM</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
