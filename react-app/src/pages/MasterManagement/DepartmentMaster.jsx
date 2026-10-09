import React from 'react';
import MasterCrudPage from './MasterCrudPage';
import { api } from '../../services/api';

export default function DepartmentMaster() {
  return (
    <MasterCrudPage
      title="Department Master"
      icon="bi-diagram-3-fill"
      breadcrumb="Master Management"
      resource={api.masters.departments}
      fields={[
        { name: 'DepartmentCode', label: 'Department Code', required: true },
        { name: 'DepartmentName', label: 'Department Name', required: true },
        { name: 'DepartmentHead', label: 'Department Head' },
        { name: 'Status', label: 'Status', type: 'select', required: true, options: ['Active', 'Inactive'], defaultValue: 'Active' }
      ]}
      columns={[
        { key: 'DepartmentCode', label: 'Department Code' },
        { key: 'DepartmentName', label: 'Department Name' },
        { key: 'DepartmentHead', label: 'Department Head' },
        { key: 'Status', label: 'Status' },
        { key: 'CreatedBy', label: 'Created By' },
        { key: 'CreatedAt', label: 'Created On' }
      ]}
    />
  );
}
