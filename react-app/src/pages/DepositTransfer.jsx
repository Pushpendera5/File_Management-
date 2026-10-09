import React from 'react';
import { Link } from 'react-router-dom';

function DepositTransfer() {
  return (
    <>
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item"><Link to="/">Home</Link></li>
          <li className="breadcrumb-item"><a href="#">Circulation</a></li>
          <li className="breadcrumb-item active" aria-current="page">Deposit / Transfer</li>
        </ol>
      </nav>

      <div className="page-title-box">
        <h4>Deposit or Transfer Issued File</h4>
      </div>

      <div className="row">
        <div className="col-md-6 mx-auto">
          <div className="card">
            <div className="card-header bg-success text-white">
              <i className="fas fa-arrow-circle-down"></i> Process Deposit
            </div>
            <div className="card-body">
              
              <div className="input-group mb-4">
                <input type="text" className="form-control form-control-lg" placeholder="Scan Tag EPC to identify file" />
                <button className="btn btn-success" type="button"><i className="fas fa-wifi"></i> Scan</button>
              </div>

              <div className="border p-3 bg-light rounded mb-4" style={{ borderRadius: '2px !important' }}>
                <h6 className="text-primary mb-3">Currently Issued Details</h6>
                <div className="row mb-2">
                  <div className="col-4 fw-bold">Army No:</div>
                  <div className="col-8">-</div>
                </div>
                <div className="row mb-2">
                  <div className="col-4 fw-bold">Issued To:</div>
                  <div className="col-8">-</div>
                </div>
                <div className="row mb-2">
                  <div className="col-4 fw-bold">Issue Date:</div>
                  <div className="col-8">-</div>
                </div>
                <div className="row">
                  <div className="col-4 fw-bold">Assigned Loc:</div>
                  <div className="col-8">-</div>
                </div>
              </div>

              <form>
                <h6 className="text-primary mb-3">Action Details</h6>
                <div className="mb-3">
                  <label className="form-label fw-bold">Action Type <span className="text-danger">*</span></label>
                  <select className="form-select">
                    <option value="deposit">Deposit back to Record Room</option>
                    <option value="transfer">Transfer to another Personnel</option>
                  </select>
                </div>
                <div className="mb-3">
                  <label className="form-label fw-bold">Return Remarks</label>
                  <textarea className="form-control" rows="2" placeholder="Condition of file, etc."></textarea>
                </div>
                <div className="d-flex justify-content-between pt-3">
                  <button type="button" className="btn btn-outline-secondary">Clear</button>
                  <button type="button" className="btn btn-success btn-lg"><i className="fas fa-check-circle"></i> Complete Deposit</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default DepositTransfer;
