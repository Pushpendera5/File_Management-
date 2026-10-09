import React from 'react';
import MasterCrudPage from './MasterCrudPage';
import { api } from '../../services/api';

export default function ReaderMaster() {
  const normalizePayload = (values) => {
    const rawPort = values?.Port ?? values?.port;
    const portText = String(rawPort ?? '').trim();
    const port = portText ? Number(portText) : null;

    return {
      ...values,
      Port: Number.isFinite(port) && port > 0 ? port : null
    };
  };

  const enrichRowsWithPort = async (rows) => {
    try {
      const mappingsRaw = await api.rfid.fixedMappings.list({ take: 2000 });
      const mappings = Array.isArray(mappingsRaw) ? mappingsRaw : [];
      const mapByReader = new Map();

      mappings.forEach((m) => {
        const readerId = String(m?.ReaderId ?? m?.readerId ?? '').trim();
        if (!readerId) return;

        const direct = m?.Port ?? m?.port;
        const mappedPort = (direct !== undefined && direct !== null && String(direct).trim() !== '')
          ? String(direct).trim()
          : '';

        if (mappedPort) {
          mapByReader.set(readerId, mappedPort);
        }
      });

      return rows.map((row) => {
        const direct = row?.Port ?? row?.port;
        if (direct !== undefined && direct !== null && String(direct).trim() !== '') return row;

        const readerId = String(row?.ReaderId ?? row?.readerId ?? '').trim();
        const fromMapping = mapByReader.get(readerId);
        return fromMapping ? { ...row, Port: fromMapping } : row;
      });
    } catch {
      return rows;
    }
  };

  return (
    <MasterCrudPage
      title="Reader Master"
      icon="bi-router"
      breadcrumb="Master Management"
      resource={api.masters.readers}
      lookupSources={[
        {
          key: 'locations',
          resource: api.masters.locations,
          valueField: 'LocationCode',
          labelField: 'LocationName',
          take: 2000
        }
      ]}
      fields={[
        { name: 'ReaderId', label: 'Reader ID', required: true },
        { name: 'ReaderName', label: 'Reader Name', required: true },
        { name: 'ReaderType', label: 'Reader Type', type: 'select', required: true, options: ['Fixed Reader', 'Desktop Reader', 'Handheld Reader'] },
        { name: 'LocationCode', label: 'Location Name', type: 'searchable-select', source: 'locations', required: true, placeholder: 'Select Location' },
        { name: 'IpAddress', label: 'IP Address', placeholder: '192.168.1.50' },
        { name: 'Port', label: 'Port', type: 'number', required: true, defaultValue: 200, placeholder: 'e.g. 200' },
        { name: 'Status', label: 'Status', type: 'select', required: true, options: ['Online', 'Offline', 'Maintenance'], defaultValue: 'Online' },
        { name: 'Remarks', label: 'Remarks', type: 'textarea' }
      ]}
      columns={[
        { key: 'ReaderId', label: 'Reader ID' },
        { key: 'ReaderName', label: 'Reader Name' },
        { key: 'ReaderType', label: 'Type' },
        { key: 'IpAddress', label: 'IP Address' },
        {
          key: 'Port',
          label: 'Port',
          resolve: (row) => {
            const direct = row?.Port ?? row?.port;
            if (direct !== undefined && direct !== null && String(direct).trim() !== '') return direct;
            return '-';
          }
        },
        { key: 'LocationCode', label: 'Location Name', lookup: 'locations' },
        { key: 'Status', label: 'Status' }
      ]}
      normalizeRowForEdit={(row) => {
        return { ...row };
      }}
      beforeCreate={normalizePayload}
      beforeUpdate={normalizePayload}
      transformRows={enrichRowsWithPort}
      formCardClassName="card border-0 shadow-sm h-100 border-top border-4 border-primary"
      formHeaderClassName="card-header bg-primary text-white fw-bold py-3"
      formBodyClassName="card-body"
      formHeaderTitle="Reader Registration Form"
      formHeaderIcon="bi-person-plus-fill"
    />
  );
}
