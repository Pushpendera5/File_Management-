import React from 'react';
import Breadcrumb from '../../components/Breadcrumb';

export default function ApplicationSettings() {
  return (
    <>
      <Breadcrumb items={[{ label: 'Settings', link: '#' }, { label: 'Application Settings' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-gear-fill me-2"></i> Application Settings</h4>
      </div>

      <div className="card rounded-0 border-0 shadow-sm">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-sliders me-2"></i> General Configuration</div>
        <div className="card-body bg-light p-4">
          <form>
            <div className="row g-4 mb-4">
              <div className="col-md-6">
                <label className="form-label fw-bold">Application Name</label>
                <input type="text" className="form-control rounded-0" defaultValue="RFID File Tracking " />
              </div>
              <div className="col-md-6">
                <label className="form-label fw-bold">Organization Name</label>
                <input type="text" className="form-control rounded-0" defaultValue="Defence Record Management Command" />
              </div>
              <div className="col-md-6">
                <label className="form-label fw-bold">Dashboard Title</label>
                <input type="text" className="form-control rounded-0" defaultValue="Army MIS Software - Headquarter View" />
              </div>
              <div className="col-md-6">
                <label className="form-label fw-bold">Footer Text</label>
                <input type="text" className="form-control rounded-0" defaultValue="© 2026 Defence Record Management Command. All Rights Reserved." />
              </div>
            </div>
            <div className="text-end border-top pt-3">
              <button type="button" className="btn btn-secondary rounded-0 me-2 px-4"><i className="bi bi-arrow-counterclockwise me-2"></i>Reset</button>
              <button type="button" className="btn btn-primary rounded-0 px-4 fw-bold"><i className="bi bi-save me-2"></i>Save Settings</button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
