import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { canExport } from '../../utils/permissions';

export default function MissingFiles() {
  const [showDetails, setShowDetails] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [locationFilter, setLocationFilter] = useState('');
  const [locationOptions, setLocationOptions] = useState([]);

  useEffect(() => {
    api.masters.locations.list({ take: 2000 }).then(res => {
      const data = Array.isArray(res) ? res : (res?.data ?? []);
      setLocationOptions(data.map(r => ({ value: r.locationCode ?? r.LocationCode, label: r.locationName ?? r.LocationName })));
    }).catch(() => {});
  }, []);

  const handleView = (row) => {
    setSelectedFile(row);
    setShowDetails(true);
  };

  const columns = [
    { name: 'Army Number', selector: row => row.armyNumber, sortable: true, width: '120px' },
    { name: 'SR Name', selector: row => row.srName, sortable: true },
    { name: 'Expected Location', selector: row => row.expectedLocation, sortable: true },
    { name: 'Last Audit Date', selector: row => row.lastAudit, sortable: true },
    { name: 'Missing Since', selector: row => row.missingSince, sortable: true },
    { name: 'Status', selector: row => row.status, sortable: true, cell: row => <StatusBadge status={row.status} /> },
    {
      name: 'Action',
      cell: row => (
        <div className="d-flex gap-1">
          <Link to={`/inventory/file-search?armyNo=${row.armyNumber}`} className="btn btn-sm btn-outline-danger py-0 px-1" title="Geiger Search"><i className="bi bi-radar"></i></Link>
          <button className="btn btn-sm btn-outline-primary py-0 px-1" title="View Details" onClick={() => handleView(row)}><i className="bi bi-eye"></i></button>
        </div>
      ),
      ignoreRowClick: true,
      button: true,
      width: '100px'
    }
  ];

  const data = [];

  return (
    <>
      <Breadcrumb items={[{ label: 'Inventory Management', link: '#' }, { label: 'Missing Files' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-exclamation-triangle-fill text-danger me-2"></i> Missing Files</h4>
      </div>

      <div className="row mb-4">
        <div className="col-md-4"><div className="card bg-danger text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Total Missing Files</h6><h3>0</h3></div></div></div>
        <div className="col-md-4"><div className="card bg-dark text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Critical Missing Files</h6><h3>0</h3></div></div></div>
        <div className="col-md-4"><div className="card bg-warning text-dark rounded-0 shadow-sm"><div className="card-body text-center"><h6>Recent Missing (Last 7 Days)</h6><h3>0</h3></div></div></div>
      </div>

      <div className="card rounded-0 border-0 shadow-sm mb-4">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-funnel me-2"></i> Search & Filters</div>
        <div className="card-body bg-light">
          <div className="row g-2 align-items-end">
            <div className="col-md-2">
              <label className="form-label fw-bold small">Location</label>
              <SearchableSelect
                value={locationFilter}
                options={locationOptions}
                placeholder="All Locations"
                onChange={(val) => setLocationFilter(val)}
              />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Army Number</label>
              <input type="text" className="form-control form-control-sm rounded-0" placeholder="Search..." />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">RFID Tag ID</label>
              <input type="text" className="form-control form-control-sm rounded-0" placeholder="Search..." />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">From Date</label>
              <input type="date" className="form-control form-control-sm rounded-0" />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">To Date</label>
              <input type="date" className="form-control form-control-sm rounded-0" />
            </div>
            <div className="col-md-2 d-flex gap-1">
              <button className="btn btn-sm btn-primary rounded-0 w-100"><i className="bi bi-search"></i></button>
              <button className="btn btn-sm btn-outline-secondary rounded-0 w-100">Reset</button>
            </div>
          </div>
        </div>
      </div>

      <div className="card rounded-0 border-0 shadow-sm">
        <div className="card-body p-0">
          <DataTable columns={columns} data={data} exportable={canExport('inventory.missing-files')} searchable={true} />
        </div>
      </div>

      {/* Details Modal */}
      {showDetails && (
        <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content rounded-0 border-top border-4 border-danger">
              <div className="modal-header bg-light rounded-0 py-2">
                <h6 className="modal-title fw-bold text-danger"><i className="bi bi-exclamation-triangle-fill me-2"></i> Missing File Details</h6>
                <button type="button" className="btn-close" onClick={() => setShowDetails(false)}></button>
              </div>
              <div className="modal-body">
                <table className="table table-sm table-bordered">
                  <tbody>
                    <tr><th className="bg-light w-50">Army Number</th><td>{selectedFile?.armyNumber}</td></tr>
                    <tr><th className="bg-light">SR Name</th><td>{selectedFile?.srName}</td></tr>
                    <tr><th className="bg-light">Expected Location</th><td>{selectedFile?.expectedLocation}</td></tr>
                    <tr><th className="bg-light">Last Audit Date</th><td>{selectedFile?.lastAudit}</td></tr>
                    <tr><th className="bg-light">Missing Since</th><td className="text-danger fw-bold">{selectedFile?.missingSince}</td></tr>
                    <tr><th className="bg-light">RFID Tag ID</th><td className="font-monospace">{selectedFile?.rfid}</td></tr>
                  </tbody>
                </table>
                <div className="alert alert-warning mt-3 rounded-0 small">
                  <i className="bi bi-info-circle me-2"></i> Use Geiger Search Mode to locate this file with a handheld reader.
                </div>
              </div>
              <div className="modal-footer py-2">
                <button type="button" className="btn btn-sm btn-outline-secondary rounded-0" onClick={() => setShowDetails(false)}>Close</button>
                <Link to={`/inventory/file-search?armyNo=${selectedFile?.armyNumber}`} className="btn btn-sm btn-danger rounded-0"><i className="bi bi-radar me-2"></i> Start Geiger Search</Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
