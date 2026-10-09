import React from 'react';
import KpiCard from '../components/KpiCard';

function Dashboard() {
  return (
    <>
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item"><a href="#">Home</a></li>
          <li className="breadcrumb-item active" aria-current="page">Dashboard</li>
        </ol>
      </nav>

      <div className="page-title-box">
        <h4>Dashboard Overview</h4>
        <div>
          <button className="btn btn-primary"><i className="fas fa-sync"></i> Refresh Data</button>
        </div>
      </div>

      <div className="row mb-4">
        <div className="col-md-3">
          <KpiCard title="Total Files" value="0" iconClass="fas fa-folder text-muted" />
        </div>
        <div className="col-md-3">
          <KpiCard title="Tagged Files" value="0" iconClass="fas fa-tags text-success" />
        </div>
        <div className="col-md-3">
          <KpiCard title="Issued Files" value="0" iconClass="fas fa-share-square text-primary" />
        </div>
        <div className="col-md-3">
          <KpiCard title="Missing Files" value="0" iconClass="fas fa-exclamation-triangle text-danger" />
        </div>
      </div>

      <div className="row mb-4">
        <div className="col-md-3">
          <KpiCard title="Mis-Located Files" value="0" iconClass="fas fa-map-marker-alt text-danger" valueClass="text-danger" />
        </div>
        <div className="col-md-3">
          <KpiCard title="Unauthorized Mvmts" value="0" iconClass="fas fa-shield-virus text-danger" valueClass="text-danger" />
        </div>
        <div className="col-md-3">
          <KpiCard title="Active Readers" value="0 / 0" iconClass="fas fa-wifi text-success" />
        </div>
        <div className="col-md-3">
          <KpiCard title="Untagged Files" value="0" iconClass="fas fa-folder-minus text-secondary" />
        </div>
      </div>
      
      {/* Tables could go here... */}
      <div className="row">
        <div className="col-md-8">
            <div className="card">
                <div className="card-header bg-primary text-white">
                    <i className="fas fa-exchange-alt"></i> Recent File Movements
                </div>
                <div className="card-body p-0">
                    <table className="table table-striped mb-0">
                        <thead>
                            <tr>
                                <th>Army No</th>
                                <th>Action</th>
                                <th>Time</th>
                                <th>Location / Reader</th>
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

export default Dashboard;
