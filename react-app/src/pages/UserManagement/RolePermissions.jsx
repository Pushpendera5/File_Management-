import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../../services/api';

const ACTIONS = [
  { key: 'CanView', label: 'View' },
  { key: 'CanCreate', label: 'Create' },
  { key: 'CanUpdate', label: 'Edit' },
  { key: 'CanDelete', label: 'Delete' },
  { key: 'CanApprove', label: 'Approve' },
  { key: 'CanExport', label: 'Export' },
  { key: 'CanPrint', label: 'Print' },
  { key: 'CanAssign', label: 'Assign' },
  { key: 'CanTransfer', label: 'Transfer' },
  { key: 'CanReceive', label: 'Receive' }
];

const toModuleKey = (value) => String(value || '').toLowerCase().trim();

const getErrorMessage = (error, fallback) => {
  const backendMsg = error?.response?.data?.message || error?.response?.data?.Message;
  const status = Number(error?.response?.status || 0);

  if (status === 405) {
    return 'Server blocked update request (HTTP 405). Please contact admin.';
  }
  if (status === 401) {
    return 'Session expired. Please login again.';
  }
  return backendMsg || fallback;
};

const PERMISSION_SERIES = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    submodules: []
  },
  {
    key: 'master-management',
    label: 'Master Management',
    submodules: [
      { key: 'master-management.department-master', label: 'Department Master' },
      { key: 'master-management.location-master', label: 'Location Master' },
      { key: 'master-management.compactor-master', label: 'Compactor Master' },
      { key: 'master-management.rack-master', label: 'Rack Master' },
      { key: 'master-management.shelf-master', label: 'Shelf Master' },
      { key: 'master-management.rank-master', label: 'Rank Master' }
    ]
  },
  {
    key: 'file-management',
    label: 'File Management',
    submodules: [
      { key: 'file-management.registration', label: 'Registration (Add File)' },
      { key: 'file-management.modification', label: 'Modification (Modify File)' },
      { key: 'file-management.details-tracking', label: 'Details / Tracking (View Files)' },
      { key: 'file-management.movement-timeline', label: 'Movement Timeline' }
    ]
  },
  {
    key: 'circulation',
    label: 'Circulation',
    submodules: [
      { key: 'circulation.issue-file', label: 'Issue File' },
      { key: 'circulation.deposit-file', label: 'Deposit File' },
      { key: 'circulation.transfer-file', label: 'Transfer File' },
      { key: 'circulation.transfer-location', label: 'Transfer Location' },
      { key: 'circulation.history', label: 'Circulation History' }
    ]
  },
  {
    key: 'lifecycle-management',
    label: 'Lifecycle Management',
    submodules: [
      { key: 'lifecycle-management.file-renewal', label: 'File Renewal' },
      { key: 'lifecycle-management.file-destruction', label: 'File Destruction' }
    ]
  },
  {
    key: 'inventory',
    label: 'Inventory',
    submodules: [
      { key: 'inventory.dashboard', label: 'Inventory Dashboard' },
      { key: 'inventory.start-inventory', label: 'Start Inventory' },
      { key: 'inventory.audited-files', label: 'Audited Files' },
      { key: 'inventory.missing-files', label: 'Missing Files' },
      { key: 'inventory.mis-located', label: 'Mis-Located Files' },
      { key: 'inventory.file-search', label: 'File Search' },
      { key: 'inventory.history', label: 'Inventory History' }
    ]
  },
  {
    key: 'rfid-management',
    label: 'RFID Management',
    submodules: [
      { key: 'rfid-management.dashboard', label: 'RFID Dashboard' },
      { key: 'rfid-management.reader-master', label: 'Reader Master' },
      { key: 'rfid-management.reader-monitoring', label: 'Reader Monitoring' },
      { key: 'rfid-management.reader-status', label: 'Reader Status' },
      { key: 'rfid-management.health-monitoring', label: 'Health Monitoring' },
      { key: 'rfid-management.communication-logs', label: 'Communication Logs' },
      { key: 'rfid-management.read-events', label: 'Read Events' },
      { key: 'rfid-management.device-diagnostics', label: 'Device Diagnostics' },
      { key: 'rfid-management.fixed-reader', label: 'Fixed Reader Mapping' },
      { key: 'rfid-management.desktop-reader', label: 'Desktop Reader Mapping' },
      { key: 'rfid-management.handheld-reader', label: 'Handheld Reader Mapping' }
    ]
  },
  {
    key: 'reports',
    label: 'Reports',
    submodules: [
      { key: 'reports.file-report', label: 'File Report' },
      { key: 'reports.tagging-report', label: 'Tagging Report' },
      { key: 'reports.issue-deposit-report', label: 'Issue/Deposit Report' },
      { key: 'reports.user-master-report', label: 'User Master Report' },
      { key: 'reports.individual-file-issue-report', label: 'Individual File Issue Report' },
      { key: 'reports.destroyed-files-report', label: 'Destroyed Files Report' },
      { key: 'reports.unauthorized-movement-report', label: 'Unauthorized Movement Report' },
      { key: 'reports.file-renewal-report', label: 'File Renewal Report' },
      { key: 'reports.employee-activity-report', label: 'Employee Activity Report' }
    ]
  },
  {
    key: 'security',
    label: 'Security',
    submodules: [
      { key: 'security.unauthorized-log', label: 'Unauthorized Movement Log' }
    ]
  },
  {
    key: 'user-management',
    label: 'User Management',
    submodules: [
      { key: 'user-management.add-user', label: 'Add User' },
      { key: 'user-management.view-users', label: 'View Users' }
    ]
  },
  {
    key: 'role-master',
    label: 'Role Master',
    submodules: []
  },
  {
    key: 'role-permissions',
    label: 'Role Permissions',
    submodules: []
  },
  {
    key: 'user-activity-tracker',
    label: 'User Activity Tracker',
    submodules: []
  },
  {
    key: 'settings',
    label: 'Settings',
    submodules: [
      { key: 'settings.dashboard-image', label: 'Dashboard Image' },
      { key: 'settings.application-settings', label: 'Application Settings' },
      { key: 'settings.system-configuration', label: 'System Configuration' }
    ]
  }
];

