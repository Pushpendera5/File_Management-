import React from 'react';
import MasterCrudPage from './MasterCrudPage';
import { api } from '../../services/api';

export default function RackMaster() {
  return (
    <MasterCrudPage
      title="Rack Master"
      icon="bi-bookshelf"
      breadcrumb="Master Management"
      resource={api.masters.racks}
      lookupSources={[
        { key: 'locations', resource: api.masters.locations, valueField: 'LocationCode', labelField: 'LocationName', take: 2000 },
        { key: 'compactors', resource: api.masters.compactors, valueField: 'CompactorCode', labelField: 'CompactorName', take: 2000 }
      ]}
      fields={[
        { name: 'RackCode', label: 'Rack Code', required: true },
        { name: 'RackName', label: 'Rack Name', required: true },
        { name: 'LocationCode', label: 'Location Name', type: 'searchable-select', source: 'locations', required: true },
        { name: 'CompactorCode', label: 'Compactor Name', type: 'searchable-select', source: 'compactors', filterBy: { LocationCode: 'LocationCode' }, required: true },
        { name: 'Description', label: 'Description', type: 'textarea' },
        { name: 'Status', label: 'Status', type: 'select', required: true, options: ['Active', 'Inactive'], defaultValue: 'Active' }
      ]}
      columns={[
        { key: 'RackCode', label: 'Rack Code' },
        { key: 'RackName', label: 'Rack Name' },
        { key: 'LocationCode', label: 'Location Name', lookup: 'locations' },
        { key: 'CompactorCode', label: 'Compactor Name', lookup: 'compactors' },
        { key: 'Status', label: 'Status' }
      ]}
    />
  );
}
