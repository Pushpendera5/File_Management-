import React, { useEffect, useState, useCallback } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { useDesktopReader } from '../../hooks/useDesktopReader';

import { canDelete, canExport } from '../../utils/permissions';

export default function ViewFiles() {
  const userCanDelete = canDelete('file-management.details-tracking');

  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [data, setData] = useState([]);
  const [filters, setFilters] = useState({});
  const [errorMsg, setErrorMsg] = useState('');
  const [scannedTagNotice, setScannedTagNotice] = useState('');
  const [lookups, setLookups] = useState({ locations: [], ranks: [], compactors: [], racks: [], shelves: [] });

  const filterLocation = filters.location || '';
  const filterCompactor = filters.compactor || '';
  const filterRack = filters.rack || '';

  const selectedLocation = selectedFile?.location || '';
  const selectedCompactor = selectedFile?.compactor || '';
  const selectedRack = selectedFile?.rack || '';

  const getFilteredCompactors = (locationValue) => lookups.compactors.filter((row) => {
    if (!locationValue) return true;
    return String(row.locationCode ?? row.LocationCode ?? '') === String(locationValue);
  });

  const getFilteredRacks = (locationValue, compactorValue) => lookups.racks.filter((row) => {
    const matchesLocation = !locationValue || String(row.locationCode ?? row.LocationCode ?? '') === String(locationValue);
    const matchesCompactor = !compactorValue || String(row.compactorCode ?? row.CompactorCode ?? '') === String(compactorValue);
    return matchesLocation && matchesCompactor;
  });

  const getShelfCompactorCode = (shelfRow) => {
    const direct = shelfRow.compactorCode ?? shelfRow.CompactorCode;
    if (direct) return String(direct);
    const rackCode = String(shelfRow.rackCode ?? shelfRow.RackCode ?? '');
    const rack = lookups.racks.find((r) => String(r.rackCode ?? r.RackCode ?? '') === rackCode);
    return String(rack?.compactorCode ?? rack?.CompactorCode ?? '');
  };

  const getFilteredShelves = (locationValue, compactorValue, rackValue) => lookups.shelves.filter((row) => {
    const matchesLocation = !locationValue || String(row.locationCode ?? row.LocationCode ?? '') === String(locationValue);
    const matchesCompactor = !compactorValue || getShelfCompactorCode(row) === String(compactorValue);
    const matchesRack = !rackValue || String(row.rackCode ?? row.RackCode ?? '') === String(rackValue);
    return matchesLocation && matchesCompactor && matchesRack;
  });

  useEffect(() => {
    Promise.allSettled([
      api.masters.locations.list({ take: 2000 }),
      api.masters.ranks.list({ take: 2000 }),
      api.masters.compactors.list({ take: 2000 }),
      api.masters.racks.list({ take: 2000 }),
      api.masters.shelves.list({ take: 2000 })
    ]).then(([locationsRes, ranksRes, compactorsRes, racksRes, shelvesRes]) => {
      setLookups({
        locations: locationsRes.status === 'fulfilled' && Array.isArray(locationsRes.value) ? locationsRes.value : [],
        ranks: ranksRes.status === 'fulfilled' && Array.isArray(ranksRes.value) ? ranksRes.value : [],
        compactors: compactorsRes.status === 'fulfilled' && Array.isArray(compactorsRes.value) ? compactorsRes.value : [],
        racks: racksRes.status === 'fulfilled' && Array.isArray(racksRes.value) ? racksRes.value : [],
        shelves: shelvesRes.status === 'fulfilled' && Array.isArray(shelvesRes.value) ? shelvesRes.value : []
      });
    });
  }, []);

  const lookupLabel = (group, value) => {
    const normalized = String(value || '');
    if (!normalized) return '';
    const rows = lookups[group] || [];
    const matchers = {
      locations: (row) => String(row.locationCode ?? row.LocationCode) === normalized,
      ranks: (row) => String(row.rankName ?? row.RankName) === normalized,
      compactors: (row) => String(row.compactorCode ?? row.CompactorCode) === normalized,
      racks: (row) => String(row.rackCode ?? row.RackCode) === normalized,
      shelves: (row) => String(row.shelfCode ?? row.ShelfCode) === normalized
    };
    const labelers = {
      locations: (row) => row.locationName ?? row.LocationName ?? row.locationCode ?? row.LocationCode,
      ranks: (row) => row.rankName ?? row.RankName,
      compactors: (row) => row.compactorName ?? row.CompactorName ?? row.compactorCode ?? row.CompactorCode,
      racks: (row) => row.rackName ?? row.RackName ?? row.rackCode ?? row.RackCode,
      shelves: (row) => row.shelfName ?? row.ShelfName ?? row.shelfCode ?? row.ShelfCode
    };
    const found = rows.find(matchers[group]);
    return found ? labelers[group](found) : normalized;
  };

  const normalizeFile = (row) => ({
    id: row.id ?? row.Id,
    fileNumber: row.fileNumber ?? row.FileNumber,
    armyNumber: row.armyNumber ?? row.ArmyNumber,
    srName: row.srName ?? row.SrName,
    rank: row.rank ?? row.rankName ?? row.RankName,
    location: row.location ?? row.locationCode ?? row.LocationCode,
    compactor: row.compactor ?? row.compactorCode ?? row.CompactorCode,
    rack: row.rack ?? row.rackCode ?? row.RackCode,
    shelf: row.shelf ?? row.shelfCode ?? row.ShelfCode,
    rfid: row.rfid ?? row.rfidTagId ?? row.RfidTagId,
    status: row.status ?? row.Status,
    createdOn: row.createdOn ?? row.CreatedOn ?? row.createdAt ?? row.CreatedAt
  });

  const loadFiles = async (params = filters) => {
    try {
      setErrorMsg('');
      const rows = await api.files.list(params);
      setData(rows.map(normalizeFile));
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to load files from backend.');
    }
  };

  useEffect(() => {
    loadFiles({});
  }, []);

  const handleDesktopTagScan = useCallback((tagId) => {
    if (!tagId) return;
    setScannedTagNotice(`Desktop Reader Scanned Tag ID: ${tagId}`);
    setFilters((prev) => {
      const nextFilters = { ...prev, rfidTagId: tagId };
      loadFiles(nextFilters);
      return nextFilters;
    });
    setTimeout(() => setScannedTagNotice(''), 4500);
  }, []);

  useDesktopReader(handleDesktopTagScan);

  const handleEdit = (row) => {
    setSelectedFile(row);
    setShowEditModal(true);
  };

  const handleDelete = (row) => {
    setSelectedFile(row);
    setShowDeleteModal(true);
  };

  const columns = [
    { name: 'Army Number', selector: row => row.armyNumber, sortable: true, width: '150px' },
    { name: 'SR Name', selector: row => row.srName, sortable: true },
    { name: 'Rank', selector: row => lookupLabel('ranks', row.rank), sortable: true, width: '120px' },
    { name: 'Location', selector: row => lookupLabel('locations', row.location), sortable: true },
    { name: 'Shelf Loc', selector: row => `${lookupLabel('compactors', row.compactor)}/${lookupLabel('racks', row.rack)}/${lookupLabel('shelves', row.shelf)}`, width: '160px' },
    { name: 'RFID Tag', selector: row => row.rfid, sortable: true, minWidth: '220px' },
    { name: 'Status', selector: row => row.status, sortable: true, cell: row => <StatusBadge status={row.status} /> },
    { name: 'Created On', selector: row => row.createdOn, sortable: true },
    ...(userCanDelete ? [{
      name: 'File Delete',
      cell: row => (
        <button
          className="btn btn-sm btn-outline-danger"
          onClick={() => handleDelete(row)}
          title="Delete File"
        >
          <i className="bi bi-trash me-1"></i> Delete
        </button>
      ),
      ignoreRowClick: true,
      allowOverflow: true,
      button: true,
      width: '130px'
    }] : [])
  ];

  return (
    <>
      <Breadcrumb items={[
        { label: 'File Management', link: '#' },
        { label: 'View Files' }
      ]} />

      <div className="page-title-box mb-4">
        <h4><i className="bi bi-folder-fill me-2 text-primary"></i> File Registry & Tracking</h4>
        <p className="text-muted small mb-0">Search, edit, audit, and track active military service record files mapped to RFID tags.</p>
      </div>

      {scannedTagNotice && (
        <div className="alert alert-info py-2 px-3 small mb-3 d-flex align-items-center gap-2 border-0 border-start border-4 border-info">
          <i className="bi bi-broadcast fs-5 text-info"></i>
          <div>
            <strong>Desktop Reader Scanned:</strong> Tag ID <span className="badge bg-info text-dark font-monospace">{scannedTagNotice.replace('Desktop Reader Scanned Tag ID: ', '')}</span> filtered in RFID Tag ID box.
          </div>
        </div>
      )}
      {errorMsg && <p className="small mb-2 text-danger"><i className="bi bi-exclamation-circle-fill me-1"></i>{errorMsg}</p>}

      {/* Advanced Search Filters Card */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body p-4">
          <h6 className="fw-bold mb-3 text-uppercase" style={{ fontSize: '12px', letterSpacing: '0.5px' }}>
            <i className="bi bi-funnel me-2 text-primary"></i> Advanced Search Filters
          </h6>
          <div className="row g-3 align-items-end">
            <div className="col-md-2">
              <label className="form-label fw-bold small">Location</label>
                <SearchableSelect
                  value={filters.location || ''}
                  onChange={(value) => setFilters({ ...filters, location: value, compactor: '', rack: '', shelf: '' })}
                  options={lookups.locations.map((row) => ({
                    value: row.locationCode ?? row.LocationCode,
                    label: row.locationName ?? row.LocationName ?? row.locationCode ?? row.LocationCode
                  }))}
                  placeholder="Filter Location"
                  noResultsText="No location found"
                />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Rank</label>
                <SearchableSelect
                  value={filters.rank || ''}
                  onChange={(value) => setFilters({ ...filters, rank: value })}
                  options={lookups.ranks.map((row) => ({
                    value: row.rankName ?? row.RankName,
                    label: row.rankName ?? row.RankName
                  }))}
                  placeholder="Filter Rank"
                  noResultsText="No rank found"
                />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Status</label>
              <select className="form-select" onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                <option value="">All Status</option>
                <option>Active</option>
                <option>In Circulation</option>
                <option>Missing</option>
                <option>Mis-Located</option>
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">Army Number</label>
              <input type="text" className="form-control" placeholder="e.g. AR-10204" onChange={(e) => setFilters({ ...filters, armyNumber: e.target.value })} />
            </div>
            <div className="col-md-2">
              <label className="form-label fw-bold small">RFID Tag ID</label>
              <input type="text" className="form-control" placeholder="EPC tag ID..." value={filters.rfidTagId || ''} onChange={(e) => setFilters({ ...filters, rfidTagId: e.target.value })} />
            </div>
            <div className="col-md-2 d-flex gap-2">
              <button className="btn btn-primary w-100" title="Apply Filters" onClick={() => loadFiles(filters)}><i className="bi bi-search"></i></button>
              <button className="btn btn-outline-secondary w-100" title="Reset Filters" onClick={() => { setFilters({}); loadFiles({}); }}><i className="bi bi-arrow-counterclockwise"></i></button>
            </div>
          </div>
        </div>
      </div>

      <DataTable columns={columns} data={data} exportable={canExport('file-management.details-tracking')} searchable={true} />

      {/* Edit Modal */}
      {showEditModal && (
        <>
          <div className="modal-backdrop fade show" style={{ backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)' }}></div>
          <div className="modal fade show d-block" tabIndex="-1">
            <div className="modal-dialog modal-lg modal-dialog-centered">
              <div className="modal-content shadow border-0">
                <div className="modal-header py-3 px-4" style={{ borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
                  <h5 className="modal-title fw-bold text-primary" style={{ fontFamily: 'Rajdhani', fontSize: '22px' }}>
                    <i className="bi bi-pencil-square me-2"></i> EDIT FILE MASTER RECORD
                  </h5>
                  <button type="button" className="btn-close" onClick={() => setShowEditModal(false)}></button>
                </div>
                <div className="modal-body p-4 bg-light bg-opacity-50">
                  <div className="row g-3 mb-3">
                    <div className="col-md-4">
                      <label className="form-label fw-bold small">Army Number (Read Only)</label>
                      <input type="text" className="form-control bg-secondary-subtle opacity-75" value={selectedFile?.armyNumber || ''} readOnly />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-bold small">SR Name</label>
                      <input type="text" className="form-control" value={selectedFile?.srName || ''} onChange={(e) => setSelectedFile({ ...selectedFile, srName: e.target.value })} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-bold small">Rank</label>
                      <SearchableSelect
                        value={selectedFile?.rank || ''}
                        onChange={(value) => setSelectedFile({ ...selectedFile, rank: value })}
                        options={lookups.ranks.map((row) => ({
                          value: row.rankName ?? row.RankName,
                          label: row.rankName ?? row.RankName
                        }))}
                        placeholder="Search Rank"
                        noResultsText="No rank found"
                      />
                    </div>
                  </div>
                  <div className="row g-3 mb-3">
                    <div className="col-md-3">
                      <label className="form-label fw-bold small">Location</label>
                      <SearchableSelect
                        value={selectedFile?.location || ''}
                        onChange={(value) => setSelectedFile({ ...selectedFile, location: value, compactor: '', rack: '', shelf: '' })}
                        options={lookups.locations.map((row) => ({
                          value: row.locationCode ?? row.LocationCode,
                          label: row.locationName ?? row.LocationName ?? row.locationCode ?? row.LocationCode
                        }))}
                        placeholder="Search Location"
                        noResultsText="No location found"
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label fw-bold small">Compactor</label>
                      <SearchableSelect
                        value={selectedFile?.compactor || ''}
                        onChange={(value) => setSelectedFile({ ...selectedFile, compactor: value, rack: '', shelf: '' })}
                        options={getFilteredCompactors(selectedLocation).map((row) => ({
                          value: row.compactorCode ?? row.CompactorCode,
                          label: row.compactorName ?? row.CompactorName ?? row.compactorCode ?? row.CompactorCode
                        }))}
                        placeholder="Search Compactor"
                        noResultsText="No compactor found"
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label fw-bold small">Rack</label>
                      <SearchableSelect
                        value={selectedFile?.rack || ''}
                        onChange={(value) => setSelectedFile({ ...selectedFile, rack: value, shelf: '' })}
                        options={getFilteredRacks(selectedLocation, selectedCompactor).map((row) => ({
                          value: row.rackCode ?? row.RackCode,
                          label: row.rackName ?? row.RackName ?? row.rackCode ?? row.RackCode
                        }))}
                        placeholder="Search Rack"
                        noResultsText="No rack found"
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label fw-bold small">Shelf</label>
                      <SearchableSelect
                        value={selectedFile?.shelf || ''}
                        onChange={(value) => setSelectedFile({ ...selectedFile, shelf: value })}
                        options={getFilteredShelves(selectedLocation, selectedCompactor, selectedRack).map((row) => ({
                          value: row.shelfCode ?? row.ShelfCode,
                          label: row.shelfName ?? row.ShelfName ?? row.shelfCode ?? row.ShelfCode
                        }))}
                        placeholder="Search Shelf"
                        noResultsText="No shelf found"
                      />
                    </div>
                  </div>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label fw-bold small">RFID Tag ID</label>
                      <input type="text" className="form-control" value={selectedFile?.rfid || ''} onChange={(e) => setSelectedFile({ ...selectedFile, rfid: e.target.value })} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-bold small">Status</label>
                      <select className="form-select" value={selectedFile?.status || ''} onChange={(e) => setSelectedFile({ ...selectedFile, status: e.target.value })}>
                        <option>Active</option>
                        <option>In Circulation</option>
                        <option>Missing</option>
                        <option>Mis-Located</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div className="modal-footer border-top-0 py-3 px-4 d-flex justify-content-end gap-2">
                  <button type="button" className="btn btn-outline-secondary px-4" onClick={() => setShowEditModal(false)}>Cancel</button>
                  <button type="button" className="btn btn-primary px-4" onClick={async () => {
                    await api.files.update(selectedFile.id, {
                      srName: selectedFile.srName,
                      rankName: selectedFile.rank,
                      locationCode: selectedFile.location,
                      compactorCode: selectedFile.compactor,
                      rackCode: selectedFile.rack,
                      shelfCode: selectedFile.shelf,
                      rfidTagId: selectedFile.rfid,
                      status: selectedFile.status
                    });
                    await loadFiles();
                    setShowEditModal(false);
                  }}><i className="bi bi-save me-2"></i> Update File</button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Delete Modal */}
      {showDeleteModal && (
        <>
          <div className="modal-backdrop fade show" style={{ backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)' }}></div>
          <div className="modal fade show d-block" tabIndex="-1">
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content shadow border-0 border-top border-4 border-danger">
                <div className="modal-body text-center p-4">
                  <div className="rounded-circle bg-danger bg-opacity-10 text-danger d-inline-flex align-items-center justify-content-center mb-3" style={{ width: '64px', height: '64px' }}>
                    <i className="bi bi-exclamation-triangle-fill" style={{ fontSize: '2rem' }}></i>
                  </div>
                  <h4 className="fw-bold text-dark mb-2" style={{ fontFamily: 'Rajdhani' }}>DELETE FILE RECORD?</h4>
                  <p className="text-muted mb-4 small" style={{ fontSize: '13.5px' }}>
                    Are you sure you want to completely delete the file <strong>{selectedFile?.armyNumber}</strong> ({selectedFile?.srName}) from the FMS registry? This action cannot be undone.
                  </p>
                  <div className="d-flex justify-content-center gap-2">
                    <button type="button" className="btn btn-outline-secondary px-4" onClick={() => setShowDeleteModal(false)}>Cancel</button>
                    <button type="button" className="btn btn-danger px-4" onClick={async () => {
                      await api.files.remove(selectedFile.id);
                      await loadFiles();
                      setShowDeleteModal(false);
                    }}><i className="bi bi-trash me-2"></i> Yes, Delete</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
