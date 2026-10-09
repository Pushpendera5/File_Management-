import React, { useEffect, useState } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import SearchableSelect from '../../components/SearchableSelect';
import { api } from '../../services/api';
import { toLocalDateInputValue } from '../../utils/dateTimeUtils';

export default function TransferLocation() {
  const [fileDetails, setFileDetails] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');
  const [searchParams, setSearchParams] = useState({ armyNo: '', location: '' });
  const [errorMsg, setErrorMsg] = useState('');
  const [lookups, setLookups] = useState({ locations: [], compactors: [], racks: [], shelves: [] });
  const [transferFields, setTransferFields] = useState({ toLocation: '', toCompactor: '', toRack: '', toShelf: '' });

  useEffect(() => {
    Promise.allSettled([
      api.masters.locations.list({ take: 2000 }),
      api.masters.compactors.list({ take: 2000 }),
      api.masters.racks.list({ take: 2000 }),
      api.masters.shelves.list({ take: 2000 })
    ]).then(([locsRes, compsRes, racksRes, shelvesRes]) => {
      const toOpts = (res, codeKey, nameKey) => {
        const rows = res.status === 'fulfilled' ? res.value : [];
        const data = Array.isArray(rows) ? rows : (rows?.data ?? []);
        return data.map(r => ({ value: r[codeKey] ?? r[codeKey.charAt(0).toUpperCase() + codeKey.slice(1)], label: r[nameKey] ?? r[nameKey.charAt(0).toUpperCase() + nameKey.slice(1)] }));
      };
      setLookups({
        locations: toOpts(locsRes, 'locationCode', 'locationName'),
        compactors: toOpts(compsRes, 'compactorCode', 'compactorName'),
        racks: toOpts(racksRes, 'rackCode', 'rackName'),
        shelves: toOpts(shelvesRes, 'shelfCode', 'shelfName')
      });
    });
  }, []);

  const handleSearch = async () => {
    try {
      setErrorMsg('');
      const rows = await api.circulation.search({ armyNumber: searchParams.armyNo, location: searchParams.location, take: 1 });
      const file = Array.isArray(rows) ? rows[0] : null;
      if (!file) {
        setFileDetails(null);
        setErrorMsg('No file found for selected criteria.');
        return;
      }

      setFileDetails({
        armyNumber: file.armyNumber ?? file.ArmyNumber,
        srName: file.srName ?? file.SrName,
        currentLocation: file.locationCode ?? file.LocationCode,
        currentHolder: file.handledBy ?? file.HandledBy ?? '-',
        rfid: file.rfidTagId ?? file.RfidTagId ?? '-',
        status: file.status ?? file.Status ?? '-'
      });
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to fetch file details.');
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    try {
      setErrorMsg('');
      await api.circulation.transfer({
        ArmyNumber: fileDetails.armyNumber,
        FromLocation: fileDetails.currentLocation,
        ToLocation: formData.get('toLocation'),
        ToCompactor: formData.get('toCompactor') || null,
        ToRack: formData.get('toRack') || null,
        ToShelf: formData.get('toShelf') || null,
        HandledBy: formData.get('authorizedBy') || 'system',
        Remarks: formData.get('remarks') || null
      });
      setSuccessMsg('File transferred successfully.');
      setTimeout(() => {
        setSuccessMsg('');
        setFileDetails(null);
      }, 3000);
    } catch (error) {
      setErrorMsg(error?.response?.data?.message || 'Unable to transfer file.');
    }
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'Circulation Management', link: '#' }, { label: 'Transfer Location' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-arrow-left-right me-2"></i> Transfer Location</h4>
      </div>

      {successMsg && (
        <div className="alert alert-success alert-dismissible fade show rounded-0 border-start border-4 border-success">
          <i className="bi bi-check-circle-fill me-2"></i> {successMsg}
        </div>
      )}

      {errorMsg && (
        <div className="alert alert-danger rounded-0 border-start border-4 border-danger">
          <i className="bi bi-exclamation-circle-fill me-2"></i> {errorMsg}
        </div>
      )}

      {/* SEARCH SECTION */}
      <div className="card rounded-0 border-0 shadow-sm mb-4">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-search me-2"></i> Search File to Transfer</div>
        <div className="card-body bg-light">
          <div className="row align-items-end">
            <div className="col-md-4">
              <label className="form-label fw-bold small">Army Number <span className="text-danger">*</span></label>
              <input type="text" className="form-control rounded-0" placeholder="e.g. AR-1003" onChange={(e) => setSearchParams({...searchParams, armyNo: e.target.value})} />
            </div>
            <div className="col-md-3 d-flex gap-2">
              <button className="btn btn-primary rounded-0 w-100" onClick={handleSearch}><i className="bi bi-search me-2"></i> Get File</button>
              <button className="btn btn-outline-secondary rounded-0 w-100" onClick={() => setFileDetails(null)}>Clear</button>
            </div>
          </div>
        </div>
      </div>

      {fileDetails && (
        <form onSubmit={handleTransfer}>
          <div className="row">
            {/* CURRENT FILE INFO */}
            <div className="col-md-4 mb-4">
              <div className="card rounded-0 border-0 shadow-sm h-100 border-top border-4 border-primary">
                <div className="card-header bg-white fw-bold py-3"><i className="bi bi-info-circle-fill text-primary me-2"></i> Current File Details</div>
                <div className="card-body bg-light">
                  <div className="row">
                    <div className="col-12 mb-3"><small className="text-muted d-block text-uppercase">Army Number</small> <strong>{fileDetails.armyNumber}</strong></div>
                    <div className="col-12 mb-3"><small className="text-muted d-block text-uppercase">SR Name</small> <strong>{fileDetails.srName}</strong></div>
                    <div className="col-12 mb-3"><small className="text-muted d-block text-uppercase">Current Location</small> <strong>{fileDetails.currentLocation}</strong></div>
                    <div className="col-12 mb-3"><small className="text-muted d-block text-uppercase">Current Holder</small> <strong>{fileDetails.currentHolder}</strong></div>
                    <div className="col-12 mb-3"><small className="text-muted d-block text-uppercase">RFID Tag ID</small> <span className="font-monospace">{fileDetails.rfid}</span></div>
                  </div>
                </div>
              </div>
            </div>

            {/* TRANSFER DETAILS */}
            <div className="col-md-8 mb-4">
              <div className="card rounded-0 border-0 shadow-sm mb-4">
                <div className="card-header bg-white fw-bold py-3"><i className="bi bi-truck me-2"></i> Transfer Information</div>
                <div className="card-body bg-light">
                  <div className="row mb-3">
                    <div className="col-md-4">
                      <label className="form-label fw-bold small">Transfer To Location <span className="text-danger">*</span></label>
                      <SearchableSelect
                        value={transferFields.toLocation}
                        options={lookups.locations}
                        placeholder="Select Target Location"
                        required
                        onChange={(val) => setTransferFields(p => ({ ...p, toLocation: val }))}
                      />
                      <input type="hidden" name="toLocation" value={transferFields.toLocation} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-bold small">Transfer To Compactor</label>
                      <SearchableSelect
                        value={transferFields.toCompactor}
                        options={lookups.compactors}
                        placeholder="Select Compactor"
                        onChange={(val) => setTransferFields(p => ({ ...p, toCompactor: val }))}
                      />
                      <input type="hidden" name="toCompactor" value={transferFields.toCompactor} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-bold small">Transfer To Rack</label>
                      <SearchableSelect
                        value={transferFields.toRack}
                        options={lookups.racks}
                        placeholder="Select Rack"
                        onChange={(val) => setTransferFields(p => ({ ...p, toRack: val }))}
                      />
                      <input type="hidden" name="toRack" value={transferFields.toRack} />
                    </div>
                  </div>
                  <div className="row mb-3">
                    <div className="col-md-4">
                      <label className="form-label fw-bold small">Transfer To Shelf</label>
                      <SearchableSelect
                        value={transferFields.toShelf}
                        options={lookups.shelves}
                        placeholder="Select Shelf"
                        onChange={(val) => setTransferFields(p => ({ ...p, toShelf: val }))}
                      />
                      <input type="hidden" name="toShelf" value={transferFields.toShelf} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-bold small">Transfer Date</label>
                      <input type="date" className="form-control rounded-0 bg-secondary-subtle" defaultValue={toLocalDateInputValue()} readOnly />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-bold small">Remarks</label>
                      <input type="text" className="form-control rounded-0" name="remarks" />
                    </div>
                  </div>
                </div>
              </div>

              {/* AUTHENTICATION */}
              <div className="card rounded-0 border-0 shadow-sm border-start border-4 border-danger">
                <div className="card-header bg-white fw-bold py-3"><i className="bi bi-shield-lock-fill text-danger me-2"></i> Secure Authentication (Authorizer)</div>
                <div className="card-body bg-light">
                  <div className="row align-items-end">
                    <div className="col-md-4">
                      <label className="form-label fw-bold small">Employee Army Number <span className="text-danger">*</span></label>
                      <input type="text" className="form-control rounded-0" name="authorizedBy" required />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-bold small">Password <span className="text-danger">*</span></label>
                      <input type="password" className="form-control rounded-0" required />
                    </div>
                    <div className="col-md-4 d-flex gap-2">
                      <button type="submit" className="btn btn-primary rounded-0 w-100 fw-bold"><i className="bi bi-check2-circle me-2"></i> Transfer Location</button>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </form>
      )}
    </>
  );
}
