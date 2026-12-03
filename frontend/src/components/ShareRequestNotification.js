import React, { useState, useEffect, useCallback } from 'react';
import { LuBell } from 'react-icons/lu';
import { getShareRequests } from '../services/api';
import ShareRequestDetailsModal from './ShareRequestDetailsModal';
import PendingShareRequestsListModal from './PendingShareRequestsListModal';

const ShareRequestNotification = ({ user }) => {
  const [pendingRequests, setPendingRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [isListModalOpen, setIsListModalOpen] = useState(false);
  const [showNotificationPopup, setShowNotificationPopup] = useState(false);
  const [notificationMessage, setNotificationMessage] = useState('');

  const fetchPendingRequests = useCallback(async () => {
    if (!user || !user.id) return;
    setLoading(true);
    try {
      const requests = await getShareRequests();
      const filtered = requests.filter(
        (req) => req.originalUserId === user.id && req.status === 'PENDING'
      );
      setPendingRequests(filtered);
      if (filtered.length > 0 && !showNotificationPopup) {
        setNotificationMessage(`${filtered.length} pending share request${filtered.length > 1 ? 's' : ''}`);
        setShowNotificationPopup(true);
        setTimeout(() => {
          setShowNotificationPopup(false);
        }, 5000);
      }
    } catch (err) {
      setError('Failed to fetch share requests.');
    } finally {
      setLoading(false);
    }
  }, [user, showNotificationPopup]);

  useEffect(() => {
    fetchPendingRequests();
    const interval = setInterval(fetchPendingRequests, 30000);
    return () => clearInterval(interval);
  }, [fetchPendingRequests]);

  const handleCloseDetailsModal = () => {
    setSelectedRequest(null);
    fetchPendingRequests();
  };

  if (loading) return null;
  if (error) return <div style={{ color: 'var(--status-occupied)', fontSize: '13px' }}>{error}</div>;

  return (
    <div className="relative">
      {showNotificationPopup && (
        <div
          className="fixed bottom-4 right-4 z-50"
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-hairline)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-float)',
            padding: 16,
            maxWidth: 300,
          }}
        >
          <h3 style={{ fontSize: '15px', fontWeight: 500, margin: '0 0 4px' }}>Share requests</h3>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 12px' }}>
            {notificationMessage}
          </p>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setShowNotificationPopup(false)}
              className="admin-btn update"
            >
              Dismiss
            </button>
            <button
              onClick={() => {
                setIsListModalOpen(true);
                setShowNotificationPopup(false);
              }}
              className="retry-button"
              style={{ height: 30, fontSize: '13px', padding: '0 12px' }}
            >
              View
            </button>
          </div>
        </div>
      )}

      <button
        onClick={() => setIsListModalOpen(true)}
        className="header-action-btn"
        aria-label="Show pending share requests"
      >
        <LuBell size={15} strokeWidth={1.5} />
        {pendingRequests.length > 0 && (
          <span className="font-mono tabular-nums" style={{ fontSize: '12px' }}>
            {pendingRequests.length}
          </span>
        )}
      </button>

      {selectedRequest && (
        <ShareRequestDetailsModal
          request={selectedRequest}
          user={user}
          onClose={handleCloseDetailsModal}
        />
      )}

      {isListModalOpen && (
        <PendingShareRequestsListModal
          requests={pendingRequests}
          onClose={() => setIsListModalOpen(false)}
          onViewDetails={(request) => {
            setSelectedRequest(request);
            setIsListModalOpen(false);
          }}
        />
      )}
    </div>
  );
};

export default ShareRequestNotification;
