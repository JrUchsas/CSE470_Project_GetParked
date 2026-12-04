import React, { useState } from 'react';
import { LuShare2, LuClock, LuX } from 'react-icons/lu';
import DateTimePicker from './DateTimePicker';
import { createShareRequest } from '../services/api';
import { BayPlate } from './VehicleIcons';

const ShareRequestModal = ({ slot, originalUserId, onClose, onSuccess }) => {
  const [startTime, setStartTime] = useState(() => slot?.bookingStart || '');
  const [endTime, setEndTime] = useState(() => slot?.bookingEnd || '');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!startTime || !endTime) {
      setError('Please select both start and end times.');
      return;
    }

    if (new Date(startTime) >= new Date(endTime)) {
      setError('End time must be after start time.');
      return;
    }

    setSending(true);
    try {
      const shareRequestData = {
        slotId: slot.id,
        originalUserId: originalUserId,
        requestedStartTime: new Date(startTime).toISOString(),
        requestedEndTime: new Date(endTime).toISOString(),
        initialMessage: message,
      };
      const response = await createShareRequest(shareRequestData);
      window.dispatchEvent(new Event('shareRequestsUpdated'));
      onSuccess?.(response);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send share request. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="slot-modal-overlay" onClick={onClose}>
      <div className="slot-modal-card" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="slot-modal-close" aria-label="Close modal">
          <LuX size={16} strokeWidth={1.5} />
        </button>

        <div className="slot-modal-content">
          <div className="slot-modal-header">
            <div className="slot-location-container">
              <div className="slot-modal-icon-wrapper">
                <LuShare2 size={16} strokeWidth={1.5} />
              </div>
              <BayPlate code={slot.location} status={slot.status} />
            </div>
            <h3 className="slot-modal-title">Request bay share</h3>
            <p className="slot-modal-subtitle">
              Propose a time window to take over this reserved bay
            </p>
          </div>

          <form onSubmit={handleSubmit} className="slot-modal-form">
            {error && <p className="text-danger">{error}</p>}

            <div className="form-group">
              <DateTimePicker
                value={startTime}
                onChange={setStartTime}
                label="Start time"
                icon={<LuClock size={16} strokeWidth={1.5} />}
                minDateTime={new Date().toISOString()}
                placeholder="Select start date and time"
              />
            </div>

            <div className="form-group">
              <DateTimePicker
                value={endTime}
                onChange={setEndTime}
                label="End time"
                icon={<LuClock size={16} strokeWidth={1.5} />}
                minDateTime={startTime || new Date().toISOString()}
                placeholder="Select end date and time"
              />
            </div>

            <div className="form-group">
              <label htmlFor="message" className="slot-modal-label">
                Note to driver (optional)
              </label>
              <textarea
                id="message"
                rows="3"
                className="slot-modal-input"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Add context for your share request"
              />
            </div>

            <div className="slot-modal-actions">
              <div className="action-buttons-group">
                <button type="submit" className="slot-modal-btn primary" disabled={sending}>
                  {sending ? 'Sending...' : 'Send share request'}
                </button>
                <button type="button" onClick={onClose} className="slot-modal-btn secondary" disabled={sending}>
                  Cancel
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ShareRequestModal;
