import React, { useState } from 'react';
import { format } from 'date-fns';
import { LuShare2, LuX } from 'react-icons/lu';
import {
  acceptShareRequestAndCancelMyReservation,
  acceptShareRequestAndEditMyReservation,
  rejectShareRequest,
} from '../services/api';
import { BayPlate, formatVehicleType } from './VehicleIcons';

const ShareRequestNotificationModal = ({ request, onClose, onUpdateRequests }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showRejectConfirmation, setShowRejectConfirmation] = useState(false);
  const [rejectionMessage, setRejectionMessage] = useState('');
  const [showAcceptOptions, setShowAcceptOptions] = useState(false);

  const handleAcceptAndCancelMyReservation = async () => {
    setLoading(true);
    setError('');
    try {
      await acceptShareRequestAndCancelMyReservation(request.id);
      onUpdateRequests();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to accept and cancel reservation.');
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptAndEditMyReservation = async () => {
    setLoading(true);
    setError('');
    try {
      await acceptShareRequestAndEditMyReservation(request.id);
      onUpdateRequests();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to accept and edit reservation.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReject = async () => {
    setLoading(true);
    setError('');
    try {
      await rejectShareRequest(request.id, { message: rejectionMessage });
      onUpdateRequests();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reject request.');
    } finally {
      setLoading(false);
    }
  };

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
              <h2 className="slot-modal-title">Share request</h2>
              <p className="slot-modal-subtitle">
                Another driver requested to share your reserved bay
              </p>
            </div>

            {error && <p className="text-danger" style={{ marginBottom: 12 }}>{error}</p>}

            {!showRejectConfirmation && !showAcceptOptions ? (
              <>
                <div className="reservation-info">
                  <div className="reservation-item">
                    <span className="reservation-label">From</span>
                    <span className="reservation-value">{request.requester?.name || 'Unknown driver'}</span>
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
                    <span className="reservation-label">Message</span>
                    <span className="reservation-value">{request.initialMessage || 'None'}</span>
                  </div>
                </div>

                <div className="slot-modal-actions">
                  <div className="action-buttons-group">
                    <button
                      onClick={() => setShowAcceptOptions(true)}
                      className="slot-modal-btn primary"
                      disabled={loading}
                    >
                      Accept
                    </button>
                    <button
                      onClick={() => setShowRejectConfirmation(true)}
                      className="slot-modal-btn danger"
                      disabled={loading}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </>
            ) : showRejectConfirmation ? (
              <>
                <div className="form-group">
                  <label htmlFor="rejectionMessage" className="slot-modal-label">
                    Reason for rejection (optional)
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
                      {loading ? 'Sending...' : 'Confirm reject'}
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
            ) : (
              <>
                <div className="form-group">
                  <p className="slot-modal-subtitle">Choose how to handle your existing reservation</p>
                </div>
                <div className="slot-modal-actions">
                  <button
                    onClick={handleAcceptAndCancelMyReservation}
                    className="slot-modal-btn primary"
                    disabled={loading}
                  >
                    {loading ? 'Processing...' : 'Cancel my reservation & accept'}
                  </button>
                  <button
                    onClick={handleAcceptAndEditMyReservation}
                    className="slot-modal-btn secondary"
                    disabled={loading}
                  >
                    {loading ? 'Processing...' : 'Adjust reservation & accept'}
                  </button>
                  <button
                    onClick={() => setShowAcceptOptions(false)}
                    className="slot-modal-btn secondary"
                    disabled={loading}
                  >
                    Back
                  </button>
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
