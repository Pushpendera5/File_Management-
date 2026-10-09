import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';
import AuthLayout from '../layouts/AuthLayout';
import { canAccessPath, clearStoredPermissions } from '../utils/permissions';

const AUTH_SESSION_KEY = 'ftims_session_authenticated';

const clearAuthStorage = () => {
  sessionStorage.removeItem('ftims_token');
  localStorage.removeItem('ftims_token');
  localStorage.removeItem('ftims_user');
  clearStoredPermissions();
  sessionStorage.removeItem(AUTH_SESSION_KEY);
};

const parseJwtPayload = (token) => {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  const payloadRaw = atob(padded);
  return JSON.parse(payloadRaw);
};

const isTokenValid = () => {
  const token = sessionStorage.getItem('ftims_token') || localStorage.getItem('ftims_token');
  if (!token) return false;

  try {
    const payload = parseJwtPayload(token);
    if (!payload || typeof payload.exp !== 'number') return false;
    return payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
};

const isUiSessionValid = () => sessionStorage.getItem(AUTH_SESSION_KEY) === '1';

const isAuthenticated = () => {
  const valid = isTokenValid() && isUiSessionValid();
  if (!valid) clearAuthStorage();
  return valid;
};

const ProtectedRoute = ({ children }) => {
  const location = useLocation();
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!canAccessPath(location.pathname)) {
    return <Navigate to="/hub" replace />;
  }

  return children;
};

const PublicOnlyRoute = ({ children }) => {
  return isAuthenticated() ? <Navigate to="/hub" replace /> : children;
};

// Shared placeholder for modules not yet generated
const Placeholder = ({ title }) => (
  <div className="card m-4">
    <div className="card-body text-center py-5 text-muted">
      <i className="bi bi-tools" style={{ fontSize: '3rem' }}></i>
      <h4 className="mt-3">{title}</h4>
      <p>This module is under construction.</p>
    </div>
  </div>
);

// We will import actual pages as we build them.
// For now, we will map everything to a Placeholder to satisfy the router.

import Login from '../pages/Auth/Login';
import Dashboard from '../pages/Dashboard/Dashboard';
import ModuleHub from '../pages/Dashboard/ModuleHub';
import AddFile from '../pages/FileManagement/AddFile';
import ModifyFile from '../pages/FileManagement/ModifyFile';
import ViewFiles from '../pages/FileManagement/ViewFiles';

import RankMaster from '../pages/MasterManagement/RankMaster';
import LocationMaster from '../pages/MasterManagement/LocationMaster';
import DepartmentMaster from '../pages/MasterManagement/DepartmentMaster';
import ReaderMaster from '../pages/MasterManagement/ReaderMaster';
import CompactorMaster from '../pages/MasterManagement/CompactorMaster';
import RackMaster from '../pages/MasterManagement/RackMaster';
import ShelfMaster from '../pages/MasterManagement/ShelfMaster';

import IssueFile from '../pages/Circulation/IssueFile';
import DepositFile from '../pages/Circulation/DepositFile';
import TransferFile from '../pages/Circulation/TransferFile';
import TransferLocation from '../pages/Circulation/TransferLocation';
import CirculationHistory from '../pages/Circulation/CirculationHistory';

import InventoryDashboard from '../pages/Inventory/InventoryDashboard';
import StartInventory from '../pages/Inventory/StartInventory';
import MissingFiles from '../pages/Inventory/MissingFiles';
import MisLocatedFiles from '../pages/Inventory/MisLocatedFiles';
import InventoryHistory from '../pages/Inventory/InventoryHistory';
import AuditedFiles from '../pages/Inventory/AuditedFiles';
import FileSearch from '../pages/Inventory/FileSearch';

import FixedReaderMapping from '../pages/RFIDManagement/FixedReaderMapping';
import DesktopReaderMapping from '../pages/RFIDManagement/DesktopReaderMapping';
import HandheldReaderMapping from '../pages/RFIDManagement/HandheldReaderMapping';


import RFIDDashboard from '../pages/RFIDManagement/RFIDDashboard';
import ReaderMonitoring from '../pages/RFIDManagement/ReaderMonitoring';
import ReaderStatus from '../pages/RFIDManagement/ReaderStatus';

