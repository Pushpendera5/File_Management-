import React from 'react';
import { Link } from 'react-router-dom';

function AddFile() {
  return (
    <>
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item"><Link to="/">Home</Link></li>
          <li className="breadcrumb-item"><a href="#">File Management</a></li>
          <li className="breadcrumb-item active" aria-current="page">Add File</li>
        </ol>
      </nav>

      <div className="page-title-box">
        <h4>Register New File</h4>
      </div>

      <div className="row">
        <div className="col-md-8 mx-auto">
          <div className="card">
            <div className="card-header bg-primary text-white">
              <i className="fas fa-file-medical"></i> File Details Entry
            </div>
            <div className="card-body">
              <form>
                <div className="row mb-3">
                  <div className="col-md-6">
                    <label className="form-label fw-bold">Army Number <span className="text-danger">*</span></label>
                    <input type="text" className="form-control" placeholder="Enter Army No." required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-bold">Rank <span className="text-danger">*</span></label>
                    <select className="form-select" required>
                      <option value="">Select Rank</option>
                      <option>Gen</option>
                      <option>Lt Gen</option>
                      <option>Maj Gen</option>
                      <option>Brig</option>
                      <option>Col</option>
                      <option>Lt Col</option>
                      <option>Maj</option>
                      <option>Capt</option>
                      <option>Lt</option>
                      <option>Sub</option>
                    </select>
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label fw-bold">Service Record Name <span className="text-danger">*</span></label>
                  <input type="text" className="form-control" placeholder="Full Name of Personnel" required />
                </div>

                <div className="row mb-3">
                  <div className="col-md-4">
                    <label className="form-label fw-bold">Category</label>
                    <select className="form-select">
                      <option>Medical</option>
                      <option>Service Record</option>
                      <option>Disciplinary</option>
                    </select>
                  </div>
                  <div className="col-md-8">
                    <label className="form-label fw-bold">File Creation Date</label>
                    <input type="date" className="form-control" />
                  </div>
                </div>

                <hr />
                <h6 className="text-primary mb-3">Initial Storage Assignment</h6>
                <div className="row mb-3">
                  <div className="col-md-4">
                    <label className="form-label fw-bold">Record Room</label>
                    <select className="form-select">
                      <option>Room A</option>
                      <option>Room B</option>
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold">Compactor / Rack</label>
                    <select className="form-select">
                      <option>Rack A</option>
                      <option>Rack B</option>
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-bold">Shelf Level</label>
                    <select className="form-select">
                      <option>Shelf 1</option>
                      <option>Shelf 2</option>
                      <option>Shelf 3</option>
                    </select>
                  </div>
                </div>

                <div className="d-flex justify-content-between mt-4">
                  <button type="reset" className="btn btn-outline-secondary">Clear Form</button>
                  <button type="button" className="btn btn-success"><i className="fas fa-save"></i> Save & Proceed to Tagging</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default AddFile;
