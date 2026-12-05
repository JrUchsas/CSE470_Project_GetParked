import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  LuUser,
  LuClock,
  LuArrowRight,
  LuCircleOff,
  LuCircleCheck,
  LuCar,
  LuSquareParking,
  LuBell,
  LuTrash2,
  LuStar,
  LuMapPin,
  LuWrench,
} from 'react-icons/lu';
import {
  getSlots,
  updateSlot,
  checkIn,
  getReservationHistoryByUser,
  getVehiclesByOwner,
  getShareRequests,
  createWaitlistAlert,
  getMyWaitlistAlerts,
  deleteWaitlistAlert,
  getMyFavoriteSlotIds,
  toggleFavoriteSlot,
} from '../services/api';
import SlotModal from '../components/SlotModal';
import ShareRequestModal from '../components/ShareRequestModal';
import CheckInConfirmationModal from '../components/CheckInConfirmationModal';
import ErrorModal from '../components/ErrorModal';
import ShareRequestNotificationModal from '../components/ShareRequestNotificationModal';
import { getVehicleIcon, formatVehicleType, BayPlate } from '../components/VehicleIcons';
import ViolationNotificationModal from '../components/ViolationNotificationModal';

const HomePage = ({ user }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [isShareRequestModalOpen, setIsShareRequestModalOpen] = useState(false);
  const [slotToShare, setSlotToShare] = useState(null);
  const [checkInSlot, setCheckInSlot] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [hasViolation, setHasViolation] = useState(false);
  const [isViolationModalOpen, setIsViolationModalOpen] = useState(false);
  const [userVehicles, setUserVehicles] = useState([]);
  const [pendingShareRequests, setPendingShareRequests] = useState([]);
  const [currentShareRequest, setCurrentShareRequest] = useState(null);
  const [shareStatusNotice, setShareStatusNotice] = useState('');
  const [waitlistAlerts, setWaitlistAlerts] = useState([]);
  const [alertVehicleType, setAlertVehicleType] = useState('car');
  const [alertSubmitting, setAlertSubmitting] = useState(false);
  const [favoriteSlotIds, setFavoriteSlotIds] = useState([]);
  const dismissedShareIdsRef = useRef(new Set());

  useEffect(() => {
    const checkViolations = async () => {
      if (user?.id) {
        try {
          const history = await getReservationHistoryByUser(user.id);
          const unpaidViolation = history.some(
            (h) => h.violationType && h.paymentStatus !== 'Paid'
          );
          setHasViolation(unpaidViolation);
          setIsViolationModalOpen(unpaidViolation);
        } catch (err) {
          // Non-blocking check
        }
      }
    };
    checkViolations();
  }, [user]);

  const fetchSlots = useCallback(async (showSpinner = true) => {
    try {
      if (showSpinner) {
        setLoading(true);
      }
      const data = await getSlots();
      setSlots(data);
      setError('');
    } catch (err) {
      setError('Failed to fetch parking slots. Check that the backend server is running.');
    } finally {
      if (showSpinner) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchSlots(true);
  }, [fetchSlots]);

  useEffect(() => {
    const fetchUserVehicles = async () => {
      if (user?.id) {
        try {
          const vehicles = await getVehiclesByOwner(user.id);
          setUserVehicles(vehicles);
        } catch (err) {
          // Non-blocking check
        }
      }
    };
    fetchUserVehicles();
  }, [user]);

  const fetchPendingShareRequests = useCallback(async () => {
    if (user?.id) {
      try {
        const allRequests = await getShareRequests();
        const requestsForMe = allRequests.filter(
          (req) =>
            req.originalUserId === user.id &&
            req.status === 'PENDING' &&
            !dismissedShareIdsRef.current.has(req.id)
        );
        setPendingShareRequests(requestsForMe);
      } catch (err) {
        // Non-blocking check
      }
    }
  }, [user]);

  useEffect(() => {
    fetchPendingShareRequests();
    const interval = setInterval(() => {
      fetchPendingShareRequests();
      fetchSlots(false);
    }, 8000);

    const handleSlotsUpdated = () => fetchSlots(false);
    const handleShareRequestsUpdated = () => fetchPendingShareRequests();

    window.addEventListener('slotsUpdated', handleSlotsUpdated);
    window.addEventListener('shareRequestsUpdated', handleShareRequestsUpdated);

    return () => {
      clearInterval(interval);
      window.removeEventListener('slotsUpdated', handleSlotsUpdated);
      window.removeEventListener('shareRequestsUpdated', handleShareRequestsUpdated);
    };
  }, [fetchPendingShareRequests, fetchSlots]);

  const handleCloseShareNotification = () => {
    if (currentShareRequest?.id) {
      dismissedShareIdsRef.current.add(currentShareRequest.id);
    }
    setPendingShareRequests((prevRequests) => prevRequests.slice(1));
  };

  useEffect(() => {
    setCurrentShareRequest(pendingShareRequests.length > 0 ? pendingShareRequests[0] : null);
  }, [pendingShareRequests]);

  const fetchWaitlistAlerts = useCallback(async () => {
    if (!user?.id) return;
    try {
      const data = await getMyWaitlistAlerts();
      setWaitlistAlerts(Array.isArray(data) ? data : []);
    } catch (err) {
      // Non-blocking check
    }
  }, [user?.id]);

  useEffect(() => {
    fetchWaitlistAlerts();
    const handleWaitlistRefresh = () => fetchWaitlistAlerts();
    window.addEventListener('waitlistUpdated', handleWaitlistRefresh);
    return () => window.removeEventListener('waitlistUpdated', handleWaitlistRefresh);
  }, [fetchWaitlistAlerts]);

  const handleCreateWaitlistAlert = async () => {
    setAlertSubmitting(true);
    try {
      const created = await createWaitlistAlert({ vehicleType: alertVehicleType });
      if (created?.status === 'NOTIFIED') {
        setShareStatusNotice(
          `Bay ${created.notifiedSlotLocation || ''} (${formatVehicleType(alertVehicleType)}) is available now — click it below to reserve.`
        );
      } else {
        setShareStatusNotice(
          `Availability alert set for ${formatVehicleType(alertVehicleType)} bays. You will be notified when one opens.`
        );
      }
      fetchWaitlistAlerts();
      window.dispatchEvent(new Event('waitlistUpdated'));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create availability alert.');
    } finally {
      setAlertSubmitting(false);
    }
  };

  const handleRemoveWaitlistAlert = async (alertId) => {
    try {
      await deleteWaitlistAlert(alertId);
      setWaitlistAlerts((prev) => prev.filter((a) => a.id !== alertId));
      window.dispatchEvent(new Event('waitlistUpdated'));
    } catch (err) {
      setError('Failed to remove alert.');
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const bayCode = params.get('bay');
    if (!bayCode || loading || slots.length === 0) return;

    const targetSlot = slots.find(
      (s) => s.location?.toLowerCase() === bayCode.toLowerCase()
    );
    if (targetSlot) {
      setSelectedSlot(targetSlot);
    }
    navigate('/', { replace: true });
  }, [location.search, loading, slots, navigate]);

  const fetchFavorites = useCallback(async () => {
    if (!user?.id) return;
    try {
      const ids = await getMyFavoriteSlotIds();
      setFavoriteSlotIds(Array.isArray(ids) ? ids : []);
    } catch (err) {
      // Non-blocking
    }
  }, [user?.id]);

  useEffect(() => {
    fetchFavorites();
  }, [fetchFavorites]);

  const handleToggleFavorite = async (slotId, e) => {
    if (e) e.stopPropagation();
    try {
      const res = await toggleFavoriteSlot(slotId);
      setFavoriteSlotIds((prev) =>
        res.favorited
          ? Array.from(new Set([...prev, slotId]))
          : prev.filter((id) => id !== slotId)
      );
    } catch (err) {
      // Non-blocking
    }
  };

  const activeSelectedSlot = selectedSlot
    ? slots.find((s) => s.id === selectedSlot.id) || selectedSlot
    : null;

  const availableSlots = slots.filter((slot) => slot.status === 'Available');
  const reservedSlots = slots.filter((slot) => slot.status === 'Reserved');
  const maintenanceSlots = slots.filter((slot) => slot.status === 'Maintenance');
  const favoriteSlots = slots.filter((slot) => favoriteSlotIds.includes(slot.id));

  const handleReserve = async (slot, bookingStart, bookingEnd, selectedVehicleId) => {
    if (!user) return;
    setActionLoading(true);
    try {
      const updated = await updateSlot(slot.id, {
        status: 'Reserved',
        reservedBy: user.id,
        bookingStart: bookingStart ? new Date(bookingStart).toISOString() : null,
        bookingEnd: bookingEnd ? new Date(bookingEnd).toISOString() : null,
        vehicleId: selectedVehicleId,
      });
      setSlots((prev) => prev.map((s) => (s.id === slot.id ? updated : s)));
      setSelectedSlot(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reserve slot.');
      fetchSlots(false);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async (slot) => {
    if (!user) return;
    setActionLoading(true);
    try {
      const updated = await updateSlot(slot.id, {
        status: 'Available',
        reservedBy: null,
        vehicleId: null,
        bookingStart: null,
        bookingEnd: null,
      });
      setSlots((prev) => prev.map((s) => (s.id === slot.id ? updated : s)));
      setSelectedSlot(null);
      window.dispatchEvent(new Event('waitlistUpdated'));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel reservation.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckIn = (slot) => {
    if (!user) return;
    setCheckInSlot(slot);
    setSelectedSlot(null);
  };

  const handleConfirmCheckIn = async (slot) => {
    if (!user) return;
    setActionLoading(true);
    try {
      await checkIn({ vehicleId: slot.vehicleId, slotId: slot.id });
      const updatedSlots = await getSlots();
      setSlots(updatedSlots);
      setCheckInSlot(null);
      navigate('/entry-exit');
    } catch (err) {
      setCheckInSlot(null);
      setError(`Failed to check in: ${err.response?.data?.error || err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const availableCount = availableSlots.length;
  const reservedCount = reservedSlots.length;
  const occupiedCount = slots.filter((slot) => slot.status === 'Occupied').length;
  const totalSlots = slots.length;

  const scrollToSection = (sectionId) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="modern-homepage-container">
      <div className="homepage-header">
        <div className="header-content">
          <h1 className="homepage-title">Parking bays</h1>
          <p className="homepage-subtitle">
            Browse available bays, manage active reservations, or request a shared slot
          </p>
        </div>
      </div>

      {user && (
        <div
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-hairline)',
            borderRadius: 'var(--radius-lg)',
            padding: '14px 18px',
            marginBottom: 20,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div className="flex items-center gap-2" style={{ fontSize: '13.5px', color: 'var(--text-primary)' }}>
            <LuBell size={16} strokeWidth={1.6} style={{ color: 'var(--accent)' }} />
            <span>
              <strong>Bay availability alerts:</strong> Get notified as soon as a bay opens up.
            </span>
          </div>
          <div className="flex items-center gap-2" style={{ flexWrap: 'wrap' }}>
            <select
              aria-label="Alert vehicle type"
              className="slot-modal-input"
              style={{ width: 130, minHeight: 36, height: 36, padding: '0 10px', fontSize: '13px' }}
              value={alertVehicleType}
              onChange={(e) => setAlertVehicleType(e.target.value)}
            >
              <option value="car">Car</option>
              <option value="suv">SUV</option>
              <option value="bike">Bike</option>
              <option value="van">Van</option>
              <option value="minibus">Minibus</option>
            </select>
            <button
              type="button"
              onClick={handleCreateWaitlistAlert}
              disabled={alertSubmitting}
              className="retry-button"
              style={{ height: 36, padding: '0 14px', fontSize: '13px' }}
            >
              {alertSubmitting ? 'Adding...' : 'Notify me'}
            </button>
          </div>
          {waitlistAlerts.length > 0 && (
            <div className="flex items-center gap-2" style={{ width: '100%', flexWrap: 'wrap' }}>
              {waitlistAlerts.map((alert) => (
                <span
                  key={alert.id}
                  className="slot-pill"
                  style={{
                    backgroundColor:
                      alert.status === 'NOTIFIED'
                        ? 'var(--status-available-bg)'
                        : 'var(--bg-raised)',
                    color:
                      alert.status === 'NOTIFIED'
                        ? 'var(--status-available)'
                        : 'var(--text-secondary)',
                    border: '1px solid var(--border-hairline)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '4px 10px',
                    fontSize: '12px',
                  }}
                >
                  <span>
                    {formatVehicleType(alert.vehicleType)}
                    {alert.status === 'NOTIFIED'
                      ? ` — ${alert.notifiedSlotLocation || 'Bay'} open!`
                      : ' (Watching)'}
                  </span>
                  {alert.status === 'NOTIFIED' && alert.notifiedSlotLocation && (
                    <button
                      type="button"
                      onClick={() => {
                        const match = slots.find(
                          (s) =>
                            s.location?.toLowerCase() ===
                            alert.notifiedSlotLocation.toLowerCase()
                        );
                        if (match) {
                          setSelectedSlot(match);
                        }
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: 0,
                        fontSize: '12px',
                        fontWeight: 600,
                        textDecoration: 'underline',
                        color: 'inherit',
                      }}
                    >
                      Open
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemoveWaitlistAlert(alert.id)}
                    aria-label="Remove waitlist alert"
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      padding: 0,
                      display: 'inline-flex',
                      color: 'inherit',
                    }}
                  >
                    <LuTrash2 size={12} strokeWidth={1.6} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {hasViolation && (
        <ViolationNotificationModal
          isOpen={isViolationModalOpen}
          onClose={() => setIsViolationModalOpen(false)}
          onNavigateToHistory={() => {
            setIsViolationModalOpen(false);
            navigate('/reservation-history');
          }}
        />
      )}

      <div className="stats-grid">
        <div className="stat-card accent-available clickable" onClick={() => scrollToSection('available-slots')}>
          <div className="stat-content">
            <span className="stat-label">Available bays</span>
            <div className="stat-number">{availableCount}</div>
          </div>
          <div className="stat-icon-badge available" aria-hidden="true">
            <LuCircleCheck size={18} strokeWidth={1.75} />
          </div>
        </div>
        <div className="stat-card accent-reserved clickable" onClick={() => scrollToSection('reserved-slots')}>
          <div className="stat-content">
            <span className="stat-label">Reserved bays</span>
            <div className="stat-number">{reservedCount}</div>
          </div>
          <div className="stat-icon-badge reserved" aria-hidden="true">
            <LuClock size={18} strokeWidth={1.75} />
          </div>
        </div>
        <div
          className="stat-card accent-occupied clickable"
          role="button"
          tabIndex={0}
          onClick={() => navigate('/entry-exit')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              navigate('/entry-exit');
            }
          }}
        >
          <div className="stat-content">
            <span className="stat-label">Occupied bays</span>
            <div className="stat-number">{occupiedCount}</div>
          </div>
          <div className="stat-icon-badge occupied" aria-hidden="true">
            <LuCar size={18} strokeWidth={1.75} />
          </div>
        </div>
        <div className="stat-card accent-total clickable" onClick={() => scrollToSection('available-slots')}>
          <div className="stat-content">
            <span className="stat-label">Total capacity</span>
            <div className="stat-number">{totalSlots}</div>
          </div>
          <div className="stat-icon-badge total" aria-hidden="true">
            <LuSquareParking size={18} strokeWidth={1.75} />
          </div>
        </div>
      </div>

      {loading && (
        <div className="loading-container">
          <div className="loading-spinner-modern"></div>
          <span className="loading-text">Loading parking bays</span>
        </div>
      )}

      {error && (
        <ErrorModal
          errorMessage={error}
          onClose={() => setError('')}
        />
      )}

      {shareStatusNotice && (
        <div
          className="modal-notice success"
          style={{ marginBottom: 16, justifyContent: 'space-between', alignItems: 'center' }}
        >
          <span>{shareStatusNotice}</span>
          <button
            type="button"
            onClick={() => setShareStatusNotice('')}
            className="admin-btn update"
            style={{ flexShrink: 0 }}
          >
            Dismiss
          </button>
        </div>
      )}

      {!loading && favoriteSlots.length > 0 && (
        <div id="favorite-slots" className="slots-section">
          <div className="section-header">
            <h2 className="section-title">
              <LuStar size={16} strokeWidth={1.75} fill="#f59e0b" color="#f59e0b" />
              <span>Favorite bays</span>
            </h2>
            <span className="section-count">{favoriteSlots.length} pinned</span>
          </div>
          <div className="modern-slot-grid">
            {favoriteSlots.map((slot) => (
              <div
                key={`fav-${slot.id}`}
                className={`modern-slot-card ${
                  slot.status === 'Available'
                    ? 'available-card'
                    : slot.status === 'Reserved'
                    ? 'reserved-card'
                    : ''
                }`}
                onClick={() => setSelectedSlot(slot)}
              >
                <div className="slot-card-header">
                  <BayPlate code={slot.location} status={slot.status} />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => handleToggleFavorite(slot.id, e)}
                      aria-label="Toggle favorite bay"
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: 2,
                        display: 'inline-flex',
                      }}
                    >
                      <LuStar size={15} strokeWidth={1.75} fill="#f59e0b" color="#f59e0b" />
                    </button>
                    <span className={`slot-pill ${slot.status?.toLowerCase()}`}>
                      {slot.status}
                    </span>
                  </div>
                </div>
                <div className="slot-card-body">
                  <div className="slot-type-chip">
                    <span className="type-icon">
                      {getVehicleIcon(slot.type || 'car')}
                    </span>
                    <span>{formatVehicleType(slot.type || 'car')}</span>
                  </div>
                  {slot.address && (
                    <div
                      className="flex items-center gap-1"
                      style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: 6 }}
                    >
                      <LuMapPin size={12} strokeWidth={1.5} />
                      <span>{slot.address}</span>
                    </div>
                  )}
                </div>
                <div className="slot-card-footer">
                  <span>
                    {slot.status === 'Available'
                      ? 'Reserve bay'
                      : slot.status === 'Maintenance'
                      ? 'Closed for maintenance'
                      : 'View details'}
                  </span>
                  <LuArrowRight size={15} strokeWidth={1.5} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && availableSlots.length > 0 && (
        <div id="available-slots" className="slots-section">
          <div className="section-header">
            <h2 className="section-title">
              <span className="bay-dot available" />
              Available bays
            </h2>
            <span className="section-count">{availableSlots.length} bays</span>
          </div>
          <div className="modern-slot-grid">
            {availableSlots.map((slot) => (
              <div
                key={slot.id}
                className="modern-slot-card available-card"
                onClick={() => setSelectedSlot(slot)}
              >
                <div className="slot-card-header">
                  <BayPlate code={slot.location} status={slot.status} />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => handleToggleFavorite(slot.id, e)}
                      aria-label="Toggle favorite bay"
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: 2,
                        display: 'inline-flex',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <LuStar
                        size={15}
                        strokeWidth={1.75}
                        fill={favoriteSlotIds.includes(slot.id) ? '#f59e0b' : 'none'}
                        color={favoriteSlotIds.includes(slot.id) ? '#f59e0b' : 'currentColor'}
                      />
                    </button>
                    <span className="slot-pill available">Available</span>
                  </div>
                </div>
                <div className="slot-card-body">
                  <div className="slot-type-chip">
                    <span className="type-icon">
                      {getVehicleIcon(slot.type || 'car')}
                    </span>
                    <span>{formatVehicleType(slot.type || 'car')}</span>
                  </div>
                  {slot.address && (
                    <div
                      className="flex items-center gap-1"
                      style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: 6 }}
                    >
                      <LuMapPin size={12} strokeWidth={1.5} />
                      <span>{slot.address}</span>
                    </div>
                  )}
                </div>
                <div className="slot-card-footer">
                  <span>Reserve bay</span>
                  <LuArrowRight size={15} strokeWidth={1.5} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && availableSlots.length === 0 && (
        <div id="available-slots" className="empty-state">
          <div className="empty-icon">
            <LuCircleOff size={20} strokeWidth={1.5} />
          </div>
          <h3 className="empty-title">No available bays</h3>
          <p className="empty-description">
            All parking bays are currently reserved or occupied. Request a share on a reserved bay below, or set an availability alert.
          </p>
        </div>
      )}

      {!loading && reservedSlots.length > 0 && (
        <div id="reserved-slots" className="slots-section">
          <div className="section-header">
            <h2 className="section-title">
              <span className="bay-dot reserved" />
              Reserved bays
            </h2>
            <span className="section-count">{reservedSlots.length} bays</span>
          </div>
          <div className="modern-slot-grid">
            {reservedSlots.map((slot) => (
              <div
                key={slot.id}
                className="modern-slot-card reserved-card"
                onClick={() => setSelectedSlot(slot)}
              >
                <div className="slot-card-header">
                  <BayPlate code={slot.location} status={slot.status} />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => handleToggleFavorite(slot.id, e)}
                      aria-label="Toggle favorite bay"
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: 2,
                        display: 'inline-flex',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <LuStar
                        size={15}
                        strokeWidth={1.75}
                        fill={favoriteSlotIds.includes(slot.id) ? '#f59e0b' : 'none'}
                        color={favoriteSlotIds.includes(slot.id) ? '#f59e0b' : 'currentColor'}
                      />
                    </button>
                    <span className="slot-pill reserved">Reserved</span>
                  </div>
                </div>
                <div className="slot-card-body">
                  <div className="slot-type-chip">
                    <span className="type-icon">
                      {getVehicleIcon(slot.type || 'car')}
                    </span>
                    <span>{formatVehicleType(slot.type || 'car')}</span>
                  </div>
                  {slot.address && (
                    <div
                      className="flex items-center gap-1"
                      style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: 6 }}
                    >
                      <LuMapPin size={12} strokeWidth={1.5} />
                      <span>{slot.address}</span>
                    </div>
                  )}
                  <div className="reservation-details">
                    <div className="reserved-by">
                      <LuUser size={14} strokeWidth={1.5} className="ui-icon" />
                      <span>{slot.user?.name || 'Unknown driver'}</span>
                    </div>
                    {slot.bookingStart && (
                      <div className="booking-time tabular-nums">
                        <LuClock size={14} strokeWidth={1.5} className="ui-icon" />
                        <span>{new Date(slot.bookingStart).toLocaleDateString()}</span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="slot-card-footer">
                  <span>{slot.reservedBy === user?.id ? 'Manage reservation' : 'View details'}</span>
                  <LuArrowRight size={15} strokeWidth={1.5} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && maintenanceSlots.length > 0 && (
        <div id="maintenance-slots" className="slots-section">
          <div className="section-header">
            <h2 className="section-title">
              <LuWrench size={16} strokeWidth={1.6} />
              <span>Maintenance bays</span>
            </h2>
            <span className="section-count">{maintenanceSlots.length} bays</span>
          </div>
          <div className="modern-slot-grid">
            {maintenanceSlots.map((slot) => (
              <div
                key={slot.id}
                className="modern-slot-card"
                style={{ opacity: 0.78 }}
                onClick={() => setSelectedSlot(slot)}
              >
                <div className="slot-card-header">
                  <BayPlate code={slot.location} status={slot.status} />
                  <span className="slot-pill reserved">Maintenance</span>
                </div>
                <div className="slot-card-body">
                  <div className="slot-type-chip">
                    <span className="type-icon">
                      {getVehicleIcon(slot.type || 'car')}
                    </span>
                    <span>{formatVehicleType(slot.type || 'car')}</span>
                  </div>
                  {slot.address && (
                    <div
                      className="flex items-center gap-1"
                      style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: 6 }}
                    >
                      <LuMapPin size={12} strokeWidth={1.5} />
                      <span>{slot.address}</span>
                    </div>
                  )}
                </div>
                <div className="slot-card-footer">
                  <span>Temporarily unavailable</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeSelectedSlot && (
        <div className="modern-modal-overlay">
          <SlotModal
            slot={activeSelectedSlot}
            user={user}
            userVehicles={userVehicles}
            isFavorite={favoriteSlotIds.includes(activeSelectedSlot.id)}
            onToggleFavorite={handleToggleFavorite}
            onClose={() => setSelectedSlot(null)}
            onReserve={handleReserve}
            onCancel={handleCancel}
            onCheckIn={handleCheckIn}
            actionLoading={actionLoading}
            onShareRequestClick={(slot) => {
              setSlotToShare(slot);
              setIsShareRequestModalOpen(true);
            }}
            onShareRequestResolved={(outcome) => {
              fetchPendingShareRequests();
              fetchSlots(false);
              if (outcome === 'ACCEPTED') {
                setShareStatusNotice('Slot sharing accepted. The bay has been assigned to the requesting driver.');
              }
            }}
            onBookingScheduled={(scheduledSlot) => {
              fetchSlots(false);
              setShareStatusNotice(
                `Future booking scheduled for bay ${scheduledSlot.location}. It will activate automatically once the current reservation ends.`
              );
            }}
            onRecurringScheduled={(scheduledSlot, res) => {
              fetchSlots(false);
              setShareStatusNotice(
                `Scheduled ${res.createdCount} recurring booking${res.createdCount > 1 ? 's' : ''} for bay ${scheduledSlot.location}.${
                  res.skippedDates?.length ? ` (${res.skippedDates.length} conflicting date(s) skipped)` : ''
                }`
              );
            }}
          />
        </div>
      )}

      {checkInSlot && (
        <div className="modern-modal-overlay checkin-modal-overlay">
          <CheckInConfirmationModal
            slot={checkInSlot}
            onClose={() => setCheckInSlot(null)}
            onConfirmCheckIn={handleConfirmCheckIn}
            actionLoading={actionLoading}
          />
        </div>
      )}

      {isShareRequestModalOpen && slotToShare && (
        <div className="modern-modal-overlay">
          <ShareRequestModal
            slot={slotToShare}
            originalUserId={slotToShare.reservedBy}
            onSuccess={() => {
              setSelectedSlot(null);
              setShareStatusNotice(
                `Share request sent for bay ${slotToShare.location}. The current driver has been notified.`
              );
            }}
            onClose={() => {
              setIsShareRequestModalOpen(false);
              setSlotToShare(null);
            }}
          />
        </div>
      )}

      {currentShareRequest && !selectedSlot && !isShareRequestModalOpen && (
        <div className="modern-modal-overlay">
          <ShareRequestNotificationModal
            request={currentShareRequest}
            onClose={handleCloseShareNotification}
            onUpdateRequests={(outcome) => {
              fetchPendingShareRequests();
              fetchSlots(false);
              if (outcome === 'ACCEPTED') {
                setShareStatusNotice('Slot sharing accepted. Your reservation was removed and assigned to the requester.');
              }
            }}
          />
        </div>
      )}
    </div>
  );
};

export default HomePage;
