import React, { useState } from 'react';
import { format } from 'date-fns';
import { LuX, LuTrash2 } from 'react-icons/lu';
import { BayPlate, formatVehicleType } from './VehicleIcons';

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
  ACTIVE: {
    backgroundColor: 'var(--status-reserved-bg)',
    color: 'var(--status-reserved)',
    border: '1px solid var(--status-reserved-border)',
  },
  NOTIFIED: {
    backgroundColor: 'var(--status-available-bg)',
    color: 'var(--status-available)',
    border: '1px solid var(--status-available-border)',
  },
};

const PendingShareRequestsListModal = ({
  incomingRequests = [],
  sentRequests = [],
  waitlistAlerts = [],
  onClose,
  onViewDetails,
  onDeleteAlert,
  onOpenBay,
}) => {
  const notifiedAlertsCount = waitlistAlerts.filter((a) => a.status === 'NOTIFIED').length;
  const [activeTab, setActiveTab] = useState(
    incomingRequests.length > 0
      ? 'incoming'
      : notifiedAlertsCount > 0
      ? 'alerts'
      : sentRequests.length > 0
      ? 'sent'
      : waitlistAlerts.length > 0
      ? 'alerts'
      : 'incoming'
  );

  const displayedRequests = activeTab === 'incoming' ? incomingRequests : sentRequests;

  return (
    <div className="slot-modal-overlay" onClick={onClose}>
      <div className="slot-modal-card" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="slot-modal-close" aria-label="Close modal">
          <LuX size={16} strokeWidth={1.5} />
        </button>

        <div className="slot-modal-content">
          <div className="slot-modal-header">
            <h2 className="slot-modal-title">Notifications & share requests</h2>
            <p className="slot-modal-subtitle">
              Manage bay sharing requests and bay availability alerts
            </p>
          </div>

          <div className="flex gap-2" style={{ marginBottom: 14 }}>
            <button
              type="button"
              onClick={() => setActiveTab('incoming')}
              className={`slot-modal-btn ${activeTab === 'incoming' ? 'primary' : 'secondary'}`}
              style={{ minWidth: 0, minHeight: 36, height: 36, fontSize: '12.5px', padding: '0 10px' }}
            >
              Incoming ({incomingRequests.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sent')}
              className={`slot-modal-btn ${activeTab === 'sent' ? 'primary' : 'secondary'}`}
              style={{ minWidth: 0, minHeight: 36, height: 36, fontSize: '12.5px', padding: '0 10px' }}
            >
              Sent ({sentRequests.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('alerts')}
              className={`slot-modal-btn ${activeTab === 'alerts' ? 'primary' : 'secondary'}`}
              style={{ minWidth: 0, minHeight: 36, height: 36, fontSize: '12.5px', padding: '0 10px' }}
            >
              Bay alerts ({waitlistAlerts.length})
            </button>
          </div>

          {activeTab === 'alerts' ? (
            waitlistAlerts.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px 0', fontSize: '14px' }}>
                No active or notified bay availability alerts.
              </div>
            ) : (
              <div className="flex flex-col gap-3" style={{ maxHeight: 360, overflowY: 'auto' }}>
                {waitlistAlerts.map((alert) => {
                  const badgeStyle = STATUS_BADGE_STYLES[alert.status] || STATUS_BADGE_STYLES.ACTIVE;
                  return (
                    <div
                      key={alert.id}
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
                          <span style={{ fontWeight: 600, fontSize: '13.5px', color: 'var(--text-primary)' }}>
                            {formatVehicleType(alert.vehicleType)} bay
                          </span>
                          <span
                            style={{
                              ...badgeStyle,
                              fontSize: '11px',
                              fontWeight: 600,
                              padding: '2px 7px',
                              borderRadius: 'var(--radius-sm)',
                            }}
                          >
                            {alert.status === 'NOTIFIED' ? 'AVAILABLE NOW' : 'WATCHING'}
                          </span>
                        </div>
                        <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                          {alert.status === 'NOTIFIED'
                            ? `Bay ${alert.notifiedSlotLocation || ''} is now available to reserve.`
                            : alert.slot?.location
                            ? `Watching bay ${alert.slot.location}`
                            : `Watching any ${formatVehicleType(alert.vehicleType)} bay`}
                        </div>
                      </div>
                      <div className="flex items-center gap-2" style={{ flexShrink: 0 }}>
                        {alert.status === 'NOTIFIED' && alert.notifiedSlotLocation && (
                          <button
                            type="button"
                            onClick={() => onOpenBay?.(alert.notifiedSlotLocation)}
                            className="admin-btn update"
                          >
                            Reserve bay
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteAlert?.(alert.id)}
                          className="admin-btn delete"
                          aria-label="Remove alert"
                        >
                          <LuTrash2 size={13} strokeWidth={1.5} />
                          <span>Dismiss</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : displayedRequests.length === 0 ? (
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
