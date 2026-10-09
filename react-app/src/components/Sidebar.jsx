import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { canAccessPath, getStoredPermissions } from '../utils/permissions';

function Sidebar() {
  const location = useLocation();
  const [openSubmenu, setOpenSubmenu] = useState('');
  const permissions = getStoredPermissions();

  const currentUserRaw = localStorage.getItem('ftims_user');
  const currentUser = currentUserRaw ? JSON.parse(currentUserRaw) : null;
  const currentRole = String(currentUser?.roleName ?? currentUser?.RoleName ?? currentUser?.userType ?? currentUser?.UserType ?? '').toLowerCase().trim();
  const isHardSuperAdmin = currentRole === 'super admin' || currentRole === 'superadmin';

  const canShow = (path) => canAccessPath(path, permissions);
  const canShowAny = (paths) => (Array.isArray(paths) ? paths : []).some((p) => canShow(p));

  const canShowUserManagement = () =>
    isHardSuperAdmin ||
    ['/user-management/add-user', '/user-management/view-user', '/user-management/role-master', '/user-management/role-permissions'].some((p) =>
      canShow(p)
    );

  const toggleSubmenu = (menu) => {
    setOpenSubmenu(openSubmenu === menu ? '' : menu);
  };

  const isActive = (path) => (location.pathname === path ? 'active' : '');

  useEffect(() => {
    if (location.pathname.startsWith('/file-management')) setOpenSubmenu('file');
    else if (location.pathname.startsWith('/master')) setOpenSubmenu('masters');
    else if (location.pathname.startsWith('/circulation')) setOpenSubmenu('circulation');
    else if (location.pathname.startsWith('/inventory')) setOpenSubmenu('inventory');
    else if (location.pathname.startsWith('/rfid')) setOpenSubmenu('rfid');
    else if (location.pathname.startsWith('/reports')) setOpenSubmenu('reports');
    else if (location.pathname.startsWith('/security')) setOpenSubmenu('security');
    else if (location.pathname.startsWith('/user-management')) setOpenSubmenu('users');
    else if (location.pathname.startsWith('/settings')) setOpenSubmenu('settings');
  }, [location.pathname]);

  return (
    <nav className="sidebar">
      <div className="sidebar-header">
        <h5 className="mb-0 text-white">FTIMS Navigation</h5>
      </div>

      <ul className="sidebar-menu">
        <li className="menu-header">Main Navigation</li>
        {canShow('/dashboard') && (
          <li className={isActive('/dashboard')}>
            <Link to="/dashboard"><i className="bi bi-speedometer2"></i> Dashboard</Link>
          </li>
        )}

        <li className="menu-header">Modules</li>

        {/* File Management */}
        {canShowAny(['/file-management/add-file', '/file-management/modify-file', '/file-management/view-files', '/circulation/file-movement']) && (
          <li className={`has-submenu ${openSubmenu === 'file' ? 'active' : ''}`}>
            <a href="#" onClick={(e) => { e.preventDefault(); toggleSubmenu('file'); }}>
              <i className="bi bi-folder2-open"></i> File Management
              <i className="bi bi-chevron-down float-end mt-1"></i>
            </a>
            <ul className="submenu" style={{ display: openSubmenu === 'file' ? 'block' : 'none' }}>
              {canShow('/file-management/add-file') && <li className={isActive('/file-management/add-file')}><Link to="/file-management/add-file">Add File</Link></li>}
              {canShow('/file-management/modify-file') && <li className={isActive('/file-management/modify-file')}><Link to="/file-management/modify-file">Modify File</Link></li>}
              {canShow('/file-management/view-files') && <li className={isActive('/file-management/view-files')}><Link to="/file-management/view-files">View Files</Link></li>}
            </ul>
          </li>
        )}

        {/* Master Management */}
        {canShowAny(['/master/department', '/master/rank', '/master/location', '/master/reader', '/master/compactor', '/master/rack', '/master/shelf']) && (
          <li className={`has-submenu ${openSubmenu === 'masters' ? 'active' : ''}`}>
            <a href="#" onClick={(e) => { e.preventDefault(); toggleSubmenu('masters'); }}>
              <i className="bi bi-database"></i> Master Management
              <i className="bi bi-chevron-down float-end mt-1"></i>
            </a>
            <ul className="submenu" style={{ display: openSubmenu === 'masters' ? 'block' : 'none' }}>
              {canShow('/master/department') && <li className={isActive('/master/department')}><Link to="/master/department">Department Master</Link></li>}
              {canShow('/master/rank') && <li className={isActive('/master/rank')}><Link to="/master/rank">Rank Master</Link></li>}
              {canShow('/master/location') && <li className={isActive('/master/location')}><Link to="/master/location">Location Master</Link></li>}
              {canShow('/master/reader') && <li className={isActive('/master/reader')}><Link to="/master/reader">Reader Master</Link></li>}
              {canShow('/master/compactor') && <li className={isActive('/master/compactor')}><Link to="/master/compactor">Compactor Master</Link></li>}
              {canShow('/master/rack') && <li className={isActive('/master/rack')}><Link to="/master/rack">Rack Master</Link></li>}
              {canShow('/master/shelf') && <li className={isActive('/master/shelf')}><Link to="/master/shelf">Shelf Master</Link></li>}
            </ul>
          </li>
        )}

        {/* Circulation */}
        {canShowAny(['/circulation/file-movement', '/circulation/issue-file', '/circulation/deposit-file', '/circulation/transfer-file', '/circulation/transfer-location', '/circulation/history', '/circulation/file-renewal', '/circulation/file-destruction']) && (
          <li className={`nav-item ${openSubmenu === 'circulation' ? 'active' : ''}`}>
            <a href="#" className="nav-link" onClick={(e) => { e.preventDefault(); toggleSubmenu('circulation'); }}>
              <i className="bi bi-arrow-repeat me-2"></i> Circulation Management
              <i className="bi bi-chevron-down float-end mt-1"></i>
            </a>
            <ul className="submenu" style={{ display: openSubmenu === 'circulation' ? 'block' : 'none' }}>
              {canShow('/circulation/file-movement') && <li className={isActive('/circulation/file-movement')}><Link to="/circulation/file-movement">Movement Timeline</Link></li>}
              {canShow('/circulation/issue-file') && <li className={isActive('/circulation/issue-file')}><Link to="/circulation/issue-file">Issue File</Link></li>}
              {canShow('/circulation/deposit-file') && <li className={isActive('/circulation/deposit-file')}><Link to="/circulation/deposit-file">Deposit File</Link></li>}
              {canShow('/circulation/transfer-file') && <li className={isActive('/circulation/transfer-file')}><Link to="/circulation/transfer-file">Transfer File</Link></li>}
              {canShow('/circulation/transfer-location') && <li className={isActive('/circulation/transfer-location')}><Link to="/circulation/transfer-location">Transfer Location</Link></li>}
              {canShow('/circulation/history') && <li className={isActive('/circulation/history')}><Link to="/circulation/history">Circulation History</Link></li>}
              {canShow('/circulation/file-renewal') && <li className={isActive('/circulation/file-renewal')}><Link to="/circulation/file-renewal">File Renewal</Link></li>}
              {canShow('/circulation/file-destruction') && <li className={isActive('/circulation/file-destruction')}><Link to="/circulation/file-destruction">File Destruction</Link></li>}
            </ul>
          </li>
        )}

        {/* Inventory Module */}
        {canShowAny(['/inventory/dashboard', '/inventory/start-inventory', '/inventory/missing-files', '/inventory/audited-files', '/inventory/mislocated-files', '/inventory/file-search', '/inventory/history']) && (
          <li className={`nav-item ${openSubmenu === 'inventory' ? 'active' : ''}`}>
            <a href="#" className="nav-link" onClick={(e) => { e.preventDefault(); toggleSubmenu('inventory'); }}>
              <i className="bi bi-boxes me-2"></i> Inventory Management
              <i className="bi bi-chevron-down float-end mt-1"></i>
            </a>
            <ul className="submenu" style={{ display: openSubmenu === 'inventory' ? 'block' : 'none' }}>
              {canShow('/inventory/dashboard') && <li className={isActive('/inventory/dashboard')}><Link to="/inventory/dashboard">Inventory Dashboard</Link></li>}
              {canShow('/inventory/start-inventory') && <li className={isActive('/inventory/start-inventory')}><Link to="/inventory/start-inventory">Start Inventory</Link></li>}
              {canShow('/inventory/audited-files') && <li className={isActive('/inventory/audited-files')}><Link to="/inventory/audited-files">Audited Files</Link></li>}
              {canShow('/inventory/missing-files') && <li className={isActive('/inventory/missing-files')}><Link to="/inventory/missing-files">Missing Files</Link></li>}
              {canShow('/inventory/mislocated-files') && <li className={isActive('/inventory/mislocated-files')}><Link to="/inventory/mislocated-files">Mis-Located Files</Link></li>}
              {canShow('/inventory/file-search') && <li className={isActive('/inventory/file-search')}><Link to="/inventory/file-search">File Search</Link></li>}
              {canShow('/inventory/history') && <li className={isActive('/inventory/history')}><Link to="/inventory/history">Inventory History</Link></li>}
            </ul>
          </li>
        )}

        {/* RFID Management Module */}
        {canShowAny(['/rfid/dashboard', '/rfid/reader-monitoring', '/rfid/reader-status', '/rfid/health-monitoring', '/rfid/communication-logs', '/rfid/read-events']) && (
          <li className={`nav-item ${openSubmenu === 'rfid' ? 'active' : ''}`}>
            <a href="#" className="nav-link" onClick={(e) => { e.preventDefault(); toggleSubmenu('rfid'); }}>
              <i className="bi bi-broadcast me-2"></i> RFID Management
              <i className="bi bi-chevron-down float-end mt-1"></i>
            </a>
            <ul className="submenu" style={{ display: openSubmenu === 'rfid' ? 'block' : 'none' }}>
              {canShow('/rfid/dashboard') && <li className={isActive('/rfid/dashboard')}><Link to="/rfid/dashboard">RFID Dashboard</Link></li>}
              {canShow('/rfid/reader-monitoring') && <li className={isActive('/rfid/reader-monitoring')}><Link to="/rfid/reader-monitoring">Reader Monitoring</Link></li>}
              {canShow('/rfid/reader-status') && <li className={isActive('/rfid/reader-status')}><Link to="/rfid/reader-status">Reader Status Dashboard</Link></li>}
              {canShow('/rfid/health-monitoring') && <li className={isActive('/rfid/health-monitoring')}><Link to="/rfid/health-monitoring">Health Monitoring</Link></li>}
              {canShow('/rfid/communication-logs') && <li className={isActive('/rfid/communication-logs')}><Link to="/rfid/communication-logs">Communication Logs</Link></li>}
              {canShow('/rfid/read-events') && <li className={isActive('/rfid/read-events')}><Link to="/rfid/read-events">Read Events</Link></li>}
            </ul>
          </li>
        )}

        {/* Reports */}
        {canShowAny(['/reports/file-report', '/reports/tagging-report', '/reports/issue-deposit-report', '/reports/user-master-report', '/reports/individual-file-issue-report', '/reports/destroyed-files-report', '/reports/unauthorized-movement-report', '/reports/file-renewal-report', '/reports/employee-activity-report']) && (
          <li className={`has-submenu ${openSubmenu === 'reports' ? 'active' : ''}`}>
            <a href="#" onClick={(e) => { e.preventDefault(); toggleSubmenu('reports'); }}>
              <i className="bi bi-bar-chart-line"></i> Reports
              <i className="bi bi-chevron-down float-end mt-1"></i>
            </a>
            <ul className="submenu" style={{ display: openSubmenu === 'reports' ? 'block' : 'none' }}>
              {canShow('/reports/file-report') && <li className={isActive('/reports/file-report')}><Link to="/reports/file-report">File Report</Link></li>}
              {canShow('/reports/tagging-report') && <li className={isActive('/reports/tagging-report')}><Link to="/reports/tagging-report">Tagging Report</Link></li>}
              {canShow('/reports/issue-deposit-report') && <li className={isActive('/reports/issue-deposit-report')}><Link to="/reports/issue-deposit-report">Issue Deposit Report</Link></li>}
              {canShow('/reports/user-master-report') && <li className={isActive('/reports/user-master-report')}><Link to="/reports/user-master-report">User Master</Link></li>}
              {canShow('/reports/individual-file-issue-report') && <li className={isActive('/reports/individual-file-issue-report')}><Link to="/reports/individual-file-issue-report">Individual File Issue</Link></li>}
              {canShow('/reports/destroyed-files-report') && <li className={isActive('/reports/destroyed-files-report')}><Link to="/reports/destroyed-files-report">Destroyed Files</Link></li>}
              {canShow('/reports/unauthorized-movement-report') && <li className={isActive('/reports/unauthorized-movement-report')}><Link to="/reports/unauthorized-movement-report">Unauthorized Movement</Link></li>}
              {canShow('/reports/file-renewal-report') && <li className={isActive('/reports/file-renewal-report')}><Link to="/reports/file-renewal-report">File Renewal</Link></li>}
              {canShow('/reports/employee-activity-report') && <li className={isActive('/reports/employee-activity-report')}><Link to="/reports/employee-activity-report">Employee Activity</Link></li>}
            </ul>
          </li>
        )}

        {/* Security */}
        {canShowAny(['/security/unauthorized-movement-log', '/security/user-activity-tracker']) && (
          <li className={`has-submenu ${openSubmenu === 'security' ? 'active' : ''}`}>
            <a href="#" onClick={(e) => { e.preventDefault(); toggleSubmenu('security'); }}>
              <i className="bi bi-shield-exclamation"></i> Security
              <i className="bi bi-chevron-down float-end mt-1"></i>
            </a>
            <ul className="submenu" style={{ display: openSubmenu === 'security' ? 'block' : 'none' }}>
              {canShow('/security/unauthorized-movement-log') && <li className={isActive('/security/unauthorized-movement-log')}><Link to="/security/unauthorized-movement-log">Unauthorized Log</Link></li>}
              {canShow('/security/user-activity-tracker') && <li className={isActive('/security/user-activity-tracker')}><Link to="/security/user-activity-tracker">User Activity Tracker</Link></li>}
            </ul>
          </li>
        )}

        {(canShowUserManagement() || (isHardSuperAdmin && canShow('/settings/dashboard-image'))) && <li className="menu-header">Administration</li>}
        {/* User Management */}
        {canShowUserManagement() && (
          <li className={`has-submenu ${openSubmenu === 'users' ? 'active' : ''}`}>
            <a href="#" onClick={(e) => { e.preventDefault(); toggleSubmenu('users'); }}>
              <i className="bi bi-people"></i> User Management
              <i className="bi bi-chevron-down float-end mt-1"></i>
            </a>
            <ul className="submenu" style={{ display: openSubmenu === 'users' ? 'block' : 'none' }}>
              {canShow('/user-management/view-user') && <li className={isActive('/user-management/view-user')}><Link to="/user-management/view-user">View Users</Link></li>}
              {canShow('/user-management/add-user') && <li className={isActive('/user-management/add-user')}><Link to="/user-management/add-user">Add User</Link></li>}
              {canShow('/user-management/role-master') && <li className={isActive('/user-management/role-master')}><Link to="/user-management/role-master">Role Master</Link></li>}
              {canShow('/user-management/role-permissions') && <li className={isActive('/user-management/role-permissions')}><Link to="/user-management/role-permissions">Role Permissions</Link></li>}
            </ul>
          </li>
        )}

        {/* Settings */}
        {isHardSuperAdmin && canShow('/settings/dashboard-image') && (
          <li className={`has-submenu ${openSubmenu === 'settings' ? 'active' : ''}`}>
            <a href="#" onClick={(e) => { e.preventDefault(); toggleSubmenu('settings'); }}>
              <i className="bi bi-gear"></i> Settings
              <i className="bi bi-chevron-down float-end mt-1"></i>
            </a>
            <ul className="submenu" style={{ display: openSubmenu === 'settings' ? 'block' : 'none' }}>
              <li className={isActive('/settings/dashboard-image')}><Link to="/settings/dashboard-image">Dashboard Image</Link></li>
              <li className={isActive('/settings/application-settings')}><Link to="/settings/application-settings">Application Settings</Link></li>
              <li className={isActive('/settings/system-configuration')}><Link to="/settings/system-configuration">System Configuration</Link></li>
            </ul>
          </li>
        )}
      </ul>
    </nav>
  );
}

export default Sidebar;