import ReaderHealthMonitoring from '../pages/RFIDManagement/ReaderHealthMonitoring';
import CommunicationLogs from '../pages/RFIDManagement/CommunicationLogs';
import RFIDReadEvents from '../pages/RFIDManagement/RFIDReadEvents';
import FileMovementTracking from '../pages/RFIDManagement/FileMovementTracking';
import DeviceDiagnostics from '../pages/RFIDManagement/DeviceDiagnostics';

import FileRenewal from '../pages/FileLifecycle/FileRenewal';
import FileDestruction from '../pages/FileLifecycle/FileDestruction';

import FileReport from '../pages/Reports/FileReport';
import TaggingReport from '../pages/Reports/TaggingReport';
import IssueDepositReport from '../pages/Reports/IssueDepositReport';
import UserMasterReport from '../pages/Reports/UserMasterReport';
import IndividualFileIssueReport from '../pages/Reports/IndividualFileIssueReport';
import DestroyedFilesReport from '../pages/Reports/DestroyedFilesReport';
import UnauthorizedMovementReport from '../pages/Reports/UnauthorizedMovementReport';
import FileRenewalReport from '../pages/Reports/FileRenewalReport';
import EmployeeActivityReport from '../pages/Reports/EmployeeActivityReport';


import UnauthorizedMovementLog from '../pages/Security/UnauthorizedMovementLog';
import UserActivityTracker from '../pages/Security/UserActivityTracker';

import AddUser from '../pages/UserManagement/AddUser';
import ViewUser from '../pages/UserManagement/ViewUser';
import RoleMaster from '../pages/UserManagement/RoleMaster';
import RolePermissions from '../pages/UserManagement/RolePermissions';

