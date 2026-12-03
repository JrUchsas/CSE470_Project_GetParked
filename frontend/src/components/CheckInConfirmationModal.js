import React from 'react';
import { LuCircleCheck, LuTriangleAlert, LuX } from 'react-icons/lu';
import { getVehicleIcon, formatVehicleType, BayPlate } from './VehicleIcons';

const isTimeWithinReservation = (currentTime, bookingStart, bookingEnd) => {
  if (!bookingStart || !bookingEnd) return false;
  const current = new Date(currentTime);
  const start = new Date(bookingStart);
  const end = new Date(bookingEnd);
  const allowedStart = new Date(start.getTime() - 15 * 60 * 1000);
  return current >= allowedStart && current <= end;
};

const CheckInConfirmationModal = ({ slot, onClose, onConfirmCheckIn, actionLoading }) => {
  const currentTime = new Date();
  const isValidTime = isTimeWithinReservation(currentTime, slot.bookingStart, slot.bookingEnd);

  const handleConfirm = () => {
    if (isValidTime) {
      onConfirmCheckIn(slot);
    }
  };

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
              <span className={`slot-status-badge ${isValidTime ? 'available' : 'reserved'}`}>
                {isValidTime ? 'Window open' : 'Outside window'}
              </span>
            </div>
            <h3 className="slot-modal-title">Check-in confirmation</h3>
            <p className="slot-modal-subtitle">
              Verify your reservation window before entering the bay
            </p>
          </div>

          <div className="slot-modal-form">
            <div className="reservation-info">
              <h4 className="reservation-title">Reservation details</h4>
              <div className="reservation-item">
                <span className="reservation-label">Reserved window</span>
                <span className="reservation-value">
                  {slot.bookingStart && slot.bookingEnd
                    ? `${new Date(slot.bookingStart).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })} — ${new Date(slot.bookingEnd).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`
                    : 'N/A'}
                </span>
              </div>
              <div className="reservation-item">
                <span className="reservation-label">Current time</span>
                <span className="reservation-value">
                  {currentTime.toLocaleString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <div className="reservation-item">
                <span className="reservation-label">Vehicle type</span>
                <span className="reservation-value flex items-center gap-2">
                  {getVehicleIcon(slot.type)}
                  <span>{formatVehicleType(slot.type)}</span>
                </span>
              </div>
            </div>

            {!isValidTime ? (
              <div className="modal-notice danger">
                <LuTriangleAlert size={18} strokeWidth={1.5} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <div style={{ fontWeight: 500, marginBottom: 2 }}>Check-in unavailable</div>
                  <div>
                    Check-in opens 15 minutes before the reservation start and closes when the reservation ends.
                  </div>
                </div>
              </div>
            ) : (
              <div className="modal-notice success">
                <LuCircleCheck size={18} strokeWidth={1.5} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <div style={{ fontWeight: 500, marginBottom: 2 }}>Ready for check-in</div>
                  <div>Your current time is within the allowed reservation window.</div>
                </div>
              </div>
            )}
          </div>

          <div className="slot-modal-actions">
            <div className="action-buttons-group">
              {isValidTime ? (
                <button
                  onClick={handleConfirm}
                  className="slot-modal-btn primary"
                  disabled={actionLoading}
                >
                  {actionLoading ? (
                    <>
                      <div className="loading-spinner"></div>
                      <span>Checking in...</span>
                    </>
                  ) : (
                    'Confirm check-in'
                  )}
                </button>
              ) : (
                <button className="slot-modal-btn disabled" disabled>
                  Outside window
                </button>
              )}

              <button
                onClick={onClose}
                className="slot-modal-btn secondary"
                disabled={actionLoading}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CheckInConfirmationModal;
