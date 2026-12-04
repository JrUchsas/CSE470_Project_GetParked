import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  LuHouse,
  LuCar,
  LuDoorOpen,
  LuClipboardList,
  LuSettings,
  LuLogOut,
  LuUser,
} from 'react-icons/lu';
import GetParkedLogo from '../assets/getparked-logo.png';
import ShareRequestNotification from './ShareRequestNotification';
import '../styles/Header.css';

const Header = ({ user, onLogout }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const isAdminRoute = location.pathname.startsWith('/admin');

  const handleToggleView = () => {
    if (!user || user.role !== 'admin') return;
    navigate(isAdminRoute ? '/' : '/admin');
  };

  const navigationItems = [
    { path: '/', label: 'Parking bays', icon: <LuHouse size={16} strokeWidth={1.5} /> },
    { path: '/vehicles', label: 'Vehicles', icon: <LuCar size={16} strokeWidth={1.5} /> },
    { path: '/entry-exit', label: 'Entry & exit', icon: <LuDoorOpen size={16} strokeWidth={1.5} /> },
    { path: '/reservation-history', label: 'History', icon: <LuClipboardList size={16} strokeWidth={1.5} /> },
  ];

  const isActivePath = (path) => location.pathname === path;

  return (
    <header className="modern-header">
      <div className="header-container">
        <div className="logo-section" onClick={() => navigate('/')}>
          <div className="logo-image-wrap">
            <img src={GetParkedLogo} alt="GetParked" className="logo-image" />
          </div>
          <div className="logo-content">
            <h1 className="logo-title">GetParked</h1>
            <p className="logo-subtitle">Smart parking system</p>
          </div>
        </div>

        {user && (
          <nav className="desktop-nav" aria-label="Primary">
            <div className="nav-items">
              {navigationItems.map((item) => (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className={`nav-item ${isActivePath(item.path) ? 'active' : ''}`}
                >
                  <span className="nav-icon">{item.icon}</span>
                  <span className="nav-label">{item.label}</span>
                </button>
              ))}
            </div>
          </nav>
        )}

        {user && (
          <div className="user-section">
            <div
              className="user-info"
              role="button"
              tabIndex={0}
              onClick={() => navigate('/profile')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate('/profile');
                }
              }}
              style={{ cursor: 'pointer' }}
              title="Open account & profile"
            >
              <div className="user-avatar">
                {(user.name || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="user-details">
                <div className="user-name-wrapper">
                  <span className="user-name">{user.name}</span>
                </div>
                <span className="user-role">{user.role}</span>
              </div>
            </div>

            <div className="user-actions">
              {user.role === 'admin' && (
                <button onClick={handleToggleView} className="header-action-btn admin-btn">
                  <LuSettings size={15} strokeWidth={1.5} />
                  <span>{isAdminRoute ? 'Driver view' : 'Admin view'}</span>
                </button>
              )}
              <button onClick={onLogout} className="header-action-btn logout-btn">
                <LuLogOut size={15} strokeWidth={1.5} />
                <span>Sign out</span>
              </button>
            </div>

            {!isAdminRoute && <ShareRequestNotification user={user} />}

            <button
              className="mobile-menu-toggle"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label="Toggle navigation menu"
            >
              <span className={`hamburger ${isMobileMenuOpen ? 'open' : ''}`}>
                <span></span>
                <span></span>
                <span></span>
              </span>
            </button>
          </div>
        )}
      </div>

      {user && (
        <div className={`mobile-nav ${isMobileMenuOpen ? 'open' : ''}`}>
          <div className="mobile-nav-items">
            {navigationItems.map((item) => (
              <button
                key={item.path}
                onClick={() => {
                  navigate(item.path);
                  setIsMobileMenuOpen(false);
                }}
                className={`mobile-nav-item ${isActivePath(item.path) ? 'active' : ''}`}
              >
                <span className="nav-icon">{item.icon}</span>
                <span className="nav-label">{item.label}</span>
              </button>
            ))}

            <div className="mobile-actions">
              <button
                onClick={() => {
                  navigate('/profile');
                  setIsMobileMenuOpen(false);
                }}
                className="mobile-action-btn"
              >
                <LuUser size={16} strokeWidth={1.5} />
                <span>Profile & bookings</span>
              </button>
              {user.role === 'admin' && (
                <button
                  onClick={() => {
                    handleToggleView();
                    setIsMobileMenuOpen(false);
                  }}
                  className="mobile-action-btn admin-btn"
                >
                  <LuSettings size={16} strokeWidth={1.5} />
                  <span>{isAdminRoute ? 'Driver view' : 'Admin view'}</span>
                </button>
              )}
              <button
                onClick={() => {
                  onLogout();
                  setIsMobileMenuOpen(false);
                }}
                className="mobile-action-btn logout-btn"
              >
                <LuLogOut size={16} strokeWidth={1.5} />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;
