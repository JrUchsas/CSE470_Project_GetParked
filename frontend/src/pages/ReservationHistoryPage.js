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
} from 'react-icons/lu';
import {
  getReservationHistoryByUser,
  leaveFeedback,
  getPaymentInvoiceByReservationId,
} from '../services/api';
import { downloadInvoice } from '../utils/invoiceDownload';
import FeedbackModal from '../components/FeedbackModal';
import { BayPlate, formatVehicleType } from '../components/VehicleIcons';
import '../styles/custom-styles.css';

const ReservationHistoryPage = () => {
  const navigate = useNavigate();
  const [reservationHistory, setReservationHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [user, setUser] = useState(null);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [selectedHistory, setSelectedHistory] = useState(null);

  const handlePayment = (historyId) => {
    navigate(`/payment/${historyId}`);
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
      setReservationHistory(history || []);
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
            Completed parking sessions, fee breakdowns, and downloadable invoices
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
        <div className="history-cards-container">
          {reservationHistory.map((history) => (
            <div key={history.id} className="history-card">
              <div className="history-card-header">
                <div className="history-location">
                  <BayPlate code={history.slotLocation} />
                  <p className="history-subtitle">
                    Completed {formatDateTime(history.checkOutTime)}
                  </p>
                </div>
                <div className="history-status">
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
                </div>
              </div>

              <div className="history-card-content">
                <div>
                  <h4 className="section-subtitle">
                    <LuCar size={15} strokeWidth={1.5} className="ui-icon" />
                    <span>Vehicle</span>
                  </h4>
                  <div className="detail-grid">
                    <div className="detail-item">
                      <span className="detail-label">License plate</span>
                      <span className="detail-value font-mono">{history.vehiclePlate}</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Model</span>
                      <span className="detail-value">{history.vehicleModel}</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Type</span>
                      <span className="detail-value">{formatVehicleType(history.vehicleType)}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="section-subtitle">
                    <LuClock size={15} strokeWidth={1.5} className="ui-icon" />
                    <span>Timing</span>
                  </h4>
                  <div className="detail-grid">
                    <div className="detail-item">
                      <span className="detail-label">Reserved window</span>
                      <span className="detail-value text-xs">
                        {formatDateTime(history.reservedStart)} — {formatDateTime(history.reservedEnd)}
                      </span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Check-in</span>
                      <span className="detail-value">{formatDateTime(history.checkInTime)}</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Check-out</span>
                      <span className="detail-value">{formatDateTime(history.checkOutTime)}</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Duration</span>
                      <span className="detail-value">{formatDuration(history.duration)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {history.violationType && (
                <div className="violation-section">
                  <h4 className="section-subtitle" style={{ color: 'var(--status-occupied)', marginBottom: 8 }}>
                    <LuTriangleAlert size={15} strokeWidth={1.5} />
                    <span>Violation recorded</span>
                  </h4>
                  <div className="detail-grid">
                    <div className="detail-item">
                      <span className="detail-label">Type</span>
                      <span className="detail-value" style={{ color: 'var(--status-occupied)' }}>
                        {history.violationType}
                      </span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Penalty fee</span>
                      <span className="detail-value" style={{ color: 'var(--status-occupied)' }}>
                        {history.penaltyFee || 0} Taka
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="history-card-footer">
                {history.paymentStatus !== 'Paid' && history.fee ? (
                  <button
                    className="pay-now-button"
                    onClick={() => handlePayment(history.id)}
                  >
                    <LuCreditCard size={15} strokeWidth={1.5} />
                    <span>Pay {history.fee} Taka</span>
                  </button>
                ) : (
                  <>
                    {history.paymentStatus === 'Paid' && !history.feedback && (
                      <button
                        className="leave-feedback-button"
                        onClick={() => handleFeedbackClick(history)}
                      >
                        <LuStar size={15} strokeWidth={1.5} />
                        <span>Leave feedback</span>
                      </button>
                    )}
                    {history.paymentStatus === 'Paid' && (
                      <button
                        className="download-invoice-button"
                        onClick={async () => {
                          try {
                            const invoice = await getPaymentInvoiceByReservationId(history.id);
                            downloadInvoice(invoice);
                          } catch (err) {
                            alert('Could not fetch invoice details for download.');
                          }
                        }}
                      >
                        <LuDownload size={15} strokeWidth={1.5} />
                        <span>Download invoice</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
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
