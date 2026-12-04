import React from 'react';
import { LuLogOut, LuX } from 'react-icons/lu';
import { formatVehicleType, BayPlate } from './VehicleIcons';
import '../styles/custom-slotmodal.css';

const CheckOutModal = ({ slot, onClose, onCheckOut, loading = false }) => {
  const { parkingSession } = slot;
  const currentTime = new Date().toLocaleString();
  const checkInTime = parkingSession?.checkInTime
    ? new Date(parkingSession.checkInTime).toLocaleString()
    : 'N/A';

  return (
    <div className="slot-modal-overlay" onClick={onClose}>
      <div className="slot-modal-card" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="slot-modal-close" aria-label="Close modal">
          <LuX size={16} strokeWidth={1.5} />
        </button>

        <div className="slot-modal-content">
          <div className="slot-modal-header">
            <div className="slot-location-container">
              <BayPlate code={slot.location} status={slot.status} />
              <span className="slot-status-badge reserved">{slot.status}</span>
            </div>
            <h3 className="slot-modal-title">Check-out confirmation</h3>
            <p className="slot-modal-subtitle">
              {formatVehicleType(slot.type)} bay session summary
            </p>
          </div>

          <div className="slot-modal-details">
            <div className="reservation-info">
              <h4 className="reservation-title">Session details</h4>

              <div className="reservation-item">
                <span className="reservation-label">Bay</span>
                <span className="reservation-value font-mono">{slot.location}</span>
              </div>

              {slot.vehicle && (
                <div className="reservation-item">
                  <span className="reservation-label">Vehicle</span>
                  <span className="reservation-value">
                    {slot.vehicle.licensePlate} ({slot.vehicle.model})
                  </span>
                </div>
              )}

              {parkingSession?.checkInTime && (
                <div className="reservation-item">
                  <span className="reservation-label">Check-in</span>
                  <span className="reservation-value">{checkInTime}</span>
                </div>
              )}

              <div className="reservation-item">
                <span className="reservation-label">Check-out</span>
                <span className="reservation-value">{currentTime}</span>
              </div>
            </div>
          </div>

          <div className="slot-modal-actions">
            <div className="action-buttons-group">
              <button onClick={onCheckOut} className="slot-modal-btn primary" disabled={loading}>
                <LuLogOut size={15} strokeWidth={1.5} />
                <span>{loading ? 'Checking out...' : 'Confirm check-out'}</span>
              </button>
              <button onClick={onClose} className="slot-modal-btn secondary" disabled={loading}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CheckOutModal;
