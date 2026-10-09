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

  if (!activeAlert) return null;

  return (
    <>
      <div 
        className="modal-backdrop fade show" 
        style={{ 
          backgroundColor: 'rgba(15, 23, 42, 0.65)', 
          backdropFilter: 'blur(4px)',
          zIndex: 10050 
        }}
      ></div>
      <div 
        className="modal fade show d-block" 
        tabIndex="-1" 
        style={{ zIndex: 10055 }}
      >
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content shadow-lg border-0 border-top border-4 border-danger" style={{ borderRadius: '16px', overflow: 'hidden' }}>
            <div className="modal-header bg-danger text-white py-3 px-4">
              <h5 className="modal-title fw-bold d-flex align-items-center gap-2" style={{ fontFamily: 'Rajdhani', fontSize: '20px', letterSpacing: '0.5px' }}>
                <i className="bi bi-shield-exclamation fs-4"></i> UNAUTHORIZED MOVEMENT DETECTED
              </h5>
              <button 
                type="button" 
                className="btn-close btn-close-white" 
                onClick={() => setActiveAlert(null)}
              ></button>
            </div>
            <div className="modal-body p-4 text-center">
              <div className="rounded-circle bg-danger bg-opacity-10 text-danger d-inline-flex align-items-center justify-content-center mb-3" style={{ width: '70px', height: '70px' }}>
                <i className="bi bi-exclamation-triangle-fill" style={{ fontSize: '2.4rem' }}></i>
              </div>

              <h5 className="fw-bold text-dark mb-3" style={{ fontSize: '17px' }}>
                Security Violation Alert!
              </h5>

              <div className="alert alert-danger border-0 bg-danger bg-opacity-10 text-danger-emphasis py-3 px-3 mb-4 rounded-3 text-start small">
                <p className="mb-1 fw-bold fs-6">
                  File <span className="text-danger fw-bolder">"{activeAlert.srName}"</span> {activeAlert.armyNumber ? `(Army No: ${activeAlert.armyNumber})` : ''} is moving to location <span className="text-danger fw-bolder">"{activeAlert.locationName}"</span>.
                </p>
                <div className="mt-2 pt-2 border-top border-danger border-opacity-25 text-muted" style={{ fontSize: '12px' }}>
                  This file is being moved without prior authorization or issue approval. Please investigate immediately.
                </div>
              </div>

              <div className="d-flex justify-content-center gap-2">
                <button 
                  type="button" 
                  className="btn btn-outline-secondary px-4 fw-bold"
                  onClick={() => setActiveAlert(null)}
                >
                  Dismiss
                </button>
                <button 
                  type="button" 
                  className="btn btn-danger px-4 fw-bold"
                  onClick={() => {
                    setActiveAlert(null);
                    navigate('/security/unauthorized-movement-log');
                  }}
                >
                  <i className="bi bi-shield-check me-2"></i> View Security Log
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
