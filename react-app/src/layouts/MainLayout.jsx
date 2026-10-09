import React, { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';

import Header from '../components/Header';
import MainNav from '../components/MainNav';
import SubSidebar from '../components/SubSidebar';
import UnauthorizedMovementPopup from '../components/UnauthorizedMovementPopup';
import { api } from '../services/api';

function MainLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const location = useLocation();

  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  useEffect(() => {
    api.activity.track({
      Action: 'UI_NAVIGATION',
      Path: location.pathname,
      Details: `Visited ${location.pathname}`
    }).catch(() => {
      // Silent fail: route rendering should never depend on telemetry.
    });
  }, [location.pathname]);

  return (
    <div className="d-flex flex-column min-vh-100 position-relative overflow-hidden" style={{ backgroundColor: 'var(--body-bg)' }}>
      <UnauthorizedMovementPopup />
      
      {/* FULL SCREEN Global Background Decorators - Indian Flag Theme (Made Subtle) */}
      <div className="position-absolute w-100 h-100 top-0 start-0" style={{ 
        background: 'linear-gradient(135deg, rgba(255,153,51,0.06) 0%, transparent 50%, rgba(19,136,8,0.06) 100%)',
        zIndex: 0, 
        pointerEvents: 'none' 
      }}></div>
      
      {/* Massive glowing blobs to cover the whole screen (Made Subtle) */}
      <div className="position-absolute rounded-circle" style={{ backgroundColor: '#FF9933', width: '150vw', height: '150vh', top: '-75vh', left: '-50vw', filter: 'blur(150px)', opacity: 0.08, zIndex: 0, pointerEvents: 'none' }}></div>
      <div className="position-absolute rounded-circle" style={{ backgroundColor: '#138808', width: '150vw', height: '150vh', bottom: '-75vh', right: '-50vw', filter: 'blur(150px)', opacity: 0.08, zIndex: 0, pointerEvents: 'none' }}></div>

      <div className="position-relative" style={{ zIndex: 1 }}>
        <Header toggleSidebar={toggleSidebar} />
      </div>
      <MainNav />
      <div className="d-flex flex-grow-1 position-relative" style={{ zIndex: 1 }}>
        <SubSidebar />
        <main className="content flex-grow-1 p-3" style={{ backgroundColor: 'transparent' }}>
          <Outlet />
        </main>
      </div>

      {/* FIXED Global Project Signature - Always visible on every screen without a container */}
      <div 
        className="position-fixed w-100 text-center" 
        style={{ 
          bottom: '6px', 
          left: '0',
          zIndex: 9999, 
          fontSize: '9px', 
          color: 'var(--text-muted)',
          pointerEvents: 'none',
          fontWeight: '500',
          letterSpacing: '1.2px',
          opacity: 0.8,
          textTransform: 'uppercase'
        }}
      >
        Designed, Developed & Maintained By <span style={{ fontWeight: '700', color: 'var(--primary-color)' }}>Daphne Systems Private Limited</span>
      </div>
    </div>
  );
}

export default MainLayout;