function ModuleRedirect({ candidates }) {
  const allowed = (Array.isArray(candidates) ? candidates : []).find((p) => canAccessPath(p));
  if (allowed) {
    return <Navigate to={allowed} replace />;
  }
  return <Navigate to="/hub" replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to={isAuthenticated() ? '/hub' : '/login'} replace />} />

      {/* Auth Routes */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} />
      </Route>

      {/* Main App Routes */}
      <Route element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
        
        {/* Hub */}
        <Route path="/hub" element={<ModuleHub />} />

        {/* Dashboard */}
        <Route path="/dashboard" element={<Dashboard />} />

        {/* Main Module Base Redirects */}
        <Route path="/file-management" element={<ModuleRedirect candidates={['/file-management/add-file', '/file-management/modify-file', '/file-management/view-files', '/circulation/file-movement']} />} />
        <Route path="/master" element={<ModuleRedirect candidates={['/master/department', '/master/location', '/master/compactor', '/master/rack', '/master/shelf', '/master/rank']} />} />
        <Route path="/circulation" element={<ModuleRedirect candidates={['/circulation/file-movement', '/circulation/issue-file', '/circulation/deposit-file', '/circulation/transfer-file', '/circulation/transfer-location', '/circulation/history', '/circulation/file-renewal', '/circulation/file-destruction']} />} />
        <Route path="/inventory" element={<ModuleRedirect candidates={['/inventory/dashboard', '/inventory/start-inventory', '/inventory/missing-files', '/inventory/audited-files', '/inventory/mis-located', '/inventory/file-search', '/inventory/history']} />} />
        <Route path="/rfid" element={<ModuleRedirect candidates={['/rfid/dashboard', '/rfid/reader-master', '/rfid/reader-monitoring', '/rfid/reader-status', '/rfid/health-monitoring', '/rfid/communication-logs', '/rfid/read-events', '/rfid/device-diagnostics']} />} />
        <Route path="/reports" element={<ModuleRedirect candidates={['/reports/file-report', '/reports/tagging-report', '/reports/issue-deposit-report', '/reports/user-master-report', '/reports/individual-file-issue-report', '/reports/destroyed-files-report', '/reports/unauthorized-movement-report', '/reports/file-renewal-report', '/reports/employee-activity-report']} />} />
        <Route path="/security" element={<ModuleRedirect candidates={['/security/unauthorized-movement-log', '/security/user-activity-tracker']} />} />
        <Route path="/user-management" element={<ModuleRedirect candidates={['/user-management/view-user', '/user-management/add-user', '/user-management/role-master', '/user-management/role-permissions']} />} />
        <Route path="/settings" element={<ModuleRedirect candidates={['/settings/dashboard-image', '/settings/application-settings', '/settings/system-configuration']} />} />

        {/* File Management */}
        <Route path="/file-management/add-file" element={<AddFile />} />
        <Route path="/file-management/modify-file" element={<ModifyFile />} />
        <Route path="/file-management/view-files" element={<ViewFiles />} />

        {/* Storage Master Management */}
        <Route path="/master/department" element={<DepartmentMaster />} />
        <Route path="/master/location" element={<LocationMaster />} />
        <Route path="/master/compactor" element={<CompactorMaster />} />
        <Route path="/master/rack" element={<RackMaster />} />
        <Route path="/master/shelf" element={<ShelfMaster />} />
        <Route path="/master/rank" element={<RankMaster />} />

        {/* Circulation */}
        <Route path="/circulation/file-movement" element={<FileMovementTracking />} />
        <Route path="/circulation/issue-file" element={<IssueFile />} />
        <Route path="/circulation/deposit-file" element={<DepositFile />} />
        <Route path="/circulation/transfer-file" element={<TransferFile />} />
        <Route path="/circulation/transfer-location" element={<TransferLocation />} />
        <Route path="/circulation/history" element={<CirculationHistory />} />
        <Route path="/circulation/file-renewal" element={<FileRenewal />} />
        <Route path="/circulation/file-destruction" element={<FileDestruction />} />

        {/* Inventory */}
        <Route path="/inventory/dashboard" element={<InventoryDashboard />} />
        <Route path="/inventory/start-inventory" element={<StartInventory />} />
        <Route path="/inventory/missing-files" element={<MissingFiles />} />
        <Route path="/inventory/mis-located" element={<MisLocatedFiles />} />
        <Route path="/inventory/history" element={<InventoryHistory />} />
        <Route path="/inventory/audited-files" element={<AuditedFiles />} />
        <Route path="/inventory/file-search" element={<FileSearch />} />


        {/* RFID Management */}
        <Route path="/rfid/dashboard" element={<RFIDDashboard />} />
        <Route path="/rfid/reader-master" element={<ReaderMaster />} />
        <Route path="/rfid/reader-monitoring" element={<ReaderMonitoring />} />
        <Route path="/rfid/reader-status" element={<ReaderStatus />} />
        <Route path="/rfid/health-monitoring" element={<ReaderHealthMonitoring />} />
        <Route path="/rfid/communication-logs" element={<CommunicationLogs />} />
        <Route path="/rfid/read-events" element={<RFIDReadEvents />} />
        <Route path="/rfid/file-movement" element={<FileMovementTracking />} />
        <Route path="/rfid/fixed-reader" element={<FixedReaderMapping />} />
        <Route path="/rfid/desktop-reader" element={<DesktopReaderMapping />} />
        <Route path="/rfid/handheld-reader" element={<HandheldReaderMapping />} />

        {/* Reports */}
        <Route path="/reports/file-report" element={<FileReport />} />
        <Route path="/reports/tagging-report" element={<TaggingReport />} />
        <Route path="/reports/issue-deposit-report" element={<IssueDepositReport />} />
        <Route path="/reports/user-master-report" element={<UserMasterReport />} />
        <Route path="/reports/individual-file-issue-report" element={<IndividualFileIssueReport />} />
        <Route path="/reports/destroyed-files-report" element={<DestroyedFilesReport />} />
        <Route path="/reports/unauthorized-movement-report" element={<UnauthorizedMovementReport />} />
        <Route path="/reports/file-renewal-report" element={<FileRenewalReport />} />
        <Route path="/reports/employee-activity-report" element={<EmployeeActivityReport />} />

        {/* Security */}
        <Route path="/security/unauthorized-movement-log" element={<UnauthorizedMovementLog />} />
        <Route path="/security/user-activity-tracker" element={<UserActivityTracker />} />

        {/* User Management */}
        <Route path="/user-management/add-user" element={<AddUser />} />
        <Route path="/user-management/view-user" element={<ViewUser />} />
        <Route path="/user-management/role-master" element={<RoleMaster />} />
        <Route path="/user-management/role-permissions" element={<RolePermissions />} />

        <Route path="*" element={<Placeholder title="Page Not Found" />} />

      </Route>

      <Route path="*" element={<Navigate to={isAuthenticated() ? '/hub' : '/login'} replace />} />
    </Routes>
  );
}
