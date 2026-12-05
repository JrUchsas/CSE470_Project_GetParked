import React, { useState, useEffect, useCallback } from 'react';
import {
  LuDoorOpen,
  LuInfo,
  LuCar,
  LuClock,
  LuLogOut,
  LuTriangleAlert,
  LuMapPin,
} from 'react-icons/lu';
import {
  getSlots,
  checkOutBySlot,
  getParkingSessionBySlot,
  getReservationHistoryByUser,
  getPricingConfig,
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
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [pricingConfig, setPricingConfig] = useState({
    carRate: 120,
    suvRate: 120,
    vanRate: 140,
    minibusRate: 140,
    bikeRate: 100,
    onlineReservationFee: 20,
    overstayPenaltyPerMin: 1,
  });

  useEffect(() => {
    getPricingConfig()
      .then((cfg) => {
        if (cfg) setPricingConfig(cfg);
      })
      .catch(() => {});
  }, []);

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

  useEffect(() => {
    if (manageableSessions.length === 0) return undefined;
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [manageableSessions.length]);

  const formatCountdown = (ms) => {
    const absSeconds = Math.max(0, Math.floor(Math.abs(ms) / 1000));
    const hours = Math.floor(absSeconds / 3600);
    const mins = Math.floor((absSeconds % 3600) / 60);
    const secs = absSeconds % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return hours > 0 ? `${hours}h ${pad(mins)}m ${pad(secs)}s` : `${mins}m ${pad(secs)}s`;
  };

  const getLiveSessionMetrics = (slot) => {
    const activeSession = slot.parkingSessions?.[0];
    const checkInMs = new Date(
      activeSession?.checkInTime || slot.bookingStart || nowMs
    ).getTime();
    const elapsedMs = Math.max(0, nowMs - checkInMs);
    const durationMinutes = Math.max(1, Math.ceil(elapsedMs / (1000 * 60)));

    const vType = (slot.vehicle?.type || slot.type || '').trim().toLowerCase();
    let hourlyRate = 0;
    if (vType === 'car') hourlyRate = pricingConfig.carRate ?? 120;
    else if (vType === 'suv') hourlyRate = pricingConfig.suvRate ?? 120;
    else if (vType === 'van') hourlyRate = pricingConfig.vanRate ?? 140;
    else if (vType === 'minibus') hourlyRate = pricingConfig.minibusRate ?? 140;
    else if (vType === 'bike' || vType === 'motorcycle')
      hourlyRate = pricingConfig.bikeRate ?? 100;

    const parkingFee = Math.round((hourlyRate / 60) * durationMinutes);
    const onlineFee = pricingConfig.onlineReservationFee ?? 20;
    const penaltyPerMin = pricingConfig.overstayPenaltyPerMin ?? 1;

    let remainingMs = null;
    let overstayMinutes = 0;
    let penaltyFee = 0;
    if (slot.bookingEnd) {
      const endMs = new Date(slot.bookingEnd).getTime();
      remainingMs = endMs - nowMs;
      if (remainingMs < 0) {
        overstayMinutes = Math.ceil(Math.abs(remainingMs) / (1000 * 60));
        penaltyFee = Math.round(overstayMinutes * penaltyPerMin);
      }
    }

    return {
      elapsedMs,
      remainingMs,
      overstayMinutes,
      penaltyFee,
      estimatedTotal: parkingFee + onlineFee + penaltyFee,
    };
  };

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
            {manageableSessions.map((slot) => {
              const metrics = getLiveSessionMetrics(slot);
              const isOverstay = metrics.remainingMs !== null && metrics.remainingMs < 0;
              const isWarning =
                metrics.remainingMs !== null &&
                metrics.remainingMs >= 0 &&
                metrics.remainingMs <= 15 * 60 * 1000;

              return (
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

                <div
                  className="flex items-center justify-between gap-3"
                  style={{
                    padding: '10px 14px',
                    marginBottom: 12,
                    borderRadius: 'var(--radius-md)',
                    border: `1px solid ${
                      isOverstay
                        ? 'var(--status-occupied-border)'
                        : isWarning
                        ? 'var(--status-reserved-border)'
                        : 'var(--border-hairline)'
                    }`,
                    backgroundColor: isOverstay
                      ? 'var(--status-occupied-bg)'
                      : isWarning
                      ? 'var(--status-reserved-bg)'
                      : 'var(--bg-page)',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                      Elapsed: <strong className="font-mono tabular-nums" style={{ color: 'var(--text-primary)' }}>{formatCountdown(metrics.elapsedMs)}</strong>
                    </div>
                    {metrics.remainingMs !== null && (
                      <div
                        className="font-mono tabular-nums"
                        style={{
                          fontSize: '12.5px',
                          fontWeight: 600,
                          color: isOverstay
                            ? 'var(--status-occupied)'
                            : isWarning
                            ? 'var(--status-reserved)'
                            : 'var(--status-available)',
                          marginTop: 2,
                        }}
                      >
                        {isOverstay
                          ? `Overstay +${formatCountdown(metrics.remainingMs)} (+${metrics.penaltyFee} Taka)`
                          : `Remaining: ${formatCountdown(metrics.remainingMs)}`}
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Live est. fee</div>
                    <div
                      className="font-mono tabular-nums"
                      style={{ fontSize: '15px', fontWeight: 700, color: 'var(--accent)' }}
                    >
                      {metrics.estimatedTotal} Taka
                    </div>
                  </div>
                </div>

                {slot.address && (
                  <div
                    className="flex items-center gap-1"
                    style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: 10 }}
                  >
                    <LuMapPin size={13} strokeWidth={1.5} />
                    <span>{slot.address}</span>
                  </div>
                )}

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
              );
            })}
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
