import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import SearchableSelect from '../../components/SearchableSelect';
import KpiCard from '../../components/KpiCard';
import { api } from '../../services/api';
import { buildApproverOptions } from '../../utils/approverUtils';
import { toLocalIsoDateTime, formatDateTime } from '../../utils/dateTimeUtils';
import { useDesktopReader } from '../../hooks/useDesktopReader';
import { canExport } from '../../utils/permissions';

export default function FileRenewal() {
  const { register, handleSubmit, reset, formState: { errors } } = useForm();
  const [fileDetails, setFileDetails] = useState(null);
  const [history, setHistory] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [search, setSearch] = useState({ fileNumber: '', rfidTagId: '' });

  const handleDesktopTagScan = useCallback((scannedTagId) => {
    if (!scannedTagId) return;
    setSearch((prev) => ({ ...prev, rfidTagId: scannedTagId }));
  }, []);

  useDesktopReader(handleDesktopTagScan);
  const [admins, setAdmins] = useState([]);

  const loadHistory = async () => {
    try {
      const rows = await api.lifecycle.renewals.list({ take: 500000 });
      setHistory(Array.isArray(rows) ? rows : []);
    } catch {
      setHistory([]);
    }
  };

  useEffect(() => {
    loadHistory();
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

  const loadFileCirculationDetails = async (file) => {
    let currentHolder = '-';
    let holderArmyNumber = '-';
    let holderDepartment = '-';
    let holderContact = '-';
    let issueDate = file.createdOn ?? file.CreatedOn;
    let dueDate = file.createdOn ?? file.CreatedOn;

    try {
      const historyRows = await api.circulation.history({ search: file.fileNumber ?? file.FileNumber ?? file.armyNumber ?? file.ArmyNumber });
      const fileHistory = Array.isArray(historyRows) 
        ? historyRows.filter(r => (r.fileNumber ?? r.FileNumber ?? r.armyNumber ?? r.ArmyNumber) === (file.fileNumber ?? file.FileNumber ?? file.armyNumber ?? file.ArmyNumber))
        : [];

      if (fileHistory.length > 0) {
        const sorted = fileHistory.sort((a, b) => {
          const idA = a.id ?? a.Id ?? 0;
          const idB = b.id ?? b.Id ?? 0;
          return idB - idA;
        });
        const latestTx = sorted[0];
        const actionType = latestTx.actionType ?? latestTx.ActionType;
        
        if (actionType === 'Issued') {
          currentHolder = `${latestTx.personName ?? latestTx.PersonName} (${latestTx.rankName ?? latestTx.RankName ?? ''})`;
          holderArmyNumber = latestTx.personArmyNumber ?? latestTx.PersonArmyNumber ?? '-';
          holderDepartment = latestTx.department ?? latestTx.Department ?? '-';
          holderContact = latestTx.contactNumber ?? latestTx.ContactNumber ?? '-';
          issueDate = latestTx.transactionDate ?? latestTx.TransactionDate ?? issueDate;
          dueDate = latestTx.expectedReturnDate ?? latestTx.ExpectedReturnDate ?? dueDate;
        }
      }
    } catch (e) {
      console.error(e);
    }

    setFileDetails({
      fileNumber: file.fileNumber ?? file.FileNumber,
      armyNumber: file.armyNumber ?? file.ArmyNumber,
      rank: file.rankName ?? file.RankName,
      name: file.srName ?? file.SrName,
      rfid: file.rfidTagId ?? file.RfidTagId,
      location: file.locationCode ?? file.LocationCode,
      currentHolder,
      holderArmyNumber,
      holderDepartment,
      holderContact,
      issueDate,
      dueDate,
      status: file.status ?? file.Status
    });
  };

  const handleSearch = async () => {
    if (!search.fileNumber.trim()) {
      setErrorMsg('Please enter an Army Number.');
      return;
    }
    try {
      setErrorMsg('');
      const rows = await api.lifecycle.search({ search: search.fileNumber.trim(), take: 50 });
      const file = Array.isArray(rows)
        ? rows.find(r => 
            String(r.armyNumber ?? r.ArmyNumber ?? r.fileNumber ?? r.FileNumber ?? '').toLowerCase() === search.fileNumber.trim().toLowerCase()
          )
        : null;

      if (!file) {
        setFileDetails(null);
        setErrorMsg('No file found with the specified Army Number.');
        return;
      }

      await loadFileCirculationDetails(file);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to search file.');
    }
  };

  useEffect(() => {
    if (!search.rfidTagId.trim()) return;

    const timer = setTimeout(() => {
      const performTagSearch = async () => {
        try {
          setErrorMsg('');
          const rows = await api.lifecycle.search({ search: search.rfidTagId.trim(), take: 50 });
          const file = Array.isArray(rows)
            ? rows.find(r => 
                String(r.rfidTagId ?? r.RfidTagId ?? '').toLowerCase() === search.rfidTagId.trim().toLowerCase() ||
                String(r.epcNumber ?? r.EpcNumber ?? '').toLowerCase() === search.rfidTagId.trim().toLowerCase()
              )
            : null;

          if (!file) {
            setFileDetails(null);
            setErrorMsg('No file found with the specified Tag ID.');
            return;
          }

          await loadFileCirculationDetails(file);
          setSearch(prev => ({ ...prev, rfidTagId: '' }));
        } catch (error) {
          setErrorMsg(error?.response?.data?.message || 'Unable to search file by Tag ID.');
        }
      };
      performTagSearch();
    }, 350);

    return () => clearTimeout(timer);
  }, [search.rfidTagId]);

  const onSubmit = async (data) => {
    try {
      setErrorMsg('');
      const currentUser = JSON.parse(localStorage.getItem('ftims_user') || '{}');
      const requester = currentUser.username ?? currentUser.Username ?? 'Unknown';

      const payload = {
        FileNumber: fileDetails.fileNumber,
        ArmyNumber: fileDetails.armyNumber,
        RenewalDate: data.renewalDate,
        ApprovedBy: data.approvedBy,
        RenewalCount: Number(data.renewalCount || 1),
        Reason: data.reason,
        Remarks: data.remarks
      };

      await api.approvalRequests.create({
        RequestType: 'Renewal',
        FileNumber: fileDetails.fileNumber,
        ArmyNumber: fileDetails.armyNumber,
        RequestedBy: requester,
        TargetAdmin: data.approvedBy,
        Status: 'Pending',
        PayloadJson: JSON.stringify(payload),
        RequestDate: toLocalIsoDateTime()
      });

      setSuccessMsg('Approval request submitted successfully.');
      reset();
      setFileDetails(null);
      loadHistory();
      setTimeout(() => setSuccessMsg(''), 2500);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to submit renewal request.');
    }
  };

  const columns = [
    { name: 'Army Number', selector: row => row.armyNumber || row.fileNumber, sortable: true },
    { name: 'Orig. Issue Date', selector: row => row.issueDate, sortable: true },
    { name: 'Renewal Date', selector: row => row.renewalDate, sortable: true },
    { name: 'Approved By', selector: row => row.approvedBy, sortable: true },
    { name: 'Renewal Count', selector: row => row.count, sortable: true, cell: row => <span className="badge bg-secondary">{row.count}</span> },
    { name: 'Remarks', selector: row => row.remarks, sortable: true, wrap: true }
  ];

  const data = useMemo(() => history.map((row) => ({
    fileNumber: row.fileNumber ?? row.FileNumber,
    armyNumber: row.armyNumber ?? row.ArmyNumber ?? row.fileNumber ?? row.FileNumber,
    issueDate: formatDateTime(row.createdAt ?? row.CreatedAt),
    renewalDate: formatDateTime(row.renewalDate ?? row.RenewalDate),
    approvedBy: row.approvedBy ?? row.ApprovedBy ?? '-',
    count: row.renewalCount ?? row.RenewalCount ?? 1,
    remarks: row.remarks ?? row.Remarks ?? '-'
  })), [history]);

  const renewalMetrics = useMemo(() => {
    const totalCount = history.length;
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const renewedThisMonth = history.filter((row) => {
      const dtStr = row.renewalDate ?? row.RenewalDate ?? row.createdAt ?? row.CreatedAt;
      if (!dtStr) return false;
      const dt = new Date(dtStr);
      return !isNaN(dt.getTime()) && dt.getMonth() === currentMonth && dt.getFullYear() === currentYear;
    }).length;

    const activeExtensions = history.filter(r => String(r.status ?? r.Status ?? '').toLowerCase() !== 'rejected').length;

    return {
      totalCount,
      renewedThisMonth,
      activeExtensions
    };
  }, [history]);

  return (
    <>
      <Breadcrumb items={[{ label: 'Circulation', link: '#' }, { label: 'File Renewal' }]} />
      
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-calendar-plus me-2 text-primary"></i> File Renewal Registry</h4>
        <p className="text-muted small mb-0">Track due dates, process duration extensions, and maintain compliance auditing logs.</p>
      </div>

      {successMsg && <div className="alert alert-success rounded-0 border-0 border-start border-4 border-success">{successMsg}</div>}
      {errorMsg && <div className="alert alert-danger rounded-0 border-0 border-start border-4 border-danger">{errorMsg}</div>}

      {/* DYNAMIC SUMMARY KPI CARDS */}
      <div className="row mb-4">
        <div className="col-md-6 col-lg-4 mb-3">
          <KpiCard
            title="Total Renewal Records"
            value={renewalMetrics.totalCount}
            iconClass="bi bi-calendar-check"
            colorClass="primary"
          />
        </div>
        <div className="col-md-6 col-lg-4 mb-3">
          <KpiCard
            title="Renewed (This Month)"
            value={renewalMetrics.renewedThisMonth}
            iconClass="bi bi-arrow-repeat"
            colorClass="success"
          />
        </div>
        <div className="col-md-6 col-lg-4 mb-3">
          <KpiCard
            title="Active Extensions"
            value={renewalMetrics.activeExtensions}
            iconClass="bi bi-clock-history"
            colorClass="info"
          />
        </div>
      </div>

      {/* RENEWAL SEARCH PANEL */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body p-4">
          <h6 className="fw-bold mb-3 text-uppercase" style={{ fontSize: '12px', letterSpacing: '0.5px' }}>
            <i className="bi bi-search me-2 text-primary"></i> Search File for Renewal
          </h6>
          <div className="row g-3 align-items-end">
            <div className="col-md-5">
              <label className="form-label fw-bold small">Army Number</label>
              <input 
                type="text" 
                className="form-control rounded-0" 
                placeholder="e.g. F-2026-001" 
                value={search.fileNumber} 
                onChange={(e) => setSearch(prev => ({ ...prev, fileNumber: e.target.value }))} 
              />
            </div>
            <div className="col-md-5">
              <label className="form-label fw-bold small">RFID Tag ID (Auto-Search)</label>
              <input 
                type="text" 
                className="form-control rounded-0" 
                placeholder="Scan RFID Tag / EPC Number..." 
                value={search.rfidTagId} 
                onChange={(e) => setSearch(prev => ({ ...prev, rfidTagId: e.target.value }))} 
              />
            </div>
            <div className="col-md-2 d-flex gap-2">
              <button className="btn btn-primary w-100 fw-bold rounded-0" onClick={handleSearch}><i className="bi bi-search"></i> Search</button>
              <button className="btn btn-outline-secondary w-100 rounded-0" onClick={() => { setFileDetails(null); setSearch({ fileNumber: '', rfidTagId: '' }); }}>Reset</button>
            </div>
          </div>
        </div>
      </div>

      {fileDetails && (
        <div className="row mb-4">
          {/* FILE INFORMATION PANEL */}
          <div className="col-md-5 mb-4 mb-md-0">
            <div className="card border-0 shadow-sm h-100 border-top border-4 border-primary" style={{ borderRadius: '16px' }}>
              <div className="card-header bg-transparent fw-bold py-3 px-4"><i className="bi bi-info-circle me-2 text-primary"></i> File Information</div>
              <div className="card-body bg-light bg-opacity-25 px-4 py-3">
                <table className="table table-sm table-borderless mb-0 align-middle">
                  <tbody>
                    <tr><td className="text-muted w-50 py-2">Army Number</td><td className="fw-bold text-dark py-2">{fileDetails.fileNumber}</td></tr>
                    <tr><td className="text-muted py-2">Army Number</td><td className="fw-bold text-dark py-2">{fileDetails.armyNumber}</td></tr>
                    <tr><td className="text-muted py-2">Rank / Name</td><td className="text-dark py-2">{fileDetails.rank} {fileDetails.name}</td></tr>
                    <tr><td className="text-muted py-2">RFID Tag ID</td><td className="font-monospace small py-2">{fileDetails.rfid}</td></tr>
                    <tr><td className="text-muted py-2">Location</td><td className="text-dark py-2">{fileDetails.location}</td></tr>
                    <tr><td className="text-muted py-2">Current Holder</td><td className="text-dark py-2">{fileDetails.currentHolder}</td></tr>
                    {fileDetails.currentHolder !== '-' && (
                      <>
                        <tr><td className="text-muted py-2">Holder Army Number</td><td className="text-dark py-2">{fileDetails.holderArmyNumber}</td></tr>
                        <tr><td className="text-muted py-2">Department</td><td className="text-dark py-2">{fileDetails.holderDepartment}</td></tr>
                        <tr><td className="text-muted py-2">Contact Number</td><td className="text-dark py-2">{fileDetails.holderContact}</td></tr>
                      </>
                    )}
                    <tr><td className="text-muted py-2">Issue Date</td><td className="text-dark py-2">{fileDetails.issueDate}</td></tr>
                    <tr><td className="text-muted py-2">Due Date</td><td className="text-danger fw-bold py-2">{fileDetails.dueDate}</td></tr>
                    <tr><td className="text-muted py-2">Status</td><td className="py-2"><StatusBadge status={fileDetails.status} /></td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* RENEWAL FORM */}
          <div className="col-md-7">
            <div className="card border-0 shadow-sm h-100 border-top border-4 border-success" style={{ borderRadius: '16px' }}>
              <div className="card-header bg-transparent fw-bold py-3 px-4"><i className="bi bi-pencil-square me-2 text-success"></i> Process Renewal</div>
              <div className="card-body p-4">
                <form onSubmit={handleSubmit(onSubmit)}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label fw-bold small">Original Issue Date</label>
                      <input type="text" className="form-control bg-secondary-subtle opacity-75" defaultValue={fileDetails.issueDate} readOnly />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-bold small">Renewal Date (Extended Due Date) <span className="text-danger">*</span></label>
                      <input type="date" className={`form-control ${errors.renewalDate ? 'is-invalid' : ''}`} {...register('renewalDate', { required: true })} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-bold small">Renewal Approved By <span className="text-danger">*</span></label>
                      <select className={`form-select rounded-0 ${errors.approvedBy ? 'is-invalid' : ''}`} {...register('approvedBy', { required: true })}>
                        <option value="">Select Admin</option>
                        {admins.map((admin) => (
                          <option key={admin.value} value={admin.value}>{admin.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-bold small">Renewal Count</label>
                      <input type="number" className="form-control bg-secondary-subtle opacity-75" defaultValue={1} readOnly {...register('renewalCount')} />
                    </div>
                    <div className="col-md-12">
                      <label className="form-label fw-bold small">Renewal Reason <span className="text-danger">*</span></label>
                      <select className={`form-select ${errors.reason ? 'is-invalid' : ''}`} {...register('reason', { required: true })}>
                        <option value="">Select Reason</option>
                        <option value="Investigation Pending">Investigation Pending</option>
                        <option value="Court Case">Court Case</option>
                        <option value="Administrative Delay">Administrative Delay</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div className="col-md-12">
                      <label className="form-label fw-bold small">Remarks</label>
                      <textarea className="form-control" rows="2" placeholder="Renewal notes..." {...register('remarks')}></textarea>
                    </div>
                    <div className="col-md-12 d-flex justify-content-end gap-2 pt-2">
                      <button type="button" className="btn btn-outline-secondary px-4" onClick={() => { reset(); setFileDetails(null); }}>Cancel</button>
                      <button type="submit" className="btn btn-success px-4 fw-bold"><i className="bi bi-check2-circle me-2"></i> Approve Renewal</button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RENEWAL HISTORY SECTION */}
      <div className="card border-0 shadow-sm mt-4">
        <div className="card-header bg-transparent fw-bold py-3 px-4"><i className="bi bi-clock-history me-2 text-primary"></i> Recent Renewal History</div>
        <div className="card-body p-0">
          <DataTable columns={columns} data={data} exportable={canExport('lifecycle-management.file-renewal')} searchable={true} />
        </div>
      </div>
    </>
  );
}
