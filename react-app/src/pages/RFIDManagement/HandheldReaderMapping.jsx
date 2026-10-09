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

export default function HandheldReaderMapping() {
  const { register, handleSubmit, reset, setValue, control, formState: { errors } } = useForm({
    defaultValues: {
      status: 'Active'
    }
  });

  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [rows, setRows] = useState([]);
  const [locationOptions, setLocationOptions] = useState([]);
  const [userOptions, setUserOptions] = useState([]);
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

    api.users.list({ take: 2000 })
      .then((res) => {
        const data = Array.isArray(res) ? res : (res?.data ?? []);
        setUserOptions(data.map((row) => {
          const username = asText(row.username ?? row.Username ?? row.armyNumber ?? row.ArmyNumber);
          const fullName = asText(row.employeeName ?? row.EmployeeName ?? row.username ?? row.Username ?? username);
          return { value: username, label: fullName };
        }).filter((opt) => opt.value));
      })
      .catch(() => {});
  }, []);

  const locationNameByCode = useMemo(() => {
    const map = new Map();
    locationOptions.forEach((opt) => map.set(asText(opt.value), asText(opt.label)));
    return map;
  }, [locationOptions]);

  const userNameById = useMemo(() => {
    const map = new Map();
    userOptions.forEach((opt) => map.set(asText(opt.value), asText(opt.label)));
    return map;
  }, [userOptions]);

  const loadRows = async (activeFilters = filters) => {
    try {
      setErrorMsg('');
      const records = await api.rfid.handheldMappings.list({
        search: activeFilters.search,
        location: activeFilters.location,
        status: activeFilters.status,
        take: 2000
      });
      setRows(Array.isArray(records) ? records : []);
    } catch (error) {
      setRows([]);
      setErrorMsg(error?.response?.data?.message || 'Unable to load handheld reader mappings.');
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
        ReaderId: asText(form.deviceId),
        ReaderType: 'Handheld',
        LocationCode: asText(form.location),
        Status: asText(form.status) || 'Active',
        MappedBy: getActorName(),
        MappedOn: toLocalIsoDateTime(),
        Remarks: [
          `ReaderName: ${asText(form.readerName) || '-'}`,
          `Model: ${asText(form.model) || '-'}`,
          `AssignedUser: ${asText(form.user) || '-'}`
        ].join(' | ')
      };

      if (isEditing && editingId) {
        await api.rfid.handheldMappings.update(editingId, payload);
        setSuccessMsg('Handheld reader mapping updated successfully.');
      } else {
        await api.rfid.handheldMappings.create(payload);
        setSuccessMsg('Handheld reader mapping saved successfully.');
      }

      setTimeout(() => setSuccessMsg(''), 2500);
      setIsEditing(false);
      setEditingId(null);
      reset({ status: 'Active' });
      loadRows(filters);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to save handheld reader mapping.');
    } finally {
      setIsSaving(false);
    }
  };

  const data = useMemo(() => rows.map((row) => {
    const remarks = row.remarks ?? row.Remarks;
    const locationCode = asText(row.locationCode ?? row.LocationCode);
    const assignedUser = extractFromRemarks(remarks, 'AssignedUser');

    return {
      id: row.id ?? row.Id,
      deviceId: asText(row.readerId ?? row.ReaderId),
      readerName: extractFromRemarks(remarks, 'ReaderName') || '-',
      model: extractFromRemarks(remarks, 'Model') || '-',
      assignedUser,
      assignedUserName: userNameById.get(assignedUser) || assignedUser || '-',
      locationCode,
      location: locationNameByCode.get(locationCode) || locationCode || '-',
      status: asText(row.status ?? row.Status) || 'Inactive'
    };
  }), [rows, locationNameByCode, userNameById]);

  const handleEdit = (row) => {
    setIsEditing(true);
    setEditingId(row.id);
    setValue('deviceId', row.deviceId || '');
    setValue('readerName', row.readerName || '');
    setValue('model', row.model || '');
    setValue('user', row.assignedUser || '');
    setValue('location', row.locationCode || '');
    setValue('status', row.status || 'Active');
  };

  const handleDelete = async (row) => {
    if (!window.confirm(`Delete mapping for ${row.deviceId}?`)) return;
    try {
      await api.rfid.handheldMappings.remove(row.id);
      setSuccessMsg('Handheld reader mapping deleted successfully.');
      setTimeout(() => setSuccessMsg(''), 2500);
      loadRows(filters);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to delete handheld reader mapping.');
    }
  };

  const columns = [
    { name: 'Device ID', selector: (row) => row.deviceId, sortable: true },
    { name: 'Reader Name', selector: (row) => row.readerName, sortable: true },
    { name: 'Model', selector: (row) => row.model, sortable: true },
    { name: 'Assigned User', selector: (row) => row.assignedUserName, sortable: true },
    { name: 'Location', selector: (row) => row.location, sortable: true },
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
      <Breadcrumb items={[{ label: 'RFID Management', link: '#' }, { label: 'Handheld Reader Mapping' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-phone me-2"></i> Handheld Reader Mapping</h4>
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
                  <label className="form-label fw-bold small">Device ID <span className="text-danger">*</span></label>
                  <input type="text" className={`form-control rounded-0 ${errors.deviceId ? 'is-invalid' : ''}`} {...register('deviceId', { required: true })} />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-bold small">Reader Name <span className="text-danger">*</span></label>
                  <input type="text" className={`form-control rounded-0 ${errors.readerName ? 'is-invalid' : ''}`} {...register('readerName', { required: true })} />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-bold small">Device Model <span className="text-danger">*</span></label>
                  <input type="text" className={`form-control rounded-0 ${errors.model ? 'is-invalid' : ''}`} {...register('model', { required: true })} />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-bold small">Assigned User <span className="text-danger">*</span></label>
                  <Controller
                    name="user"
                    control={control}
                    rules={{ required: true }}
                    render={({ field }) => (
                      <SearchableSelect
                        value={field.value || ''}
                        options={userOptions}
                        placeholder="Select User"
                        onChange={field.onChange}
                      />
                    )}
                  />
                  {errors.user && <div className="invalid-feedback d-block">Required</div>}
                </div>
                <div className="mb-3">
                  <label className="form-label fw-bold small">Assigned Location <span className="text-danger">*</span></label>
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
                      reset({ status: 'Active' });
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
            <div className="card-header bg-white fw-bold py-3"><i className="bi bi-list-ul me-2"></i> Mapped Handheld Readers</div>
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
              <DataTable columns={columns} data={data} searchable={true} exportable={canExport('rfid-management.handheld-reader')} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
