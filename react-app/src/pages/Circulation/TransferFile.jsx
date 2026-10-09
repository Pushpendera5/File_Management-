import React, { useEffect, useMemo, useState, useCallback } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { formatDate, toLocalDateInputValue } from '../../utils/dateTimeUtils';
import { useDesktopReader } from '../../hooks/useDesktopReader';
import { canTransfer, canCreate } from '../../utils/permissions';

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
const isInCirculationStatus = (value) => {
  const status = normalizeStatus(value);
  return status.includes('in circulation') || status.includes('issued');
};
const toIsoDate = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : formatDate(date);
};
const getIsoDateAfterDays = (days = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toLocalDateInputValue(date);
};

const normalizeFile = (row) => ({
  id: row.id ?? row.Id,
  fileNumber: row.fileNumber ?? row.FileNumber,
  armyNumber: row.armyNumber ?? row.ArmyNumber,
  srName: row.srName ?? row.SrName,
  rank: row.rankName ?? row.RankName,
  location: row.locationCode ?? row.LocationCode,
  compactor: row.compactorCode ?? row.CompactorCode,
  rack: row.rackCode ?? row.RackCode,
  shelf: row.shelfCode ?? row.ShelfCode,
  rfid: row.rfidTagId ?? row.RfidTagId,
  epc: row.epcNumber ?? row.EpcNumber,
  status: row.status ?? row.Status
});

