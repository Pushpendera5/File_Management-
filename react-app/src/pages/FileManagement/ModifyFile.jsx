import React, { useEffect, useState, useCallback } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Breadcrumb from '../../components/Breadcrumb';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { buildApproverOptions } from '../../utils/approverUtils';
import { toLocalIsoDateTime } from '../../utils/dateTimeUtils';
import { useDesktopReader } from '../../hooks/useDesktopReader';
import { canEdit } from '../../utils/permissions';

export default function ModifyFile() {
  const userCanEdit = canEdit('file-management.modification');
  const [searchArmyNumber, setSearchArmyNumber] = useState('');
  const [fileLoaded, setFileLoaded] = useState(false);
  const { register, handleSubmit, control, watch, formState: { errors }, reset, setValue } = useForm();
  const [successMsg, setSuccessMsg] = useState('');
  const [selectedFileId, setSelectedFileId] = useState(null);
  const [selectedFileSnapshot, setSelectedFileSnapshot] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [tagIdValue, setTagIdValue] = useState('');
  const [scannedTagNotice, setScannedTagNotice] = useState('');
  const [isSubmittingApproval, setIsSubmittingApproval] = useState(false);
  const [lookups, setLookups] = useState({ ranks: [], locations: [], compactors: [], racks: [], shelves: [], users: [] });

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

  const adminOptions = React.useMemo(() => buildApproverOptions(lookups.users), [lookups.users]);

  useEffect(() => {
    Promise.allSettled([
      api.masters.ranks.list({ take: 2000 }),
      api.masters.locations.list({ take: 2000 }),
      api.masters.compactors.list({ take: 2000 }),
      api.masters.racks.list({ take: 2000 }),
      api.masters.shelves.list({ take: 2000 }),
      api.users.list({ take: 2000 })
    ]).then(([ranksRes, locationsRes, compactorsRes, racksRes, shelvesRes, usersRes]) => {
      setLookups({
        ranks: ranksRes.status === 'fulfilled' && Array.isArray(ranksRes.value) ? ranksRes.value : [],
        locations: locationsRes.status === 'fulfilled' && Array.isArray(locationsRes.value) ? locationsRes.value : [],
        compactors: compactorsRes.status === 'fulfilled' && Array.isArray(compactorsRes.value) ? compactorsRes.value : [],
        racks: racksRes.status === 'fulfilled' && Array.isArray(racksRes.value) ? racksRes.value : [],
        shelves: shelvesRes.status === 'fulfilled' && Array.isArray(shelvesRes.value) ? shelvesRes.value : [],
        users: usersRes.status === 'fulfilled' && Array.isArray(usersRes.value) ? usersRes.value : []
      });
    });
  }, []);

  const performSearch = async (searchTerm) => {
    try {
      setErrorMsg('');
      const queryVal = String(searchTerm || searchArmyNumber || '').trim();
      if (!queryVal) return;

      const rows = await api.files.list({ search: queryVal, take: 1 });
      const file = Array.isArray(rows) ? rows[0] : null;

      if (!file) {
        setErrorMsg(`File not found for term "${queryVal}".`);
        setFileLoaded(false);
        setSelectedFileId(null);
        reset();
        return;
      }

      setSelectedFileId(file.id ?? file.Id);
      setValue('armyNumber', file.armyNumber ?? file.ArmyNumber ?? '');
      setValue('srName', file.srName ?? file.SrName ?? '');
      setValue('rank', file.rankName ?? file.RankName ?? file.rank ?? '');
      setValue('location', file.locationCode ?? file.LocationCode ?? file.location ?? '');
      setValue('compactor', file.compactorCode ?? file.CompactorCode ?? file.compactor ?? '');
      setValue('rack', file.rackCode ?? file.RackCode ?? file.rack ?? '');
      setValue('shelf', file.shelfCode ?? file.ShelfCode ?? file.shelf ?? '');
      setTagIdValue(file.rfidTagId ?? file.RfidTagId ?? '');
      setValue('fileStatus', file.status ?? file.Status ?? 'Active');
      setValue('remarks', file.remarks ?? file.Remarks ?? '');
      setValue('approvedBy', '');
      setSelectedFileSnapshot({
        fileId: file.id ?? file.Id,
        fileNumber: file.fileNumber ?? file.FileNumber ?? file.armyNumber ?? file.ArmyNumber ?? '',
        armyNumber: file.armyNumber ?? file.ArmyNumber ?? '',
        SrName: file.srName ?? file.SrName ?? '',
        RankName: file.rankName ?? file.RankName ?? file.rank ?? '',
        LocationCode: file.locationCode ?? file.LocationCode ?? file.location ?? '',
        CompactorCode: file.compactorCode ?? file.CompactorCode ?? file.compactor ?? '',
        RackCode: file.rackCode ?? file.RackCode ?? file.rack ?? '',
        ShelfCode: file.shelfCode ?? file.ShelfCode ?? file.shelf ?? '',
        RfidTagId: file.rfidTagId ?? file.RfidTagId ?? '',
        EpcNumber: file.epcNumber ?? file.EpcNumber ?? '',
        Status: file.status ?? file.Status ?? 'Active',
        Remarks: file.remarks ?? file.Remarks ?? ''
      });
      setFileLoaded(true);
      setSuccessMsg('File data loaded for modification.');
      setTimeout(() => setSuccessMsg(''), 2500);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to load file data.');
    }
  };

  const handleSearch = () => performSearch(searchArmyNumber);

  const handleDesktopTagScan = useCallback((tagId) => {
    if (!tagId) return;
    setTagIdValue(tagId);
    setScannedTagNotice(`Desktop Reader Scanned Tag ID: ${tagId}`);
    setTimeout(() => setScannedTagNotice(''), 4500);
  }, []);

  useDesktopReader(handleDesktopTagScan);

  const lookupLabel = (group, value) => {
    const rows = lookups[group] || [];
    const normalized = String(value || '');
    if (!normalized) return '';

    switch (group) {
      case 'ranks':
        return (rows.find((row) => String(row.rankName ?? row.RankName) === normalized)?.rankName ?? rows.find((row) => String(row.RankName) === normalized)?.RankName) || normalized;
      case 'locations':
        return (rows.find((row) => String(row.locationCode ?? row.LocationCode) === normalized)?.locationName ?? rows.find((row) => String(row.LocationCode) === normalized)?.LocationName) || normalized;
      case 'compactors':
        return (rows.find((row) => String(row.compactorCode ?? row.CompactorCode) === normalized)?.compactorName ?? rows.find((row) => String(row.CompactorCode) === normalized)?.CompactorName) || normalized;
      case 'racks':
        return (rows.find((row) => String(row.rackCode ?? row.RackCode) === normalized)?.rackName ?? rows.find((row) => String(row.RackCode) === normalized)?.RackName) || normalized;
      case 'shelves':
        return (rows.find((row) => String(row.shelfCode ?? row.ShelfCode) === normalized)?.shelfName ?? rows.find((row) => String(row.ShelfCode) === normalized)?.ShelfName) || normalized;
      default:
        return normalized;
    }
  };

  const onSubmit = async (data) => {
    if (!selectedFileId || !selectedFileSnapshot) return;

    if (!data.approvedBy) {
      setErrorMsg('Please select an Admin/Super Admin approver for this modification.');
      return;
    }

    const updatePayload = {
      SrName: data.srName,
      RankName: data.rank,
      LocationCode: data.location,
      CompactorCode: data.compactor,
      RackCode: data.rack,
      ShelfCode: data.shelf,
      RfidTagId: String(tagIdValue || '').trim(),
      EpcNumber: String(tagIdValue || '').trim(),
      Status: data.fileStatus,
      Remarks: data.remarks
    };

    const oldValues = {
      SrName: selectedFileSnapshot.SrName,
      RankName: selectedFileSnapshot.RankName,
      LocationCode: selectedFileSnapshot.LocationCode,
      CompactorCode: selectedFileSnapshot.CompactorCode,
      RackCode: selectedFileSnapshot.RackCode,
      ShelfCode: selectedFileSnapshot.ShelfCode,
      RfidTagId: selectedFileSnapshot.RfidTagId,
      EpcNumber: selectedFileSnapshot.EpcNumber,
      Status: selectedFileSnapshot.Status,
      Remarks: selectedFileSnapshot.Remarks
    };

    const changedFields = Object.keys(updatePayload).filter((key) => String(updatePayload[key] ?? '').trim() !== String(oldValues[key] ?? '').trim());
    if (changedFields.length === 0) {
      setErrorMsg('No changes detected. Update at least one field before submitting for approval.');
      return;
    }

    try {
      setErrorMsg('');
      setIsSubmittingApproval(true);

      const targetTag = String(tagIdValue || '').trim();
      if (targetTag && targetTag !== String(selectedFileSnapshot.RfidTagId || '').trim()) {
        const matchingFiles = await api.files.list({ rfidTagId: targetTag, take: 5 });
        const duplicate = Array.isArray(matchingFiles)
          ? matchingFiles.find((f) => String(f.id ?? f.Id) !== String(selectedFileId) && String(f.armyNumber ?? f.ArmyNumber) !== String(selectedFileSnapshot.armyNumber))
          : null;
        if (duplicate) {
          const dupArmy = duplicate.armyNumber ?? duplicate.ArmyNumber ?? duplicate.fileNumber ?? duplicate.FileNumber ?? 'another file';
          setErrorMsg(`Cannot submit: RFID Tag ID '${targetTag}' is already assigned to File (${dupArmy}). Please use a unique RFID tag.`);
          setIsSubmittingApproval(false);
          return;
        }

        try {
          const pendingList = await api.approvalRequests.list({ take: 2000 });
          if (Array.isArray(pendingList)) {
            const pendingDuplicate = pendingList.find((r) => {
              const status = String(r.status ?? r.Status ?? '').toLowerCase();
              if (status !== 'pending') return false;

              const reqType = String(r.requestType ?? r.RequestType ?? '').toLowerCase();
              if (reqType !== 'modification') return false;

              const reqArmy = String(r.armyNumber ?? r.ArmyNumber ?? r.fileNumber ?? r.FileNumber ?? '').trim().toLowerCase();
              const curArmy = String(selectedFileSnapshot.armyNumber || selectedFileSnapshot.fileNumber || '').trim().toLowerCase();
              if (reqArmy && curArmy && reqArmy === curArmy) return false;

              let payload = null;
              try {
                const rawJson = r.payloadJson ?? r.PayloadJson;
                payload = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
              } catch (_) {}

              if (!payload) return false;
              const updateData = payload.updatePayload || payload.UpdatePayload || payload.newValues || payload.NewValues;
              if (!updateData) return false;

              const pendingTag = String(updateData.rfidTagId || updateData.RfidTagId || updateData.epcNumber || updateData.EpcNumber || '').trim();
              return pendingTag.toLowerCase() === targetTag.toLowerCase();
            });

            if (pendingDuplicate) {
              const dupArmy = pendingDuplicate.armyNumber ?? pendingDuplicate.ArmyNumber ?? pendingDuplicate.fileNumber ?? pendingDuplicate.FileNumber ?? 'another file';
              setErrorMsg(`Cannot submit: RFID Tag ID '${targetTag}' is already queued in a pending approval request for File (${dupArmy}). Please use a unique RFID tag.`);
              setIsSubmittingApproval(false);
              return;
            }
          }
        } catch (checkErr) {
          console.warn('Unable to pre-check pending approvals on client side:', checkErr);
        }
      }

      const currentUser = JSON.parse(localStorage.getItem('ftims_user') || '{}');
      const requester = currentUser.username ?? currentUser.Username ?? currentUser.armyNumber ?? currentUser.ArmyNumber ?? 'Unknown';

      await api.approvalRequests.create({
        RequestType: 'Modification',
        FileNumber: selectedFileSnapshot.fileNumber || selectedFileSnapshot.armyNumber,
        ArmyNumber: selectedFileSnapshot.armyNumber,
        RequestedBy: requester,
        TargetAdmin: data.approvedBy,
        Status: 'Pending',
        PayloadJson: JSON.stringify({
          fileId: selectedFileId,
          fileNumber: selectedFileSnapshot.fileNumber || selectedFileSnapshot.armyNumber,
          armyNumber: selectedFileSnapshot.armyNumber,
          srName: updatePayload.SrName,
          fromLocation: lookupLabel('locations', oldValues.LocationCode) || '-',
          toLocation: lookupLabel('locations', updatePayload.LocationCode) || '-',
          remarks: data.remarks,
          requestedBy: requester,
          oldValues,
          newValues: updatePayload,
          changedFields,
          updatePayload
        }),
        RequestDate: toLocalIsoDateTime()
      });

      setSuccessMsg('Modification request submitted for approval. Changes will apply only after approval.');
      setTimeout(() => setSuccessMsg(''), 3000);
      setFileLoaded(false);
      setSelectedFileId(null);
      setSelectedFileSnapshot(null);
      setTagIdValue('');
      reset();
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to submit modification request.');
    } finally {
      setIsSubmittingApproval(false);
    }
  };

  return (
    <>
      <Breadcrumb items={[
        { label: 'File Management', link: '#' },
        { label: 'Modify File' }
      ]} />

      <div className="page-title-box">
        <h4><i className="bi bi-pencil-square me-2"></i> Modify Registered File</h4>
      </div>

      {scannedTagNotice && (
        <div className="alert alert-info py-2 px-3 small mb-3 d-flex align-items-center gap-2 border-0 border-start border-4 border-info">
          <i className="bi bi-broadcast fs-5 text-info"></i>
          <div>
            <strong>Desktop Reader Scanned:</strong> Tag ID <span className="badge bg-info text-dark font-monospace">{scannedTagNotice.replace('Desktop Reader Scanned Tag ID: ', '')}</span> loaded into Tag ID field.
          </div>
        </div>
      )}
      {successMsg && (
        <div className="alert alert-success alert-dismissible fade show rounded-0 border-0 border-start border-4 border-success">
          <i className="bi bi-check-circle-fill me-2"></i> {successMsg}
          <button type="button" className="btn-close" onClick={() => setSuccessMsg('')}></button>
        </div>
      )}

      {errorMsg && (
        <div className="alert alert-danger rounded-0 border-0 border-start border-4 border-danger">
          <i className="bi bi-exclamation-circle-fill me-2"></i> {errorMsg}
        </div>
      )}

      {/* Search Bar */}
      <div className="card rounded-0 shadow-sm border-0 mb-4">
        <div className="card-header bg-white fw-bold py-3">
          <i className="bi bi-search me-2"></i> Search File to Modify
        </div>
        <div className="card-body bg-light">
          <div className="row">
            <div className="col-md-4">
              <label className="form-label fw-bold">Army Number</label>
              <div className="input-group">
                <input 
                  type="text" 
                  className="form-control rounded-0" 
                  placeholder="Enter File Army No. (e.g. FAR-1234)" 
                  value={searchArmyNumber}
                  onChange={(e) => setSearchArmyNumber(e.target.value)}
                />
                <button className="btn btn-primary rounded-0" onClick={handleSearch}>
                  <i className="bi bi-search"></i> Search
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modification Form */}
      {fileLoaded && (
        <div className="card rounded-0 shadow-sm border-0">
          <div className="card-header bg-white fw-bold py-3 text-warning">
            <i className="bi bi-pencil-square me-2"></i> Edit File Details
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
                    {...register("armyNumber", { required: "Army Number is required" })}
                    readOnly
                  />
                  <small className="text-muted">Army Number cannot be modified.</small>
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-bold">SR Name <span className="text-danger">*</span></label>
                  <input 
                    type="text" 
                    className={`form-control rounded-0 ${errors.srName ? 'is-invalid' : ''}`}
                    {...register("srName", { required: "SR Name is required" })}
                  />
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
                  <label className="form-label fw-bold">Compactor Number</label>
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
                  <label className="form-label fw-bold">Rack Number</label>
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
                  <label className="form-label fw-bold">Shelf Number</label>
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
                RFID Tag Mapping
              </h6>

              <div className="row mb-3">
                <div className="col-md-12">
                  <label className="form-label fw-bold">Tag ID</label>
                  <input
                    type="text"
                    id="tagId"
                    name="tagId"
                    className="form-control rounded-0 font-monospace"
                    placeholder="Enter RFID Tag ID"
                    value={tagIdValue}
                    onChange={(e) => setTagIdValue(e.target.value)}
                  />
                  <small className="text-muted">Tag updates are also approval-controlled and will apply after approval.</small>
                </div>
              </div>

              <div className="row mb-3 mt-4">
                <div className="col-md-4">
                  <label className="form-label fw-bold">File Status <span className="text-danger">*</span></label>
                  <select 
                    className={`form-select rounded-0 ${errors.fileStatus ? 'is-invalid' : ''}`}
                    {...register("fileStatus", { required: "Status is required" })}
                  >
                    <option value="Active">Active</option>
                    <option value="In Circulation">In Circulation</option>
                    <option value="Missing">Missing</option>
                    <option value="Destroyed">Destroyed</option>
                  </select>
                </div>
                <div className="col-md-8">
                  <label className="form-label fw-bold">Remarks</label>
                  <textarea className="form-control rounded-0" rows="1" {...register("remarks")}></textarea>
                </div>
              </div>

              <div className="row mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-bold">Approved By (Admin/Super Admin) <span className="text-danger">*</span></label>
                  <Controller
                    name="approvedBy"
                    control={control}
                    rules={{ required: 'Approver is required' }}
                    render={({ field }) => (
                      <SearchableSelect
                        value={field.value || ''}
                        onChange={field.onChange}
                        options={adminOptions}
                        placeholder="Select Approver"
                        noResultsText="No admin/super admin found"
                      />
                    )}
                  />
                  {errors.approvedBy && <div className="text-danger small mt-1">{errors.approvedBy.message}</div>}
                </div>
              </div>

              <hr />

              <div className="d-flex gap-2">
                <button type="submit" className="btn btn-warning rounded-0 px-4 fw-bold" disabled={isSubmittingApproval || !userCanEdit}>
                  <i className="bi bi-send-check me-2"></i>{isSubmittingApproval ? 'Submitting...' : 'Submit for Approval'}
                </button>
                <button type="button" className="btn btn-outline-secondary rounded-0 px-4" onClick={() => setFileLoaded(false)}><i className="bi bi-x-circle me-2"></i> Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
