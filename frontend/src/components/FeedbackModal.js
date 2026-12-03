import React, { useState } from 'react';
import { LuStar, LuX } from 'react-icons/lu';
import { BayPlate } from './VehicleIcons';

const Star = ({ filled, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label="Select star rating"
    style={{
      background: 'none',
      border: 'none',
      padding: 4,
      cursor: 'pointer',
      display: 'inline-flex',
    }}
  >
    <LuStar
      size={24}
      strokeWidth={1.5}
      className={`star-icon ${filled ? 'star-filled' : 'star-empty'}`}
      fill={filled ? 'currentColor' : 'none'}
    />
  </button>
);

const FeedbackModal = ({ reservation, onClose, onSubmit }) => {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (rating === 0) {
      setError('Please select a rating.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await onSubmit({
        rating,
        comment,
        reservationHistoryId: reservation.id,
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit feedback.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="slot-modal-overlay" onClick={onClose}>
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
              <BayPlate code={reservation.slotLocation} />
            </div>
            <h3 className="slot-modal-title">Leave feedback</h3>
            <p className="slot-modal-subtitle">
              Session completed on {new Date(reservation.checkOutTime).toLocaleDateString()}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="slot-modal-form">
            <div className="form-group">
              <label className="slot-modal-label">Rating</label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    filled={star <= rating}
                    onClick={() => setRating(star)}
                  />
                ))}
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="comment" className="slot-modal-label">
                Comments (optional)
              </label>
              <textarea
                id="comment"
                rows="4"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share notes about bay access or lighting"
                className="slot-modal-input"
              />
            </div>

            {error && <p className="text-danger">{error}</p>}

            <div className="slot-modal-actions">
              <div className="action-buttons-group">
                <button
                  type="submit"
                  className="modal-submit-button"
                  disabled={loading}
                >
                  {loading ? 'Submitting...' : 'Submit feedback'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="modal-cancel-button"
                  disabled={loading}
                >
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

export default FeedbackModal;
