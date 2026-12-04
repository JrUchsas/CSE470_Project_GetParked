import React, { useState, useEffect, useCallback } from 'react';
import {
  LuDoorOpen,
  LuInfo,
  LuCar,
  LuClock,
  LuLogOut,
  LuTriangleAlert,
} from 'react-icons/lu';
import {
  getSlots,
  checkOutBySlot,
  getParkingSessionBySlot,
  getReservationHistoryByUser,
} from '../services/api';
import CheckOutModal from '../components/CheckOutModal';
import PaymentModal from '../components/PaymentModal';
import { getVehicleIcon, formatVehicleType, BayPlate } from '../components/VehicleIcons';
import '../styles/custom-styles.css';

const EntryExitPage = () => {
  const [slots, setSlots] = useState([]);
  const [user, setUser] = useState(null);
  const [selectedOccupiedSlot, setSelectedOccupiedSlot] = useState(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutPaymentHistory, setCheckoutPaymentHistory] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loggedInUser = localStorage.getItem('user');
    if (loggedInUser) {
      try {
        const foundUser = JSON.parse(loggedInUser);
        setUser(foundUser);
      } catch (e) {
        localStorage.removeItem('user');
        setLoading(false);
      }
    } else {
      setLoading(false);
    }
  }, []);

  const fetchData = useCallback(async ({ silent = false } = {}) => {
    if (!user || !user.id) return;

    if (!silent) {
      setLoading(true);
    }
    setError('');
    try {
      const slotsResponse = await getSlots();
      setSlots(slotsResponse || []);
    } catch (err) {
      setError('Failed to load parking sessions.');
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [user]);

  useEffect(() => {
    if (user && user.id) {
      fetchData();
    }
  }, [user, fetchData]);

  const handleCheckOut = async (slot) => {
    try {
      const parkingSession = await getParkingSessionBySlot(slot.id);
      setSelectedOccupiedSlot({ ...slot, parkingSession });
    } catch (err) {
      setSelectedOccupiedSlot(slot);
    }
  };

  const confirmCheckOut = async () => {
    if (!selectedOccupiedSlot || checkingOut) return;

    const checkedOutSlotId = selectedOccupiedSlot.id;
    setCheckingOut(true);
    try {
      const result = await checkOutBySlot(checkedOutSlotId);
      setSelectedOccupiedSlot(null);

      let historyRecord = result?.reservationHistory || null;
      if (!historyRecord && user?.id) {
        try {
          const histories = await getReservationHistoryByUser(user.id);
          historyRecord =
            (histories || []).find((item) => item.slotId === checkedOutSlotId) ||
            histories?.[0] ||
            null;
        } catch (lookupErr) {
          // Non-blocking fallback lookup
        }
      }

      if (historyRecord) {
        setCheckoutPaymentHistory(historyRecord);
      }
      fetchData({ silent: true });
    } catch (err) {
      setError(`Failed to check out: ${err.response?.data?.error || err.message}`);
    } finally {
      setCheckingOut(false);
    }
  };

  const occupiedSlots = slots.filter((slot) => slot.status === 'Occupied');
  const occupiedSlotsByUser = occupiedSlots.filter(
    (slot) => slot.reservedBy === user?.id
  );
  const otherOccupiedSlots = occupiedSlots.filter(
    (slot) => slot.reservedBy !== user?.id
  );
  const isAdmin = user?.role === 'admin';
  const manageableSessions = isAdmin ? occupiedSlots : occupiedSlotsByUser;

  if (loading) {
    return (
      <div className="modern-homepage-container">
        <div className="loading-container">
          <div className="loading-spinner-modern"></div>
          <span className="loading-text">Loading active sessions</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="modern-homepage-container">
        <div className="error-container">
          <div className="error-icon">
            <LuTriangleAlert size={24} strokeWidth={1.5} />
          </div>
          <h3 className="error-title">Could not load sessions</h3>
          <p className="error-message">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="modern-homepage-container">
      <div className="homepage-header">
        <div className="header-content">
          <h1 className="homepage-title">
            <span className="title-icon">
              <LuDoorOpen size={24} strokeWidth={1.5} />
            </span>
            Entry & exit
          </h1>
          <p className="homepage-subtitle">
            Review active parking sessions and check out when leaving a bay
          </p>
        </div>
      </div>

      <div className="stat-card info-card">
        <LuInfo size={18} strokeWidth={1.5} className="ui-icon" style={{ marginTop: 2 }} />
        <div className="stat-content">
          <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)' }}>
            Gate check-in window
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
            Reserve a bay from Parking bays first. Check-in opens 15 minutes before the reservation start and stays open until the booking ends.
          </p>
        </div>
      </div>

      <div className="slots-section">
        <div className="section-header">
          <h2 className="section-title">
            <span className="bay-dot occupied" />
            {isAdmin ? 'All occupied bays' : 'Active sessions'}
          </h2>
          <span className="section-count">{manageableSessions.length} active</span>
        </div>

        {manageableSessions.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <LuCar size={20} strokeWidth={1.5} />
            </div>
            <h3 className="empty-state-title">No active sessions</h3>
            <p className="empty-state-description">
              {isAdmin
                ? 'There are no occupied parking bays right now.'
                : 'You do not have a vehicle checked into a bay right now.'}
            </p>
            {!isAdmin && (
              <p className="empty-state-hint">
                Reserve a bay on Parking bays and check in when you arrive.
              </p>
            )}
          </div>
        ) : (
          <div className="horizontal-slot-grid">
            {manageableSessions.map((slot) => (
              <div key={slot.id} className="horizontal-slot-card">
                <div className="horizontal-slot-header">
                  <div className="slot-location-horizontal">
                    <BayPlate code={slot.location} status={slot.status} />
                    <span className="slot-status-text occupied">Occupied</span>
                  </div>
                  <button
                    onClick={() => handleCheckOut(slot)}
                    className="compact-checkout-button"
                  >
                    <LuLogOut size={15} strokeWidth={1.5} />
                    <span>Check out</span>
                  </button>
                </div>

                <div className="horizontal-slot-content">
                  {slot.vehicle && (
                    <div>
                      <h4 className="horizontal-section-subtitle">
                        {getVehicleIcon(slot.vehicle.type)}
                        <span>Vehicle</span>
                      </h4>
                      <div className="horizontal-detail-grid">
                        <div className="horizontal-detail-item">
                          <span className="detail-label">License plate</span>
                          <span className="detail-value font-mono">{slot.vehicle.licensePlate}</span>
                        </div>
                        <div className="horizontal-detail-item">
                          <span className="detail-label">Model</span>
                          <span className="detail-value">{slot.vehicle.model}</span>
                        </div>
                        <div className="horizontal-detail-item">
                          <span className="detail-label">Type</span>
                          <span className="detail-value">{formatVehicleType(slot.vehicle.type)}</span>
                        </div>
                        {slot.vehicle.color && (
                          <div className="horizontal-detail-item">
                            <span className="detail-label">Color</span>
                            <span className="detail-value">{slot.vehicle.color}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {slot.bookingStart && slot.bookingEnd && (
                    <div>
                      <h4 className="horizontal-section-subtitle">
                        <LuClock size={15} strokeWidth={1.5} className="ui-icon" />
                        <span>Reservation window</span>
                      </h4>
                      <div className="horizontal-detail-grid">
                        <div className="horizontal-detail-item">
                          <span className="detail-label">Start</span>
                          <span className="detail-value">
                            {new Date(slot.bookingStart).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <div className="horizontal-detail-item">
                          <span className="detail-label">End</span>
                          <span className="detail-value">
                            {new Date(slot.bookingEnd).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {!isAdmin && otherOccupiedSlots.length > 0 && (
        <div className="slots-section">
          <div className="section-header">
            <h2 className="section-title">
              <span className="bay-dot occupied" />
              Other occupied bays
            </h2>
            <span className="section-count">{otherOccupiedSlots.length} occupied</span>
          </div>

          <div className="horizontal-slot-grid">
            {otherOccupiedSlots.map((slot) => (
              <div key={slot.id} className="horizontal-slot-card">
                <div className="horizontal-slot-header">
                  <div className="slot-location-horizontal">
                    <BayPlate code={slot.location} status={slot.status} />
                    <span className="slot-status-text occupied">Occupied</span>
                  </div>
                  <span className="slot-pill occupied">In use</span>
                </div>

                <div className="horizontal-slot-content">
                  <div className="horizontal-detail-grid">
                    <div className="horizontal-detail-item">
                      <span className="detail-label">Bay type</span>
                      <span className="detail-value">{formatVehicleType(slot.type)}</span>
                    </div>
                    {slot.bookingEnd && (
                      <div className="horizontal-detail-item">
                        <span className="detail-label">Reserved until</span>
                        <span className="detail-value">
                          {new Date(slot.bookingEnd).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedOccupiedSlot && (
        <CheckOutModal
          slot={selectedOccupiedSlot}
          loading={checkingOut}
          onClose={() => !checkingOut && setSelectedOccupiedSlot(null)}
          onCheckOut={confirmCheckOut}
        />
      )}

      {checkoutPaymentHistory && (
        <PaymentModal
          reservation={checkoutPaymentHistory}
          user={user}
          onClose={() => setCheckoutPaymentHistory(null)}
        />
      )}
    </div>
  );
};

export default EntryExitPage;
