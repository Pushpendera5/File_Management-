import React, { useState } from 'react';
import Breadcrumb from '../../components/Breadcrumb';

export default function DashboardImage() {
  const [image, setImage] = useState(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem('ftims_user');
      const user = raw ? JSON.parse(raw) : null;
      const role = String(user?.roleName ?? user?.RoleName ?? user?.userType ?? user?.UserType ?? '').toLowerCase().trim();
      setIsSuperAdmin(role === 'super admin' || role === 'superadmin');
    } catch {
      setIsSuperAdmin(false);
    }
  }, []);

  const handleImageChange = (e) => {
    if (!isSuperAdmin) return;
    if (e.target.files && e.target.files[0]) {
      setImage(URL.createObjectURL(e.target.files[0]));
    }
  };

  const removeImage = () => {
    if (!isSuperAdmin) return;
    setImage(null);
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'Settings', link: '#' }, { label: 'Dashboard Image' }]} />
      <div className="page-title-box mb-4">
        <h4><i className="bi bi-image me-2"></i> Dashboard Image Management</h4>
      </div>

      <div className="card rounded-0 border-0 shadow-sm">
        <div className="card-header bg-white fw-bold py-3"><i className="bi bi-card-image me-2"></i> Manage Banner</div>
        <div className="card-body bg-light p-4 text-center">
          {!isSuperAdmin && (
            <div className="alert alert-warning text-start" role="alert">
              Only Super Admin can change dashboard image and animation settings.
            </div>
          )}
          <div className="mb-4">
            {image ? (
              <img src={image} alt="Dashboard Banner Preview" className="img-fluid border border-2 shadow-sm" style={{ maxHeight: '300px', objectFit: 'cover' }} />
            ) : (
              <div className="border border-2 border-dashed p-5 text-muted bg-white d-flex flex-column align-items-center justify-content-center" style={{ minHeight: '300px' }}>
                <i className="bi bi-cloud-arrow-up display-1 mb-3"></i>
                <h5>No Image Selected</h5>
                <p>Upload a banner to display on the main dashboard.</p>
              </div>
            )}
          </div>
          
          <div className="d-flex justify-content-center gap-3">
            <div>
              <input type="file" id="bannerUpload" className="d-none" accept=".jpg,.jpeg,.png" onChange={handleImageChange} disabled={!isSuperAdmin} />
              <label htmlFor="bannerUpload" className={`btn btn-outline-primary rounded-0 px-4 fw-bold ${!isSuperAdmin ? 'disabled' : ''}`}>
                <i className="bi bi-upload me-2"></i> Select Image
              </label>
            </div>
            <button className="btn btn-outline-danger rounded-0 px-4" onClick={removeImage} disabled={!image || !isSuperAdmin}>
              <i className="bi bi-trash me-2"></i> Remove Image
            </button>
            <button className="btn btn-success rounded-0 px-5 fw-bold" disabled={!image || !isSuperAdmin}>
              <i className="bi bi-save me-2"></i> Save Changes
            </button>
          </div>
          <div className="mt-3 small text-muted">Supported formats: JPG, PNG, JPEG. Recommended ratio 16:9.</div>
        </div>
      </div>
    </>
  );
}
