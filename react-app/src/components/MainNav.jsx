import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { canAccessPath, clearStoredPermissions, hasAnyPathPermission } from '../utils/permissions';
import { api } from '../services/api';
import { parseApprovalPayload } from '../utils/approvalPayloadUtils';
import { getUserTargetIdentifiers, isApproverUser } from '../utils/approverUtils';
import { formatDateTime } from '../utils/dateTimeUtils';

const resolveRole = (user) => String(user?.roleName ?? user?.RoleName ?? user?.userType ?? user?.UserType ?? '').trim().toLowerCase();
const isSuperAdminUser = (user) => ['super admin', 'superadmin', 'system admin'].includes(resolveRole(user));

export default function MainNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;

  const [currentUser, setCurrentUser] = useState(null);
  const [requests, setRequests] = useState([]);
  const [securityAlerts, setSecurityAlerts] = useState([]);
  const [showSecurityDropdown, setShowSecurityDropdown] = useState(false);
  const [locations, setLocations] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [processing, setProcessing] = useState(false);
  const dropdownRef = useRef(null);
  const securityDropdownRef = useRef(null);

  const AUTH_SESSION_KEY = 'ftims_session_authenticated';

  useEffect(() => {
    const userStr = localStorage.getItem('ftims_user');
    if (userStr) {
      try {
        setCurrentUser(JSON.parse(userStr));
      } catch (e) {
        console.error(e);
      }
    }

    api.masters.locations.list({ take: 2000 })
      .then((rows) => setLocations(Array.isArray(rows) ? rows : []))
      .catch(() => setLocations([]));
  }, []);

  const targetIdentifiers = React.useMemo(() => getUserTargetIdentifiers(currentUser), [currentUser]);
  const isApprover = isApproverUser(currentUser);
  const isSuperAdmin = isSuperAdminUser(currentUser);

  const displayName = currentUser
    ? (currentUser.employeeName ?? currentUser.EmployeeName ?? currentUser.username ?? currentUser.Username)
    : 'Officer';

  const loadRequests = async () => {
    if (!isApprover) {
      setRequests([]);
      return;
    }

    if (!isSuperAdmin && targetIdentifiers.size === 0) {
      setRequests([]);
      return;
    }

    try {
      const list = await api.approvalRequests.list({ take: 500000 });
      const pending = Array.isArray(list)
        ? list.filter((row) => {
            const status = String(row.status ?? row.Status ?? '').toLowerCase();
            const target = String(row.targetAdmin ?? row.TargetAdmin ?? '').trim().toLowerCase();
            return status === 'pending' && (isSuperAdmin || targetIdentifiers.has(target));
          })
        : [];

      setRequests(pending);
      setSelectedIds((prev) => {
        const next = new Set();
        for (const id of prev) {
          if (pending.some((r) => String(r.id ?? r.Id) === String(id))) next.add(id);
        }
        return next;
      });
    } catch (err) {
      console.error('Failed to load approval requests:', err);
      setRequests([]);
    }
  };

  useEffect(() => {
    loadRequests();
    const timer = setInterval(loadRequests, 10000);
    return () => clearInterval(timer);
  }, [isApprover, isSuperAdmin, targetIdentifiers]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        if (!event.target.closest('.modal-content')) {
          setShowDropdown(false);
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadSecurityAlerts = async () => {
    try {
      const rows = await api.security.unauthorizedMovements.list({ take: 15 });
      const list = Array.isArray(rows) ? rows : (rows?.rows || []);
      setSecurityAlerts(list);
    } catch {
      // Ignore background errors
    }
  };

  useEffect(() => {
    loadSecurityAlerts();
    const secTimer = setInterval(loadSecurityAlerts, 5000);
    return () => clearInterval(secTimer);
  }, []);

  useEffect(() => {
    const handleSecurityClickOutside = (event) => {
      if (securityDropdownRef.current && !securityDropdownRef.current.contains(event.target)) {
        setShowSecurityDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleSecurityClickOutside);
    return () => document.removeEventListener('mousedown', handleSecurityClickOutside);
  }, []);

  const handleLogout = () => {
    sessionStorage.removeItem('ftims_token');
    localStorage.removeItem('ftims_token');
    localStorage.removeItem('ftims_user');
    clearStoredPermissions();
    sessionStorage.removeItem(AUTH_SESSION_KEY);
    navigate('/login', { replace: true });
  };

  const execApprove = async (req) => {
    const payloadRaw = req.payloadJson ?? req.PayloadJson ?? '{}';
    const payload = parseApprovalPayload(payloadRaw);
    if (!payload || Object.keys(payload).length === 0) {
      throw new Error('Approval payload is invalid. Please reject this request and submit it again.');
    }

    const type = req.requestType ?? req.RequestType;

    if (type === 'Modification') {
      await api.approvalRequests.approve(req.id ?? req.Id);
      return;
    }

    if (type === 'Renewal') await api.lifecycle.approveRenewal(payload);
    else if (type === 'Destruction') await api.lifecycle.approveDestruction(payload);
    else if (type === 'Transfer') await api.circulation.issue(payload);
    else if (type === 'Issue') await api.circulation.issue(payload);
    else if (type === 'Deposit') await api.circulation.deposit(payload);

    await api.approvalRequests.update(req.id ?? req.Id, { ...req, Status: 'Approved' });
  };

  const handleApprove = async (req) => {
    try {
      setProcessing(true);
      await execApprove(req);
      await loadRequests();
    } catch (err) {
      window.alert(err?.response?.data?.message || err.message || 'Error approving request');
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async (req) => {
    try {
      setProcessing(true);
      await api.approvalRequests.update(req.id ?? req.Id, { ...req, Status: 'Rejected' });
      await loadRequests();
    } catch (err) {
      window.alert(err?.response?.data?.message || err.message || 'Error rejecting request');
    } finally {
      setProcessing(false);
    }
  };

  const handleBulkApprove = async () => {
    if (selectedIds.size === 0) return;
    try {
      setProcessing(true);
      const toApprove = requests.filter((r) => selectedIds.has(String(r.id ?? r.Id)));
      for (const req of toApprove) {
        await execApprove(req);
      }
      setSelectedIds(new Set());
      await loadRequests();
    } catch (err) {
      window.alert(err?.response?.data?.message || err.message || 'Error in bulk approval');
    } finally {
      setProcessing(false);
    }
  };

  const handleBulkReject = async () => {
    if (selectedIds.size === 0) return;
    try {
      setProcessing(true);
      const toReject = requests.filter((r) => selectedIds.has(String(r.id ?? r.Id)));
      for (const req of toReject) {
        await api.approvalRequests.update(req.id ?? req.Id, { ...req, Status: 'Rejected' });
      }
      setSelectedIds(new Set());
      await loadRequests();
    } catch (err) {
      window.alert(err?.response?.data?.message || err.message || 'Error in bulk rejection');
    } finally {
      setProcessing(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === requests.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(requests.map((r) => String(r.id ?? r.Id))));
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const parseDetails = (req) => parseApprovalPayload(req.payloadJson ?? req.PayloadJson);

  const pick = (obj, ...keys) => {
    for (const k of keys) {
      const v = obj?.[k];
      if (v !== undefined && v !== null && String(v).trim() !== '' && String(v).trim() !== '-') {
        return String(v).trim();
      }
    }
    return '-';
  };

  const getLocationName = (code) => {
    if (!code || code === '-') return code || '-';
    const found = locations.find(
      (r) => String(r.locationCode ?? r.LocationCode ?? '').trim().toLowerCase() === String(code).trim().toLowerCase()
    );
    const name = found ? String(found.locationName ?? found.LocationName ?? '').trim() : '';
    return name || code;
  };

  const typeBadgeClass = (type) => {
    if (type === 'Destruction') return 'bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25';
    if (type === 'Transfer') return 'bg-info bg-opacity-10 text-info border border-info border-opacity-25';
    if (type === 'Deposit') return 'bg-success bg-opacity-10 text-success border border-success border-opacity-25';
    return 'bg-warning bg-opacity-10 text-warning-emphasis border border-warning border-opacity-25';
  };

  const allSelected = requests.length > 0 && selectedIds.size === requests.length;

  const MAIN_MODULE_DEFS = [
    { id: 'dashboard', label: 'Dashboard', prefix: '/dashboard', icon: 'bi-speedometer2', candidates: ['/dashboard'] },
    { id: 'master', label: 'Master Management', prefix: '/master', icon: 'bi-database-gear', candidates: ['/master/department', '/master/location', '/master/compactor', '/master/rack', '/master/shelf', '/master/rank'] },
    { id: 'files', label: 'File Management', prefix: '/file-management', icon: 'bi-folder2-open', candidates: ['/file-management/add-file', '/file-management/modify-file', '/file-management/view-files', '/circulation/file-movement'] },
    { id: 'circulation', label: 'Circulation', prefix: '/circulation', icon: 'bi-arrow-left-right', candidates: ['/circulation/file-movement', '/circulation/issue-file', '/circulation/deposit-file', '/circulation/transfer-file', '/circulation/transfer-location', '/circulation/history', '/circulation/file-renewal', '/circulation/file-destruction'] },
    { id: 'rfid', label: 'RFID', prefix: '/rfid', icon: 'bi-broadcast-pin', candidates: ['/rfid/dashboard', '/rfid/reader-master', '/rfid/reader-monitoring', '/rfid/reader-status', '/rfid/health-monitoring', '/rfid/communication-logs', '/rfid/read-events', '/rfid/device-diagnostics'] },
    { id: 'security', label: 'Security', prefix: '/security', icon: 'bi-shield-check', candidates: ['/security/unauthorized-movement-log', '/security/user-activity-tracker'] },
    { id: 'reports', label: 'Reports', prefix: '/reports', icon: 'bi-file-earmark-bar-graph', candidates: ['/reports/file-report', '/reports/tagging-report', '/reports/issue-deposit-report', '/reports/user-master-report', '/reports/individual-file-issue-report', '/reports/destroyed-files-report', '/reports/unauthorized-movement-report', '/reports/file-renewal-report', '/reports/employee-activity-report'] },
    { id: 'users', label: 'Users', prefix: '/user-management', icon: 'bi-people', candidates: ['/user-management/view-user', '/user-management/add-user', '/user-management/role-master', '/user-management/role-permissions'] }
  ];

  const visibleModules = MAIN_MODULE_DEFS.map((mod) => {
    const allowedPath = mod.candidates.find((candidate) => canAccessPath(candidate));
    if (!allowedPath) return null;
    return {
      ...mod,
      path: allowedPath
    };
  }).filter(Boolean);

  return (
    <div className="border-bottom shadow-sm d-flex align-items-center justify-content-between" style={{ zIndex: 998, position: 'relative', backgroundColor: 'var(--card-bg)' }}>
      <div className="d-flex overflow-auto px-2 flex-grow-1" style={{ whiteSpace: 'nowrap' }}>
        {visibleModules.map((mod) => {
          const isActive = path.startsWith(mod.prefix);
          return (
            <Link
              key={mod.id}
              to={mod.path}
              className="text-decoration-none py-2 px-4 d-inline-block fw-bold"
              style={{
                borderBottom: isActive ? '3px solid var(--primary-color)' : '3px solid transparent',
                color: isActive ? 'var(--primary-color)' : '#334155',
                transition: 'all 0.2s ease',
                fontFamily: 'Rajdhani',
                letterSpacing: '0.7px',
                textTransform: 'uppercase',
                fontSize: '15px',
                fontWeight: '800'
              }}
            >
              <i className={`bi ${mod.icon} me-2`}></i>
              {mod.label}
            </Link>
          );
        })}
      </div>

      <div className="d-flex align-items-center gap-2 px-3 py-2" style={{ whiteSpace: 'nowrap' }}>
        {/* Security / Unauthorized Movement Notifications */}
        <div className="position-relative" ref={securityDropdownRef}>
          <button
            type="button"
            className="btn btn-link text-dark p-2 position-relative text-decoration-none border-0"
            onClick={() => setShowSecurityDropdown(!showSecurityDropdown)}
            style={{ outline: 'none', boxShadow: 'none' }}
            title="Unauthorized Movement Alerts"
          >
            <i className={`bi bi-shield-exclamation fs-5 ${securityAlerts.length > 0 ? 'text-danger' : 'text-dark'}`}></i>
            {securityAlerts.length > 0 && (
              <span
                className="position-absolute top-0 start-50 translate-middle badge rounded-circle bg-danger p-0 d-flex align-items-center justify-content-center"
                style={{ fontSize: '9px', width: '16px', height: '16px', marginTop: '4px' }}
              >
                {securityAlerts.length > 99 ? '99+' : securityAlerts.length}
              </span>
            )}
          </button>

          {showSecurityDropdown && (
            <div
              className="position-absolute end-0 mt-2 card shadow-lg border-0"
              style={{
                width: '360px',
                zIndex: 1060,
                borderRadius: '12px',
                overflow: 'hidden'
              }}
            >
              <div className="card-header bg-danger text-white py-2 px-3 d-flex align-items-center justify-content-between">
                <div className="d-flex align-items-center gap-2">
                  <i className="bi bi-shield-exclamation fs-6"></i>
                  <span className="fw-bold" style={{ fontFamily: 'Rajdhani', fontSize: '15px' }}>
                    Unauthorized Movements
                  </span>
                </div>
                <span className="badge bg-white text-danger fw-bold" style={{ fontSize: '11px' }}>
                  {securityAlerts.length} Total
                </span>
              </div>
              <div className="card-body p-0" style={{ maxHeight: '320px', overflowY: 'auto' }}>
                {securityAlerts.length === 0 ? (
                  <div className="text-center text-muted p-4 small">
                    <i className="bi bi-shield-check text-success fs-3 d-block mb-1"></i>
                    No unauthorized movements detected.
                  </div>
                ) : (
                  <div className="list-group list-group-flush">
                    {securityAlerts.slice(0, 8).map((alert, idx) => {
                      const name = alert.srName ?? alert.SrName ?? alert.fileName ?? alert.FileName ?? 'Unknown File';
                      const army = alert.armyNumber ?? alert.ArmyNumber ?? alert.fileNumber ?? alert.FileNumber ?? '';
                      const loc = alert.locationName ?? alert.LocationName ?? alert.locationCode ?? alert.LocationCode ?? 'Unknown';
                      const time = alert.eventDate ?? alert.EventDate ?? alert.dateTime ?? alert.CreatedOn ?? '';

                      return (
                        <div key={alert.id ?? alert.Id ?? idx} className="list-group-item list-group-item-action p-2 px-3 border-bottom text-start">
                          <div className="d-flex justify-content-between align-items-start">
                            <span className="fw-bold text-dark text-truncate" style={{ fontSize: '12.5px', maxWidth: '200px' }}>
                              {name}
                            </span>
                            <span className="badge bg-danger bg-opacity-10 text-danger border border-danger-subtle" style={{ fontSize: '9.5px' }}>
                              Unauthorized
                            </span>
                          </div>
                          <div className="text-muted d-flex justify-content-between align-items-center mt-1" style={{ fontSize: '11px' }}>
                            <span>Army No: <strong className="text-dark">{army || '-'}</strong></span>
                            <span>Loc: <strong className="text-dark">{loc}</strong></span>
                          </div>
                          {time && (
                            <div className="text-muted mt-1" style={{ fontSize: '10px' }}>
                              <i className="bi bi-clock me-1"></i>{formatDateTime(time)}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="card-footer bg-light p-2 text-center">
                <button
                  type="button"
                  className="btn btn-sm btn-link text-danger fw-bold text-decoration-none p-0"
                  style={{ fontSize: '12px' }}
                  onClick={() => {
                    setShowSecurityDropdown(false);
                    navigate('/security/unauthorized-movement-log');
                  }}
                >
                  View All in Security Log <i className="bi bi-arrow-right"></i>
                </button>
              </div>
            </div>
          )}
        </div>

        {isApprover && (
          <div className="position-relative" ref={dropdownRef}>
            <button
              type="button"
              className="btn btn-link text-dark p-2 position-relative text-decoration-none border-0"
              onClick={() => setShowDropdown(!showDropdown)}
              style={{ outline: 'none', boxShadow: 'none' }}
              title="Approval Notifications"
            >
              <i className="bi bi-bell-fill fs-5 text-dark"></i>
              {requests.length > 0 && (
                <span
                  className="position-absolute top-0 start-50 translate-middle badge rounded-circle bg-danger p-0 d-flex align-items-center justify-content-center"
                  style={{ fontSize: '9px', width: '16px', height: '16px', marginTop: '4px' }}
                >
                  {requests.length}
                </span>
              )}
            </button>
          </div>
        )}

        <div className="user-profile d-flex align-items-center gap-2 px-2 py-1 rounded text-dark" style={{ cursor: 'pointer', background: 'rgba(15, 23, 42, 0.06)' }}>
          <i className="bi bi-person-circle" style={{ fontSize: '18px' }}></i>
          <span className="fw-semibold" style={{ fontSize: '13px' }}>{displayName}</span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="btn btn-danger btn-sm px-3 fw-bold"
          title="Logout"
          style={{ borderRadius: '20px', fontSize: '12px' }}
        >
          <i className="bi bi-power me-1"></i> Logout
        </button>
      </div>

      {showDropdown && createPortal(
        <>
          <div
            className="modal-backdrop fade show"
            style={{ backgroundColor: 'rgba(15,23,42,0.65)', backdropFilter: 'blur(4px)', zIndex: 1050 }}
            onClick={() => setShowDropdown(false)}
          />
          <div
            className="modal fade show d-block"
            tabIndex="-1"
            style={{ zIndex: 1060 }}
            onClick={() => setShowDropdown(false)}
          >
            <div
              className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable"
              style={{ maxWidth: '96vw' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '14px', color: '#000' }}>
                <div
                  className="modal-header py-3 px-4"
                  style={{ background: '#0f172a', borderTopLeftRadius: '14px', borderTopRightRadius: '14px' }}
                >
                  <div className="d-flex align-items-center gap-3 w-100 flex-wrap">
                    <h5 className="modal-title fw-bold text-white m-0" style={{ fontFamily: 'Rajdhani', fontSize: '18px', letterSpacing: '0.5px' }}>
                      <i className="bi bi-shield-lock-fill me-2 text-warning"></i>Pending Approvals
                    </h5>
                    <span className="badge bg-danger rounded-pill">{requests.length} Total</span>
                    {selectedIds.size > 0 && (
                      <span className="badge bg-warning text-dark rounded-pill">{selectedIds.size} Selected</span>
                    )}

                    <div className="ms-auto d-flex gap-2 flex-wrap">
                      {selectedIds.size > 0 && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-success fw-bold rounded-0 px-3"
                            onClick={handleBulkApprove}
                            disabled={processing}
                            style={{ fontSize: '12px' }}
                          >
                            {processing ? <span className="spinner-border spinner-border-sm me-1" /> : <i className="bi bi-check2-all me-1"></i>}
                            Approve Selected ({selectedIds.size})
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger fw-bold rounded-0 px-3"
                            onClick={handleBulkReject}
                            disabled={processing}
                            style={{ fontSize: '12px', color: '#ef4444', borderColor: '#ef4444' }}
                          >
                            <i className="bi bi-x-circle me-1"></i>
                            Reject Selected ({selectedIds.size})
                          </button>
                        </>
                      )}
                      <button type="button" className="btn-close btn-close-white" onClick={() => setShowDropdown(false)} />
                    </div>
                  </div>
                </div>

                <div className="modal-body p-0" style={{ maxHeight: '68vh', overflowY: 'auto', background: '#f8fafc' }}>
                  {requests.length === 0 ? (
                    <div className="p-5 text-center text-muted bg-white">
                      <i className="bi bi-check2-circle fs-2 text-success mb-3 d-block"></i>
                      <p className="fw-semibold mb-0" style={{ fontSize: '14px' }}>All clear! No pending approval requests.</p>
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-sm table-bordered align-middle mb-0" style={{ fontSize: '12.5px', background: '#fff', minWidth: '1100px' }}>
                        <thead style={{ background: '#e2e8f0', position: 'sticky', top: 0, zIndex: 5 }}>
                          <tr>
                            <th className="text-center" style={{ width: '44px' }}>
                              <input
                                type="checkbox"
                                className="form-check-input"
                                checked={allSelected}
                                onChange={toggleSelectAll}
                                title={allSelected ? 'Deselect All' : 'Select All'}
                                style={{ cursor: 'pointer' }}
                              />
                            </th>
                            <th style={{ width: '36px' }}>#</th>
                            <th>Type</th>
                            <th>File No.</th>
                            <th>SR Name</th>
                            <th>From Location</th>
                            <th>Employee / Army No.</th>
                            <th>Requested By</th>
                            <th>Target Admin</th>
                            <th>Extra Info</th>
                            <th>Date</th>
                            <th className="text-center" style={{ width: '140px' }}>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {requests.map((req, idx) => {
                            const id = String(req.id ?? req.Id);
                            const type = req.requestType ?? req.RequestType ?? '-';
                            const fileNum = req.fileNumber ?? req.FileNumber ?? '-';
                            const reqBy = req.requestedBy ?? req.RequestedBy ?? '-';
                            const targetAdmin = req.targetAdmin ?? req.TargetAdmin ?? '-';
                            const dateStr = req.requestDate ?? req.RequestDate ?? req.createdAt ?? req.CreatedAt;
                            const d = parseDetails(req);

                            const personName = pick(d, 'personName', 'PersonName');
                            const personArmy = pick(d, 'personArmyNumber', 'PersonArmyNumber');
                            const srNameRaw = pick(d, 'srName', 'SrName');
                            const srName = srNameRaw !== '-' ? srNameRaw : (req.fileNumber ?? req.FileNumber ?? '-');
                            const fromLocationRaw = pick(d, 'fromLocation', 'FromLocation');
                            const fromLocation = fromLocationRaw !== '-' ? fromLocationRaw : pick(d, 'armyNumber', 'ArmyNumber');
                            const toLocationCode = pick(d, 'requiredLocation', 'RequiredLocation', 'toLocation', 'ToLocation');
                            const toLocation = getLocationName(toLocationCode);
                            const expectedReturn = pick(d, 'expectedReturnDate', 'ExpectedReturnDate');
                            const renewalDate = pick(d, 'renewalDate', 'RenewalDate');
                            const destructionDate = pick(d, 'destructionDate', 'DestructionDate');
                            const reason = pick(d, 'reason', 'Reason');
                            const remarks = pick(d, 'remarks', 'Remarks');
                            const modifiedBy = pick(d, 'requestedBy', 'RequestedBy');
                            const changedFieldsRaw = d?.changedFields ?? d?.ChangedFields;
                            const changedFields = Array.isArray(changedFieldsRaw)
                              ? changedFieldsRaw.map((item) => String(item)).filter(Boolean)
                              : [];

                            const modificationOldValues = d?.oldValues ?? d?.OldValues ?? {};
                            const modificationNewValues = d?.newValues ?? d?.NewValues ?? {};
                            const modificationFromLocationCode = String(modificationOldValues.LocationCode ?? '').trim() || '-';
                            const modificationToLocationCode = String(modificationNewValues.LocationCode ?? '').trim() || '-';
                            const modificationFromLocationName = getLocationName(modificationFromLocationCode);
                            const modificationToLocationName = getLocationName(modificationToLocationCode);

                            let extraInfo = '-';
                            if (type === 'Deposit') {
                              const parts = [];
                              if (toLocation !== '-') parts.push(`Deposit To: ${toLocation}`);
                              if (remarks !== '-') parts.push(remarks);
                              extraInfo = parts.join(' | ') || '-';
                            } else if (type === 'Transfer') {
                              extraInfo = `→ ${personName} | Return: ${expectedReturn}`;
                            } else if (type === 'Issue') {
                              extraInfo = `To Loc: ${toLocation} | Return: ${expectedReturn}`;
                            } else if (type === 'Renewal') {
                              extraInfo = `Date: ${renewalDate} | Reason: ${reason}`;
                            } else if (type === 'Destruction') {
                              extraInfo = `Date: ${destructionDate} | Reason: ${reason}`;
                            } else if (type === 'Modification') {
                              const parts = [];
                              if (changedFields.length > 0) parts.push(`Changed: ${changedFields.join(', ')}`);
                              if (modificationFromLocationName !== '-' || modificationToLocationName !== '-') {
                                parts.push(`Location: ${modificationFromLocationName} → ${modificationToLocationName}`);
                              }
                              if (remarks !== '-') parts.push(`Remarks: ${remarks}`);
                              if (modifiedBy !== '-') parts.push(`By: ${modifiedBy}`);
                              extraInfo = parts.join(' | ') || '-';
                            }

                            const fromLocationForRow = type === 'Modification'
                              ? modificationFromLocationName
                              : fromLocation;

                            const personNameForRow = type === 'Modification'
                              ? pick(d, 'srName', 'SrName', 'newValues.SrName', 'NewValues.SrName')
                              : personName;

                            const personArmyForRow = type === 'Modification'
                              ? pick(d, 'armyNumber', 'ArmyNumber')
                              : personArmy;

                            const isSelected = selectedIds.has(id);

                            return (
                              <tr
                                key={id}
                                style={{
                                  background: isSelected ? '#eff6ff' : 'transparent',
                                  transition: 'background 0.15s'
                                }}
                              >
                                <td className="text-center">
                                  <input
                                    type="checkbox"
                                    className="form-check-input"
                                    checked={isSelected}
                                    onChange={() => toggleSelect(id)}
                                    style={{ cursor: 'pointer' }}
                                  />
                                </td>
                                <td className="text-muted font-monospace" style={{ fontSize: '11px' }}>{idx + 1}</td>
                                <td>
                                  <span className={`badge rounded-0 px-2 py-1 fw-bold text-uppercase ${typeBadgeClass(type)}`} style={{ fontSize: '10px' }}>
                                    {type}
                                  </span>
                                </td>
                                <td className="fw-semibold font-monospace text-primary" style={{ whiteSpace: 'nowrap' }}>{fileNum}</td>
                                <td>{srName}</td>
                                <td className="text-muted" style={{ whiteSpace: 'nowrap' }}>{fromLocationForRow}</td>
                                <td>
                                  <div className="fw-semibold">{personNameForRow}</div>
                                  {personArmyForRow !== '-' && (
                                    <div className="text-muted font-monospace" style={{ fontSize: '11px' }}>{personArmyForRow}</div>
                                  )}
                                </td>
                                <td className="text-muted" style={{ whiteSpace: 'nowrap' }}>{reqBy}</td>
                                <td className="text-muted" style={{ whiteSpace: 'nowrap' }}>{targetAdmin}</td>
                                <td className="text-muted" style={{ maxWidth: '200px', wordBreak: 'break-word', fontSize: '11.5px' }}>
                                  {extraInfo}
                                </td>
                                <td className="text-muted font-monospace" style={{ whiteSpace: 'nowrap', fontSize: '11px' }}>
                                  {formatDateTime(dateStr)}
                                </td>
                                <td className="text-center" style={{ whiteSpace: 'nowrap' }}>
                                  <button
                                    type="button"
                                    className="btn btn-success btn-xs py-1 px-2 fw-bold rounded-0 me-1"
                                    style={{ fontSize: '10px' }}
                                    onClick={() => handleApprove(req)}
                                    disabled={processing}
                                  >
                                    <i className="bi bi-check-lg me-1"></i>Approve
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-outline-danger btn-xs py-1 px-2 fw-bold rounded-0"
                                    style={{ fontSize: '10px' }}
                                    onClick={() => handleReject(req)}
                                    disabled={processing}
                                  >
                                    <i className="bi bi-x-lg me-1"></i>Reject
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="modal-footer py-2 px-4 bg-light justify-content-between" style={{ borderBottomLeftRadius: '14px', borderBottomRightRadius: '14px' }}>
                  <small className="text-muted">
                    {requests.length} pending request(s)
                    {selectedIds.size > 0 && ` · ${selectedIds.size} selected`}
                  </small>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary px-4 rounded-0"
                    onClick={() => setShowDropdown(false)}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>,
        document.body
      )}
    </div>
  );
}
