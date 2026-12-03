import React from 'react';
import { LuTriangleAlert, LuX } from 'react-icons/lu';
import '../styles/custom-slotmodal.css';

const ErrorModal = ({ errorMessage, onClose }) => {
  const messageText = errorMessage || 'An unexpected error occurred.';
  return (
    <div
      className="slot-modal-overlay"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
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
            <div
              className="slot-modal-icon-wrapper"
              style={{
                backgroundColor: 'var(--status-occupied-bg)',
                borderColor: 'var(--status-occupied-border)',
                color: 'var(--status-occupied)',
              }}
            >
              <LuTriangleAlert size={18} strokeWidth={1.5} />
            </div>
            <h3 className="slot-modal-title">Action could not be completed</h3>
            <p className="slot-modal-subtitle">Review the details below</p>
          </div>

          <div className="slot-modal-details">
            <div className="modal-notice danger">
              <p style={{ margin: 0, lineHeight: 1.5 }}>
                {messageText.split('\n').map((line, index) => (
                  <React.Fragment key={index}>
                    {line}
                    {index < messageText.split('\n').length - 1 && <br />}
                  </React.Fragment>
                ))}
              </p>
            </div>
          </div>

          <div className="slot-modal-actions">
            <button onClick={onClose} className="slot-modal-btn secondary">
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ErrorModal;
