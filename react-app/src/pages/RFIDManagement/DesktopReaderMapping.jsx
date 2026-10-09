import React, { useEffect, useMemo, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { toLocalIsoDateTime } from '../../utils/dateTimeUtils';
import { canExport } from '../../utils/permissions';

const asText = (value) => String(value ?? '').trim();

const isValidIpv4 = (value) => {
  const parts = String(value || '').split('.');
  if (parts.length !== 4) return false;
  return parts.every((part) => /^\d+$/.test(part) && Number(part) >= 0 && Number(part) <= 255);
};

const extractFromRemarks = (remarks, key) => {
  const text = asText(remarks);
  const match = text.match(new RegExp(`${key}:\\s*([^|]+)`, 'i'));
  return match ? asText(match[1]) : '';
};

const getActorName = () => {
  try {
    const raw = localStorage.getItem('ftims_user');
    const user = raw ? JSON.parse(raw) : null;
    return asText(user?.username ?? user?.Username ?? user?.armyNumber ?? user?.ArmyNumber) || 'System';
  } catch {
    return 'System';
  }
};

export default function DesktopReaderMapping() {
  const { register, handleSubmit, reset, setValue, control, formState: { errors } } = useForm({
    defaultValues: {
      status: 'Active',
      port: 0
    }
  });

  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [rows, setRows] = useState([]);
  const [locationOptions, setLocationOptions] = useState([]);
  const [filters, setFilters] = useState({ search: '', location: '', status: '' });

  useEffect(() => {
    api.masters.locations.list({ take: 2000 })
      .then((res) => {
        const data = Array.isArray(res) ? res : (res?.data ?? []);
        setLocationOptions(data.map((r) => ({
          value: asText(r.locationCode ?? r.LocationCode),
          label: asText(r.locationName ?? r.LocationName)
        })).filter((opt) => opt.value));
      })
      .catch(() => {});
  }, []);

  const locationNameByCode = useMemo(() => {
    const map = new Map();
    locationOptions.forEach((opt) => map.set(asText(opt.value), asText(opt.label)));
    return map;
  }, [locationOptions]);

  const loadRows = async (activeFilters = filters) => {
    try {
      setErrorMsg('');
      const records = await api.rfid.desktopMappings.list({
        search: activeFilters.search,
        location: activeFilters.location,
        status: activeFilters.status,
        take: 2000
      });
      setRows(Array.isArray(records) ? records : []);
    } catch (error) {
      setRows([]);
      setErrorMsg(error?.response?.data?.message || 'Unable to load desktop reader mappings.');
    }
  };

  useEffect(() => {
    loadRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = async (form) => {
    try {
      setIsSaving(true);
      setErrorMsg('');

      const payload = {
        ReaderId: asText(form.readerId),
        ReaderType: 'Desktop',
        LocationCode: asText(form.location),
        Port: Number(form.port) || null,
        MappedBy: getActorName(),
        MappedOn: toLocalIsoDateTime(),
        Status: asText(form.status) || 'Active',
        Remarks: [
          `ReaderName: ${asText(form.readerName) || '-'}`,
          `ReaderNumber: ${asText(form.readerNum) || '-'}`,
          `IP: ${asText(form.ip) || '-'}`
        ].join(' | ')
      };

      if (isEditing && editingId) {
        await api.rfid.desktopMappings.update(editingId, payload);
        setSuccessMsg('Desktop reader mapping updated successfully.');
      } else {
        await api.rfid.desktopMappings.create(payload);
        setSuccessMsg('Desktop reader mapping saved successfully.');
      }

      setTimeout(() => setSuccessMsg(''), 2500);
      setIsEditing(false);
      setEditingId(null);
      reset({ status: 'Active', port: 0 });
      loadRows(filters);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to save desktop reader mapping.');
    } finally {
      setIsSaving(false);
    }
  };

  const data = useMemo(() => rows.map((row) => {
    const remarks = row.remarks ?? row.Remarks;
    const locationCode = asText(row.locationCode ?? row.LocationCode);
    return {
      id: row.id ?? row.Id,
      readerId: asText(row.readerId ?? row.ReaderId),
      readerName: extractFromRemarks(remarks, 'ReaderName') || '-',
      readerNum: extractFromRemarks(remarks, 'ReaderNumber') || '-',
      locationCode,
      location: locationNameByCode.get(locationCode) || locationCode || '-',
      ip: extractFromRemarks(remarks, 'IP') || '-',
      port: row.port ?? row.Port ?? '-',
      status: asText(row.status ?? row.Status) || 'Inactive'
    };
  }), [rows, locationNameByCode]);

  const handleEdit = (row) => {
    setIsEditing(true);
    setEditingId(row.id);
    setValue('readerId', row.readerId || '');
    setValue('readerName', row.readerName || '');
    setValue('readerNum', row.readerNum || '');
    setValue('location', row.locationCode || '');
    setValue('ip', row.ip || '');
    setValue('port', row.port || 0);
    setValue('status', row.status || 'Active');
  };

  const handleDelete = async (row) => {
    if (!window.confirm(`Delete mapping for ${row.readerId}?`)) return;
    try {
      await api.rfid.desktopMappings.remove(row.id);
      setSuccessMsg('Desktop reader mapping deleted successfully.');
      setTimeout(() => setSuccessMsg(''), 2500);
      loadRows(filters);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to delete desktop reader mapping.');
    }
  };

  const columns = [
    { name: 'Reader ID', selector: (row) => row.readerId, sortable: true },
    { name: 'Reader Name', selector: (row) => row.readerName, sortable: true },
    { name: 'Reader Number', selector: (row) => row.readerNum, sortable: true },
    { name: 'Location', selector: (row) => row.location, sortable: true },
    { name: 'IP Address', selector: (row) => row.ip, sortable: true },
    { name: 'Port', selector: (row) => row.port, sortable: true, width: '90px' },
    { name: 'Status', selector: (row) => row.status, sortable: true, cell: (row) => <StatusBadge status={row.status} /> },
    {
      name: 'Action',
      cell: (row) => (
        <div className="d-flex gap-1">
          <button className="btn btn-sm btn-outline-primary py-0 px-1" title="Edit" onClick={() => handleEdit(row)}><i className="bi bi-pencil"></i></button>
          <button className="btn btn-sm btn-outline-danger py-0 px-1" title="Delete" onClick={() => handleDelete(row)}><i className="bi bi-trash"></i></button>
        </div>
      ),
      ignoreRowClick: true,
      button: true
    }
  ];

  return (
    <>
      <Breadcrumb items={[{ label: 'RFID Management', link: '#' }, { label: 'Desktop Reader Mapping' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-pc-display me-2"></i> Desktop Reader Mapping</h4>
      </div>

      {successMsg && <p className="small mb-2 text-success"><i className="bi bi-check-circle-fill me-1"></i>{successMsg}</p>}
      {errorMsg && <p className="small mb-2 text-danger"><i className="bi bi-exclamation-circle-fill me-1"></i>{errorMsg}</p>}

      <div className="row">
        <div className="col-md-4 mb-4">
          <div className="card rounded-0 border-0 shadow-sm h-100">
            <div className="card-header bg-primary text-white fw-bold py-3">
              <i className="bi bi-plus-circle me-2"></i> {isEditing ? 'Update Mapping' : 'New Mapping'}
            </div>
            <div className="card-body bg-light">
              <form onSubmit={handleSubmit(onSubmit)}>
                <div className="mb-3">
                  <label className="form-label fw-bold small">Reader ID <span className="text-danger">*</span></label>
                  <input type="text" className={`form-control rounded-0 ${errors.readerId ? 'is-invalid' : ''}`} {...register('readerId', { required: true })} />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-bold small">Reader Name <span className="text-danger">*</span></label>
                  <input type="text" className={`form-control rounded-0 ${errors.readerName ? 'is-invalid' : ''}`} {...register('readerName', { required: true })} />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-bold small">Reader Number <span className="text-danger">*</span></label>
                  <input type="number" className={`form-control rounded-0 ${errors.readerNum ? 'is-invalid' : ''}`} {...register('readerNum', { required: true })} />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-bold small">Location <span className="text-danger">*</span></label>
                  <Controller
                    name="location"
                    control={control}
                    rules={{ required: true }}
                    render={({ field }) => (
                      <SearchableSelect
                        value={field.value || ''}
                        options={locationOptions}
                        placeholder="Select Location"
                        onChange={field.onChange}
                      />
                    )}
                  />
                  {errors.location && <div className="invalid-feedback d-block">Required</div>}
                </div>
                <div className="row mb-3">
                  <div className="col-8">
                    <label className="form-label fw-bold small">IP Address <span className="text-danger">*</span></label>
                    <input
                      type="text"
                      className={`form-control rounded-0 ${errors.ip ? 'is-invalid' : ''}`}
                      {...register('ip', {
                        required: true,
                        validate: (value) => isValidIpv4(value) || 'Enter a valid IPv4 address'
                      })}
                    />
                    {errors.ip && <div className="invalid-feedback d-block">{errors.ip.message || 'Required'}</div>}
                  </div>
                  <div className="col-4">
                    <label className="form-label fw-bold small">Port</label>
                    <input type="number" className="form-control rounded-0" {...register('port')} />
                  </div>
                </div>
                <div className="mb-4">
                  <label className="form-label fw-bold small">Status <span className="text-danger">*</span></label>
                  <select className={`form-select rounded-0 ${errors.status ? 'is-invalid' : ''}`} {...register('status', { required: true })}>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                <div className="d-flex gap-2">
                  <button type="submit" className="btn btn-primary rounded-0 w-100 fw-bold" disabled={isSaving}>{isSaving ? 'Saving...' : (isEditing ? 'Update Mapping' : 'Save Mapping')}</button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary rounded-0 w-100"
                    onClick={() => {
                      reset({ status: 'Active', port: 0 });
                      setIsEditing(false);
                      setEditingId(null);
                    }}
                  >
                    Reset
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <div className="col-md-8 mb-4">
          <div className="card rounded-0 border-0 shadow-sm h-100">
            <div className="card-header bg-white fw-bold py-3"><i className="bi bi-list-ul me-2"></i> Mapped Desktop Readers</div>
            <div className="card-body border-bottom bg-light py-2">
              <div className="row g-2 align-items-end">
                <div className="col-md-4">
                  <label className="form-label fw-bold small">Reader Search</label>
                  <input
                    type="text"
                    className="form-control form-control-sm rounded-0"
                    value={filters.search}
                    onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                    placeholder="Reader ID / Name"
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-bold small">Location</label>
                  <SearchableSelect
                    value={filters.location}
                    options={locationOptions}
                    placeholder="All Locations"
                    onChange={(val) => setFilters((prev) => ({ ...prev, location: val }))}
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label fw-bold small">Status</label>
                  <select className="form-select form-select-sm rounded-0" value={filters.status} onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}>
                    <option value="">All</option>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                <div className="col-md-2 d-flex gap-1">
                  <button type="button" className="btn btn-sm btn-primary rounded-0 w-100" onClick={() => loadRows(filters)}>Search</button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary rounded-0 w-100"
                    onClick={() => {
                      const empty = { search: '', location: '', status: '' };
                      setFilters(empty);
                      loadRows(empty);
                    }}
                  >
                    Reset
                  </button>
                </div>
              </div>
            </div>
            <div className="card-body p-0">
              <DataTable columns={columns} data={data} searchable={true} exportable={canExport('rfid-management.desktop-reader')} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
