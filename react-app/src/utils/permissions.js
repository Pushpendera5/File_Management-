const PERMISSIONS_KEY = 'ftims_permissions';

const ROUTE_PERMISSION_MAP = [
  ['/dashboard', 'dashboard'],

  ['/master/department', 'master-management.department-master'],
  ['/master/location', 'master-management.location-master'],
  ['/master/compactor', 'master-management.compactor-master'],
  ['/master/rack', 'master-management.rack-master'],
  ['/master/shelf', 'master-management.shelf-master'],
  ['/master/rank', 'master-management.rank-master'],
  ['/master', 'master-management'],

  ['/file-management/add-file', 'file-management.registration'],
  ['/file-management/modify-file', 'file-management.modification'],
  ['/file-management/view-files', 'file-management.details-tracking'],
  ['/file-management', 'file-management'],

  ['/circulation/file-movement', 'file-management.movement-timeline'],
  ['/circulation/issue-file', 'circulation.issue-file'],
  ['/circulation/deposit-file', 'circulation.deposit-file'],
  ['/circulation/transfer-file', 'circulation.transfer-file'],
  ['/circulation/transfer-location', 'circulation.transfer-location'],
  ['/circulation/history', 'circulation.history'],
  ['/circulation/file-renewal', 'lifecycle-management.file-renewal'],
  ['/circulation/file-destruction', 'lifecycle-management.file-destruction'],
  ['/circulation', 'circulation'],

  ['/inventory/dashboard', 'inventory.dashboard'],
  ['/inventory/start-inventory', 'inventory.start-inventory'],
  ['/inventory/missing-files', 'inventory.missing-files'],
  ['/inventory/mis-located', 'inventory.mis-located'],
  ['/inventory/mislocated-files', 'inventory.mis-located'],
  ['/inventory/history', 'inventory.history'],
  ['/inventory/audited-files', 'inventory.audited-files'],
  ['/inventory/file-search', 'inventory.file-search'],
  ['/inventory', 'inventory'],

  ['/rfid/dashboard', 'rfid-management.dashboard'],
  ['/rfid/reader-master', 'rfid-management.reader-master'],
  ['/rfid/reader-monitoring', 'rfid-management.reader-monitoring'],
  ['/rfid/reader-status', 'rfid-management.reader-status'],
  ['/rfid/health-monitoring', 'rfid-management.health-monitoring'],
  ['/rfid/communication-logs', 'rfid-management.communication-logs'],
  ['/rfid/read-events', 'rfid-management.read-events'],
  ['/rfid/device-diagnostics', 'rfid-management.device-diagnostics'],
  ['/rfid/fixed-reader', 'rfid-management.fixed-reader'],
  ['/rfid/desktop-reader', 'rfid-management.desktop-reader'],
  ['/rfid/handheld-reader', 'rfid-management.handheld-reader'],
  ['/rfid', 'rfid-management'],

  ['/reports/file-report', 'reports.file-report'],
  ['/reports/tagging-report', 'reports.tagging-report'],
  ['/reports/issue-deposit-report', 'reports.issue-deposit-report'],
  ['/reports/user-master-report', 'reports.user-master-report'],
  ['/reports/individual-file-issue-report', 'reports.individual-file-issue-report'],
  ['/reports/destroyed-files-report', 'reports.destroyed-files-report'],
  ['/reports/unauthorized-movement-report', 'reports.unauthorized-movement-report'],
  ['/reports/file-renewal-report', 'reports.file-renewal-report'],
  ['/reports/employee-activity-report', 'reports.employee-activity-report'],
  ['/reports', 'reports'],

  ['/security/unauthorized-movement-log', 'security.unauthorized-log'],
  ['/security/user-activity-tracker', 'user-activity-tracker'],
  ['/security', 'security'],

  ['/user-management/add-user', 'user-management.add-user'],
  ['/user-management/view-user', 'user-management.view-users'],
  ['/user-management/role-master', 'role-master'],
  ['/user-management/role-permissions', 'role-permissions'],
  ['/user-management', 'user-management'],

  ['/settings/dashboard-image', 'settings.dashboard-image'],
  ['/settings/application-settings', 'settings.application-settings'],
  ['/settings/system-configuration', 'settings.system-configuration'],
  ['/settings', 'settings']
];

const normalizeModuleName = (name) =>
  String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9.-]+/g, '-')
    .replace(/^-|-$/g, '');

const isSuperAdminUser = () => {
  try {
    const raw = localStorage.getItem('ftims_user');
    if (!raw) return false;
    const user = JSON.parse(raw);
    const role = String(user?.roleName ?? user?.RoleName ?? user?.userType ?? user?.UserType ?? '').toLowerCase().trim();
    return role === 'super admin' || role === 'superadmin';
  } catch {
    return false;
  }
};

const isPrivilegedUser = () => {
  try {
    const raw = localStorage.getItem('ftims_user');
    if (!raw) return false;
    const user = JSON.parse(raw);
    const role = String(user?.roleName ?? user?.RoleName ?? user?.userType ?? user?.UserType ?? '').toLowerCase();
    return role === 'super admin' || role === 'administrator' || role === 'system admin';
  } catch {
    return false;
  }
};

