import React, { useEffect, useState } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { canExport } from '../../utils/permissions';

export default function AuditedFiles() {
  const [locationFilter, setLocationFilter] = useState('');
  const [locationOptions, setLocationOptions] = useState([]);

  useEffect(() => {
    api.masters.locations.list({ take: 2000 }).then(res => {
      const data = Array.isArray(res) ? res : (res?.data ?? []);
      setLocationOptions(data.map(r => ({ value: r.locationCode ?? r.LocationCode, label: r.locationName ?? r.LocationName })));
    }).catch(() => {});
  }, []);

  const columns = [
    { name: 'Army Number', selector: row => row.armyNumber, sortable: true, width: '120px' },
    { name: 'SR Name', selector: row => row.srName, sortable: true },
    { name: 'RFID Tag ID', selector: row => row.rfid, sortable: true },
    { name: 'EPC Number', selector: row => row.epc, sortable: true },
    { name: 'Location', selector: row => row.location, sortable: true },
    { name: 'Audit Date', selector: row => row.auditDate, sortable: true },
    { name: 'Audit Status', selector: row => row.status, sortable: true, cell: row => <StatusBadge status={row.status} /> },
  ];

  const data = [];

  return (
    <>
      <Breadcrumb items={[{ label: 'Inventory Management', link: '#' }, { label: 'Audited Files' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-check2-square me-2"></i> Audited Files</h4>
      </div>

      <div className="row mb-4">
        <div className="col-md-4"><div className="card bg-success text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Total Audited Files</h6><h3>0</h3></div></div></div>
        <div className="col-md-4"><div className="card bg-primary text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Today's Audits</h6><h3>0</h3></div></div></div>
        <div className="col-md-4"><div className="card bg-info text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Current Location Matches</h6><h3>0</h3></div></div></div>
      </div>

      <div className="card rounded-0 border-0 shadow-sm mb-4">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-funnel me-2"></i> Search & Filters</div>
        <div className="card-body bg-light">
          <div className="row g-2 align-items-end">
            <div className="col-md-3">
              <label className="form-label fw-bold small">Location</label>
              <SearchableSelect
                value={locationFilter}
                options={locationOptions}
                placeholder="All Locations"
                onChange={(val) => setLocationFilter(val)}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label fw-bold small">Inventory Date</label>
              <input type="date" className="form-control form-control-sm rounded-0" />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Army Number</label>
              <input type="text" className="form-control form-control-sm rounded-0" placeholder="Search..." />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">RFID Tag ID</label>
              <input type="text" className="form-control form-control-sm rounded-0" placeholder="Search..." />
            </div>
            <div className="col-md-2 d-flex gap-1">
              <button className="btn btn-sm btn-primary rounded-0 w-100"><i className="bi bi-search"></i> Search</button>
              <button className="btn btn-sm btn-outline-secondary rounded-0 w-100">Reset</button>
            </div>
          </div>
        </div>
      </div>

      <div className="card rounded-0 border-0 shadow-sm">
        <div className="card-body p-0">
          <DataTable columns={columns} data={data} exportable={canExport('inventory.audited-files')} searchable={true} />
        </div>
      </div>
    </>
  );
}
