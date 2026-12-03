import React from 'react';
import { useNavigate } from 'react-router-dom';
import { LuCar, LuX } from 'react-icons/lu';

const VehicleRegistrationPrompt = ({ onClose }) => {
  const navigate = useNavigate();
  const handleRegisterClick = () => {
    navigate('/vehicles');
    onClose();
  };

  return (
    <div className="slot-modal-overlay" onClick={onClose}>
      <div className="slot-modal-card" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={onClose}
          className="slot-modal-close"
          aria-label="Close modal"
        >
          <LuX size={16} strokeWidth={1.5} />
        </button>

        <div className="slot-modal-content">
          <div className="slot-modal-header">
            <div className="slot-modal-icon-wrapper">
              <LuCar size={18} strokeWidth={1.5} />
            </div>
            <h3 className="slot-modal-title">Register a vehicle</h3>
            <p className="slot-modal-subtitle">
              A vehicle is required before reserving a bay
            </p>
          </div>

          <div className="slot-modal-details">
            <div className="reservation-info">
              <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                Your account does not have any vehicles registered yet. Add a license plate and vehicle type to start reserving bays.
              </p>
            </div>
          </div>

          <div className="slot-modal-actions">
            <div className="action-buttons-group">
              <button onClick={handleRegisterClick} className="slot-modal-btn primary">
                Register vehicle
              </button>
              <button onClick={onClose} className="slot-modal-btn secondary">
                Later
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VehicleRegistrationPrompt;
