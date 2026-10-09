import React from 'react';
import MasterCrudPage from './MasterCrudPage';
import { api } from '../../services/api';

export default function LocationMaster() {
  return (
    <MasterCrudPage
      title="Location Master"
      icon="bi-geo-alt-fill"
      breadcrumb="Master Management"
      resource={api.masters.locations}
      fields={[
        { name: 'LocationCode', label: 'Location Code', required: true },
        { name: 'LocationName', label: 'Location Name', required: true },
        { name: 'Description', label: 'Description', type: 'textarea' },
        { name: 'Status', label: 'Status', type: 'select', required: true, options: ['Active', 'Inactive'], defaultValue: 'Active' }
      ]}
      columns={[
        { key: 'LocationCode', label: 'Location Code' },
        { key: 'LocationName', label: 'Location Name' },
        { key: 'Description', label: 'Description' },
        { key: 'Status', label: 'Status' },
        { key: 'CreatedAt', label: 'Created On' }
      ]}
    />
  );
}
