import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LuUser,
  LuClock,
  LuArrowRight,
  LuCircleOff,
  LuCircleCheck,
  LuCar,
  LuSquareParking,
} from 'react-icons/lu';
import {
  getSlots,
  updateSlot,
  checkIn,
  getReservationHistoryByUser,
  getVehiclesByOwner,
  getShareRequests,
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

  const activeSelectedSlot = selectedSlot
    ? slots.find((s) => s.id === selectedSlot.id) || selectedSlot
    : null;

  const availableSlots = slots.filter((slot) => slot.status === 'Available');
  const reservedSlots = slots.filter((slot) => slot.status === 'Reserved');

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
      setError('Failed to reserve slot.');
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
    } catch (err) {
      setError('Failed to cancel reservation.');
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
                  <span className="slot-pill available">Available</span>
                </div>
                <div className="slot-card-body">
                  <div className="slot-type-chip">
                    <span className="type-icon">
                      {getVehicleIcon(slot.type || 'car')}
                    </span>
                    <span>{formatVehicleType(slot.type || 'car')}</span>
                  </div>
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
            All parking bays are currently reserved or occupied. You can request a share on a reserved bay below.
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
                  <span className="slot-pill reserved">Reserved</span>
                </div>
                <div className="slot-card-body">
                  <div className="slot-type-chip">
                    <span className="type-icon">
                      {getVehicleIcon(slot.type || 'car')}
                    </span>
                    <span>{formatVehicleType(slot.type || 'car')}</span>
                  </div>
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

      {activeSelectedSlot && (
        <div className="modern-modal-overlay">
          <SlotModal
            slot={activeSelectedSlot}
            user={user}
            userVehicles={userVehicles}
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
