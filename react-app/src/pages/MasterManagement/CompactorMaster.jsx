import React from 'react';
import MasterCrudPage from './MasterCrudPage';
import { api } from '../../services/api';

export default function CompactorMaster() {
  return (
    <MasterCrudPage
      title="Compactor Master"
      icon="bi-archive-fill"
      breadcrumb="Master Management"
      resource={api.masters.compactors}
      lookupSources={[
        { key: 'locations', resource: api.masters.locations, valueField: 'LocationCode', labelField: 'LocationName', take: 2000 }
      ]}
      fields={[
        { name: 'CompactorCode', label: 'Compactor Code', required: true },
        { name: 'CompactorName', label: 'Compactor Name', required: true },
        { name: 'LocationCode', label: 'Location Name', type: 'searchable-select', source: 'locations', required: true },
        { name: 'Description', label: 'Description', type: 'textarea' },
        { name: 'Status', label: 'Status', type: 'select', required: true, options: ['Active', 'Inactive'], defaultValue: 'Active' }
      ]}
      columns={[
        { key: 'CompactorCode', label: 'Compactor Code' },
        { key: 'CompactorName', label: 'Compactor Name' },
        { key: 'LocationCode', label: 'Location Name', lookup: 'locations' },
        { key: 'Description', label: 'Description' },
        { key: 'Status', label: 'Status' }
      ]}
    />
  );
}
