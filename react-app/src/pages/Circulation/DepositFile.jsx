import React, { useEffect, useMemo, useState, useCallback } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { toLocalDateInputValue } from '../../utils/dateTimeUtils';
import { useDesktopReader } from '../../hooks/useDesktopReader';
import { canReceive, canCreate } from '../../utils/permissions';

const splitTokens = (value) =>
  String(value || '')
    .split(/[\s,\n\r;]+/)
    .map((item) => item.trim())
    .filter(Boolean);

const splitTagTokens = (value) =>
  String(value || '')
    .split(/[\n\r,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);

const normalizeTag = (value) => String(value || '').toLowerCase().replace(/\s+/g, ' ').trim();
const compactTag = (value) => normalizeTag(value).replace(/\s+/g, '');

const normalizeFile = (row) => ({
  id: row.id ?? row.Id,
  fileNumber: row.fileNumber ?? row.FileNumber,
  armyNumber: row.armyNumber ?? row.ArmyNumber,
  srName: row.srName ?? row.SrName,
  rank: row.rankName ?? row.RankName ?? row.rank ?? row.Rank,
  location: row.locationCode ?? row.LocationCode,
  compactor: row.compactorCode ?? row.CompactorCode,
  rack: row.rackCode ?? row.RackCode,
  shelf: row.shelfCode ?? row.ShelfCode,
  rfid: row.rfidTagId ?? row.RfidTagId,
  epc: row.epcNumber ?? row.EpcNumber,
  status: row.status ?? row.Status
});

export default function DepositFile() {
  const userCanDeposit = canReceive('circulation.deposit-file') || canCreate('circulation.deposit-file');

  const [selectedFiles, setSelectedFiles] = useState([]);
  const [users, setUsers] = useState([]);
  const [locations, setLocations] = useState([]);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isDepositing, setIsDepositing] = useState(false);
  const [searchParams, setSearchParams] = useState({ armyNo: '', tagId: '' });

  const handleDesktopTagScan = useCallback((scannedTagId) => {
    if (!scannedTagId) return;
    setSearchParams((prev) => ({ ...prev, tagId: scannedTagId }));
  }, []);

  useDesktopReader(handleDesktopTagScan);
  const [depositDetails, setDepositDetails] = useState({
    personArmyNumber: '',
    personName: '',
    rank: '',
    department: '',
    contactNumber: '',
    requiredLocation: '',
    remarks: '',
    receiverUsername: '',
    receiverPassword: ''
  });

  const canDeposit = selectedFiles.length > 0 && depositDetails.personArmyNumber && depositDetails.receiverUsername && depositDetails.receiverPassword;

  const employeeOptions = useMemo(() =>
    users
      .map((user) => {
        const army = String(user.armyNumber ?? user.ArmyNumber ?? '').trim();
        const name = String(user.employeeName ?? user.EmployeeName ?? user.name ?? user.Name ?? '').trim();
        if (!army || !name) return null;
        return { value: army, label: `${name} (${army})` };
      })
      .filter(Boolean),
    [users]
  );

  const locationOptions = useMemo(() =>
    locations
      .map((row) => {
        const code = String(row.locationCode ?? row.LocationCode ?? '').trim();
        const name = String(row.locationName ?? row.LocationName ?? '').trim();
        if (!code) return null;
        return { value: code, label: name ? `${name} (${code})` : code };
      })
      .filter(Boolean),
    [locations]
  );

  // Resolve location code → name
  const getLocationName = (code) => {
    if (!code) return '-';
    const found = locations.find(
      (r) => String(r.locationCode ?? r.LocationCode ?? '').trim().toLowerCase() === String(code).trim().toLowerCase()
    );
    const name = found ? String(found.locationName ?? found.LocationName ?? '').trim() : '';
    return name || code;
  };

  useEffect(() => {
    const loadLookups = async () => {
      const [userRes, locationRes] = await Promise.allSettled([
        api.users.list({ take: 2000 }),
        api.masters.locations.list({ take: 2000 })
      ]);

      setUsers(userRes.status === 'fulfilled' && Array.isArray(userRes.value) ? userRes.value : []);
      setLocations(locationRes.status === 'fulfilled' && Array.isArray(locationRes.value) ? locationRes.value : []);
    };

    loadLookups();
  }, []);

  const appendUniqueFiles = (incoming) => {
    setSelectedFiles((prev) => {
      const byKey = new Map(prev.map((row) => [String(row.id || row.armyNumber), row]));
      for (const row of incoming) {
        byKey.set(String(row.id || row.armyNumber), row);
      }
      return Array.from(byKey.values());
    });
  };

  const handleEmployeeSelect = (armyNumber) => {
    const selectedArmy = String(armyNumber || '').trim();
    const selected = users.find((user) => String(user.armyNumber ?? user.ArmyNumber ?? '').trim() === selectedArmy);

    if (!selected) {
      setDepositDetails((prev) => ({ ...prev, personArmyNumber: selectedArmy }));
      return;
    }

    setDepositDetails((prev) => ({
      ...prev,
      personArmyNumber: selectedArmy,
      personName: selected.employeeName ?? selected.EmployeeName ?? selected.name ?? selected.Name ?? prev.personName,
      rank: selected.rank ?? selected.Rank ?? selected.designation ?? selected.Designation ?? prev.rank,
      department: selected.department ?? selected.Department ?? prev.department,
      contactNumber: selected.contactNumber ?? selected.ContactNumber ?? prev.contactNumber
    }));
  };

  const handleArmySearch = async () => {
    const armyTokens = splitTokens(searchParams.armyNo).map((s) => s.toLowerCase());
    if (armyTokens.length === 0) {
      setErrorMsg('Please enter Army Number to search.');
      return;
    }

    try {
      setIsSearching(true);
      setErrorMsg('');

      const rows = await api.files.list({ status: 'In Circulation', take: 4000 });
      const list = Array.isArray(rows) ? rows.map(normalizeFile) : [];
      const matched = list.filter((row) => armyTokens.includes(String(row.armyNumber || '').toLowerCase()));

      if (matched.length === 0) {
        setErrorMsg('No issued files found for given Army Number.');
        return;
      }

      appendUniqueFiles(matched);
      setSuccessMsg(`${matched.length} file(s) added for deposit.`);
      setTimeout(() => setSuccessMsg(''), 2000);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to search issued files.');
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    const tagTokens = splitTagTokens(searchParams.tagId);
    if (tagTokens.length === 0) return;

    const timer = setTimeout(() => {
      const autoAddByTag = async () => {
        try {
          setIsSearching(true);
          setErrorMsg('');

          const rows = await api.files.list({ status: 'In Circulation', take: 4000 });
          const list = Array.isArray(rows) ? rows.map(normalizeFile) : [];
          const normalizedTokens = tagTokens.map(normalizeTag);
          const compactTokens = tagTokens.map(compactTag);

          const matched = list.filter((row) => {
            const rowCandidates = [
              normalizeTag(row.rfid),
              normalizeTag(row.epc),
              compactTag(row.rfid),
              compactTag(row.epc)
            ];

            return normalizedTokens.some((token) => rowCandidates.includes(token))
              || compactTokens.some((token) => rowCandidates.includes(token));
          });

          if (matched.length > 0) {
            appendUniqueFiles(matched);
            setSuccessMsg(`${matched.length} file(s) auto-added from Tag/EPC scan.`);
            setTimeout(() => setSuccessMsg(''), 1800);
          } else {
            setErrorMsg('No issued file matched scanned Tag/EPC.');
          }

          setSearchParams((prev) => ({ ...prev, tagId: '' }));
        } catch {
          // Keep silent for scanner flow.
        } finally {
          setIsSearching(false);
        }
      };

      autoAddByTag();
    }, 350);

    return () => clearTimeout(timer);
  }, [searchParams.tagId]);

  const removeFile = (armyNumber) => {
    setSelectedFiles((prev) => prev.filter((row) => String(row.armyNumber) !== String(armyNumber)));
  };

  const clearAll = () => {
    setSelectedFiles([]);
    setSearchParams({ armyNo: '', tagId: '' });
    setDepositDetails({
      personArmyNumber: '',
      personName: '',
      rank: '',
      department: '',
      contactNumber: '',
      requiredLocation: '',
      remarks: '',
      receiverUsername: '',
      receiverPassword: ''
    });
    setErrorMsg('');
  };

  const handleDeposit = async (e) => {
    e.preventDefault();

    if (!canDeposit) {
      setErrorMsg('Select file(s), depositor employee, Receiver Username and Receiver Password before deposit.');
      return;
    }

    try {
      setIsDepositing(true);
      setErrorMsg('');

      const locationRemark = depositDetails.requiredLocation ? `Location: ${depositDetails.requiredLocation}` : '';
      const finalRemarks = [depositDetails.remarks, locationRemark].filter(Boolean).join(' | ');

      for (const file of selectedFiles) {
        await api.circulation.deposit({
          armyNumber: file.armyNumber,
          fileNumber: file.fileNumber || file.armyNumber,
          srName: file.srName || '-',
          fromLocation: getLocationName(file.location),
          toLocation: depositDetails.requiredLocation || null,
          requiredLocation: depositDetails.requiredLocation || null,
          personArmyNumber: depositDetails.personArmyNumber,
          personName: depositDetails.personName,
          rank: depositDetails.rank || null,
          department: depositDetails.department || null,
          contactNumber: depositDetails.contactNumber || null,
          expectedReturnDate: null,
          remarks: finalRemarks || null,
          ReceiverUsername: depositDetails.receiverUsername,
          ReceiverPassword: depositDetails.receiverPassword
        });
      }

      setSuccessMsg(`${selectedFiles.length} file(s) deposited successfully.`);
      clearAll();
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to deposit file(s).');
    } finally {
      setIsDepositing(false);
    }
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'Circulation Management', link: '#' }, { label: 'Deposit File' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-box-arrow-in-left me-2"></i> Deposit File</h4>
      </div>

      {successMsg && <p className="small mb-2 text-success"><i className="bi bi-check-circle-fill me-1"></i>{successMsg}</p>}
      {errorMsg && <p className="small mb-2 text-danger"><i className="bi bi-exclamation-circle-fill me-1"></i>{errorMsg}</p>}

      {/* SEARCH SECTION */}
      <div className="card rounded-0 border-0 shadow-sm mb-4">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-search me-2"></i> Search Issued File</div>
        <div className="card-body bg-white">
          <div className="row align-items-end g-3">
            <div className="col-md-5">
              <label className="form-label fw-bold small">Army Number(s)</label>
              <input
                type="text"
                className="form-control rounded-0"
                placeholder="Single or comma separated (e.g. FAR-1002, FAR-1003)"
                value={searchParams.armyNo}
                onChange={(e) => setSearchParams((prev) => ({ ...prev, armyNo: e.target.value }))}
              />
            </div>
            <div className="col-md-5">
              <label className="form-label fw-bold small">Tag / EPC</label>
              <input
                type="text"
                className="form-control rounded-0"
                placeholder="Scan or enter RFID / EPC"
                value={searchParams.tagId}
                onChange={(e) => setSearchParams((prev) => ({ ...prev, tagId: e.target.value }))}
              />
            </div>
            <div className="col-md-2 d-flex gap-2">
              <button className="btn btn-primary btn-sm rounded-0 flex-fill" type="button" onClick={handleArmySearch} disabled={isSearching}>
                <i className="bi bi-search me-1"></i>Search
              </button>
              <button className="btn btn-outline-secondary btn-sm rounded-0 flex-fill" type="button" onClick={clearAll}>Clear</button>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleDeposit}>
          <div className="row">
            <div className="col-md-5 mb-4">
              <div className="card rounded-0 border-0 shadow-sm h-100 border-top border-4 border-warning">
                <div className="card-header bg-white fw-bold py-3 d-flex justify-content-between align-items-center">
                  <span><i className="bi bi-table me-2"></i> Issued Files for Deposit</span>
                  <span className="badge bg-warning text-dark rounded-0">Total: {selectedFiles.length}</span>
                </div>
                <div className="card-body bg-light p-0">
                  <div className="table-responsive">
                    <table className="table table-sm mb-0">
                      <thead className="table-light">
                        <tr>
                          <th>Army Number</th>
                          <th>SR Name</th>
                          <th>Rank</th>
                          <th>Current Location</th>
                          <th>Deposit For Location</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedFiles.length === 0 && (
                          <tr>
                            <td colSpan={6} className="text-center text-muted py-3">No issued files selected</td>
                          </tr>
                        )}
                        {selectedFiles.map((row) => (
                          <tr key={row.id || row.armyNumber}>
                            <td>{row.fileNumber || row.armyNumber}</td>
                            <td>{row.srName}</td>
                            <td className="small">{row.rank || '-'}</td>
                            <td className="small">{getLocationName(row.location)}</td>
                            <td className="small">{getLocationName(depositDetails.requiredLocation)}</td>
                            <td>
                              <button type="button" className="btn btn-sm btn-outline-danger py-0 px-1" onClick={() => removeFile(row.armyNumber)}>
                                <i className="bi bi-x"></i>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-md-7 mb-4">
              <div className="card rounded-0 border-0 shadow-sm mb-4">
                <div className="card-header bg-white fw-bold py-3"><i className="bi bi-journal-arrow-down me-2"></i> Deposit Details</div>
                <div className="card-body bg-light">
                  <div className="row mb-3">
                    <div className="col-md-4">
                      <label className="form-label fw-bold small">Depositor Employee <span className="text-danger">*</span></label>
                      <SearchableSelect
                        value={depositDetails.personArmyNumber}
                        onChange={handleEmployeeSelect}
                        options={employeeOptions}
                        placeholder="Search Employee"
                        noResultsText="No employee found"
                        required
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-bold small">Employee Army Number <span className="text-danger">*</span></label>
                      <input
                        type="text"
                        className="form-control rounded-0 bg-secondary-subtle"
                        value={depositDetails.personArmyNumber}
                        onChange={(e) => setDepositDetails((prev) => ({ ...prev, personArmyNumber: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-bold small">Deposit For Location</label>
                      <SearchableSelect
                        value={depositDetails.requiredLocation}
                        onChange={(value) => setDepositDetails((prev) => ({ ...prev, requiredLocation: value }))}
                        options={locationOptions}
                        placeholder="Select Location"
                        noResultsText="No location found"
                      />
                    </div>
                  </div>
                  <div className="row mb-3">
                    <div className="col-md-3">
                      <label className="form-label fw-bold small">Deposit Date</label>
                      <input type="date" className="form-control rounded-0 bg-secondary-subtle" defaultValue={toLocalDateInputValue()} readOnly />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label fw-bold small">Name</label>
                      <input
                        type="text"
                        className="form-control rounded-0"
                        value={depositDetails.personName}
                        onChange={(e) => setDepositDetails((prev) => ({ ...prev, personName: e.target.value }))}
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label fw-bold small">Department</label>
                      <input
                        type="text"
                        className="form-control rounded-0"
                        value={depositDetails.department}
                        onChange={(e) => setDepositDetails((prev) => ({ ...prev, department: e.target.value }))}
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label fw-bold small">Contact Number</label>
                      <input
                        type="text"
                        className="form-control rounded-0"
                        value={depositDetails.contactNumber}
                        onChange={(e) => setDepositDetails((prev) => ({ ...prev, contactNumber: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="row mb-3">
                    <div className="col-md-6">
                      <label className="form-label fw-bold small">Receiver Username <span className="text-danger">*</span></label>
                      <input
                        type="text"
                        className="form-control rounded-0"
                        value={depositDetails.receiverUsername}
                        onChange={(e) => setDepositDetails((prev) => ({ ...prev, receiverUsername: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-bold small">Receiver Password <span className="text-danger">*</span></label>
                      <input
                        type="password"
                        className="form-control rounded-0"
                        value={depositDetails.receiverPassword}
                        onChange={(e) => setDepositDetails((prev) => ({ ...prev, receiverPassword: e.target.value }))}
                        required
                      />
                    </div>
                  </div>
                  <div className="row mb-3">
                    <div className="col-md-12">
                      <label className="form-label fw-bold small">Remarks (Optional)</label>
                      <input
                        type="text"
                        className="form-control rounded-0"
                        value={depositDetails.remarks}
                        onChange={(e) => setDepositDetails((prev) => ({ ...prev, remarks: e.target.value }))}
                        placeholder="Condition of file, missing pages, etc."
                      />
                    </div>
                  </div>
                  <div className="d-flex justify-content-end">
                    <button type="submit" className="btn btn-primary rounded-0 fw-bold" disabled={!canDeposit || isDepositing || !userCanDeposit}>
                      <i className="bi bi-check2-circle me-2"></i>{isDepositing ? 'Depositing...' : `Deposit ${selectedFiles.length || ''} File(s)`}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
      </form>
    </>
  );
}
