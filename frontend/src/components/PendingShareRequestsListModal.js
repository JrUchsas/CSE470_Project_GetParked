import React, { useState } from 'react';
import { format } from 'date-fns';
import { LuX } from 'react-icons/lu';
import { BayPlate } from './VehicleIcons';

const STATUS_BADGE_STYLES = {
  PENDING: {
    backgroundColor: 'var(--status-reserved-bg)',
    color: 'var(--status-reserved)',
    border: '1px solid var(--status-reserved-border)',
  },
  ACCEPTED: {
    backgroundColor: 'var(--status-available-bg)',
    color: 'var(--status-available)',
    border: '1px solid var(--status-available-border)',
  },
  REJECTED: {
    backgroundColor: 'var(--status-occupied-bg)',
    color: 'var(--status-occupied)',
    border: '1px solid var(--status-occupied-border)',
  },
  CANCELLED: {
    backgroundColor: 'var(--bg-raised)',
    color: 'var(--text-muted)',
    border: '1px solid var(--border-hairline)',
  },
};

const PendingShareRequestsListModal = ({
  incomingRequests = [],
  sentRequests = [],
  onClose,
  onViewDetails,
}) => {
  const [activeTab, setActiveTab] = useState(
    incomingRequests.length > 0 || sentRequests.length === 0 ? 'incoming' : 'sent'
  );

  const displayedRequests = activeTab === 'incoming' ? incomingRequests : sentRequests;

  return (
    <div className="slot-modal-overlay" onClick={onClose}>
      <div className="slot-modal-card" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="slot-modal-close" aria-label="Close modal">
          <LuX size={16} strokeWidth={1.5} />
        </button>

        <div className="slot-modal-content">
          <div className="slot-modal-header">
            <h2 className="slot-modal-title">Slot share requests</h2>
            <p className="slot-modal-subtitle">
              Manage incoming requests or track requests you sent
            </p>
          </div>

          <div className="flex gap-2" style={{ marginBottom: 14 }}>
            <button
              type="button"
              onClick={() => setActiveTab('incoming')}
              className={`slot-modal-btn ${activeTab === 'incoming' ? 'primary' : 'secondary'}`}
              style={{ minHeight: 36, height: 36, fontSize: '13px' }}
            >
              Incoming ({incomingRequests.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sent')}
              className={`slot-modal-btn ${activeTab === 'sent' ? 'primary' : 'secondary'}`}
              style={{ minHeight: 36, height: 36, fontSize: '13px' }}
            >
              Sent ({sentRequests.length})
            </button>
          </div>

          {displayedRequests.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px 0', fontSize: '14px' }}>
              {activeTab === 'incoming'
                ? 'No pending incoming share requests.'
                : 'You have not sent any share requests yet.'}
            </div>
          ) : (
            <div className="flex flex-col gap-3" style={{ maxHeight: 360, overflowY: 'auto' }}>
              {displayedRequests.map((request) => {
                const badgeStyle = STATUS_BADGE_STYLES[request.status] || STATUS_BADGE_STYLES.CANCELLED;
                return (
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
                    <div style={{ minWidth: 0 }}>
                      <div className="flex items-center gap-2" style={{ marginBottom: 4 }}>
                        <BayPlate code={request.slot?.location || 'N/A'} />
                        <span
                          style={{
                            ...badgeStyle,
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '2px 7px',
                            borderRadius: 'var(--radius-sm)',
                          }}
                        >
                          {request.status}
                        </span>
                      </div>
                      <div style={{ fontSize: '13px', color: 'var(--text-primary)' }}>
                        {activeTab === 'incoming'
                          ? `From ${request.requester?.name || 'Unknown driver'}`
                          : `Owner: ${request.originalUser?.name || 'Unknown driver'}`}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }} className="tabular-nums">
                        {format(new Date(request.requestedStartTime), 'MMM dd, hh:mm a')} —{' '}
                        {format(new Date(request.requestedEndTime), 'hh:mm a')}
                      </div>
                    </div>
                    <button
                      onClick={() => onViewDetails(request)}
                      className="admin-btn update"
                      style={{ flexShrink: 0 }}
                    >
                      {activeTab === 'incoming' ? 'Respond' : 'Details'}
                    </button>
                  </div>
                );
              })}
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
