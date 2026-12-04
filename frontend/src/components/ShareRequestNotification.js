import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { LuBell } from 'react-icons/lu';
import { getShareRequests } from '../services/api';
import ShareRequestDetailsModal from './ShareRequestDetailsModal';
import ShareRequestNotificationModal from './ShareRequestNotificationModal';
import PendingShareRequestsListModal from './PendingShareRequestsListModal';

const ShareRequestNotification = ({ user }) => {
  const location = useLocation();
  const [incomingPending, setIncomingPending] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [selectedDetailsRequest, setSelectedDetailsRequest] = useState(null);
  const [selectedActionRequest, setSelectedActionRequest] = useState(null);
  const [isListModalOpen, setIsListModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const seenIncomingIdsRef = useRef(new Set());
  const prevSentStatusRef = useRef(new Map());
  const hasInitializedRef = useRef(false);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((nextToast) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast(nextToast);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 8000);
  }, []);

  const fetchRequests = useCallback(async () => {
    if (!user?.id) return;
    try {
      const requests = await getShareRequests();
      const incoming = requests.filter(
        (req) => req.originalUserId === user.id && req.status === 'PENDING'
      );
      const sent = requests.filter((req) => req.requesterId === user.id);

      setIncomingPending(incoming);
      setSentRequests(sent);

      // Notify on newly arrived incoming requests
      const newIncoming = incoming.filter((req) => !seenIncomingIdsRef.current.has(req.id));
      incoming.forEach((req) => seenIncomingIdsRef.current.add(req.id));

      if (newIncoming.length > 0 && (location.pathname !== '/' || hasInitializedRef.current)) {
        const latest = newIncoming[0];
        showToast({
          title: 'Slot sharing request',
          message: `${latest.requester?.name || 'Another driver'} requested to share bay ${latest.slot?.location || ''}`,
          request: latest,
          kind: 'incoming',
        });
      }

      // Notify requester if a sent request was accepted or declined
      if (hasInitializedRef.current) {
        let anyAccepted = false;
        sent.forEach((req) => {
          const prevStatus = prevSentStatusRef.current.get(req.id);
          if (prevStatus && prevStatus !== req.status) {
            if (req.status === 'ACCEPTED') {
              anyAccepted = true;
              showToast({
                title: 'Slot assigned to you',
                message: `Your share request for bay ${req.slot?.location || ''} was accepted.`,
                request: req,
                kind: 'sent',
              });
            } else if (req.status === 'REJECTED') {
              showToast({
                title: 'Share request declined',
                message: `Your share request for bay ${req.slot?.location || ''} was declined.`,
                request: req,
                kind: 'sent',
              });
            }
          }
        });
        if (anyAccepted) {
          window.dispatchEvent(new Event('slotsUpdated'));
        }
      }

      prevSentStatusRef.current = new Map(sent.map((req) => [req.id, req.status]));
      hasInitializedRef.current = true;
    } catch (err) {
      // Non-blocking background poll
    }
  }, [user?.id, location.pathname, showToast]);

  useEffect(() => {
    seenIncomingIdsRef.current = new Set();
    prevSentStatusRef.current = new Map();
    hasInitializedRef.current = false;
    fetchRequests();
    const interval = setInterval(fetchRequests, 8000);

    const handleRefresh = () => fetchRequests();
    window.addEventListener('shareRequestsUpdated', handleRefresh);

    return () => {
      clearInterval(interval);
      window.removeEventListener('shareRequestsUpdated', handleRefresh);
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, [fetchRequests]);

  if (!user?.id) return null;

  const totalBadge = incomingPending.length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsListModalOpen(true)}
        className="header-action-btn"
        aria-label="Slot share notifications"
        title="Slot share requests"
        style={{ position: 'relative' }}
      >
        <LuBell size={15} strokeWidth={1.5} />
        {totalBadge > 0 && (
          <span
            className="font-mono tabular-nums"
            style={{
              fontSize: '11px',
              fontWeight: 700,
              backgroundColor: 'var(--accent)',
              color: '#ffffff',
              borderRadius: '999px',
              padding: '1px 6px',
              lineHeight: 1.3,
            }}
          >
            {totalBadge}
          </span>
        )}
      </button>

      {toast &&
        createPortal(
          <div
            className="fixed bottom-4 right-4"
            style={{
              zIndex: 1200,
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-strong)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-float)',
              padding: 16,
              maxWidth: 320,
              width: 'calc(100vw - 32px)',
            }}
          >
            <h3 style={{ fontSize: '15px', fontWeight: 600, margin: '0 0 4px', color: 'var(--text-primary)' }}>
              {toast.title}
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 12px', lineHeight: 1.45 }}>
              {toast.message}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setToast(null)}
                className="admin-btn update"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = toast.request;
                  const kind = toast.kind;
                  setToast(null);
                  if (kind === 'incoming' && target) {
                    setSelectedActionRequest(target);
                  } else if (target) {
                    setSelectedDetailsRequest(target);
                  } else {
                    setIsListModalOpen(true);
                  }
                }}
                className="retry-button"
                style={{ height: 30, fontSize: '13px', padding: '0 12px' }}
              >
                View
              </button>
            </div>
          </div>,
          document.body
        )}

      {isListModalOpen &&
        createPortal(
          <PendingShareRequestsListModal
            incomingRequests={incomingPending}
            sentRequests={sentRequests}
            onClose={() => setIsListModalOpen(false)}
            onViewDetails={(request) => {
              setIsListModalOpen(false);
              if (request.originalUserId === user.id && request.status === 'PENDING') {
                setSelectedActionRequest(request);
              } else {
                setSelectedDetailsRequest(request);
              }
            }}
          />,
          document.body
        )}

      {selectedActionRequest &&
        createPortal(
          <ShareRequestNotificationModal
            request={selectedActionRequest}
            onClose={() => setSelectedActionRequest(null)}
            onUpdateRequests={fetchRequests}
          />,
          document.body
        )}

      {selectedDetailsRequest &&
        createPortal(
          <ShareRequestDetailsModal
            request={selectedDetailsRequest}
            user={user}
            onClose={() => {
              setSelectedDetailsRequest(null);
              fetchRequests();
            }}
          />,
          document.body
        )}
    </div>
  );
};

export default ShareRequestNotification;