export default function TransferFile() {
  const userCanTransfer = canTransfer('circulation.transfer-file') || canCreate('circulation.transfer-file');

  const [alreadyIssuedFiles, setAlreadyIssuedFiles] = useState([]);
  const [users, setUsers] = useState([]);
  const [searchValues, setSearchValues] = useState({ armyNo: '', tagId: '' });

  const handleDesktopTagScan = useCallback((scannedTagId) => {
    if (!scannedTagId) return;
    setSearchValues((prev) => ({ ...prev, tagId: scannedTagId }));
  }, []);

  useDesktopReader(handleDesktopTagScan);
  const [transferDetails, setTransferDetails] = useState({
    personArmyNumber: '',
    personName: '',
    rank: '',
    department: '',
    contactNumber: '',
    expectedReturnDate: getIsoDateAfterDays(7),
    remarks: '',
    receiverUsername: '',
    receiverPassword: ''
  });
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [transferInProgressFor, setTransferInProgressFor] = useState('');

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

  useEffect(() => {
    const loadLookups = async () => {
      try {
        const userRows = await api.users.list({ take: 2000 });
        setUsers(Array.isArray(userRows) ? userRows : []);
      } catch {
        setUsers([]);
      }
    };

    loadLookups();
  }, []);

  const fetchIssueDetails = async (files) => {
    if (!Array.isArray(files) || files.length === 0) return [];

    const detailRows = await Promise.all(
      files.map(async (file) => {
        try {
          // Fetch enough recent records to find the latest "Issued" entry
          const results = await api.circulation.history({ armyNumber: file.armyNumber, take: 50 });
          // Find the most recent record where ActionType is "Issued" (that's where holder info lives)
          const found = Array.isArray(results)
            ? results.find((r) => {
                const action = String(r.actionType ?? r.ActionType ?? '').toLowerCase();
                return action === 'issued';
              }) ?? results[0] // fallback to latest if no Issued record found
            : null;
          return {
            armyNumber: file.armyNumber,
            srName: file.srName ?? '-',
            fileNumber: file.fileNumber ?? file.armyNumber,
            personName: found?.personName ?? found?.PersonName ?? '-',
            personArmyNumber: found?.personArmyNumber ?? found?.PersonArmyNumber ?? '-',
            rank: found?.rankName ?? found?.RankName ?? found?.rank ?? found?.Rank ?? '-',
            department: found?.department ?? found?.Department ?? '-',
            issueDate: toIsoDate(found?.transactionDate ?? found?.TransactionDate),
            expectedReturnDate: toIsoDate(found?.expectedReturnDate ?? found?.ExpectedReturnDate),
            remarks: found?.remarks ?? found?.Remarks ?? '-',
            status: file.status ?? 'In Circulation'
          };
        } catch {
          return {
            armyNumber: file.armyNumber,
            srName: file.srName ?? '-',
            fileNumber: file.fileNumber ?? file.armyNumber,
            personName: '-',
            personArmyNumber: '-',
            rank: '-',
            department: '-',
            issueDate: '-',
            expectedReturnDate: '-',
            remarks: '-',
            status: file.status ?? 'In Circulation'
          };
        }
      })
    );

    return detailRows.filter(Boolean);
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
      setAlreadyIssuedFiles([]);

      const rows = await api.files.list({ take: 4000 });
      const list = Array.isArray(rows) ? rows.map(normalizeFile) : [];
      const matched = list.filter((row) => {
        const army = String(row.armyNumber || '').toLowerCase();
        return armyTokens.includes(army);
      });

      const activeMatches = matched.filter((row) => !isInCirculationStatus(row.status));
      const issuedMatches = matched.filter((row) => isInCirculationStatus(row.status));

      if (matched.length === 0) {
        setErrorMsg('No files found for given Army Number.');
        return;
      }

      if (issuedMatches.length > 0) {
        const issueDetailsRows = await fetchIssueDetails(issuedMatches);
        setAlreadyIssuedFiles(issueDetailsRows);
      }

      if (activeMatches.length > 0) {
        setErrorMsg(`${activeMatches.length} matched file(s) are in shelf (not currently issued). Only issued files can be transferred.`);
      } else if (issuedMatches.length > 0) {
        setErrorMsg('');
        setSuccessMsg(`${issuedMatches.length} issued file(s) added to transfer list.`);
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
    if (tagTokens.length === 0) {
      return;
    }

    const timer = setTimeout(() => {
      const autoAddByTags = async () => {
        try {
          setIsSearching(true);
          setErrorMsg('');
          setAlreadyIssuedFiles([]);

          const rows = await api.files.list({ take: 4000 });
          const list = Array.isArray(rows) ? rows.map(normalizeFile) : [];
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

          const matched = allMatched.filter((row) => !isInCirculationStatus(row.status));
          const issuedMatches = allMatched.filter((row) => isInCirculationStatus(row.status));

          if (issuedMatches.length > 0) {
            const issueDetailsRows = await fetchIssueDetails(issuedMatches);
            setAlreadyIssuedFiles(issueDetailsRows);
            setSuccessMsg(`${issuedMatches.length} file(s) loaded for transfer from Tag scan.`);
            setTimeout(() => setSuccessMsg(''), 2000);
          }

          if (matched.length > 0) {
            setErrorMsg(`${matched.length} scanned file(s) are in shelf (not currently issued). Only issued files can be transferred.`);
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

  const handleTransferEmployeeSelect = (armyNumber) => {
    const selectedArmy = String(armyNumber || '').trim();
    const selected = users.find((user) => String(user.armyNumber ?? user.ArmyNumber ?? '').trim() === selectedArmy);

    if (!selected) {
      setTransferDetails((prev) => ({ ...prev, personArmyNumber: selectedArmy }));
      return;
    }

    setTransferDetails((prev) => ({
      ...prev,
      personArmyNumber: selectedArmy,
      personName: selected.employeeName ?? selected.EmployeeName ?? selected.name ?? selected.Name ?? prev.personName,
      rank: selected.rank ?? selected.Rank ?? selected.designation ?? selected.Designation ?? prev.rank,
      department: selected.department ?? selected.Department ?? prev.department,
      contactNumber: selected.contactNumber ?? selected.ContactNumber ?? prev.contactNumber
    }));
  };

  const clearAll = () => {
    setAlreadyIssuedFiles([]);
    setSearchValues({ armyNo: '', tagId: '' });
    setTransferDetails({
      personArmyNumber: '',
      personName: '',
      rank: '',
      department: '',
      contactNumber: '',
      expectedReturnDate: getIsoDateAfterDays(7),
      remarks: '',
      receiverUsername: '',
      receiverPassword: ''
    });
    setErrorMsg('');
  };

  const handleTransferIssuedFile = async (issuedRow) => {
    if (!transferDetails.personArmyNumber || !transferDetails.expectedReturnDate) {
      setErrorMsg('Select transfer employee and expected return date before transfer.');
      return;
    }

    if (!transferDetails.receiverUsername || !transferDetails.receiverPassword) {
      setErrorMsg('Please enter Receiver Username and Receiver Password.');
      return;
    }

    if (String(issuedRow.personArmyNumber || '').trim() === String(transferDetails.personArmyNumber || '').trim()) {
      setErrorMsg('Selected transfer employee is already the current holder of this file.');
      return;
    }

    try {
      setTransferInProgressFor(String(issuedRow.armyNumber || ''));
      setErrorMsg('');

      await api.circulation.transferFile({
        armyNumber: issuedRow.armyNumber,
        fileNumber: issuedRow.fileNumber || issuedRow.armyNumber,
        srName: issuedRow.srName || '-',
        fromLocation: `${issuedRow.personName || '-'} (${issuedRow.personArmyNumber || '-'})`,
        personArmyNumber: transferDetails.personArmyNumber,
        personName: transferDetails.personName,
        rank: transferDetails.rank,
        department: transferDetails.department,
        contactNumber: transferDetails.contactNumber,
        expectedReturnDate: transferDetails.expectedReturnDate,
        remarks: transferDetails.remarks || `Transferred from ${issuedRow.personName} (${issuedRow.personArmyNumber})`,
        ReceiverUsername: transferDetails.receiverUsername,
        ReceiverPassword: transferDetails.receiverPassword
      });

      setSuccessMsg(`File ${issuedRow.armyNumber} transferred successfully.`);
      setAlreadyIssuedFiles((prev) => prev.filter((row) => String(row.armyNumber) !== String(issuedRow.armyNumber)));
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (error) {
      const serverMsg =
        error?.response?.data?.message
        || error?.response?.data?.Message
        || error?.response?.data?.title
        || error?.response?.data?.error
        || error?.message;
      setErrorMsg(serverMsg || 'Unable to complete transfer.');
    } finally {
      setTransferInProgressFor('');
    }
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'Circulation Management', link: '#' }, { label: 'Transfer File' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-arrow-left-right me-2"></i> Transfer File</h4>
      </div>

      {successMsg && <p className="small mb-2 text-success"><i className="bi bi-check-circle-fill me-1"></i>{successMsg}</p>}
      {errorMsg && <p className="small mb-2 text-danger"><i className="bi bi-exclamation-circle-fill me-1"></i>{errorMsg}</p>}

      <div className="card rounded-0 border-0 shadow-sm mb-4">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-search me-2"></i> Search Files to Transfer</div>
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

      <div className="row">
        <div className="col-12 mb-4">
          {alreadyIssuedFiles.length > 0 ? (
            <div className="card rounded-0 border-0 shadow-sm mb-4 border-start border-4 border-warning">
              <div className="card-header bg-white fw-bold py-3 d-flex justify-content-between align-items-center">
                <span><i className="bi bi-exclamation-triangle-fill text-warning me-2"></i>Active Issued Files / Transfer Details</span>
                <span className="badge bg-warning text-dark rounded-0">{alreadyIssuedFiles.length} Record(s)</span>
              </div>
              <div className="card-body bg-light">
                <p className="small text-muted mb-3">These files are already issued. You can transfer current holder to another employee from here.</p>

                <div className="row g-3 mb-3">
                  <div className="col-md-4">
                    <label className="form-label fw-bold small mb-1">Transfer To Employee Name <span className="text-danger">*</span></label>
                    <SearchableSelect
                      value={transferDetails.personArmyNumber}
                      onChange={handleTransferEmployeeSelect}
                      options={employeeOptions}
                      placeholder="Search Employee"
                      noResultsText="No employee found"
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small mb-1">Employee Army Number <span className="text-danger">*</span></label>
                    <input
                      type="text"
                      className="form-control rounded-0 bg-secondary-subtle"
                      value={transferDetails.personArmyNumber}
                      onChange={(e) => setTransferDetails((prev) => ({ ...prev, personArmyNumber: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small mb-1">Rank</label>
                    <input
                      type="text"
                      className="form-control rounded-0"
                      value={transferDetails.rank}
                      onChange={(e) => setTransferDetails((prev) => ({ ...prev, rank: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="row g-3 mb-3">
                  <div className="col-md-4">
                    <label className="form-label fw-bold small mb-1">Name</label>
                    <input
                      type="text"
                      className="form-control rounded-0"
                      value={transferDetails.personName}
                      onChange={(e) => setTransferDetails((prev) => ({ ...prev, personName: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small mb-1">Department</label>
                    <input
                      type="text"
                      className="form-control rounded-0"
                      value={transferDetails.department}
                      onChange={(e) => setTransferDetails((prev) => ({ ...prev, department: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small mb-1">Contact Number</label>
                    <input
                      type="text"
                      className="form-control rounded-0"
                      value={transferDetails.contactNumber}
                      onChange={(e) => setTransferDetails((prev) => ({ ...prev, contactNumber: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="row g-3 mb-3">
                  <div className="col-md-4">
                    <label className="form-label fw-bold small mb-1">Expected Return Date <span className="text-danger">*</span></label>
                    <input
                      type="date"
                      className="form-control rounded-0"
                      value={transferDetails.expectedReturnDate}
                      onChange={(e) => setTransferDetails((prev) => ({ ...prev, expectedReturnDate: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small mb-1">Receiver Username <span className="text-danger">*</span></label>
                    <input
                      type="text"
                      className="form-control rounded-0"
                      value={transferDetails.receiverUsername}
                      onChange={(e) => setTransferDetails((prev) => ({ ...prev, receiverUsername: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small mb-1">Receiver Password <span className="text-danger">*</span></label>
                    <input
                      type="password"
                      className="form-control rounded-0"
                      value={transferDetails.receiverPassword}
                      onChange={(e) => setTransferDetails((prev) => ({ ...prev, receiverPassword: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold small mb-1">Transfer Remarks</label>
                    <input
                      type="text"
                      className="form-control rounded-0"
                      value={transferDetails.remarks}
                      onChange={(e) => setTransferDetails((prev) => ({ ...prev, remarks: e.target.value }))}
                      placeholder="Reason for holder transfer"
                    />
                  </div>
                </div>

                <div className="table-responsive">
                  <table className="table table-sm table-bordered align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Army Number</th>
                        <th>SR Name</th>
                        <th>Current Holder</th>
                        <th>Current Holder Army No</th>
                        <th>New Holder</th>
                        <th>New Holder Army No</th>
                        <th>Expected Return (New)</th>
                        <th>Remarks (New)</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {alreadyIssuedFiles.map((row) => (
                        <tr key={row.armyNumber}>
                          <td>{row.fileNumber || row.armyNumber}</td>
                          <td>{row.srName}</td>
                          <td className="fw-semibold text-secondary">{row.personName}</td>
                          <td className="font-monospace">{row.personArmyNumber}</td>
                          <td className="fw-semibold text-primary">{transferDetails.personName || '-'}</td>
                          <td className="font-monospace text-primary">{transferDetails.personArmyNumber || '-'}</td>
                          <td className="text-primary">{transferDetails.expectedReturnDate || '-'}</td>
                          <td className="text-primary">{transferDetails.remarks || '-'}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary rounded-0"
                              disabled={!transferDetails.personArmyNumber || !transferDetails.expectedReturnDate || !transferDetails.receiverUsername || !transferDetails.receiverPassword || transferInProgressFor === String(row.armyNumber) || !userCanTransfer}
                              onClick={() => handleTransferIssuedFile(row)}
                            >
                              {transferInProgressFor === String(row.armyNumber) ? 'Submitting...' : 'Transfer'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="card rounded-0 border-0 shadow-sm py-4 text-center text-muted bg-light">
              <i className="bi bi-info-circle fs-3 mb-2"></i>
              <p className="mb-0">No active files loaded for transfer. Scan tags or search Army Number above.</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
