import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { setStoredPermissions } from '../../utils/permissions';

const AUTH_SESSION_KEY = 'ftims_session_authenticated';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsAuthenticating(true);
    setError('');

    const form = new FormData(e.currentTarget);
    try {
      const result = await api.auth.login({
        username: form.get('username'),
        password: form.get('password')
      });

      if (!result || typeof result.token !== 'string' || !result.token.trim()) {
        throw new Error('AUTH_TOKEN_MISSING');
      }

      sessionStorage.setItem('ftims_token', result.token);
      localStorage.removeItem('ftims_token');
      localStorage.setItem('ftims_user', JSON.stringify(result.user));
      setStoredPermissions(result.permissions);
      sessionStorage.setItem(AUTH_SESSION_KEY, '1');

      const fromPath = typeof location.state?.from === 'string' ? location.state.from : '/hub';
      navigate(fromPath, { replace: true });
    } catch (err) {
      sessionStorage.removeItem(AUTH_SESSION_KEY);
      if (err?.response?.status === 401) {
        setError('Invalid username or password');
      } else if (err?.message === 'AUTH_TOKEN_MISSING') {
        setError('Login service misconfigured. Backend API URL is incorrect.');
      } else {
        setError('Login failed. Check backend and database.');
      }
    } finally {
      setIsAuthenticating(false);
    }
  };

  return (
    <div
      className="d-flex w-100 vh-100 align-items-center justify-content-center"
      style={{
        backgroundColor: '#e2e8f0',
        backgroundImage: 'radial-gradient(circle at 15% 50%, rgba(15, 45, 82, 0.05), transparent 25%), radial-gradient(circle at 85% 30%, rgba(85, 107, 47, 0.05), transparent 25%)',
        position: 'relative',
        overflow: 'hidden'
      }}
    >

      {/* Background Decorators - Indian Flag Theme */}
      <div className="position-absolute rounded-circle opacity-25" style={{ backgroundColor: '#FF9933', width: '600px', height: '600px', top: '-200px', left: '-200px', filter: 'blur(60px)' }}></div>
      <div className="position-absolute rounded-circle opacity-25" style={{ backgroundColor: '#138808', width: '500px', height: '500px', bottom: '-150px', right: '-150px', filter: 'blur(60px)' }}></div>

      {/* Floating Centered Card */}
      <div
        className="card shadow-lg border-0 d-flex flex-row overflow-hidden"
        style={{
          maxWidth: '900px',
          width: '95%',
          borderRadius: '1.5rem',
          minHeight: '500px',
          zIndex: 10
        }}
      >

        {/* Left Side of Card: Army Info Panel */}
        <div className="col-md-5 d-none d-md-flex flex-column position-relative text-white p-5"
          style={{ background: 'linear-gradient(135deg, #0F2D52 0%, #0a1c36 100%)' }}>

          <div className="position-absolute w-100 h-100 top-0 start-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.4) 1px, transparent 0)', backgroundSize: '20px 20px' }}></div>

          <div className="position-relative z-1 d-flex flex-column h-100">
            <div className="mb-4">
              <img
                src="https://upload.wikimedia.org/wikipedia/commons/5/55/Emblem_of_India.svg"
                alt="Emblem"
                style={{ height: '75px', filter: 'brightness(0) invert(1) drop-shadow(0px 2px 4px rgba(0,0,0,0.5))' }}
                onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'block'; }}
              />
              <i className="bi bi-shield-fill-check text-white" style={{ display: 'none', fontSize: '3rem' }}></i>

              <h3 className="fw-bold mb-0 text-uppercase text-white mt-3" style={{ letterSpacing: '2px' }}>Ministry of Defence</h3>
              <small className="text-white-50 text-uppercase fw-bold" style={{ letterSpacing: '3px', fontSize: '11px' }}>Government of India</small>
            </div>

            <div className="mt-auto mb-auto">
              <h2 className="fw-bold mb-3 text-white" style={{ lineHeight: '1.3' }}>Service Before Self.</h2>
              <div className="d-flex mb-4">
                <div style={{ width: '33%', height: '4px', backgroundColor: '#FF9933' }}></div>
                <div style={{ width: '34%', height: '4px', backgroundColor: '#FFFFFF' }}></div>
                <div style={{ width: '33%', height: '4px', backgroundColor: '#138808' }}></div>
              </div>
              <p className="text-white-50" style={{ lineHeight: '1.8', fontSize: '1rem' }}>
                Welcome to the File Tracking  (FMS).
                A highly secure, encrypted portal designed to maintain the integrity of mission-critical military records.
              </p>
            </div>

            <div>
              <small className="text-white-50"><i className="bi bi-shield-check text-success me-2"></i>Restricted Military Network</small>
            </div>
          </div>
        </div>

        {/* Right Side of Card: Login Form */}
        <div className="col-md-7 bg-white p-5 d-flex flex-column justify-content-center">

          <div className="mb-5">
            <h3 className="fw-bold text-dark mb-1">Welcome Back</h3>
            <p className="text-muted small">Sign in to your FMS account</p>
          </div>

          <form onSubmit={handleLogin}>
            {error && (
              <div className="alert alert-danger py-2 small">
                <i className="bi bi-exclamation-triangle me-2"></i>{error}
              </div>
            )}

            {/* Bootstrap Floating Labels for Modern Look */}
            <div className="form-floating mb-4">
              <input
                type="text"
                className="form-control"
                id="username"
                name="username"
                placeholder="Username / Email ID"
                required
                style={{ borderRadius: '0.75rem', backgroundColor: '#f8fafc', borderColor: '#e2e8f0', color: '#000' }}
              />
              <label htmlFor="username" className="text-muted"><i className="bi bi-envelope me-2"></i>Username / Email ID</label>
            </div>

            <div className="form-floating mb-4 position-relative">
              <input
                type={showPassword ? "text" : "password"}
                className="form-control"
                id="password"
                name="password"
                placeholder="Password"
                required
                style={{ borderRadius: '0.75rem', backgroundColor: '#f8fafc', borderColor: '#e2e8f0', paddingRight: '2.5rem', color: '#000' }}
              />
              <label htmlFor="password" className="text-muted"><i className="bi bi-key me-2"></i>Password</label>

              <span
                className="position-absolute top-50 translate-middle-y"
                style={{ right: '15px', cursor: 'pointer', zIndex: 10 }}
                onClick={() => setShowPassword(!showPassword)}
              >
                <i className={`bi bi-eye${showPassword ? '-slash' : ''} text-muted`}></i>
              </span>
            </div>

            <div className="d-flex justify-content-between align-items-center mb-5">
              <div className="form-check form-switch mb-0">
                <input className="form-check-input" type="checkbox" id="rememberMe" />
                <label className="form-check-label small fw-semibold text-muted" htmlFor="rememberMe">Remember Device</label>
              </div>
              <a href="#" className="text-primary text-decoration-none small fw-bold">Forgot Password?</a>
            </div>

            <button
              type="submit"
              className="btn btn-primary w-100 py-3 fw-bold text-uppercase shadow-sm d-flex justify-content-center align-items-center"
              style={{ borderRadius: '0.75rem', letterSpacing: '1px', background: 'linear-gradient(135deg, #0F2D52 0%, #1A3C6B 100%)', color: '#fff', border: 'none' }}
              disabled={isAuthenticating}
            >
              {isAuthenticating ? (
                <><span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span> Authenticating...</>
              ) : (
                <>Secure Login <i className="bi bi-arrow-right ms-2"></i></>
              )}
            </button>
          </form>

        </div>
      </div>

      {/* Global Project Signature */}
      <div className="position-absolute w-100 text-center" style={{ bottom: '15px', left: '0', zIndex: 10 }}>
        <small style={{ color: '#475569', fontSize: '12px', fontWeight: '500' }}>
          Designed, Developed & Maintained By <strong style={{ color: '#334155' }}>Daphne Systems Private Limited</strong>
        </small>
      </div>

    </div>
  );
}
