import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LuClipboardList,
  LuCar,
  LuClock,
  LuTriangleAlert,
  LuDownload,
  LuStar,
  LuCreditCard,
  LuChevronRight,
  LuReceipt,
  LuX,
  LuTrash2,
} from 'react-icons/lu';
import {
  getReservationHistoryByUser,
  leaveFeedback,
  getPaymentInvoiceByReservationId,
  deleteReservation,
} from '../services/api';
import { downloadInvoice } from '../utils/invoiceDownload';
import FeedbackModal from '../components/FeedbackModal';
import { BayPlate, formatVehicleType } from '../components/VehicleIcons';
import '../styles/custom-styles.css';

const buildFallbackInvoice = (history, user) => {
  const penaltyFee = history.penaltyFee || 0;
  const totalAmount = history.fee ?? penaltyFee;
  return {
    id: history.id,
    invoiceNumber: `REC-${String(history.id).slice(-8).toUpperCase()}`,
    paymentDate: history.checkOutTime || history.reservedEnd || history.updatedAt,
    paymentStatus: history.paymentStatus || 'Paid',
    paymentMethod: 'Online',
    userName: user?.name || 'Driver',
    userEmail: user?.email || 'N/A',
    userContact: user?.contact,
    vehiclePlate: history.vehiclePlate,
    vehicleModel: history.vehicleModel,
    vehicleType: history.vehicleType,
    slotLocation: history.slotLocation,
    checkInTime: history.checkInTime,
    checkOutTime: history.checkOutTime,
    duration: history.duration,
    parkingFee: Math.max(0, totalAmount - penaltyFee),
    onlineReservationFee: 0,
    penaltyFee,
    violationType: history.violationType,
    totalAmount,
  };
};

