import React from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { formatDateTime, toLocalDateInputValue } from '../../utils/dateTimeUtils';

import { useDesktopReader } from '../../hooks/useDesktopReader';
import { canExport } from '../../utils/permissions';

const asText = (value) => String(value ?? '').trim();
const toKey = (value) => asText(value).toLowerCase();

const toDateInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return toLocalDateInputValue(date);
};

const toMs = (value) => {
  const date = new Date(value ?? '');
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
};

const toNumericId = (value) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const isActiveMappingStatus = (value) => {
  const status = asText(value).toLowerCase();
  return status === 'active' || status === 'online' || status === 'enabled';
};

const isIssuedStatus = (value) => {
  const status = asText(value).toLowerCase();
  if (!status) return false;

  return status === 'in circulation'
    || status === 'issued'
    || status === 'issue'
    || status === 'out';
};

export default function FileMovementTracking() {
  const [rows, setRows] = React.useState([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState('');
  const [locationOptions, setLocationOptions] = React.useState([]);
  const [filters, setFilters] = React.useState({
    fileArmyNumber: '',
    tagId: '',
    readerId: '',
    location: '',
    fromDate: '',
    toDate: ''
  });

  const handleDesktopTagScan = React.useCallback((scannedTagId) => {
    if (!scannedTagId) return;
    setFilters((prev) => {
      const nextFilters = { ...prev, tagId: scannedTagId };
      loadData(nextFilters);
      return nextFilters;
    });
  }, []);

  useDesktopReader(handleDesktopTagScan);

  const loadLookups = React.useCallback(async () => {
    try {
      let locations = [];

      try {
        locations = await api.rfid.locationLookup();
      } catch {
        locations = await api.masters.locations.list({ take: 2000 });
      }

      const locationRows = Array.isArray(locations) ? locations : [];
      setLocationOptions(locationRows.map((row) => ({
        value: asText(row.locationCode ?? row.LocationCode),
        label: asText(row.locationName ?? row.LocationName) || asText(row.locationCode ?? row.LocationCode)
      })).filter((opt) => opt.value));
    } catch {
      setLocationOptions([]);
    }
  }, []);

  const loadData = React.useCallback(async (activeFilters = filters) => {
    try {
      setIsLoading(true);
      setErrorMsg('');

      const summaryRaw = await api.rfid.fileMovementSummary({
        take: 20000,
        armyNumber: asText(activeFilters.fileArmyNumber),
        rfidTagId: asText(activeFilters.tagId),
        readerId: asText(activeFilters.readerId),
        location: asText(activeFilters.location),
        fromDate: asText(activeFilters.fromDate),
        toDate: asText(activeFilters.toDate)
      });

      const summaryRows = Array.isArray(summaryRaw) ? summaryRaw : [];
      const normalizedRows = summaryRows.map((row) => {
        const firstReadAtRaw = row.firstReadAt ?? row.FirstReadAt;
        const lastReadAtRaw = row.lastReadAt ?? row.LastReadAt;
        const firstReadLocation = asText(row.firstReadLocation ?? row.FirstReadLocation) || '-';
        const lastReadLocation = asText(row.lastReadLocation ?? row.LastReadLocation) || '-';
        const movementType = asText(row.movementType ?? row.MovementType)
          || (toKey(firstReadLocation) === toKey(lastReadLocation) ? 'In Same Location' : 'Moved');

        return {
          fileName: asText(row.fileName ?? row.FileName) || '-',
          tagId: asText(row.tagId ?? row.TagId) || '-',
          firstReadAt: formatDateTime(firstReadAtRaw),
          firstReadAtMs: toMs(firstReadAtRaw),
          firstReadLocation,
          firstReaderName: asText(row.firstReaderName ?? row.FirstReaderName ?? row.firstReaderId ?? row.FirstReaderId) || '-',
          lastReadAt: formatDateTime(lastReadAtRaw),
          lastReadAtMs: toMs(lastReadAtRaw),
          lastReadLocation,
          lastReaderName: asText(row.lastReaderName ?? row.LastReaderName ?? row.lastReaderId ?? row.LastReaderId) || '-',
          movementType,
          reads: Number(row.reads ?? row.Reads ?? 0) || 0
        };
      }).sort((a, b) => b.lastReadAtMs - a.lastReadAtMs);

      setRows(normalizedRows);
    } catch (error) {
      setRows([]);
      setErrorMsg(error?.response?.data?.message || 'Unable to load fixed-reader file movement data.');
    } finally {
      setIsLoading(false);
    }
  }, [filters]);

  React.useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const columns = [
    { name: 'SR Name', selector: (row) => row.fileName, sortable: true, minWidth: '180px' },
    { name: 'RFID Tag ID', selector: (row) => row.tagId, sortable: true, minWidth: '170px' },
    { name: 'First Read Time', selector: (row) => row.firstReadAt, sortable: true, minWidth: '170px' },
    { name: 'First Read Location', selector: (row) => row.firstReadLocation, sortable: true, minWidth: '180px' },
    { name: 'Last Read Time', selector: (row) => row.lastReadAt, sortable: true, minWidth: '170px' },
    { name: 'Last Read Location', selector: (row) => row.lastReadLocation, sortable: true, minWidth: '180px' },
    { name: 'Movement', selector: (row) => row.movementType, sortable: true, width: '130px' },
    { name: 'Reads', selector: (row) => row.reads, sortable: true, width: '100px' }
  ];

  const movedCount = rows.filter((row) => row.movementType === 'Moved').length;

  return (
    <>
      <Breadcrumb items={[{ label: 'File Management', link: '#' }, { label: 'File Movement Timeline' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-arrow-left-right me-2"></i> File Movement Timeline (Fixed Readers)</h4>
      </div>

      {errorMsg && (
        <div className="alert alert-danger rounded-0 border-0 border-start border-4 border-danger py-2">
          <i className="bi bi-exclamation-circle-fill me-2"></i>{errorMsg}
        </div>
      )}

      <div className="row mb-4">
        <div className="col"><div className="card bg-primary text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Tracked Files</h6><h3>{rows.length}</h3></div></div></div>
        <div className="col"><div className="card bg-warning text-dark rounded-0 shadow-sm"><div className="card-body text-center"><h6>Movement Events</h6><h3>{movedCount}</h3></div></div></div>
        <div className="col"><div className="card bg-info text-white rounded-0 shadow-sm"><div className="card-body text-center"><h6>Unique Files</h6><h3>{rows.length}</h3></div></div></div>
      </div>

      <div className="card rounded-0 border-0 shadow-sm mb-4">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-funnel me-2"></i> Timeline Filters</div>
        <div className="card-body bg-light">
          <div className="row g-2 align-items-end">
            <div className="col-md-2">
              <label className="form-label fw-bold small">SR Name / Army Number</label>
              <input
                type="text"
                className="form-control form-control-sm rounded-0"
                value={filters.fileArmyNumber}
                onChange={(e) => setFilters((prev) => ({ ...prev, fileArmyNumber: e.target.value }))}
              />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">RFID Tag ID</label>
              <input
                type="text"
                className="form-control form-control-sm rounded-0"
                value={filters.tagId}
                onChange={(e) => setFilters((prev) => ({ ...prev, tagId: e.target.value }))}
              />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Reader Name / ID</label>
              <input
                type="text"
                className="form-control form-control-sm rounded-0"
                value={filters.readerId}
                onChange={(e) => setFilters((prev) => ({ ...prev, readerId: e.target.value }))}
              />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Location</label>
              <SearchableSelect
                value={filters.location}
                options={locationOptions}
                placeholder="All Locations"
                onChange={(value) => setFilters((prev) => ({ ...prev, location: value }))}
              />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">From Date</label>
              <input
                type="date"
                className="form-control form-control-sm rounded-0"
                value={filters.fromDate}
                onChange={(e) => setFilters((prev) => ({ ...prev, fromDate: toDateInput(e.target.value) }))}
              />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">To Date</label>
              <input
                type="date"
                className="form-control form-control-sm rounded-0"
                value={filters.toDate}
                onChange={(e) => setFilters((prev) => ({ ...prev, toDate: toDateInput(e.target.value) }))}
              />
            </div>
            <div className="col-md-12 d-flex gap-2 justify-content-end mt-2">
              <button className="btn btn-sm btn-primary rounded-0" type="button" onClick={() => loadData(filters)} disabled={isLoading}>
                <i className="bi bi-search me-1"></i>{isLoading ? 'Loading...' : 'Search'}
              </button>
              <button
                className="btn btn-sm btn-outline-secondary rounded-0"
                type="button"
                onClick={() => {
                  const empty = { fileArmyNumber: '', tagId: '', readerId: '', location: '', fromDate: '', toDate: '' };
                  setFilters(empty);
                  loadData(empty);
                }}
                disabled={isLoading}
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="card rounded-0 border-0 shadow-sm">
        <div className="card-body p-0">
          <DataTable columns={columns} data={rows} exportable={canExport('file-management.movement-timeline')} searchable={true} />
        </div>
      </div>
    </>
  );
}
