import React, { useState } from 'react';
import { format } from 'date-fns';
import { LuShare2, LuX } from 'react-icons/lu';
import {
  acceptShareRequestAndCancelMyReservation,
  rejectShareRequest,
} from '../services/api';
import { BayPlate, formatVehicleType } from './VehicleIcons';

const ShareRequestNotificationModal = ({ request, onClose, onUpdateRequests }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showRejectConfirmation, setShowRejectConfirmation] = useState(false);
  const [rejectionMessage, setRejectionMessage] = useState('');

  const handleAgreeAndTransfer = async () => {
    setLoading(true);
    setError('');
    try {
      await acceptShareRequestAndCancelMyReservation(request.id);
      window.dispatchEvent(new Event('slotsUpdated'));
      window.dispatchEvent(new Event('shareRequestsUpdated'));
      onUpdateRequests?.('ACCEPTED');
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to transfer slot reservation.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReject = async () => {
    setLoading(true);
    setError('');
    try {
      await rejectShareRequest(request.id, { message: rejectionMessage });
      window.dispatchEvent(new Event('shareRequestsUpdated'));
      onUpdateRequests?.('REJECTED');
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to decline request.');
    } finally {
      setLoading(false);
    }
  };

  const requesterName = request?.requester?.name || 'Another driver';

  return (
    <div className="slot-modal-overlay" onClick={(e) => { e.stopPropagation(); onClose(); }}>
      {request ? (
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
                <div className="slot-modal-icon-wrapper">
                  <LuShare2 size={16} strokeWidth={1.5} />
                </div>
                {request.slot?.location && <BayPlate code={request.slot.location} />}
              </div>
              <h2 className="slot-modal-title">Slot sharing request</h2>
              <p className="slot-modal-subtitle">
                {requesterName} requested to take over your reserved bay
              </p>
            </div>

            {error && (
              <div className="modal-notice danger" style={{ marginBottom: 12 }}>
                {error}
              </div>
            )}

            {!showRejectConfirmation ? (
              <>
                <div className="reservation-info" style={{ marginBottom: 14 }}>
                  <div className="reservation-item">
                    <span className="reservation-label">Requested by</span>
                    <span className="reservation-value">{requesterName}</span>
                  </div>
                  <div className="reservation-item">
                    <span className="reservation-label">Vehicle type</span>
                    <span className="reservation-value">{formatVehicleType(request.slot?.type)}</span>
                  </div>
                  <div className="reservation-item">
                    <span className="reservation-label">Requested time</span>
                    <span className="reservation-value">
                      {format(new Date(request.requestedStartTime), 'MMM dd, hh:mm a')} —{' '}
                      {format(new Date(request.requestedEndTime), 'hh:mm a')}
                    </span>
                  </div>
                  <div className="reservation-item">
                    <span className="reservation-label">Note</span>
                    <span className="reservation-value">{request.initialMessage || 'None'}</span>
                  </div>
                </div>

                <div
                  className="modal-notice"
                  style={{
                    backgroundColor: 'var(--bg-raised)',
                    border: '1px solid var(--border-hairline)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <p style={{ margin: 0 }}>
                    If you agree, your reservation on this bay will be removed and assigned to{' '}
                    <strong style={{ color: 'var(--text-primary)' }}>{requesterName}</strong>.
                  </p>
                </div>

                <div className="slot-modal-actions">
                  <div className="action-buttons-group">
                    <button
                      onClick={handleAgreeAndTransfer}
                      className="slot-modal-btn primary"
                      disabled={loading}
                    >
                      {loading ? 'Assigning...' : 'Agree & assign slot'}
                    </button>
                    <button
                      onClick={() => setShowRejectConfirmation(true)}
                      className="slot-modal-btn danger"
                      disabled={loading}
                    >
                      Decline
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="form-group">
                  <label htmlFor="rejectionMessage" className="slot-modal-label">
                    Reason for declining (optional)
                  </label>
                  <textarea
                    id="rejectionMessage"
                    rows="3"
                    className="slot-modal-input"
                    value={rejectionMessage}
                    onChange={(e) => setRejectionMessage(e.target.value)}
                    placeholder="Not available during that window"
                  />
                </div>
                <div className="slot-modal-actions">
                  <div className="action-buttons-group">
                    <button
                      onClick={handleConfirmReject}
                      className="slot-modal-btn danger"
                      disabled={loading}
                    >
                      {loading ? 'Declining...' : 'Confirm decline'}
                    </button>
                    <button
                      onClick={() => setShowRejectConfirmation(false)}
                      className="slot-modal-btn secondary"
                      disabled={loading}
                    >
                      Back
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        <p>Loading share request details</p>
      )}
    </div>
  );
};

export default ShareRequestNotificationModal;
