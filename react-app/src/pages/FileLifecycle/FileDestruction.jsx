import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { buildApproverOptions } from '../../utils/approverUtils';
import { toLocalDateInputValue, toLocalIsoDateTime } from '../../utils/dateTimeUtils';
import { useDesktopReader } from '../../hooks/useDesktopReader';
import { canExport } from '../../utils/permissions';

export default function FileDestruction() {
  const { register, handleSubmit, reset, formState: { errors } } = useForm();
  const [fileDetails, setFileDetails] = useState(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [formDataToSubmit, setFormDataToSubmit] = useState(null);
  const [history, setHistory] = useState([]);
  const [search, setSearch] = useState({ fileNumber: '', armyNumber: '', rfidTagId: '', location: '' });

  const handleDesktopTagScan = useCallback((scannedTagId) => {
    if (!scannedTagId) return;
    setSearch((prev) => ({ ...prev, rfidTagId: scannedTagId }));
  }, []);

  useDesktopReader(handleDesktopTagScan);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [locationOptions, setLocationOptions] = useState([]);
  const [admins, setAdmins] = useState([]);

  useEffect(() => {
    api.masters.locations.list({ take: 2000 }).then(res => {
      const data = Array.isArray(res) ? res : (res?.data ?? []);
      setLocationOptions(data.map(r => ({ value: r.locationCode ?? r.LocationCode, label: r.locationName ?? r.LocationName })));
    }).catch(() => {});

    const loadAdmins = async () => {
      try {
        const userList = await api.users.list({ take: 2000 });
        setAdmins(buildApproverOptions(userList));
      } catch (err) {
        console.error("Failed to load admins:", err);
      }
    };
    loadAdmins();
  }, []);

  const loadHistory = async () => {
    try {
      const rows = await api.lifecycle.destructions.list({ take: 100 });
      setHistory(Array.isArray(rows) ? rows : []);
    } catch {
      setHistory([]);
    }
  };

  React.useEffect(() => {
    loadHistory();
  }, []);

  const handleSearch = async () => {
    try {
      setErrorMsg('');
      const rows = await api.lifecycle.search({
        fileNumber: search.fileNumber,
        armyNumber: search.armyNumber,
        rfidTagId: search.rfidTagId,
        location: search.location,
        take: 1
      });
      const file = Array.isArray(rows) ? rows[0] : null;
      if (!file) {
        setFileDetails(null);
        setErrorMsg('No file found for destruction criteria.');
        return;
      }

      setFileDetails({
        fileNumber: file.fileNumber ?? file.FileNumber,
        armyNumber: file.armyNumber ?? file.ArmyNumber,
        srName: file.srName ?? file.SrName,
        rfid: file.rfidTagId ?? file.RfidTagId,
        location: file.locationCode ?? file.LocationCode,
        status: file.status ?? file.Status
      });
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to search file.');
    }
  };

  const onPreSubmit = (data) => {
    setFormDataToSubmit(data);
    setShowConfirmModal(true);
  };

  const confirmDestruction = async () => {
    if (!formDataToSubmit || !fileDetails) return;
    try {
      setErrorMsg('');
      const currentUser = JSON.parse(localStorage.getItem('ftims_user') || '{}');
      const requester = currentUser.username ?? currentUser.Username ?? 'Unknown';

      const payload = {
        FileNumber: fileDetails.fileNumber,
        ArmyNumber: fileDetails.armyNumber,
        Rfid: fileDetails.rfid,
        DestructionDate: formDataToSubmit.destructionDate,
        ApprovedBy: formDataToSubmit.approvedBy,
        Reason: formDataToSubmit.reason,
        Remarks: formDataToSubmit.remarks
      };

      await api.approvalRequests.create({
        RequestType: 'Destruction',
        FileNumber: fileDetails.fileNumber,
        ArmyNumber: fileDetails.armyNumber,
        RequestedBy: requester,
        TargetAdmin: formDataToSubmit.approvedBy,
        Status: 'Pending',
        PayloadJson: JSON.stringify(payload),
        RequestDate: toLocalIsoDateTime()
      });

      setSuccessMsg('Approval request submitted successfully.');
      setShowConfirmModal(false);
      setFileDetails(null);
      reset();
      loadHistory();
      setTimeout(() => setSuccessMsg(''), 2500);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to submit destruction request.');
    }
  };

  const handleView = (row) => {
    setSelectedFile(row);
    setShowDetailsModal(true);
  };

  const columns = [
    { name: 'Army Number', selector: row => row.armyNumber || row.fileNumber, sortable: true },
    { name: 'RFID Tag ID', selector: row => row.rfid, sortable: true, cell: row => <span className="font-monospace small text-muted">{row.rfid}</span> },
    { name: 'Destruction Date', selector: row => row.date, sortable: true },
    { name: 'Approved By', selector: row => row.approvedBy, sortable: true },
    { name: 'Remarks', selector: row => row.remarks, sortable: true, wrap: true },
    { name: 'Status', selector: row => row.status, sortable: true, cell: row => <StatusBadge status={row.status} /> },
    { name: 'Action', cell: row => <button className="btn btn-sm btn-outline-primary py-1 px-2" title="View Details" onClick={() => handleView(row)}><i className="bi bi-eye"></i></button>, ignoreRowClick: true, button: true }
  ];

  const data = useMemo(() => history.map((row) => ({
    fileNumber: row.fileNumber ?? row.FileNumber,
    armyNumber: row.armyNumber ?? row.ArmyNumber,
    rfid: row.rfidTagId ?? row.RfidTagId,
    date: row.destructionDate ?? row.DestructionDate,
    approvedBy: row.approvedBy ?? row.ApprovedBy,
    remarks: row.remarks ?? row.Remarks,
    status: row.status ?? row.Status
  })), [history]);

  return (
    <>
      <Breadcrumb items={[{ label: 'Circulation', link: '#' }, { label: 'File Destruction' }]} />
      
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-fire text-danger me-2"></i> File Destruction Registry</h4>
        <p className="text-muted small mb-0">Record and verify physical file shredding or disposal under military retention policy approvals.</p>
      </div>

      {successMsg && <p className="small mb-2 text-success"><i className="bi bi-check-circle-fill me-1"></i>{successMsg}</p>}
      {errorMsg && <p className="small mb-2 text-danger"><i className="bi bi-exclamation-circle-fill me-1"></i>{errorMsg}</p>}
      {infoMsg && <p className="small mb-2 text-primary"><i className="bi bi-info-circle-fill me-1"></i>{infoMsg}</p>}

      <div className="row mb-4">
        {/* DESTRUCTION SEARCH PANEL */}
        <div className="col-md-12">
          <div className="card border-0 shadow-sm border-top border-4 border-danger" style={{ borderRadius: '16px' }}>
            <div className="card-body p-4">
              <h6 className="fw-bold mb-3 text-uppercase text-danger" style={{ fontSize: '12px', letterSpacing: '0.5px' }}>
                <i className="bi bi-search me-2"></i> Search File for Destruction
              </h6>
              <div className="row g-3 align-items-end">
                <div className="col-md-3">
                  <label className="form-label fw-bold small">Army Number</label>
                  <input type="text" className="form-control" placeholder="e.g. AR-1002" value={search.armyNumber} onChange={(e) => setSearch((prev) => ({ ...prev, armyNumber: e.target.value }))} />
                </div>
                <div className="col-md-3">
                  <label className="form-label fw-bold small">RFID Tag ID</label>
                  <input type="text" className="form-control" placeholder="EPC tag ID..." value={search.rfidTagId} onChange={(e) => setSearch((prev) => ({ ...prev, rfidTagId: e.target.value }))} />
                </div>
                <div className="col-md-3">
                  <label className="form-label fw-bold small">Location</label>
                  <SearchableSelect
                    value={search.location}
                    options={locationOptions}
                    placeholder="All Locations"
                    onChange={(val) => setSearch(prev => ({ ...prev, location: val }))}
                  />
                </div>
                <div className="col-md-3 d-flex gap-2">
                  <button className="btn btn-danger w-100 fw-bold" onClick={handleSearch}><i className="bi bi-search me-1"></i> Search</button>
                  <button className="btn btn-outline-secondary w-100" onClick={() => { setFileDetails(null); setSearch({ fileNumber: '', armyNumber: '', rfidTagId: '', location: '' }); }}>Reset</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {fileDetails && (
        <div className="row mb-4">
          {/* FILE DETAILS PANEL */}
          <div className="col-md-4 mb-4 mb-md-0">
            <div className="card border-0 shadow-sm h-100 border-top border-4 border-dark" style={{ borderRadius: '16px' }}>
              <div className="card-header bg-transparent fw-bold py-3 px-4"><i className="bi bi-file-earmark-text me-2"></i> File Information</div>
              <div className="card-body bg-light bg-opacity-25 px-4 py-3">
                <table className="table table-sm table-borderless mb-0 align-middle">
                  <tbody>
                    <tr><td className="text-muted w-50 py-2">Army Number</td><td className="fw-bold text-danger py-2">{fileDetails.fileNumber}</td></tr>
                    <tr><td className="text-muted py-2">Army Number</td><td className="fw-bold text-dark py-2">{fileDetails.armyNumber}</td></tr>
                    <tr><td className="text-muted py-2">SR Name</td><td className="text-dark py-2">{fileDetails.srName}</td></tr>
                    <tr><td className="text-muted py-2">RFID Tag ID</td><td className="font-monospace small py-2">{fileDetails.rfid}</td></tr>
                    <tr><td className="text-muted py-2">Location</td><td className="text-dark py-2">{fileDetails.location}</td></tr>
                    <tr><td className="text-muted py-2">Status</td><td className="py-2"><StatusBadge status={fileDetails.status} /></td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* DESTRUCTION FORM */}
          <div className="col-md-8">
            <div className="card border-0 shadow-sm h-100 border-top border-4 border-danger" style={{ borderRadius: '16px' }}>
              <div className="card-header bg-transparent fw-bold py-3 text-danger px-4"><i className="bi bi-trash-fill me-2"></i> Process Destruction</div>
              <div className="card-body p-4">
                <form onSubmit={handleSubmit(onPreSubmit)}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label fw-bold small text-danger">Destruction Date <span className="text-danger">*</span></label>
                      <input type="date" className={`form-control ${errors.destructionDate ? 'is-invalid' : ''}`} defaultValue={toLocalDateInputValue()} {...register('destructionDate', { required: true })} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-bold small text-danger">Approved By <span className="text-danger">*</span></label>
                      <select className={`form-select rounded-0 ${errors.approvedBy ? 'is-invalid' : ''}`} {...register('approvedBy', { required: true })}>
                        <option value="">Select Admin</option>
                        {admins.map((admin) => (
                          <option key={admin.value} value={admin.value}>{admin.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-12">
                      <label className="form-label fw-bold small text-danger">Destruction Reason <span className="text-danger">*</span></label>
                      <select className={`form-select ${errors.reason ? 'is-invalid' : ''}`} {...register('reason', { required: true })}>
                        <option value="">Select Reason</option>
                        <option value="Retention Period Expired">Retention Period Expired</option>
                        <option value="Court Order">Court Order</option>
                        <option value="Damaged/Unreadable">Damaged/Unreadable/Re-registered</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div className="col-md-12">
                      <label className="form-label fw-bold small">Destruction Remarks</label>
                      <textarea className="form-control" rows="3" placeholder="Disposal remarks..." {...register('remarks')}></textarea>
                    </div>
                    <div className="col-md-12 d-flex justify-content-end gap-2 pt-2">
                      <button type="button" className="btn btn-outline-secondary px-4" onClick={() => { reset(); setFileDetails(null); }}>Cancel</button>
                      <button type="submit" className="btn btn-danger px-4 fw-bold"><i className="bi bi-exclamation-triangle-fill me-2"></i> Mark As Destroyed</button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DESTROYED FILES HISTORY SECTION */}
      <div className="card border-0 shadow-sm mt-4">
        <div className="card-header bg-transparent fw-bold py-3 px-4"><i className="bi bi-clock-history me-2 text-danger"></i> Destroyed Files Log History</div>
        <div className="card-body p-0">
          <DataTable columns={columns} data={data} exportable={canExport('lifecycle-management.file-destruction')} searchable={true} />
        </div>
      </div>

      {/* CONFIRMATION DIALOG MODAL */}
      {showConfirmModal && (
        <>
          <div className="modal-backdrop fade show" style={{ backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)' }}></div>
          <div className="modal fade show d-block" tabIndex="-1">
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content border-0 border-top border-4 border-danger shadow">
                <div className="modal-body text-center p-5">
                  <div className="rounded-circle bg-danger bg-opacity-10 text-danger d-inline-flex align-items-center justify-content-center mb-3" style={{ width: '64px', height: '64px' }}>
                    <i className="bi bi-exclamation-octagon-fill" style={{ fontSize: '2rem' }}></i>
                  </div>
                  <h4 className="fw-bold mb-3" style={{ fontFamily: 'Rajdhani' }}>CONFIRM FILE DESTRUCTION</h4>
                  <p className="text-muted mb-4 small" style={{ fontSize: '13.5px' }}>
                    Are you sure you want to permanently mark this record as <strong>DESTROYED</strong>? The RFID mapping tag will be de-allocated, and active file status will terminate. This audit process is irreversible.
                  </p>
                  <div className="d-flex justify-content-center gap-2">
                    <button className="btn btn-outline-secondary px-4" onClick={() => setShowConfirmModal(false)}>Cancel</button>
                    <button className="btn btn-danger px-4 fw-bold" onClick={confirmDestruction}>Yes, Destroy File</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* DETAILS VIEW MODAL */}
      {showDetailsModal && (
        <>
          <div className="modal-backdrop fade show" style={{ backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)' }}></div>
          <div className="modal fade show d-block" tabIndex="-1">
            <div className="modal-dialog modal-lg modal-dialog-centered">
              <div className="modal-content border-0 shadow">
                <div className="modal-header py-3 px-4" style={{ borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
                  <h5 className="modal-title fw-bold text-dark" style={{ fontFamily: 'Rajdhani', fontSize: '20px' }}>
                    <i className="bi bi-file-text me-2 text-primary"></i> FILE LIFECYCLE DESTRUCTION REPORT
                  </h5>
                  <button type="button" className="btn-close" onClick={() => setShowDetailsModal(false)}></button>
                </div>
                <div className="modal-body p-4 bg-light bg-opacity-50">
                  <div className="row g-4">
                    <div className="col-md-6">
                      <h6 className="fw-bold border-bottom pb-2 text-uppercase" style={{ fontSize: '12px', letterSpacing: '0.5px' }}>
                        File & RFID Specifications
                      </h6>
                      <table className="table table-sm table-borderless mb-0">
                        <tbody>
                          <tr><td className="text-muted w-50 py-1">File Number:</td><td className="fw-bold text-dark py-1">{selectedFile?.fileNumber}</td></tr>
                          <tr><td className="text-muted py-1">Army Number:</td><td className="text-dark py-1">{selectedFile?.armyNumber}</td></tr>
                          <tr><td className="text-muted py-1">RFID Tag:</td><td className="font-monospace small text-dark py-1">{selectedFile?.rfid}</td></tr>
                          <tr><td className="text-muted py-1">Current Status:</td><td className="py-1"><span className="badge bg-dark text-white px-2 py-1">{selectedFile?.status}</span></td></tr>
                        </tbody>
                      </table>
                    </div>
                    <div className="col-md-6">
                      <h6 className="fw-bold border-bottom pb-2 text-danger text-uppercase" style={{ fontSize: '12px', letterSpacing: '0.5px' }}>
                        Destruction Approval Audit
                      </h6>
                      <table className="table table-sm table-borderless mb-0">
                        <tbody>
                          <tr><td className="text-muted w-50 py-1">Destruction Date:</td><td className="text-danger fw-bold py-1">{selectedFile?.date}</td></tr>
                          <tr><td className="text-muted py-1">Approved By:</td><td className="text-dark py-1">{selectedFile?.approvedBy}</td></tr>
                          <tr><td className="text-muted py-1">Audit Remarks:</td><td className="small text-dark py-1">{selectedFile?.remarks}</td></tr>
                        </tbody>
                      </table>
                    </div>
                    <div className="col-md-12">
                      <div className="border border-dashed rounded p-3 bg-white text-muted small">
                        <h6 className="fw-bold text-dark mb-1 small"><i className="bi bi-info-circle-fill me-1 text-primary"></i> Legal Compliance Registry Notice</h6>
                        Record physically shredded under supervision of the approving officer on {selectedFile?.date}. Digital metadata history logs are retained indefinitely for military record security audits in accordance with Ministry of Defence records archiving guidelines.
                      </div>
                    </div>
                  </div>
                </div>
                <div className="modal-footer border-top-0 py-3 px-4 d-flex justify-content-end gap-2">
                  <button className="btn btn-outline-secondary px-3" onClick={() => setShowDetailsModal(false)}>Close</button>
                  <button className="btn btn-primary px-3" onClick={() => { setInfoMsg('Sending destruction certificate to print queue...'); setTimeout(() => setInfoMsg(''), 2500); }}><i className="bi bi-printer me-2"></i> Print Destruction Certificate</button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
