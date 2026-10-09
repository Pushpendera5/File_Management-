import React, { useEffect, useMemo, useState } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import SearchableSelect from '../../components/SearchableSelect';
import { canCreate, canEdit, canDelete, canExport } from '../../utils/permissions';
import { formatDateTime, isDateLikeValue } from '../../utils/dateTimeUtils';

const valueOf = (row, key) => row?.[key] ?? row?.[key.charAt(0).toUpperCase() + key.slice(1)] ?? '';

const buildInitialValues = (fields) =>
  fields.reduce((acc, field) => {
    acc[field.name] = field.defaultValue ?? '';
    return acc;
  }, {});

export default function MasterCrudPage({
  title,
  icon,
  breadcrumb,
  resource,
  fields,
  columns,
  lookupSources = [],
  beforeCreate,
  beforeUpdate,
  normalizeRowForEdit,
  transformRows,
  formCardClassName,
  formHeaderClassName,
  formBodyClassName,
  formHeaderTitle,
  formHeaderIcon = 'bi-plus-circle'
}) {
  const [rows, setRows] = useState([]);
  const [selectedRow, setSelectedRow] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [validationErrors, setValidationErrors] = useState({});
  const [createValues, setCreateValues] = useState(() => buildInitialValues(fields));
  const [lookups, setLookups] = useState({});

  const submoduleKey = useMemo(() => {
    const keyMap = {
      'Department Master': 'master-management.department-master',
      'Location Master': 'master-management.location-master',
      'Compactor Master': 'master-management.compactor-master',
      'Rack Master': 'master-management.rack-master',
      'Shelf Master': 'master-management.shelf-master',
      'Rank Master': 'master-management.rank-master',
      'Reader Master': 'rfid-management.reader-master'
    };
    return keyMap[title] || 'master-management';
  }, [title]);

  const userCanCreate = canCreate(submoduleKey);
  const userCanEdit = canEdit(submoduleKey);
  const userCanDelete = canDelete(submoduleKey);

  const lookupByKey = useMemo(
    () => lookupSources.reduce((acc, source) => {
      acc[source.key] = source;
      return acc;
    }, {}),
    [lookupSources]
  );

  const dependencyGraph = useMemo(() => {
    const graph = {};
    for (const field of fields) {
      if (field.filterBy) {
        for (const parentField of Object.keys(field.filterBy)) {
          if (!graph[parentField]) graph[parentField] = [];
          if (!graph[parentField].includes(field.name)) {
            graph[parentField].push(field.name);
          }
        }
      }
    }
    return graph;
  }, [fields]);

  const loadLookups = async () => {
    if (lookupSources.length === 0) return;
    try {
      const fetchers = lookupSources.map((source) => {
        if (typeof source.fetch === 'function') {
          return source.fetch();
        }
        const fetchFn = typeof source.resource?.list === 'function' ? source.resource.list : (typeof source.resource?.getAll === 'function' ? source.resource.getAll : null);
        if (fetchFn) {
          return fetchFn({ take: source.take || 2000 });
        }
        return Promise.resolve([]);
      });
      const results = await Promise.allSettled(fetchers);
      const nextLookups = {};
      lookupSources.forEach((source, index) => {
        const res = results[index];
        const rawData = res.status === 'fulfilled' ? (res.value?.data ?? res.value ?? []) : [];
        nextLookups[source.key] = Array.isArray(rawData) ? rawData : (rawData.data ?? []);
      });
      setLookups(nextLookups);
    } catch {
      // Ignore fallback
    }
  };

  const loadRows = async () => {
    try {
      const fetchFn = typeof resource?.list === 'function' ? resource.list : (typeof resource?.getAll === 'function' ? resource.getAll : null);
      if (!fetchFn) {
        setErrorMsg('Unable to fetch data from server.');
        return;
      }
      const res = await fetchFn();
      const rawData = res.data ?? res;
      const list = Array.isArray(rawData) ? rawData : rawData.data ?? [];
      const transformed = typeof transformRows === 'function' ? await transformRows(list) : list;
      const finalRows = Array.isArray(transformed) ? transformed : list;
      setRows(finalRows);
    } catch (err) {
      console.error('loadRows error:', err);
      setErrorMsg(err?.response?.data?.message || 'Unable to fetch data from server.');
    }
  };

  useEffect(() => {
    loadLookups();
    loadRows();
  }, []);

  const clearValidation = (fieldName) => {
    setValidationErrors((prev) => {
      if (!prev[fieldName]) return prev;
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
  };

  const validate = (values) => {
    const nextErrors = {};
    for (const field of fields) {
      if (field.required && String(values[field.name] ?? '').trim() === '') {
        nextErrors[field.name] = `${field.label} is required.`;
      }
    }
    setValidationErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (!userCanCreate) {
      setErrorMsg('Access denied. Missing permission to create.');
      return;
    }
    if (!validate(createValues)) return;
    try {
      const payload = typeof beforeCreate === 'function' ? beforeCreate(createValues) : createValues;
      await resource.create(payload);
      setCreateValues(buildInitialValues(fields));
      setMessage('Record saved successfully.');
      await loadRows();
      setTimeout(() => setMessage(''), 2000);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to save record.');
    }
  };

  const onUpdate = async () => {
    if (!userCanEdit) {
      setErrorMsg('Access denied. Missing permission to update.');
      return;
    }
    if (!selectedRow) return;
    if (!validate(selectedRow)) return;
    try {
      const payload = typeof beforeUpdate === 'function' ? beforeUpdate(selectedRow) : selectedRow;
      const updateFn = typeof resource?.update === 'function' ? resource.update : resource?.edit;
      await updateFn(valueOf(selectedRow, 'id'), payload);
      setShowEditModal(false);
      setMessage('Record updated successfully.');
      await loadRows();
      setTimeout(() => setMessage(''), 2000);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to update record.');
    }
  };

  const onDelete = async () => {
    if (!userCanDelete) {
      setErrorMsg('Access denied. Missing permission to delete.');
      return;
    }
    if (!selectedRow) return;
    try {
      const removeFn = typeof resource?.remove === 'function' ? resource.remove : resource?.delete;
      await removeFn(valueOf(selectedRow, 'id'));
      setShowDeleteModal(false);
      setMessage('Record deleted successfully.');
      await loadRows();
      setTimeout(() => setMessage(''), 2000);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to delete record.');
    }
  };

  const getFieldOptions = (field, values = {}) => {
    if (field.type !== 'searchable-select') return [];
    const source = lookupByKey[field.source];
    if (!source) return [];
    const valueField = source.valueField || 'Id';
    const labelField = source.labelField || 'Name';
    const sourceRows = lookups[field.source] || [];
    const filterBy = field.filterBy || {};

    const filteredRows = sourceRows.filter((row) => {
      const conditions = Object.entries(filterBy);
      if (conditions.length === 0) return true;

      return conditions.every(([parentField, lookupField]) => {
        const parentValue = String(values[parentField] ?? '').trim();
        if (!parentValue) return false;
        return String(valueOf(row, lookupField)) === parentValue;
      });
    });

    return filteredRows.map((row) => ({
      value: String(valueOf(row, valueField)),
      label: valueOf(row, labelField)
    }));
  };

  const lookupMaps = useMemo(() => {
    const maps = {};
    for (const source of lookupSources) {
      const valueField = source.valueField || 'Id';
      const labelField = source.labelField || 'Name';
      const map = {};
      for (const row of lookups[source.key] || []) {
        map[String(valueOf(row, valueField))] = valueOf(row, labelField);
      }
      maps[source.key] = map;
    }
    return maps;
  }, [lookups, lookupSources]);

  const clearDependentFields = (draft, parentFieldName) => {
    const children = dependencyGraph[parentFieldName] || [];
    for (const childField of children) {
      if (draft[childField] !== '') {
        draft[childField] = '';
      }
      clearDependentFields(draft, childField);
    }
  };

  const updateFieldValue = (setValues, fieldName, nextValue) => {
    setValues((prev) => {
      const sameValue = String(prev[fieldName] ?? '') === String(nextValue ?? '');
      if (sameValue) return prev;

      const next = { ...prev, [fieldName]: nextValue };
      clearDependentFields(next, fieldName);
      return next;
    });
    clearValidation(fieldName);
  };

  const resolveDisplay = (row, column) => {
    if (typeof column.resolve === 'function') {
      return column.resolve(row, { lookups, lookupMaps, valueOf });
    }

    const raw = valueOf(row, column.key);
    if (!column.lookup) return raw;
    const map = lookupMaps[column.lookup] || {};
    return map[String(raw)] || raw;
  };

  const tableColumns = useMemo(() => {
    const dynamic = columns.map((column) => ({
      name: column.label,
      selector: (row) => resolveDisplay(row, column),
      sortable: true,
      cell: (row) => {
        const val = resolveDisplay(row, column);
        const keyLower = column.key.toLowerCase();
        if (keyLower === 'status') return <StatusBadge status={val} />;
        if (keyLower.includes('created') || keyLower.includes('date') || keyLower.includes('time') || isDateLikeValue(val, column.key)) {
          return formatDateTime(val);
        }
        return val;
      }
    }));

    const actionCol = (userCanEdit || userCanDelete) ? [{
      name: 'Action',
      cell: (row) => (
        <div className="d-flex gap-1">
          {userCanEdit && (
            <button className="btn btn-sm btn-outline-warning py-0 px-1" onClick={() => {
              const nextRow = typeof normalizeRowForEdit === 'function' ? normalizeRowForEdit(row) : { ...row };
              setSelectedRow(nextRow);
              setValidationErrors({});
              setShowEditModal(true);
            }}><i className="bi bi-pencil"></i></button>
          )}
          {userCanDelete && (
            <button className="btn btn-sm btn-outline-danger py-0 px-1" onClick={() => { setSelectedRow({ ...row }); setShowDeleteModal(true); }}><i className="bi bi-trash"></i></button>
          )}
        </div>
      ),
      ignoreRowClick: true,
      button: true
    }] : [];

    return [...dynamic, ...actionCol];
  }, [columns, lookupMaps, userCanEdit, userCanDelete]);

  const renderField = (field, values, setValues, mode) => {
    const value = values[field.name] ?? '';
    const hasError = !!validationErrors[field.name];

    if (field.type === 'searchable-select') {
      const options = getFieldOptions(field, values);
      return (
        <>
          <SearchableSelect
            options={options}
            value={value}
            placeholder={field.placeholder || `Select ${field.label}`}
            onChange={(nextValue) => {
              updateFieldValue(setValues, field.name, nextValue);
            }}
          />
          {hasError && <div className="text-danger small mt-1">{validationErrors[field.name]}</div>}
        </>
      );
    }

    if (field.type === 'select') {
      return (
        <>
          <select
            className={`form-select rounded-0 ${hasError ? 'is-invalid' : ''}`}
            value={value}
            onChange={(event) => {
              updateFieldValue(setValues, field.name, event.target.value);
            }}
          >
            <option value="">{field.placeholder || `Select ${field.label}`}</option>
            {(field.options || []).map((opt) => {
              const val = typeof opt === 'object' && opt !== null ? opt.value : opt;
              const lbl = typeof opt === 'object' && opt !== null ? opt.label : opt;
              return <option key={val} value={val}>{lbl}</option>;
            })}
          </select>
          {hasError && <div className="text-danger small mt-1">{validationErrors[field.name]}</div>}
        </>
      );
    }

    if (field.type === 'textarea') {
      return (
        <>
          <textarea
            className={`form-control rounded-0 ${hasError ? 'is-invalid' : ''}`}
            rows="2"
            value={value}
            onChange={(event) => {
              updateFieldValue(setValues, field.name, event.target.value);
            }}
          ></textarea>
          {hasError && <div className="text-danger small mt-1">{validationErrors[field.name]}</div>}
        </>
      );
    }

    return (
      <>
        <input
          type={field.type || 'text'}
          className={`form-control rounded-0 ${hasError ? 'is-invalid' : ''}`}
          value={value}
          placeholder={field.placeholder || ''}
          min={field.min}
          max={field.max}
          step={field.step}
          onChange={(event) => {
            updateFieldValue(setValues, field.name, event.target.value);
          }}
        />
        {hasError && <div className="text-danger small mt-1">{validationErrors[field.name]}</div>}
      </>
    );
  };

  const resolvedFormCardClassName = formCardClassName || 'card rounded-0 border-0 shadow-sm';
  const resolvedFormHeaderClassName = formHeaderClassName || 'card-header bg-white fw-bold py-3';
  const resolvedFormBodyClassName = formBodyClassName || 'card-body bg-light';
  const resolvedFormHeaderTitle = formHeaderTitle || 'Add New';

  return (
    <>
      <Breadcrumb items={[{ label: breadcrumb, link: '#' }, { label: title }]} />
      <div className="page-title-box">
        <h4><i className={`bi ${icon} me-2`}></i> {title}</h4>
      </div>

      {message && <p className="small mb-2 text-success"><i className="bi bi-check-circle-fill me-1"></i>{message}</p>}
      {errorMsg && <p className="small mb-2 text-danger"><i className="bi bi-exclamation-circle-fill me-1"></i>{errorMsg}</p>}

      <div className="row">
        {userCanCreate && (
          <div className="col-md-4 mb-4">
            <div className={resolvedFormCardClassName}>
              <div className={resolvedFormHeaderClassName}><i className={`bi ${formHeaderIcon} me-2`}></i> {resolvedFormHeaderTitle}</div>
              <div className={resolvedFormBodyClassName}>
                <form onSubmit={onSubmit}>
                  {fields.map((field) => (
                    <div className="mb-3" key={field.name}>
                      <label className="form-label fw-bold small">{field.label}{field.required ? ' *' : ''}</label>
                      {renderField(field, createValues, setCreateValues, 'create')}
                    </div>
                  ))}
                  <div className="d-flex gap-2">
                    <button type="submit" className="btn btn-primary rounded-0 w-100"><i className="bi bi-save me-2"></i> Save</button>
                    <button type="button" className="btn btn-outline-secondary rounded-0 w-100" onClick={() => { setCreateValues(buildInitialValues(fields)); setValidationErrors({}); }}>Reset</button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        <div className={userCanCreate ? 'col-md-8 mb-4' : 'col-md-12 mb-4'}>
          <DataTable columns={tableColumns} data={rows} exportable={canExport(submoduleKey)} pagination highlightOnHover responsive />
        </div>
      </div>

      {showEditModal && selectedRow && userCanEdit && (
        <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(3px)' }}>
          <div className="modal-dialog modal-lg modal-dialog-centered" style={{ maxWidth: '750px' }}>
            <div className="modal-content rounded-3 shadow-lg border-0">
              <div className="modal-header bg-primary text-white py-3 px-4">
                <h5 className="modal-title fw-bold"><i className="bi bi-pencil-square me-2"></i>Edit Record</h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setShowEditModal(false)}></button>
              </div>
              <div className="modal-body bg-light p-4">
                <div className="row g-3">
                  {fields.map((field) => (
                    <div className={field.type === 'textarea' ? 'col-12' : 'col-md-6'} key={field.name}>
                      <label className="form-label fw-bold small text-dark mb-1">{field.label}</label>
                      {renderField(field, selectedRow, setSelectedRow, 'edit')}
                    </div>
                  ))}
                </div>
              </div>
              <div className="modal-footer bg-white py-3 px-4">
                <button type="button" className="btn btn-outline-secondary rounded-2 px-4 fw-bold" onClick={() => setShowEditModal(false)}>Cancel</button>
                <button type="button" className="btn btn-primary rounded-2 px-4 fw-bold" onClick={onUpdate}><i className="bi bi-check-lg me-1"></i>Update</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showDeleteModal && selectedRow && userCanDelete && (
        <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content rounded-0 border-top border-4 border-danger">
              <div className="modal-body text-center p-4">
                <i className="bi bi-exclamation-triangle-fill text-danger mb-3" style={{ fontSize: '3rem' }}></i>
                <h5 className="fw-bold">Delete Record?</h5>
                <p className="text-muted mb-4">This action cannot be undone.</p>
                <div className="d-flex justify-content-center gap-2">
                  <button className="btn btn-outline-secondary rounded-0 px-4" onClick={() => setShowDeleteModal(false)}>Cancel</button>
                  <button className="btn btn-danger rounded-0 px-4" onClick={onDelete}>Delete</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
