import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { LuTriangleAlert, LuCreditCard, LuReceipt } from 'react-icons/lu';
import { getReservationHistoryById, updatePaymentStatus, getPricingConfig } from '../services/api';
import { BayPlate, formatVehicleType } from '../components/VehicleIcons';
import SandboxPaymentFields, { validateSandboxPaymentClient } from '../components/SandboxPaymentFields';
import '../styles/custom-styles.css';
import '../styles/custom-payment.css';

const PaymentPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paymentError, setPaymentError] = useState('');
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('Card');
  const [paymentDetails, setPaymentDetails] = useState({ provider: 'bKash' });
  const [onlineReservationFee, setOnlineReservationFee] = useState(20);

  useEffect(() => {
    getPricingConfig()
      .then((cfg) => {
        if (cfg?.onlineReservationFee !== undefined) {
          setOnlineReservationFee(cfg.onlineReservationFee);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        setLoading(true);
        const data = await getReservationHistoryById(id);
        setHistory(data);
        setError('');
      } catch (err) {
        setError('Failed to load payment details. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [id]);

  const handlePayNow = async () => {
    if (!history) return;
    const validationError = validateSandboxPaymentClient(paymentMethod, paymentDetails);
    if (validationError) {
      setPaymentError(validationError);
      return;
    }

    setPaymentError('');
    setPaymentProcessing(true);
    try {
      await updatePaymentStatus(history.id, 'Paid', {
        paymentMethod,
        paymentDetails,
      });
      navigate('/reservation-history');
    } catch (err) {
      setPaymentError(err.response?.data?.error || 'Failed to process payment. Please try again.');
    } finally {
      setPaymentProcessing(false);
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
          <span className="loading-text">Loading payment details</span>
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
          <h3 className="error-title">Payment error</h3>
          <p className="error-message">{error}</p>
          <button onClick={() => navigate('/reservation-history')} className="retry-button">
            Back to history
          </button>
        </div>
      </div>
    );
  }

  if (!history) {
    return (
      <div className="modern-homepage-container">
        <div className="empty-state">
          <div className="empty-state-icon">
            <LuReceipt size={20} strokeWidth={1.5} />
          </div>
          <h3 className="empty-state-title">No payment details found</h3>
          <p className="empty-state-description">The reservation record for this payment could not be loaded.</p>
          <button onClick={() => navigate('/reservation-history')} className="retry-button" style={{ marginTop: 16 }}>
            Back to history
          </button>
        </div>
      </div>
    );
  }

  const totalAmountDue = history.fee || 0;
  const parkingFeeDisplay = Math.max(0, totalAmountDue - onlineReservationFee - (history.penaltyFee || 0));

  return (
    <div className="modern-homepage-container">
      <div className="payment-invoice-card">
        <div className="invoice-header">
          <h1 className="invoice-title">Payment invoice</h1>
          <p className="invoice-date">{new Date().toLocaleDateString()}</p>
        </div>

        <div className="invoice-section">
          <h2 className="payment-section-title">Driver</h2>
          <div className="detail-row">
            <span className="detail-label">Name</span>
            <span className="detail-value">{history.user?.name || 'N/A'}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Email</span>
            <span className="detail-value">{history.user?.email || 'N/A'}</span>
          </div>
        </div>

        <div className="invoice-section">
          <h2 className="payment-section-title">Vehicle</h2>
          <div className="detail-row">
            <span className="detail-label">License plate</span>
            <span className="detail-value font-mono">{history.vehiclePlate}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Model</span>
            <span className="detail-value">{history.vehicleModel}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Type</span>
            <span className="detail-value">{formatVehicleType(history.vehicleType)}</span>
          </div>
        </div>

        <div className="invoice-section">
          <h2 className="payment-section-title">Session</h2>
          <div className="detail-row">
            <span className="detail-label">Bay</span>
            <span className="detail-value">
              <BayPlate code={history.slotLocation} />
            </span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Check-in</span>
            <span className="detail-value">{formatDateTime(history.checkInTime)}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Check-out</span>
            <span className="detail-value">{formatDateTime(history.checkOutTime)}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Duration</span>
            <span className="detail-value">{formatDuration(history.duration)}</span>
          </div>
        </div>

        <div className="invoice-section">
          <h2 className="payment-section-title">Charges</h2>
          <div className="detail-row">
            <span className="detail-label">Parking fee</span>
            <span className="detail-value">{parkingFeeDisplay} Taka</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Online reservation fee</span>
            <span className="detail-value">{onlineReservationFee} Taka</span>
          </div>
          {history.penaltyFee > 0 && (
            <div className="detail-row">
              <span className="detail-label" style={{ color: 'var(--status-occupied)' }}>Violation fee</span>
              <span className="detail-value" style={{ color: 'var(--status-occupied)' }}>
                {history.penaltyFee} Taka
              </span>
            </div>
          )}
          <div className="detail-row total-row">
            <span className="detail-label">Total due</span>
            <span className="detail-value">{totalAmountDue} Taka</span>
          </div>
        </div>

        {history.paymentStatus !== 'Paid' && (
          <div className="invoice-section">
            <SandboxPaymentFields
              paymentMethod={paymentMethod}
              onMethodChange={setPaymentMethod}
              paymentDetails={paymentDetails}
              onDetailsChange={setPaymentDetails}
              disabled={paymentProcessing}
            />
            {paymentError && (
              <p className="text-danger" style={{ marginTop: 10 }}>
                {paymentError}
              </p>
            )}
          </div>
        )}

        <div className="invoice-footer">
          {history.paymentStatus === 'Paid' ? (
            <p className="payment-status-paid">Payment processed</p>
          ) : (
            <button
              onClick={handlePayNow}
              className="pay-now-button"
              disabled={paymentProcessing}
            >
              <LuCreditCard size={15} strokeWidth={1.5} />
              <span>{paymentProcessing ? 'Processing...' : `Pay ${totalAmountDue} Taka`}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentPage;
