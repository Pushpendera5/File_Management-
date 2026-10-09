import React from 'react';
import MasterCrudPage from '../MasterManagement/MasterCrudPage';
import { api } from '../../services/api';

export default function RoleMaster() {
  return (
    <MasterCrudPage
      title="Role Master"
      icon="bi-shield-lock-fill"
      breadcrumb="User Management"
      resource={{
        ...api.roles,
        create: (payload) => api.roles.create({ ...payload, DataVisibility: 'AllDepartments', AllowedDepartments: '' }),
        update: (id, payload) => api.roles.update(id, { ...payload, DataVisibility: 'AllDepartments', AllowedDepartments: '' })
      }}
      fields={[
        { name: 'RoleName', label: 'Role Name', required: true },
        { name: 'RoleDescription', label: 'Role Description', type: 'textarea' },
        { name: 'HierarchyLevel', label: 'Hierarchy Level', type: 'number', defaultValue: 99 },
        { name: 'Status', label: 'Status', type: 'select', required: true, options: ['Active', 'Inactive'], defaultValue: 'Active' }
      ]}
      columns={[
        { key: 'RoleName', label: 'Role Name' },
        { key: 'RoleDescription', label: 'Description' },
        { key: 'HierarchyLevel', label: 'Hierarchy' },
        { key: 'Status', label: 'Status' },
        { key: 'CreatedAt', label: 'Created On' }
      ]}
    />
  );
}
