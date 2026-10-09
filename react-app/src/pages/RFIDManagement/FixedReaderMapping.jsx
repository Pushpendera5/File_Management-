import React, { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { toLocalIsoDateTime } from '../../utils/dateTimeUtils';
import { canExport } from '../../utils/permissions';

export default function FixedReaderMapping() {
  const { register, handleSubmit, reset, setValue, control, formState: { errors } } = useForm();
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [mappings, setMappings] = useState([]);
  const [locationOptions, setLocationOptions] = useState([]);
  const [runtimeByReader, setRuntimeByReader] = useState({});
  const [runtimeLoading, setRuntimeLoading] = useState(false);
  const [filters, setFilters] = useState({ search: '', location: '', status: '' });

  const asText = (value) => String(value ?? '').trim();

  const locationNameByCode = React.useMemo(() => {
    const map = new Map();
    locationOptions.forEach((option) => map.set(asText(option.value), asText(option.label)));
    return map;
  }, [locationOptions]);

  useEffect(() => {
    api.masters.locations.list({ take: 2000 }).then(res => {
      const data = Array.isArray(res) ? res : (res?.data ?? []);
      setLocationOptions(data.map(r => {
        const code = asText(r.locationCode ?? r.LocationCode);
        const name = asText(r.locationName ?? r.LocationName);
        return { value: code, label: name || code };
      }).filter((opt) => opt.value));
    }).catch(() => {});
  }, []);

  const loadMappings = async (activeFilters = filters) => {
    try {
      setErrorMsg('');
      const rows = await api.rfid.fixedMappings.list({
        search: activeFilters.search,
        location: activeFilters.location,
        status: activeFilters.status,
        take: 2000
      });
      setMappings(Array.isArray(rows) ? rows : []);
    } catch (error) {
      setMappings([]);
      setErrorMsg(error?.response?.data?.message || 'Unable to load fixed reader mappings.');
    }
  };

  const loadRuntimeStatus = async () => {
    try {
      setRuntimeLoading(true);
      const rows = await api.rfid.fixedReaderRuntimeStatus();
      const map = {};
      (Array.isArray(rows) ? rows : []).forEach((row) => {
        const id = asText(row.readerId ?? row.ReaderId);
        if (!id) return;
        map[id] = {
          status: asText(row.status ?? row.Status) || 'Stopped',
          lastError: asText(row.lastError ?? row.LastError),
          totalReads: Number(row.totalReads ?? row.TotalReads ?? 0)
        };
      });
      setRuntimeByReader(map);
    } catch {
      setRuntimeByReader({});
    } finally {
      setRuntimeLoading(false);
    }
  };

  useEffect(() => {
    loadMappings();
    loadRuntimeStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = async (data) => {
    try {
      setIsSaving(true);
      setErrorMsg('');

      const payload = {
        ReaderId: data.readerId,
        ReaderType: 'Fixed',
        LocationCode: data.location,
        Status: data.status,
        MappedBy: localStorage.getItem('ftims_user') || 'System',
        MappedOn: toLocalIsoDateTime(),
        Remarks: [
          `ReaderName: ${data.readerName || '-'}`,
          `ReaderNumber: ${data.readerNum || '-'}`,
          `GateType: ${data.gateType || '-'}`,
          `IP: ${data.ip || '-'}`,
          `Port: ${data.port || '-'}`
        ].join(' | ')
      };

      if (isEditing && editingId) {
        await api.rfid.fixedMappings.update(editingId, payload);
        setSuccessMsg('Fixed Reader Mapping updated successfully.');
      } else {
        await api.rfid.fixedMappings.create(payload);
        setSuccessMsg('Fixed Reader Mapping saved successfully.');
      }

      setTimeout(() => setSuccessMsg(''), 2500);
      reset();
      setIsEditing(false);
      setEditingId(null);
      loadMappings();
      loadRuntimeStatus();
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to save fixed reader mapping.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (row) => {
    setIsEditing(true);
    setEditingId(row.id);
    setValue('readerId', row.readerId || '');
    setValue('readerName', row.readerName || '');
    setValue('readerNum', row.readerNum || '');
    setValue('location', row.locationCode || '');
    setValue('gateType', row.gateType || 'Entry Reader');
    setValue('ip', row.ip || '');
    setValue('port', row.port || 200);
    setValue('status', row.status || 'Active');
  };

  const handleDelete = async (row) => {
    if (!window.confirm(`Delete mapping for ${row.readerId}?`)) return;
    try {
      await api.rfid.fixedMappings.remove(row.id);
      setSuccessMsg('Mapping deleted successfully.');
      setTimeout(() => setSuccessMsg(''), 2500);
      loadMappings();
      loadRuntimeStatus();
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to delete mapping.');
    }
  };

  const handleActivate = async (row) => {
    try {
      setErrorMsg('');
      await api.rfid.activateFixedReader(row.readerId);
      setSuccessMsg(`Reader ${row.readerId} activated in backend active mode.`);
      setTimeout(() => setSuccessMsg(''), 2500);
      loadMappings(filters);
      loadRuntimeStatus();
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to activate reader runtime.');
    }
  };

  const handleDeactivate = async (row) => {
    try {
      setErrorMsg('');
      await api.rfid.deactivateFixedReader(row.readerId);
      setSuccessMsg(`Reader ${row.readerId} deactivated in backend active mode.`);
      setTimeout(() => setSuccessMsg(''), 2500);
      loadMappings(filters);
      loadRuntimeStatus();
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to deactivate reader runtime.');
    }
  };

  const extractFromRemarks = (remarks, key) => {
    const text = asText(remarks);
    const match = text.match(new RegExp(`${key}:\\s*([^|]+)`, 'i'));
    return match ? asText(match[1]) : '';
  };

  const data = React.useMemo(() => (mappings.map((row) => {
    const locationCode = asText(row.locationCode ?? row.LocationCode);
    const locationName = locationNameByCode.get(locationCode) || '-';
    const remarks = row.remarks ?? row.Remarks;

    return {
      id: row.id ?? row.Id,
      readerId: asText(row.readerId ?? row.ReaderId),
      readerName: extractFromRemarks(remarks, 'ReaderName'),
      readerNum: extractFromRemarks(remarks, 'ReaderNumber'),
      gateType: extractFromRemarks(remarks, 'GateType'),
      locationCode,
      location: `${locationName} (${locationCode || '-'})`,
      ip: extractFromRemarks(remarks, 'IP'),
      port: extractFromRemarks(remarks, 'Port'),
      status: asText(row.status ?? row.Status) || 'Inactive',
      runtimeStatus: runtimeByReader[asText(row.readerId ?? row.ReaderId)]?.status || 'Stopped',
      runtimeError: runtimeByReader[asText(row.readerId ?? row.ReaderId)]?.lastError || '',
      runtimeReads: runtimeByReader[asText(row.readerId ?? row.ReaderId)]?.totalReads || 0
    };
  })), [mappings, locationNameByCode, runtimeByReader]);

  const columns = [
    { name: 'Reader ID', selector: row => row.readerId, sortable: true, width: '120px' },
    { name: 'Reader Name', selector: row => row.readerName, sortable: true },
    { name: 'Gate Type', selector: row => row.gateType, sortable: true },
    { name: 'Location', selector: row => row.location, sortable: true },
    { name: 'Static IP', selector: row => row.ip, sortable: true, minWidth: '130px' },
    {
      name: 'Runtime',
      selector: row => row.runtimeStatus,
      sortable: true,
      minWidth: '160px',
      cell: row => (
        <div>
          <StatusBadge status={row.runtimeStatus} />
          <div className="small text-muted">Reads: {row.runtimeReads}</div>
        </div>
      )
    },
    { name: 'Status', selector: row => row.status, sortable: true, cell: row => <StatusBadge status={row.status} /> },
    {
      name: 'Action',
      cell: row => (
        <div className="d-flex gap-1">
          <button className="btn btn-sm btn-outline-success py-0 px-1" title="Activate Reader" onClick={() => handleActivate(row)}><i className="bi bi-play-circle"></i></button>
          <button className="btn btn-sm btn-outline-warning py-0 px-1" title="Deactivate Reader" onClick={() => handleDeactivate(row)}><i className="bi bi-pause-circle"></i></button>
          <button className="btn btn-sm btn-outline-primary py-0 px-1" title="Edit" onClick={() => handleEdit(row)}><i className="bi bi-pencil"></i></button>
          <button className="btn btn-sm btn-outline-danger py-0 px-1" title="Delete" onClick={() => handleDelete(row)}><i className="bi bi-trash"></i></button>
        </div>
      ),
      ignoreRowClick: true,
      button: true,
    }
  ];

  return (
    <>
      <Breadcrumb items={[{ label: 'RFID Management', link: '#' }, { label: 'Fixed Reader Mapping' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-door-closed me-2"></i> Fixed Reader Mapping</h4>
        <p className="small text-muted mb-0">ID Tech IDT-85L readers run in backend active mode when mapping is activated.</p>
      </div>

      {successMsg && <p className="small mb-2 text-success"><i className="bi bi-check-circle-fill me-1"></i>{successMsg}</p>}
      {errorMsg && <p className="small mb-2 text-danger"><i className="bi bi-exclamation-circle-fill me-1"></i>{errorMsg}</p>}

      <div className="row">
        {/* FORM PANEL */}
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
                <div className="mb-3">
                  <label className="form-label fw-bold small">Entry/Exit Type <span className="text-danger">*</span></label>
                  <select className={`form-select rounded-0 ${errors.gateType ? 'is-invalid' : ''}`} {...register('gateType', { required: true })}>
                    <option value="">Select Type</option>
                    <option value="Entry Reader">Entry Reader</option>
                    <option value="Exit Reader">Exit Reader</option>
                  </select>
                </div>
                <div className="row mb-3">
                  <div className="col-8">
                    <label className="form-label fw-bold small">Static IP <span className="text-danger">*</span></label>
                    <input type="text" placeholder="192.168.1.50" className={`form-control rounded-0 ${errors.ip ? 'is-invalid' : ''}`} {...register('ip', { required: true, pattern: /^(\d{1,3}\.){3}\d{1,3}$/ })} />
                  </div>
                  <div className="col-4">
                    <label className="form-label fw-bold small">Port <span className="text-danger">*</span></label>
                    <input type="number" defaultValue={200} className={`form-control rounded-0 ${errors.port ? 'is-invalid' : ''}`} {...register('port', { required: true })} />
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
                  <button type="button" className="btn btn-outline-secondary rounded-0 w-100" onClick={() => { reset(); setIsEditing(false); setEditingId(null); }}>Reset</button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* LIST PANEL */}
        <div className="col-md-8 mb-4">
          <div className="card rounded-0 border-0 shadow-sm h-100">
            <div className="card-header bg-white fw-bold py-3"><i className="bi bi-list-ul me-2"></i> Mapped Fixed Readers</div>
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
                  <select
                    className="form-select form-select-sm rounded-0"
                    value={filters.status}
                    onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
                  >
                    <option value="">All</option>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                <div className="col-md-2 d-flex gap-1">
                  <button type="button" className="btn btn-sm btn-primary rounded-0 w-100" onClick={() => loadMappings(filters)}>Search</button>
                  <button type="button" className="btn btn-sm btn-outline-info rounded-0 w-100" onClick={loadRuntimeStatus} disabled={runtimeLoading}>{runtimeLoading ? '...' : 'Runtime'}</button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary rounded-0 w-100"
                    onClick={() => {
                      const empty = { search: '', location: '', status: '' };
                      setFilters(empty);
                      loadMappings(empty);
                    }}
                  >
                    Reset
                  </button>
                </div>
              </div>
            </div>
            <div className="card-body p-0">
              <DataTable columns={columns} data={data} searchable={true} exportable={canExport('rfid-management.fixed-reader')} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
