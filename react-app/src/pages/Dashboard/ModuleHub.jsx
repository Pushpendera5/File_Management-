import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { canAccessPath, hasAnyPathPermission } from '../../utils/permissions';
import { api } from '../../services/api';

export default function ModuleHub() {
  const navigate = useNavigate();
  const [photo, setPhoto] = useState('');
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const defaultQuote = "🇮🇳 SERVICE BEFORE SELF • VALOUR AND HONOR • THE SAFETY, HONOUR AND WELFARE OF YOUR COUNTRY COME FIRST, ALWAYS AND EVERY TIME • EITHER I WILL COME BACK AFTER HOISTING THE TRICOLOUR, OR I WILL COME BACK WRAPPED IN IT, BUT I WILL BE BACK FOR SURE • SOME GOALS ARE SO WORTHY, IT IS GLORIOUS EVEN TO FAIL";
  const [quoteText, setQuoteText] = useState(defaultQuote);
  const [quoteDraft, setQuoteDraft] = useState(defaultQuote);
  const [showQuoteEditor, setShowQuoteEditor] = useState(false);

  const MODULE_CARD_DEFS = [
    { label: 'Dashboard', candidates: ['/dashboard'], icon: 'bi-speedometer2' },
    { label: 'Master Management', candidates: ['/master/department', '/master/location', '/master/compactor', '/master/rack', '/master/shelf', '/master/rank'], icon: 'bi-database-gear' },
    { label: 'File Management', candidates: ['/file-management/add-file', '/file-management/modify-file', '/file-management/view-files', '/circulation/file-movement'], icon: 'bi-folder2-open' },
    { label: 'Circulation', candidates: ['/circulation/file-movement', '/circulation/issue-file', '/circulation/deposit-file', '/circulation/transfer-file', '/circulation/transfer-location', '/circulation/history', '/circulation/file-renewal', '/circulation/file-destruction'], icon: 'bi-arrow-left-right' },
    { label: 'RFID', candidates: ['/rfid/dashboard', '/rfid/reader-master', '/rfid/reader-monitoring', '/rfid/reader-status', '/rfid/health-monitoring', '/rfid/communication-logs', '/rfid/read-events', '/rfid/device-diagnostics'], icon: 'bi-broadcast-pin' },
    { label: 'Security', candidates: ['/security/unauthorized-movement-log'], icon: 'bi-shield-check' },
    { label: 'User Activity', candidates: ['/security/user-activity-tracker'], icon: 'bi-person-lines-fill' },
    { label: 'Reports', candidates: ['/reports/file-report', '/reports/tagging-report', '/reports/issue-deposit-report', '/reports/user-master-report', '/reports/individual-file-issue-report', '/reports/destroyed-files-report', '/reports/unauthorized-movement-report', '/reports/file-renewal-report', '/reports/employee-activity-report'], icon: 'bi-file-earmark-bar-graph' },
    { label: 'Users', candidates: ['/user-management/view-user', '/user-management/add-user', '/user-management/role-master', '/user-management/role-permissions'], icon: 'bi-people' }
  ];

  const moduleCards = useMemo(
    () => MODULE_CARD_DEFS.map((mod) => {
      const allowedPath = mod.candidates.find((candidate) => canAccessPath(candidate));
      if (!allowedPath) return null;
      return {
        label: mod.label,
        path: allowedPath,
        icon: mod.icon
      };
    }).filter(Boolean),
    []
  );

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

  React.useEffect(() => {
    let mounted = true;

    const loadPortrait = async () => {
      try {
        const data = await api.hub.commanderPortrait();
        if (!mounted) return;

        const imageUrl = String(data?.imageUrl ?? '').trim();
        setPhoto(imageUrl);
      } catch {
        if (!mounted) return;
        setPhoto('');
      }
    };

    loadPortrait();
    return () => {
      mounted = false;
    };
  }, []);

  React.useEffect(() => {
    let mounted = true;

    const loadQuote = async () => {
      try {
        const data = await api.hub.globalQuote();
        if (!mounted) return;

        const quote = String(data?.quoteText || '').trim();
        if (!quote) return;

        setQuoteText(quote);
        setQuoteDraft(quote);
      } catch {
        // Keep local default quote when API is unavailable.
      }
    };

    loadQuote();
    return () => {
      mounted = false;
    };
  }, []);

  const handlePhotoUpload = async (e) => {
    if (!isSuperAdmin) return;

    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Data = reader.result;
        try {
          setPhotoError('');
          await api.hub.updateCommanderPortrait({
            ImageUrl: base64Data,
            Caption: 'Global commander portrait'
          });

          setPhoto(String(base64Data || ''));
        } catch (error) {
          const message = error?.response?.data?.message || 'Photo upload failed. Please try a smaller image or retry.';
          setPhotoError(message);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemovePhoto = async () => {
    if (!isSuperAdmin) return;

    try {
      setPhotoError('');
      await api.hub.clearCommanderPortrait();
      setPhoto('');
    } catch (error) {
      const message = error?.response?.data?.message || 'Unable to remove portrait right now.';
      setPhotoError(message);
    }
  };

  const handleSaveQuote = async () => {
    if (!isSuperAdmin) return;

    const next = String(quoteDraft || '').trim();
    if (!next) return;

    try {
      setPhotoError('');
      await api.hub.updateGlobalQuote({ QuoteText: next });
      setQuoteText(next);
      setQuoteDraft(next);
      setShowQuoteEditor(false);
    } catch (error) {
      const message = error?.response?.data?.message || 'Unable to update global quote right now.';
      setPhotoError(message);
    }
  };

  const handleResetQuote = async () => {
    if (!isSuperAdmin) return;

    try {
      setPhotoError('');
      await api.hub.updateGlobalQuote({ QuoteText: defaultQuote });
      setQuoteText(defaultQuote);
      setQuoteDraft(defaultQuote);
      setShowQuoteEditor(false);
    } catch (error) {
      const message = error?.response?.data?.message || 'Unable to reset global quote right now.';
      setPhotoError(message);
    }
  };

  return (
    <div
      className="d-flex flex-column"
      style={{
        height: 'calc(100vh - 120px)',
        overflow: 'hidden',
        position: 'relative',
        marginTop: '-1rem',
        marginLeft: '-1rem',
        marginRight: '-1rem',
        width: 'calc(100% + 2rem)'
      }}
    >

      {/* CSS Styles */}
      <style>{`
        @keyframes marqueeScrollRTL {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .marquee-runner {
          animation: marqueeScrollRTL 55s linear infinite;
        }
        .upload-hover-overlay {
          background: rgba(0, 0, 0, 0.65);
          opacity: 0;
          transition: all 0.3s ease;
        }
        .upload-hover-overlay:hover {
          opacity: 1;
        }
        .module-card {
          background: linear-gradient(90deg, rgba(255,153,51,0.08) 0%, rgba(255,255,255,0.5) 50%, rgba(19,136,8,0.08) 100%);
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          min-height: 100px;
          color: #0f172a;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          position: relative;
          overflow: hidden;
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
          padding: 16px 8px !important;
        }
        .module-card:hover {
          transform: translateY(-8px) scale(1.05);
          box-shadow: 0 20px 40px rgba(15, 23, 42, 0.16);
          border-color: var(--module-color);
        }
        .module-photo {
          display: none;
        }
        .module-icon {
          width: 56px;
          height: 56px;
          border-radius: 14px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, var(--module-color-light) 0%, var(--module-color-lighter) 100%);
          color: var(--module-color);
          font-size: 28px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.08);
          transition: all 0.3s ease;
        }
        .module-card:hover .module-icon {
          transform: scale(1.15) rotate(8deg);
          box-shadow: 0 8px 20px rgba(0,0,0,0.12);
        }
        .module-label {
          font-size: 12px;
          font-weight: 800;
          line-height: 1.2;
          letter-spacing: 0.4px;
          text-transform: uppercase;
          color: #0f172a;
          transition: all 0.3s ease;
        }
        .module-card:hover .module-label {
          color: var(--module-color);
        }
      `}</style>

      {/* TOP: Marquee Ticker — pinned at top, always visible */}
      <div
        className="overflow-hidden py-3 flex-shrink-0"
        style={{
          background: 'linear-gradient(90deg, rgba(255,153,51,0.15) 0%, rgba(255,255,255,0.06) 50%, rgba(19,136,8,0.15) 100%)',
          borderBottom: '1px solid rgba(255,255,255,0.15)',
          position: 'relative',
          zIndex: 10
        }}
      >
        <div className="marquee-runner" style={{ display: 'flex', width: 'max-content' }}>
          <span style={{ whiteSpace: 'nowrap', fontSize: '16px', fontWeight: '700', color: 'var(--text-main)', letterSpacing: '2px', textTransform: 'uppercase', paddingRight: '6rem' }}>
            {quoteText}
          </span>
          <span style={{ whiteSpace: 'nowrap', fontSize: '16px', fontWeight: '700', color: 'var(--text-main)', letterSpacing: '2px', textTransform: 'uppercase', paddingRight: '6rem' }}>
            {quoteText}
          </span>
        </div>
        {isSuperAdmin && (
          <button
            type="button"
            className="btn btn-sm btn-outline-primary position-absolute"
            style={{ right: '12px', top: '50%', transform: 'translateY(-50%)', zIndex: 20 }}
            onClick={() => setShowQuoteEditor((prev) => !prev)}
          >
            <i className="bi bi-pencil-square me-1"></i> Edit Quote
          </button>
        )}
      </div>

      {isSuperAdmin && showQuoteEditor && (
        <div className="p-3 border-bottom" style={{ background: 'rgba(15, 23, 42, 0.05)' }}>
          <label className="form-label fw-bold mb-2">Hub Quotation Text (Animation Marquee)</label>
          <textarea
            className="form-control"
            rows={3}
            value={quoteDraft}
            onChange={(e) => setQuoteDraft(e.target.value)}
            placeholder="Enter quotation text..."
          />
          <div className="d-flex gap-2 mt-2 justify-content-end">
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setShowQuoteEditor(false)}>Cancel</button>
            <button type="button" className="btn btn-sm btn-outline-danger" onClick={handleResetQuote}>Reset Default</button>
            <button type="button" className="btn btn-sm btn-primary" onClick={handleSaveQuote} disabled={!String(quoteDraft || '').trim()}>Save Quote</button>
          </div>
        </div>
      )}

      {photoError && (
        <div className="px-3 pt-2">
          <div className="alert alert-danger py-2 mb-2" role="alert">
            {photoError}
          </div>
        </div>
      )}

      <div className="d-flex flex-grow-1" style={{ minHeight: 0 }}>
        <div
          className="p-3"
          style={{ width: '50%', borderRight: '1px solid rgba(255,255,255,0.12)', background: 'rgba(15, 23, 42, 0.04)', overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center' }}
        >
          <div className="d-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', maxWidth: '480px', width: '100%' }}>
            {moduleCards.map((mod, idx) => {
              const colors = [
                { main: '#3b82f6', light: '#dbeafe', lighter: '#eff6ff' },  // Dashboard - Blue
                { main: '#f59e0b', light: '#fef3c7', lighter: '#fffbeb' },  // Master - Amber
                { main: '#ef4444', light: '#fee2e2', lighter: '#fef2f2' },  // Files - Red
                { main: '#10b981', light: '#d1fae5', lighter: '#ecfdf5' },  // Circulation - Emerald
                { main: '#8b5cf6', light: '#ede9fe', lighter: '#faf5ff' },  // RFID - Purple
                { main: '#ec4899', light: '#fce7f3', lighter: '#fdf2f8' },  // Security - Pink
                { main: '#06b6d4', light: '#cffafe', lighter: '#ecf0f1' },  // Reports - Cyan
                { main: '#6366f1', light: '#e0e7ff', lighter: '#f0f4ff' }   // Users - Indigo
              ];
              const color = colors[idx % colors.length];
              return (
                <button
                  key={mod.path}
                  type="button"
                  className="btn text-start module-card"
                  onClick={() => navigate(mod.path)}
                  style={{ 
                    color: '#0f172a',
                    '--module-color': color.main,
                    '--module-color-light': color.light,
                    '--module-color-lighter': color.lighter
                  }}
                >
                  <div className="d-flex flex-column gap-2 align-items-center text-center">
                    <div className="module-icon">
                      <i className={`bi ${mod.icon}`}></i>
                    </div>
                    <span className="module-label">{mod.label}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className="position-relative overflow-hidden d-flex justify-content-center align-items-center flex-grow-1"
          style={{
            width: '50%',
            backgroundColor: photo ? 'transparent' : 'rgba(0, 0, 0, 0.06)',
            transition: 'all 0.3s ease',
            padding: '0 8px'
          }}
        >
          {photo ? (
            <>
              <img
                src={photo}
                alt="Commander Portrait"
                style={{ width: '100%', height: '100%', objectFit: 'fill', borderRadius: '8px' }}
              />
              {isSuperAdmin && (
                <div
                  className="position-absolute top-0 start-0 w-100 h-100 d-flex flex-column justify-content-center align-items-center gap-2 upload-hover-overlay"
                  style={{ cursor: 'pointer' }}
                  onClick={() => document.getElementById('commanderPhotoInput').click()}
                >
                  <i className="bi bi-camera-fill text-white fs-1"></i>
                  <span className="text-white fw-bold">Update Photo</span>
                </div>
              )}
            </>
          ) : (
            <div
              className="d-flex flex-column justify-content-center align-items-center p-4 text-center"
              style={{ cursor: isSuperAdmin ? 'pointer' : 'default' }}
              onClick={() => {
                if (isSuperAdmin) document.getElementById('commanderPhotoInput').click();
              }}
            >
              <div
                className="mb-3 rounded-circle d-flex align-items-center justify-content-center"
                style={{
                  width: '70px', height: '70px',
                  background: 'linear-gradient(135deg, rgba(255,153,51,0.1) 0%, rgba(19,136,8,0.1) 100%)',
                  border: '1px solid rgba(255,255,255,0.15)'
                }}
              >
                <i className="bi bi-person-bounding-box fs-1 text-warning"></i>
              </div>
              <h5 className="fw-bold mb-2" style={{ color: 'var(--text-main)' }}>Commander Portrait</h5>
              {isSuperAdmin ? (
                <button className="btn btn-outline-warning btn-sm px-4 py-2 fw-bold" style={{ borderRadius: '20px' }}>
                  <i className="bi bi-upload me-2"></i> Select Photo
                </button>
              ) : (
                <small className="text-muted">No portrait uploaded by Super Admin yet.</small>
              )}
            </div>
          )}

          {isSuperAdmin && (
            <input type="file" id="commanderPhotoInput" accept="image/*" onChange={handlePhotoUpload} style={{ display: 'none' }} />
          )}

          {photo && isSuperAdmin && (
            <div className="position-absolute bottom-0 start-0 w-100 d-flex justify-content-center py-2" style={{ background: 'rgba(15, 23, 42, 0.25)' }}>
              <button className="btn btn-sm btn-outline-light px-3 fw-bold" onClick={handleRemovePhoto} style={{ borderRadius: '20px' }}>
                <i className="bi bi-trash3 me-1"></i> Remove Photo
              </button>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
