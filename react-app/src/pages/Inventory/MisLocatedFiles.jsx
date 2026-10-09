import React, { useEffect, useState } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { canExport } from '../../utils/permissions';

export default function MisLocatedFiles() {
  const [foundLocation, setFoundLocation] = useState('');
  const [actualLocation, setActualLocation] = useState('');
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
    { name: 'Actual Location', selector: row => row.actualLocation, sortable: true },
    { name: 'Found Location', selector: row => row.currentLocation, sortable: true },
    { name: 'Found Date', selector: row => row.foundDate, sortable: true },
    { name: 'Status', selector: row => row.status, sortable: true, cell: row => <StatusBadge status={row.status} /> },
  ];

  const data = [];

  return (
    <>
      <Breadcrumb items={[{ label: 'Inventory Management', link: '#' }, { label: 'Mis-Located Files' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-arrows-move text-warning me-2"></i> Mis-Located Files</h4>
      </div>

      <div className="row mb-4">
        <div className="col-md-4"><div className="card bg-warning text-dark rounded-0 shadow-sm"><div className="card-body text-center"><h6>Total Mis-Located Files</h6><h3>0</h3></div></div></div>
        <div className="col-md-4"><div className="card bg-danger text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>High Priority</h6><h3>0</h3></div></div></div>
        <div className="col-md-4"><div className="card bg-info text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Recently Found (24h)</h6><h3>0</h3></div></div></div>
      </div>

      <div className="card rounded-0 border-0 shadow-sm mb-4">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-funnel me-2"></i> Search & Filters</div>
        <div className="card-body bg-light">
          <div className="row g-2 align-items-end">
            <div className="col-md-3">
              <label className="form-label fw-bold small">Found Location (Current)</label>
              <SearchableSelect
                value={foundLocation}
                options={locationOptions}
                placeholder="All"
                onChange={(val) => setFoundLocation(val)}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label fw-bold small">Actual Location (Expected)</label>
              <SearchableSelect
                value={actualLocation}
                options={locationOptions}
                placeholder="All"
                onChange={(val) => setActualLocation(val)}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label fw-bold small">RFID Tag ID</label>
              <input type="text" className="form-control form-control-sm rounded-0" placeholder="Search..." />
            </div>
            <div className="col-md-3 d-flex gap-1">
              <button className="btn btn-sm btn-primary rounded-0 w-100"><i className="bi bi-search"></i> Search</button>
              <button className="btn btn-sm btn-outline-secondary rounded-0 w-100">Reset</button>
            </div>
          </div>
        </div>
      </div>

      <div className="card rounded-0 border-0 shadow-sm">
        <div className="card-body p-0">
          <DataTable columns={columns} data={data} exportable={canExport('inventory.mis-located')} searchable={true} />
        </div>
      </div>
    </>
  );
}
