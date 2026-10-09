import React from 'react';
import MasterCrudPage from './MasterCrudPage';
import { api } from '../../services/api';

export default function ShelfMaster() {
  return (
    <MasterCrudPage
      title="Shelf Master"
      icon="bi-view-stacked"
      breadcrumb="Master Management"
      resource={api.masters.shelves}
      lookupSources={[
        { key: 'locations', resource: api.masters.locations, valueField: 'LocationCode', labelField: 'LocationName', take: 2000 },
        { key: 'compactors', resource: api.masters.compactors, valueField: 'CompactorCode', labelField: 'CompactorName', take: 2000 },
        { key: 'racks', resource: api.masters.racks, valueField: 'RackCode', labelField: 'RackName', take: 2000 }
      ]}
      fields={[
        { name: 'ShelfCode', label: 'Shelf Code', required: true },
        { name: 'ShelfName', label: 'Shelf Name', required: true },
        { name: 'LocationCode', label: 'Location Name', type: 'searchable-select', source: 'locations', required: true },
        { name: 'CompactorCode', label: 'Compactor Name', type: 'searchable-select', source: 'compactors', filterBy: { LocationCode: 'LocationCode' }, required: true },
        { name: 'RackCode', label: 'Rack Name', type: 'searchable-select', source: 'racks', filterBy: { LocationCode: 'LocationCode', CompactorCode: 'CompactorCode' }, required: true },
        { name: 'Description', label: 'Description', type: 'textarea' },
        { name: 'Status', label: 'Status', type: 'select', required: true, options: ['Active', 'Inactive'], defaultValue: 'Active' }
      ]}
      columns={[
        { key: 'ShelfCode', label: 'Shelf Code' },
        { key: 'ShelfName', label: 'Shelf Name' },
        { key: 'LocationCode', label: 'Location Name', lookup: 'locations' },
        {
          key: 'CompactorCode',
          label: 'Compactor Name',
          resolve: (row, ctx) => {
            const directCode = String(ctx.valueOf(row, 'CompactorCode') || '');
            const codeFromRack = String(
              ctx.valueOf(
                (ctx.lookups.racks || []).find(
                  (rack) => String(ctx.valueOf(rack, 'RackCode')) === String(ctx.valueOf(row, 'RackCode'))
                ),
                'CompactorCode'
              ) || ''
            );
            const finalCode = directCode || codeFromRack;
            const map = ctx.lookupMaps.compactors || {};
            return map[finalCode] || finalCode;
          }
        },
        { key: 'RackCode', label: 'Rack Name', lookup: 'racks' },
        { key: 'Status', label: 'Status' }
      ]}
    />
  );
}
