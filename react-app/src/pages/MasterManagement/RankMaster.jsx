import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/dateTimeUtils';
import { canExport } from '../../utils/permissions';

export default function RankMaster() {
  const { register, handleSubmit, reset, formState: { errors } } = useForm();
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedRow, setSelectedRow] = useState(null);
  const [data, setData] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');

  const loadRanks = async () => {
    const rawRes = await api.masters.ranks.list();
    const rows = Array.isArray(rawRes) ? rawRes : (rawRes?.data ?? []);
    setData(rows.map((row) => ({
      id: row.id ?? row.Id,
      code: row.rankCode ?? row.RankCode,
      name: row.rankName ?? row.RankName,
      status: row.status ?? row.Status,
      createdBy: row.createdBy ?? row.CreatedBy ?? row.created_by ?? 'Admin Officer',
      createdOn: row.createdAt ?? row.CreatedAt ?? row.createdDate ?? row.CreatedDate ?? row.created_at
    })));
  };

  useEffect(() => {
    loadRanks().catch(() => setErrorMsg('Unable to load ranks from backend.'));
  }, []);

  const onSubmit = async (data) => {
    await api.masters.ranks.create({
      rankCode: data.code,
      rankName: data.name,
      status: data.status
    });
    await loadRanks();
    reset();
  };

  const columns = [
    { name: 'Rank Code', selector: row => row.code, sortable: true },
    { name: 'Rank Name', selector: row => row.name, sortable: true },
    { name: 'Status', selector: row => row.status, sortable: true, cell: row => <StatusBadge status={row.status} /> },
    { name: 'Created By', selector: row => row.createdBy || 'Admin Officer', sortable: true },
    { name: 'Created On', selector: row => formatDateTime(row.createdOn), sortable: true },
    {
      name: 'Action',
      cell: row => (
        <div className="d-flex gap-1">
          <button className="btn btn-sm btn-outline-warning py-0 px-1" onClick={() => { setSelectedRow(row); setShowEditModal(true); }}><i className="bi bi-pencil"></i></button>
          <button className="btn btn-sm btn-outline-danger py-0 px-1" onClick={() => { setSelectedRow(row); setShowDeleteModal(true); }}><i className="bi bi-trash"></i></button>
        </div>
      ),
      ignoreRowClick: true,
      button: true,
    }
  ];

  return (
    <>
      <Breadcrumb items={[{ label: 'Master Management', link: '#' }, { label: 'Rank Master' }]} />
      <div className="page-title-box">
        <h4><i className="bi bi-star-fill me-2"></i> Rank Master</h4>
      </div>

      {errorMsg && <p className="small mb-2 text-danger"><i className="bi bi-exclamation-circle-fill me-1"></i>{errorMsg}</p>}

      <div className="row">
        {/* Left Column: Form */}
        <div className="col-md-4 mb-4">
          <div className="card rounded-0 border-0 shadow-sm">
            <div className="card-header bg-white fw-bold py-3"><i className="bi bi-plus-circle me-2"></i> Add New Rank</div>
            <div className="card-body bg-light">
              <form onSubmit={handleSubmit(onSubmit)}>
                <div className="mb-3">
                  <label className="form-label fw-bold small">Rank Code <span className="text-danger">*</span></label>
                  <input type="text" className={`form-control rounded-0 ${errors.code ? 'is-invalid' : ''}`} {...register("code", { required: true })} placeholder="e.g. R-01" />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-bold small">Rank Name <span className="text-danger">*</span></label>
                  <input type="text" className={`form-control rounded-0 ${errors.name ? 'is-invalid' : ''}`} {...register("name", { required: true })} placeholder="e.g. Colonel" />
                </div>
                <div className="mb-4">
                  <label className="form-label fw-bold small">Status <span className="text-danger">*</span></label>
                  <select className="form-select rounded-0" {...register("status")} defaultValue="Active">
                    <option>Active</option>
                    <option>Inactive</option>
                  </select>
                </div>
                <div className="d-flex gap-2">
                  <button type="submit" className="btn btn-primary rounded-0 w-100"><i className="bi bi-save me-2"></i> Save</button>
                  <button type="button" className="btn btn-outline-secondary rounded-0 w-100" onClick={() => reset()}>Reset</button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* Right Column: Data Table */}
        <div className="col-md-8 mb-4">
          <div className="search-panel mb-3 p-3 bg-white border">
            <div className="row g-2 align-items-end">
              <div className="col-md-4">
                <label className="form-label fw-bold small">Rank Code</label>
                <input type="text" className="form-control form-control-sm rounded-0" placeholder="Search Code..." />
              </div>
              <div className="col-md-4">
                <label className="form-label fw-bold small">Rank Name</label>
                <input type="text" className="form-control form-control-sm rounded-0" placeholder="Search Name..." />
              </div>
              <div className="col-md-3">
                <label className="form-label fw-bold small">Status</label>
                <select className="form-select form-select-sm rounded-0">
                  <option value="">All</option><option>Active</option><option>Inactive</option>
                </select>
              </div>
              <div className="col-md-1">
                <button className="btn btn-sm btn-primary rounded-0 w-100"><i className="bi bi-search"></i></button>
              </div>
            </div>
          </div>
          <DataTable columns={columns} data={data} exportable={canExport('master-management.rank-master')} searchable={true} />
        </div>
      </div>

      {/* Edit Modal */}
      {showEditModal && (
        <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(3px)' }}>
          <div className="modal-dialog modal-lg modal-dialog-centered" style={{ maxWidth: '650px' }}>
            <div className="modal-content rounded-3 shadow-lg border-0">
              <div className="modal-header bg-primary text-white py-3 px-4">
                <h5 className="modal-title fw-bold"><i className="bi bi-pencil-square me-2"></i>Edit Rank</h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setShowEditModal(false)}></button>
              </div>
              <div className="modal-body bg-light p-4">
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label fw-bold small">Rank Code (Read Only)</label>
                    <input type="text" className="form-control rounded-0 bg-secondary-subtle" defaultValue={selectedRow?.code} readOnly />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-bold small">Rank Name</label>
                    <input type="text" className="form-control rounded-0" value={selectedRow?.name || ''} onChange={(e) => setSelectedRow({ ...selectedRow, name: e.target.value })} />
                  </div>
                  <div className="col-md-12">
                    <label className="form-label fw-bold small">Status</label>
                    <select className="form-select rounded-0" value={selectedRow?.status || ''} onChange={(e) => setSelectedRow({ ...selectedRow, status: e.target.value })}>
                      <option>Active</option><option>Inactive</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="modal-footer bg-white py-3 px-4">
                <button type="button" className="btn btn-outline-secondary rounded-2 px-4 fw-bold" onClick={() => setShowEditModal(false)}>Cancel</button>
                <button type="button" className="btn btn-primary rounded-2 px-4 fw-bold" onClick={async () => {
                  await api.masters.ranks.update(selectedRow.id, {
                    rankName: selectedRow.name,
                    status: selectedRow.status
                  });
                  await loadRanks();
                  setShowEditModal(false);
                }}><i className="bi bi-check-lg me-1"></i>Update Rank</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {showDeleteModal && (
        <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content rounded-0 border-top border-4 border-danger">
              <div className="modal-body text-center p-4">
                <i className="bi bi-exclamation-triangle-fill text-danger mb-3" style={{ fontSize: '3rem' }}></i>
                <h5 className="fw-bold">Delete Record?</h5>
                <p className="text-muted mb-4">Are you sure you want to delete {selectedRow?.code}?</p>
                <div className="d-flex justify-content-center gap-2">
                  <button type="button" className="btn btn-outline-secondary rounded-0 px-4" onClick={() => setShowDeleteModal(false)}>Cancel</button>
                  <button type="button" className="btn btn-danger rounded-0 px-4" onClick={async () => {
                    await api.masters.ranks.remove(selectedRow.id);
                    await loadRanks();
                    setShowDeleteModal(false);
                  }}>Yes, Delete</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
