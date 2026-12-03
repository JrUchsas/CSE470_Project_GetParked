import React from 'react';
import { LuTriangleAlert, LuX } from 'react-icons/lu';
import '../styles/custom-violation.css';

const ViolationNotificationModal = ({ isOpen, onClose, onNavigateToHistory }) => {
  if (!isOpen) return null;

  return (
    <div className="violation-modal-overlay" onClick={onClose}>
      <div className="violation-modal-card" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="violation-modal-close-btn" aria-label="Close modal">
          <LuX size={16} strokeWidth={1.5} />
        </button>

        <div className="violation-header">
          <div className="violation-icon-container">
            <LuTriangleAlert size={20} strokeWidth={1.5} />
          </div>
          <div>
            <h3 className="violation-title">Unpaid parking violation</h3>
            <p className="violation-subtitle">Payment required</p>
          </div>
        </div>

        <div className="violation-content">
          <p className="violation-message">
            You have an unpaid parking violation on a completed session. Review your reservation history to settle the balance.
          </p>
          <p className="violation-warning">
            Unresolved violations may restrict future bay reservations.
          </p>
        </div>

        <div className="violation-actions">
          <button className="violation-action-btn dismiss-btn" onClick={onClose}>
            Dismiss
          </button>
          <button className="violation-action-btn history-btn" onClick={onNavigateToHistory}>
            View history
          </button>
        </div>
      </div>
    </div>
  );
};

export default ViolationNotificationModal;
