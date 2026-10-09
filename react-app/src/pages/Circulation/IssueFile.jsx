import React, { useEffect, useMemo, useState, useCallback } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { toLocalDateInputValue } from '../../utils/dateTimeUtils';
import { useDesktopReader } from '../../hooks/useDesktopReader';
import { canAssign, canCreate } from '../../utils/permissions';

const getSevenDaysFromNow = () => {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return toLocalDateInputValue(d);
};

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
const normalizeStatus = (value) => String(value || '').trim().toLowerCase();
const isDestroyedStatus = (value) => normalizeStatus(value).includes('destroyed');
const isInCirculationStatus = (value) => {
  const status = normalizeStatus(value);
  return status.includes('in circulation') || status.includes('issued');
};

const normalizeFile = (row) => ({
  id: row.id ?? row.Id ?? '',
  fileNumber: row.fileNumber ?? row.FileNumber ?? '',
  armyNumber: row.armyNumber ?? row.ArmyNumber ?? '',
  srName: row.srName ?? row.SrName ?? '',
  rank: row.rankName ?? row.RankName ?? '',
  location: row.locationCode ?? row.LocationCode ?? '',
  compactor: row.compactorCode ?? row.CompactorCode ?? '',
  rack: row.rackCode ?? row.RackCode ?? '',
  shelf: row.shelfCode ?? row.ShelfCode ?? '',
  rfid: row.rfidTagId ?? row.RfidTagId ?? '',
  epc: row.epcNumber ?? row.EpcNumber ?? '',
  status: row.status ?? row.Status ?? ''
});

