import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import CompanyLogo from "../assets/images/company's logo.jpeg";
import ArmyLogo from "../assets/images/army's logo.jpeg";

function Header() {
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'light');
    localStorage.setItem('theme', 'light');
  }, []);

  const handleLogoClick = () => {
    navigate('/hub');
  };

  return (
    <header className="top-header position-relative" style={{ zIndex: 1030, background: '#ffffff' }}>
      <div className="header-banner">
        <div className="header-banner-side header-banner-left" style={{ cursor: 'pointer' }} onClick={handleLogoClick}>
          <img src={CompanyLogo} alt="Company Logo" className="header-logo" style={{ cursor: 'pointer' }} />
        </div>

        <div className="header-banner-center">
          <div className="header-title">RFID File Tracking System</div>
        </div>

        <div className="header-banner-side header-banner-right">
          <img src={ArmyLogo} alt="Army Logo" className="header-emblem" />
        </div>
      </div>
    </header>
  );
}

export default Header;