const ReservationHistoryPage = () => {
  const navigate = useNavigate();
  const [reservationHistory, setReservationHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [user, setUser] = useState(null);
  const [activeHistory, setActiveHistory] = useState(null);
  const [invoiceDetails, setInvoiceDetails] = useState(null);
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const [invoiceError, setInvoiceError] = useState('');
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [selectedHistory, setSelectedHistory] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const handlePayment = (historyId) => {
    navigate(`/payment/${historyId}`);
  };

  const handleOpenEntry = (history) => {
    setActiveHistory(history);
    setInvoiceDetails(null);
    setInvoiceError('');
  };

  const handleCloseDetail = () => {
    setActiveHistory(null);
    setInvoiceDetails(null);
    setInvoiceError('');
  };

  const handleDeleteEntry = async (history, e) => {
    if (e) {
      e.stopPropagation();
    }
    if (!window.confirm('Delete this reservation history entry?')) {
      return;
    }

    setDeletingId(history.id);
    try {
      await deleteReservation(history.id);
      setReservationHistory((prev) => prev.filter((item) => item.id !== history.id));
      if (activeHistory?.id === history.id) {
        handleCloseDetail();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete reservation history entry.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleFeedbackClick = (history) => {
    setSelectedHistory(history);
    setIsFeedbackModalOpen(true);
  };

  const handleFeedbackClose = () => {
    setIsFeedbackModalOpen(false);
    setSelectedHistory(null);
  };

  const handleFeedbackSubmit = async (feedbackData) => {
    await leaveFeedback(feedbackData);
    if (!user || !user.id) return;
    setLoading(true);
    setError('');
    try {
      const history = await getReservationHistoryByUser(user.id);
      const list = history || [];
      setReservationHistory(list);
      if (activeHistory) {
        const refreshed = list.find((item) => item.id === activeHistory.id);
        if (refreshed) {
          setActiveHistory(refreshed);
        }
      }
    } catch (err) {
      setError(`Failed to load reservation history: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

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

  useEffect(() => {
    const fetchReservationHistory = async () => {
      if (!user || !user.id) {
        return;
      }

      setLoading(true);
      setError('');
      try {
        const history = await getReservationHistoryByUser(user.id);
        setReservationHistory(history || []);
      } catch (err) {
        setError(`Failed to load reservation history: ${err.message}`);
      } finally {
        setLoading(false);
      }
    };

    fetchReservationHistory();
  }, [user]);

  useEffect(() => {
    let cancelled = false;

    const loadInvoice = async () => {
      if (!activeHistory || activeHistory.paymentStatus !== 'Paid') {
        setInvoiceDetails(null);
        setInvoiceLoading(false);
        return;
      }

      setInvoiceLoading(true);
      setInvoiceError('');
      try {
        const invoice = await getPaymentInvoiceByReservationId(activeHistory.id);
        if (!cancelled) {
          setInvoiceDetails(invoice);
        }
      } catch (err) {
        if (!cancelled) {
          if (err.response?.status === 404) {
            setInvoiceDetails(buildFallbackInvoice(activeHistory, user));
          } else {
            setInvoiceError('Could not load itemized invoice details.');
          }
        }
      } finally {
        if (!cancelled) {
          setInvoiceLoading(false);
        }
      }
    };

    loadInvoice();

    return () => {
      cancelled = true;
    };
  }, [activeHistory, user]);

  useEffect(() => {
    if (!activeHistory || isFeedbackModalOpen) return undefined;

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleCloseDetail();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeHistory, isFeedbackModalOpen]);

  const handleDownloadInvoice = async () => {
    if (!activeHistory) return;

    if (invoiceDetails) {
      downloadInvoice(invoiceDetails);
      return;
    }

    setInvoiceLoading(true);
    setInvoiceError('');
    try {
      const invoice = await getPaymentInvoiceByReservationId(activeHistory.id);
      setInvoiceDetails(invoice);
      downloadInvoice(invoice);
    } catch (err) {
      if (err.response?.status === 404) {
        const fallback = buildFallbackInvoice(activeHistory, user);
        setInvoiceDetails(fallback);
        downloadInvoice(fallback);
      } else {
        setInvoiceError('Could not fetch invoice details for download.');
      }
    } finally {
      setInvoiceLoading(false);
    }
  };

  const formatDateTime = (dateTime) => {
    if (!dateTime) return 'N/A';
    return new Date(dateTime).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  const formatDuration = (minutes) => {
    if (!minutes) return 'N/A';
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  if (loading) {
    return (
      <div className="modern-homepage-container">
        <div className="loading-container">
          <div className="loading-spinner-modern"></div>
          <span className="loading-text">Loading reservation history</span>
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
          <h3 className="error-title">Error loading history</h3>
          <p className="error-message">{error}</p>
          <button onClick={() => window.location.reload()} className="retry-button">
            Retry
          </button>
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
              <LuClipboardList size={24} strokeWidth={1.5} />
            </span>
            Reservation history
          </h1>
          <p className="homepage-subtitle">
            Click any reservation entry to inspect session details and download its invoice
          </p>
        </div>
      </div>

      {reservationHistory.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <LuClipboardList size={20} strokeWidth={1.5} />
          </div>
          <h3 className="empty-state-title">No reservation history</h3>
          <p className="empty-state-description">
            Your completed parking sessions will appear here after check-out.
          </p>
        </div>
      ) : (
        <div className="history-list-card">
          <div className="history-list-toolbar">
            <span className="history-list-count tabular-nums">
              {reservationHistory.length}{' '}
              {reservationHistory.length === 1 ? 'reservation' : 'reservations'}
            </span>
            <span className="history-list-hint">
              Select an entry to view full history &amp; invoice
            </span>
          </div>

          <div className="history-list-rows">
            {reservationHistory.map((history) => {
              const sessionTime = history.checkOutTime
                ? `Completed ${formatDateTime(history.checkOutTime)}`
                : `Reserved ${formatDateTime(history.reservedStart)}`;

              return (
                <div
                  key={history.id}
                  role="button"
                  tabIndex={0}
                  className="history-list-row"
                  onClick={() => handleOpenEntry(history)}
                  onKeyDown={(e) => {
                    if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      handleOpenEntry(history);
                    }
                  }}
                >
                  <div className="history-row-main">
                    <BayPlate code={history.slotLocation} />
                    <div className="history-row-info">
                      <div className="history-row-title">
                        <span className="font-mono">{history.vehiclePlate}</span>
                        <span className="history-row-vehicle-meta">
                          {history.vehicleModel} ({formatVehicleType(history.vehicleType)})
                        </span>
                      </div>
                      <div className="history-row-sub">
                        <span>{sessionTime}</span>
                        {history.violationType && (
                          <span className="history-violation-pill">
                            <LuTriangleAlert size={12} strokeWidth={1.75} />
                            <span>{history.violationType}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="history-row-meta">
                    <span className="history-row-duration">
                      {formatDuration(history.duration)}
                    </span>
                    {history.fee != null && (
                      <span className="status-badge tabular-nums">{history.fee} Taka</span>
                    )}
                    <span
                      className={`status-badge ${
                        history.paymentStatus === 'Paid' ? 'paid' : 'not-paid'
                      }`}
                    >
                      {history.paymentStatus === 'Paid' ? 'Paid' : 'Not paid'}
                    </span>
                    {history.paymentStatus === 'Paid' && !history.violationType && (
                      <button
                        type="button"
                        className="history-delete-button"
                        disabled={deletingId === history.id}
                        onClick={(e) => handleDeleteEntry(history, e)}
                        aria-label={`Delete reservation for ${history.vehiclePlate}`}
                      >
                        <LuTrash2 size={14} strokeWidth={1.6} />
                        <span>{deletingId === history.id ? 'Deleting...' : 'Delete'}</span>
                      </button>
                    )}
                    <span className="history-row-chevron" aria-hidden="true">
                      <LuChevronRight size={18} strokeWidth={1.75} />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeHistory && !isFeedbackModalOpen && (
        <div className="slot-modal-overlay" onClick={handleCloseDetail}>
          <div
            className="slot-modal-card history-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="history-detail-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={handleCloseDetail}
              className="slot-modal-close"
              aria-label="Close reservation details"
            >
              <LuX size={16} strokeWidth={1.5} />
            </button>

            <div className="slot-modal-content">
              <div className="slot-modal-header">
                <div className="history-modal-header-row">
                  <BayPlate code={activeHistory.slotLocation} />
                  <div className="history-status">
                    {activeHistory.fee != null && (
                      <span className="status-badge tabular-nums">{activeHistory.fee} Taka</span>
                    )}
                    <span
                      className={`status-badge ${
                        activeHistory.paymentStatus === 'Paid' ? 'paid' : 'not-paid'
                      }`}
                    >
                      {activeHistory.paymentStatus === 'Paid' ? 'Paid' : 'Not paid'}
                    </span>
                  </div>
                </div>
                <h3 id="history-detail-title" className="slot-modal-title">
                  Reservation details
                </h3>
                <p className="slot-modal-subtitle">
                  {activeHistory.checkOutTime
                    ? `Completed ${formatDateTime(activeHistory.checkOutTime)}`
                    : `Reserved ${formatDateTime(activeHistory.reservedStart)}`}
                </p>
              </div>

              <div className="history-detail-sections">
                <div className="history-detail-block">
                  <h4 className="section-subtitle">
                    <LuCar size={15} strokeWidth={1.5} className="ui-icon" />
                    <span>Vehicle</span>
                  </h4>
                  <div className="detail-grid">
                    <div className="detail-item">
                      <span className="detail-label">License plate</span>
                      <span className="detail-value font-mono">{activeHistory.vehiclePlate}</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Model</span>
                      <span className="detail-value">{activeHistory.vehicleModel}</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Type</span>
                      <span className="detail-value">
                        {formatVehicleType(activeHistory.vehicleType)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="history-detail-block">
                  <h4 className="section-subtitle">
                    <LuClock size={15} strokeWidth={1.5} className="ui-icon" />
                    <span>Timing</span>
                  </h4>
                  <div className="detail-grid">
                    <div className="detail-item">
                      <span className="detail-label">Reserved window</span>
                      <span className="detail-value text-xs">
                        {formatDateTime(activeHistory.reservedStart)} —{' '}
                        {formatDateTime(activeHistory.reservedEnd)}
                      </span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Duration</span>
                      <span className="detail-value">
                        {formatDuration(activeHistory.duration)}
                      </span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Check-in</span>
                      <span className="detail-value">
                        {formatDateTime(activeHistory.checkInTime)}
                      </span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Check-out</span>
                      <span className="detail-value">
                        {formatDateTime(activeHistory.checkOutTime)}
                      </span>
                    </div>
                  </div>
                </div>

                {activeHistory.violationType && (
                  <div className="violation-section" style={{ margin: 0 }}>
                    <h4
                      className="section-subtitle"
                      style={{ color: 'var(--status-occupied)', marginBottom: 8 }}
                    >
                      <LuTriangleAlert size={15} strokeWidth={1.5} />
                      <span>Violation recorded</span>
                    </h4>
                    <div className="detail-grid">
                      <div className="detail-item">
                        <span className="detail-label">Type</span>
                        <span className="detail-value" style={{ color: 'var(--status-occupied)' }}>
                          {activeHistory.violationType}
                        </span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">Penalty fee</span>
                        <span className="detail-value" style={{ color: 'var(--status-occupied)' }}>
                          {activeHistory.penaltyFee || 0} Taka
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {activeHistory.paymentStatus === 'Paid' && (
                  <div className="history-detail-block">
                    <h4 className="section-subtitle">
                      <LuReceipt size={15} strokeWidth={1.5} className="ui-icon" />
                      <span>Invoice summary</span>
                    </h4>

                    {invoiceLoading && !invoiceDetails ? (
                      <p className="detail-label" style={{ margin: 0 }}>
                        Loading invoice details...
                      </p>
                    ) : invoiceError ? (
                      <p className="auth-error" style={{ margin: 0 }}>
                        {invoiceError}
                      </p>
                    ) : invoiceDetails ? (
                      <div className="history-invoice-box">
                        <div className="history-invoice-meta">
                          <span className="history-invoice-number">
                            {invoiceDetails.invoiceNumber}
                          </span>
                          <span>
                            {invoiceDetails.paymentMethod || 'Online'} &bull; Paid{' '}
                            {formatDateTime(invoiceDetails.paymentDate)}
                          </span>
                        </div>
                        <div className="history-fee-rows">
                          <div className="history-fee-row">
                            <span>
                              Parking fee
                              {invoiceDetails.hourlyRate
                                ? ` (${invoiceDetails.hourlyRate} Taka/hr)`
                                : ''}
                            </span>
                            <span>{invoiceDetails.parkingFee ?? 0} Taka</span>
                          </div>
                          {invoiceDetails.onlineReservationFee > 0 && (
                            <div className="history-fee-row">
                              <span>Online reservation fee</span>
                              <span>{invoiceDetails.onlineReservationFee} Taka</span>
                            </div>
                          )}
                          {invoiceDetails.penaltyFee > 0 && (
                            <div
                              className="history-fee-row"
                              style={{ color: 'var(--status-occupied)' }}
                            >
                              <span>Violation fee</span>
                              <span>{invoiceDetails.penaltyFee} Taka</span>
                            </div>
                          )}
                          <div className="history-fee-row total">
                            <span>Total paid</span>
                            <span>{invoiceDetails.totalAmount ?? activeHistory.fee ?? 0} Taka</span>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

              <div className="history-modal-actions">
                <button
                  type="button"
                  className="history-delete-button"
                  disabled={deletingId === activeHistory.id}
                  onClick={() => handleDeleteEntry(activeHistory)}
                >
                  <LuTrash2 size={14} strokeWidth={1.6} />
                  <span>{deletingId === activeHistory.id ? 'Deleting...' : 'Delete'}</span>
                </button>
                {activeHistory.paymentStatus !== 'Paid' && activeHistory.fee ? (
                  <button
                    type="button"
                    className="pay-now-button"
                    onClick={() => handlePayment(activeHistory.id)}
                  >
                    <LuCreditCard size={15} strokeWidth={1.5} />
                    <span>Pay {activeHistory.fee} Taka</span>
                  </button>
                ) : (
                  <>
                    {activeHistory.paymentStatus === 'Paid' && !activeHistory.feedback && (
                      <button
                        type="button"
                        className="leave-feedback-button"
                        onClick={() => handleFeedbackClick(activeHistory)}
                      >
                        <LuStar size={15} strokeWidth={1.5} />
                        <span>Leave feedback</span>
                      </button>
                    )}
                    {activeHistory.paymentStatus === 'Paid' && (
                      <button
                        type="button"
                        className="download-invoice-button"
                        disabled={invoiceLoading}
                        onClick={handleDownloadInvoice}
                      >
                        <LuDownload size={15} strokeWidth={1.5} />
                        <span>{invoiceLoading ? 'Preparing...' : 'Download invoice'}</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {isFeedbackModalOpen && selectedHistory && (
        <FeedbackModal
          reservation={selectedHistory}
          onClose={handleFeedbackClose}
          onSubmit={handleFeedbackSubmit}
        />
      )}
    </div>
  );
};

export default ReservationHistoryPage;
