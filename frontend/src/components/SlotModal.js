import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { LuClock, LuShare2, LuX, LuCalendarPlus } from 'react-icons/lu';
import {
  getRelevantPendingShareRequest,
  createScheduledBooking,
} from '../services/api';
import ErrorModal from './ErrorModal';
import ShareRequestNotificationModal from './ShareRequestNotificationModal';
import { getVehicleIcon, formatVehicleType, BayPlate } from './VehicleIcons';
import DateTimePicker from './DateTimePicker';
import '../styles/custom-slotmodal.css';

const SlotModal = ({
  slot,
  user,
  userVehicles,
  onClose,
  onReserve,
  onCancel,
  onCheckIn,
  actionLoading,
  onShareRequestClick,
  onShareRequestResolved,
  onBookingScheduled,
}) => {
  const isReserved = slot.status === 'Reserved';
  const isReservedByUser = user && slot.user && slot.user.id === user.id;
  const isAdmin = user && user.role === 'admin';

  const [error, setError] = useState('');
  const [bookingStart, setBookingStart] = useState('');
  const [bookingEnd, setBookingEnd] = useState('');
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [showScheduleLater, setShowScheduleLater] = useState(false);
  const [schedulingLater, setSchedulingLater] = useState(false);
  const minStartDateTime = useMemo(() => new Date().toISOString(), []);

  useEffect(() => {
    if (userVehicles && userVehicles.length > 0 && !selectedVehicleId) {
      setSelectedVehicleId(userVehicles[0].id);
    }
  }, [userVehicles, selectedVehicleId]);

  const [relevantPendingShareRequest, setRelevantPendingShareRequest] = useState(null);
  const [showShareRequestNotification, setShowShareRequestNotification] = useState(false);

  const fetchRelevantPendingShareRequest = useCallback(async () => {
    if (slot?.id && user?.id) {
      try {
        const response = await getRelevantPendingShareRequest(slot.id);
        setRelevantPendingShareRequest(response);
      } catch (err) {
        setRelevantPendingShareRequest(null);
      }
    }
  }, [slot?.id, user?.id]);

  useEffect(() => {
    fetchRelevantPendingShareRequest();
    const handleRefresh = () => fetchRelevantPendingShareRequest();
    window.addEventListener('shareRequestsUpdated', handleRefresh);
    return () => window.removeEventListener('shareRequestsUpdated', handleRefresh);
  }, [fetchRelevantPendingShareRequest]);

  const handleReserveClick = () => {
    const selectedVehicle = userVehicles.find((v) => v.id === selectedVehicleId);

    if (!selectedVehicle) {
      setError('Please select a vehicle.');
      return;
    }

    if (selectedVehicle.type !== slot.type) {
      setError(
        `This bay is reserved for a ${formatVehicleType(slot.type)}. Select a matching ${formatVehicleType(slot.type)} vehicle.`
      );
      return;
    }

    if (!bookingStart || !bookingEnd) {
      setError('Please select both start and end times.');
      return;
    }

    if (new Date(bookingEnd) <= new Date(bookingStart)) {
      setError('End time must be after start time.');
      return;
    }

    onReserve(slot, bookingStart, bookingEnd, selectedVehicleId);
  };

  const handleScheduleLaterClick = async () => {
    const selectedVehicle = userVehicles.find((v) => v.id === selectedVehicleId);
    if (!selectedVehicle) {
      setError('Please select a vehicle.');
      return;
    }
    if (
      slot.type &&
      selectedVehicle.type &&
      selectedVehicle.type.toLowerCase() !== slot.type.toLowerCase()
    ) {
      setError(
        `This bay is reserved for a ${formatVehicleType(slot.type)}. Select a matching vehicle.`
      );
      return;
    }
    if (!bookingStart || !bookingEnd) {
      setError('Please select both start and end times.');
      return;
    }
    if (new Date(bookingEnd) <= new Date(bookingStart)) {
      setError('End time must be after start time.');
      return;
    }

    setSchedulingLater(true);
    try {
      await createScheduledBooking(slot.id, {
        vehicleId: selectedVehicleId,
        bookingStart: new Date(bookingStart).toISOString(),
        bookingEnd: new Date(bookingEnd).toISOString(),
      });
      setShowScheduleLater(false);
      onBookingScheduled?.(slot);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to schedule later booking.');
    } finally {
      setSchedulingLater(false);
    }
  };

  const upcomingBookings = (slot.bookings || []).filter((b) => b.status === 'SCHEDULED');

  const selectedVehicle = userVehicles.find((v) => v.id === selectedVehicleId);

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
            <div className="slot-location-container">
              <BayPlate code={slot.location} status={slot.status} />
              <span className={`slot-status-badge ${isReserved ? 'reserved' : 'available'}`}>
                {isReserved ? 'Reserved' : 'Available'}
              </span>
            </div>
            <h3 className="slot-modal-title">
              {formatVehicleType(slot.type)} bay
            </h3>
            <p className="slot-modal-subtitle">
              {isReserved ? 'Active reservation details' : 'Select a vehicle and time window'}
            </p>
          </div>

          {!isReserved && (
            <div className="slot-modal-form">
              <div className="form-group">
                <label className="slot-modal-label">
                  {getVehicleIcon(selectedVehicle?.type || slot.type || 'car')}
                  <span>Vehicle</span>
                </label>
                <select
                  className="slot-modal-input"
                  value={selectedVehicleId}
                  onChange={(e) => setSelectedVehicleId(e.target.value)}
                  required
                >
                  {userVehicles && userVehicles.length > 0 ? (
                    userVehicles.map((vehicle) => (
                      <option key={vehicle.id} value={vehicle.id}>
                        {vehicle.licensePlate} ({vehicle.model} — {formatVehicleType(vehicle.type)})
                      </option>
                    ))
                  ) : (
                    <option value="">No vehicles registered</option>
                  )}
                </select>
              </div>

              <div className="form-group">
                <DateTimePicker
                  value={bookingStart}
                  onChange={setBookingStart}
                  label="Start time"
                  icon={<LuClock size={16} strokeWidth={1.5} />}
                  minDateTime={minStartDateTime}
                  placeholder="Select start date and time"
                />
              </div>

              <div className="form-group">
                <DateTimePicker
                  value={bookingEnd}
                  onChange={setBookingEnd}
                  label="End time"
                  icon={<LuClock size={16} strokeWidth={1.5} />}
                  minDateTime={bookingStart || minStartDateTime}
                  placeholder="Select end date and time"
                />
              </div>
            </div>
          )}

          {isReserved && (
            <div className="slot-modal-details">
              <div className="reservation-info">
                <h4 className="reservation-title">Reservation details</h4>
                <div className="reservation-item">
                  <span className="reservation-label">Reserved by</span>
                  <span className="reservation-value">{slot.user?.name || 'Unknown'}</span>
                </div>
                {slot.bookingStart && slot.bookingEnd && (
                  <>
                    <div className="reservation-item">
                      <span className="reservation-label">Start</span>
                      <span className="reservation-value">
                        {new Date(slot.bookingStart).toLocaleString()}
                      </span>
                    </div>
                    <div className="reservation-item">
                      <span className="reservation-label">End</span>
                      <span className="reservation-value">
                        {new Date(slot.bookingEnd).toLocaleString()}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {upcomingBookings.length > 0 && (
                <div className="reservation-info" style={{ marginTop: 10 }}>
                  <h4 className="reservation-title">Upcoming scheduled windows</h4>
                  {upcomingBookings.map((b) => (
                    <div key={b.id} className="reservation-item">
                      <span className="reservation-label">{b.user?.name || 'Driver'}</span>
                      <span className="reservation-value tabular-nums" style={{ fontSize: '12px' }}>
                        {new Date(b.bookingStart).toLocaleString()} — {new Date(b.bookingEnd).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {showScheduleLater && (
                <div className="slot-modal-form" style={{ marginTop: 14 }}>
                  <div className="form-group">
                    <label className="slot-modal-label">
                      <span>Vehicle</span>
                    </label>
                    <select
                      className="slot-modal-input"
                      value={selectedVehicleId}
                      onChange={(e) => setSelectedVehicleId(e.target.value)}
                    >
                      {userVehicles && userVehicles.length > 0 ? (
                        userVehicles.map((vehicle) => (
                          <option key={vehicle.id} value={vehicle.id}>
                            {vehicle.licensePlate} ({vehicle.model} — {formatVehicleType(vehicle.type)})
                          </option>
                        ))
                      ) : (
                        <option value="">No vehicles registered</option>
                      )}
                    </select>
                  </div>
                  <div className="form-group">
                    <DateTimePicker
                      value={bookingStart}
                      onChange={setBookingStart}
                      label="Later start time"
                      icon={<LuClock size={16} strokeWidth={1.5} />}
                      minDateTime={minStartDateTime}
                      placeholder="Select non-overlapping start time"
                    />
                  </div>
                  <div className="form-group">
                    <DateTimePicker
                      value={bookingEnd}
                      onChange={setBookingEnd}
                      label="Later end time"
                      icon={<LuClock size={16} strokeWidth={1.5} />}
                      minDateTime={bookingStart || minStartDateTime}
                      placeholder="Select non-overlapping end time"
                    />
                  </div>
                  <div className="action-buttons-group">
                    <button
                      type="button"
                      onClick={handleScheduleLaterClick}
                      className="slot-modal-btn primary"
                      disabled={schedulingLater || !bookingStart || !bookingEnd || !selectedVehicleId}
                    >
                      {schedulingLater ? 'Scheduling...' : 'Confirm future booking'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowScheduleLater(false)}
                      className="slot-modal-btn secondary"
                      disabled={schedulingLater}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="slot-modal-actions">
            {!isReserved && (
              <button
                onClick={handleReserveClick}
                className="slot-modal-btn primary"
                disabled={actionLoading || !bookingStart || !bookingEnd || !selectedVehicleId}
              >
                {actionLoading ? (
                  <>
                    <div className="loading-spinner"></div>
                    <span>Reserving...</span>
                  </>
                ) : (
                  'Reserve bay'
                )}
              </button>
            )}

            {isReserved && (
              <div className="action-buttons-group">
                {isReservedByUser && (
                  <>
                    <button
                      onClick={() => onCheckIn(slot)}
                      className="slot-modal-btn success"
                      disabled={actionLoading}
                    >
                      {actionLoading ? (
                        <>
                          <div className="loading-spinner"></div>
                          <span>Checking in...</span>
                        </>
                      ) : (
                        'Check in'
                      )}
                    </button>
                    <button
                      onClick={() => onCancel(slot)}
                      className="slot-modal-btn danger"
                      disabled={actionLoading}
                    >
                      {actionLoading ? (
                        <>
                          <div className="loading-spinner"></div>
                          <span>Cancelling...</span>
                        </>
                      ) : (
                        'Cancel reservation'
                      )}
                    </button>
                    {relevantPendingShareRequest && (
                      <button
                        onClick={() => setShowShareRequestNotification(true)}
                        className="slot-modal-btn primary"
                      >
                        View share request
                      </button>
                    )}
                  </>
                )}
                {!isReservedByUser && isAdmin && (
                  <button
                    onClick={() => onCancel(slot)}
                    className="slot-modal-btn danger"
                    disabled={actionLoading}
                  >
                    {actionLoading ? (
                      <>
                        <div className="loading-spinner"></div>
                        <span>Cancelling...</span>
                      </>
                    ) : (
                      'Cancel reservation'
                    )}
                  </button>
                )}
              </div>
            )}

            {isReserved && !isReservedByUser && (
              <>
                {relevantPendingShareRequest?.requesterId === user?.id ? (
                  <div
                    className="modal-notice"
                    style={{
                      backgroundColor: 'var(--status-reserved-bg)',
                      border: '1px solid var(--status-reserved-border)',
                      color: 'var(--status-reserved)',
                    }}
                  >
                    Share request pending — waiting for the current driver to respond.
                  </div>
                ) : userVehicles &&
                  userVehicles.some(
                    (v) => !slot.type || v.type?.toLowerCase() === slot.type?.toLowerCase()
                  ) ? (
                  <div className="action-buttons-group" style={{ width: '100%' }}>
                    <button
                      onClick={() => onShareRequestClick(slot)}
                      className="slot-modal-btn primary"
                    >
                      <LuShare2 size={15} strokeWidth={1.5} />
                      <span>Share slot</span>
                    </button>
                    {!showScheduleLater && (
                      <button
                        type="button"
                        onClick={() => setShowScheduleLater(true)}
                        className="slot-modal-btn secondary"
                      >
                        <LuCalendarPlus size={15} strokeWidth={1.5} />
                        <span>Book later time</span>
                      </button>
                    )}
                  </div>
                ) : !isAdmin ? (
                  <button className="slot-modal-btn disabled" disabled>
                    Vehicle type mismatch
                  </button>
                ) : null}
              </>
            )}
          </div>
        </div>
      </div>

      {error && (
        <ErrorModal
          errorMessage={error}
          onClose={() => setError('')}
        />
      )}

      {isReservedByUser && slot && showShareRequestNotification && relevantPendingShareRequest && (
        <ShareRequestNotificationModal
          request={relevantPendingShareRequest}
          onClose={() => {
            setShowShareRequestNotification(false);
          }}
          onUpdateRequests={(outcome) => {
            fetchRelevantPendingShareRequest();
            onShareRequestResolved?.(outcome);
            if (outcome === 'ACCEPTED') {
              onClose();
            }
          }}
        />
      )}
    </div>
  );
};

export default SlotModal;
