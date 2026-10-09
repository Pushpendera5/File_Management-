import React from 'react';
import { Link } from 'react-router-dom';

function TagFile() {
  return (
    <>
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item"><Link to="/">Home</Link></li>
          <li className="breadcrumb-item"><a href="#">File Management</a></li>
          <li className="breadcrumb-item active" aria-current="page">Tag File</li>
        </ol>
      </nav>

      <div className="page-title-box">
        <h4>Map RFID Tag to File</h4>
      </div>

      <div className="row">
        {/* Left Side: Search File */}
        <div className="col-md-6">
          <div className="card h-100">
            <div className="card-header bg-primary text-white">
              <i className="fas fa-search"></i> Step 1: Search File
            </div>
            <div className="card-body">
              <div className="input-group mb-4">
                <input type="text" className="form-control" placeholder="Enter Army No. or File No." />
                <button className="btn btn-outline-primary" type="button"><i className="fas fa-search"></i> Search</button>
              </div>
              
              <div className="border p-3 bg-light rounded" style={{ borderRadius: '2px !important' }}>
                <h6 className="text-primary mb-3">Selected File Details</h6>
                <div className="row mb-2">
                  <div className="col-4 fw-bold">Army No:</div>
                  <div className="col-8">-</div>
                </div>
                <div className="row mb-2">
                  <div className="col-4 fw-bold">SR Name:</div>
                  <div className="col-8">-</div>
                </div>
                <div className="row mb-2">
                  <div className="col-4 fw-bold">Rank:</div>
                  <div className="col-8">-</div>
                </div>
                <div className="row mb-2">
                  <div className="col-4 fw-bold">Location:</div>
                  <div className="col-8">-</div>
                </div>
                <div className="row">
                  <div className="col-4 fw-bold">Status:</div>
                  <div className="col-8">-</div>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Right Side: Read RFID */}
        <div className="col-md-6">
          <div className="card h-100">
            <div className="card-header bg-success text-white">
              <i className="fas fa-wifi"></i> Step 2: Read & Map RFID
            </div>
            <div className="card-body d-flex flex-column justify-content-center align-items-center text-center">
              
              <i className="fas fa-microchip text-muted mb-3" style={{ fontSize: '4rem' }}></i>
              <h5 className="mb-4">Place Tag on Desktop Reader</h5>
              
              <button className="btn btn-lg btn-primary mb-4 w-75">
                <i className="fas fa-rss"></i> Read Tag EPC
              </button>

              <div className="w-100 px-4">
                <label className="form-label fw-bold text-start w-100">Detected EPC:</label>
                <input type="text" className="form-control text-center fs-5 text-success mb-4 fw-bold" value="" readOnly />
              </div>

              <button className="btn btn-success btn-lg w-75"><i className="fas fa-link"></i> Confirm Mapping</button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default TagFile;
