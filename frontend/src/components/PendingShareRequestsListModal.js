import React from 'react';
import { format } from 'date-fns';
import { LuX } from 'react-icons/lu';
import { BayPlate } from './VehicleIcons';

const PendingShareRequestsListModal = ({ requests, onClose, onViewDetails }) => {
  return (
    <div className="slot-modal-overlay" onClick={onClose}>
      <div className="slot-modal-card" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="slot-modal-close" aria-label="Close modal">
          <LuX size={16} strokeWidth={1.5} />
        </button>

        <div className="slot-modal-content">
          <div className="slot-modal-header">
            <h2 className="slot-modal-title">Pending share requests</h2>
            <p className="slot-modal-subtitle">Requests awaiting your decision</p>
          </div>

          {requests.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px 0' }}>
              No pending requests.
            </div>
          ) : (
            <div className="flex flex-col gap-3" style={{ maxHeight: 360, overflowY: 'auto' }}>
              {requests.map((request) => (
                <div
                  key={request.id}
                  className="flex items-center justify-between gap-3"
                  style={{
                    padding: 12,
                    border: '1px solid var(--border-hairline)',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-page)',
                  }}
                >
                  <div>
                    <div style={{ marginBottom: 4 }}>
                      <BayPlate code={request.slot?.location || 'N/A'} />
                    </div>
                    <div style={{ fontSize: '13px', color: 'var(--text-primary)' }}>
                      From {request.requester?.name || 'Unknown'}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }} className="tabular-nums">
                      {format(new Date(request.requestedStartTime), 'MMM dd, hh:mm a')} —{' '}
                      {format(new Date(request.requestedEndTime), 'hh:mm a')}
                    </div>
                  </div>
                  <button
                    onClick={() => onViewDetails(request)}
                    className="admin-btn update"
                  >
                    Details
                  </button>
                </div>
              ))}
            </div>
          )}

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

export default PendingShareRequestsListModal;