export const getStoredPermissions = () => {
  try {
    const raw = localStorage.getItem(PERMISSIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const setStoredPermissions = (permissions) => {
  const safe = Array.isArray(permissions) ? permissions : [];
  localStorage.setItem(PERMISSIONS_KEY, JSON.stringify(safe));
};

export const clearStoredPermissions = () => {
  localStorage.removeItem(PERMISSIONS_KEY);
};

export const resolveModuleFromPath = (path) => {
  const currentPath = String(path || '').toLowerCase();
  const matched = ROUTE_PERMISSION_MAP.find(([prefix]) => currentPath.startsWith(prefix));
  return matched ? matched[1] : null;
};

const getParentKey = (key) => {
  const parts = String(key || '').split('.');
  if (parts.length <= 1) return null;
  return parts.slice(0, -1).join('.');
};

export const hasModuleViewPermission = (moduleName, permissions = getStoredPermissions()) => {
  if (!moduleName) return true;
  if (!Array.isArray(permissions) || permissions.length === 0) return isPrivilegedUser();

  const target = normalizeModuleName(moduleName);
  const row = permissions.find((item) => {
    const value = item?.moduleName ?? item?.ModuleName;
    return normalizeModuleName(value) === target;
  });

  if (row) {
    const rawValue = row?.canView ?? row?.CanView ?? row?.canview ?? row?.can_view;
    if (rawValue === null || rawValue === undefined) {
      const parentKey = getParentKey(target);
      if (!parentKey) return false;
      return hasModuleViewPermission(parentKey, permissions);
    }

    // Explicit module-level row always wins.
    return Boolean(rawValue);
  }

  const parentKey = getParentKey(target);
  if (!parentKey) return false;
  return hasModuleViewPermission(parentKey, permissions);
};

export const canAccessPath = (path, permissions = getStoredPermissions()) => {
  if (!path || path === '/hub' || path === '/login') return true;
  const moduleName = resolveModuleFromPath(path);
  if (!moduleName) return true;

  if (moduleName === 'user-activity-tracker') {
    if (isSuperAdminUser()) return true;

    const exact = (Array.isArray(permissions) ? permissions : []).find((item) => {
      const value = item?.moduleName ?? item?.ModuleName;
      return normalizeModuleName(value) === 'user-activity-tracker';
    });

    return Boolean(exact?.canView ?? exact?.CanView ?? exact?.canview ?? exact?.can_view);
  }

  return hasModuleViewPermission(moduleName, permissions);
};

export const hasAnyPathPermission = (paths, permissions = getStoredPermissions()) => {
  if (!Array.isArray(paths) || paths.length === 0) return false;
  return paths.some((path) => canAccessPath(path, permissions));
};

export const hasActionPermission = (moduleName, actionKey, permissions = getStoredPermissions()) => {
  if (!moduleName || !actionKey) return true;

  const target = normalizeModuleName(moduleName);

  const propMap = {
    CanView: ['canView', 'CanView', 'canview', 'can_view'],
    CanCreate: ['canCreate', 'CanCreate', 'cancreate', 'can_create'],
    CanUpdate: ['canUpdate', 'CanUpdate', 'canupdate', 'can_update', 'canEdit', 'CanEdit'],
    CanDelete: ['canDelete', 'CanDelete', 'candelete', 'can_delete'],
    CanApprove: ['canApprove', 'CanApprove', 'canapprove', 'can_approve'],
    CanExport: ['canExport', 'CanExport', 'canexport', 'can_export'],
    CanPrint: ['canPrint', 'CanPrint', 'canprint', 'can_print'],
    CanAssign: ['canAssign', 'CanAssign', 'canassign', 'can_assign'],
    CanTransfer: ['canTransfer', 'CanTransfer', 'cantransfer', 'can_transfer'],
    CanReceive: ['canReceive', 'CanReceive', 'canreceive', 'can_receive']
  };

  const propNames = propMap[actionKey] || [actionKey];

  const row = (Array.isArray(permissions) ? permissions : []).find((item) => {
    const value = item?.moduleName ?? item?.ModuleName;
    return normalizeModuleName(value) === target;
  });

  if (row) {
    for (let prop of propNames) {
      if (row[prop] !== undefined && row[prop] !== null) {
        return Boolean(row[prop]);
      }
    }
  }

  const parentKey = getParentKey(target);
  if (parentKey && parentKey !== target) {
    return hasActionPermission(parentKey, actionKey, permissions);
  }

  if (isSuperAdminUser()) return true;
  return false;
};

export const canCreate = (moduleName, permissions) => hasActionPermission(moduleName, 'CanCreate', permissions);
export const canEdit = (moduleName, permissions) => hasActionPermission(moduleName, 'CanUpdate', permissions);
export const canDelete = (moduleName, permissions) => hasActionPermission(moduleName, 'CanDelete', permissions);
export const canApprove = (moduleName, permissions) => hasActionPermission(moduleName, 'CanApprove', permissions);
export const canExport = (moduleName, permissions) => hasActionPermission(moduleName, 'CanExport', permissions);
export const canPrint = (moduleName, permissions) => hasActionPermission(moduleName, 'CanPrint', permissions);
export const canAssign = (moduleName, permissions) => hasActionPermission(moduleName, 'CanAssign', permissions);
export const canTransfer = (moduleName, permissions) => hasActionPermission(moduleName, 'CanTransfer', permissions);
export const canReceive = (moduleName, permissions) => hasActionPermission(moduleName, 'CanReceive', permissions);
