import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';

export default function UnauthorizedMovementPopup() {
  const navigate = useNavigate();
  const [activeAlert, setActiveAlert] = useState(null);
  const seenAlertIdsRef = useRef(new Set());
  const isInitialLoadRef = useRef(true);

  const checkUnauthorizedMovements = async () => {
    try {
      const rows = await api.security.unauthorizedMovements.list({ take: 10 });
      const list = Array.isArray(rows) ? rows : (rows?.rows || []);

      if (isInitialLoadRef.current) {
        // Mark initial records as seen so historical records don't trigger popups on refresh
        list.forEach((row) => {
          const id = row.id ?? row.Id ?? `${row.epc ?? row.rfidTagId}-${row.dateTime ?? row.timestamp}`;
          if (id) seenAlertIdsRef.current.add(String(id));
        });
        isInitialLoadRef.current = false;
        return;
      }

      // Check for new unseen unauthorized movements
      for (const row of list) {
        const id = String(row.id ?? row.Id ?? `${row.epc ?? row.rfidTagId}-${row.dateTime ?? row.timestamp}`);

        if (id && !seenAlertIdsRef.current.has(id)) {
          seenAlertIdsRef.current.add(id);

          const srName = row.srName ?? row.SrName ?? row.fileName ?? row.FileName ?? 'Unknown File';
          const armyNumber = row.armyNumber ?? row.ArmyNumber ?? row.fileNumber ?? row.FileNumber ?? '';
          const locationName = row.locationName ?? row.LocationName ?? row.toLocation ?? row.ToLocation ?? row.locationCode ?? row.LocationCode ?? 'Unknown Location';

          setActiveAlert({
            id,
            srName,
            armyNumber,
            locationName,
            raw: row
          });
          break; // Display one alert popup at a time
        }
      }
    } catch {
      // Ignore transient network errors during background polling
    }
  };

  useEffect(() => {
    checkUnauthorizedMovements();

    // Poll every 3.5 seconds for live unauthorized movement events
    const interval = setInterval(checkUnauthorizedMovements, 3500);

    // Listen to live WebSocket alerts if available
    let socket = null;
    try {
      const base = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5263').replace(/^http/i, 'ws');
      socket = new WebSocket(`${base}/ws/alerts`);
      socket.onmessage = () => {
        checkUnauthorizedMovements();
      };
    } catch {
      // WebSocket optional fallback
    }

    return () => {
      clearInterval(interval);
      if (socket) socket.close();
    };
  }, []);

  // Auto-dismiss alert after 6 seconds so user is never blocked or interrupted
  useEffect(() => {
    if (!activeAlert) return;
    const timer = setTimeout(() => {
      setActiveAlert(null);
    }, 6000);
    return () => clearTimeout(timer);
  }, [activeAlert]);

  if (!activeAlert) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: '16px',
        right: '20px',
        zIndex: 10500,
        maxWidth: '430px',
        width: 'calc(100% - 40px)',
        pointerEvents: 'none',
        animation: 'slideInRight 0.35s cubic-bezier(0.16, 1, 0.3, 1)'
      }}
    >
      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(110%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
      `}</style>
      <div
        className="card shadow-lg border-0 border-start border-4 border-danger"
        style={{
          borderRadius: '12px',
          backgroundColor: '#ffffff',
          boxShadow: '0 10px 25px -5px rgba(220, 38, 38, 0.3), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
          pointerEvents: 'auto'
        }}
      >
        <div className="card-body p-3">
          <div className="d-flex align-items-center justify-content-between mb-2">
            <div className="d-flex align-items-center gap-2">
              <span
                className="badge bg-danger bg-opacity-10 text-danger p-0 d-flex align-items-center justify-content-center rounded-circle"
                style={{ width: '28px', height: '28px' }}
              >
                <i className="bi bi-shield-exclamation fs-6"></i>
              </span>
              <div>
                <h6
                  className="fw-bold text-danger m-0"
                  style={{ fontFamily: 'Rajdhani', fontSize: '15px', letterSpacing: '0.4px' }}
                >
                  UNAUTHORIZED MOVEMENT
                </h6>
                <span className="text-muted" style={{ fontSize: '11px' }}>Real-time Security Alert</span>
              </div>
            </div>
            <button
              type="button"
              className="btn-close"
              style={{ fontSize: '11px' }}
              onClick={() => setActiveAlert(null)}
              title="Dismiss"
            ></button>
          </div>

          <div
            className="p-2 rounded bg-light border border-light-subtle mb-2 text-start"
            style={{ fontSize: '12.5px' }}
          >
            <div className="fw-bold text-dark mb-1 text-truncate">
              File: <span className="text-danger fw-bolder">{activeAlert.srName}</span>
              {activeAlert.armyNumber && (
                <span className="badge bg-secondary ms-1 fw-normal" style={{ fontSize: '10px' }}>
                  {activeAlert.armyNumber}
                </span>
              )}
            </div>
            <div className="text-muted d-flex align-items-center gap-1" style={{ fontSize: '11.5px' }}>
              <span>Moving to:</span>
              <span className="fw-semibold text-dark text-truncate">{activeAlert.locationName}</span>
            </div>
          </div>

          <div className="d-flex justify-content-end gap-2 pt-1">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary py-1 px-3 fw-semibold"
              style={{ fontSize: '11.5px', borderRadius: '6px' }}
              onClick={() => setActiveAlert(null)}
            >
              Dismiss
            </button>
            <button
              type="button"
              className="btn btn-sm btn-danger py-1 px-3 fw-bold"
              style={{ fontSize: '11.5px', borderRadius: '6px' }}
              onClick={() => {
                setActiveAlert(null);
                navigate('/security/unauthorized-movement-log');
              }}
            >
              <i className="bi bi-shield-check me-1"></i> View Log
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
