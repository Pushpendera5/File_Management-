import React from 'react';
import { Link } from 'react-router-dom';
import { exportToExcel, exportToPDF } from '../utils/exportUtils';

function InventoryResults() {
  const rows = [];
  const columns = [
    { name: 'File No', selector: (row) => row.fileNo },
    { name: 'Name', selector: (row) => row.name },
    { name: 'Rank', selector: (row) => row.rank },
    { name: 'Expected Location', selector: (row) => row.expectedLocation },
    { name: 'Last Seen Date', selector: (row) => row.lastSeenDate },
    { name: 'Status', selector: (row) => row.status }
  ];

  return (
    <>
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item"><Link to="/">Home</Link></li>
          <li className="breadcrumb-item"><a href="#">Inventory</a></li>
          <li className="breadcrumb-item active" aria-current="page">Inventory Results</li>
        </ol>
      </nav>

      <div className="page-title-box">
        <h4>Inventory Discrepancy Report</h4>
        <div>
          <button className="btn btn-outline-danger rounded-0" onClick={() => exportToPDF(rows, columns, 'Inventory Discrepancy Report')}><i className="fas fa-file-pdf"></i> Export PDF</button>
          <button className="btn btn-outline-success rounded-0" onClick={() => exportToExcel(rows, columns, 'Inventory_Discrepancy_Report')}><i className="fas fa-file-excel"></i> Export Excel</button>
        </div>
      </div>

      <ul className="nav nav-tabs mb-4">
        <li className="nav-item">
          <a className="nav-link" href="#"><i className="fas fa-check-circle text-success"></i> Audited (0)</a>
        </li>
        <li className="nav-item">
          <a className="nav-link active fw-bold text-danger" href="#"><i className="fas fa-exclamation-triangle"></i> Missing (0)</a>
        </li>
        <li className="nav-item">
          <a className="nav-link text-warning" href="#"><i className="fas fa-map-marker-alt"></i> Mis-Located (0)</a>
        </li>
      </ul>

      <div className="card border-danger">
        <div className="card-header bg-danger text-white">
          <i className="fas fa-exclamation-triangle"></i> Missing Files Detail
        </div>
        <div className="card-body p-0">
          <table className="table table-striped table-hover mb-0">
            <thead>
              <tr>
                <th>File No</th>
                <th>Name</th>
                <th>Rank</th>
                <th>Expected Location</th>
                <th>Last Seen Date</th>
                <th>Status</th>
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
    </>
  );
}

export default InventoryResults;
