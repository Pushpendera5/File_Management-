import React, { useEffect, useState, useCallback } from 'react';
import { Controller, useForm } from 'react-hook-form';
import * as XLSX from 'xlsx';
import Breadcrumb from '../../components/Breadcrumb';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { formatDateTime, toLocalIsoDateTime } from '../../utils/dateTimeUtils';
import { useDesktopReader } from '../../hooks/useDesktopReader';
import { canCreate } from '../../utils/permissions';

export default function AddFile() {
  const userCanCreate = canCreate('file-management.registration');
  const { register, handleSubmit, control, watch, setValue, formState: { errors }, reset } = useForm();
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isBulkUploading, setIsBulkUploading] = useState(false);
  const [isManualRfidEntry, setIsManualRfidEntry] = useState(false);
  const [scannedTagNotice, setScannedTagNotice] = useState('');
  const [lookups, setLookups] = useState({ ranks: [], locations: [], compactors: [], racks: [], shelves: [] });

  const handleDesktopTagScan = useCallback((tagId) => {
    if (!tagId) return;
    setIsManualRfidEntry(true);
    setValue('rfidTagId', tagId);
    setScannedTagNotice(`Desktop Reader Scanned: ${tagId}`);
    setTimeout(() => setScannedTagNotice(''), 4000);
  }, [setValue]);

  useDesktopReader(handleDesktopTagScan);

  const selectedLocation = watch('location') || '';
  const selectedCompactor = watch('compactor') || '';
  const selectedRack = watch('rack') || '';

  const filteredCompactors = lookups.compactors.filter((row) => {
    if (!selectedLocation) return true;
    return String(row.locationCode ?? row.LocationCode ?? '') === String(selectedLocation);
  });

  const filteredRacks = lookups.racks.filter((row) => {
    const matchesLocation = !selectedLocation || String(row.locationCode ?? row.LocationCode ?? '') === String(selectedLocation);
    const matchesCompactor = !selectedCompactor || String(row.compactorCode ?? row.CompactorCode ?? '') === String(selectedCompactor);
    return matchesLocation && matchesCompactor;
  });

  const getShelfCompactorCode = (shelfRow) => {
    const direct = shelfRow.compactorCode ?? shelfRow.CompactorCode;
    if (direct) return String(direct);
    const rackCode = String(shelfRow.rackCode ?? shelfRow.RackCode ?? '');
    const rack = lookups.racks.find((r) => String(r.rackCode ?? r.RackCode ?? '') === rackCode);
    return String(rack?.compactorCode ?? rack?.CompactorCode ?? '');
  };

  const filteredShelves = lookups.shelves.filter((row) => {
    const matchesLocation = !selectedLocation || String(row.locationCode ?? row.LocationCode ?? '') === String(selectedLocation);
    const matchesCompactor = !selectedCompactor || getShelfCompactorCode(row) === String(selectedCompactor);
    const matchesRack = !selectedRack || String(row.rackCode ?? row.RackCode ?? '') === String(selectedRack);
    return matchesLocation && matchesCompactor && matchesRack;
  });

  useEffect(() => {
    Promise.allSettled([
      api.masters.ranks.list({ take: 2000 }),
      api.masters.locations.list({ take: 2000 }),
      api.masters.compactors.list({ take: 2000 }),
      api.masters.racks.list({ take: 2000 }),
      api.masters.shelves.list({ take: 2000 })
    ]).then(([ranksRes, locationsRes, compactorsRes, racksRes, shelvesRes]) => {
      setLookups({
        ranks: ranksRes.status === 'fulfilled' && Array.isArray(ranksRes.value) ? ranksRes.value : [],
        locations: locationsRes.status === 'fulfilled' && Array.isArray(locationsRes.value) ? locationsRes.value : [],
        compactors: compactorsRes.status === 'fulfilled' && Array.isArray(compactorsRes.value) ? compactorsRes.value : [],
        racks: racksRes.status === 'fulfilled' && Array.isArray(racksRes.value) ? racksRes.value : [],
        shelves: shelvesRes.status === 'fulfilled' && Array.isArray(shelvesRes.value) ? shelvesRes.value : []
      });
    });
  }, []);

  const onSubmit = async (data) => {
    try {
      setErrorMsg('');
      const cleanedRfidTagId = String(data.rfidTagId || '').trim();
      const payload = {
        armyNumber: data.armyNumber,
        srName: data.srName,
        rankName: data.rank,
        locationCode: data.location,
        compactorCode: data.compactor,
        rackCode: data.rack,
        shelfCode: data.shelf,
        status: data.fileStatus,
        remarks: data.remarks,
        createdOn: toLocalIsoDateTime()
      };

      if (cleanedRfidTagId) {
        payload.rfidTagId = cleanedRfidTagId;
        payload.epcNumber = cleanedRfidTagId;
      }

      await api.files.create(payload);
      setSuccessMsg('File Added Successfully');
      reset();
      setIsManualRfidEntry(false);
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'File save failed. Please check backend/database.');
    }
  };

  const normalizeHeader = (text) => String(text || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();

  const resolveLocationCode = (rawValue) => {
    const val = String(rawValue || '').trim();
    if (!val) return '';

    const byCode = lookups.locations.find((row) => String(row.locationCode ?? row.LocationCode ?? '').trim().toLowerCase() === val.toLowerCase());
    if (byCode) return String(byCode.locationCode ?? byCode.LocationCode ?? '');

    const byName = lookups.locations.find((row) => String(row.locationName ?? row.LocationName ?? '').trim().toLowerCase() === val.toLowerCase());
    if (byName) return String(byName.locationCode ?? byName.LocationCode ?? '');

    return val;
  };

  const resolveCompactorCode = (rawValue) => {
    const val = String(rawValue || '').trim();
    if (!val) return '';

    const byCode = lookups.compactors.find((row) => String(row.compactorCode ?? row.CompactorCode ?? '').trim().toLowerCase() === val.toLowerCase());
    if (byCode) return String(byCode.compactorCode ?? byCode.CompactorCode ?? '');

    const byName = lookups.compactors.find((row) => String(row.compactorName ?? row.CompactorName ?? '').trim().toLowerCase() === val.toLowerCase());
    if (byName) return String(byName.compactorCode ?? byName.CompactorCode ?? '');

    return val;
  };

  const resolveRackCode = (rawValue) => {
    const val = String(rawValue || '').trim();
    if (!val) return '';

    const byCode = lookups.racks.find((row) => String(row.rackCode ?? row.RackCode ?? '').trim().toLowerCase() === val.toLowerCase());
    if (byCode) return String(byCode.rackCode ?? byCode.RackCode ?? '');

    const byName = lookups.racks.find((row) => String(row.rackName ?? row.RackName ?? '').trim().toLowerCase() === val.toLowerCase());
    if (byName) return String(byName.rackCode ?? byName.RackCode ?? '');

    return val;
  };

  const resolveShelfCode = (rawValue) => {
    const val = String(rawValue || '').trim();
    if (!val) return '';

    const byCode = lookups.shelves.find((row) => String(row.shelfCode ?? row.ShelfCode ?? '').trim().toLowerCase() === val.toLowerCase());
    if (byCode) return String(byCode.shelfCode ?? byCode.ShelfCode ?? '');

    const byName = lookups.shelves.find((row) => String(row.shelfName ?? row.ShelfName ?? '').trim().toLowerCase() === val.toLowerCase());
    if (byName) return String(byName.shelfCode ?? byName.ShelfCode ?? '');

    return val;
  };

  const resolveRankName = (rawValue) => {
    const val = String(rawValue || '').trim();
    if (!val) return '';

    const byName = lookups.ranks.find((row) => String(row.rankName ?? row.RankName ?? '').trim().toLowerCase() === val.toLowerCase());
    if (byName) return String(byName.rankName ?? byName.RankName ?? '');

    const byCode = lookups.ranks.find((row) => String(row.rankCode ?? row.RankCode ?? '').trim().toLowerCase() === val.toLowerCase());
    if (byCode) return String(byCode.rankName ?? byCode.RankName ?? val);

    return val;
  };

  const extractValue = (row, ...aliases) => {
    for (const alias of aliases) {
      const match = Object.keys(row).find((key) => normalizeHeader(key) === normalizeHeader(alias));
      if (match) return row[match];
    }
    return '';
  };

  const handleBulkUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSuccessMsg('');
    setErrorMsg('');
    setIsBulkUploading(true);

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) throw new Error('Excel sheet not found.');

      const sheet = workbook.Sheets[firstSheetName];
      const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
      if (!rows.length) throw new Error('Excel file is empty.');

      const failures = [];
      let successCount = 0;

      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i];
        const armyNumber = String(extractValue(row, 'ArmyNumber', 'FileArmyNumber', 'File Army Number')).trim();
        const srName = String(extractValue(row, 'SrName', 'SRName', 'SR Name')).trim();
        const tagRaw = extractValue(row, 'TagId', 'RFIDTagId', 'RfidTagId', 'RFID Tag ID', 'Tag ID');
        const rankRaw = extractValue(row, 'RankName', 'Rank', 'Rank Code', 'RankCode');
        const locationRaw = extractValue(row, 'LocationCode', 'Location', 'Location Name', 'LocationName');
        const compactorRaw = extractValue(row, 'CompactorCode', 'Compactor', 'Compactor Name', 'CompactorName');
        const rackRaw = extractValue(row, 'RackCode', 'Rack', 'Rack Name', 'RackName');
        const shelfRaw = extractValue(row, 'ShelfCode', 'Shelf', 'Shelf Name', 'ShelfName');
        const statusRaw = extractValue(row, 'FileStatus', 'Status');
        const remarksRaw = extractValue(row, 'Remarks');

        if (!armyNumber || !srName) {
          failures.push(`Row ${i + 2}: ArmyNumber and SrName are required.`);
          continue;
        }

        const tagId = String(tagRaw || '').trim();
        const payload = {
          armyNumber,
          srName,
          rfidTagId: tagId,
          epcNumber: tagId,
          rankName: resolveRankName(rankRaw),
          locationCode: resolveLocationCode(locationRaw),
          compactorCode: resolveCompactorCode(compactorRaw),
          rackCode: resolveRackCode(rackRaw),
          shelfCode: resolveShelfCode(shelfRaw),
          status: String(statusRaw || 'Active').trim() || 'Active',
          remarks: String(remarksRaw || '').trim(),
          createdOn: toLocalIsoDateTime()
        };

        try {
          // Sequential inserts avoid API overload and preserve row-level error context.
          // eslint-disable-next-line no-await-in-loop
          await api.files.create(payload);
          successCount += 1;
        } catch (err) {
          failures.push(`Row ${i + 2}: ${err?.response?.data?.message || 'Insert failed.'}`);
        }
      }

      if (successCount > 0) {
        setSuccessMsg(`Bulk import complete. ${successCount} records inserted.`);
      }
      if (failures.length > 0) {
        setErrorMsg(`${failures.length} rows failed during bulk import.`);
      }
    } catch (error) {
      setErrorMsg(error?.message || 'Bulk import failed. Please use valid Excel file.');
    } finally {
      setIsBulkUploading(false);
      event.target.value = '';
    }
  };

  const downloadSampleTemplate = () => {
    const sampleRows = [
      {
        ArmyNumber: 'AR-10203',
        SrName: 'Service Record A',
        TagId: 'E20034120123456789012345',
        RankName: 'Captain',
        LocationCode: 'LOC-1',
        CompactorCode: 'COMP-1',
        RackCode: 'RACK-1',
        ShelfCode: 'SHELF-1',
        FileStatus: 'Active',
        Remarks: 'Sample import row'
      }
    ];

    const ws = XLSX.utils.json_to_sheet(sampleRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Files');
    XLSX.writeFile(wb, 'File_Bulk_Import_Sample.xlsx');
  };

  return (
    <>
      <Breadcrumb items={[
        { label: 'File Management', link: '#' },
        { label: 'Add File' }
      ]} />

      <div className="page-title-box">
        <h4><i className="bi bi-file-earmark-plus me-2"></i> Add New File</h4>
      </div>

      {scannedTagNotice && (
        <div className="alert alert-info py-2 px-3 small mb-2 d-flex align-items-center gap-2 border-0 border-start border-4 border-info">
          <i className="bi bi-broadcast fs-5 text-info"></i>
          <div>
            <strong>Desktop Reader Scanned:</strong> Tag ID <span className="badge bg-info text-dark font-monospace">{scannedTagNotice.replace('Desktop Reader Scanned: ', '')}</span> has been auto-filled into the RFID Tag ID box.
          </div>
        </div>
      )}
      {successMsg && <p className="small mb-2 text-success"><i className="bi bi-check-circle-fill me-1"></i>{successMsg}</p>}
      {errorMsg && <p className="small mb-2 text-danger"><i className="bi bi-exclamation-circle-fill me-1"></i>{errorMsg}</p>}

      <div className="card rounded-0 shadow-sm border-0">
        <div className="card-header bg-white fw-bold py-3 d-flex justify-content-between align-items-center">
          <span><i className="bi bi-pencil-square me-2"></i> File Registration Form</span>
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-sm btn-outline-primary rounded-0" onClick={downloadSampleTemplate}>
              <i className="bi bi-download me-1"></i> Sample
            </button>
            <input
              id="bulkImportInput"
              type="file"
              className="d-none"
              accept=".xlsx,.xls,.csv"
              onChange={handleBulkUpload}
              disabled={isBulkUploading}
            />
            <label htmlFor="bulkImportInput" className={`btn btn-sm btn-primary rounded-0 mb-0 ${isBulkUploading ? 'disabled' : ''}`}>
              <i className={`bi ${isBulkUploading ? 'bi-arrow-repeat' : 'bi-upload'} me-1`}></i>
              {isBulkUploading ? 'Uploading' : 'Import Excel'}
            </label>
          </div>
        </div>
        <div className="card-body p-4 bg-light">
          <form onSubmit={handleSubmit(onSubmit)}>
        
            <h6 className="text-primary fw-bold text-uppercase mb-3" style={{ fontSize: '12px', borderBottom: '1px solid #ccc', paddingBottom: '5px' }}>
              Basic Information
            </h6>
        
            <div className="row mb-3">
              <div className="col-md-4">
                <label className="form-label fw-bold">Army Number <span className="text-danger">*</span></label>
                <input 
                  type="text" 
                  className={`form-control rounded-0 ${errors.armyNumber ? 'is-invalid' : ''}`}
                  placeholder="e.g. AR-10203"
                  {...register("armyNumber", { required: "Army Number is required" })}
                />
                {errors.armyNumber && <div className="invalid-feedback">{errors.armyNumber.message}</div>}
              </div>
              <div className="col-md-4">
                <label className="form-label fw-bold">SR Name <span className="text-danger">*</span></label>
                <input 
                  type="text" 
                  className={`form-control rounded-0 ${errors.srName ? 'is-invalid' : ''}`}
                  placeholder="Service Record Name"
                  {...register("srName", { required: "SR Name is required" })}
                />
                {errors.srName && <div className="invalid-feedback">{errors.srName.message}</div>}
              </div>
              <div className="col-md-4">
                <label className="form-label fw-bold">Rank <span className="text-danger">*</span></label>
                <Controller
                  name="rank"
                  control={control}
                  rules={{ required: 'Rank is required' }}
                  render={({ field }) => (
                    <SearchableSelect
                      value={field.value || ''}
                      onChange={field.onChange}
                      options={lookups.ranks.map((row) => ({
                        value: row.rankName ?? row.RankName,
                        label: row.rankName ?? row.RankName
                      }))}
                      placeholder="Search Rank"
                      noResultsText="No rank found"
                    />
                  )}
                />
                {errors.rank && <div className="text-danger small mt-1">{errors.rank.message}</div>}
              </div>
            </div>
            
            <h6 className="text-primary fw-bold text-uppercase mt-4 mb-3" style={{ fontSize: '12px', borderBottom: '1px solid #ccc', paddingBottom: '5px' }}>
              Storage Location
            </h6>
            
            <div className="row mb-3">
              <div className="col-md-3">
                <label className="form-label fw-bold">Location <span className="text-danger">*</span></label>
                <Controller
                  name="location"
                  control={control}
                  rules={{ required: 'Location is required' }}
                  render={({ field }) => (
                    <SearchableSelect
                      value={field.value || ''}
                      onChange={(value) => {
                        field.onChange(value);
                        setValue('compactor', '');
                        setValue('rack', '');
                        setValue('shelf', '');
                      }}
                      options={lookups.locations.map((row) => ({
                        value: row.locationCode ?? row.LocationCode,
                        label: row.locationName ?? row.LocationName ?? row.locationCode ?? row.LocationCode
                      }))}
                      placeholder="Search Location"
                      noResultsText="No location found"
                    />
                  )}
                />
                {errors.location && <div className="text-danger small mt-1">{errors.location.message}</div>}
              </div>
              <div className="col-md-3">
                <label className="form-label fw-bold">Compactor</label>
                <Controller
                  name="compactor"
                  control={control}
                  render={({ field }) => (
                    <SearchableSelect
                      value={field.value || ''}
                      onChange={(value) => {
                        field.onChange(value);
                        setValue('rack', '');
                        setValue('shelf', '');
                      }}
                      options={filteredCompactors.map((row) => ({
                        value: row.compactorCode ?? row.CompactorCode,
                        label: row.compactorName ?? row.CompactorName ?? row.compactorCode ?? row.CompactorCode
                      }))}
                      placeholder="Search Compactor"
                      noResultsText="No compactor found"
                    />
                  )}
                />
              </div>
              <div className="col-md-3">
                <label className="form-label fw-bold">Rack</label>
                <Controller
                  name="rack"
                  control={control}
                  render={({ field }) => (
                    <SearchableSelect
                      value={field.value || ''}
                      onChange={(value) => {
                        field.onChange(value);
                        setValue('shelf', '');
                      }}
                      options={filteredRacks.map((row) => ({
                        value: row.rackCode ?? row.RackCode,
                        label: row.rackName ?? row.RackName ?? row.rackCode ?? row.RackCode
                      }))}
                      placeholder="Search Rack"
                      noResultsText="No rack found"
                    />
                  )}
                />
              </div>
              <div className="col-md-3">
                <label className="form-label fw-bold">Shelf</label>
                <Controller
                  name="shelf"
                  control={control}
                  render={({ field }) => (
                    <SearchableSelect
                      value={field.value || ''}
                      onChange={field.onChange}
                      options={filteredShelves.map((row) => ({
                        value: row.shelfCode ?? row.ShelfCode,
                        label: row.shelfName ?? row.ShelfName ?? row.shelfCode ?? row.ShelfCode
                      }))}
                      placeholder="Search Shelf"
                      noResultsText="No shelf found"
                    />
                  )}
                />
              </div>
            </div>
            
            <h6 className="text-primary fw-bold text-uppercase mt-4 mb-3" style={{ fontSize: '12px', borderBottom: '1px solid #ccc', paddingBottom: '5px' }}>
              System Mapping & Audit
            </h6>
            
            <div className="row mb-3">
              <div className="col-md-4">
                <label className="form-label fw-bold">RFID Tag ID</label>
                <div className="input-group">
                  <span className="input-group-text bg-white rounded-0"><i className="bi bi-broadcast"></i></span>
                  {isManualRfidEntry ? (
                    <input
                      type="text"
                      className="form-control rounded-0"
                      placeholder="Enter RFID Tag ID manually"
                      {...register('rfidTagId')}
                    />
                  ) : (
                    <input type="text" className="form-control rounded-0 bg-light" value="" readOnly disabled />
                  )}
                </div>
                <div className="form-check form-switch mt-2">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="manualRfidEntry"
                    checked={isManualRfidEntry}
                    onChange={(event) => {
                      const enabled = event.target.checked;
                      setIsManualRfidEntry(enabled);
                      if (!enabled) {
                        setValue('rfidTagId', '');
                      }
                    }}
                  />
                  <label className="form-check-label small" htmlFor="manualRfidEntry">
                    Enter RFID Tag ID manually
                  </label>
                </div>
              </div>
              <div className="col-md-4">
                <label className="form-label fw-bold">File Status <span className="text-danger">*</span></label>
                <select 
                  className={`form-select rounded-0 ${errors.fileStatus ? 'is-invalid' : ''}`}
                  {...register("fileStatus", { required: "Status is required" })}
                  defaultValue="Active"
                >
                  <option value="Active">Active</option>
                  <option value="In Circulation">In Circulation</option>
                  <option value="Missing">Missing</option>
                  <option value="Destroyed">Destroyed</option>
                </select>
                {errors.fileStatus && <div className="invalid-feedback">{errors.fileStatus.message}</div>}
              </div>
              <div className="col-md-4">
                <label className="form-label fw-bold">Created By / On (Audit)</label>
                <input type="text" className="form-control rounded-0 bg-light" value={`Admin Officer | ${formatDateTime(new Date())}`} readOnly disabled />
              </div>
            </div>
            
            <div className="mb-4">
              <label className="form-label fw-bold">Remarks</label>
              <textarea className="form-control rounded-0" rows="3" placeholder="Enter any additional remarks..." {...register("remarks")}></textarea>
            </div>
            
            <hr />
            
            <div className="d-flex gap-2">
              <button type="submit" className="btn btn-primary rounded-0 px-4" disabled={!userCanCreate}><i className="bi bi-save me-2"></i> Save File</button>
              <button
                type="button"
                className="btn btn-outline-secondary rounded-0 px-4"
                onClick={() => {
                  reset();
                  setIsManualRfidEntry(false);
                }}
              >
                <i className="bi bi-arrow-counterclockwise me-2"></i> Reset
              </button>
              <button type="button" className="btn btn-outline-danger rounded-0 px-4 ms-auto"><i className="bi bi-x-circle me-2"></i> Cancel / Back</button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