export default function RolePermissions() {
  const [roles, setRoles] = useState([]);
  const [selectedRole, setSelectedRole] = useState('');
  const [matrix, setMatrix] = useState({});
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const permissionRows = useMemo(() => {
    const rows = [];
    PERMISSION_SERIES.forEach((module) => {
      rows.push({ key: module.key, label: module.label, isParent: true });
      module.submodules.forEach((sub) => rows.push({ key: sub.key, label: sub.label, isParent: false }));
    });
    return rows;
  }, []);

  const moduleKeyMap = useMemo(() => {
    const map = {};
    PERMISSION_SERIES.forEach((module) => {
      map[module.key] = [module.key, ...module.submodules.map((s) => s.key)];
    });
    return map;
  }, []);

  const loadLookups = async () => {
    try {
      setErrorMsg('');
      const roleRows = await api.roles.list({ take: 1000 });
      const normalizedRoles = Array.isArray(roleRows) ? roleRows : [];
      setRoles(normalizedRoles);
      if (!selectedRole && normalizedRoles.length > 0) {
        setSelectedRole(normalizedRoles[0].roleName ?? normalizedRoles[0].RoleName ?? '');
      }
    } catch {
      setErrorMsg('Unable to load roles from Role Master.');
      setRoles([]);
    }
  };

  const loadRolePermissions = async (roleName) => {
    if (!roleName) return;
    try {
      setErrorMsg('');
      const rows = await api.rolePermissions.list({ take: 5000 });
      const filtered = (Array.isArray(rows) ? rows : []).filter((row) =>
        String(row.roleName ?? row.RoleName ?? '').toLowerCase().trim() === String(roleName).toLowerCase().trim()
      );

      const isTrue = (val) => val === true || val === 1 || val === '1' || String(val).toLowerCase() === 'true';

      const nextMatrix = {};
      filtered.forEach((row) => {
        const moduleName = toModuleKey(row.moduleName ?? row.ModuleName);
        nextMatrix[moduleName] = {
          CanView: isTrue(row.canView ?? row.CanView),
          CanCreate: isTrue(row.canCreate ?? row.CanCreate),
          CanUpdate: isTrue(row.canUpdate ?? row.CanUpdate),
          CanDelete: isTrue(row.canDelete ?? row.CanDelete),
          CanApprove: isTrue(row.canApprove ?? row.CanApprove),
          CanExport: isTrue(row.canExport ?? row.CanExport),
          CanPrint: isTrue(row.canPrint ?? row.CanPrint),
          CanAssign: isTrue(row.canAssign ?? row.CanAssign),
          CanTransfer: isTrue(row.canTransfer ?? row.CanTransfer),
          CanReceive: isTrue(row.canReceive ?? row.CanReceive)
        };
      });

      setMatrix(nextMatrix);
    } catch (error) {
      setErrorMsg(getErrorMessage(error, 'Unable to load role permissions.'));
      setMatrix({});
    }
  };

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    if (selectedRole) {
      loadRolePermissions(selectedRole);
    }
  }, [selectedRole]);

  const togglePermission = (moduleName, actionKey) => {
    setMatrix((prev) => ({
      ...prev,
      [moduleName]: {
        ...(prev[moduleName] || {}),
        [actionKey]: !(prev[moduleName]?.[actionKey] || false)
      }
    }));
  };

  const isModuleFullySelected = (moduleKey) => {
    const keys = moduleKeyMap[moduleKey] || [moduleKey];
    return keys.every((key) => ACTIONS.every((action) => Boolean(matrix[key]?.[action.key])));
  };

  const toggleModuleSelectAll = (moduleKey, checked) => {
    const keys = moduleKeyMap[moduleKey] || [moduleKey];
    setMatrix((prev) => {
      const next = { ...prev };
      keys.forEach((key) => {
        const existing = next[key] || {};
        const updated = { ...existing };
        ACTIONS.forEach((action) => {
          updated[action.key] = checked;
        });
        next[key] = updated;
      });
      return next;
    });
  };

  const handleSelectAllGlobal = (checked) => {
    setMatrix((prev) => {
      const next = { ...prev };
      permissionRows.forEach((item) => {
        const updated = { ...(next[item.key] || {}) };
        ACTIONS.forEach((action) => {
          updated[action.key] = checked;
        });
        next[item.key] = updated;
      });
      return next;
    });
  };

  const savePermissions = async () => {
    try {
      if (!selectedRole) {
        setErrorMsg('Please select a role first.');
        return;
      }

      setErrorMsg('');
      setIsSaving(true);

      const payloadList = permissionRows.map((item) => {
        const row = matrix[item.key] || {};
        return {
          ModuleName: item.key,
          CanView: row.CanView ? 1 : 0,
          CanCreate: row.CanCreate ? 1 : 0,
          CanUpdate: row.CanUpdate ? 1 : 0,
          CanDelete: row.CanDelete ? 1 : 0,
          CanApprove: row.CanApprove ? 1 : 0,
          CanExport: row.CanExport ? 1 : 0,
          CanPrint: row.CanPrint ? 1 : 0,
          CanAssign: row.CanAssign ? 1 : 0,
          CanTransfer: row.CanTransfer ? 1 : 0,
          CanReceive: row.CanReceive ? 1 : 0,
          DataVisibility: 'AllDepartments',
          AllowedDepartments: ''
        };
      });

      await api.rolePermissions.bulkSave({
        RoleName: selectedRole,
        Permissions: payloadList
      });

      setMessage(`Role matrix for '${selectedRole}' saved successfully!`);
      setTimeout(() => setMessage(''), 3000);
      await loadRolePermissions(selectedRole);
    } catch (error) {
      setErrorMsg(getErrorMessage(error, 'Unable to save role permissions.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="container-fluid px-0">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h4 className="fw-bold text-dark mb-0">
            <i className="bi bi-shield-lock me-2 text-primary"></i>Role & Permissions Management
          </h4>
        </div>
        <div className="d-flex gap-2">
          <button className="btn btn-outline-secondary rounded-0 btn-sm fw-bold px-3" onClick={() => handleSelectAllGlobal(true)}>
            <i className="bi bi-check-all me-1"></i>Select All Modules
          </button>
          <button className="btn btn-outline-secondary rounded-0 btn-sm fw-bold px-3" onClick={() => handleSelectAllGlobal(false)}>
            <i className="bi bi-x-circle me-1"></i>Clear All
          </button>
          <button className="btn btn-primary rounded-0 px-4 fw-bold shadow-sm" onClick={savePermissions} disabled={isSaving}>
            <i className="bi bi-shield-check me-2"></i>{isSaving ? 'Saving...' : 'Save Role Matrix'}
          </button>
        </div>
      </div>

      {message && <div className="alert alert-success rounded-0 border-0 border-start border-4 border-success shadow-sm">{message}</div>}
      {errorMsg && <div className="alert alert-danger rounded-0 border-0 border-start border-4 border-danger shadow-sm">{errorMsg}</div>}

      <div className="card rounded-0 border-0 shadow-sm mb-4">
        <div className="card-header bg-white fw-bold py-3">
          <i className="bi bi-person-badge me-2 text-primary"></i>Role Selection (Role Master)
        </div>
        <div className="card-body bg-light p-4">
          <div className="row align-items-center g-3">
            <div className="col-lg-5 col-md-8 col-12">
              <label className="form-label fw-bold small text-dark">
                Select System Role to Configure Permissions
              </label>
              <select className="form-select rounded-0 shadow-sm" value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)}>
                <option value="">-- Select Role from Role Master --</option>
                {roles.map((role) => {
                  const roleName = role.roleName ?? role.RoleName;
                  return <option key={roleName} value={roleName}>{roleName}</option>;
                })}
              </select>
            </div>
            <div className="col-lg-7 col-md-4 col-12">
              <small className="text-muted d-block">
                <i className="bi bi-info-circle me-1 text-primary"></i>
                Permissions configured for <strong>'{selectedRole || 'Selected Role'}'</strong> will automatically apply to all users assigned to this role with full system access.
              </small>
            </div>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-hover mb-0 align-middle">
              <thead>
                <tr className="bg-light text-muted small text-uppercase">
                  <th className="ps-3" style={{ minWidth: '280px' }}>Module / Submodule</th>
                  {ACTIONS.map((action) => (
                    <th key={action.key} className="text-center">{action.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {permissionRows.map((item) => (
                  <tr key={item.key} className={item.isParent ? 'table-light' : ''}>
                    <td className={`ps-3 ${item.isParent ? 'fw-bold text-primary' : ''}`}>
                      {!item.isParent && <span className="text-muted me-2">↳</span>}
                      {item.label}
                      {item.isParent && (
                        <label className="ms-3 form-check-label text-dark small fw-semibold">
                          <input
                            type="checkbox"
                            className="form-check-input me-1"
                            checked={isModuleFullySelected(item.key)}
                            onChange={(e) => toggleModuleSelectAll(item.key, e.target.checked)}
                          />
                          Select All
                        </label>
                      )}
                    </td>
                    {ACTIONS.map((action) => (
                      <td key={`${item.key}-${action.key}`} className="text-center">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          style={{ transform: 'scale(1.15)', cursor: 'pointer' }}
                          checked={Boolean(matrix[item.key]?.[action.key])}
                          onChange={() => togglePermission(item.key, action.key)}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
                {permissionRows.length === 0 && (
                  <tr>
                    <td colSpan={ACTIONS.length + 1} className="text-center p-4 text-muted">No modules available for permission mapping.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