export default function IssueFile() {
  const userCanIssue = canAssign('circulation.issue-file') || canCreate('circulation.issue-file');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [users, setUsers] = useState([]);
  const [locations, setLocations] = useState([]);
  const [searchValues, setSearchValues] = useState({ armyNo: '', tagId: '' });

  const handleDesktopTagScan = useCallback((scannedTagId) => {
    if (!scannedTagId) return;
    setSearchValues((prev) => ({ ...prev, tagId: scannedTagId }));
  }, []);

  useDesktopReader(handleDesktopTagScan);

  const [issueDetails, setIssueDetails] = useState({
    personArmyNumber: '',
    personName: '',
    rank: '',
    department: '',
    contactNumber: '',
    requiredLocation: '',
    expectedReturnDate: getSevenDaysFromNow(),
    remarks: '',
    receiverUsername: '',
    receiverPassword: ''
  });

  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isIssuing, setIsIssuing] = useState(false);

  const canIssue = (selectedFiles?.length || 0) > 0
    && !!issueDetails.personArmyNumber
    && !!issueDetails.requiredLocation
    && !!issueDetails.expectedReturnDate
    && !!issueDetails.receiverUsername
    && !!issueDetails.receiverPassword;

  const tableRows = useMemo(() => selectedFiles || [], [selectedFiles]);

  const employeeOptions = useMemo(() => {
    const list = Array.isArray(users) ? users : [];
    return list
      .map((user) => {
        if (!user) return null;
        const army = String(user.armyNumber ?? user.ArmyNumber ?? '').trim();
        const name = String(user.employeeName ?? user.EmployeeName ?? user.name ?? user.Name ?? '').trim();
        if (!army || !name) return null;
        return { value: army, label: `${name} (${army})` };
      })
      .filter(Boolean);
  }, [users]);

  const locationOptions = useMemo(() => {
    const list = Array.isArray(locations) ? locations : [];
    return list
      .map((row) => {
        if (!row) return null;
        const code = String(row.locationCode ?? row.LocationCode ?? '').trim();
        const name = String(row.locationName ?? row.LocationName ?? '').trim();
        if (!code) return null;
        return { value: code, label: name ? `${name} (${code})` : code };
      })
      .filter(Boolean);
  }, [locations]);

  const getLocationName = (code) => {
    if (!code) return '-';
    const list = Array.isArray(locations) ? locations : [];
    const found = list.find(
      (r) => String(r?.locationCode ?? r?.LocationCode ?? '').trim().toLowerCase() === String(code).trim().toLowerCase()
    );
    const name = found ? String(found.locationName ?? found.LocationName ?? '').trim() : '';
    return name || String(code);
  };

  useEffect(() => {
    const loadLookups = async () => {
      try {
        const [userRes, locationRes] = await Promise.allSettled([
          api.users.list({ take: 2000 }),
          api.masters.locations.list({ take: 2000 })
        ]);

        const rawUsers = userRes.status === 'fulfilled' ? (userRes.value?.data ?? userRes.value ?? []) : [];
        setUsers(Array.isArray(rawUsers) ? rawUsers : []);

        const rawLocs = locationRes.status === 'fulfilled' ? (locationRes.value?.data ?? locationRes.value ?? []) : [];
        setLocations(Array.isArray(rawLocs) ? rawLocs : []);
      } catch (err) {
        console.error('Error loading IssueFile lookups:', err);
      }
    };

    loadLookups();
  }, []);

  const appendUniqueFiles = (incoming) => {
    setSelectedFiles((prev) => {
      const current = Array.isArray(prev) ? prev : [];
      const byKey = new Map(current.map((row) => [String(row.id || row.armyNumber), row]));
      for (const row of incoming) {
        if (row && (row.id || row.armyNumber)) {
          byKey.set(String(row.id || row.armyNumber), row);
        }
      }
      return Array.from(byKey.values());
    });
  };

  const handleArmySearch = async () => {
    const armyTokens = splitTokens(searchValues.armyNo).map((s) => s.toLowerCase());
    if (armyTokens.length === 0) {
      setErrorMsg('Please enter Army Number to search.');
      return;
    }

    try {
      setIsSearching(true);
      setErrorMsg('');

      const res = await api.files.list({ take: 4000 });
      const rawList = Array.isArray(res) ? res : (res?.data ?? []);
      const list = rawList.map(normalizeFile);

      const matched = list.filter((row) => {
        const army = String(row.armyNumber || '').toLowerCase();
        return armyTokens.includes(army);
      });

      const destroyedMatches = matched.filter((row) => isDestroyedStatus(row.status));
      const activeMatches = matched.filter((row) => !isInCirculationStatus(row.status) && !isDestroyedStatus(row.status));
      const issuedMatches = matched.filter((row) => isInCirculationStatus(row.status));

      if (matched.length === 0) {
        setErrorMsg('No files found for given Army Number.');
        return;
      }

      if (destroyedMatches.length > 0) {
        setErrorMsg(`File(s) ${destroyedMatches.map((f) => f.armyNumber).join(', ')} have been DESTROYED and cannot be issued.`);
        return;
      }

      if (activeMatches.length > 0) {
        appendUniqueFiles(activeMatches);
      }

      if (issuedMatches.length > 0) {
        setErrorMsg(`${issuedMatches.length} file(s) are already issued/in circulation. Please use Transfer File page.`);
      } else {
        setErrorMsg('');
        setSuccessMsg(`${activeMatches.length} file(s) added.`);
        setTimeout(() => setSuccessMsg(''), 2500);
      }
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to search files by Army Number.');
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    const tagTokens = splitTagTokens(searchValues.tagId);
    if (tagTokens.length === 0) return;

    const timer = setTimeout(() => {
      const autoAddByTags = async () => {
        try {
          setIsSearching(true);
          setErrorMsg('');

          const res = await api.files.list({ take: 4000 });
          const rawList = Array.isArray(res) ? res : (res?.data ?? []);
          const list = rawList.map(normalizeFile);
          const normalizedTokens = tagTokens.map(normalizeTag);
          const compactTokens = tagTokens.map(compactTag);

          const allMatched = list.filter((row) => {
            const rowRfid = String(row.rfid || '');
            const rowEpc = String(row.epc || '');

            const rowCandidates = [
              normalizeTag(rowRfid),
              normalizeTag(rowEpc),
              compactTag(rowRfid),
              compactTag(rowEpc)
            ];

            return normalizedTokens.some((token) => rowCandidates.includes(token))
              || compactTokens.some((token) => rowCandidates.includes(token));
          });

          const destroyedMatches = allMatched.filter((row) => isDestroyedStatus(row.status));
          const matched = allMatched.filter((row) => !isInCirculationStatus(row.status) && !isDestroyedStatus(row.status));
          const issuedMatches = allMatched.filter((row) => isInCirculationStatus(row.status));

          if (destroyedMatches.length > 0) {
            setErrorMsg(`Scanned file(s) ${destroyedMatches.map((f) => f.armyNumber).join(', ')} have been DESTROYED.`);
          } else if (matched.length > 0) {
            appendUniqueFiles(matched);
            setSuccessMsg(`${matched.length} file(s) auto-added from Tag scan.`);
            setTimeout(() => setSuccessMsg(''), 2000);
          }

          if (issuedMatches.length > 0) {
            setErrorMsg(`${issuedMatches.length} scanned file(s) are already issued.`);
          }

          setSearchValues((prev) => ({ ...prev, tagId: '' }));
        } catch {
          // Keep silent for scanner flow.
        } finally {
          setIsSearching(false);
        }
      };

      autoAddByTags();
    }, 350);

    return () => clearTimeout(timer);
  }, [searchValues.tagId]);

  const handleEmployeeSelect = (armyNumber) => {
    const selectedArmy = String(armyNumber || '').trim();
    const list = Array.isArray(users) ? users : [];
    const selected = list.find((user) => String(user?.armyNumber ?? user?.ArmyNumber ?? '').trim() === selectedArmy);

    if (!selected) {
      setIssueDetails((prev) => ({ ...prev, personArmyNumber: selectedArmy }));
      return;
    }

    setIssueDetails((prev) => ({
      ...prev,
      personArmyNumber: selectedArmy,
      personName: String(selected.employeeName ?? selected.EmployeeName ?? selected.name ?? selected.Name ?? prev.personName ?? ''),
      rank: String(selected.rank ?? selected.Rank ?? selected.designation ?? selected.Designation ?? prev.rank ?? ''),
      department: String(selected.department ?? selected.Department ?? prev.department ?? ''),
      contactNumber: String(selected.contactNumber ?? selected.ContactNumber ?? prev.contactNumber ?? '')
    }));
  };

  const removeFile = (armyNumber) => {
    setSelectedFiles((prev) => (Array.isArray(prev) ? prev : []).filter((row) => String(row.armyNumber) !== String(armyNumber)));
  };

  const clearAll = () => {
    setSelectedFiles([]);
    setSearchValues({ armyNo: '', tagId: '' });
    setIssueDetails({
      personArmyNumber: '',
      personName: '',
      rank: '',
      department: '',
      contactNumber: '',
      requiredLocation: '',
      expectedReturnDate: getSevenDaysFromNow(),
      remarks: '',
      receiverUsername: '',
      receiverPassword: ''
    });
    setErrorMsg('');
  };

  const handleIssue = async (event) => {
    event.preventDefault();
    if (!canIssue) {
      setErrorMsg('Select file(s), Employee Army Number, required location, Expected Return Date, Receiver Username and Receiver Password.');
      return;
    }

    try {
      setIsIssuing(true);
      setErrorMsg('');

      for (const file of selectedFiles) {
        const locationRemark = issueDetails.requiredLocation ? `Location: ${issueDetails.requiredLocation}` : '';
        const finalRemarks = [issueDetails.remarks, locationRemark].filter(Boolean).join(' | ');

        await api.circulation.issue({
          armyNumber: file.armyNumber,
          fileNumber: file.fileNumber || file.armyNumber,
          srName: file.srName || '-',
          fromLocation: getLocationName(file.location),
          toLocation: issueDetails.requiredLocation,
          requiredLocation: issueDetails.requiredLocation,
          personArmyNumber: issueDetails.personArmyNumber,
          personName: issueDetails.personName,
          rank: issueDetails.rank,
          department: issueDetails.department,
          contactNumber: issueDetails.contactNumber,
          expectedReturnDate: issueDetails.expectedReturnDate,
          remarks: finalRemarks,
          ReceiverUsername: issueDetails.receiverUsername,
          ReceiverPassword: issueDetails.receiverPassword
        });
      }

      setSuccessMsg(`${selectedFiles.length} file(s) issued successfully.`);
      clearAll();
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to issue file(s).');
    } finally {
      setIsIssuing(false);
    }
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'Circulation Management', link: '#' }, { label: 'Issue File' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-box-arrow-right me-2"></i> Issue File</h4>
      </div>

      {successMsg && <p className="small mb-2 text-success"><i className="bi bi-check-circle-fill me-1"></i>{successMsg}</p>}
      {errorMsg && <p className="small mb-2 text-danger"><i className="bi bi-exclamation-circle-fill me-1"></i>{errorMsg}</p>}

      <div className="card rounded-0 border-0 shadow-sm mb-4">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-search me-2"></i> Search Files to Issue</div>
        <div className="card-body bg-white">
          <div className="row align-items-end g-3">
            <div className="col-md-5">
              <label className="form-label fw-bold small">Army Number(s)</label>
              <input
                type="text"
                className="form-control rounded-0"
                placeholder="Single or comma separated (e.g. FAR-1001, FAR-1002)"
                value={searchValues.armyNo}
                onChange={(e) => setSearchValues((prev) => ({ ...prev, armyNo: e.target.value }))}
              />
            </div>
            <div className="col-md-5">
              <label className="form-label fw-bold small">Tag Number (Auto Add)</label>
              <input
                type="text"
                className="form-control rounded-0"
                placeholder="When reader scans a tag, the file will auto-add"
                value={searchValues.tagId}
                onChange={(e) => setSearchValues((prev) => ({ ...prev, tagId: e.target.value }))}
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

      <form onSubmit={handleIssue}>
        <div className="row">
          <div className="col-md-5 mb-4">
            <div className="card rounded-0 border-0 shadow-sm h-100 border-top border-4 border-info">
              <div className="card-header bg-white fw-bold py-3 d-flex justify-content-between align-items-center">
                <span><i className="bi bi-table me-2"></i> Selected Files for Issue</span>
                <span className="badge bg-primary rounded-0">Total: {tableRows.length}</span>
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
                        <th>Issue For Location</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {tableRows.length === 0 && (
                        <tr>
                          <td colSpan={6} className="text-center text-muted py-3">No files selected</td>
                        </tr>
                      )}
                      {tableRows.map((row) => (
                        <tr key={row.id || row.armyNumber}>
                          <td>{row.fileNumber || row.armyNumber}</td>
                          <td>{row.srName}</td>
                          <td>{row.rank || '-'}</td>
                          <td className="small">{getLocationName(row.location)}</td>
                          <td className="small">{getLocationName(issueDetails.requiredLocation)}</td>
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
              <div className="card-header bg-white fw-bold py-3"><i className="bi bi-person-lines-fill me-2"></i> Issue Details</div>
              <div className="card-body bg-light">
                <div className="row mb-3">
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Employee Name <span className="text-danger">*</span></label>
                    <SearchableSelect
                      value={issueDetails.personArmyNumber}
                      onChange={handleEmployeeSelect}
                      options={employeeOptions}
                      placeholder="Search Employee Name"
                      noResultsText="No employee found"
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Employee Army Number <span className="text-danger">*</span></label>
                    <input
                      type="text"
                      className="form-control rounded-0 bg-secondary-subtle"
                      value={issueDetails.personArmyNumber || ''}
                      onChange={(e) => setIssueDetails((prev) => ({ ...prev, personArmyNumber: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Rank</label>
                    <input
                      type="text"
                      className="form-control rounded-0"
                      value={issueDetails.rank || ''}
                      onChange={(e) => setIssueDetails((prev) => ({ ...prev, rank: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="row mb-3">
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Name</label>
                    <input
                      type="text"
                      className="form-control rounded-0"
                      value={issueDetails.personName || ''}
                      onChange={(e) => setIssueDetails((prev) => ({ ...prev, personName: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Department</label>
                    <input
                      type="text"
                      className="form-control rounded-0"
                      value={issueDetails.department || ''}
                      onChange={(e) => setIssueDetails((prev) => ({ ...prev, department: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Contact Number</label>
                    <input
                      type="text"
                      className="form-control rounded-0"
                      value={issueDetails.contactNumber || ''}
                      onChange={(e) => setIssueDetails((prev) => ({ ...prev, contactNumber: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Required Location <span className="text-danger">*</span></label>
                    <SearchableSelect
                      value={issueDetails.requiredLocation}
                      onChange={(value) => setIssueDetails((prev) => ({ ...prev, requiredLocation: value }))}
                      options={locationOptions}
                      placeholder="Select Location"
                      noResultsText="No location found"
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Issue Date</label>
                    <input type="date" className="form-control rounded-0 bg-secondary-subtle" defaultValue={toLocalDateInputValue()} readOnly />
                  </div>
                </div>
                <div className="row mb-3">
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Receiver Username <span className="text-danger">*</span></label>
                    <input
                      type="text"
                      className="form-control rounded-0"
                      value={issueDetails.receiverUsername || ''}
                      onChange={(e) => setIssueDetails((prev) => ({ ...prev, receiverUsername: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Receiver Password <span className="text-danger">*</span></label>
                    <input
                      type="password"
                      className="form-control rounded-0"
                      value={issueDetails.receiverPassword || ''}
                      onChange={(e) => setIssueDetails((prev) => ({ ...prev, receiverPassword: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small">Expected Return Date <span className="text-danger">*</span></label>
                    <input
                      type="date"
                      className="form-control rounded-0"
                      value={issueDetails.expectedReturnDate || ''}
                      min={toLocalDateInputValue()}
                      onChange={(e) => setIssueDetails((prev) => ({ ...prev, expectedReturnDate: e.target.value || '' }))}
                      required
                    />
                  </div>
                  <div className="col-md-8">
                    <label className="form-label fw-bold small">Remarks</label>
                    <input
                      type="text"
                      className="form-control rounded-0"
                      value={issueDetails.remarks || ''}
                      onChange={(e) => setIssueDetails((prev) => ({ ...prev, remarks: e.target.value }))}
                      placeholder="Any special instructions..."
                    />
                  </div>
                </div>
                <div className="d-flex justify-content-end">
                  <button type="submit" className="btn btn-primary rounded-0 fw-bold" disabled={!canIssue || isIssuing || !userCanIssue}>
                    <i className="bi bi-check2-circle me-2"></i>{isIssuing ? 'Issuing...' : `Issue ${selectedFiles.length || ''} File(s)`}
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
