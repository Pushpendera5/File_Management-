import React from 'react';
import { Link } from 'react-router-dom';
import { exportToExcel, exportToPDF } from '../utils/exportUtils';

function ViewFiles() {
  const rows = [];
  const columns = [
    { name: 'File No / Army No', selector: (row) => row.fileNo },
    { name: 'SR Name', selector: (row) => row.srName },
    { name: 'Rank', selector: (row) => row.rank },
    { name: 'EPC Tag ID', selector: (row) => row.tagId },
    { name: 'Assigned Location', selector: (row) => row.location },
    { name: 'Status', selector: (row) => row.status }
  ];

  return (
    <>
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item"><Link to="/">Home</Link></li>
          <li className="breadcrumb-item"><a href="#">File Management</a></li>
          <li className="breadcrumb-item active" aria-current="page">View Files</li>
        </ol>
      </nav>

      <div className="page-title-box">
        <h4>Master File Directory</h4>
        <div>
          <button className="btn btn-outline-success rounded-0" onClick={() => exportToExcel(rows, columns, 'Master_File_Directory')}><i className="fas fa-file-excel"></i> Export Excel</button>
          <button className="btn btn-outline-danger rounded-0" onClick={() => exportToPDF(rows, columns, 'Master File Directory')}><i className="fas fa-file-pdf"></i> Export PDF</button>
          <Link to="#" className="btn btn-primary"><i className="fas fa-plus"></i> Add New File</Link>
        </div>
      </div>

      <div className="search-panel">
        <div className="row align-items-end">
          <div className="col-md-3">
            <label className="form-label fw-bold">Army Number / Name</label>
            <input type="text" className="form-control" placeholder="Search..." />
          </div>
          <div className="col-md-2">
            <label className="form-label fw-bold">Rank</label>
            <select className="form-select">
              <option value="">All</option>
              <option>Gen</option>
              <option>Col</option>
            </select>
          </div>
          <div className="col-md-3">
            <button className="btn btn-primary w-100"><i className="fas fa-filter"></i> Apply Filters</button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-bordered table-striped table-hover">
              <thead>
                <tr>
                  <th>File No / Army No</th>
                  <th>SR Name</th>
                  <th>Rank</th>
                  <th>EPC Tag ID</th>
                  <th>Assigned Location</th>
                  <th>Status</th>
                  <th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan="7" className="text-center text-muted">No records found</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}

export default ViewFiles;
