import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LuCreditCard,
  LuCircleCheck,
  LuDownload,
  LuClock,
  LuCar,
  LuX,
} from 'react-icons/lu';
import {
  updatePaymentStatus,
  getPaymentInvoiceByReservationId,
} from '../services/api';
import { downloadInvoice } from '../utils/invoiceDownload';
import { BayPlate, formatVehicleType } from './VehicleIcons';
import '../styles/custom-slotmodal.css';

const ONLINE_RESERVATION_FEE = 20;

const PaymentModal = ({ reservation, user, onClose }) => {
  const navigate = useNavigate();
  const [processing, setProcessing] = useState(false);
  const [isPaid, setIsPaid] = useState(reservation?.paymentStatus === 'Paid');
  const [invoice, setInvoice] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !processing) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, processing]);

  if (!reservation) return null;

  const totalAmountDue = reservation.fee || 0;
  const penaltyFee = reservation.penaltyFee || 0;
  const parkingFeeDisplay = Math.max(0, totalAmountDue - ONLINE_RESERVATION_FEE - penaltyFee);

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

  const buildFallbackInvoice = () => ({
    id: reservation.id,
    invoiceNumber: `REC-${String(reservation.id).slice(-8).toUpperCase()}`,
    paymentDate: new Date().toISOString(),
    paymentStatus: 'Paid',
    paymentMethod: 'Online',
    userName: user?.name || 'Driver',
    userEmail: user?.email || 'N/A',
    userContact: user?.contact,
    vehiclePlate: reservation.vehiclePlate,
    vehicleModel: reservation.vehicleModel,
    vehicleType: reservation.vehicleType,
    slotLocation: reservation.slotLocation,
    checkInTime: reservation.checkInTime,
    checkOutTime: reservation.checkOutTime,
    duration: reservation.duration,
    parkingFee: parkingFeeDisplay,
    onlineReservationFee: ONLINE_RESERVATION_FEE,
    penaltyFee,
    violationType: reservation.violationType,
    totalAmount: totalAmountDue,
  });

  const handlePayNow = async () => {
    setProcessing(true);
    setError('');
    try {
      await updatePaymentStatus(reservation.id, 'Paid');
      setIsPaid(true);
      try {
        const fetchedInvoice = await getPaymentInvoiceByReservationId(reservation.id);
        setInvoice(fetchedInvoice);
      } catch (invErr) {
        setInvoice(buildFallbackInvoice());
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to process payment. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (invoice) {
      downloadInvoice(invoice);
      return;
    }
    setDownloading(true);
    try {
      const fetchedInvoice = await getPaymentInvoiceByReservationId(reservation.id);
      setInvoice(fetchedInvoice);
      downloadInvoice(fetchedInvoice);
    } catch (err) {
      const fallback = buildFallbackInvoice();
      setInvoice(fallback);
      downloadInvoice(fallback);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="slot-modal-overlay" onClick={() => !processing && onClose()}>
      <div
        className="slot-modal-card history-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-payment-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={processing}
          className="slot-modal-close"
          aria-label="Close payment modal"
        >
          <LuX size={16} strokeWidth={1.5} />
        </button>

        <div className="slot-modal-content">
          <div className="slot-modal-header">
            <div className="history-modal-header-row">
              <BayPlate code={reservation.slotLocation} />
              <span className={`status-badge ${isPaid ? 'paid' : 'not-paid'}`}>
                {isPaid ? 'Paid' : 'Payment due'}
              </span>
            </div>
            <h3 id="checkout-payment-title" className="slot-modal-title">
              {isPaid ? 'Payment completed' : 'Complete checkout payment'}
            </h3>
            <p className="slot-modal-subtitle">
              {isPaid
                ? 'Your payment has been recorded and your PDF invoice is ready'
                : 'Review your session charges and settle payment'}
            </p>
          </div>

          <div className="history-detail-sections">
            <div className="history-detail-block">
              <h4 className="section-subtitle">
                <LuCar size={15} strokeWidth={1.5} className="ui-icon" />
                <span>Session summary</span>
              </h4>
              <div className="detail-grid">
                <div className="detail-item">
                  <span className="detail-label">Vehicle</span>
                  <span className="detail-value">
                    <span className="font-mono">{reservation.vehiclePlate}</span> ({reservation.vehicleModel})
                  </span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Type</span>
                  <span className="detail-value">{formatVehicleType(reservation.vehicleType)}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Check-in</span>
                  <span className="detail-value">{formatDateTime(reservation.checkInTime)}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Check-out</span>
                  <span className="detail-value">{formatDateTime(reservation.checkOutTime)}</span>
                </div>
              </div>
              <div className="detail-item" style={{ marginTop: 10 }}>
                <span className="detail-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <LuClock size={13} strokeWidth={1.5} />
                  Duration
                </span>
                <span className="detail-value">{formatDuration(reservation.duration)}</span>
              </div>
            </div>

            <div className="history-invoice-box">
              {invoice?.invoiceNumber && (
                <div className="history-invoice-meta">
                  <span className="history-invoice-number">{invoice.invoiceNumber}</span>
                  <span>Paid {formatDateTime(invoice.paymentDate)}</span>
                </div>
              )}
              <div className="history-fee-rows">
                <div className="history-fee-row">
                  <span>Parking fee</span>
                  <span>{parkingFeeDisplay} Taka</span>
                </div>
                <div className="history-fee-row">
                  <span>Online reservation fee</span>
                  <span>{ONLINE_RESERVATION_FEE} Taka</span>
                </div>
                {penaltyFee > 0 && (
                  <div className="history-fee-row" style={{ color: 'var(--status-occupied)' }}>
                    <span>Violation fee ({reservation.violationType || 'Violation'})</span>
                    <span>{penaltyFee} Taka</span>
                  </div>
                )}
                <div className="history-fee-row total">
                  <span>{isPaid ? 'Total paid' : 'Total due'}</span>
                  <span>{totalAmountDue} Taka</span>
                </div>
              </div>
            </div>

            {error && <p className="auth-error" style={{ margin: 0 }}>{error}</p>}
          </div>

          <div className="history-modal-actions">
            {isPaid ? (
              <>
                <button
                  type="button"
                  className="download-invoice-button"
                  disabled={downloading}
                  onClick={handleDownloadPdf}
                >
                  <LuDownload size={15} strokeWidth={1.5} />
                  <span>{downloading ? 'Preparing...' : 'Download invoice (PDF)'}</span>
                </button>
                <button
                  type="button"
                  className="slot-modal-btn primary"
                  style={{ flex: '0 0 auto' }}
                  onClick={() => {
                    onClose();
                    navigate('/reservation-history');
                  }}
                >
                  <LuCircleCheck size={15} strokeWidth={1.5} />
                  <span>View history</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="slot-modal-btn secondary"
                  style={{ flex: '0 0 auto' }}
                  disabled={processing}
                  onClick={onClose}
                >
                  Pay later
                </button>
                <button
                  type="button"
                  className="pay-now-button"
                  disabled={processing}
                  onClick={handlePayNow}
                >
                  <LuCreditCard size={15} strokeWidth={1.5} />
                  <span>{processing ? 'Processing...' : `Pay ${totalAmountDue} Taka`}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentModal;
