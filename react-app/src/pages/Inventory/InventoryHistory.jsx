import React, { useEffect, useState } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { canExport } from '../../utils/permissions';

export default function InventoryHistory() {
  const [locationFilter, setLocationFilter] = useState('');
  const [locationOptions, setLocationOptions] = useState([]);

  useEffect(() => {
    api.masters.locations.list({ take: 2000 }).then(res => {
      const data = Array.isArray(res) ? res : (res?.data ?? []);
      setLocationOptions(data.map(r => ({ value: r.locationCode ?? r.LocationCode, label: r.locationName ?? r.LocationName })));
    }).catch(() => {});
  }, []);

  const columns = [
    { name: 'Inv ID', selector: row => row.id, sortable: true, width: '100px' },
    { name: 'Location', selector: row => row.location, sortable: true },
    { name: 'Type', selector: row => row.type, sortable: true },
    { name: 'Start Time', selector: row => row.start, sortable: true },
    { name: 'End Time', selector: row => row.end, sortable: true },
    { name: 'Total Tags', selector: row => row.total, sortable: true },
    { name: 'Audited', selector: row => row.audited, sortable: true, cell: row => <span className="text-success fw-bold">{row.audited}</span> },
    { name: 'Missing', selector: row => row.missing, sortable: true, cell: row => <span className="text-danger fw-bold">{row.missing}</span> },
    { name: 'Mis-Located', selector: row => row.mislocated, sortable: true, cell: row => <span className="text-warning fw-bold">{row.mislocated}</span> },
    { name: 'Conducted By', selector: row => row.user, sortable: true },
  ];

  const data = [];

  return (
    <>
      <Breadcrumb items={[{ label: 'Inventory Management', link: '#' }, { label: 'Inventory History' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-clock-history me-2"></i> Inventory History Logs</h4>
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
                placeholder="All"
                onChange={(val) => setLocationFilter(val)}
              />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Inventory Type</label>
              <select className="form-select form-select-sm rounded-0"><option value="">All</option><option>Full</option><option>Partial</option></select>
            </div>
            <div className="col-md-3">
              <label className="form-label fw-bold small">Inventory Date (From - To)</label>
              <div className="d-flex gap-1">
                <input type="date" className="form-control form-control-sm rounded-0" />
                <input type="date" className="form-control form-control-sm rounded-0" />
              </div>
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Conducted By</label>
              <select className="form-select form-select-sm rounded-0"><option value="">All Users</option><option>Admin</option></select>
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
          <DataTable columns={columns} data={data} exportable={canExport('inventory.history')} searchable={true} />
        </div>
      </div>
    </>
  );
}
