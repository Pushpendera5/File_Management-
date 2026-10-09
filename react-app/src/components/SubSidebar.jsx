import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { canAccessPath } from '../utils/permissions';

export default function SubSidebar() {
  const location = useLocation();
  const path = location.pathname;

  const moduleConfig = {
    '/dashboard': {
      title: 'Main Dashboard',
      color: '#3b82f6',
      links: [{ label: 'View Dashboard', path: '/dashboard', icon: 'bi-display' }]
    },
    '/master': {
      title: 'Storage Master',
      color: '#10b981',
      links: [
        { label: 'Department Master', path: '/master/department', icon: 'bi-diagram-3' },
        { label: 'Location Master', path: '/master/location', icon: 'bi-geo-alt' },
        { label: 'Compactor Master', path: '/master/compactor', icon: 'bi-hdd' },
        { label: 'Rack Master', path: '/master/rack', icon: 'bi-archive' },
        { label: 'Shelf Master', path: '/master/shelf', icon: 'bi-bookshelf' },
        { label: 'Rank Master', path: '/master/rank', icon: 'bi-award' }
      ]
    },
    '/file-management': {
      title: 'File Management',
      color: '#f59e0b',
      links: [
        { label: 'Registration', path: '/file-management/add-file', icon: 'bi-file-earmark-plus' },
        { label: 'Modification', path: '/file-management/modify-file', icon: 'bi-pencil-square' },
        { label: 'Details/Tracking', path: '/file-management/view-files', icon: 'bi-search' }
      ]
    },
    '/circulation': {
      title: 'Circulation',
      color: '#0ea5e9',
      links: [
        { label: 'Movement Timeline', path: '/circulation/file-movement', icon: 'bi-arrow-left-right' },
        { label: 'Issue File', path: '/circulation/issue-file', icon: 'bi-box-arrow-right' },
        { label: 'Deposit File', path: '/circulation/deposit-file', icon: 'bi-box-arrow-in-left' },
        { label: 'Transfer File', path: '/circulation/transfer-file', icon: 'bi-arrow-left-right' },
        { label: 'Transfer Location', path: '/circulation/transfer-location', icon: 'bi-geo-alt' },
        { label: 'History', path: '/circulation/history', icon: 'bi-clock-history' },
        { label: 'File Renewal', path: '/circulation/file-renewal', icon: 'bi-arrow-clockwise' },
        { label: 'File Destruction', path: '/circulation/file-destruction', icon: 'bi-trash3' }
      ]
    },
    '/inventory': {
      title: 'Inventory',
      color: '#f43f5e',
      links: [
        { label: 'Dashboard', path: '/inventory/dashboard', icon: 'bi-pie-chart' },
        { label: 'Start Inventory', path: '/inventory/start-inventory', icon: 'bi-play-circle' },
        { label: 'Missing Files', path: '/inventory/missing-files', icon: 'bi-exclamation-triangle' },
        { label: 'Reconciliation', path: '/inventory/audited-files', icon: 'bi-check2-all' }
      ]
    },
    '/rfid': {
      title: 'RFID Management',
      color: '#64748b',
      links: [
        { label: 'Dashboard', path: '/rfid/dashboard', icon: 'bi-activity' },
        { label: 'Reader Master', path: '/rfid/reader-master', icon: 'bi-router' },
        { label: 'Monitoring', path: '/rfid/reader-monitoring', icon: 'bi-pc-display-horizontal' }
      ]
    },
    '/security': {
      title: 'Security',
      color: '#f43f5e',
      links: [
        { label: 'Unauthorized Log', path: '/security/unauthorized-movement-log', icon: 'bi-shield-exclamation' },
        { label: 'User Activity', path: '/security/user-activity-tracker', icon: 'bi-person-lines-fill' }
      ]
    },
    '/reports': {
      title: 'Reports',
      color: '#3b82f6',
      links: [
        { label: 'File Report', path: '/reports/file-report', icon: 'bi-file-text' },
        { label: 'Tagging Report', path: '/reports/tagging-report', icon: 'bi-upc' },
        { label: 'Issue/Deposit', path: '/reports/issue-deposit-report', icon: 'bi-arrow-repeat' },
        { label: 'User Master', path: '/reports/user-master-report', icon: 'bi-people' },
        { label: 'Individual File Issue', path: '/reports/individual-file-issue-report', icon: 'bi-file-earmark-person' },
        { label: 'Destroyed Files', path: '/reports/destroyed-files-report', icon: 'bi-trash3' },
        { label: 'Unauthorized Move', path: '/reports/unauthorized-movement-report', icon: 'bi-shield-x' },
        { label: 'File Renewal', path: '/reports/file-renewal-report', icon: 'bi-arrow-clockwise' },
        { label: 'Employee Activity', path: '/reports/employee-activity-report', icon: 'bi-person-lines-fill' }
      ]
    },

    '/user-management': {
      title: 'User Management',
      color: '#f59e0b',
      links: [
        { label: 'View Users', path: '/user-management/view-user', icon: 'bi-people' },
        { label: 'Add User', path: '/user-management/add-user', icon: 'bi-person-plus' },
        { label: 'Role Master', path: '/user-management/role-master', icon: 'bi-shield-lock' },
        { label: 'Role/Permissions', path: '/user-management/role-permissions', icon: 'bi-key' }
      ]
    }
  };

  let currentModule = null;
  const prefixes = Object.keys(moduleConfig);
  for (let prefix of prefixes) {
    if (path.startsWith(prefix)) {
      currentModule = moduleConfig[prefix];
      break;
    }
  }

  if (currentModule) {
    currentModule = {
      ...currentModule,
      links: currentModule.links.filter((link) => canAccessPath(link.path))
    };
  }

  // If no module matches or we are on hub, hide
  if (!currentModule || path === '/hub' || currentModule.links.length === 0) {
    return null;
  }

  return (
    <div className="border-end flex-shrink-0" style={{ width: '170px', minHeight: 'calc(100vh - 100px)', backgroundColor: 'var(--card-bg)' }}>
      <div className="px-2 py-2 border-bottom" style={{ backgroundColor: 'var(--bg-light)' }}>
        <small className="mb-0 fw-bold text-uppercase d-block" style={{ fontFamily: 'Rajdhani', letterSpacing: '0.5px', color: currentModule.color, fontSize: '12px' }}>
          <i className="bi bi-diagram-3-fill me-1 opacity-75"></i> {currentModule.title}
        </small>
      </div>
      <div className="list-group list-group-flush">
        {currentModule.links.map((link, idx) => {
          const isActive = path === link.path;
          return (
            <Link 
              key={idx} 
              to={link.path} 
              className={`list-group-item list-group-item-action d-flex align-items-center py-1 px-2 ${isActive ? 'fw-bold' : ''}`}
              style={{ 
                borderLeft: isActive ? `3px solid ${currentModule.color}` : '3px solid transparent',
                fontSize: '11.5px',
                color: isActive ? currentModule.color : 'var(--text-muted)',
                backgroundColor: isActive ? `${currentModule.color}15` : 'transparent',
                transition: 'all 0.2s ease',
                borderBottom: 'none'
              }}
            >
              <i className={`bi ${link.icon} me-1 ${isActive ? '' : 'opacity-75'}`} style={{ fontSize: '12px' }}></i>
              {link.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
