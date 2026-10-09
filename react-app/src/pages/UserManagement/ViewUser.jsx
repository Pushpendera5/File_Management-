import React, { useEffect, useMemo, useState } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import { api } from '../../services/api';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import { canEdit, canDelete, canExport, canPrint } from '../../utils/permissions';
import { formatDateTime } from '../../utils/dateTimeUtils';

export default function ViewUser() {
  const userCanEdit = canEdit('user-management.view-users');
  const userCanDelete = canDelete('user-management.view-users');
  const userCanExport = canExport('user-management.view-users');
  const userCanPrint = canPrint('user-management.view-users');

  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [roles, setRoles] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [filters, setFilters] = useState({ search: '', email: '', employeeName: '', department: '', userType: '', status: '' });

  const loadLookups = async () => {
    const [departmentRes, roleRes] = await Promise.allSettled([
      api.masters.departments.list({ status: 'Active', take: 2000 }),
      api.roles.list({ status: 'Active', take: 2000 })
    ]);
    setDepartments(departmentRes.status === 'fulfilled' && Array.isArray(departmentRes.value) ? departmentRes.value : []);
    setRoles(roleRes.status === 'fulfilled' && Array.isArray(roleRes.value) ? roleRes.value : []);
  };

  const loadUsers = async () => {
    try {
      setErrorMsg('');
      const rows = await api.users.list({
        search: filters.search,
        status: filters.status,
        department: filters.department,
        take: 2000
      });
      let list = Array.isArray(rows) ? rows : [];

      if (filters.email?.trim()) {
        const q = filters.email.trim().toLowerCase();
        list = list.filter((u) => String(u.email ?? u.Email ?? '').toLowerCase().includes(q));
      }

      if (filters.employeeName?.trim()) {
        const q = filters.employeeName.trim().toLowerCase();
        list = list.filter((u) => String(u.employeeName ?? u.EmployeeName ?? '').toLowerCase().includes(q));
      }

      if (filters.userType?.trim()) {
        const q = filters.userType.trim().toLowerCase();
        list = list.filter((u) => String(u.userType ?? u.UserType ?? u.roleName ?? u.RoleName ?? '').toLowerCase() === q);
      }

      setUsers(list);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to load users.');
    }
  };

  useEffect(() => {
    loadLookups();
    loadUsers();
  }, []);

  const data = useMemo(() => users.map((row) => ({
    id: row.id ?? row.Id,
    username: row.username ?? row.Username,
    email: row.email ?? row.Email,
    name: row.employeeName ?? row.EmployeeName,
    department: row.department ?? row.Department,
    designation: row.designation ?? row.Designation,
    contactNumber: row.contactNumber ?? row.ContactNumber,
    type: row.userType ?? row.UserType ?? row.roleName ?? row.RoleName,
    status: row.status ?? row.Status,
    createdOn: row.createdAt ?? row.CreatedAt
  })), [users]);

  const toggleStatus = async (row) => {
    try {
      await api.users.update(row.id, { Status: row.status === 'Active' ? 'Inactive' : 'Active' });
      await loadUsers();
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to update user status.');
    }
  };

  const saveUserEdit = async () => {
    if (!selectedUser?.id) return;

    const resetPassword = (selectedUser?.resetPassword || '').trim();

    const payload = {
      Email: selectedUser.email,
      EmployeeName: selectedUser.name,
      Department: selectedUser.department,
      Designation: selectedUser.designation,
      ContactNumber: selectedUser.contactNumber,
      UserType: selectedUser.type,
      RoleName: selectedUser.type,
      Status: selectedUser.status
    };

    if (resetPassword) {
      payload.Password = resetPassword;
    }

    try {
      setErrorMsg('');
      await api.users.update(selectedUser.id, payload);
      setShowEditModal(false);
      setSelectedUser(null);
      setSuccessMsg('User updated successfully.');
      setTimeout(() => setSuccessMsg(''), 2000);
      await loadUsers();
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to update user.');
    }
  };

  const deleteUser = async () => {
    if (!userToDelete?.id) return;
    try {
      setErrorMsg('');
      await api.users.remove(userToDelete.id);
      setShowDeleteModal(false);
      setUserToDelete(null);
      setSuccessMsg('User deleted successfully.');
      setTimeout(() => setSuccessMsg(''), 2000);
      await loadUsers();
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to delete user.');
    }
  };

  const columns = [
    { name: 'Username', selector: row => row.username, sortable: true, cell: row => <span className="font-monospace fw-bold text-primary">{row.username}</span> },
    { name: 'Email ID', selector: row => row.email, sortable: true },
    { name: 'Employee Name', selector: row => row.name, sortable: true },
    { name: 'Department', selector: row => row.department, sortable: true },
    { name: 'Designation', selector: row => row.designation, sortable: true },
    { name: 'Contact No', selector: row => row.contactNumber, sortable: true },
    { name: 'Role / Type', selector: row => row.type, sortable: true },
    { name: 'Status', selector: row => row.status, sortable: true, cell: row => <StatusBadge status={row.status} /> },
    { name: 'Created On', selector: row => formatDateTime(row.createdOn), sortable: true },
    ...((userCanEdit || userCanDelete) ? [{ 
      name: 'Action', 
      cell: (row) => (
        <div className="d-flex gap-1">
          {userCanEdit && (
            <button className="btn btn-sm btn-outline-warning py-0 px-1" title="Edit" onClick={() => { setSelectedUser({ ...row, resetPassword: '' }); setShowEditModal(true); }}><i className="bi bi-pencil"></i></button>
          )}
          {userCanEdit && (row.status === 'Active' ? (
            <button className="btn btn-sm btn-outline-danger py-0 px-1" title="Deactivate" onClick={() => toggleStatus(row)}><i className="bi bi-person-x"></i></button>
          ) : (
            <button className="btn btn-sm btn-outline-success py-0 px-1" title="Activate" onClick={() => toggleStatus(row)}><i className="bi bi-person-check"></i></button>
          ))}
          {userCanDelete && (
            <button className="btn btn-sm btn-outline-danger py-0 px-1" title="Delete" onClick={() => { setUserToDelete(row); setShowDeleteModal(true); }}><i className="bi bi-trash"></i></button>
          )}
        </div>
      ), 
      ignoreRowClick: true, 
      button: true 
    }] : [])
  ];

  const exportColumns = [
    { name: 'Username', selector: (row) => row.username },
    { name: 'Email ID', selector: (row) => row.email },
    { name: 'Employee Name', selector: (row) => row.name },
    { name: 'Department', selector: (row) => row.department },
    { name: 'Designation', selector: (row) => row.designation },
    { name: 'Contact No', selector: (row) => row.contactNumber },
    { name: 'User Type', selector: (row) => row.type },
    { name: 'Status', selector: (row) => row.status },
    { name: 'Created On', selector: (row) => row.createdOn }
  ];

  const handleExportExcel = () => exportToExcel(data, exportColumns, 'Users_Report', { Status: filters.status || 'All' });
  const handleExportPDF = () => exportToPDF(data, exportColumns, 'Users Report', { Status: filters.status || 'All' });

  return (
    <>
      <Breadcrumb items={[{ label: 'User Management', link: '#' }, { label: 'View Users' }]} />
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div className="page-title-box">
          <h4><i className="bi bi-people me-2"></i> View System Users</h4>
        </div>
        <div className="d-flex gap-2">
          {userCanExport && <button className="btn btn-outline-success rounded-0" onClick={handleExportExcel}><i className="bi bi-file-earmark-excel me-1"></i> Export Excel</button>}
          {userCanExport && <button className="btn btn-outline-danger rounded-0" onClick={handleExportPDF}><i className="bi bi-file-earmark-pdf me-1"></i> Export PDF</button>}
          {userCanPrint && <button className="btn btn-outline-primary rounded-0" onClick={() => window.print()}><i className="bi bi-printer me-1"></i> Print</button>}
        </div>
      </div>

      {errorMsg && <div className="alert alert-danger rounded-0 border-0 border-start border-4 border-danger">{errorMsg}</div>}
      {successMsg && <div className="alert alert-success rounded-0 border-0 border-start border-4 border-success">{successMsg}</div>}

      <div className="card rounded-0 border-0 shadow-sm mb-4">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-funnel me-2"></i> Search Filters</div>
        <div className="card-body bg-light">
          <div className="row g-2 align-items-end">
            <div className="col-md-2">
              <label className="form-label fw-bold small">Username</label>
              <input type="text" className="form-control form-control-sm rounded-0" placeholder="Search Username" value={filters.search} onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))} />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Email ID</label>
              <input type="text" className="form-control form-control-sm rounded-0" placeholder="Search Email" value={filters.email} onChange={(e) => setFilters((prev) => ({ ...prev, email: e.target.value }))} />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Employee Name</label>
              <input type="text" className="form-control form-control-sm rounded-0" placeholder="Search Name" value={filters.employeeName} onChange={(e) => setFilters((prev) => ({ ...prev, employeeName: e.target.value }))} />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Department</label>
              <select className="form-select form-select-sm rounded-0" value={filters.department} onChange={(e) => setFilters((prev) => ({ ...prev, department: e.target.value }))}>
                <option value="">All Departments</option>
                {departments.map((d) => {
                  const name = d.departmentName ?? d.DepartmentName;
                  return <option key={name} value={name}>{name}</option>;
                })}
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">User Type / Role</label>
              <select className="form-select form-select-sm rounded-0" value={filters.userType} onChange={(e) => setFilters((prev) => ({ ...prev, userType: e.target.value }))}>
                <option value="">All Roles</option>
                {roles.map((r) => {
                  const name = r.roleName ?? r.RoleName;
                  return <option key={name} value={name}>{name}</option>;
                })}
              </select>
            </div>
            <div className="col-md-1">
              <label className="form-label fw-bold small">Status</label>
              <select className="form-select form-select-sm rounded-0" value={filters.status} onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}>
                <option value="">All</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div className="col-md-1">
              <button className="btn btn-sm btn-primary rounded-0 w-100 fw-bold" onClick={loadUsers}><i className="bi bi-search"></i></button>
            </div>
          </div>
        </div>
      </div>

      <div className="card rounded-0 border-0 shadow-sm">
        <div className="card-body p-0">
          <DataTable columns={columns} data={data} exportable={false} searchable={true} />
        </div>
      </div>

      {showDeleteModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-sm">
            <div className="modal-content rounded-0 border-0">
              <div className="modal-header bg-danger text-white rounded-0">
                <h5 className="modal-title"><i className="bi bi-exclamation-triangle me-2"></i> Confirm Delete</h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => { setShowDeleteModal(false); setUserToDelete(null); }}></button>
              </div>
              <div className="modal-body bg-light">
                <p className="mb-3">Are you sure you want to delete this user?</p>
                <p className="small text-muted mb-2"><strong>Username:</strong> {userToDelete?.username}</p>
                <p className="small text-muted mb-2"><strong>Email:</strong> {userToDelete?.email}</p>
                <p className="small text-muted mb-0"><strong>Name:</strong> {userToDelete?.name}</p>
                <p className="text-danger small mt-3 mb-0"><i className="bi bi-info-circle me-1"></i> This action cannot be undone.</p>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary rounded-0" onClick={() => { setShowDeleteModal(false); setUserToDelete(null); }}>Cancel</button>
                <button type="button" className="btn btn-danger rounded-0" onClick={deleteUser}>Delete User</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showEditModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content rounded-0 border-0">
              <div className="modal-header bg-primary text-white rounded-0">
                <h5 className="modal-title"><i className="bi bi-pencil-square me-2"></i> Edit User Information</h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setShowEditModal(false)}></button>
              </div>
              <div className="modal-body bg-light">
                <div className="row g-3">
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Username (Readonly)</label>
                    <input type="text" className="form-control rounded-0" value={selectedUser?.username || ''} readOnly disabled />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Email ID</label>
                    <input type="email" className="form-control rounded-0" value={selectedUser?.email || ''} onChange={(e) => setSelectedUser((prev) => ({ ...prev, email: e.target.value }))} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Employee Name</label>
                    <input type="text" className="form-control rounded-0" value={selectedUser?.name || ''} onChange={(e) => setSelectedUser((prev) => ({ ...prev, name: e.target.value }))} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Department</label>
                    <select className="form-select rounded-0" value={selectedUser?.department || ''} onChange={(e) => setSelectedUser((prev) => ({ ...prev, department: e.target.value }))}>
                      <option value="">Select Department</option>
                      {departments.map((d) => {
                        const name = d.departmentName ?? d.DepartmentName;
                        return <option key={name} value={name}>{name}</option>;
                      })}
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Designation</label>
                    <input type="text" className="form-control rounded-0" value={selectedUser?.designation || ''} onChange={(e) => setSelectedUser((prev) => ({ ...prev, designation: e.target.value }))} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Contact Number</label>
                    <input type="text" className="form-control rounded-0" value={selectedUser?.contactNumber || ''} onChange={(e) => setSelectedUser((prev) => ({ ...prev, contactNumber: e.target.value }))} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">User Type / Role</label>
                    <select className="form-select rounded-0" value={selectedUser?.type || ''} onChange={(e) => setSelectedUser((prev) => ({ ...prev, type: e.target.value }))}>
                      <option value="">Select Role</option>
                      {roles.map((r) => {
                        const name = r.roleName ?? r.RoleName;
                        return <option key={name} value={name}>{name}</option>;
                      })}
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Status</label>
                    <select className="form-select rounded-0" value={selectedUser?.status || 'Active'} onChange={(e) => setSelectedUser((prev) => ({ ...prev, status: e.target.value }))}>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Reset Password</label>
                    <input
                      type="password"
                      className="form-control rounded-0"
                      placeholder="Optional new password"
                      value={selectedUser?.resetPassword || ''}
                      onChange={(e) => setSelectedUser((prev) => ({ ...prev, resetPassword: e.target.value }))}
                    />
                    <small className="text-muted">Enter new password to reset.</small>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary rounded-0" onClick={() => setShowEditModal(false)}>Cancel</button>
                <button type="button" className="btn btn-primary rounded-0" onClick={saveUserEdit}>Update User</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
