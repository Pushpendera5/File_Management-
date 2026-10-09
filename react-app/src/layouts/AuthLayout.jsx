import React from 'react';
import { Outlet } from 'react-router-dom';

function AuthLayout() {
  return (
    <div className="auth-wrapper" style={{ minHeight: '100vh', display: 'flex' }}>
      <Outlet />
    </div>
  );
}

export default AuthLayout;
