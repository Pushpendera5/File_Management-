import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { canAccessPath } from '../utils/permissions';

const MAIN_MODULE_DEFS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    prefix: '/dashboard',
    icon: 'bi-speedometer2',
    candidates: ['/dashboard']
  },
  {
    id: 'master',
    label: 'Master Management',
    prefix: '/master',
    icon: 'bi-database-gear',
    candidates: [
      '/master/department',
      '/master/location',
      '/master/compactor',
      '/master/rack',
      '/master/shelf',
      '/master/rank'
    ]
  },
  {
    id: 'files',
    label: 'File Management',
    prefix: '/file-management',
    icon: 'bi-folder2-open',
    candidates: [
      '/file-management/add-file',
      '/file-management/modify-file',
      '/file-management/view-files',
      '/circulation/file-movement'
    ]
  },
  {
    id: 'circulation',
    label: 'Circulation',
    prefix: '/circulation',
    icon: 'bi-arrow-left-right',
    candidates: [
      '/circulation/file-movement',
      '/circulation/issue-file',
      '/circulation/deposit-file',
      '/circulation/transfer-file',
      '/circulation/transfer-location',
      '/circulation/history',
      '/circulation/file-renewal',
      '/circulation/file-destruction'
    ]
  },
  {
    id: 'inventory',
    label: 'Inventory',
    prefix: '/inventory',
    icon: 'bi-boxes',
    candidates: [
      '/inventory/dashboard',
      '/inventory/start-inventory',
      '/inventory/missing-files',
      '/inventory/audited-files',
      '/inventory/mis-located',
      '/inventory/file-search',
      '/inventory/history'
    ]
  },
  {
    id: 'rfid',
    label: 'RFID',
    prefix: '/rfid',
    icon: 'bi-broadcast-pin',
    candidates: [
      '/rfid/dashboard',
      '/rfid/reader-master',
      '/rfid/reader-monitoring',
      '/rfid/reader-status',
      '/rfid/health-monitoring',
      '/rfid/communication-logs',
      '/rfid/read-events',
      '/rfid/device-diagnostics',
      '/rfid/fixed-reader',
      '/rfid/desktop-reader',
      '/rfid/handheld-reader'
    ]
  },
  {
    id: 'security',
    label: 'Security',
    prefix: '/security',
    icon: 'bi-shield-check',
    candidates: [
      '/security/unauthorized-movement-log',
      '/security/user-activity-tracker'
    ]
  },
  {
    id: 'reports',
    label: 'Reports',
    prefix: '/reports',
    icon: 'bi-file-earmark-bar-graph',
    candidates: [
      '/reports/file-report',
      '/reports/tagging-report',
      '/reports/issue-deposit-report',
      '/reports/user-master-report',
      '/reports/individual-file-issue-report',
      '/reports/destroyed-files-report',
      '/reports/unauthorized-movement-report',
      '/reports/file-renewal-report',
      '/reports/employee-activity-report'
    ]
  },
  {
    id: 'settings',
    label: 'Settings',
    prefix: '/settings',
    icon: 'bi-gear-fill',
    candidates: [
      '/settings/dashboard-image',
      '/settings/application-settings',
      '/settings/system-configuration'
    ]
  },
  {
    id: 'users',
    label: 'Users',
    prefix: '/user-management',
    icon: 'bi-people',
    candidates: [
      '/user-management/view-user',
      '/user-management/add-user',
      '/user-management/role-master',
      '/user-management/role-permissions'
    ]
  }
];

export default function MainNav() {
  const location = useLocation();
  const path = location.pathname;

  const mainModules = MAIN_MODULE_DEFS.map((mod) => {
    const allowedPath = mod.candidates.find((candidate) => canAccessPath(candidate));
    if (!allowedPath) return null;
    return {
      ...mod,
      path: allowedPath
    };
  }).filter(Boolean);

  return (
    <div className="bg-white border-bottom shadow-sm" style={{ zIndex: 998, position: 'relative' }}>
      <div className="d-flex overflow-auto px-2" style={{ whiteSpace: 'nowrap' }}>
        {mainModules.map((mod) => {
          const isActive = path.startsWith(mod.prefix);
          return (
            <Link
              key={mod.id}
              to={mod.path}
              className={`text-decoration-none py-3 px-4 d-inline-block fw-bold ${isActive ? 'text-primary' : 'text-muted'}`}
              style={{
                borderBottom: isActive ? '3px solid var(--primary-bg)' : '3px solid transparent',
                transition: 'all 0.2s ease',
                fontFamily: 'Rajdhani',
                letterSpacing: '0.5px',
                textTransform: 'uppercase',
                fontSize: '14px'
              }}
            >
              <i className={`bi ${mod.icon} me-2 ${isActive ? 'text-primary' : ''}`}></i>
              {mod.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
