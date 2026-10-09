import React from 'react';
import { Link } from 'react-router-dom';

function IssueFile() {
  return (
    <>
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item"><Link to="/">Home</Link></li>
          <li className="breadcrumb-item"><a href="#">Circulation</a></li>
          <li className="breadcrumb-item active" aria-current="page">Issue File</li>
        </ol>
      </nav>

      <div className="page-title-box">
        <h4>Issue File to Personnel</h4>
      </div>

      <div className="row">
        <div className="col-md-6 mx-auto">
          <div className="card">
            <div className="card-header bg-primary text-white">
              <i className="fas fa-share-square"></i> File Issue Processing
            </div>
            <div className="card-body">
              <div className="alert alert-info py-2" role="alert">
                <i className="fas fa-info-circle"></i> Scan the file's RFID tag or enter the Army Number to begin.
              </div>

              <div className="input-group mb-4">
                <input type="text" className="form-control form-control-lg" placeholder="Scan Tag EPC or Enter Army No." />
                <button className="btn btn-primary" type="button"><i className="fas fa-search"></i> Fetch Details</button>
              </div>

              <form className="border-top pt-3">
                <h6 className="text-primary mb-3">File Information</h6>
                <div className="row mb-2">
                  <div className="col-md-4 fw-bold">Army No:</div>
                  <div className="col-md-8">-</div>
                </div>
                <div className="row mb-2">
                  <div className="col-md-4 fw-bold">Name & Rank:</div>
                  <div className="col-md-8">-</div>
                </div>
                <div className="row mb-4">
                  <div className="col-md-4 fw-bold">Current Status:</div>
                  <div className="col-md-8">-</div>
                </div>

                <h6 className="text-primary mb-3 border-top pt-3">Issue Details</h6>
                <div className="mb-3">
                  <label className="form-label fw-bold">Issuing To (Personnel Name/ID) <span className="text-danger">*</span></label>
                  <input type="text" className="form-control" placeholder="Enter recipient details" />
                </div>
                <div className="row mb-3">
                  <div className="col-md-6">
                    <label className="form-label fw-bold">Issue Date <span className="text-danger">*</span></label>
                    <input type="date" className="form-control" value="" onChange={() => {}} />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-bold">Expected Return Date <span className="text-danger">*</span></label>
                    <input type="date" className="form-control" />
                  </div>
                </div>
                <div className="mb-4">
                  <label className="form-label fw-bold">Remarks</label>
                  <textarea className="form-control" rows="2"></textarea>
                </div>

                <div className="d-flex justify-content-between border-top pt-3">
                  <button type="button" className="btn btn-outline-secondary">Cancel</button>
                  <button type="button" className="btn btn-primary btn-lg"><i className="fas fa-check-circle"></i> Confirm Issue</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default IssueFile;
