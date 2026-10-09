import React from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import { useForm } from 'react-hook-form';
import { api } from '../../services/api';
import { toLocalIsoDateTime } from '../../utils/dateTimeUtils';
import { canCreate } from '../../utils/permissions';

const armyNumberRegex = /^[A-Za-z0-9-]{4,20}$/;

export default function AddUser() {
  const userCanCreateUser = canCreate('user-management.add-user');
  const { register, handleSubmit, formState: { errors }, watch, reset } = useForm();
  const [successMsg, setSuccessMsg] = React.useState('');
  const [errorMsg, setErrorMsg] = React.useState('');
  const [departments, setDepartments] = React.useState([]);
  const [roles, setRoles] = React.useState([]);

  React.useEffect(() => {
    const loadLookups = async () => {
      const [departmentRes, roleRes] = await Promise.allSettled([
        api.masters.departments.list({ status: 'Active', take: 2000 }),
        api.roles.list({ status: 'Active', take: 2000 })
      ]);
      setDepartments(departmentRes.status === 'fulfilled' && Array.isArray(departmentRes.value) ? departmentRes.value : []);
      setRoles(roleRes.status === 'fulfilled' && Array.isArray(roleRes.value) ? roleRes.value : []);
    };

    loadLookups();
  }, []);
  
  const onSubmit = async (data) => {
    try {
      setErrorMsg('');
      await api.users.create({
        ArmyNumber: data.armyNumber || null,
        Username: data.username,
        PasswordHash: data.password,
        EmployeeName: data.employeeName,
        Email: data.email,
        Department: data.department,
        Designation: data.designation,
        ContactNumber: data.contactNumber || null,
        UserType: data.roleName,
        RoleName: data.roleName,
        Status: data.status,
        RegisteredAt: toLocalIsoDateTime()
      });
      setSuccessMsg('User added successfully.');
      reset();
      setTimeout(() => setSuccessMsg(''), 2500);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to create user.');
    }
  };

  const password = watch("password");

  return (
    <>
      <Breadcrumb items={[{ label: 'User Management', link: '#' }, { label: 'Add User' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-person-plus me-2"></i> Add New User</h4>
      </div>

      {successMsg && <div className="alert alert-success rounded-0 border-0 border-start border-4 border-success">{successMsg}</div>}
      {errorMsg && <div className="alert alert-danger rounded-0 border-0 border-start border-4 border-danger">{errorMsg}</div>}

      <div className="card rounded-0 border-0 shadow-sm">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-person-lines-fill me-2"></i> User Information</div>
        <div className="card-body bg-light p-4">
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="row g-3 mb-4">
              <div className="col-md-4">
                <label className="form-label fw-bold">Employee Name <span className="text-danger">*</span></label>
                <input type="text" className={`form-control rounded-0 ${errors.employeeName ? 'is-invalid' : ''}`} {...register('employeeName', { required: 'Employee Name is required' })} />
                {errors.employeeName && <div className="invalid-feedback">{errors.employeeName.message}</div>}
              </div>
              <div className="col-md-4">
                <label className="form-label fw-bold">Army Number</label>
                <input
                  type="text"
                  className={`form-control rounded-0 ${errors.armyNumber ? 'is-invalid' : ''}`}
                  {...register('armyNumber', {
                    validate: (value) => !value || armyNumberRegex.test(value) || 'Army Number should be 4-20 chars and use letters, numbers, or -'
                  })}
                />
                {errors.armyNumber && <div className="invalid-feedback">{errors.armyNumber.message}</div>}
              </div>
              <div className="col-md-4">
                <label className="form-label fw-bold">Username <span className="text-danger">*</span></label>
                <input type="text" className={`form-control rounded-0 ${errors.username ? 'is-invalid' : ''}`} {...register('username', { required: 'Username is required' })} />
                {errors.username && <div className="invalid-feedback">{errors.username.message}</div>}
              </div>
              <div className="col-md-4">
                <label className="form-label fw-bold">Email ID <span className="text-danger">*</span></label>
                <input type="email" className={`form-control rounded-0 ${errors.email ? 'is-invalid' : ''}`} {...register('email', { 
                  required: 'Email ID is required',
                  pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Invalid email address' }
                })} />
                {errors.email && <div className="invalid-feedback">{errors.email.message}</div>}
              </div>
              <div className="col-md-4">
                <label className="form-label fw-bold">Department <span className="text-danger">*</span></label>
                <select className={`form-select rounded-0 ${errors.department ? 'is-invalid' : ''}`} {...register('department', { required: 'Department is required' })}>
                  <option value="">Select Department</option>
                  {departments.map((row) => {
                    const code = row.departmentCode ?? row.DepartmentCode;
                    const name = row.departmentName ?? row.DepartmentName;
                    return <option key={code ?? name} value={name}>{name}{code ? ` (${code})` : ''}</option>;
                  })}
                </select>
                {errors.department && <div className="invalid-feedback">{errors.department.message}</div>}
              </div>

              <div className="col-md-4">
                <label className="form-label fw-bold">Designation (Rank) <span className="text-danger">*</span></label>
                <input type="text" className={`form-control rounded-0 ${errors.designation ? 'is-invalid' : ''}`} {...register('designation', { required: 'Designation is required' })} />
                {errors.designation && <div className="invalid-feedback">{errors.designation.message}</div>}
              </div>
              <div className="col-md-4">
                <label className="form-label fw-bold">Contact Number</label>
                <input type="text" className="form-control rounded-0" {...register('contactNumber')} />
              </div>
              <div className="col-md-4">
                <label className="form-label fw-bold">Role <span className="text-danger">*</span></label>
                <select className={`form-select rounded-0 ${errors.roleName ? 'is-invalid' : ''}`} {...register('roleName', { required: 'Role is required' })}>
                  <option value="">Select Role</option>
                  {roles.map((row) => {
                    const name = row.roleName ?? row.RoleName;
                    return <option key={name} value={name}>{name}</option>;
                  })}
                </select>
                {errors.roleName && <div className="invalid-feedback">{errors.roleName.message}</div>}
              </div>

              <div className="col-md-4">
                <label className="form-label fw-bold">Status</label>
                <select className="form-select rounded-0" {...register('status')}>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div className="col-md-4">
                <label className="form-label fw-bold">Password <span className="text-danger">*</span></label>
                <input
                  type="password"
                  className={`form-control rounded-0 ${errors.password ? 'is-invalid' : ''}`}
                  {...register('password', {
                    required: 'Password is required'
                  })}
                />
                {errors.password && <div className="invalid-feedback">{errors.password.message}</div>}
              </div>
              <div className="col-md-4">
                <label className="form-label fw-bold">Confirm Password <span className="text-danger">*</span></label>
                <input type="password" className={`form-control rounded-0 ${errors.confirmPassword ? 'is-invalid' : ''}`} {...register('confirmPassword', { 
                  required: 'Please confirm password',
                  validate: value => value === password || 'Passwords do not match'
                })} />
                {errors.confirmPassword && <div className="invalid-feedback">{errors.confirmPassword.message}</div>}
              </div>
            </div>
            <div className="text-end border-top pt-3">
              <button type="button" className="btn btn-secondary rounded-0 me-2 px-4" onClick={() => reset()}><i className="bi bi-x-circle me-2"></i>Reset</button>
              <button type="submit" className="btn btn-primary rounded-0 px-4" disabled={!userCanCreateUser}><i className="bi bi-save me-2"></i>Save User</button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
